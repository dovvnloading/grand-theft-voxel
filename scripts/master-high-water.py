"""Master tagged native Eleven v4 exchanges. Usage: master-high-water.py M12.mp3 ... M16.mp3 M14_outcomes.mp3 M12_PA.mp3"""
import json
import os
import subprocess
import sys
from pathlib import Path
import numpy as np

root = Path(__file__).resolve().parents[1]
script = json.loads((root / "game/high-water-dialogue.json").read_text())
out = root / "public/audio/high-water"
out.mkdir(parents=True, exist_ok=True)
ffmpeg = os.getenv('FFMPEG', 'ffmpeg')
times = {}
if len(sys.argv) != len(script) + 1:
    raise SystemExit(__doc__)
for (mission, rows), source in zip(script.items(), sys.argv[1:]):
    pcm = np.frombuffer(subprocess.check_output([ffmpeg,"-v","error","-i",source,"-ar","48000","-ac","1","-f","f32le","-"]), dtype="<f4")
    # ASR onset estimates sometimes include breath. Split at the quietest preceding 30 ms.
    cuts = [0]
    for row in rows[1:]:
        onset = int(row[4]*48000)
        frames = range(max(cuts[-1]+1440,onset-12000),onset+240,240)
        cuts.append(min(frames,key=lambda i: np.mean(pcm[i-720:i+720]**2)))
    cuts.append(len(pcm))
    for i,row in enumerate(rows):
        cue = row[0]
        if cue in times:
            continue
        end = i+1
        while end<len(rows) and rows[end][0]==cue:
            end+=1
        times[cue]=[round((t-cuts[i])/48000,3) for t in cuts[i:end+1]]
        effect = 'highpass=f=250,lowpass=f=4300,' if cue=='hw_exhibit' else ''
        subprocess.run([ffmpeg,"-loglevel","error","-y","-f","f32le","-ar","48000","-ac","1","-i","pipe:0","-af",effect+"loudnorm=I=-18:TP=-2:LRA=7","-ar","48000","-c:a","libopus","-b:a","64k",str(out/(cue+".ogg"))],input=pcm[cuts[i]:cuts[end]].tobytes(),check=True)
(root/"game/high-water-times.json").write_text(json.dumps(times,indent=2)+"\n")
