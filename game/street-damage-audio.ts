import type { Vec2 } from './core/types';

/** The simulation supplies pressure; audio never owns the lifetime of a leak. */
export interface StreetWaterSound extends Vec2 { id: string; pressure: number }

interface ImpactVoice {
  source: AudioBufferSourceNode; nodes: AudioNode[]; level: number; broken: boolean;
}
interface WaterVoice {
  id: string; output: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode;
  pressure: BiquadFilterNode; hiss: GainNode; surge: GainNode;
  sources: AudioBufferSourceNode[]; nodes: AudioNode[];
}
interface MaterialVoice {
  body: number; modes: readonly number[]; ring: number; noise: number; decay: number;
  wood: boolean; paper: boolean; glass: boolean; heavy: boolean; fall: boolean;
}

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, Number.isFinite(value) ? value : low));
const IMPACT_LIMIT = 16, WATER_LIMIT = 3, WATER_REACH = 54;
const METAL_MODES = [1, 1.41, 2.32, 3.73] as const;
const WOOD_MODES = [1, 2.12, 3.58] as const;
const materials: Readonly<Record<string, MaterialVoice>> = {
  lamp: { body: 132, modes: METAL_MODES, ring: .42, noise: .38, decay: .32, wood: false, paper: false, glass: true, heavy: true, fall: true },
  hydrant: { body: 94, modes: METAL_MODES, ring: .23, noise: .52, decay: .18, wood: false, paper: false, glass: false, heavy: true, fall: false },
  paper: { body: 228, modes: METAL_MODES, ring: .20, noise: .42, decay: .18, wood: false, paper: true, glass: true, heavy: false, fall: false },
  bin: { body: 173, modes: METAL_MODES, ring: .29, noise: .42, decay: .22, wood: false, paper: true, glass: false, heavy: false, fall: false },
  metal: { body: 254, modes: METAL_MODES, ring: .35, noise: .35, decay: .20, wood: false, paper: false, glass: false, heavy: false, fall: false },
  plastic: { body: 119, modes: WOOD_MODES, ring: .18, noise: .46, decay: .075, wood: false, paper: true, glass: false, heavy: false, fall: false },
  refuse: { body: 86, modes: WOOD_MODES, ring: .055, noise: .64, decay: .035, wood: false, paper: true, glass: false, heavy: false, fall: false },
  wood: { body: 151, modes: WOOD_MODES, ring: .23, noise: .67, decay: .055, wood: true, paper: false, glass: false, heavy: false, fall: false },
};

function materialFor(kind: string): keyof typeof materials {
  if (kind === 'lamp' || kind === 'hydrant' || kind === 'paper' || kind === 'bin') return kind;
  if (kind === 'service-bin') return 'plastic';
  if (kind === 'refuse-pickup') return 'refuse';
  if (kind === 'bicycle') return 'metal';
  return 'wood';
}

/** Original material-specific Foley and pressurized water. Each impact is one
 * cached voice including its settling tail. A blast cannot allocate an audio
 * node per fragment, and restoring a save never replays the original smash. */
export class StreetDamageAudio {
  private impacts = new Set<ImpactVoice>();
  private water: WaterVoice[] = [];
  private buffers = new Map<string, AudioBuffer>();
  private noise?: AudioBuffer;
  private recent = new Map<string, number>();
  private serial = 0;
  private disposed = false;
  private lastTime?: number;

  constructor(private context: AudioContext, private destination: AudioNode) {}

  impact(id: string, kind: string, at: Vec2, listener: Vec2, strength: number, broken: boolean,
    inVehicle = false, speech = false, listenerAltitude = 0): void {
    if (this.disposed || this.context.state !== 'running'
      || !Number.isFinite(at.x + at.z + listener.x + listener.z + listenerAltitude)) return;
    const now = this.context.currentTime, key = id + (broken ? ':break' : ':hit');
    if (now - (this.recent.get(key) ?? -Infinity) < (broken ? .8 : .13)) return;
    const distance = Math.hypot(at.x - listener.x, at.z - listener.z, listenerAltitude);
    const reach = broken ? kind === 'lamp' ? 94 : 72 : 38;
    const level = (broken ? .64 : .25) * (.25 + clamp(strength, 0, 1) * .75)
      * Math.max(0, 1 - distance / reach) ** 1.7 * (inVehicle ? .69 : 1) * (speech ? .54 : 1);
    if (level < .004) return;
    if (this.impacts.size >= IMPACT_LIMIT) {
      const quietest = [...this.impacts].sort((a, b) => Number(a.broken) - Number(b.broken) || a.level - b.level)[0];
      if (!broken || quietest.broken && quietest.level >= level) return;
      this.stopImpact(quietest);
    }
    this.recent.set(key, now);
    if (this.recent.size > 128) for (const [entry, heard] of this.recent) if (now - heard > 2) this.recent.delete(entry);
    while (this.recent.size > 128) this.recent.delete(this.recent.keys().next().value!);
    const variant = this.serial++ % 3, material = materialFor(kind);
    const source = this.context.createBufferSource(), gain = this.context.createGain();
    const pan = this.context.createStereoPanner(), filter = this.context.createBiquadFilter();
    source.buffer = this.impactBuffer(material, variant, broken);
    // Keep a toppling lamp's final contact aligned with its visible fall.
    source.playbackRate.value = material === 'lamp' && broken ? 1 : .97 + variant * .025;
    gain.gain.value = level;
    pan.pan.value = clamp((at.x - listener.x) / 27, -.9, .9);
    filter.type = 'lowpass'; filter.Q.value = .65;
    filter.frequency.value = inVehicle ? 2150 : clamp(11000 - distance * 110, 1700, 11000);
    source.connect(filter).connect(gain).connect(pan).connect(this.destination);
    const voice: ImpactVoice = { source, nodes: [source, filter, gain, pan], level, broken };
    this.impacts.add(voice); source.onended = () => this.releaseImpact(voice);
    source.start(now + Math.min(.25, distance / 343));
  }

  update(sprays: readonly StreetWaterSound[], listener: Vec2, time: number, quiet: boolean,
    inVehicle = false, speech = false, listenerAltitude = 0): void {
    if (this.disposed) return;
    if (quiet || this.context.state !== 'running' || !Number.isFinite(time + listener.x + listener.z + listenerAltitude)) {
      this.silence(); return;
    }
    if (this.lastTime !== undefined && (time < this.lastTime || time - this.lastTime > 1)) this.clearImpacts();
    this.lastTime = time;
    const now = this.context.currentTime;
    const audible = sprays.filter(s => s.pressure > .005 && Number.isFinite(s.x + s.z + s.pressure))
      .map(s => ({ sample: s, distance: Math.hypot(s.x - listener.x, s.z - listener.z, listenerAltitude) }))
      .filter(s => s.distance < WATER_REACH).sort((a, b) => a.distance - b.distance).slice(0, WATER_LIMIT);
    const active = new Set(audible.map(s => s.sample.id));
    for (const voice of this.water) if (!active.has(voice.id)) {
      this.target(voice.output.gain, 0, now, .12); voice.id = '';
    }
    for (const { sample, distance } of audible) {
      let voice = this.water.find(v => v.id === sample.id) ?? this.water.find(v => !v.id);
      if (!voice && this.water.length < WATER_LIMIT) { voice = this.createWater(); this.water.push(voice); }
      if (!voice) continue;
      voice.id = sample.id;
      const pressure = clamp(sample.pressure, 0, 1), attenuation = (1 - distance / WATER_REACH) ** 2;
      const flow = .88 + .065 * Math.sin(time * 1.73 + sample.x) + .05 * Math.sin(time * 4.31 + sample.z);
      const level = attenuation * Math.sqrt(pressure) * flow * .28 * (inVehicle ? .45 : 1) * (speech ? .38 : 1);
      this.target(voice.output.gain, level, now, .12);
      this.target(voice.pan.pan, clamp((sample.x - listener.x) / 24, -.88, .88), now, .13);
      this.target(voice.filter.frequency, inVehicle ? 1500 : clamp(7200 - distance * 105, 1100, 7200), now, .18);
      this.target(voice.pressure.frequency, 180 + pressure * 390 + Math.sin(time * 2.3 + sample.x) * 28, now, .15);
      this.target(voice.hiss.gain, .24 + pressure * .59, now, .15);
      this.target(voice.surge.gain, .40 + pressure * .56, now, .15);
    }
  }

  silence(): void {
    const now = this.context.currentTime;
    this.clearImpacts(); this.lastTime = undefined;
    for (const voice of this.water) {
      voice.output.gain.cancelScheduledValues(now); voice.output.gain.setValueAtTime(0, now); voice.id = '';
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.silence(); this.disposed = true;
    for (const voice of this.water) {
      for (const source of voice.sources) { try { source.stop(); } catch { /* Device already stopped. */ } }
      for (const node of voice.nodes) node.disconnect();
    }
    this.water = []; this.buffers.clear(); this.recent.clear(); this.noise = undefined;
  }

  private target(param: AudioParam, value: number, now: number, smoothing: number): void {
    param.cancelScheduledValues(now); param.setTargetAtTime(value, now, smoothing);
  }
  private releaseImpact(voice: ImpactVoice): void {
    if (!this.impacts.delete(voice)) return;
    voice.source.onended = null;
    for (const node of voice.nodes) node.disconnect();
  }
  private stopImpact(voice: ImpactVoice): void {
    voice.source.onended = null;
    try { voice.source.stop(); } catch { /* Device already stopped. */ }
    this.releaseImpact(voice);
  }
  private clearImpacts(): void { for (const voice of this.impacts) this.stopImpact(voice); }

  private createWater(): WaterVoice {
    const context = this.context, nodes: AudioNode[] = [];
    const keep = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
    const output = keep(context.createGain()); output.gain.value = 0;
    const pan = keep(context.createStereoPanner());
    const filter = keep(context.createBiquadFilter()); filter.type = 'lowpass'; filter.Q.value = .5;
    filter.connect(output).connect(pan).connect(this.destination);
    const pressure = keep(context.createBiquadFilter()); pressure.type = 'bandpass'; pressure.Q.value = .72;
    const surge = keep(context.createGain()); surge.gain.value = 0;
    pressure.connect(surge).connect(filter);
    const hiss = keep(context.createGain()); hiss.gain.value = 0;
    const spray = keep(context.createBiquadFilter()); spray.type = 'highpass'; spray.frequency.value = 1450; spray.Q.value = .6;
    spray.connect(hiss).connect(filter);
    const roarSource = keep(context.createBufferSource()), spraySource = keep(context.createBufferSource());
    roarSource.buffer = spraySource.buffer = this.waterBuffer(); roarSource.loop = spraySource.loop = true;
    roarSource.connect(pressure); spraySource.connect(spray);
    roarSource.start(0, (this.water.length * .73) % 3); spraySource.start(0, (.43 + this.water.length * .97) % 3);
    return { id: '', output, pan, filter, pressure, hiss, surge, sources: [roarSource, spraySource], nodes };
  }

  private waterBuffer(): AudioBuffer {
    if (this.noise) return this.noise;
    const rate = this.context.sampleRate, length = Math.floor(rate * 4);
    const buffer = this.context.createBuffer(1, length, rate), samples = buffer.getChannelData(0);
    let seed = 0x57415452;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      samples[i] = seed / 2147483648 - 1;
    }
    const overlap = Math.floor(rate * .04);
    for (let i = 0; i < overlap; i++) {
      const t = i / overlap * Math.PI / 2;
      samples[i] = samples[length - overlap + i] * Math.cos(t) + samples[i] * Math.sin(t);
    }
    return this.noise = buffer;
  }

  private impactBuffer(material: string, variant: number, broken: boolean): AudioBuffer {
    const key = `${material}:${variant}:${Number(broken)}`, cached = this.buffers.get(key);
    if (cached) return cached;
    // Foley is deliberately band-limited; this halves first-use synthesis work
    // on 44.1/48 kHz devices without losing the metal/body frequencies above.
    const spec = materials[material], rate = Math.min(22050, this.context.sampleRate);
    const duration = broken ? spec.fall ? 1.65 : spec.wood ? .72 : 1.04 : .29;
    const buffer = this.context.createBuffer(1, Math.ceil(duration * rate), rate), samples = buffer.getChannelData(0);
    const pitch = .945 + variant * .052, body = spec.body * pitch;
    let seed = (0x464f4c59 + variant * 10211 + Math.round(body * 13)) >>> 0, low = 0, last = 0;
    const impacts = broken
      ? spec.fall ? [{ at: 0, gain: .86 }, { at: .85, gain: 1 }, { at: 1.03, gain: .35 }, { at: 1.19, gain: .16 }]
        : [{ at: 0, gain: 1 }, { at: .14 + variant * .013, gain: .39 }, { at: .29 + variant * .019, gain: .21 }, { at: .47, gain: .12 }]
      : [{ at: 0, gain: .83 }];
    for (let i = 0; i < samples.length; i++) {
      const time = i / rate;
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      low += .13 * (white - low);
      const high = (white - last) * .5; last = white;
      let value = 0;
      for (const impact of impacts) {
        const t = time - impact.at;
        if (t < 0) continue;
        const attack = Math.min(1, t / .0018), damp = Math.exp(-t / (spec.decay * (broken ? 1 : .45)));
        let ring = 0;
        for (let mode = 0; mode < spec.modes.length; mode++) {
          const f = Math.min(rate * .42, body * spec.modes[mode]);
          ring += Math.sin(t * f * Math.PI * 2) * Math.exp(-t * mode * 4) / (1 + mode * .8);
        }
        const knock = Math.sin(t * Math.PI * 2 * (spec.heavy ? 63 : 103)) * Math.exp(-t / .036);
        const crush = (white * .34 + low * 1.8) * Math.exp(-t / (spec.wood ? .043 : .026));
        value += impact.gain * attack * (ring * damp * spec.ring + crush * spec.noise + knock * (spec.heavy ? .28 : .11));
        if (broken && spec.wood && t < .13) {
          const snaps = Math.max(0, Math.sin(t * (182 + variant * 23))) ** 11;
          value += white * snaps * Math.exp(-t * 22) * .50 * impact.gain;
        }
        if (broken && spec.glass && (impact.at > 0 || !spec.fall)) {
          const grit = Math.max(0, Math.sin(t * 97)) ** 4;
          value += high * (.16 + grit * .35) * Math.exp(-t / .13) * impact.gain;
        }
      }
      if (broken && spec.paper) value += high * .09 * Math.sin(time * 36) ** 2
        * Math.min(1, time / .09) * Math.exp(-time / .38);
      if (broken && material === 'hydrant') value += low * .38 * Math.min(1, time / .035) * Math.exp(-time / .21);
      const fade = Math.min(1, (duration - time) / .045);
      samples[i] = Math.tanh(value * 1.05) * .82 * fade;
    }
    this.buffers.set(key, buffer); return buffer;
  }
}
