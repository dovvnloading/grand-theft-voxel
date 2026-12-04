import type { Vec2 } from './core/types';

export interface HelicopterSound extends Vec2 {
  id: string; altitude: number; rotor: number; speed: number; lift: number; occupied: boolean;
}

interface RotorVoice {
  id: string;
  output: GainNode;
  pan: StereoPannerNode;
  filter: BiquadFilterNode;
  pulse: OscillatorNode;
  engine: OscillatorNode;
  turbine: OscillatorNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));

/** A small fixed pool of spatial rotor voices. RPM drives blade slap and turbine
 * pitch together, so startup, hover and shutdown remain tied to actual flight. */
export class HelicopterAudio {
  private voices: RotorVoice[] = [];
  private noise?: AudioBuffer;

  constructor(private context: AudioContext, private destination: AudioNode) {}

  update(samples: readonly HelicopterSound[], listener: Vec2, listenerAltitude: number, quiet: boolean, duck: number): void {
    const now = this.context.currentTime;
    const audible = quiet ? [] : samples.filter(sample => sample.rotor > .015)
      .map(sample => ({ sample, distance: Math.hypot(sample.x - listener.x, sample.z - listener.z, sample.altitude - listenerAltitude) }))
      .filter(item => item.sample.occupied || item.distance < 200)
      .sort((a, b) => Number(b.sample.occupied) - Number(a.sample.occupied) || a.distance - b.distance).slice(0, 3);
    const ids = new Set(audible.map(item => item.sample.id));
    for (const voice of this.voices) if (!ids.has(voice.id)) {
      voice.output.gain.setTargetAtTime(0, now, .12);
      voice.id = '';
    }
    for (const { sample, distance } of audible) {
      let voice = this.voices.find(item => item.id === sample.id) ?? this.voices.find(item => !item.id);
      if (!voice) { voice = this.createVoice(); this.voices.push(voice); }
      voice.id = sample.id;
      const rotor = clamp(sample.rotor, 0, 1);
      const load = clamp(Math.abs(sample.lift) / 9 + sample.speed / 80, 0, 1);
      const level = (sample.occupied ? .19 : .22 / (1 + distance * .025) * (1 - distance / 200))
        * rotor * rotor * (1 + load * .2) * duck;
      voice.output.gain.setTargetAtTime(Math.max(0, level), now, .12);
      voice.pan.pan.setTargetAtTime(sample.occupied ? 0 : clamp((sample.x - listener.x) / 65, -.8, .8), now, .18);
      voice.pulse.frequency.setTargetAtTime(2 + rotor * 19, now, .09);
      voice.engine.frequency.setTargetAtTime(25 + rotor * 59 + load * 7, now, .12);
      voice.turbine.frequency.setTargetAtTime(140 + rotor * 680 + load * 95, now, .18);
      voice.filter.frequency.setTargetAtTime(sample.occupied ? 1350 : clamp(1750 - distance * 7, 320, 1750), now, .2);
    }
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
    const depth = keep(context.createGain()); depth.gain.value = .42;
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
        low = low * .78 + (seed / 0x80000000 - 1) * .22;
        data[i] = low;
      }
      // Match both ends so the continuous air layer never develops a loop click.
      const edge = Math.floor(context.sampleRate * .025);
      for (let i = 0; i < edge; i++) data[i] = data[i] * i / edge + data[data.length - edge + i] * (1 - i / edge);
    }
    noise.buffer = this.noise; noise.loop = true;
    const noiseLevel = keep(context.createGain()); noiseLevel.gain.value = 1.1;
    noise.connect(noiseLevel).connect(rotor);
    sources.push(pulse, engine, turbine, noise);
    sources.forEach(source => source.start());
    return { id: '', output, pan, filter, pulse, engine, turbine, sources, nodes };
  }

  dispose(): void {
    for (const voice of this.voices) {
      for (const source of voice.sources) { try { source.stop(); } catch { /* Already stopped. */ } }
      voice.nodes.forEach(node => node.disconnect());
    }
    this.voices = []; this.noise = undefined;
  }
}
