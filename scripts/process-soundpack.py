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

    # Fix known Mechvibes scancode inversion where 44.wav was truncated and 43.wav was the true letter
    if keys_map.get("z") == "44.wav" and keys_map.get("\\") == "43.wav":
        keys_map["z"] = "43.wav"
        keys_map["\\"] = "44.wav"
        keys_map["intlBackslash"] = "44.wav"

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
        optimized = trim_and_optimize(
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
    credits_content = f"""# {pack_brand} {pack_name} — typing samples

Per-key mechanical keyboard recordings, optimized for zero-latency typing in Lettera.

- **Source pack:** `{input_path.name}`
- **Upstream author:** {meta.get('author', 'mechvibes')} (Mechvibes / Thock)
- **License:** {config.get('license', {}).get('type', 'MIT')}

## Processing applied

1. **Trimmed to the strike**: Each sample was trimmed to the attack onset (walking back to 4% of peak amplitude with {pre_roll_ms} ms pre-roll), eliminating tens of milliseconds of initial room tone/silence.
2. **Micro-fade & decay**: Applied {fade_in_ms} ms cosine fade-in and {fade_out_ms} ms fade-out over natural decay (capped at {max_duration_ms} ms).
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
    )


if __name__ == "__main__":
    main()
