"""Master the doc 53 incident barks and write game/incident-voice-takes.ts.

Usage: python scripts/master-incident-voices.py INPUT_DIRECTORY [OUTPUT_DIRECTORY]
INPUT_DIRECTORY holds one ElevenLabs download per take, named <key>.g1.mp3 (first variation) after INCIDENT_TAKES in
game/world-incident-content.ts. OUTPUT_DIRECTORY defaults to public/audio/incidents.
Requires FFmpeg with libopus and loudnorm (set INCIDENT_FFMPEG), NumPy, SciPy and SoundFile.
"""
import argparse
import json
import math
import os
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt

RATE = 48_000
ROOT = Path(__file__).resolve().parent.parent
FFMPEG = os.environ.get('INCIDENT_FFMPEG', 'ffmpeg')
TARGET = -18.5
# Open street: a shopfront close behind the speaker and the far side of the road.
LOW, HIGH, REFLECTIONS = 95, 9200, [(24, .12), (71, .045)]


def takes():
    source = (ROOT / 'game/world-incident-content.ts').read_text(encoding='utf-8')
    return re.findall(r"\{ key: '([a-z-]+)', role: '[a-z-]+', text: ", source)


def decode(path):
    result = subprocess.run([FFMPEG, '-v', 'error', '-i', str(path), '-ac', '1',
                             '-ar', str(RATE), '-f', 'f32le', 'pipe:1'], check=True, capture_output=True)
    return np.frombuffer(result.stdout, '<f4').astype(float)


def trim(samples):
    # Keep the breath before the line and a short tail after it.
    block = round(RATE * .008)
    padded = np.pad(samples, (0, -len(samples) % block))
    energy = np.sqrt(np.mean(padded.reshape(-1, block) ** 2, axis=1))
    active = np.flatnonzero(energy > max(.00018, max(energy) * .004))
    if not len(active):
        raise ValueError('Silent source')
    start = max(0, active[0] * block - round(RATE * .035))
    end = min(len(samples), (active[-1] + 1) * block + round(RATE * .07))
    result = samples[start:end].copy()
    result[:96] *= np.linspace(0, 1, 96)
    fade = min(len(result) // 2, round(RATE * .028))
    result[-fade:] *= np.linspace(1, 0, fade) ** 2
    return result


def band(samples, low, high):
    return sosfilt(butter(2, [low, high], btype='bandpass', fs=RATE, output='sos'), samples)


def place(samples):
    direct = np.tanh(1.15 * band(samples, LOW, HIGH)) / 1.15
    reflected = band(direct, 170, 3700)
    result = np.pad(direct, (0, round(RATE * REFLECTIONS[-1][0] / 1000)))
    for ms, level in REFLECTIONS:
        offset = round(RATE * ms / 1000)
        result[offset:offset + len(direct)] += level * reflected
    return result


def measure(path):
    args = [FFMPEG, '-hide_banner', '-nostats', '-i', str(path), '-af',
            'loudnorm=I=-18:TP=-2:LRA=7:print_format=json', '-f', 'null', '-']
    log = subprocess.run(args, check=True, capture_output=True, text=True).stderr
    data = json.loads(log[log.rindex('{'):log.rindex('}') + 1])
    return float(data['input_i']), float(data['input_tp'])


def master(source, dest, key):
    samples = place(trim(decode(source)))
    with tempfile.TemporaryDirectory(dir=dest) as work:
        wav = Path(work) / 'mix.wav'
        ogg = Path(work) / f'{key}.ogg'
        sf.write(wav, samples, RATE, subtype='FLOAT')
        loudness, _ = measure(wav)
        if not math.isfinite(loudness):
            raise ValueError(f'{key}: no measurable signal')
        gain = TARGET - loudness
        for _ in range(4):
            filters = f'volume={gain:.4f}dB,alimiter=limit=0.74:attack=3:release=55:level=false:latency=true'
            subprocess.run([FFMPEG, '-v', 'error', '-y', '-i', str(wav), '-af', filters,
                            '-c:a', 'libopus', '-b:a', '80k', '-ar', str(RATE), str(ogg)], check=True)
            loudness, peak = measure(ogg)
            if abs(loudness - TARGET) <= .85 and peak <= -1.4:
                break
            gain += min(TARGET - loudness, -1.75 - peak) if peak > -1.4 else TARGET - loudness
        else:
            raise ValueError(f'{key}: encode outside master range ({loudness}, {peak})')
        seconds = round(len(decode(ogg)) / RATE, 3)
        ogg.replace(dest / ogg.name)
        return dict(seconds=seconds, lufs=round(loudness, 2), dBTP=round(peak, 2))


def manifest(report):
    rows = '\n'.join(f"  '{key}': {value['seconds']}," for key, value in report.items())
    return f"""// Written by scripts/master-incident-voices.py from the mastered files. Do not edit by hand.
import {{ INCIDENT_TAKES }} from './world-incident-content';

/** Length in seconds of each mastered doc 53 bark in public/audio/incidents. */
export const INCIDENT_TAKE_SECONDS: Readonly<Record<string, number>> = {{
{rows}
}};

/** The recorded take of a bark, when the person saying it is the one it was recorded by. */
export function incidentTake(text: string, role?: string): {{ key: string; file: string; seconds: number }} | undefined {{
  const take = INCIDENT_TAKES.find(take => take.text === text && take.role === role);
  const seconds = take && INCIDENT_TAKE_SECONDS[take.key];
  return take && seconds ? {{ key: take.key, file: 'audio/incidents/' + take.key + '.ogg', seconds }} : undefined;
}}
"""


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path)
    parser.add_argument('dest', type=Path, nargs='?', default=ROOT / 'public/audio/incidents')
    args = parser.parse_args()
    args.dest.mkdir(exist_ok=True, parents=True)
    report = {key: master(args.source / f'{key}.g1.mp3', args.dest, key) for key in takes()}
    (ROOT / 'game/incident-voice-takes.ts').write_text(manifest(report), encoding='utf-8')
    print(json.dumps(report, indent=2))
