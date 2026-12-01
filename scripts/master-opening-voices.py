"""Master the original campaign dialogue exports. Requires numpy, scipy, soundfile and FFmpeg with loudnorm/libopus."""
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


RESCUE = {
    "m03_started": [(0, 'room'), (5.185, 'near'), (7.225, 'room'), (13.755, 'near'), (14.945, 'room'), (21.035, 'room'), (27.9, 'room'), (31.315, 'room')],
    "m03_worker_recruited": [(0, 'shelter'), (1.675, 'near'), (2.825, 'shelter'), (7.585, 'near')],
    "m03_alarm": [(0, 'yard'), (3.75, 'near')],
    "m03_quiet_exit": [(0, 'near'), (2.775, 'near')],
    "m03_worker_boarded": [(0, 'cab'), (1.93, 'cab')],
    "m03_worker_safe": [(0, 'room'), (4.22, 'room'), (6.745, 'room')],
    "m03_completed": [(0, 'room'), (6.745, 'near'), (8.76, 'room'), (12.785, 'near'), (14.17, 'room'), (15.875, 'near')],
    "m03_worker_downed": [(0, 'near'), (2.61, 'near')],
}
SIREN_TEST = {
    'm04_started': [(0, 'room'), (5.545, 'near'), (7.155, 'room')],
    'm04_line': [(0, 'cab'), (2.94, 'cab')],
    'm04_siren': [(0, 'cab'), (4.35, 'cab'), (7.34, 'cab')],
    'm04_relay': [(0, 'yard'), (3.485, 'cab'), (5.155, 'yard')],
    'm04_completed': [(0, 'room'), (5.695, 'near'), (7.875, 'room')],
}

PAGER_READ_SECONDS = 4.8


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
    reflections = {"room": [(.019, .042), (.034, .026)], "shelter": [(.016, .074), (.045, .038)],
                   "cab": [(.007, .045), (.012, .023)], "yard": [(.061, .10), (.104, .047)]}
    if style in reflections:
        for seconds, gain in reflections[style]:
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


def spot_effects(audio, seed):
    rng = np.random.default_rng(seed)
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

    return impact, friction


def harbor_foley(scene, audio):
    impact, friction = spot_effects(audio, 812)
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



def rescue_foley(scene, audio):
    impact, friction = spot_effects(audio, 1998)
    boot = [(83, 24, 1), (177, 40, .36), (391, 65, .15)]
    hinge = [(470, 22, 1), (1260, 42, .40), (2430, 57, .23)]
    if scene == 'm03_started':
        # Chair drawn back when Inez offers Mara a seat.
        friction(1.53, .35, 180, 1700, .10, 23)
        impact(1.89, boot, .033)
    elif scene == 'm03_worker_recruited':
        friction(1.56, .16, 700, 4900, .06)
        impact(1.69, [(680, 58, 1), (2500, 88, .4)], .021)
    elif scene == 'm03_alarm':
        # Guard plants his heel on the yard apron. The command carries off the steel.
        impact(.01, boot, .077)
        friction(.45, .20, 280, 4100, .078)
    elif scene == 'm03_quiet_exit':
        impact(.01, hinge, .019)
        for at, level in [(2.39, .075), (2.75, .047)]:
            impact(at, boot, level)
            friction(at + .02, .13, 500, 5200, .065)
    elif scene == 'm03_worker_boarded':
        friction(.015, .19, 180, 2200, .088)
        impact(.20, [(76, 21, 1), (177, 31, .50), (495, 62, .26)], .10)
        impact(1.68, [(1070, 67, 1), (2380, 94, .45)], .039)
    elif scene == 'm03_worker_safe':
        # Mercer sets a plate down in the pause after his welcome.
        friction(3.93, .21, 360, 2240, .041)
        impact(4.13, [(1240, 30, 1), (2680, 51, .37)], .033)
    elif scene == 'm03_completed':
        friction(.74, .26, 900, 4800, .074, 15)
        at = RESCUE[scene][-1][0]
        # An incoming written page interrupts the conversation before Mara answers.
        t = np.arange(round(.125 * RATE)) / RATE
        ring = .048 * (np.sin(2 * np.pi * 1850 * t) + .22 * np.sin(2 * np.pi * 3700 * t))
        ring *= np.minimum(1, t * 280) * np.minimum(1, (t[-1] - t) * 160)
        for delay in [.04, .235]:
            start = round((at + delay) * RATE)
            audio[start:start + len(ring)] += ring
    elif scene == 'm03_worker_downed':
        impact(.04, boot, .065)
        friction(.08, .38, 280, 3150, .10)



def siren_foley(scene, audio):
    impact, friction = spot_effects(audio, 417)
    switch = [(480, 45, 1), (1240, 69, .62), (2870, 104, .28)]
    if scene == 'm04_siren':
        # Two pitches from the same horn rotor. The distant wall return decays into Tess's first breath.
        audio = np.concatenate((np.zeros(round(2.8 * RATE)), audio))
        t = np.arange(round(3.1 * RATE)) / RATE
        hz = np.interp(t, [0, .62, 1.13, 1.68, 2.23, 3.1], [178, 326, 331, 436, 432, 236])
        phase = np.cumsum(hz / RATE * 2 * np.pi)
        env = np.interp(t, [0, .45, .96, 1.24, 1.64, 2.28, 2.75, 3.1], [0, .85, .91, .48, 1, .89, .1, 0])
        horn = .144 * env * (np.sin(phase) + .34*np.sin(2*phase+.3) + .21*np.sin(3*phase)) * (.92+.08*np.sin(2*np.pi*8*t))
        for delay, gain in [(0, 1), (.084,.27), (.173,.12)]:
            at = round(delay*RATE)
            audio[at:at+len(t)] += gain*horn
    elif scene == 'm04_started':
        impact(.95, switch, .059)
        friction(1.04, .23, 1200, 4100, .037)
    elif scene == 'm04_line':
        impact(.08, [(1240,32,1), (2480,50,.15)], .068)
    elif scene == 'm04_relay':
        friction(.93,.35,650,4700,.09)
        impact(2.11,switch,.12)
        impact(3.24,[(317,29,1),(798,62,.7),(1790,82,.3)],.135)
    elif scene == 'm04_completed':
        impact(3.44,switch,.057)
        friction(5.49,.22,750,4500,.044)
    return audio


def render(scene, source, output, scratch, ffmpeg):
    audio, rate = sf.read(source / (scene + ".mp3"), always_2d=True)
    divisor = math.gcd(rate, RATE)
    audio = resample_poly(audio.mean(axis=1), RATE // divisor, rate // divisor)
    if scene == 'm01_bonus_lost':
        # Excise the stray vocalization between Mara and Tess at silent boundaries.
        audio = np.concatenate((audio[:round(1.25 * RATE)], audio[round(2.21 * RATE):]))
    turns = (SCENES | BALANCE | HARBOR | RESCUE | SIREN_TEST)[scene]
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
    elif scene in RESCUE:
        if scene == 'm03_completed':
            split = round(turns[-1][0] * RATE)
            audio = np.concatenate((audio[:split], np.zeros(round(PAGER_READ_SECONDS * RATE)), audio[split:]))
        rescue_foley(scene, audio)
    elif scene in SIREN_TEST:
        audio = siren_foley(scene, audio)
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
    parser.add_argument('--mission', choices=['P00', 'M01', 'M02', 'M03', 'M04'], default='P00')
    args = parser.parse_args()
    selection = {'P00': SCENES, 'M01': BALANCE, 'M02': HARBOR, 'M03': RESCUE, 'M04': SIREN_TEST}[args.mission]
    for scene in selection:
        if not (args.source / (scene + ".mp3")).is_file():
            parser.error(f"Missing original export for {scene}")
    args.output.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as scratch:
        print(json.dumps({scene: render(scene, args.source, args.output, Path(scratch) / "meter.wav", args.ffmpeg)
                          for scene in selection}, indent=2))

