from pathlib import Path
import subprocess as sp, json, re
src=Path('.recording-session/masters')
out=Path('artifacts/sidewalk-gamesound')
out.mkdir(parents=True,exist_ok=True)
plan=json.loads(Path('game/sidewalk-dialogue.json').read_text())
assert {p.stem for p in src.glob('*.mp3')} == {r['key'] for r in plan}
levels=[]
for row in plan:
    key=row['key']
    dest=out/(key+'.ogg')
    sp.run(['ffmpeg','-nostdin','-v','error','-i',str(src/(key+'.mp3')),'-af',
        'highpass=f=65,loudnorm=I=-18.5:TP=-2.2:LRA=9','-ac','1','-ar','48000','-c:a','libopus','-b:a','72k',str(dest)],check=True)
    result=sp.run(['ffmpeg','-hide_banner','-i',str(dest),'-af','loudnorm=print_format=json','-f','null','-'],capture_output=True,text=True,check=True)
    meter=json.loads(re.search(r'\{[^{}]*"input_i"[^{}]*\}',result.stderr).group())
    seconds=float(sp.check_output(['ffprobe','-v','error','-show_entries','format=duration','-of','csv=p=0',str(dest)],text=True))
    levels.append({'key':key,'seconds':round(seconds,3),'lufs':float(meter['input_i']),'peak':float(meter['input_tp'])})
    print(levels[-1])
    assert 0.6<seconds<15 and -24<float(meter['input_i'])<-14 and float(meter['input_tp'])<-.3,key
(out/'levels.json').write_text(json.dumps(levels,indent=2))
