"""Master the Slack Water (docs/54) voice takes and mission sound effects.

Reads the raw ElevenLabs archive (artifacts/audio/raw/elevenlabs/vo-slack-water and sfx-slack-water),
writes public/audio/slack-water/*.ogg and game/slack-takes.ts. The loudness chain is the one in
master-long-events.py. Takes recorded through the timestamp endpoint carry exact line times
(timings.json); the earlier hand-recorded takes are split on their pauses.

    python scripts/master-slack-water.py [--plan]
"""
import importlib.util
import json
import sys
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('mle', ROOT / 'scripts' / 'master-long-events.py')
mle = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mle)
RATE, FRAME = mle.RATE, mle.FRAME
RAW = ROOT / 'artifacts' / 'audio' / 'raw' / 'elevenlabs' / 'vo-slack-water'
RAW_SFX = ROOT / 'artifacts' / 'audio' / 'raw' / 'elevenlabs' / 'sfx-slack-water'
OUT = ROOT / 'public' / 'audio' / 'slack-water'
DATA = ROOT / 'game' / 'slack-takes.ts'
SUFFIX = {  # hand-recorded branch takes -> the condition text they voice
    'blamed': lambda c: c == 'blamed', 'talked': lambda c: c == 'talked',
    'crew': lambda c: "'crew'" in c, 'hired': lambda c: "'hired'" in c,
    'dead': lambda c: 'miloDead' in c, 'maimed': lambda c: c == 'maimed', 'whole': lambda c: '!maimed' in c,
    'taken': lambda c: "=== 'taken'" in c, 'free': lambda c: "!== 'taken'" in c,
}


def scenes():
    result, current = {}, None
    for number, line in enumerate((RAW / 'script.txt').read_text('utf8').splitlines(), 1):
        if not line.strip():
            continue
        if line.startswith('#'):
            current = result.setdefault(line[1:].strip(), [])
            continue
        head, text = line.split('|', 1)
        speaker, _, cond = head.partition(' ?')
        current.append(dict(n=number, i=len(current), sp=speaker.strip(), cond=cond.strip(), chars=len(text.strip())))
    return result


def plan(script):
    """Every take as (take id, scene, [line index, ...]); `problems` lists what could not be placed."""
    takes, problems = [], []
    auto = json.loads((RAW / 'takes-all.json').read_text('utf8'))
    by_number = {line['n']: (scene, line['i']) for scene, lines in script.items() for line in lines}
    covered = set()
    for take in auto:
        lines = [by_number[line['n']] for line in take['lines']]
        takes.append((take['id'], lines[0][0], [i for _, i in lines]))
        covered.add(lines[0][0])
    hand = [t for t in (RAW / 'order.txt').read_text('utf8').split() if 'untagged' not in t]
    for scene, lines in script.items():
        if scene in covered or any('PAGER' in line['sp'] for line in lines):
            continue
        ids = [t for t in hand if t == scene or t.startswith(scene + '.')]
        if not ids:
            problems.append(f'{scene}: no take')
            continue
        plain = [line['i'] for line in lines if not line['cond']]
        conds = {}
        for line in lines:
            if line['cond']:
                conds.setdefault(line['cond'], []).append(line['i'])
        used = set()
        parts = sorted(t for t in ids if t.rsplit('.', 1)[-1] in ('a', 'b'))
        for take in ids:
            suffix = take[len(scene) + 1:]
            if suffix in ('a', 'b'):
                continue
            if not suffix:
                takes.append((take, scene, plain))
                continue
            match = [c for c in conds if suffix in SUFFIX and SUFFIX[suffix](c)]
            if len(match) != 1:
                problems.append(f'{take}: no condition for suffix')
                continue
            used.add(match[0])
            takes.append((take, scene, conds[match[0]]))
        if parts:
            if len(parts) != 2 or scene in ids:
                problems.append(f'{scene}: unexpected parts {parts}')
            else:
                a, b = (len(mle.decode(RAW / f'{t}.g1.mp3')) for t in parts)
                chars = np.cumsum([lines[i]['chars'] + 8 for i in plain])
                cut = 1 + int(np.argmin(np.abs(chars[:-1] / chars[-1] - a / (a + b)))) if len(plain) > 1 else 1
                takes.append((parts[0], scene, plain[:cut]))
                takes.append((parts[1], scene, plain[cut:]))
        elif scene not in ids and plain:
            problems.append(f'{scene}: unconditional lines have no take')
        for cond in conds:
            if cond not in used:
                problems.append(f'{scene}: no take for ?{cond}')
    return takes, problems


def trim_start(samples):
    active = np.flatnonzero(mle.active_frames(mle.frame_db(samples)))
    return max(0, active[0] * FRAME - round(RATE * .04)) / RATE


def deliver(samples, path):
    mle.encode(mle.master(samples), path)


def main():
    script = scenes()
    takes, problems = plan(script)
    print(f'{len(takes)} takes; ' + ('; '.join(problems) if problems else 'every spoken scene is placed'))
    if '--plan' in sys.argv:
        for take, scene, lines in takes:
            if '.' in take:
                print(f'  {take}: lines {lines}')
        return
    timings = json.loads((RAW / 'timings.json').read_text('utf8'))
    data = {}
    for take, scene, lines in takes:
        samples = mle.decode(RAW / f'{take}.g1.mp3')
        if take in timings:
            bounds = [(t['start'], t['end']) for t in sorted(timings[take], key=lambda t: t['i'])]
        else:
            bounds, _ = mle.split_turns(samples, [script[scene][i]['chars'] for i in lines])
        if len(bounds) != len(lines):
            print(f'  {take}: {len(bounds)} timed turns for {len(lines)} lines, skipped')
            continue
        runs = [[0]]
        for k in range(1, len(lines)):
            runs.append([k]) if lines[k] != lines[k - 1] + 1 else runs[-1].append(k)
        for index, run in enumerate(runs):
            whole = len(runs) == 1
            start = 0.0 if whole else bounds[run[0]][0]
            end = len(samples) / RATE if whole else bounds[run[-1]][1]
            piece = samples[round(start * RATE):round(end * RATE)]
            offset = start + trim_start(piece)
            name = take.replace('_', '-').replace('.', '-') + ('' if whole else f'-p{index + 1}')
            deliver(piece, OUT / f'{name}.ogg')
            length = len(mle.trim(piece)) / RATE
            times = []
            for k in run:
                times += [round(min(max(bounds[k][0] - offset, 0), length), 2), round(min(max(bounds[k][1] - offset, 0), length), 2)]
            data.setdefault(scene, []).append((lines[run[0]], name, times))
    rows = []
    for scene in script:
        if scene in data:
            entries = ', '.join(f"['{name}', {first}, {', '.join(str(t) for t in times)}]" for first, name, times in sorted(data[scene]))
            rows.append(f'  {scene}: [{entries}],')
    DATA.write_text('/** Generated by scripts/master-slack-water.py: scene -> [file, first line, start, end, …] per take. */\n'
                    'export const SLACK_TAKE_DATA: Readonly<Record<string, readonly (readonly [string, number, ...number[]])[]>> = {\n'
                    + '\n'.join(rows) + '\n};\n', 'utf8', newline='\n')
    effects = sorted(RAW_SFX.glob('sfx_*.g1.mp3'))
    for path in effects:
        deliver(mle.decode(path), OUT / 'sfx' / (path.name.split('.')[0][4:].replace('_', '-') + '.ogg'))
    print(f'{sum(len(v) for v in data.values())} voice files, {len(effects)} effects')


if __name__ == '__main__':
    main()
