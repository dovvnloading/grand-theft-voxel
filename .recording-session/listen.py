from pathlib import Path
import json, subprocess, numpy as np
from faster_whisper import WhisperModel
engine=WhisperModel('small.en',device='cpu',compute_type='int8',cpu_threads=3)
out=[]
for row in json.loads(Path('game/sidewalk-dialogue.json').read_text()):
    audio=Path('artifacts/sidewalk-gamesound')/(row['key']+'.ogg')
    segments,_=engine.transcribe(np.frombuffer(subprocess.check_output(['ffmpeg','-v','error','-i',str(audio),'-ar','16000','-ac','1','-f','f32le','pipe:1']),dtype='float32'),language='en',condition_on_previous_text=False,beam_size=3)
    heard=' '.join(s.text.strip() for s in segments)
    out.append({'key':row['key'],'script':row['text'],'heard':heard})
    print(row['key'],heard,flush=True)
Path('artifacts/sidewalk-transcripts.json').write_text(json.dumps(out,indent=2))
