import type { Vec2 } from './core/types';

export interface HelicopterSound extends Vec2 {
  id: string; altitude: number; rotor: number; speed: number; lift: number; occupied: boolean;
  /** Rotor power demand, 0–1: collective, flares and steep banks load the blades. */
  load?: number;
}

interface RotorVoice {
  id: string;
  output: GainNode;
  pan: StereoPannerNode;
  filter: BiquadFilterNode;
  pulse: OscillatorNode;
  /** Blade-slap depth: how hard each blade pass modulates the rotor noise. */
  slap: GainNode;
  engine: OscillatorNode;
  turbine: OscillatorNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const MAX_ROTOR_VOICES = 3;

/** A small fixed pool of spatial rotor voices. RPM drives blade slap and turbine
 * pitch together, so startup, hover and shutdown remain tied to actual flight. */
export class HelicopterAudio {
  private voices: RotorVoice[] = [];
  private noise?: AudioBuffer;

  constructor(private context: AudioContext, private destination: AudioNode) {}

  update(samples: readonly HelicopterSound[], listener: Vec2, listenerAltitude: number, quiet: boolean, duck: number): void {
    const now = this.context.currentTime;
    const audible = quiet ? [] : samples.filter(sample => sample.rotor > .015
      && Number.isFinite(sample.x + sample.z + sample.altitude + sample.rotor + sample.speed + sample.lift))
      .map(sample => ({ sample, distance: Math.hypot(sample.x - listener.x, sample.z - listener.z, sample.altitude - listenerAltitude) }))
      .filter(item => item.sample.occupied || item.distance < 200)
      .sort((a, b) => Number(b.sample.occupied) - Number(a.sample.occupied) || a.distance - b.distance).slice(0, MAX_ROTOR_VOICES);
    const ids = new Set(audible.map(item => item.sample.id));
    for (const voice of this.voices) if (!ids.has(voice.id)) {
      this.target(voice.output.gain, 0, now, .12);
      voice.id = '';
    }
    for (const { sample, distance } of audible) {
      let voice = this.voices.find(item => item.id === sample.id) ?? this.voices.find(item => !item.id);
      if (!voice && this.voices.length < MAX_ROTOR_VOICES) { voice = this.createVoice(); this.voices.push(voice); }
      if (!voice) continue;
      voice.id = sample.id;
      const rotor = clamp(sample.rotor, 0, 1);
      const load = clamp(sample.load ?? Math.abs(sample.lift) / 9 + sample.speed / 80, 0, 1);
      const level = (sample.occupied ? .19 : .22 / (1 + distance * .025) * (1 - distance / 200))
        * rotor * rotor * (1 + load * .2) * duck;
      this.target(voice.output.gain, Math.max(0, level), now, .12);
      this.target(voice.pan.pan, sample.occupied ? 0 : clamp((sample.x - listener.x) / 65, -.8, .8), now, .18);
      this.target(voice.pulse.frequency, 2 + rotor * 19, now, .09);
      // Loaded blades slap harder; a light descent goes soft and airy.
      this.target(voice.slap.gain, .26 + load * .34, now, .1);
      this.target(voice.engine.frequency, 25 + rotor * 59 + load * 7, now, .12);
      this.target(voice.turbine.frequency, 140 + rotor * 680 + load * 95, now, .18);
      this.target(voice.filter.frequency, sample.occupied ? 1350 : clamp(1750 - distance * 7, 320, 1750), now, .2);
    }
  }

  private target(param: AudioParam, value: number, now: number, timeConstant: number): void {
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, timeConstant);
  }

  private createVoice(): RotorVoice {
    const context = this.context;
    const nodes: AudioNode[] = [], sources: AudioScheduledSourceNode[] = [];
    const keep = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
    const output = keep(context.createGain()); output.gain.value = 0;
    const pan = keep(context.createStereoPanner());
    const filter = keep(context.createBiquadFilter()); filter.type = 'lowpass'; filter.frequency.value = 1350; filter.Q.value = .45;
    filter.connect(output).connect(pan).connect(this.destination);
    const rotor = keep(context.createGain()); rotor.gain.value = .55; rotor.connect(filter);
    const pulse = keep(context.createOscillator()); pulse.type = 'sine'; pulse.frequency.value = 2;
    const depth = keep(context.createGain()); depth.gain.value = .4;
    pulse.connect(depth).connect(rotor.gain);
    const engine = keep(context.createOscillator()); engine.type = 'triangle'; engine.frequency.value = 25;
    const engineLevel = keep(context.createGain()); engineLevel.gain.value = .7;
    engine.connect(engineLevel).connect(rotor);
    const turbine = keep(context.createOscillator()); turbine.type = 'sine'; turbine.frequency.value = 140;
    const turbineLevel = keep(context.createGain()); turbineLevel.gain.value = .065;
    turbine.connect(turbineLevel).connect(filter);
    const noise = keep(context.createBufferSource());
    if (!this.noise) {
      this.noise = context.createBuffer(1, context.sampleRate * 2, context.sampleRate);
      const data = this.noise.getChannelData(0);
      let seed = 0x4b657374, low = 0;
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = seed / 0x80000000 - 1;
        low = low * .78 + data[i] * .22;
      }
      // Start the filter at the previous cycle's terminal state. The loop
      // boundary now has the same continuous filter history as every sample;
      // crossfading unrelated slices left a discontinuity every two seconds.
      for (let i = 0; i < data.length; i++) { low = low * .78 + data[i] * .22; data[i] = low; }
    }
    noise.buffer = this.noise; noise.loop = true;
    const noiseLevel = keep(context.createGain()); noiseLevel.gain.value = 1.1;
    noise.connect(noiseLevel).connect(rotor);
    sources.push(pulse, engine, turbine, noise);
    sources.forEach(source => source.start());
    return { id: '', output, pan, filter, pulse, slap: depth, engine, turbine, sources, nodes };
  }

  dispose(): void {
    for (const voice of this.voices) {
      for (const source of voice.sources) { try { source.stop(); } catch { /* Already stopped. */ } }
      voice.nodes.forEach(node => node.disconnect());
    }
    this.voices = []; this.noise = undefined;
  }
}
