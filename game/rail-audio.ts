import { sampleTransitPose, TRANSIT_CAR_SPACING } from './rail-transit';
import type { RailPhase, RailTransitState } from './core/rail-transit';
import type { Vec2 } from './core/types';

interface RailVoice {
  id: string; output: GainNode; pan: StereoPannerNode; filter: BiquadFilterNode;
  motor: OscillatorNode; motorLevel: GainNode; harmonic: OscillatorNode; harmonicLevel: GainNode;
  rollingFilter: BiquadFilterNode; rollingLevel: GainNode; flange: OscillatorNode; flangeLevel: GainNode;
  nodes: AudioNode[]; sources: AudioScheduledSourceNode[];
}
interface RailHistory { phase: RailPhase; joint: number }
interface Transient { source: AudioScheduledSourceNode; nodes: AudioNode[]; voice: RailVoice }
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const HEARING_DISTANCE = 190, MAX_VOICES = 2, MAX_TRANSIENTS = 24;

/** Motion-driven traction, rail contact and restrained platform signals. The
 * two permanent voices and short-lived effects have hard allocation limits. */
export class RailAudio {
  private voices: RailVoice[] = [];
  private noise?: AudioBuffer;
  private transients = new Set<Transient>();
  private history = new Map<string, RailHistory>();
  private transit?: RailTransitState;
  private lastTime?: number;
  private lastListener?: Vec2;
  constructor(private context: AudioContext, private destination: AudioNode) {}

  update(transit: RailTransitState | undefined, listener: Vec2, time: number, muted: boolean,
    speech = false, listenerAltitude = 0): void {
    if (this.transit !== transit) { this.silence(); this.transit = transit; }
    if (muted || !transit || this.context.state !== 'running'
      || !Number.isFinite(listener.x + listener.z + time + listenerAltitude)) { this.silence(); return; }
    const now = this.context.currentTime;
    const elapsed = this.lastTime === undefined ? 0 : time - this.lastTime;
    const continuous = elapsed > 0 && elapsed <= .25;
    if (elapsed < 0 || elapsed > .25) { this.clearTransients(); this.history.clear(); }
    const listenerVx = continuous && this.lastListener ? (listener.x - this.lastListener.x) / elapsed : 0;
    const listenerVz = continuous && this.lastListener ? (listener.z - this.lastListener.z) / elapsed : 0;
    const audible = transit.trains.map(train => {
      const pose = sampleTransitPose(train.distance - TRANSIT_CAR_SPACING);
      const distance = Math.hypot(pose.x - listener.x, pose.z - listener.z, pose.y - listenerAltitude);
      return { train, pose, distance, occupied: transit.ride?.trainId === train.id };
    }).filter(item => item.occupied || item.distance < HEARING_DISTANCE)
      .sort((a, b) => Number(b.occupied) - Number(a.occupied) || a.distance - b.distance).slice(0, MAX_VOICES);
    const active = new Set(audible.map(item => item.train.id));
    for (const voice of this.voices) if (!active.has(voice.id)) {
      this.target(voice.output.gain, 0, now, .08); this.clearTransients(voice); voice.id = '';
    }
    for (const { train, pose, distance, occupied } of audible) {
      let voice = this.voices.find(item => item.id === train.id) ?? this.voices.find(item => !item.id);
      if (!voice && this.voices.length < MAX_VOICES) { voice = this.createVoice(); this.voices.push(voice); }
      if (!voice) continue;
      voice.id = train.id;
      const speed = clamp(train.speed, 0, 30), load = clamp(train.acceleration, -.5, 1.1);
      const dx = pose.x - listener.x, dz = pose.z - listener.z;
      const radial = occupied || distance < 1 ? 0 : ((Math.sin(pose.heading) * speed - listenerVx) * dx
        + (-Math.cos(pose.heading) * speed - listenerVz) * dz) / distance;
      const doppler = clamp(343 / (343 + radial), .91, 1.09);
      const attenuation = occupied ? 1 : (1 - distance / HEARING_DISTANCE) ** 2 / (1 + distance * .009);
      const duck = speech ? .36 : 1;
      this.target(voice.output.gain, attenuation * duck * (occupied ? .115 : .24), now, .10);
      this.target(voice.pan.pan, occupied ? 0 : clamp(dx / 66, -.88, .88), now, .12);
      this.target(voice.filter.frequency, occupied ? 1700 : clamp(4100 - distance * 17, 420, 4100), now, .18);
      const fundamental = (34 + speed * 3.8 + Math.max(0, load) * 8) * doppler;
      this.target(voice.motor.frequency, fundamental, now, .08);
      this.target(voice.harmonic.frequency, fundamental * 2.006, now, .11);
      this.target(voice.motorLevel.gain, .055 + Math.min(1, speed / 9) * (.28 + Math.max(0, load) * .13), now, .12);
      this.target(voice.harmonicLevel.gain, .012 + Math.max(0, load) * .075 + speed * .0008, now, .12);
      this.target(voice.rollingLevel.gain, Math.min(1, speed / 22) ** 1.12 * .95, now, .16);
      this.target(voice.rollingFilter.frequency, (490 + speed * 75) * doppler, now, .16);
      const bend = Math.min(1, Math.abs(pose.curvature) * 24);
      this.target(voice.flange.frequency, (690 + speed * 21 + bend * 140) * doppler, now, .18);
      this.target(voice.flangeLevel.gain, bend * Math.min(1, speed / 6) * (occupied ? .035 : .07), now, .16);
      const previous = this.history.get(train.id), joint = Math.floor(train.distance / 12);
      if (continuous && previous) {
        if (train.phase !== previous.phase) {
          if (train.phase === 'opening') {
            this.noiseHit(voice, .32, 1150, .32, 0);
            this.tone(voice, 784, .34, .10, .18); this.tone(voice, 659.25, .48, .085, .44);
          } else if (train.phase === 'closing') {
            for (let note = 0; note < 3; note++) this.tone(voice, 987.77, .12, .08, note * .28);
            this.noiseHit(voice, .38, 930, .15, .52);
          } else if (train.phase === 'running' && !occupied) {
            this.tone(voice, 220, .23, .09, 0, 'triangle'); this.tone(voice, 293.66, .34, .075, .15, 'triangle');
          }
        }
        if (speed > 1.2 && joint !== previous.joint && Math.abs(joint - previous.joint) <= 1) {
          const gain = .13 + Math.min(.16, speed * .007);
          this.noiseHit(voice, .075, 800, gain, 0);
          this.noiseHit(voice, .065, 670, gain * .66, clamp(1.7 / speed, .045, .32));
        }
      }
    }
    // Entering earshot never replays a distant bell or accumulated rail joints.
    for (const train of transit.trains) this.history.set(train.id, { phase: train.phase, joint: Math.floor(train.distance / 12) });
    this.lastTime = time; this.lastListener = { ...listener };
  }

  silence(): void {
    const now = this.context.currentTime;
    for (const voice of this.voices) {
      voice.output.gain.cancelScheduledValues(now); voice.output.gain.setValueAtTime(0, now);
    }
    this.clearTransients(); this.history.clear(); this.lastTime = undefined; this.lastListener = undefined;
  }
  private target(param: AudioParam, value: number, now: number, smoothing: number): void {
    param.cancelScheduledValues(now); param.setTargetAtTime(value, now, smoothing);
  }
  private noiseBuffer(): AudioBuffer {
    if (this.noise) return this.noise;
    const buffer = this.context.createBuffer(1, this.context.sampleRate * 3, this.context.sampleRate);
    const data = buffer.getChannelData(0); let seed = 0x5241494c, low = 0;
    for (let i = 0; i < data.length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      data[i] = seed / 0x80000000 - 1; low = low * .48 + data[i] * .52;
    }
    // Begin with the previous cycle's filter history to keep the loop seamless.
    for (let i = 0; i < data.length; i++) { low = low * .48 + data[i] * .52; data[i] = low; }
    return this.noise = buffer;
  }
  private createVoice(): RailVoice {
    const context = this.context, nodes: AudioNode[] = [], sources: AudioScheduledSourceNode[] = [];
    const keep = <T extends AudioNode>(node: T): T => { nodes.push(node); return node; };
    const output = keep(context.createGain()); output.gain.value = 0;
    const pan = keep(context.createStereoPanner()); output.connect(pan).connect(this.destination);
    const filter = keep(context.createBiquadFilter()); filter.type = 'lowpass'; filter.frequency.value = 1700; filter.Q.value = .4; filter.connect(output);
    const motor = keep(context.createOscillator()); motor.type = 'triangle'; motor.frequency.value = 34;
    const motorLevel = keep(context.createGain()); motorLevel.gain.value = 0; motor.connect(motorLevel).connect(filter);
    const harmonic = keep(context.createOscillator()); harmonic.type = 'sine'; harmonic.frequency.value = 68;
    const harmonicLevel = keep(context.createGain()); harmonicLevel.gain.value = 0; harmonic.connect(harmonicLevel).connect(filter);
    const rolling = keep(context.createBufferSource()); rolling.buffer = this.noiseBuffer(); rolling.loop = true;
    const rollingFilter = keep(context.createBiquadFilter()); rollingFilter.type = 'bandpass'; rollingFilter.Q.value = .55; rollingFilter.frequency.value = 900;
    const rollingLevel = keep(context.createGain()); rollingLevel.gain.value = 0; rolling.connect(rollingFilter).connect(rollingLevel).connect(filter);
    const flange = keep(context.createOscillator()); flange.type = 'sine'; flange.frequency.value = 800;
    const flangeLevel = keep(context.createGain()); flangeLevel.gain.value = 0; flange.connect(flangeLevel).connect(filter);
    sources.push(motor, harmonic, rolling, flange); sources.forEach(source => source.start());
    return { id: '', output, pan, filter, motor, motorLevel, harmonic, harmonicLevel, rollingFilter,
      rollingLevel, flange, flangeLevel, nodes, sources };
  }
  private addTransient(voice: RailVoice, source: AudioScheduledSourceNode, nodes: AudioNode[], start: number, duration: number): void {
    const entry = { source, nodes, voice }; this.transients.add(entry);
    source.onended = () => { this.transients.delete(entry); nodes.forEach(node => node.disconnect()); };
    source.start(start); source.stop(start + duration + .03);
  }
  private tone(voice: RailVoice, frequency: number, duration: number, amount: number, delay: number,
    type: OscillatorType = 'sine'): void {
    if (this.transients.size >= MAX_TRANSIENTS) return;
    const now = this.context.currentTime + delay, source = this.context.createOscillator(), envelope = this.context.createGain();
    source.type = type; source.frequency.setValueAtTime(frequency, now);
    envelope.gain.setValueAtTime(0, now); envelope.gain.linearRampToValueAtTime(amount, now + .018);
    envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(envelope).connect(voice.filter); this.addTransient(voice, source, [source, envelope], now, duration);
  }
  private noiseHit(voice: RailVoice, duration: number, frequency: number, amount: number, delay: number): void {
    if (this.transients.size >= MAX_TRANSIENTS) return;
    const now = this.context.currentTime + delay, source = this.context.createBufferSource(); source.buffer = this.noiseBuffer();
    const filter = this.context.createBiquadFilter(); filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = .75;
    const envelope = this.context.createGain(); envelope.gain.setValueAtTime(0, now);
    envelope.gain.linearRampToValueAtTime(amount, now + .006); envelope.gain.exponentialRampToValueAtTime(.0001, now + duration);
    source.connect(filter).connect(envelope).connect(voice.filter);
    this.addTransient(voice, source, [source, filter, envelope], now, duration);
  }
  private clearTransients(voice?: RailVoice): void {
    for (const transient of this.transients) {
      if (voice && transient.voice !== voice) continue;
      transient.source.onended = null;
      try { transient.source.stop(); } catch { /* A device reset may already have stopped this source. */ }
      transient.nodes.forEach(node => node.disconnect());
      this.transients.delete(transient);
    }
  }
  dispose(): void {
    this.silence();
    for (const voice of this.voices) {
      for (const source of voice.sources) { try { source.stop(); } catch { /* Already stopped. */ } }
      voice.nodes.forEach(node => node.disconnect());
    }
    this.voices = []; this.noise = undefined; this.transit = undefined;
  }
}
