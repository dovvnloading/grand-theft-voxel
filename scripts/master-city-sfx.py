"""Ingest, audit, select and master the ElevenLabs city sound effects.

Requires numpy, soundfile and an FFmpeg build with libopus.

  python -I scripts/master-city-sfx.py ingest   # copy new downloads into artifacts/audio/raw/elevenlabs
  python -I scripts/master-city-sfx.py master   # pick takes, master them and write public/audio/sfx

Raw takes stay in the ignored artifacts/ tree. Only the selected, edited
encodes are written to public/audio/sfx together with a generated TypeScript
manifest that the game reads.
"""
import hashlib
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from datetime import date
from pathlib import Path

import numpy as np
import soundfile as sf

ROOT = Path(__file__).resolve().parents[1]
DOC = ROOT / 'docs' / '18-audio-asset-list.md'
RAW = ROOT / 'artifacts' / 'audio' / 'raw' / 'elevenlabs'
MASTERS = ROOT / 'artifacts' / 'audio' / 'masters' / 'sfx'
PUBLIC = ROOT / 'public' / 'audio' / 'sfx'
MANIFEST_TS = ROOT / 'game' / 'city-sfx-manifest.ts'
REPORT = ROOT / 'artifacts' / 'audio' / 'city-sfx-master.json'
DOWNLOADS = Path(os.environ.get('LOW_WATER_DOWNLOADS', Path.home() / 'Downloads'))


def find_ffmpeg():
    if os.environ.get('LOW_WATER_FFMPEG'):
        return os.environ['LOW_WATER_FFMPEG']
    try:  # A current static build ships with imageio-ffmpeg; some PATH builds predate libopus options.
        import imageio_ffmpeg
        return imageio_ffmpeg.get_ffmpeg_exe()
    except ImportError:
        return 'ffmpeg'


FFMPEG = find_ffmpeg()
RATE = 48000

# Stereo only where width is the point of the sound; positioned emitters and
# foley are mono, as the audio plan asks.
STEREO = {
    'sfx-amb-breakwater', 'sfx-amb-low-ward', 'sfx-amb-switchyard', 'sfx-amb-municipal',
    'sfx-amb-crown-hill', 'sfx-amb-blackglass', 'sfx-wx-street-rain', 'sfx-wx-windshield-rain',
    'sfx-wx-thunder', 'sfx-street-walla-small', 'sfx-street-walla-busy', 'sfx-traffic-bed-arterial',
    'sfx-traffic-bed-side-street', 'sfx-wx-rain-heavy',
}
# Frequent one-shots get several accepted variants; rare ones keep two. Stings and
# interface clicks keep one, so the same event always sounds the same.
VARIANTS = {
    'sfx-foot-wet-asphalt': 4, 'sfx-foot-concrete': 4, 'sfx-foot-metal': 4, 'sfx-foot-gravel': 4,
    'sfx-foot-swing': 3, 'sfx-foot-contact': 3, 'sfx-foot-cloth': 3,
    'sfx-foot-puddle': 3, 'sfx-foot-contact-heavy': 3,
    'sfx-voice-contact-oh': 3, 'sfx-voice-contact-pain': 3,
    'sfx-car-impact-light': 3, 'sfx-car-impact-heavy': 3, 'sfx-car-wet-skid': 3, 'sfx-car-traffic-pass': 3,
    'sfx-car-door': 3, 'sfx-fdbk-pager': 1, 'sfx-foot-guard-alert': 1,
    'sfx-wpn-suppressed': 3, 'sfx-wpn-bullet-body': 3, 'sfx-wx-thunder': 3,
    'sfx-fdbk-heal': 1, 'sfx-fdbk-armor': 1, 'sfx-fdbk-busted': 1, 'sfx-fdbk-down': 1, 'sfx-fdbk-fail': 1,
    'sfx-fdbk-cash': 1, 'sfx-loc-payphone-ring': 1, 'sfx-ui-move': 1, 'sfx-ui-select': 1, 'sfx-ui-back': 1,
}
# Loops share a loudness reference; foreground vehicle and pursuit loops sit higher.
LOOP_RMS = {
    'sfx-car-patrol-siren': -18, 'sfx-car-horn-player': -18,
    'sfx-car-engine-petrol': -20, 'sfx-car-engine-diesel': -20, 'sfx-car-bike-engine': -20, 'sfx-car-scooter-engine': -20,
    'sfx-car-roll-gravel': -24, 'sfx-car-roll-snow': -25, 'sfx-car-reverse-whine': -24, 'sfx-car-cabin-speed': -27,
    'sfx-car-engine-damaged': -22, 'sfx-car-fire': -25, 'sfx-traffic-emergency-ambulance': -19, 'sfx-traffic-emergency-fire': -19,
    'sfx-wpn-flame': -20, 'sfx-car-wet-roll': -22, 'sfx-car-damage-rattle': -22, 'sfx-wpn-spray': -22,
}


def briefs():
    rows = []
    for line in DOC.read_text(encoding='utf-8').splitlines():
        m = re.match(r"^\| `(sfx-[a-z0-9-]+)` \| (\w+) \| ([\d.]+) s (Loop|One-shot) \| (.+?) \| (.+?) \|$", line)
        if m:
            rows.append({'id': m[1], 'phase': m[2], 'duration': float(m[3]), 'loop': m[4] == 'Loop', 'prompt': m[5]})
    return rows


def prefix(prompt):
    # ElevenLabs drops punctuation other than hyphens and apostrophes, keeps the first
    # 20 characters, then joins words with underscores.
    return re.sub(r"[^A-Za-z0-9'\-]", '_', re.sub(r"[^A-Za-z0-9 '\-]", '', prompt)[:20])


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest().upper()


def ingest():
    log, missing = [], []
    for brief in briefs():
        folder = RAW / brief['id']
        for take in range(1, 5):
            if any((folder / f"{brief['id']}_t{take:02d}{ext}").exists() for ext in ('.wav', '.mp3')):
                continue
            pattern = re.compile(re.escape(prefix(brief['prompt'])) + rf'_#{take}-\d+( \(\d+\))?\.(wav|mp3)$')
            # Prefer the 48 kHz WAV export; the MP3 export is the fallback when
            # the page's in-browser WAV conversion stalls.
            found = sorted((p for p in DOWNLOADS.iterdir() if pattern.match(p.name)), key=lambda p: (p.suffix != '.wav', p.stat().st_mtime))
            if not found:
                missing.append(f"{brief['id']} t{take:02d}")
                continue
            source = found[0]
            dest = folder / f"{brief['id']}_t{take:02d}{source.suffix}"
            info = sf.info(source)
            folder.mkdir(parents=True, exist_ok=True)
            shutil.copy2(source, dest)
            log.append({
                'asset_id': brief['id'], 'take': f't{take:02d}', 'original_name': source.name,
                'destination': str(dest), 'bytes': dest.stat().st_size, 'sha256': sha256(dest),
                'duration': round(info.duration, 6), 'sample_rate': info.samplerate,
                'channels': info.channels, 'subtype': info.subtype,
            })
    out = ROOT / 'artifacts' / 'audio' / 'core-depth-batch-qa.json'
    previous = json.loads(out.read_text()) if out.exists() else []
    out.write_text(json.dumps(previous + log, indent=2))
    print(f'ingested {len(log)} takes; missing {len(missing)}')
    for m in missing:
        print('  missing', m)
    return not missing


def db(x):
    return 20 * np.log10(max(float(x), 1e-9))


def load(path):
    audio, rate = sf.read(path, always_2d=True, dtype='float64')
    if rate != RATE:
        raise SystemExit(f'{path} is {rate} Hz')
    return audio


def rms(x):
    return float(np.sqrt(np.mean(np.square(x)))) if x.size else 0.0


def frames(mono, size):
    usable = len(mono) // size * size
    return np.sqrt(np.mean(np.square(mono[:usable].reshape(-1, size)), axis=1)) if usable else np.zeros(1)


def analyse(audio, loop):
    mono = audio.mean(axis=1)
    peak = float(np.max(np.abs(audio)))
    clipped = float(np.mean(np.abs(audio) >= 0.999))
    env = frames(mono, RATE // 100)  # 10 ms
    level = rms(mono)
    report = {'peak_db': round(db(peak), 2), 'rms_db': round(db(level), 2), 'clipped': clipped}
    if loop:
        edge = RATE // 10
        head, tail = mono[:edge], mono[-edge:]
        jump = abs(mono[0] - mono[-1]) / (np.mean(np.abs(np.diff(mono))) + 1e-9)
        report['seam_db'] = round(abs(db(rms(head)) - db(rms(tail))), 2)
        report['seam_jump'] = round(float(jump), 2)
        # Long-term steadiness: a bed should not swell or drop out mid-loop.
        long = frames(mono, RATE // 2)
        report['swing_db'] = round(db(np.max(long)) - db(np.median(long) + 1e-9), 2)
        report['score'] = report['seam_db'] * 2 + min(report['seam_jump'], 20) * .2 + report['swing_db'] * .5
    else:
        active = np.nonzero(env > np.max(env) * 10 ** (-40 / 20))[0]
        onset = int(active[0]) * 10 if active.size else 0
        floor = db(np.percentile(env, 10) + 1e-9) - db(np.max(env))
        report['onset_ms'] = onset
        report['floor_db'] = round(floor, 2)
        # Prefer a prompt onset, a clean noise floor and no stray second event.
        report['score'] = onset / 60 + max(0.0, floor + 55) * .15
    if clipped > .0005 or peak < 10 ** (-45 / 20):
        report['score'] += 100
    return report


def equal_power_loop(audio, fade):
    n = len(audio)
    fade = min(fade, n // 4)
    t = np.linspace(0, np.pi / 2, fade)[:, None]
    body = audio[: n - fade].copy()
    body[:fade] = audio[:fade] * np.sin(t) + audio[n - fade:] * np.cos(t)
    return body


def trim_one_shot(audio):
    mono = np.abs(audio).max(axis=1)
    peak = mono.max()
    above = np.nonzero(mono > peak * 10 ** (-42 / 20))[0]
    start = max(0, int(above[0]) - RATE // 200) if above.size else 0
    tail = np.nonzero(mono > peak * 10 ** (-54 / 20))[0]
    end = min(len(audio), int(tail[-1]) + RATE // 40) if tail.size else len(audio)
    out = audio[start:end].copy()
    fade_in, fade_out = min(len(out) // 4, RATE // 500), min(len(out) // 3, RATE // 25)
    out[:fade_in] *= np.linspace(0, 1, fade_in)[:, None]
    out[-fade_out:] *= np.linspace(1, 0, fade_out)[:, None] ** 2
    return out


def encode(master, target, channels):
    target.parent.mkdir(parents=True, exist_ok=True)
    subprocess.run([FFMPEG, '-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-i', str(master),
                    '-ac', str(channels), '-ar', str(RATE), '-c:a', 'libopus',
                    '-b:a', '96k' if channels == 2 else '64k', str(target)], check=True)


def master():
    PUBLIC.mkdir(parents=True, exist_ok=True)
    MASTERS.mkdir(parents=True, exist_ok=True)
    for old in PUBLIC.glob('*.ogg'):
        old.unlink()
    manifest, report = {}, {}
    for brief in briefs():
        takes = sorted(p for p in (RAW / brief['id']).glob(f"{brief['id']}_t0[1-4].*") if p.suffix in ('.wav', '.mp3'))
        if len(takes) != 4:
            raise SystemExit(f"{brief['id']} has {len(takes)} raw takes")
        audits = []
        for path in takes:
            audio = load(path)
            audits.append((analyse(audio, brief['loop']), path, audio))
        keep = 1 if brief['loop'] else VARIANTS.get(brief['id'], 2)
        chosen = sorted(audits, key=lambda a: a[0]['score'])[:keep]
        if any(a[0]['score'] >= 100 for a in chosen):
            raise SystemExit(f"{brief['id']} has no usable take")
        channels = 2 if brief['id'] in STEREO else 1
        files, durations = [], []
        for index, (audit, path, audio) in enumerate(chosen, 1):
            audio = audio if channels == 2 else audio.mean(axis=1, keepdims=True)
            if brief['loop']:
                audio = equal_power_loop(audio, int(RATE * min(.6, len(audio) / RATE * .06)))
                # Beds and textures sit at a common level; the mixer sets their balance.
                reference = -21 if brief['id'].startswith('sfx-car-engine-') else -24
                audio *= 10 ** ((LOOP_RMS.get(brief['id'], reference) - db(rms(audio))) / 20)
            else:
                audio = trim_one_shot(audio)
                audio *= 10 ** ((-3 - db(np.max(np.abs(audio)))) / 20)
            peak = np.max(np.abs(audio))
            if peak > 10 ** (-1 / 20):
                audio *= 10 ** (-1 / 20) / peak
            name = brief['id'].removeprefix('sfx-') + (f'-{index}' if keep > 1 else '')
            wav = MASTERS / f'{name}.wav'
            sf.write(wav, audio.astype(np.float32), RATE, subtype='PCM_24')
            encode(wav, PUBLIC / f'{name}.ogg', channels)
            files.append(name)
            durations.append(round(len(audio) / RATE, 4))
            report.setdefault(brief['id'], []).append({'take': path.name, 'file': f'audio/sfx/{name}.ogg', **audit})
        manifest[brief['id'].removeprefix('sfx-')] = {'files': files, 'loop': brief['loop'], 'duration': max(durations), 'channels': channels}
    lines = ['// Generated by scripts/master-city-sfx.py from docs/18-audio-asset-list.md. Do not edit by hand.',
             'export interface CitySfxAsset { files: readonly string[]; loop: boolean; duration: number; channels: 1 | 2 }',
             'export const CITY_SFX = {']
    for key, value in manifest.items():
        files = ', '.join(f"'{f}'" for f in value['files'])
        lines.append(f"  '{key}': {{ files: [{files}], loop: {str(value['loop']).lower()}, duration: {value['duration']}, channels: {value['channels']} }},")
    lines += ['} as const satisfies Record<string, CitySfxAsset>;', 'export type CitySfxId = keyof typeof CITY_SFX;', '']
    MANIFEST_TS.write_text('\n'.join(lines), encoding='utf-8')
    REPORT.write_text(json.dumps({'date': date.today().isoformat(), 'selected': report}, indent=2))
    size = sum(p.stat().st_size for p in PUBLIC.glob('*.ogg'))
    print(f'{len(manifest)} assets, {len(list(PUBLIC.glob("*.ogg")))} files, {size / 1e6:.2f} MB')


if __name__ == '__main__':
    command = sys.argv[1] if len(sys.argv) > 1 else 'master'
    if command == 'ingest':
        sys.exit(0 if ingest() else 1)
    if command == 'master':
        master()
    else:
        raise SystemExit(__doc__)
