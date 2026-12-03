"""Master the four Studio exports and ElevenLabs WAV takes, serially with one encoder thread."""
import argparse
import re
import subprocess
from tempfile import TemporaryDirectory

import numpy as np
import soundfile as sf
from pathlib import Path

SONGS = {
    "last-ferry-home": "37c42370-69b7-48ef-8d77-2ccaa70f93ee",
    "third-shift": "540a863a-2de5-41fe-9857-8d5ae0d8f023",
    "channel-nine": "329900d5-b1fe-4aa6-8c36-255fc8cd3e83",
    "deposit-slip": "02bbcd32-6b7b-4a3c-ae62-7beff66b167d",
}
# Remove subsonics and tame close-mic resonances before positioning in Web Audio.
FOLEY = {
    "radiator": (95, 6400), "sink": (115, 7700), "neighbor": (47, 710),
    "cooling": (135, 8500), "drain": (135, 6300), "relay": (85, 6700),
    "fridge": (44, 2200), "ballast": (65, 3200),
}

def music_bounds(path):
    # Studio's multitrack export pads each WAV to the project end.
    with sf.SoundFile(path) as audio:
        rate = audio.samplerate
        step = max(1, rate // 20)
        first, last, offset = None, 0, 0
        for block in audio.blocks(blocksize=step, dtype="float32"):
            if abs(block).max() > .001:
                if first is None:
                    first = offset
                last = offset + step
            offset += step
        if first is None:
            raise ValueError(f"Silent Studio track: {path}")
        return max(0, first / rate - .08), min(len(audio) / rate, last / rate + .25)


def close_loop(source, target):
    samples, rate = sf.read(source, dtype="float32", always_2d=True)
    overlap = round(rate * .09)
    phase = np.linspace(0, np.pi / 2, overlap, dtype="float32")[:, None]
    samples[-overlap:] = samples[-overlap:] * np.cos(phase) + samples[:overlap] * np.sin(phase)
    sf.write(target, samples[overlap:], rate, subtype="FLOAT")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path)
    parser.add_argument("output", type=Path)
    parser.add_argument("--ffmpeg", default="ffmpeg")
    args = parser.parse_args()
    args.output.mkdir(parents=True, exist_ok=True)
    with TemporaryDirectory() as temporary:
        master(args, Path(temporary))


def master(args, temporary):
    for name in [*SONGS, *FOLEY]:
        music = name in SONGS
        source = args.source / (name + ".wav")
        if not source.is_file():
            raise FileNotFoundError(source)
        if name in ("fridge", "ballast"):
            loop = temporary / (name + ".wav")
            close_loop(source, loop)
            source = loop
        cmd = [args.ffmpeg, "-hide_banner", "-nostats", "-threads", "1", "-filter_threads", "1", "-i", str(source)]
        if music:
            start, end = music_bounds(source)
            print(f"{name}: Studio range {start:.2f} to {end:.2f} seconds", flush=True)
            chain = f"atrim=start={start:.3f}:end={end:.3f},asetpts=PTS-STARTPTS,aformat=channel_layouts=mono,highpass=f=95,lowpass=f=6700,equalizer=f=1800:t=q:w=1.15:g=1.8"
        else:
            lo, hi = FOLEY[name]
            chain = f"aformat=channel_layouts=mono,highpass=f={lo},lowpass=f={hi}"
        log = subprocess.run(cmd + ["-af", chain + ",ebur128=peak=true", "-f", "null", "-"], capture_output=True, text=True, check=True).stderr
        summary = log.rsplit("Summary:", 1)[-1]
        loudness = float(re.search(r"I:\s+([-\d.]+) LUFS", summary)[1])
        peak = float(re.search(r"Peak:\s+([-\d.]+) dBFS", summary)[1])
        gain = -16 - loudness if music else min(-5 - peak, 30)
        filters = chain + f",volume={gain:.2f}dB"
        if music:
            filters += ",alimiter=limit=0.73:attack=5:release=75:level=0"
        output = args.output / (name + ".ogg")
        subprocess.run(cmd + ["-af", filters, "-y", "-vn", "-map_metadata", "-1", "-c:a", "libopus",
                              "-threads", "1", "-ar", "48000", "-b:a", "64k" if music else "48k", str(output)],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE)
        print(f"{name:18} {output.stat().st_size:8} bytes", flush=True)


if __name__ == "__main__":
    main()
