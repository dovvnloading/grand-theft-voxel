"""Master the Deadweight industrial VO from the original ElevenLabs takes.

Usage: python scripts/master-deadweight.py SOURCE_DIR [CUE_ID ...]

SOURCE_DIR holds the 112 unedited `ind-*.mp3` takes and their manifest.json (speaker and
direction per cue). The originals are only read. Each cue is trimmed to the performance,
cleaned, levelled and written as mono 48 kHz Opus to public/audio/industrial/dialogue.
Durations go to game/industrial-voice-times.json. Set FFMPEG to an FFmpeg build with
loudnorm and libopus.
"""
import json
import zlib
import os
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 48_000
root = Path(__file__).resolve().parents[1]
if len(sys.argv) < 2:
    raise SystemExit(__doc__)
source = Path(sys.argv[1])
only = set(sys.argv[2:])
ffmpeg = os.getenv("FFMPEG", "ffmpeg")
out = root / "public/audio/industrial/dialogue"
out.mkdir(parents=True, exist_ok=True)
times_path = root / "game/industrial-voice-times.json"
times = json.loads(times_path.read_text(encoding="utf-8")) if only and times_path.exists() else {}
manifest = json.loads((source / "manifest.json").read_text(encoding="utf-8"))
rows = manifest if isinstance(manifest, list) else manifest["cues"]

# Dialogue sits at the campaign's -18 LUFS. The collection crew are mid-fight and get 1 dB more.
TARGET = {"COLLECTION CREW": -17.0}
CEILING = -2.0
# Speaker-specific high-pass: below this there is only handling rumble and plosive energy.
LOW_CUT = {"MAGS RUSK": 110, "MARA VENN": 100, "LEAH DACRE": 110,
           "OWEN MARCH": 75, "RAFE SALLOW": 75, "COLLECTION CREW": 75}
BASE = [ffmpeg, "-hide_banner", "-nostdin", "-threads", "1", "-filter_threads", "1"]
PCM_IN = ["-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "pipe:0"]
PCM_OUT = ["-f", "f32le", "-ar", str(RATE), "-ac", "1", "pipe:1"]


def run_filter(audio: np.ndarray, chain: str) -> np.ndarray:
    result = subprocess.run(BASE + ["-loglevel", "error"] + PCM_IN + ["-af", chain] + PCM_OUT,
                            input=audio.astype("<f4").tobytes(), capture_output=True, check=True)
    return np.frombuffer(result.stdout, dtype="<f4").copy()


def measure(args: list[str], stdin: bytes | None = None) -> dict:
    report = subprocess.run(BASE + args + ["-af", "loudnorm=print_format=json", "-f", "null", "-"],
                            input=stdin, capture_output=True, check=True).stderr.decode()
    return json.JSONDecoder().raw_decode(report[report.rindex("{"):])[0]


def loudness(audio: np.ndarray) -> float:
    return float(measure(PCM_IN, audio.astype("<f4").tobytes())["input_i"])


def performance_bounds(audio: np.ndarray) -> tuple[int, int]:
    """First and last 10 ms frame of the performance, ignoring generator padding and room hiss."""
    hop = RATE // 100
    frames = len(audio) // hop
    rms = np.sqrt(np.mean(audio[:frames * hop].reshape(frames, hop) ** 2, axis=1) + 1e-12)
    db = 20 * np.log10(rms)
    voiced = np.flatnonzero(db > max(db.max() - 38, -55))
    return int(voiced[0]) * hop, int(voiced[-1] + 1) * hop


def fade(audio: np.ndarray, start_ms: float, end_ms: float) -> np.ndarray:
    a, b = int(RATE * start_ms / 1000), int(RATE * end_ms / 1000)
    if a:
        audio[:a] *= np.linspace(0, 1, a)
    if b:
        audio[-b:] *= np.linspace(1, 0, b) ** 2
    return audio


def radio(audio: np.ndarray, seed: int) -> np.ndarray:
    """Mags's handheld: key-up click, the line, then a short squelch tail, all band-limited together."""
    rng = np.random.default_rng(seed)
    speech_rms = float(np.sqrt(np.mean(audio[np.abs(audio) > np.abs(audio).max() * .05] ** 2)))
    def burst(ms: float, rel_db: float, fade_ms: float) -> np.ndarray:
        noise = rng.standard_normal(int(RATE * ms / 1000)).astype(np.float32)
        noise *= speech_rms * 10 ** (rel_db / 20) / (np.sqrt(np.mean(noise ** 2)) + 1e-9)
        return fade(noise, fade_ms, fade_ms)
    gap = lambda ms: np.zeros(int(RATE * ms / 1000), np.float32)
    keyed = np.concatenate([gap(20), burst(9, -20, 1.5), gap(45), audio, gap(70), burst(105, -27, 12), gap(40)])
    return run_filter(keyed, ",".join([
        "highpass=f=330:poles=2", "highpass=f=330:poles=2", "lowpass=f=3300:poles=2", "lowpass=f=3300:poles=2",
        "equalizer=f=1750:t=q:w=1.1:g=4", "equalizer=f=900:t=q:w=1.4:g=-2",
        "acompressor=threshold=0.125:ratio=4:attack=3:release=60:knee=3",
        "volume=7dB", "asoftclip=type=atan", "volume=-7dB"]))


def master(row: dict) -> None:
    cue, speaker, direction = row["id"], row["speaker"], row.get("direction", "")
    take = source / f"{cue}.mp3"
    pcm = np.frombuffer(subprocess.check_output(BASE + ["-v", "error", "-i", str(take)] + PCM_OUT), dtype="<f4").copy()
    start, end = performance_bounds(pcm)
    pcm = fade(pcm[max(0, start - int(.07 * RATE)):min(len(pcm), end + int(.24 * RATE))].copy(), 6, 60)
    # Bring every take to the same working level before dynamics, so the compressor acts alike on each voice.
    pcm *= 10 ** ((-20 - loudness(pcm)) / 20)
    pcm = run_filter(pcm, ",".join([
        f"highpass=f={LOW_CUT.get(speaker, 90)}:poles=2",
        "deesser=i=0.3:m=0.4:f=0.55",
        # Low-mid clean-up and a touch of presence so the line reads over traffic and machinery.
        "equalizer=f=250:t=q:w=1.0:g=-1.5", "equalizer=f=3200:t=q:w=1.2:g=1.5",
        "acompressor=threshold=0.089:ratio=2.5:attack=8:release=110:knee=4"]))
    on_radio = "yard radio" in direction and "No radio" not in direction
    if on_radio:
        pcm = radio(pcm, zlib.crc32(cue.encode()))
    target = TARGET.get(speaker, -18.0)
    pcm *= 10 ** ((target - loudness(pcm)) / 20)
    dest = out / f"{cue}.ogg"
    temp = dest.with_suffix(".part.ogg")
    trim = 0.0
    try:
        while True:
            chain = f"volume={trim:.2f}dB,alimiter=limit={10 ** ((CEILING - 1.0) / 20):.4f}:attack=4:release=60:level=disabled"
            subprocess.run(BASE + ["-loglevel", "error", "-y"] + PCM_IN + ["-af", chain, "-ar", str(RATE),
                           "-c:a", "libopus", "-b:a", "64k", str(temp)], input=pcm.astype("<f4").tobytes(), check=True)
            decoded = measure(["-i", str(temp)])
            peak, level = float(decoded["input_tp"]), float(decoded["input_i"])
            if peak <= CEILING:
                temp.replace(dest)
                break
            # Opus can overshoot the PCM peak. Re-encode from the same PCM with a little less level.
            trim -= peak - CEILING + .15
            if trim < -3:
                raise ValueError(f"{cue}: encoded peak {peak} dBTP")
    finally:
        temp.unlink(missing_ok=True)
    times[cue] = round(len(pcm) / RATE, 3)
    print(f"{cue:46s} {speaker:16s} {'radio' if on_radio else 'dry  '} {times[cue]:6.3f}s {level:6.2f} LUFS {peak:6.2f} dBTP", flush=True)


for row in rows:
    if not only or row["id"] in only:
        master(row)
times_path.write_text(json.dumps(dict(sorted(times.items())), indent=2) + "\n", encoding="utf-8")
