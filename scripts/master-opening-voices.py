"""Master the original P00 or M01 dialogue exports. Requires numpy, scipy, soundfile and FFmpeg with loudnorm/libopus."""
import argparse
import json
import math
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, resample_poly, sosfilt

RATE = 48000
# Each turn begins in the gap between performers. Positions are on the original dialogue timeline.
SCENES = {
    "delivery": [(0, "phone"), (3.51, "near"), (5.04, "phone")],
    "ticket": [(0, "room")],
    "collect": [(0, "room"), (5.58, "room"), (7.82, "room")],
    "escape": [(0, "dispatch"), (3.40, "near")],
    "return": [(0, "dispatch"), (3.22, "near")],
    "debrief": [(0, "room")],
    "complete": [(0, "room"), (3.28, "room"), (4.53, "room"), (10.76, "tape"), (14.48, "room"), (15.65, "room")],
    "target_wrecked": [(0, "near"), (2.20, "dispatch")],
    "vehicle_repaired": [(0, "room")],
    "pursuit_searching": [(0, "dispatch"), (2.18, "near")],
}

BALANCE = {
    "m01_started": [(0, 'room'), (6.4, 'near'), (7.64, 'room'), (13.4, 'dispatch'), (15.32, 'room'), (19.88, 'near')],
    "m01_collected": [(0, 'near'), (3.94, 'near'), (5.65, 'dispatch')],
    "m01_bonus_lost": [(0, 'near'), (1.23, 'dispatch')],
    "m01_stranger": [(0, 'room'), (4.54, 'room'), (7.01, 'room'), (8.58, 'room'), (11.15, 'room'), (14.32, 'room'), (16.8, 'room')],
    "m01_completed": [(0, 'dispatch'), (7.04, 'room'), (11.12, 'near')],
}


def band(signal, low, high):
    sections = butter(3, [low, high], btype="bandpass", fs=RATE, output="sos")
    return sosfilt(sections, signal)


def meter(ffmpeg, path):
    args = [ffmpeg, "-hide_banner", "-nostats", "-i", str(path), "-af",
            "loudnorm=I=-17:TP=-2:LRA=8:print_format=json", "-f", "null", "-"]
    log = subprocess.run(args, check=True, capture_output=True, text=True).stderr
    report = json.loads(log[log.rindex("{"):log.rindex("}") + 1])
    return float(report["input_i"]), float(report["input_tp"])


def perspective(samples, style):
    bands = {"phone": (300, 3500), "dispatch": (220, 4200), "tape": (180, 3300)}
    if style in bands:
        if style == "tape":
            index = np.arange(len(samples))
            drift = 9 * np.sin(2 * np.pi * 2.9 * index / RATE) + 1.4 * np.sin(2 * np.pi * 27 * index / RATE)
            samples = np.interp(index + drift, index, samples)
        return np.tanh(band(samples, *bands[style]) * 1.5)
    samples = band(samples, 65, 16400)
    if style == "room":
        for seconds, gain in [(.019, .042), (.034, .026)]:
            delay = round(seconds * RATE)
            samples[delay:] += samples[:-delay] * gain
    return samples


def add_transport(samples):
    rng = np.random.default_rng(1989)
    samples += band(rng.normal(size=len(samples)), 1400, 6800) * .005
    time = np.arange(int(.11 * RATE)) / RATE
    impact = band(np.random.default_rng(19).normal(size=len(time)), 600, 5200)
    click = (impact * .36 + np.sin(2 * np.pi * 730 * time) * .28) * np.exp(-68 * time)
    release = (click[::-1] * .48)[-int(.085 * RATE):]
    samples[:len(click)] += click * .28 * np.hanning(len(click))
    samples[-len(release):] += release * .28 * np.hanning(len(release))


def balance_foley(scene, audio):
    # Sound sources share the scene clock so they pause and seek with dialogue.
    def lay(at, samples):
        first = round(at * RATE)
        audio[first:first + len(samples)] += samples

    def metal(at, partials, level):
        t = np.arange(round(.36 * RATE)) / RATE
        sound = sum(np.sin(2 * np.pi * hz * t) * np.exp(-decay * t) for hz, decay in partials)
        lay(at, level * sound * np.minimum(1, t * 1400))

    if scene == 'm01_started':
        # A ratchet stops on the bench as Tess gives the job terms.
        for at, level in [(1.79, .025), (1.85, .012), (1.91, .007)]:
            metal(at, [(820, 38), (2230, 51), (3811, 83)], level)
    elif scene == 'm01_collected':
        # A tired starter winds up and catches under the customer's first pause.
        t = np.arange(round(.48 * RATE)) / RATE
        cycle = 2 * np.pi * (44 * t + 64 * t ** 2)
        pulses = (.6 + .4 * np.sin(2 * np.pi * 11 * t)) ** 2
        lay(1.12, .075 * (np.sin(cycle) + .29 * np.sin(3 * cycle)) * pulses * np.hanning(len(t)))
    elif scene == 'm01_bonus_lost':
        metal(.94, [(138, 14), (425, 28), (613, 39)], .046)
    elif scene == 'm01_stranger':
        # Two restrained heel strikes as the visitor turns to leave.
        for at, level in [(14.12, .047), (14.55, .030)]:
            metal(at, [(72, 22), (143, 50), (465, 95)], level)
    elif scene == 'm01_completed':
        t = np.arange(round(.09 * RATE)) / RATE
        static = band(np.random.default_rng(217).normal(size=len(t)), 1100, 3900)
        lay(6.90, .045 * static * np.hanning(len(t)))


def render(scene, source, output, scratch, ffmpeg):
    audio, rate = sf.read(source / (scene + ".mp3"), always_2d=True)
    divisor = math.gcd(rate, RATE)
    audio = resample_poly(audio.mean(axis=1), RATE // divisor, rate // divisor)
    if scene == 'm01_bonus_lost':
        # Excise the stray vocalization between Mara and Tess at silent boundaries.
        audio = np.concatenate((audio[:round(1.25 * RATE)], audio[round(2.21 * RATE):]))
    turns = (BALANCE if scene in BALANCE else SCENES)[scene]
    ends = [round(t * RATE) for t, _ in turns[1:]] + [len(audio)]
    for (start, style), end in zip(turns, ends):
        first = round(start * RATE)
        samples = perspective(audio[first:end], style)
        sf.write(scratch, samples, RATE, subtype="FLOAT")
        loudness, _ = meter(ffmpeg, scratch)
        samples *= 10 ** (np.clip(-17 - loudness, -12, 12) / 20)
        if style == "tape":
            add_transport(samples)
        magnitude = abs(samples)
        samples = np.sign(samples) * np.where(magnitude > .67, .67 + .11 * np.tanh((magnitude - .67) / .11), magnitude)
        samples[:144] *= np.linspace(0, 1, 144)
        samples[-240:] *= np.linspace(1, 0, 240)
        audio[first:end] = samples
    if scene in BALANCE:
        balance_foley(scene, audio)
    sf.write(scratch, audio, RATE, subtype="PCM_24")
    target = output / (scene + ".ogg")
    command = [ffmpeg, "-v", "error", "-y", "-i", str(scratch)]
    codec = ["-c:a", "libopus", "-b:a", "80k"]
    with tempfile.TemporaryDirectory(dir=output) as work:
        staged = Path(work) / target.name
        subprocess.run(command + codec + ["-application", "audio", str(staged)], check=True)
        loudness, peak = meter(ffmpeg, staged)
        if loudness < -18:
            adjustment = f"volume={-17.5 - loudness}dB,alimiter=limit=0.78:level=false"
            subprocess.run(command + ["-af", adjustment] + codec + [str(staged)], check=True)
            loudness, peak = meter(ffmpeg, staged)
        if not (-19 <= loudness <= -15 and peak <= -1):
            raise ValueError(f"{scene} outside mastering range: {loudness} LUFS, {peak} dBTP")
        staged.replace(target)
    return {"seconds": round(len(audio) / RATE, 3), "LUFS": loudness, "dBTP": peak}


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("source", type=Path, help="Original MP3s named by scene key")
    parser.add_argument("output", type=Path, help="Destination for game-ready Opus files")
    parser.add_argument("--ffmpeg", default="ffmpeg")
    parser.add_argument('--mission', choices=['P00', 'M01'], default='P00')
    args = parser.parse_args()
    selection = BALANCE if args.mission == 'M01' else SCENES
    for scene in selection:
        if not (args.source / (scene + ".mp3")).is_file():
            parser.error(f"Missing original export for {scene}")
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as scratch:
        print(json.dumps({scene: render(scene, args.source, args.output, Path(scratch) / "meter.wav", args.ffmpeg)
                          for scene in selection}, indent=2))

