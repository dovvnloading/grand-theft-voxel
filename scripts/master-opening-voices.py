"""Master the original P00, M01 or M02 dialogue exports. Requires numpy, scipy, soundfile and FFmpeg with loudnorm/libopus."""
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


HARBOR = {
    "m02_started": [(0, 'room'), (5.83, 'near'), (7.29, 'room'), (11.91, 'room'), (16.57, 'near'), (19.95, 'room')],
    "m02_collected": [(0, 'dispatch'), (3.94, 'near'), (5.88, 'dispatch'), (8.15, 'dispatch')],
    "m02_pressure": [(0, 'dispatch'), (6.6, 'dispatch'), (10.89, 'near'), (14.34, 'dispatch'), (22.23, 'dispatch')],
    "m02_choice_cargo": [(0, 'near'), (2.92, 'dispatch'), (7.01, 'dispatch')],
    "m02_choice_partner": [(0, 'near'), (4.2, 'dispatch'), (7.33, 'dispatch')],
    "m02_partner_rescued": [(0, 'near'), (2.36, 'near'), (6.25, 'near')],
    "m02_completed_help": [(0, 'dispatch'), (4.96, 'near'), (9.27, 'dispatch'), (14.14, 'near')],
    "m02_completed_cargo": [(0, 'dispatch'), (4.62, 'near'), (5.45, 'dispatch'), (9.63, 'dispatch'), (14.36, 'near')],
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


def harbor_foley(scene, audio):
    rng = np.random.default_rng(812)
    # Short spot effects sit in the actors' breaths. Continuous engine and weather
    # already come from the game and follow the player's position and throttle.
    def impact(at, modes, level, seconds=.33):
        t = np.arange(round(seconds * RATE)) / RATE
        resonances = sum(weight * np.sin(2 * np.pi * freq * t) * np.exp(-decay * t)
                         for freq, decay, weight in modes)
        first = round(at * RATE)
        audio[first:first + len(t)] += level * resonances * np.minimum(1, t * 1100)

    def friction(at, seconds, low, high, level, pulses=0):
        t = np.arange(round(seconds * RATE)) / RATE
        grains = band(rng.normal(size=len(t)), low, high)
        envelope = np.sin(np.pi * t / seconds) ** 2
        if pulses:
            envelope *= .25 + .75 * np.sin(np.pi * pulses * t) ** 6
        first = round(at * RATE)
        audio[first:first + len(t)] += level * grains * envelope

    buckle = [(720, 56, 1), (1760, 80, .58), (3610, 105, .27)]
    timber = [(91, 22, 1), (183, 37, .39), (404, 50, .19)]
    if scene == 'm02_started':
        friction(1.99, .27, 700, 4800, .08, 28)
        impact(2.26, buckle, .036)
    elif scene == 'm02_collected':
        impact(.02, [(82, 17, 1), (229, 32, .42)], .08)
        impact(.10, buckle, .035)
    elif scene == 'm02_pressure':
        friction(.005, .13, 1100, 5200, .095)
        friction(6.51, .09, 1400, 4000, .055)
    elif scene == 'm02_choice_cargo':
        impact(1.37, timber, .058)
        impact(1.48, timber, .023)
    elif scene == 'm02_choice_partner':
        impact(1.24, buckle, .047)
        friction(1.29, .23, 350, 3400, .07)
    elif scene == 'm02_partner_rescued':
        friction(.01, .35, 200, 2400, .095, 19)
        impact(.36, timber, .062)
        impact(2.28, buckle, .041)
    elif scene == 'm02_completed_help':
        # Porcelain against a saucer, with a softer second contact.
        cup = [(1480, 24, 1), (2970, 38, .33), (3980, 60, .21)]
        impact(6.19, cup, .029)
        impact(6.25, cup, .011)
    elif scene == 'm02_completed_cargo':
        impact(2.83, timber, .066)
        for at, level in [(2.9, .026), (2.97, .017), (3.05, .01)]:
            impact(at, [(565, 39, 1), (1290, 58, .65), (2810, 71, .23)], level)



def render(scene, source, output, scratch, ffmpeg):
    audio, rate = sf.read(source / (scene + ".mp3"), always_2d=True)
    divisor = math.gcd(rate, RATE)
    audio = resample_poly(audio.mean(axis=1), RATE // divisor, rate // divisor)
    if scene == 'm01_bonus_lost':
        # Excise the stray vocalization between Mara and Tess at silent boundaries.
        audio = np.concatenate((audio[:round(1.25 * RATE)], audio[round(2.21 * RATE):]))
    turns = (SCENES | BALANCE | HARBOR)[scene]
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
    elif scene in HARBOR:
        harbor_foley(scene, audio)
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
    parser.add_argument('--mission', choices=['P00', 'M01', 'M02'], default='P00')
    args = parser.parse_args()
    selection = {'P00': SCENES, 'M01': BALANCE, 'M02': HARBOR}[args.mission]
    for scene in selection:
        if not (args.source / (scene + ".mp3")).is_file():
            parser.error(f"Missing original export for {scene}")
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as scratch:
        print(json.dumps({scene: render(scene, args.source, args.output, Path(scratch) / "meter.wav", args.ffmpeg)
                          for scene in selection}, indent=2))

