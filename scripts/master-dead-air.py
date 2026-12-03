"""Master Public Nuisance from its exported Eleven v4 dialogue takes."""

import argparse
import json
import subprocess
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np
import soundfile as sf
from scipy.signal import butter, sosfilt


RATE = 48000
SEGMENTS = ('open', 'pressure', 'parking', 'sponsor', 'lost', 'adjustment', 'quarters', 'close')

# Handset passbands and noise levels for the five callers.
LINES = {
    'pressure': (315, 3500, .0050), 'parking': (255, 3720, .0023), 'lost': (410, 3220, .0056),
    'adjustment': (240, 3900, .0021), 'quarters': (300, 3730, .0031),
    'dot-return': (335, 3440, .0046), 'jo-return': (390, 3220, .0051),
    'ruth-return': (285, 3700, .0034), 'len-return': (255, 3660, .0028),
}

# Start times from the waveform and word timings, including breaths and reactions.
# The final number is the loudness offset for directed delivery, in dB.
TURNS = {
    'open': [(0, 'booth', 0), (7.56, 'booth', 0), (20.77, 'booth', 0), (24.10, 'booth', -1)],
    'pressure': [
        (0, 'phone', 0), (7.16, 'booth', 0), (10.01, 'phone', 0), (18.79, 'booth', -2),
        (20.43, 'phone', 0), (22.94, 'booth', -1), (26.37, 'phone', 1.5), (34.84, 'booth', 0),
        (36.93, 'phone', 0), (42.82, 'booth', 0), (46.02, 'phone', 0),
    ],
    'parking': [
        (0, 'booth', 0), (3.76, 'phone', 0), (9.78, 'booth', 0), (12.62, 'phone', 0),
        (17.41, 'booth', 0), (20.50, 'phone', 0), (27.05, 'booth', 0), (28.42, 'phone', 0), (35.68, 'booth', -1),
    ],
    'sponsor': [(0, 'booth', .5), (9.34, 'booth', 0), (12.38, 'booth', -.5), (16.85, 'booth', 0)],
    'lost': [
        (0, 'phone', 0), (4.25, 'booth', -.5), (7.35, 'phone', 0), (16.87, 'booth', 0),
        (19.20, 'phone', -.5), (32.19, 'booth', -1.5), (33.92, 'phone', -1.5), (38, 'booth', -2.5),
        (40.44, 'phone', -1), (45.91, 'booth', -1),
    ],
    'adjustment': [
        (0, 'booth', 0), (4.78, 'phone', 0), (9.99, 'booth', .5), (11.91, 'phone', -.5),
        (13.18, 'booth', 0), (17, 'phone', 0), (22.58, 'booth', .5), (26.58, 'phone', 2), (34.24, 'booth', -1.5),
    ],
    'quarters': [
        (0, 'phone', 0), (7.71, 'booth', 0), (10.96, 'phone', 0), (24.55, 'booth', 0),
        (25.86, 'phone', 0), (29.34, 'booth', -1), (30.69, 'phone', -.5), (33.78, 'booth', -.5),
    ],
    'close': [(0, 'booth', 0), (9.96, 'booth', 0)],
}


def command(ffmpeg, *args):
    return subprocess.run([ffmpeg, '-nostdin', '-hide_banner', *map(str, args)], check=True, capture_output=True)


def decode(ffmpeg, file):
    result = command(ffmpeg, '-v', 'error', '-i', file, '-ac', 1, '-ar', RATE, '-f', 'f32le', '-')
    return np.frombuffer(result.stdout, dtype='<f4')


def band(samples, low, high):
    return sosfilt(butter(3, (low, high), btype='bandpass', fs=RATE, output='sos'), samples)


def ramp(samples, fade_in, fade_out):
    start, end = round(fade_in * RATE), round(fade_out * RATE)
    if start:
        samples[:start] *= np.linspace(0, 1, start)
    if end:
        samples[-end:] *= np.linspace(1, 0, end)
    return samples


def level_voice(samples, direction):
    """Match voices by active speech level and ride phrases gently inside each turn."""
    step = round(.06 * RATE)
    presence = band(samples, 200, 5500)
    frames = np.pad(presence, (0, -len(presence) % step)).reshape(-1, step)
    rms = np.sqrt(np.mean(frames ** 2, axis=1))
    floor = max(.002, rms.max() * .075)
    active = rms[rms > floor]
    if not len(active):
        return samples
    reference = np.percentile(active, 72)
    trim_db = np.clip(-22 + direction - 20 * np.log10(reference), -12, 12)
    ride_db = np.clip(7 * np.log10(reference / np.maximum(floor, rms)), -3, 3)
    ride_db *= np.clip((rms - floor) / floor, 0, 1)
    ride_db = np.convolve(np.pad(ride_db, 2, mode='edge'), np.array([1, 2, 3, 2, 1]) / 9, mode='valid')
    curve_db = np.interp(np.arange(len(samples)), (np.arange(len(rms)) + .5) * step, ride_db)
    return np.tanh(samples * 10 ** ((trim_db + curve_db) / 20) * 1.4) / 1.4


def mix_voices(segment, dry, turns, rng):
    wide = band(dry, 80, 10200)
    mixed = wide.copy()
    end_times = [start for start, _, _ in turns[1:]] + [len(dry) / RATE]
    caller_windows = []
    for (start, position, direction), end in zip(turns, end_times):
        part = slice(round(start * RATE), round(end * RATE))
        if position == 'phone':
            low, high, noise = LINES[segment]
            telephone = band(dry[part], low, high) + .24 * band(dry[part], 1280, 2460)
            voice = level_voice(telephone, direction)
            voice += band(rng.normal(size=len(voice)), low, high) * noise
            voice += noise * .21 * np.sin(2 * np.pi * 360 * np.arange(len(voice)) / RATE)
            if segment == 'ruth-return':
                time = np.arange(len(voice)) / RATE
                voice += .004 * band(rng.normal(size=len(voice)), 290, 510) * (.55 + .45 * np.sin(5 * time))
            caller_windows.append((start, end))
        elif position == 'tape':
            tape = band(dry[part], 160, 4300)
            samples = np.arange(len(tape))
            flutter = np.interp(samples + 4 * np.sin(2 * np.pi * 4.7 * samples / RATE), samples, tape)
            voice = level_voice(np.tanh(2.5 * flutter) / 2.5, direction)
            voice += .004 * band(rng.normal(size=len(voice)), 280, 3650)
        else:
            voice = level_voice(wide[part], direction)
        mixed[part] += ramp(voice - wide[part], .013, .013)
    return mixed, caller_windows


def add(audio, at, sound):
    start = round(at * RATE)
    skip = max(0, -start)
    start = max(0, start)
    length = min(len(sound) - skip, len(audio) - start)
    if length > 0:
        audio[start:start + length] += sound[skip:skip + length]


def relay(rng, level):
    t = np.arange(round(.085 * RATE)) / RATE
    rattle = band(rng.normal(size=len(t)), 630, 3800)
    contact = np.sin(2 * np.pi * 918 * t) + .34 * np.sin(2 * np.pi * 1980 * t)
    return level * (rattle * .43 + contact) * np.exp(-63 * t) * np.minimum(1, 1100 * t)


def ad_bed(audio):
    # A dry little organ figure and two stabs from the sales bumper.
    for at, note, seconds, level in [
        (.05, 60, .17, .068), (.23, 64, .18, .057), (.41, 67, .18, .057),
        (.59, 69, .18, .05), (.79, 67, .24, .039), (1.18, 72, .23, .027),
        (1.65, 48, .28, .022), (2.12, 55, .24, .016), (2.60, 60, .36, .012),
        (8.7, 60, .46, .023), (8.7, 67, .46, .018), (8.7, 72, .46, .013),
    ]:
        t = np.arange(round(seconds * RATE)) / RATE
        phase = 2 * np.pi * (440 * 2 ** ((note - 69) / 12)) * t
        organ = np.sin(phase) + .28 * np.sin(phase * 2) + .12 * np.sin(phase * 3)
        add(audio, at, ramp(organ * level, .008, .09))


def tone(note, duration, level, attack, release, harmonics=(1, .26, .08)):
    time = np.arange(round(duration * RATE)) / RATE
    phase = 2 * np.pi * 440 * 2 ** ((note - 69) / 12) * time
    wave = sum(strength * np.sin((index + 1) * phase) for index, strength in enumerate(harmonics))
    return ramp(level * wave, attack, release)


def paper(rng, level=.035):
    return ramp(level * band(rng.normal(size=round(RATE * .29)), 620, 4200), .021, .17)


def scene_effects(segment, audio, starts, rng):
    if segment == 'money-jar':
        # Loose change hits glass as Static takes the jar off the desk.
        for at, note in [(.04, 87), (.092, 81), (.139, 92), (.18, 78), (.29, 87)]:
            add(audio, at, tone(note, .19, .076, .002, .183, (1, .41, .08)))
    elif segment == 'night-desk':
        for at, note in [(.03, 61), (.19, 66), (.35, 70)]:
            add(audio, at, tone(note, .25, .036, .023, .10, (1, .58, .3, .1)))
        add(audio, starts[0] - .11, paper(rng, .021))
    elif segment == 'receipt-game':
        for index, level in [(0, .063), (2, .045), (4, .036)]:
            add(audio, starts[index] - .13, tone(88, .32, level, .002, .30))
    elif segment == 'tow-tape':
        add(audio, starts[1] - .05, relay(rng, .046))
        add(audio, starts[2] - .05, relay(rng, .057))
        street = band(rng.normal(size=round(RATE * 1.3)), 190, 930)
        add(audio, starts[1], ramp(street * .014, .12, .55))
    elif segment == 'fresh-start':
        # The director cues Ada to pull this bed down at the sixth turn.
        for at in np.arange(.04, starts[5] - .35, .47):
            beat = round(at / .47)
            note = (60, 64, 67, 69, 65, 64, 67, 71)[beat % 8]
            level = .037 if beat < 4 else .013
            add(audio, at, tone(note, .44, level, .015, .13))
            if beat % 4 == 0:
                add(audio, at, paper(rng, .017))
    elif segment in ('return-address', 'letterbox', 'receipt-read', 'booth-rent'):
        add(audio, .03, paper(rng))
    elif segment == 'culture':
        for at, note in [(.015, 51), (.17, 55), (.33, 57)]:
            add(audio, at, tone(note, .32, .026, .008, .27))
            add(audio, at, paper(rng, .017))
    elif segment == 'jo-return':
        passing_car = band(rng.normal(size=round(RATE * 2.4)), 320, 1150)
        add(audio, starts[0] + .42, ramp(passing_car * .010, .50, 1.40))
    elif segment == 'training':
        for at in np.arange(.09, starts[6] - .5, .84):
            note = (55, 62, 67, 62, 57, 65, 69, 65)[round(at / .84) % 8]
            add(audio, at, tone(note, .79, .013, .03, .41))
    elif segment == 'prize-drawer':
        add(audio, .06, tone(85, .42, .057, .002, .38))
        add(audio, starts[1] - .23, paper(rng, .046))
    elif segment == 'len-return':
        add(audio, starts[-1] + .15, relay(rng, .044))
    elif segment == 'last-tide':
        for at, chord in [(starts[-2], (45, 57, 64)), (starts[-1], (43, 55, 62))]:
            for note in chord:
                add(audio, at, tone(note, min(3.8, len(audio) / RATE - at), .015, .55, 1.2))
        add(audio, len(audio) / RATE - .18, relay(rng, .024))


def mix(segment, dry, imaging, turns):
    seed = SEGMENTS.index(segment) if segment in SEGMENTS else sum(map(ord, segment))
    rng = np.random.default_rng(881 + seed)
    head = {
        'open': .64, 'sponsor': .33, 'pressure': .29, 'lost': .29, 'quarters': .29,
        'money-jar': .28, 'night-desk': .56, 'receipt-game': .23, 'fresh-start': .45,
        'culture': .58, 'prize-drawer': .38, 'dot-return': .31, 'jo-return': .32,
        'ruth-return': .28, 'len-return': .29,
    }.get(segment, .12 if segment not in SEGMENTS else .07)
    tail = {'close': 1.17, 'sponsor': .31, 'last-tide': .32}.get(segment, .18)
    voice, caller_windows = mix_voices(segment, dry, turns, rng)
    room = band(rng.normal(size=len(dry)), 105, 7800) * .0011
    audio = np.pad(ramp(voice + room, .004, .08), (round(head * RATE), round(tail * RATE)))

    if caller_windows:
        add(audio, head + caller_windows[0][0] - .18, relay(rng, .081))
        hang_up = min(head + caller_windows[-1][1] + .025, len(audio) / RATE - .09)
        add(audio, hang_up, relay(rng, .088 if segment == 'adjustment' else .050))
    if segment == 'quarters':
        # The paper roll lands in the breath after Ruth makes the offer.
        t = np.arange(round(.21 * RATE)) / RATE
        change = np.sin(2 * np.pi * 255 * t) + .22 * np.sin(2 * np.pi * 1730 * t)
        add(audio, head + 7.61, ramp(.065 * (change + band(rng.normal(size=len(t)), 1500, 2900)) * np.exp(-26 * t), .003, .065))
    if segment == 'open':
        add(audio, .035, ramp(imaging * .40, .025, .94))
    if segment == 'close':
        add(audio, len(audio) / RATE - 1.62, ramp(imaging * .40, .37, .16))
    if segment == 'sponsor':
        ad_bed(audio)
    scene_effects(segment, audio, [head + start for start, _, _ in turns], rng)
    return audio


def loudness(ffmpeg, file, goal):
    analysis = command(ffmpeg, '-nostats', '-i', file, '-af', goal + ':print_format=json', '-f', 'null', '-')
    log = analysis.stderr.decode(errors='replace')
    return json.loads(log[log.rindex('{'):log.rindex('}') + 1])


def master(ffmpeg, audio, scratch, target):
    sf.write(scratch, audio, RATE, subtype='FLOAT')
    goal = 'loudnorm=I=-16:TP=-2.5:LRA=7'
    readings = loudness(ffmpeg, scratch, goal)
    measured = ':'.join(f'measured_{key.upper()}={readings["input_" + key]}' for key in ('i', 'tp', 'lra'))
    normalize = f'{goal}:{measured}:measured_thresh={readings["input_thresh"]}:offset={readings["target_offset"]}:linear=true'
    trim = 0
    for _ in range(3):
        command(ffmpeg, '-v', 'error', '-y', '-i', scratch, '-af', f'{normalize},volume={trim:.2f}dB', '-ar', RATE,
                '-map_metadata', '-1', '-c:a', 'libmp3lame', '-b:a', '112k', target)
        decoded = loudness(ffmpeg, target, goal)
        lufs, peak = float(decoded['input_i']), float(decoded['input_tp'])
        if -17.2 <= lufs <= -15.3 and peak <= -1.2:
            return {'seconds': round(len(audio) / RATE, 3), 'lufs': lufs, 'peak': peak}
        trim += min(-16.25 - lufs, -1.55 - peak)
    raise ValueError(f'{target.name}: unexpected decoded level {lufs} LUFS-I, {peak} dBTP')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('source', type=Path, help='Original MP3 exports named da-pn-<segment>.mp3')
    parser.add_argument('radio', type=Path, help='Radio directory with the existing manifest and Dead Air ID')
    parser.add_argument('--ffmpeg', default='ffmpeg')
    parser.add_argument('--cues', type=Path, help='Scene-to-turn JSON for the expanded episode')
    args = parser.parse_args()
    scene_turns = json.loads(args.cues.read_text(encoding='utf-8')) if args.cues else TURNS
    manifest_path = args.radio / 'manifest.json'
    manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    imaging = band(decode(args.ffmpeg, args.radio / 'id-dead-air.mp3'), 100, 6800)
    report = {}
    with TemporaryDirectory(dir=args.radio) as stage:
        stage = Path(stage)
        for segment, turns in scene_turns.items():
            key = 'da-pn-' + segment
            source = args.source / (key + '.wav')
            if not source.is_file():
                source = args.source / (key + '.mp3')
            dry = decode(args.ffmpeg, source)
            target = stage / (key + '.mp3')
            report[key] = master(args.ffmpeg, mix(segment, dry, imaging, turns), stage / 'working.wav', target)
            manifest[key] = report[key]['seconds']
        for key in report:
            name = key + '.mp3'
            (stage / name).replace(args.radio / name)
        (stage / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
        (stage / 'manifest.json').replace(manifest_path)
    print(json.dumps(report, indent=2))


if __name__ == '__main__':
    main()
