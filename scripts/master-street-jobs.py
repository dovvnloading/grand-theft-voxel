"""Master <job>-vo.mp3, <job>-sfx.wav and the native dead-air-testimony.mp3 exchange.

Usage: python scripts/master-street-jobs.py INPUT_DIRECTORY OUTPUT_DIRECTORY
Requires FFmpeg with libopus, NumPy, SciPy and SoundFile.
"""
import argparse
import json
import math
import os
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

RATE = 48_000
FFMPEG = os.environ.get('LOW_WATER_FFMPEG', 'ffmpeg')
# Corner frequency and early reflections (milliseconds, linear gain) for each location.
PERSPECTIVES = {
    'last-boat': (95, 8700, [(38, .13), (84, .045)]),
    'red-tag': (95, 9000, [(26, .14), (63, .06)]),
    'house-rule': (100, 9700, [(17, .135), (50, .06)]),
    'carbon-copy': (90, 9350, [(23, .14), (49, .055)]),
    'dead-air': (135, 6200, [(14, .09), (40, .04)]),
    'night-audit': (105, 8600, [(15, .12), (34, .07)]),
    'short-count': (100, 9400, [(25, .14), (65, .05)]),
    'last-shift': (100, 9250, [(30, .14), (70, .08)]),
    'white-glove': (95, 9600, [(20, .12), (47, .045)]),
    'cold-type': (110, 9350, [(16, .14), (48, .065)]),
}


def decode(path):
    result = subprocess.run([FFMPEG, '-v', 'error', '-i', str(path), '-ac', '1',
                             '-ar', str(RATE), '-f', 'f32le', 'pipe:1'], check=True, capture_output=True)
    return np.frombuffer(result.stdout, '<f4').astype(float)


def trim(samples, kind):
    # Keep the breath before a line; a prop should answer its input immediately.
    block = round(RATE * .008)
    padded = np.pad(samples, (0, -len(samples) % block))
    energy = np.sqrt(np.mean(padded.reshape(-1, block) ** 2, axis=1))
    active = np.flatnonzero(energy > max(.00018, max(energy) * .004))
    if not len(active):
        raise ValueError('Silent source')
    start = max(0, active[0] * block - round(RATE * (.035 if kind == 'vo' else .008)))
    end = min(len(samples), (active[-1] + 1) * block + round(RATE * .07))
    result = samples[start:end].copy()
    result[:96] *= np.linspace(0, 1, 96)
    fade = min(len(result) // 2, round(RATE * .028))
    result[-fade:] *= np.linspace(1, 0, fade) ** 2
    return result


def band(samples, low, high):
    return sosfilt(butter(2, [low, high], btype='bandpass', fs=RATE, output='sos'), samples)


def place_voice(samples, scene):
    low, high, reflections = PERSPECTIVES[scene]
    direct = np.tanh(1.17 * band(samples, low, high)) / 1.17
    reflected = band(direct, 170, 3700)
    result = np.pad(direct, (0, round(RATE * reflections[-1][0] / 1000)))
    for ms, level in reflections:
        offset = round(RATE * ms / 1000)
        result[offset:offset + len(direct)] += level * reflected
    return result


def measure(path):
    args = [FFMPEG, '-hide_banner', '-nostats', '-i', str(path), '-af',
            'loudnorm=I=-18:TP=-2:LRA=7:print_format=json', '-f', 'null', '-']
    log = subprocess.run(args, check=True, capture_output=True, text=True).stderr
    data = json.loads(log[log.rindex('{'):log.rindex('}') + 1])
    return float(data['input_i']), float(data['input_tp'])


def testimony(samples):
    # Measured gaps of the native June / Mara / June take. Keep the recorded clock for airtime resumption.
    starts = [0, round(4.56 * RATE), round(6.09 * RATE)]
    if len(samples) < starts[-1]:
        raise ValueError('Testimony source is shorter than its third turn')
    result = np.zeros(len(samples))
    with tempfile.TemporaryDirectory() as directory:
        meter_input = Path(directory) / 'turn.wav'
        for index, (start, end) in enumerate(zip(starts, starts[1:] + [len(samples)])):
            part = samples[start:end]
            if index == 1:
                # Mara asks from just beside the capsule. More direct voice and less PA bite.
                direct = band(part, 130, 7300)
                gain, delay, reflection = 1.08, .018, .08
            else:
                direct = band(part, 240, 4200)
                gain, delay, reflection = 1.67, .042, .15
            processed = np.tanh(direct * gain) / gain
            offset = round(delay * RATE)
            processed[offset:] += reflection * band(direct[:-offset], 280, 2900)
            sf.write(meter_input, processed, RATE, subtype='FLOAT')
            loudness, _ = measure(meter_input)
            processed *= 10 ** (min(16, -21 - loudness) / 20)
            result[start:end] = processed
    return result


def master(source, dest, scene, kind):
    original = decode(source)
    samples = testimony(original) if kind == 'testimony' else trim(original, kind)
    if kind == 'vo':
        samples = place_voice(samples, scene)
    target = -22 if kind == 'sfx' else -18.5
    with tempfile.TemporaryDirectory(dir=dest) as work:
        wav = Path(work) / 'mix.wav'
        ogg = Path(work) / f'{scene}-{kind}.ogg'
        sf.write(wav, samples, RATE, subtype='FLOAT')
        source_loudness, _ = measure(wav)
        if not math.isfinite(source_loudness):
            raise ValueError(f'{scene}: no measurable signal')
        gain = target - source_loudness
        for _ in range(5):
            filters = f'volume={gain:.4f}dB,alimiter=limit=0.74:attack=3:release=55:level=false:latency=true'
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', str(wav), '-af', filters,
                            '-c:a', 'libopus', '-b:a', '80k', '-ar', str(RATE), str(ogg)], check=True)
            loudness, peak = measure(ogg)
            tolerance = 2.5 if kind == 'sfx' else .85
            if abs(loudness - target) <= tolerance and peak <= -1.4:
                break
            gain += min(target - loudness, -1.75 - peak) if peak > -1.4 else target - loudness
        else:
            raise ValueError(f'{scene}: encode outside master range ({loudness}, {peak})')
        seconds = round(len(decode(ogg)) / RATE, 3)
        ogg.replace(dest / ogg.name)
        return dict(seconds=seconds, lufs=loudness, dBTP=peak)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('dest', type=Path)
    args = parser.parse_args()
    args.dest.mkdir(exist_ok=True, parents=True)
    report = {}
    for job in PERSPECTIVES:
        for cue, ext in [('vo', 'mp3'), ('sfx', 'wav')]:
            name = f'{job}-{cue}'
            report[name] = master(args.source / f'{name}.{ext}', args.dest, job, cue)
    report['dead-air-testimony'] = master(args.source / 'dead-air-testimony.mp3', args.dest, 'dead-air', 'testimony')
    print(json.dumps(report, indent=2))
