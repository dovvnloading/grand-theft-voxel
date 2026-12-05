"""Master ElevenLabs long-event takes into game-ready cue files and turn timings.

Usage:
  python scripts/master-long-events.py TAKES_DIRECTORY CUES_JSON [--events LE01,LE02]

TAKES_DIRECTORY holds the raw downloads, named <take>.g1.mp3 and <take>.g2.mp3 (Eleven v4
returns two variations per generation). CUES_JSON is the archive's takes.json. Each take is one
Dialogue-mode performance of one or more consecutive cues, listing its member cues and every
spoken turn's script and the text actually sent, audio tags included:
{"takes": [{"take": "le03.v1.grp01", "event": "LE03", "members": [{"cue": "le03.v1.notice",
"turns": 2}, ...], "turns": [{"cue": "le03.v1.notice", "speaker": "Delia", "script": "...",
"sent": "[thoughtful] ..."}, ...]}]}. A plain list of cues whose turns carry "text" also works.
Tags that take time, such as [sighs] or [short pause], count toward a turn's expected length.
A performance of several cues is cut at the pauses between them, and each cue is mastered
on its own.

For each cue the first variation is used unless it fails the pacing and dead-air checks and
the second passes. The take is trimmed, set to about -17 LUFS with peaks held under -1 dBTP,
and written as 48 kHz mono Opus to public/audio/long-events/<cue>.ogg. Speaker turns are
located at the pauses nearest their expected positions and written to
game/long-events/voice-manifest.ts. Cues already in the manifest are kept.
Requires FFmpeg with libopus (LOW_WATER_FFMPEG overrides the binary), NumPy and SciPy.
"""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import numpy as np
from scipy.ndimage import minimum_filter1d, uniform_filter1d
from scipy.signal import lfilter, resample_poly

ROOT = Path(__file__).resolve().parents[1]
FFMPEG = os.environ.get('LOW_WATER_FFMPEG', 'ffmpeg')
RATE = 48000
TARGET_LUFS = -17.0
CEILING_DBTP = -2.0  # Opus decoding adds up to about half a dB; the delivered files stay under -1 dBTP.
FRAME = RATE // 100
TIMED_TAG = re.compile(r'pause|sigh|laugh|chuckl|breath|inhal|exhal|gasp|cough|throat|sniff|groan|scoff|hesitat|beat|silence|sob|swallow', re.I)
OUT = ROOT / 'public' / 'audio' / 'long-events'
MANIFEST = ROOT / 'game' / 'long-events' / 'voice-manifest.ts'


def decode(path):
    result = subprocess.run([FFMPEG, '-v', 'error', '-i', str(path), '-ac', '1', '-ar', str(RATE),
                             '-f', 'f32le', 'pipe:1'], check=True, capture_output=True)
    return np.frombuffer(result.stdout, '<f4').copy()  # float32 halves memory on this machine


def frame_db(samples):
    padded = np.pad(samples, (0, -len(samples) % FRAME))
    rms = np.sqrt(np.mean(padded.reshape(-1, FRAME) ** 2, axis=1))
    return 20 * np.log10(np.maximum(rms, 1e-9))


def active_frames(db):
    return db > max(-52.0, float(db.max()) - 40.0)


def gaps(active, minimum=12):
    """Silent runs inside the speech, as (first frame, frame after) pairs."""
    runs, start = [], None
    first, last = np.flatnonzero(active)[[0, -1]]
    for index in range(first, last + 1):
        if not active[index] and start is None:
            start = index
        elif active[index] and start is not None:
            if index - start >= minimum:
                runs.append((start, index))
            start = None
    return runs


def check(samples, text_chars):
    db = frame_db(samples)
    active = active_frames(db)
    if not active.any():
        return dict(ok=False, reason='silent')
    first, last = np.flatnonzero(active)[[0, -1]]
    speech = (last - first + 1) / 100
    expected = max(.6, text_chars / 14.5)
    ratio = speech / expected
    longest = max([(b - a) / 100 for a, b in gaps(active)] or [0])
    ok = .42 <= ratio <= 2.7 and longest <= 3.2
    return dict(ok=ok, ratio=round(ratio, 2), longest_gap=round(longest, 2), speech=round(speech, 2))


def trim(samples):
    db = frame_db(samples)
    active = np.flatnonzero(active_frames(db))
    start = max(0, active[0] * FRAME - round(RATE * .04))
    end = min(len(samples), (active[-1] + 1) * FRAME + round(RATE * .14))
    result = samples[start:end].copy()
    fade_in = min(len(result) // 4, round(RATE * .004))
    result[:fade_in] *= np.linspace(0, 1, fade_in)
    fade_out = min(len(result) // 4, round(RATE * .05))
    result[-fade_out:] *= np.linspace(1, 0, fade_out) ** 2
    return result


def k_weight(samples):
    # ITU-R BS.1770 pre-filter (shelf) and RLB high-pass, specified at 48 kHz.
    shelf = lfilter([1.53512485958697, -2.69169618940638, 1.19839281085285],
                    [1.0, -1.69065929318241, 0.73248077421585], samples)
    return lfilter([1.0, -2.0, 1.0], [1.0, -1.99004745483398, 0.99007225036621], shelf)


def loudness(samples):
    weighted = k_weight(samples)
    block, hop = round(RATE * .4), round(RATE * .1)
    if len(weighted) < block:
        weighted = np.pad(weighted, (0, block - len(weighted)))
    powers = np.array([np.mean(weighted[i:i + block] ** 2) for i in range(0, len(weighted) - block + 1, hop)])
    levels = -.691 + 10 * np.log10(np.maximum(powers, 1e-12))
    gated = powers[levels > -70]
    if not len(gated):
        return -70.0
    relative = -.691 + 10 * np.log10(np.mean(gated)) - 10
    gated = powers[(levels > -70) & (levels > relative)]
    return float(-.691 + 10 * np.log10(np.mean(gated)))


def true_peak(samples):
    return float(np.max(np.abs(resample_poly(samples, 4, 1)))) if len(samples) else 0.0


def limit(samples, ceiling):
    """Look-ahead gain reduction that only touches the few peaks above the ceiling."""
    # Envelope of the 4x oversampled signal, so inter-sample peaks are caught at their own sample.
    upsampled = np.abs(resample_poly(samples, 4, 1))[:len(samples) * 4]
    over = np.pad(upsampled, (0, len(samples) * 4 - len(upsampled))).reshape(-1, 4).max(axis=1)
    need = np.minimum(1.0, ceiling / np.maximum(over, 1e-9))
    if need.min() >= 1.0:
        return samples
    look = round(RATE * .005)
    gain = uniform_filter1d(minimum_filter1d(need, size=2 * look + 1), size=look)
    release = round(RATE * .06)
    smooth = gain.copy()
    for index in range(1, len(smooth)):
        smooth[index] = min(gain[index], smooth[index - 1] + (1 - smooth[index - 1]) / release)
    return samples * smooth


def master(samples, ceiling_db=CEILING_DBTP):
    trimmed = trim(samples)
    gained = trimmed * 10 ** ((TARGET_LUFS - loudness(trimmed)) / 20)
    ceiling = 10 ** (ceiling_db / 20)
    for _ in range(4):
        # Limiting the peaks lowers the integrated level, so add make-up gain and limit again.
        result = gained
        for _ in range(3):
            result = limit(result, ceiling)
            if true_peak(result) <= ceiling:
                break
        peak = true_peak(result)
        if peak > ceiling:
            result *= ceiling / peak
        shortfall = TARGET_LUFS - loudness(result)
        if shortfall < .25:
            break
        gained = gained * 10 ** (min(shortfall, 3.0) / 20)
    return result


def split_turns(samples, turn_chars):
    """Boundary times between speaker turns, chosen among the pauses nearest each expected break."""
    total = len(samples) / RATE
    if len(turn_chars) == 1:
        return [(0.0, round(total, 2))], {}
    db = frame_db(samples)
    active = active_frames(db)
    first, last = np.flatnonzero(active)[[0, -1]]
    span = (last - first + 1) / 100
    shares = np.cumsum(turn_chars)[:-1] / sum(turn_chars)
    expected = [first / 100 + share * span for share in shares]
    candidates = [((a + b) / 200, (b - a) / 100) for a, b in gaps(active, 8)]
    picks, best = [], {}

    def score(gap, k):
        centre, length = gap
        return np.log1p(length * 10) - abs(centre - expected[k]) / max(.6, min(.16 * span, 2.5))

    # Ordered assignment of one pause per break, maximising pause length and closeness.
    count, size = len(expected), len(candidates)
    if size >= count:
        table = np.full((count, size), -np.inf)
        back = np.zeros((count, size), dtype=int)
        for j in range(size):
            table[0, j] = score(candidates[j], 0)
        for k in range(1, count):
            for j in range(k, size):
                prior = table[k - 1, :j]
                back[k, j] = int(np.argmax(prior))
                table[k, j] = prior[back[k, j]] + score(candidates[j], k)
        j = int(np.argmax(table[count - 1]))
        for k in range(count - 1, -1, -1):
            picks.append(j)
            j = back[k, j]
        picks.reverse()
        bounds = [candidates[j][0] for j in picks]
        best = dict(method='pauses')
    else:
        bounds = []
        for target in expected:
            centre = round(target * 100)
            window = db[max(0, centre - 40):centre + 40]
            bounds.append((max(0, centre - 40) + int(np.argmin(window))) / 100)
        best = dict(method='quietest')
    edges = [0.0, *bounds, total]
    return [(round(edges[i], 2), round(edges[i + 1], 2)) for i in range(len(edges) - 1)], best


def encode(samples, path):
    path.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([FFMPEG, '-v', 'error', '-y', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', 'pipe:0',
                    '-c:a', 'libopus', '-b:a', '64k', '-ar', str(RATE), str(path)],
                   input=samples.astype('<f4').tobytes(), check=True)


def read_manifest():
    if not MANIFEST.exists():
        return {}
    entries = {}
    for cue, turns in re.findall(r"T\('([^']+)', ((?:\[[^\]]+\],? ?)+)\)", MANIFEST.read_text(encoding='utf-8')):
        entries[cue] = [tuple(float(v) for v in pair.split(',')) for pair in re.findall(r'\[([^\]]+)\]', turns)]
    return entries


def write_manifest(entries):
    rows = [f"  T('{cue}', {', '.join(f'[{a:g}, {b:g}]' for a, b in turns)})," for cue, turns in sorted(entries.items())]
    MANIFEST.write_text(
        '// Generated by scripts/master-long-events.py from the selected ElevenLabs takes. Re-run the\n'
        '// script after replacing a take; turn times are seconds into the cue file, one pair per spoken line.\n'
        'export interface LongTake { readonly file: string; readonly turns: readonly (readonly [number, number])[] }\n'
        "export const longRecording = (cue: string): string => 'audio/long-events/' + cue + '.ogg';\n"
        'const T = (cue: string, ...turns: [number, number][]): [string, LongTake] => [cue, { file: longRecording(cue), turns }];\n'
        'export const LONG_VOICE: Readonly<Record<string, LongTake>> = Object.fromEntries([\n'
        + '\n'.join(rows) + '\n]);\n', encoding='utf-8')


def load_takes(path):
    """Takes from takes.json or a plain cue list, with a timing weight for every spoken turn."""
    data = json.loads(path.read_text(encoding='utf-8'))
    takes = data['takes'] if isinstance(data, dict) and 'takes' in data else data['cues'] if isinstance(data, dict) else data
    for take in takes:
        take.setdefault('take', take.get('cue'))
        take.setdefault('members', [{'cue': take['take'], 'turns': len(take['turns'])}])
        for turn in take['turns']:
            sent = turn.get('sent') or turn.get('text') or turn['script']
            tags = re.findall(r'\[([^\]]*)\]', sent)
            # Spoken characters, plus about 0.6 s (9 characters) for each tag that takes time.
            turn['weight'] = len(re.sub(r'\[[^\]]*\]\s*', '', sent)) + 9 * sum(bool(TIMED_TAG.search(tag)) for tag in tags)
    return takes


def deliver(cue, samples, weights, take_name, checks, flagged, entries, report, how=None):
    """Master one cue, encode it, hold its decoded true peak under -1 dBTP and record its turns."""
    target, ceiling_db = OUT / f'{cue}.ogg', CEILING_DBTP
    for _ in range(4):
        # Opus can overshoot on sharp consonants; measure what the game will actually decode
        # and pull only the limiter ceiling down, so the line keeps its loudness.
        mastered = master(samples, ceiling_db)
        encode(mastered, target)
        delivered = decode(target)
        peak = 20 * np.log10(max(true_peak(delivered), 1e-9))
        if peak <= -1.05:
            break
        ceiling_db -= peak + 1.3
    turns, split = split_turns(mastered, weights) if len(weights) > 1 else ([(0.0, round(len(mastered) / RATE, 2))], {})
    entries[cue] = turns
    report.append(dict(cue=cue, take=take_name, checks=checks, flagged=flagged, seconds=round(len(mastered) / RATE, 2),
                       lufs=round(loudness(delivered), 1), dbtp=round(peak, 2), turns=turns, **split, **(how or {})))


def main():
    takes, cues_path = Path(sys.argv[1]), Path(sys.argv[2])
    events = None
    if '--events' in sys.argv:
        events = set(sys.argv[sys.argv.index('--events') + 1].split(','))
    # A take re-recorded later names its replacement; only the replacement is mastered.
    selected = [t for t in load_takes(cues_path) if (not events or t['event'] in events) and not t.get('supersededBy')]
    entries = read_manifest()
    report = []
    for take in selected:
        weights = [turn['weight'] for turn in take['turns']]
        options = [takes / f"{take['take']}.g{n}.mp3" for n in (1, 2)]
        options = [path for path in options if path.exists()]
        if not options:
            report.append(dict(take=take['take'], status='missing'))
            continue
        decoded = [(path, decode(path)) for path in options]
        checks = [check(samples, sum(weights)) for _, samples in decoded]
        pick = next((i for i, result in enumerate(checks) if result['ok']), None)
        flagged = pick is None
        if flagged:
            pick = int(np.argmin([abs(np.log(max(r.get('ratio', .01), .01))) for r in checks]))
        path, samples = decoded[pick]
        del decoded
        members = [(m['cue'], m['turns']) for m in take['members']]
        if len(members) == 1:
            deliver(members[0][0], samples, weights, path.name, checks, flagged, entries, report)
            continue
        # One performance of several cues: find every turn, then cut between cues at those pauses.
        bounds, how = split_turns(samples, weights)
        index = 0
        for cue, count in members:
            start, end = bounds[index][0], bounds[index + count - 1][1]
            piece = samples[round(start * RATE):round(end * RATE)]
            deliver(cue, piece, weights[index:index + count], path.name, checks, flagged, entries, report,
                    dict(cut=(start, end), **{('cut_' + k): v for k, v in how.items()}))
            index += count
    write_manifest(entries)
    print(json.dumps(report, indent=1))


if __name__ == '__main__':
    main()
