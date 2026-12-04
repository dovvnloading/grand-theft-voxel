"""Master Act V from the original ElevenLabs exports. Pass the five MP3 paths in mission order."""
import json
import os
import subprocess
import sys
from pathlib import Path

import numpy as np

root = Path(__file__).resolve().parents[1]
script = json.loads((root / "game/act-v-dialogue.json").read_text(encoding="utf-8"))
if len(sys.argv) != 1 + len(script):
    raise SystemExit(__doc__)
ffmpeg = os.getenv("FFMPEG", "ffmpeg")
out = root / "public/audio/act-v"
out.mkdir(parents=True, exist_ok=True)
times = {}

def quiet_cut(samples, seconds):
    center = round(seconds * 48_000)
    return min(range(max(720, center - 12_000), center + 240, 240),
               key=lambda i: np.mean(samples[i - 720:i + 720] ** 2))

def render(key, samples, cuts, effect=""):
    audio = samples[cuts[0]:cuts[-1]].copy()
    fade = min(240, len(audio) // 2)
    audio[:fade] *= np.linspace(0, 1, fade)
    audio[-fade:] *= np.linspace(1, 0, fade)
    source = [ffmpeg, "-hide_banner", "-nostdin", "-threads", "1", "-filter_threads", "1",
              "-f", "f32le", "-ar", "48000", "-ac", "1", "-i", "pipe:0"]
    filters = effect + "loudnorm=I=-18:TP=-2:LRA=7"
    analysis = subprocess.run(source + ["-af", filters + ":print_format=json", "-f", "null", "-"],
                              input=audio.tobytes(), capture_output=True, check=True).stderr.decode()
    measure = json.JSONDecoder().raw_decode(analysis[analysis.rindex("{"):])[0]
    args = ":".join(f"{target}={measure[src]}" for target, src in
                    [("measured_I","input_i"),("measured_LRA","input_lra"),("measured_TP","input_tp"),
                     ("measured_thresh","input_thresh"),("offset","target_offset")])
    dest = out / (key + ".ogg")
    temp = dest.with_suffix(".part.ogg")
    trim_db = 0.0
    try:
        while True:
            chain = f"{filters}:{args}:linear=true,volume={trim_db:.2f}dB"
            subprocess.run(source + ["-loglevel", "error", "-y", "-af", chain, "-ar", "48000",
                           "-c:a", "libopus", "-b:a", "68k", str(temp)], input=audio.tobytes(), check=True)
            decoded = subprocess.run([ffmpeg, "-hide_banner", "-nostdin", "-threads", "1", "-filter_threads", "1",
                                      "-i", str(temp), "-af", "loudnorm=print_format=json", "-f", "null", "-"],
                                     capture_output=True, text=True, check=True).stderr
            peak = float(json.JSONDecoder().raw_decode(decoded[decoded.rindex("{"):])[0]["input_tp"])
            if peak <= -2.0:
                temp.replace(dest)
                break
            # The delivery codec can overshoot the PCM peak. Encode again from the original PCM.
            trim_db -= peak + 2.12
            if trim_db < -4:
                raise ValueError(f"Unexpected encoded peak for {key}: {peak} dBTP")
    finally:
        temp.unlink(missing_ok=True)
    times[key] = [round((i - cuts[0]) / 48_000, 3) for i in cuts]
    print(key, times[key][-1], flush=True)

for (mission, rows), name in zip(script.items(), sys.argv[1:]):
    pcm = np.frombuffer(subprocess.check_output([ffmpeg,"-v","error","-i",name,"-ar","48000","-ac","1","-f","f32le","-"]), dtype="<f4")
    cuts = [0] + [quiet_cut(pcm,row[4]) for row in rows[1:]] + [len(pcm)]
    for i,row in enumerate(rows):
        if row[0] in times:
            continue
        end = i + 1
        while end < len(rows) and rows[end][0] == row[0]:
            end += 1
        render(row[0], pcm, cuts[i:end + 1])
    if mission == "M30":
        render("av_playback", pcm, [quiet_cut(pcm, 5.94), quiet_cut(pcm, 9.68)],
               "highpass=f=170,lowpass=f=4600,")
(root / "game/act-v-times.json").write_text(json.dumps(times, indent=2) + "\n", encoding="utf-8")
