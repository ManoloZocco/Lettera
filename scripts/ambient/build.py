#!/usr/bin/env python3
"""
Build Lettera's ambient sounds: seamless Ogg Vorbis loops cut from the
Freesound originals listed in sounds.json.

Lettera does not ship these files: it downloads them on first use from the
`ambient-v1` release of the public lettera-releases repo. This script turns
the originals (kept outside the repo, ~450 MB) into those release assets and
writes the catalog the app verifies them against.

For each sound:
  1. The `start`/`length` window of the original is taken, with a margin on
     both sides. The windows were picked as the steadiest stretch of each
     recording, away from the handling noise at its ends.
  2. A 25 Hz high-pass removes rumble, and the gain is raised until the loop
     reaches the same integrated loudness as every other sound (TARGET_LUFS),
     so switching sounds does not jump the volume. A fast limiter keeps the
     peaks (a drip, a crackle) under PEAK_DB. The gain stops rising once the
     limiter costs more than MAX_LIMITING_LOSS_DB of loudness: on a fire,
     whose every crackle is a peak, more would flatten the crackles, so a fire
     ends up somewhat under TARGET_LUFS instead.
  3. The loop seam is baked in: the FADE seconds after the window are
     crossfaded (equal power) into its first FADE seconds, so the last sample
     flows into the first and the loop restarts without a click or a gap.
  4. oggenc encodes it. Vorbis keeps the length exact to the sample, which is
     what lets the loop stay seamless (AAC and MP3 pad the ends).

Mono originals stay mono: they cost half as much to download.

Usage: scripts/ambient/build.py --originals <dir> [--out <dir>]
Needs ffmpeg and oggenc (vorbis-tools) on PATH.
"""

import argparse
import glob
import hashlib
import json
import os
import subprocess
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
REPO = HERE.parent.parent
CATALOG = REPO / "src-tauri" / "ambient-catalog.json"

TARGET_LUFS = -23.0
PEAK_DB = -3.0
MAX_LIMITING_LOSS_DB = 3.0
# Vorbis rings on very sharp transients: a crackle limited to PEAK_DB can
# decode 5 dB higher. The decoded loop must stay under full scale, so that
# it cannot clip even at 100% volume.
MAX_DECODED_PEAK_DB = 0.0
FADE = 3.0
MARGIN = 1.0
HIGHPASS_HZ = 25
OGG_QUALITY = "4"


def run(cmd, **kw):
    return subprocess.run(cmd, check=True, capture_output=True, text=True, **kw)


def probe(path):
    out = run(["ffprobe", "-v", "error", "-select_streams", "a:0",
               "-show_entries", "stream=sample_rate,channels", "-of", "json", str(path)]).stdout
    s = json.loads(out)["streams"][0]
    return int(s["sample_rate"]), int(s["channels"])


def loudness_of(path, start=None, length=None, highpass=False):
    """Integrated loudness (LUFS) of a file, or of a window of it."""
    window = ["-ss", str(start), "-t", str(length)] if start is not None else []
    af = (f"highpass=f={HIGHPASS_HZ}," if highpass else "") + "ebur128=framelog=quiet"
    res = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", *window, "-i", str(path), "-af", af, "-f", "null", "-"],
                         capture_output=True, text=True, check=True)
    return float([l for l in res.stderr.splitlines() if l.strip().startswith("I:")][-1].split()[1])


def decoded_peak_db(path):
    """Sample peak in dBFS, measured in float: volumedetect would clip at 0 dB."""
    res = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(path),
                          "-af", "astats=measure_perchannel=none:measure_overall=Peak_level", "-f", "null", "-"],
                         capture_output=True, text=True, check=True)
    return float([l for l in res.stderr.splitlines() if "Peak level dB" in l][-1].split(":")[-1])


def render_loop(src, rate, start, length, gain, wav, ceiling=PEAK_DB):
    """Cut, level and splice the loop into `wav`.

    Works on [start - MARGIN, start + length + FADE + MARGIN] so the limiter's
    look-ahead settles before the window and after the tail, then cuts the
    window and the FADE tail out of it, sample-exact.
    """
    lead = min(MARGIN, start)
    take = lead + length + FADE + MARGIN
    n_len, n_fade, n_lead = round(length * rate), round(FADE * rate), round(lead * rate)
    graph = (
        f"[0:a]highpass=f={HIGHPASS_HZ},volume={gain:.2f}dB,"
        f"alimiter=limit={10 ** (ceiling / 20):.4f}:attack=0.5:release=5:level=disabled:latency=1,"
        f"atrim=start_sample={n_lead}:end_sample={n_lead + n_len + n_fade},asetpts=N/SR/TB,asplit[a][b];"
        f"[a]atrim=start_sample={n_len}:end_sample={n_len + n_fade},asetpts=N/SR/TB[tail];"
        f"[b]atrim=end_sample={n_len},asetpts=N/SR/TB[body];"
        f"[tail][body]acrossfade=ns={n_fade}:c1=qsin:c2=qsin[out]"
    )
    run(["ffmpeg", "-y", "-v", "error", "-ss", str(start - lead), "-t", str(take), "-i", src,
         "-filter_complex", graph, "-map", "[out]", "-c:a", "pcm_f32le", str(wav)])
    return n_len


def build_one(sound, originals, out_dir):
    matches = glob.glob(os.path.join(originals, f"{sound['freesoundId']}__*"))
    if len(matches) != 1:
        sys.exit(f"{sound['id']}: expected one original named {sound['freesoundId']}__* in {originals}")
    src = matches[0]
    rate, channels = probe(src)
    start, length = float(sound["start"]), float(sound["length"])
    wav = out_dir / f"{sound['id']}.wav"
    ogg = out_dir / f"{sound['id']}.ogg"

    # Raise the gain towards TARGET_LUFS; every dB the limiter swallows is
    # put back, until it has swallowed MAX_LIMITING_LOSS_DB in total.
    source = loudness_of(src, start, length, highpass=True)
    gain = TARGET_LUFS - source
    for _ in range(6):
        n_len = render_loop(src, rate, start, length, gain, wav)
        out = loudness_of(wav)
        loss = gain - (out - source)
        short = TARGET_LUFS - out
        if short < 0.3 or loss >= MAX_LIMITING_LOSS_DB:
            break
        gain += min(short, MAX_LIMITING_LOSS_DB - loss + 0.5)

    # Then make sure the encoded file does not overshoot. What overshoots is
    # the codec ringing around peaks the limiter already holds at its ceiling,
    # so it is the ceiling that comes down, not the gain.
    ceiling = PEAK_DB
    for attempt in range(5):
        run(["oggenc", "--quiet", "-q", OGG_QUALITY, "-o", str(ogg), str(wav)])
        over = decoded_peak_db(ogg) - MAX_DECODED_PEAK_DB
        if over <= 0:
            break
        if attempt == 4:
            sys.exit(f"{sound['id']}: decoded peak still {over:.1f} dB over {MAX_DECODED_PEAK_DB} dBFS")
        ceiling -= over + 0.2
        render_loop(src, rate, start, length, gain, wav, ceiling)
    out = loudness_of(wav)
    wav.unlink()

    data = ogg.read_bytes()
    return {
        "id": sound["id"],
        "file": ogg.name,
        "size": len(data),
        "sha256": hashlib.sha256(data).hexdigest(),
        "sampleRate": rate,
        "channels": channels,
        "frames": n_len,
        "gainDb": round(gain, 2),
        "ceilingDb": round(ceiling, 2),
        "lufs": round(out, 1),
    }


def credits(manifest):
    lines = [
        "# Ambient sounds — credits",
        "",
        "Lettera's ambient sounds are field recordings from [Freesound](https://freesound.org),",
        "all released under [Creative Commons 0](https://creativecommons.org/publicdomain/zero/1.0/)",
        "(public domain). Attribution is not required; it is given here anyway.",
        "",
        "| Sound | Recording | Author |",
        "|---|---|---|",
    ]
    for s in manifest["sounds"]:
        url = f"https://freesound.org/s/{s['freesoundId']}/"
        lines.append(f"| `{s['id']}` | [{s['title']}]({url}) | {s['author']} |")
    lines += [
        "",
        "## Processing applied",
        "",
        "`scripts/ambient/build.py` cuts the steadiest stretch of each recording,",
        f"removes rumble below {HIGHPASS_HZ} Hz, brings every sound to {TARGET_LUFS:g} LUFS",
        f"(fires somewhat less: the limiter may cost at most {MAX_LIMITING_LOSS_DB:g} dB of loudness),",
        f"limits peaks to {PEAK_DB:g} dBFS, keeps the decoded file under {MAX_DECODED_PEAK_DB:g} dBFS,",
        f"bakes a {FADE:g} s equal-power crossfade",
        "into the loop seam and encodes to Ogg Vorbis (`oggenc -q 4`).",
        "",
    ]
    return "\n".join(lines)


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--originals", required=True, help="directory holding the Freesound originals")
    ap.add_argument("--out", default=str(HERE / "out"), help="where the .ogg release assets go")
    args = ap.parse_args()

    manifest = json.loads((HERE / "sounds.json").read_text())
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    entries = []
    for sound in manifest["sounds"]:
        entry = build_one(sound, args.originals, out_dir)
        entries.append(entry)
        print(f"{entry['id']:18} {entry['size'] / 1e6:5.2f} MB  {entry['channels']}ch "
              f"{entry['sampleRate']} Hz  {entry['frames'] / entry['sampleRate']:6.1f} s  gain {entry['gainDb']:+.1f} dB  {entry['lufs']} LUFS")

    CATALOG.write_text(json.dumps({"release": manifest["release"], "sounds": entries}, indent=2) + "\n")
    (HERE / "CREDITS.md").write_text(credits(manifest))
    total = sum(e["size"] for e in entries)
    print(f"total {total / 1e6:.1f} MB → {out_dir}; catalog → {CATALOG.relative_to(REPO)}")


if __name__ == "__main__":
    main()
