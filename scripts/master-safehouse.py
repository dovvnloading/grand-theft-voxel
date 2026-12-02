"""Build the handset master and Foley reel from the three ElevenLabs exports."""
import argparse
import json
import subprocess
import tempfile
from pathlib import Path

import numpy as np
import soundfile as sf
from scipy.ndimage import uniform_filter1d
from scipy.signal import butter, sosfilt

RATE = 48000


def decode(path, ffmpeg):
    pcm = subprocess.check_output([ffmpeg, "-v", "error", "-i", str(path), "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"])
    return np.frombuffer(pcm, dtype="<f4")


def band(samples, low, high):
    return sosfilt(butter(3, [low, high], btype="bandpass", fs=RATE, output="sos"), samples)


def at(target, seconds, samples):
    offset = round(seconds * RATE)
    count = min(len(samples), len(target) - offset)
    target[offset:offset + count] += samples[:count]


def click(hz, level, decay=.03):
    t = np.arange(round(RATE * decay * 7)) / RATE
    return level * np.exp(-t / decay) * np.sin(2 * np.pi * hz * t) * np.minimum(1, t * 2500)


def phone(source):
    rng = np.random.default_rng(19981016)
    voice = np.tanh(1.55 * band(source, 305, 3470))
    # A handset's automatic gain control keeps Tess intelligible as her voice drops.
    rms = np.sqrt(np.maximum(0, uniform_filter1d(voice * voice, size=round(.42 * RATE))))
    voice *= np.clip((.048 / np.maximum(.008, rms)) ** .56, .70, 2.6)
    voice += .0008 * band(rng.standard_normal(len(source)), 570, 3190)
    result = np.zeros(round(1.55 * RATE) + len(voice) + round(.22 * RATE))
    for offset in [.055, .48]:
        t = np.arange(round(RATE * .32)) / RATE
        env = np.minimum(1,t/.008) * np.clip((.32-t)/.034,0,1)
        wobble = .62 + .38*np.sin(2*np.pi*22*t)
        ring = np.sin(2*np.pi*912*t) + .68*np.sin(2*np.pi*1368*t)
        at(result,offset,.084*ring*wobble*env)
    at(result,1.17,click(1110,.082,.015)); at(result,1.205,click(305,.10,.023))
    at(result,1.55,voice)
    at(result,len(result)/RATE-.19,click(760,.09,.012))
    return result


def foley(keys, shutter):
    result = np.zeros(round(6.55*RATE))
    # The driver hears the motor load up before the finishing roller and stop.
    slowed = np.interp(np.arange(round(len(shutter)*1.54))/1.54,np.arange(len(shutter)),shutter)
    motor_t = np.arange(len(slowed))/RATE
    motor = .046*np.sin(2*np.pi*(64*motor_t+1.2*motor_t**2)) * np.clip(motor_t*6,0,1) * np.clip((motor_t[-1]-motor_t)*6,0,1)
    def peak(a, gain):
        return a * gain / max(.002,np.max(np.abs(a)))
    at(result,0,peak(keys,.55))
    at(result,1.67,peak(keys[:round(.45*RATE)],.24))
    at(result,2.20,click(810,.23,.018)); at(result,2.29,click(125,.32,.047))
    at(result,2.90,peak(slowed,.55)+motor); at(result,4.98,click(84,.26,.047))
    at(result,5.56,click(1450,.20,.021)); at(result,5.64,peak(band(shutter[:round(.36*RATE)],130,2900),.19))
    at(result,6.02,click(165,.27,.041)); at(result,6.055,click(627,.13,.031))
    return result


def encode(samples, path, loudness, ffmpeg):
    path.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as temp:
        wav = Path(temp)/"mix.wav"
        sf.write(wav,samples,RATE,subtype="FLOAT")
        def meter_for(file):
            report = subprocess.run([ffmpeg,"-hide_banner","-nostats","-i",str(file),"-af","loudnorm=print_format=json","-f","null","-"],capture_output=True,text=True,check=True).stderr
            return json.loads(report[report.rindex("{"):report.rindex("}")+1])
        meter = meter_for(wav)
        gain = 10 ** ((loudness - float(meter["input_i"])) / 20)
        driven = samples * gain
        # Compress isolated peaks without letting a single consonant set the entire call's level.
        magnitude = np.abs(driven)
        above = np.maximum(0, magnitude - .47)
        mastered = np.sign(driven) * (np.minimum(.47, magnitude) + .305 * np.tanh(above / .305))
        sf.write(wav,mastered,RATE,subtype="FLOAT")
        trim = 0.
        for attempt in range(3):
            subprocess.run([ffmpeg,"-y","-v","error","-i",str(wav),"-af",f"volume={trim:.3f}dB","-c:a","libopus","-b:a","72k",str(path)],check=True)
            measured = meter_for(path)
            if float(measured["input_tp"]) <= -1.5:
                break
            trim += -1.8 - float(measured["input_tp"])
    print(path.name, round(len(samples)/RATE,4), "seconds", measured["input_i"], "LUFS-I", measured["input_tp"], "dBTP")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    for arg in ["voice","keys","shutter","output"]:
        parser.add_argument(arg,type=Path)
    parser.add_argument('--ffmpeg', default='ffmpeg')
    args = parser.parse_args()
    encode(phone(decode(args.voice,args.ffmpeg)),args.output/"dialogue"/"home_call.ogg",-17,args.ffmpeg)
    encode(foley(decode(args.keys,args.ffmpeg),decode(args.shutter,args.ffmpeg)),args.output/"foley.ogg",-22,args.ffmpeg)
