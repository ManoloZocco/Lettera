#!/usr/bin/env python3
"""
Process and optimize mechanical keyboard soundpacks (Thock / Mechvibes) for Lettera.

Trims initial silence/room tone to transient onset, applies micro-fade-in/out,
downmixes to mono, normalizes peak amplitude, and generates manifest.json.
"""

import argparse
import glob
import json
import math
import os
import struct
import sys
import wave
from pathlib import Path


def read_wav_to_mono_float(path: str):
    """Reads a WAV file and returns (sample_rate, mono_samples as float list in [-1, 1])."""
    with wave.open(path, "rb") as w:
        n_channels = w.getnchannels()
        sampwidth = w.getsampwidth()
        framerate = w.getframerate()
        n_frames = w.getnframes()
        raw_bytes = w.readframes(n_frames)

    if sampwidth == 2:
        # 16-bit signed integer
        count = n_frames * n_channels
        integers = struct.unpack(f"<{count}h", raw_bytes)
        floats = [val / 32768.0 for val in integers]
    elif sampwidth == 3:
        # 24-bit signed integer
        floats = []
        for i in range(0, len(raw_bytes), 3):
            val = int.from_bytes(raw_bytes[i:i+3], byteorder="little", signed=True)
            floats.append(val / 8388608.0)
    elif sampwidth == 4:
        # 32-bit signed integer or float
        count = n_frames * n_channels
        try:
            integers = struct.unpack(f"<{count}i", raw_bytes)
            floats = [val / 2147483648.0 for val in integers]
        except struct.error:
            floats = list(struct.unpack(f"<{count}f", raw_bytes))
    else:
        raise ValueError(f"Unsupported sample width: {sampwidth} bytes in {path}")

    # Downmix to mono if stereo or multi-channel
    if n_channels == 1:
        mono = floats
    else:
        mono = []
        for i in range(0, len(floats), n_channels):
            avg = sum(floats[i:i+n_channels]) / n_channels
            mono.append(avg)

    return framerate, mono


def write_mono_float_to_wav(path: str, framerate: int, samples):
    """Writes mono float samples [-1, 1] to a 16-bit signed PCM WAV file."""
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with wave.open(path, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(framerate)

        packed = bytearray()
        for s in samples:
            clamped = max(-1.0, min(1.0, s))
            val = int(clamped * 32767.0)
            packed.extend(struct.pack("<h", val))

        w.writeframes(packed)


def trim_and_optimize(
    samples,
    framerate: int,
    pre_roll_ms: float = 2.0,
    fade_in_ms: float = 0.5,
    fade_out_ms: float = 8.0,
    max_duration_ms: float = 200.0,
    normalize_peak: float = 0.9,
):
    """
    Trims silence before transient onset, applies micro-fades and normalizes.
    """
    if not samples:
        return []

    # 1. Detect peak
    abs_samples = [abs(s) for s in samples]
    peak = max(abs_samples)
    if peak < 1e-4:
        return samples[: int(framerate * 0.05)]

    peak_idx = abs_samples.index(peak)

    # 2. Walk backward from peak to 4% threshold
    threshold = 0.04 * peak
    onset_idx = peak_idx
    while onset_idx > 0 and abs_samples[onset_idx] > threshold:
        onset_idx -= 1

    # 3. Pre-roll
    pre_roll_samples = int(framerate * (pre_roll_ms / 1000.0))
    start_idx = max(0, onset_idx - pre_roll_samples)

    trimmed = list(samples[start_idx:])

    # 4. Limit max duration if specified
    if max_duration_ms > 0:
        max_len = int(framerate * (max_duration_ms / 1000.0))
        if len(trimmed) > max_len:
            trimmed = trimmed[:max_len]

    # 5. Apply fade-in (0.5 ms)
    fade_in_len = max(1, int(framerate * (fade_in_ms / 1000.0)))
    fade_in_len = min(fade_in_len, len(trimmed))
    for i in range(fade_in_len):
        multiplier = 0.5 * (1.0 - math.cos(math.pi * i / fade_in_len))
        trimmed[i] *= multiplier

    # 6. Apply fade-out (8.0 ms)
    fade_out_len = max(1, int(framerate * (fade_out_ms / 1000.0)))
    fade_out_len = min(fade_out_len, len(trimmed))
    start_fade_out = len(trimmed) - fade_out_len
    for i in range(fade_out_len):
        idx = start_fade_out + i
        multiplier = 0.5 * (1.0 + math.cos(math.pi * i / fade_out_len))
        trimmed[idx] *= multiplier

    # 7. Normalization
    new_peak = max(abs(s) for s in trimmed)
    if new_peak > 1e-4:
        scale = normalize_peak / new_peak
        trimmed = [s * scale for s in trimmed]

    return trimmed


def find_press(samples, framerate: int):
    """
    Where the key-down strike is, in a recording that may hold the release too.

    Mechvibes records each key as one file with both sounds: the press, then
    about 110 ms later the release click, often louder (Black ABS) and cut off
    by the end of the file. The press is the first 2 ms window within 20 dB of
    the loudest; the release is the loudest window from 60 ms after the press
    on, if it stands 12 dB over the quietest point between them and within
    26 dB of the loudest. Returns (onset index, press peak, the index of that
    quietest point, where the press ends, or None).
    """
    w = max(1, int(framerate * 0.002))
    abs_samples = [abs(s) for s in samples]
    env = [max(abs_samples[i:i + w]) for i in range(0, len(abs_samples), w)]
    loudest = max(env)
    first = next(i for i, e in enumerate(env) if e >= 0.1 * loudest)
    press_w = max(range(first, min(len(env), first + 8)), key=lambda i: env[i])  # its peak, within 15 ms
    press_peak = env[press_w]

    # Onset: back from the press peak to 4% of it (not of the loudest sound).
    i = press_w * w + max(range(min(w, len(samples) - press_w * w)), key=lambda k: abs_samples[press_w * w + k])
    while i > 0 and abs_samples[i] > 0.04 * press_peak:
        i -= 1

    # The release: the loudest event from 60 ms after the press peak on (it
    # comes about 110 ms later; closer than that is the press itself bottoming
    # out). The cut goes at the quietest point between the two.
    release = None
    search_from = press_w + 30
    if search_from < len(env):
        rel_w = max(range(search_from, len(env)), key=lambda j: env[j])
        valley = min(range(press_w + 5, rel_w), key=lambda j: env[j]) if rel_w > press_w + 5 else None
        if valley is not None and env[rel_w] >= 0.05 * loudest and env[rel_w] >= 4 * env[valley]:
            release = valley * w
    return i, press_peak, release


def trim_press(
    samples,
    framerate: int,
    pre_roll_ms: float = 2.0,
    fade_in_ms: float = 0.5,
    fade_out_ms: float = 8.0,
    release_fade_ms: float = 12.0,
    max_duration_ms: float = 200.0,
    normalize_peak: float = 0.9,
):
    """
    The key-down strike alone, with its whole natural decay: from its attack to
    just before the release click, which a keydown must not play (and which the
    recordings cut off). Without a release in the file, it keeps to the end.
    """
    onset, press_peak, release = find_press(samples, framerate)
    start = max(0, onset - int(framerate * pre_roll_ms / 1000))
    end = len(samples)
    fade_ms = fade_out_ms
    if release is not None:
        end = max(start + 1, release)
        fade_ms = release_fade_ms
    if max_duration_ms > 0:
        end = min(end, start + int(framerate * max_duration_ms / 1000))
    out = list(samples[start:end])

    fade_in = min(len(out), max(1, int(framerate * fade_in_ms / 1000)))
    for k in range(fade_in):
        out[k] *= 0.5 * (1 - math.cos(math.pi * k / fade_in))
    fade_out = min(len(out), max(1, int(framerate * fade_ms / 1000)))
    for k in range(fade_out):
        out[len(out) - fade_out + k] *= 0.5 * (1 + math.cos(math.pi * k / fade_out))

    peak = max(abs(x) for x in out)
    return [x * normalize_peak / peak for x in out] if peak > 1e-4 else out


def list_thock_packs(thock_dir: str = None):
    """Scans and lists all soundpacks in the user's Thock folder."""
    if not thock_dir:
        thock_dir = os.path.expanduser("~/Library/Application Support/thock/Soundpacks")

    if not os.path.isdir(thock_dir):
        print(f"Directory not found: {thock_dir}")
        return

    packs = []
    for entry in os.listdir(thock_dir):
        full_dir = os.path.join(thock_dir, entry)
        config_file = os.path.join(full_dir, "config.json")
        if os.path.isfile(config_file):
            try:
                with open(config_file, "r", encoding="utf-8") as f:
                    cfg = json.load(f)
                meta = cfg.get("metadata", {})
                name = meta.get("name", "Unknown")
                brand = meta.get("brand", "Unknown")
                category = meta.get("category", "")
                packs.append((name, brand, entry, full_dir))
            except Exception as e:
                packs.append(("Error parsing", str(e), entry, full_dir))

    packs.sort(key=lambda x: (x[1], x[0]))
    print(f"\nFound {len(packs)} soundpacks in '{thock_dir}':\n")
    print(f"{'Brand':<20} {'Name':<28} {'UUID / Folder'}")
    print("-" * 80)
    for name, brand, uuid, path in packs:
        print(f"{brand:<20} {name:<28} {uuid}")
    print("\nTo process any pack, run:")
    print("  python3 scripts/process-soundpack.py --input \"<UUID-or-path>\" --slug \"<slug-name>\"\n")


def process_soundpack(
    input_dir: str,
    output_dir: str,
    slug: str,
    pre_roll_ms: float = 2.0,
    fade_in_ms: float = 0.5,
    fade_out_ms: float = 8.0,
    max_duration_ms: float = 200.0,
    normalize_peak: float = 0.9,
    press_only: bool = False,
    swap_z_backslash: bool = False,
):
    """Processes a Thock soundpack directory and writes optimized files and manifest.json."""
    input_path = Path(input_dir).expanduser().resolve()
    config_path = input_path / "config.json"

    if not config_path.is_file():
        # Check if UUID was provided directly from default Thock dir
        default_thock = Path(os.path.expanduser("~/Library/Application Support/thock/Soundpacks")) / input_dir
        if (default_thock / "config.json").is_file():
            input_path = default_thock
            config_path = default_thock / "config.json"
        else:
            raise FileNotFoundError(f"config.json not found in {input_path}")

    with open(config_path, "r", encoding="utf-8") as f:
        config = json.load(f)

    meta = config.get("metadata", {})
    pack_name = meta.get("name", slug)
    pack_brand = meta.get("brand", "Mechanical")

    output_path = Path(output_dir).resolve()
    output_path.mkdir(parents=True, exist_ok=True)

    sounds_cfg = config.get("sounds", {})
    keys_map = {}
    default_files = []

    # Map keys to wav files
    referenced_wavs = set()
    for key, val in sounds_cfg.items():
        if not isinstance(val, dict):
            continue
        down = val.get("down", [])
        if not down:
            continue
        if key == "default":
            default_files = list(down)
            referenced_wavs.update(down)
        else:
            keys_map[key] = down[0]
            referenced_wavs.update(down)

    # The files are named by PC scancode, and Thock maps them right (43 is
    # "\\", 44 is "z"). Brown PBT's 44.wav is a faulty recording, though, so
    # that pack gives Z the backslash's sound instead: only on request.
    if swap_z_backslash and keys_map.get("z") == "44.wav" and keys_map.get("\\") == "43.wav":
        keys_map["z"] = "43.wav"
        keys_map["\\"] = "44.wav"
    # The ISO key next to Z ("<" on an Italian keyboard) has no recording of
    # its own: it sounds like the backslash key, its ANSI counterpart.
    if "\\" in keys_map:
        keys_map.setdefault("intlBackslash", keys_map["\\"])

    print(f"Processing '{pack_brand} - {pack_name}' ({len(referenced_wavs)} unique WAVs)...")

    # Process all referenced WAV files
    processed_count = 0
    total_orig_bytes = 0
    total_opt_bytes = 0

    for wav_name in sorted(referenced_wavs):
        src_wav = input_path / wav_name
        if not src_wav.is_file():
            print(f"Warning: {src_wav} not found, skipping.")
            continue

        orig_size = src_wav.stat().st_size
        total_orig_bytes += orig_size

        sr, mono = read_wav_to_mono_float(str(src_wav))
        optimized = (trim_press if press_only else trim_and_optimize)(
            mono,
            sr,
            pre_roll_ms=pre_roll_ms,
            fade_in_ms=fade_in_ms,
            fade_out_ms=fade_out_ms,
            max_duration_ms=max_duration_ms,
            normalize_peak=normalize_peak,
        )

        dst_wav = output_path / wav_name
        write_mono_float_to_wav(str(dst_wav), sr, optimized)

        opt_size = dst_wav.stat().st_size
        total_opt_bytes += opt_size
        processed_count += 1

    # Write manifest.json
    manifest = {
        "id": slug,
        "name": f"{pack_brand} {pack_name}".strip(),
        "brand": pack_brand,
        "author": meta.get("author", "mechvibes"),
        "keys": keys_map,
        "default": default_files,
    }

    manifest_path = output_path / "manifest.json"
    with open(manifest_path, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    # Write CREDITS.md
    if press_only:
        processing = (
            "1. **The key-down strike only**: each original holds the press and, about 110 ms later, the release click, "
            f"cut off by the end of the file. Each sample starts at the press (walking back to 4% of its peak, {pre_roll_ms} ms "
            "pre-roll), keeps its whole natural decay and ends at the quietest point before the release, with a 12 ms cosine fade "
            f"({fade_in_ms} ms fade-in; at most {max_duration_ms} ms).\n"
            "2. **Keys**: as the pack maps them, by PC scancode; the ISO key next to Z sounds like the backslash key."
        )
    else:
        processing = (
            f"1. **Trimmed to the strike**: Each sample was trimmed to the attack onset (walking back to 4% of peak amplitude with {pre_roll_ms} ms pre-roll), eliminating tens of milliseconds of initial room tone/silence.\n"
            f"2. **Micro-fade & decay**: Applied {fade_in_ms} ms cosine fade-in and {fade_out_ms} ms fade-out over natural decay (capped at {max_duration_ms} ms)."
        )
    credits_content = f"""# {pack_brand} {pack_name} — typing samples

Per-key mechanical keyboard recordings, optimized for zero-latency typing in Lettera.

- **Source pack:** {pack_brand} {pack_name} by {meta.get('author', 'mechvibes')}, distributed through
  [thock-soundpacks](https://github.com/kamillobinski/thock-soundpacks) (Thock folder `{input_path.name}`)
- **Upstream project:** [Mechvibes](https://github.com/hainguyents13/mechvibes)
- **License:** {config.get('license', {}).get('type', 'MIT')}

## Processing applied

{processing}
3. **Downmixed to mono and normalized to {normalize_peak} peak**.

Result: {processed_count} samples, total size {total_opt_bytes / 1024:.1f} KB (reduced from {total_orig_bytes / 1024:.1f} KB).
"""
    with open(output_path / "CREDITS.md", "w", encoding="utf-8") as f:
        f.write(credits_content)

    print(f"Successfully processed {processed_count} files into '{output_path}'.")
    print(f"Original size: {total_orig_bytes / 1024:.1f} KB -> Optimized size: {total_opt_bytes / 1024:.1f} KB ({(1 - total_opt_bytes/total_orig_bytes)*100:.1f}% reduction).")
    print(f"Manifest written to: {manifest_path}")


def main():
    parser = argparse.ArgumentParser(description="Process and optimize Thock soundpacks for Lettera.")
    parser.add_argument("--list-thock", action="store_true", help="List all soundpacks found in Thock's Application Support folder")
    parser.add_argument("--thock-dir", default=None, help="Custom Thock soundpacks directory")
    parser.add_argument("--input", default=None, help="Input soundpack directory or UUID")
    parser.add_argument("--output", default=None, help="Output directory (e.g. public/sounds/cherry-mx-brown)")
    parser.add_argument("--slug", default=None, help="Soundpack slug identifier (e.g. cherry-mx-brown)")
    parser.add_argument("--pre-roll-ms", type=float, default=2.0, help="Pre-roll before transient in ms (default: 2.0)")
    parser.add_argument("--fade-in-ms", type=float, default=0.5, help="Fade-in length in ms (default: 0.5)")
    parser.add_argument("--fade-out-ms", type=float, default=8.0, help="Fade-out length in ms (default: 8.0)")
    parser.add_argument("--max-duration-ms", type=float, default=200.0, help="Max duration in ms (default: 200.0)")
    parser.add_argument("--normalize-peak", type=float, default=0.9, help="Peak normalization target (default: 0.9)")
    parser.add_argument("--press-only", action="store_true",
                        help="Keep the key-down strike and cut before the release click recorded in the same file")
    parser.add_argument("--swap-z-backslash", action="store_true",
                        help="Give Z the backslash's sample (Brown PBT: its 44.wav is a faulty recording)")

    args = parser.parse_args()

    if args.list_thock:
        list_thock_packs(args.thock_dir)
        return

    if not args.input:
        parser.print_help()
        sys.exit(1)

    slug = args.slug or "custom-pack"
    output = args.output or f"public/sounds/{slug}"

    process_soundpack(
        input_dir=args.input,
        output_dir=output,
        slug=slug,
        pre_roll_ms=args.pre_roll_ms,
        fade_in_ms=args.fade_in_ms,
        fade_out_ms=args.fade_out_ms,
        max_duration_ms=args.max_duration_ms,
        normalize_peak=args.normalize_peak,
        press_only=args.press_only,
        swap_z_backslash=args.swap_z_backslash,
    )


if __name__ == "__main__":
    main()
