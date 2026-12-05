"""Master the Crown Armored and Late Drop dialogue from the original ElevenLabs takes.

Each original is one multi-speaker take named by its scene key (hx_call.mp3, ...). The script
reads the scene's turns from game/heist-dialogue.ts and cuts the take at the boundaries in PINNED;
for a take with no pins, align() proposes boundaries from its pauses. Each turn gets its listening
perspective: payphone, yard phone, radio, the truck's loudspeaker, the car, the bank hall. The
script then levels each turn and writes mono Opus to public/audio/late-drop. It prints the
HEIST_TAKES table for game/heist-dialogue.ts.

--analyze prints the boundaries, a pitch check and the speech rate per turn without writing anything.
Requires numpy, scipy, soundfile and an FFmpeg build with libopus and loudnorm.
"""
import argparse
import json
import math
import re
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.signal import butter, lfilter, resample_poly, sosfiltfilt

RATE = 48000
HOP = 480
ROOT = Path(__file__).resolve().parent.parent
SCRIPT = ROOT / 'game' / 'heist-dialogue.ts'
SLAM = ROOT / 'public' / 'audio' / 'sfx' / 'foot-contact-heavy-2.ogg'

# Where the listener stands for lines that do not come through a phone, a radio or the loudspeaker.
PLACE = {
    'ca_lockdown': 'yard', 'ca_breached': 'yard', 'ca_drop_first': 'near',
    'hx_call': 'near', 'hx_rally': 'cab', 'hx_badge': 'hall', 'hx_takeover': 'hall', 'hx_key': 'hall',
    'hx_hit': 'hall', 'hx_refuse': 'hall', 'hx_scanner': 'hall', 'hx_handoff': 'cab', 'hx_late': 'cab',
    'hx_pickup': 'cab', 'hx_switch': 'cab', 'hx_clear': 'cab', 'hx_complete': 'room',
}
REFLECTIONS = {
    'room': [(.019, .042), (.034, .026)],
    'cab': [(.007, .045), (.012, .023)],
    'yard': [(.061, .10), (.104, .047)],
    # Marble and glass: Vesper Mutual's banking hall answers back.
    'hall': [(.023, .07), (.041, .05), (.067, .034), (.113, .02)],
}
# Lorraine's face meets the counter between "Then look away." and the code.
SLAM_TURN, SLAM_PAD = ('hx_refuse', 2), .62
# Turn boundaries in seconds on the original take's clock. Each sits in the pause between two
# turns, checked against the take's pitch track and the audio tags in its recorded text.
# align() is only a first guess for new takes: it misplaced boundaries in eight of these fourteen.
PINNED: dict[str, list[float]] = {
    'ca_lockdown': [4.33],
    'ca_drop_first': [5.015, 11.615],
    'hx_call': [7.93, 9.305, 16.49, 18.595, 29.71, 38.24, 39.805],
    'hx_rally': [2.085, 7.45, 11.33, 15.56],
    'hx_badge': [4.45, 8.22],
    'hx_takeover': [9.12],
    'hx_key': [6.625, 11.435],
    'hx_hit': [4.49, 5.905],
    'hx_refuse': [1.805, 3.255],
    # Mara's last shout ends at 5.10; Kian's panting starts at 5.30.
    'hx_handoff': [5.2],
    'hx_pickup': [1.415, 4.435],
    'hx_switch': [1.59],
    'hx_clear': [1.65],
    'hx_complete': [2.005, 6.275, 8.12],
}


def load_script():
    text = SCRIPT.read_text(encoding='utf-8')
    body = text[text.index('export const HEIST_SCRIPT'):text.index('export const HEIST_TAKES')]
    scenes = {}
    for match in re.finditer(r"^ {2}(\w+): \[(.*?)^ {2}\],", body, re.S | re.M):
        scenes[match.group(1)] = re.findall(r"\{ speaker: '([^']*)', text: '([^']*)' \}", match.group(2))
    return scenes


def style_of(scene, speaker):
    if 'PHONE' in speaker:
        return 'phone'
    if 'RADIO' in speaker:
        return 'radio'
    if 'LOUDSPEAKER' in speaker:
        return 'loudspeaker'
    return PLACE[scene]


def load(path):
    audio, rate = sf.read(path, always_2d=True)
    divisor = math.gcd(rate, RATE)
    return resample_poly(audio.mean(axis=1), RATE // divisor, rate // divisor)


def envelope(samples):
    count = len(samples) // HOP
    frames = samples[:count * HOP].reshape(count, HOP)
    level = 10 * np.log10(np.mean(frames ** 2, axis=1) + 1e-12)
    return np.convolve(level, np.ones(3) / 3, mode='same')


def pauses(samples):
    """Speech start and end, and the pauses between them, in seconds."""
    level = envelope(samples)
    speech = level > max(-55, np.percentile(level, 97) - 40)
    voiced = np.flatnonzero(speech)
    first, last = voiced[0], voiced[-1]
    gaps, run = [], None
    for i in range(first, last + 1):
        if not speech[i]:
            run = i if run is None else run
        elif run is not None:
            if i - run >= 6:
                gaps.append((run * HOP / RATE, i * HOP / RATE))
            run = None
    return first * HOP / RATE, (last + 1) * HOP / RATE, gaps


def align(turns, start, end, gaps):
    """Pick one pause per boundary, in order, near where the script's text length puts it."""
    count = len(turns) - 1
    if count == 0:
        return []
    if len(gaps) < count:
        raise ValueError(f'{len(gaps)} pauses for {count} boundaries')
    lengths = np.array([len(text) for _, text in turns], dtype=float)
    expected = start + (end - start) * np.cumsum(lengths)[:-1] / lengths.sum()
    spread = max(.8, .08 * (end - start))
    middle = np.array([(a + b) / 2 for a, b in gaps])
    width = np.array([b - a for a, b in gaps])
    cost = ((middle[None, :] - expected[:, None]) / spread) ** 2 - 2 * np.log(np.maximum(width, .05) / .25)[None, :]
    best = np.full((count, len(gaps)), np.inf)
    back = np.zeros((count, len(gaps)), dtype=int)
    best[0] = cost[0]
    for k in range(1, count):
        running, where = np.inf, -1
        for g in range(len(gaps)):
            if g > 0 and best[k - 1][g - 1] < running:
                running, where = best[k - 1][g - 1], g - 1
            best[k][g], back[k][g] = cost[k][g] + running, where
    picks = [int(np.argmin(best[-1]))]
    for k in range(count - 1, 0, -1):
        picks.append(back[k][picks[-1]])
    return [middle[g] for g in reversed(picks)]


def pitch(samples):
    """Median fundamental of the loud frames, for checking who speaks in each turn."""
    window, found = 2048, []
    low, high = RATE // 400, RATE // 70
    for begin in range(0, len(samples) - window, 960):
        frame = samples[begin:begin + window]
        if np.sqrt(np.mean(frame ** 2)) < .018:
            continue
        spectrum = np.fft.rfft((frame - frame.mean()) * np.hanning(window), 2 * window)
        correlation = np.fft.irfft(np.abs(spectrum) ** 2)[:window]
        correlation /= correlation[0] + 1e-12
        lag = low + int(np.argmax(correlation[low:high]))
        if correlation[lag] > .45:
            found.append(RATE / lag)
    return round(float(np.median(found))) if found else 0


def band(samples, low, high):
    return sosfiltfilt(butter(4, [low, high], btype='bandpass', fs=RATE, output='sos'), samples)


def echo(samples, taps):
    out = samples.copy()
    for seconds, gain in taps:
        delay = round(seconds * RATE)
        out[delay:] += samples[:-delay] * gain
    return out


def perspective(samples, style):
    if style == 'phone':
        return np.tanh(band(samples, 300, 3500) * 1.5)
    if style == 'radio':
        return np.tanh(band(samples, 220, 4200) * 1.5)
    if style == 'loudspeaker':
        # A horn on the truck roof: narrow, driven, slapping off the storefronts.
        return echo(np.tanh(band(samples, 450, 4200) * 2.6), [(.085, .22), (.17, .09)])
    return echo(band(samples, 65, 16400), REFLECTIONS.get(style, []))


def squelch(length, seed):
    """The carrier dropping at the end of a radio turn."""
    noise = np.random.default_rng(seed).standard_normal(length)
    return band(noise, 900, 3800) * np.exp(-np.linspace(0, 6, length)) * .02


def loudness(samples):
    """Integrated loudness after ITU-R BS.1770 K-weighting and gating."""
    weighted = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, .73248077421585], samples)
    weighted = lfilter([1, -2, 1], [1, -1.99004745483398, .99007225036621], weighted)
    block, step = int(.4 * RATE), int(.1 * RATE)
    if len(weighted) < block:
        return -.691 + 10 * np.log10(np.mean(weighted ** 2) + 1e-12)
    power = np.array([np.mean(weighted[s:s + block] ** 2) for s in range(0, len(weighted) - block + 1, step)])
    power = power[-.691 + 10 * np.log10(power + 1e-12) > -70]
    if not len(power):
        return -70.0
    gate = -.691 + 10 * np.log10(power.mean()) - 10
    return -.691 + 10 * np.log10(power[-.691 + 10 * np.log10(power + 1e-12) > gate].mean())


def meter(ffmpeg, path):
    args = [ffmpeg, '-hide_banner', '-nostats', '-i', str(path), '-af',
            'loudnorm=I=-17:TP=-2:LRA=8:print_format=json', '-f', 'null', '-']
    log = subprocess.run(args, check=True, capture_output=True, text=True).stderr
    report = json.loads(log[log.rindex('{'):log.rindex('}') + 1])
    return float(report['input_i']), float(report['input_tp'])


def plan(scene, turns, source):
    audio = load(source / (scene + '.mp3'))
    start, end, gaps = pauses(audio)
    marks = PINNED.get(scene) or align(turns, start, end, gaps)
    lead = max(0.0, start - .04)
    tail = min(len(audio) / RATE, end + .3)
    edges = [lead] + list(marks) + [tail]
    return audio, edges


def render(scene, turns, source, output, scratch, ffmpeg):
    audio, edges = plan(scene, turns, source)
    pieces, clock, takes = [], 0.0, []
    for index, ((speaker, text), begin, finish) in enumerate(zip(turns, edges, edges[1:])):
        style = style_of(scene, speaker)
        samples = perspective(audio[round(begin * RATE):round(finish * RATE)], style)
        samples *= 10 ** (np.clip(-17 - loudness(samples), -10, 8) / 20)
        if style == 'radio':
            voiced = np.flatnonzero(np.abs(samples) > .02)
            if len(voiced):
                at, length = min(len(samples) - 1, voiced[-1] + 600), round(.07 * RATE)
                samples[at:at + length] += squelch(length, index)[:len(samples) - at]
        magnitude = np.abs(samples)
        samples = np.sign(samples) * np.where(magnitude > .67, .67 + .11 * np.tanh((magnitude - .67) / .11), magnitude)
        samples[:144] *= np.linspace(0, 1, min(144, len(samples)))
        samples[-240:] *= np.linspace(1, 0, min(240, len(samples)))
        if (scene, index) == SLAM_TURN:
            slam = load(SLAM)
            slam = echo(slam / (np.max(np.abs(slam)) + 1e-9) * .55, REFLECTIONS['hall'])
            gap = np.zeros(round(SLAM_PAD * RATE))
            gap[round(.08 * RATE):round(.08 * RATE) + len(slam)] += slam[:len(gap) - round(.08 * RATE)]
            pieces.append(gap)
            clock += len(gap) / RATE
            # The previous caption holds through the slam, so the turns stay contiguous.
            takes[-1]['end'] = round(clock, 3)
        takes.append({'speaker': speaker, 'text': text, 'start': round(clock, 3)})
        pieces.append(samples)
        clock += len(samples) / RATE
        takes[-1]['end'] = round(clock, 3)
    mix = np.concatenate(pieces)
    sf.write(scratch, mix, RATE, subtype='PCM_24')
    target = output / (scene.replace('_', '-') + '.ogg')
    command = [ffmpeg, '-v', 'error', '-y', '-i', str(scratch)]
    codec = ['-ac', '1', '-c:a', 'libopus', '-b:a', '80k']
    with tempfile.TemporaryDirectory(dir=output) as work:
        staged = Path(work) / target.name
        subprocess.run(command + codec + ['-application', 'audio', str(staged)], check=True)
        level, peak = meter(ffmpeg, staged)
        if level < -18:
            fix = f'volume={-17.5 - level}dB,alimiter=limit=0.78:level=false:latency=true'
            subprocess.run(command + ['-af', fix] + codec + [str(staged)], check=True)
            level, peak = meter(ffmpeg, staged)
        elif peak > -1:
            fix = f'alimiter=limit={.78 * 10 ** ((-1.5 - peak) / 20):.4f}:level=false:latency=true'
            subprocess.run(command + ['-af', fix] + codec + [str(staged)], check=True)
            level, peak = meter(ffmpeg, staged)
        if not (-19 <= level <= -15 and peak <= -1):
            raise ValueError(f'{scene} outside mastering range: {level} LUFS, {peak} dBTP')
        staged.replace(target)
    return {'seconds': round(len(mix) / RATE, 3), 'LUFS': level, 'dBTP': peak, 'turns': takes}


def table(results):
    def quote(value):
        return "'" + value.replace('\\', '\\\\').replace("'", "\\'") + "'"
    lines = []
    for scene, result in results.items():
        lines.append(f'  {scene}: [')
        for turn in result['turns']:
            lines.append(f"    {{ speaker: {quote(turn['speaker'])}, text: {quote(turn['text'])}, start: {turn['start']}, end: {turn['end']} }},")
        lines.append('  ],')
    return '\n'.join(lines)


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument('source', type=Path, help='Original MP3s named by scene key')
    parser.add_argument('output', type=Path, help='Destination for game-ready Opus files')
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--analyze', action='store_true', help='Print boundaries and pitch per turn; write nothing')
    args = parser.parse_args()
    script = load_script()
    for scene in script:
        if not (args.source / (scene + '.mp3')).is_file():
            parser.error(f'Missing original take for {scene}')
    if args.analyze:
        for scene, turns in script.items():
            audio, edges = plan(scene, turns, args.source)
            print(scene)
            for (speaker, text), begin, finish in zip(turns, edges, edges[1:]):
                part = audio[round(begin * RATE):round(finish * RATE)]
                print(f'  {begin:7.2f}-{finish:6.2f}  {pitch(part):4d} Hz  {len(text) / max(finish - begin, .1):5.1f} ch/s  '
                      f'{style_of(scene, speaker):11s} {speaker}: {text[:48]}')
    else:
        args.output.mkdir(parents=True, exist_ok=True)
        with tempfile.TemporaryDirectory() as scratch:
            results = {scene: render(scene, turns, args.source, args.output, Path(scratch) / 'mix.wav', args.ffmpeg)
                       for scene, turns in script.items()}
        print(json.dumps({scene: {k: v for k, v in r.items() if k != 'turns'} for scene, r in results.items()}, indent=1))
        print(table(results))
