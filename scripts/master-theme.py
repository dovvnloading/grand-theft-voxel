"""Render the title stream and the gameplay edits from the approved stereo WAV."""

import argparse
from pathlib import Path
import subprocess
import tempfile

import numpy as np
import soundfile as sf


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("master", type=Path)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument("--output", type=Path, default=Path("public/audio/theme"))
    args = parser.parse_args()
    master, rate = sf.read(args.master, dtype="float32", always_2d=True)
    if rate != 48000 or master.shape[1] != 2 or len(master) / rate < 187.7:
        parser.error("Use the approved 48 kHz stereo export of the full theme.")

    args.output.mkdir(parents=True, exist_ok=True)

    def sample(seconds):
        return round(seconds * rate)

    def cut(start, end, attack, release):
        audio = master[sample(start):sample(end)].copy()
        if attack:
            audio[:sample(attack)] *= np.linspace(0, 1, sample(attack))[:, None] ** 2
        if release:
            audio[-sample(release):] *= np.linspace(1, 0, sample(release))[:, None] ** 2
        return audio

    # Eight bars at 150 BPM. Crossfade the continued tail into the loop's
    # opening pickup, just before the next downbeat, for a continuous seam.
    start, end = 41.565, 54.365
    pursuit = cut(start, end, 0, 0)
    handle = sample(.038)
    blend = .5 - .5 * np.cos(np.linspace(0, np.pi, handle))[:, None]
    pursuit[:handle] = master[sample(end):sample(end) + handle] * (1 - blend) + pursuit[:handle] * blend

    edits = {
        "opening": (cut(0, 22.36, .014, 2.20), 2.1),
        "pursuit": (pursuit, -2.9),
        "escape": (cut(108.765, 115.165, .018, 1.48), -1.2),
        "success": (cut(180.765, len(master) / rate, .014, .32), -4.0),
    }

    with tempfile.TemporaryDirectory() as temp:
        staging = Path(temp) / "edit.wav"
        for name, (audio, gain) in edits.items():
            sf.write(staging, audio, rate, subtype="FLOAT")
            subprocess.run([
                args.ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", str(staging),
                "-map_metadata", "-1", "-af", f"volume={gain}dB", "-c:a", "libopus", "-b:a", "144k",
                str(args.output / (name + ".ogg")),
            ], check=True)

    subprocess.run([
        args.ffmpeg, "-nostdin", "-hide_banner", "-loglevel", "error", "-y", "-i", str(args.master),
        "-map_metadata", "-1", "-metadata", "title=Rising Tides: Syndicate (Main Theme)",
        "-af", "volume=-3.4dB", "-c:a", "libmp3lame", "-b:a", "192k", str(args.output / "theme.mp3"),
    ], check=True)


if __name__ == "__main__":
    main()
