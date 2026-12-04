"""Print the dialogue timecodes from a downloaded mission take without preview playback."""
import argparse
import json
import subprocess
import numpy as np
from faster_whisper import WhisperModel

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("files", nargs="+")
    args = parser.parse_args()
    model = WhisperModel("base.en", device="cpu", compute_type="int8", cpu_threads=2, local_files_only=True)
    for path in args.files:
        pcm = subprocess.check_output(['ffmpeg','-v','error','-i',path,'-f','f32le','-ac','1','-ar','16000','-'])
        segments, _ = model.transcribe(np.frombuffer(pcm, dtype=np.float32), language="en", word_timestamps=True, beam_size=3)
        print(json.dumps([[round(w.start,2),round(w.end,2),w.word.strip()] for segment in segments for w in segment.words]), flush=True)
