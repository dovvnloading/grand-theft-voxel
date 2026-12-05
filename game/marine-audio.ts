import type { Vec2 } from './core/types';
import { watercraftProfile } from './watercraft-roster';

/** The audio adapter receives motion, not controls that might have been refused. */
export interface MarineSound extends Vec2 {
  id: string;
  modelId: string;
  speed: number;
  throttle: number;
  health: number;
  running: boolean;
  occupied: boolean;
}

interface MarineVoice {
  id: string;
  output: GainNode;
  pan: StereoPannerNode;
  engineFilter: BiquadFilterNode;
  engineLevel: GainNode;
  engine: OscillatorNode;
  harmonic: OscillatorNode;
  propeller: OscillatorNode;
  propellerLevel: GainNode;
  washFilter: BiquadFilterNode;
  washLevel: GainNode;
  sources: AudioScheduledSourceNode[];
  nodes: AudioNode[];
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const MAX_VOICES = 4;
const HEARING_DISTANCE = 110;

/** A bounded fleet mixer. Engines and propeller wash remain separate so cutting
 * power leaves a coasting hull audible; a moored engine does not make a wake. */
export class MarineAudio {
  private voices: MarineVoice[] = [];
  private noise?: AudioBuffer;

  constructor(private context: AudioContext, private destination: AudioNode) {}

  update(samples: readonly MarineSound[], listener: Vec2, quiet: boolean, duck: number): void {
    const now = this.context.currentTime;
    const audible = quiet ? [] : samples
      .filter(sample => Number.isFinite(sample.x + sample.z + sample.speed + sample.throttle + sample.health)
        && (sample.running || sample.speed > .2 || sample.occupied))
      .map(sample => ({ sample, distance: Math.hypot(sample.x - listener.x, sample.z - listener.z) }))
      .filter(item => item.sample.occupied || item.distance < HEARING_DISTANCE)
      .sort((a, b) => Number(b.sample.occupied) - Number(a.sample.occupied) || a.distance - b.distance)
      .slice(0, MAX_VOICES);
    const audibleIds = new Set(audible.map(item => item.sample.id));
    for (const voice of this.voices) if (!audibleIds.has(voice.id)) {
      this.target(voice.output.gain, 0, now, .09);
      voice.id = '';
    }
    for (const { sample, distance } of audible) {
      let voice = this.voices.find(item => item.id === sample.id) ?? this.voices.find(item => !item.id);
      if (!voice && this.voices.length < MAX_VOICES) { voice = this.createVoice(); this.voices.push(voice); }
      if (!voice) continue;
      voice.id = sample.id;
      const engine = watercraftProfile(sample.modelId)?.engine ?? 'outboard';
      const jet = engine === 'jet', diesel = engine === 'diesel';
      const throttle = clamp(Math.abs(sample.throttle), 0, 1), speed = clamp(sample.speed, 0, 50);
      const load = clamp(throttle * .72 + speed / (diesel ? 48 : 85), 0, 1);
      const phase = now * (diesel ? 17 : 29);
      const roughness = sample.health < 30 ? .80 + Math.sin(phase) * .12 : 1;
      const fundamental = diesel ? 27 + load * 43 : jet ? 78 + load * 145 : 42 + load * 106;
      const attenuation = sample.occupied ? 1 : Math.max(0, 1 - distance / HEARING_DISTANCE) ** 2 / (1 + distance * .012);
      this.target(voice.output.gain, attenuation * clamp(duck, 0, 1) * (sample.occupied ? .18 : .24), now, .11);
      this.target(voice.pan.pan, sample.occupied ? 0 : clamp((sample.x - listener.x) / 42, -.85, .85), now, .16);
      this.target(voice.engine.frequency, fundamental, now, .10);
      this.target(voice.harmonic.frequency, fundamental * (diesel ? 2 : jet ? 3 : 2.01), now, .12);
      this.target(voice.engineLevel.gain, sample.running ? (.34 + load * .21) * roughness : 0, now, .14);
      this.target(voice.engineFilter.frequency, Math.max(220, (jet ? 1550 : diesel ? 650 : 1100) + load * 1200 - distance * 8), now, .16);
      this.target(voice.propeller.frequency, diesel ? 11 + load * 28 : 28 + load * 63, now, .12);
      this.target(voice.propellerLevel.gain, sample.running ? (diesel ? .11 : .045) * (.4 + throttle) : 0, now, .13);
      // The soft water layer follows hull speed after throttle release. The jet
      // whine follows load, so the two do not collapse into a road-engine loop.
      this.target(voice.washLevel.gain, .015 + clamp(speed / (diesel ? 20 : 38), 0, 1) ** 1.3 * .8
        + (sample.running && jet ? throttle * .075 : 0), now, .18);
      this.target(voice.washFilter.frequency, 520 + Math.min(1, speed / 32) * 2700, now, .22);
    }
  }

  silence(): void {
    const now = this.context.currentTime;
    for (const voice of this.voices) this.target(voice.output.gain, 0, now, .025);
  }

  private target(param: AudioParam, value: number, now: number, timeConstant: number): void {
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, timeConstant);
  }

  private createVoice(): MarineVoice {
    const context = this.context;
    const nodes: AudioNode[] = [], sources: AudioScheduledSourceNode[] = [];
    const keep = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
    const output = keep(context.createGain()); output.gain.value = 0;
    const pan = keep(context.createStereoPanner()); output.connect(pan).connect(this.destination);
    const engineFilter = keep(context.createBiquadFilter()); engineFilter.type = 'lowpass'; engineFilter.frequency.value = 900; engineFilter.Q.value = .4;
    const engineLevel = keep(context.createGain()); engineLevel.gain.value = 0; engineFilter.connect(engineLevel).connect(output);
    const engine = keep(context.createOscillator()); engine.type = 'triangle'; engine.frequency.value = 42; engine.connect(engineFilter);
    const harmonic = keep(context.createOscillator()); harmonic.type = 'sine'; harmonic.frequency.value = 84;
    const harmonicLevel = keep(context.createGain()); harmonicLevel.gain.value = .22; harmonic.connect(harmonicLevel).connect(engineFilter);
    const propeller = keep(context.createOscillator()); propeller.type = 'sine'; propeller.frequency.value = 28;
    const propellerLevel = keep(context.createGain()); propellerLevel.gain.value = 0; propeller.connect(propellerLevel).connect(output);
    const washFilter = keep(context.createBiquadFilter()); washFilter.type = 'lowpass'; washFilter.frequency.value = 520; washFilter.Q.value = .55;
    const washLevel = keep(context.createGain()); washLevel.gain.value = 0; washFilter.connect(washLevel).connect(output);
    const wash = keep(context.createBufferSource()); wash.loop = true;
    if (!this.noise) {
      this.noise = context.createBuffer(1, context.sampleRate * 3, context.sampleRate);
      const data = this.noise.getChannelData(0);
      let seed = 0x4d415249, low = 0;
      for (let i = 0; i < data.length; i++) {
        seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
        data[i] = seed / 0x80000000 - 1;
        low = low * .68 + data[i] * .32;
      }
      // Start from the previous cycle's final filter history to avoid a click
      // at the boundary of the reusable loop.
      for (let i = 0; i < data.length; i++) { low = low * .68 + data[i] * .32; data[i] = low; }
    }
    wash.buffer = this.noise; wash.connect(washFilter);
    sources.push(engine, harmonic, propeller, wash); sources.forEach(source => source.start());
    return { id: '', output, pan, engineFilter, engineLevel, engine, harmonic, propeller, propellerLevel,
      washFilter, washLevel, sources, nodes };
  }

  dispose(): void {
    for (const voice of this.voices) {
      for (const source of voice.sources) { try { source.stop(); } catch { /* Audio device already stopped. */ } }
      voice.nodes.forEach(node => node.disconnect());
    }
    this.voices = []; this.noise = undefined;
  }
}
