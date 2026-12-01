import { CITY_SFX, type CitySfxId } from './city-sfx-manifest';
import { CITY_LANDMARKS, districtAt, type CityDistrictId } from './city-content';
import { CITY_BLOCKS, WORLD } from './world';
import type { Vec2, VehicleKind } from './core/types';
import type { RadioStationId } from './radio-content';

/**
 * Recorded Vesper Bay sound: district beds, landmark emitters, weather,
 * vehicle loops and foley. Every sound has a procedural fallback in
 * AudioEngine, so a missing or slow file never leaves a gap.
 */
export type CityFoley =
  | 'pager' | 'swing' | 'hit' | 'dodge' | 'alert' | 'repair' | 'door' | 'ignition'
  | 'handoff' | 'pickup' | 'first-aid' | 'reel' | 'forms' | 'radio-toggle';
export type Surface = 'asphalt' | 'concrete' | 'metal' | 'gravel';
export interface TrafficSample extends Vec2 { id: string; speed: number }
export interface CityAudioFrame {
  listener: Vec2; inVehicle: boolean; vehicleKind?: VehicleKind; vehicleHealth: number;
  speed: number; throttle: number; handbrake: boolean;
  rain: number; wind: number; wet: number;
  pursuit: 'clear' | 'alert' | 'pursuit' | 'searching' | 'cooldown';
  patrol?: Vec2; traffic: readonly TrafficSample[];
  station?: RadioStationId; radioOn: boolean; speaking: boolean;
}

const FOLEY: Record<CityFoley, { id: CitySfxId; level: number }> = {
  pager: { id: 'fdbk-pager', level: .42 },
  swing: { id: 'foot-swing', level: .42 },
  hit: { id: 'foot-contact', level: .55 },
  dodge: { id: 'foot-cloth', level: .36 },
  alert: { id: 'foot-guard-alert', level: .55 },
  repair: { id: 'fdbk-repair', level: .55 },
  door: { id: 'car-door', level: .5 },
  ignition: { id: 'car-ignition', level: .42 },
  handoff: { id: 'fdbk-handoff', level: .55 },
  pickup: { id: 'fdbk-pickup', level: .5 },
  'first-aid': { id: 'fdbk-first-aid', level: .55 },
  reel: { id: 'loc-radio-reel', level: .6 },
  forms: { id: 'loc-title-forms', level: .6 },
  'radio-toggle': { id: 'radio-toggle', level: .4 },
};
const BEDS: Record<CityDistrictId, { id: CitySfxId; level: number }> = {
  breakwater: { id: 'amb-breakwater', level: .5 },
  'low-ward': { id: 'amb-low-ward', level: .48 },
  switchyard: { id: 'amb-switchyard', level: .5 },
  'municipal-core': { id: 'amb-municipal', level: .46 },
  'crown-hill': { id: 'amb-crown-hill', level: .34 },
  blackglass: { id: 'amb-blackglass', level: .48 },
};
/** Short foley and vehicle loops load with the first gesture, so a rare cue
 * never plays its stand-in first. Beds, emitters and weather stream in by need. */
const CORE: readonly CitySfxId[] = [...new Set<CitySfxId>([
  ...Object.values(FOLEY).map(entry => entry.id),
  'car-engine-petrol', 'car-engine-diesel', 'car-wet-roll', 'car-wet-skid', 'car-impact-light', 'car-impact-heavy',
  'car-patrol-siren', 'car-traffic-pass', 'car-horn', 'car-tire-grate', 'car-wiper-pass',
  'foot-wet-asphalt', 'foot-concrete', 'foot-metal', 'foot-gravel',
])];

interface Emitter {
  id: CitySfxId; at: Vec2; reach: number; level: number;
  gap?: readonly [number, number]; when?: 'rain' | 'wind';
}
const site = (id: string, toward = .4, offset: Vec2 = { x: 0, z: 0 }): Vec2 => {
  const landmark = CITY_LANDMARKS.find(item => item.id === id)!;
  const { position: p, block: b } = landmark;
  return { x: p.x + (b.x - p.x) * toward + offset.x, z: p.z + (b.z - p.z) * toward + offset.z };
};
/** Each landmark speaks from the street-facing side of its building. */
export const CITY_EMITTERS: readonly Emitter[] = [
  { id: 'loc-ferry-horn', at: site('ferry-terminal', 0, { x: 0, z: 42 }), reach: 480, level: .62, gap: [45, 90] },
  { id: 'loc-shipyard-chain', at: site('ship-repair'), reach: 42, level: .5, gap: [14, 30] },
  { id: 'loc-mercer-dishes', at: site('mercer-diner', .3), reach: 16, level: .42, gap: [9, 20] },
  { id: 'wx-awning-drip', at: site('rook-venn', .3), reach: 13, level: .38, when: 'rain' },
  { id: 'loc-market-tarp', at: site('canal-market', .3), reach: 30, level: .5, when: 'rain' },
  { id: 'loc-sutter-ball', at: site('sutter-court', .5), reach: 32, level: .46, gap: [16, 38] },
  { id: 'loc-memorial-runoff', at: site('long-night-memorial', .25), reach: 15, level: .38 },
  { id: 'loc-garage-tools', at: site('union-garage', .35), reach: 26, level: .5, gap: [8, 18] },
  { id: 'loc-freight-pallet', at: site('freight-exchange', .35), reach: 30, level: .5, gap: [11, 24] },
  { id: 'loc-scrapworks-settle', at: site('scrapworks', .4), reach: 36, level: .5, gap: [13, 28] },
  { id: 'loc-archive-vent', at: site('dispatch-archive', .45), reach: 22, level: .42 },
  { id: 'loc-bus-brakes', at: site('civic-hall', -.35), reach: 70, level: .44, gap: [24, 52] },
  { id: 'loc-garden-fountain', at: site('highwater-gardens', .3), reach: 30, level: .5 },
  { id: 'loc-terrace-leaves', at: site('highwater-gardens', .6), reach: 40, level: .42, gap: [15, 32], when: 'wind' },
  { id: 'loc-terrace-leaves', at: site('crown-headquarters', -.2), reach: 36, level: .38, gap: [18, 36], when: 'wind' },
  { id: 'loc-palace-neon', at: site('blackglass-palace', .3), reach: 20, level: .34 },
  { id: 'loc-blue-hour-pinball', at: site('blue-hour-arcade', .3), reach: 15, level: .36, gap: [6, 15] },
  { id: 'loc-lantern-griddle', at: site('lantern-court', .25), reach: 18, level: .45 },
];

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Number.isFinite(n) ? n : a));
const falloff = (distance: number, reach: number) => clamp(1 - distance / reach, 0, 1) ** 2;
const panFor = (at: Vec2, listener: Vec2) => clamp((at.x - listener.x) / 30, -.85, .85);
const HALF_ROAD = WORLD.roads.width / 2;
const near = (p: Vec2, at: Vec2, radius: number) => (p.x - at.x) ** 2 + (p.z - at.z) ** 2 < radius * radius;
const METAL = [site('ship-repair', .2), site('scrapworks', .2)];
const GRAVEL = [site('highwater-gardens', .3)];

/** Recorded footsteps follow the real map: roadway, kerb and plaza, two
 * metal yards and the Highwater garden paths. */
export function surfaceAt(p: Vec2): Surface {
  if (METAL.some(at => near(p, at, 24))) return 'metal';
  if (GRAVEL.some(at => near(p, at, 28))) return 'gravel';
  const road = WORLD.roads.vertical.some(x => Math.abs(p.x - x) <= HALF_ROAD) || WORLD.roads.horizontal.some(z => Math.abs(p.z - z) <= HALF_ROAD);
  return road ? 'asphalt' : 'concrete';
}
/** Junction drains are drawn at the same offset at every intersection. */
export const DRAIN_GRATES: readonly Vec2[] = WORLD.roads.vertical.flatMap(x => WORLD.roads.horizontal.map(z => ({ x: x + 4.8, z: z + 4.5 })));
/** Disused Switchyard rails cross the large service courts. */
export const RAIL_LINES = CITY_BLOCKS
  .filter(block => block.districtId === 'switchyard' && block.width > 50 && block.depth > 50)
  .map(block => ({ z: block.z + 23.8, minX: block.x - 27, maxX: block.x + 27 }));

interface LoopVoice { gain: GainNode; pan?: StereoPannerNode; source?: AudioBufferSourceNode; idle: number; id?: CitySfxId }

export class CitySoundBank {
  private readonly base = (import.meta.env?.BASE_URL ?? './') + 'audio/sfx/';
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loading = new Set<string>();
  private readonly failed = new Set<string>();
  private readonly loops = new Map<string, LoopVoice>();
  private readonly shots = new Set<AudioBufferSourceNode>();
  private readonly lastVariant = new Map<CitySfxId, number>();
  private readonly nextEmit = new Map<number, number>();
  private readonly passed = new Map<string, number>();
  private readonly loads = new AbortController();
  private readonly exterior: GainNode;
  private readonly exteriorFilter: BiquadFilterNode;
  private readonly nodes: AudioNode[] = [];
  private bed?: CityDistrictId;
  private bedCandidate?: CityDistrictId;
  private bedCandidateTime = 0;
  private handbrake = false;
  private nextWiper = 0;
  private nextGust = 0;
  private nextEmitterShot = 0;
  private nextTrafficPass = 0;
  private nextHorn = 0;
  private lastGrate = '';
  private lastPosition?: Vec2;
  private frame?: CityAudioFrame;
  private seed = 0x2f6e2b1;
  private disposed = false;

  constructor(private context: AudioContext, private buses: { ambience: AudioNode; vehicle: AudioNode; effects: AudioNode }) {
    this.exteriorFilter = this.keep(context.createBiquadFilter());
    this.exteriorFilter.type = 'lowpass';
    this.exteriorFilter.frequency.value = 18000;
    this.exterior = this.keep(context.createGain());
    this.exterior.connect(this.exteriorFilter);
    this.exteriorFilter.connect(buses.ambience);
  }

  /** True once at least one take of this sound is decoded. */
  ready(id: CitySfxId): boolean {
    return CITY_SFX[id].files.some(file => this.buffers.has(file));
  }

  preload(): Promise<void> {
    return Promise.all(CORE.map(id => this.want(id))).then(() => undefined);
  }

  /** Recorded foley for gameplay feedback. Returns false to keep the synth fallback. */
  play(cue: CityFoley, delay = 0): boolean {
    const entry = FOLEY[cue];
    if (!this.want(entry.id)) return false;
    const rate = cue === 'door' || cue === 'ignition' ? 1 : .97 + this.random() * .06;
    return this.shot(entry.id, this.buses.effects, entry.level, { rate, delay });
  }

  footstep(at: Vec2, gait: 'sneak' | 'walk' | 'sprint'): boolean {
    const surface = surfaceAt(at);
    const id: CitySfxId = surface === 'asphalt' ? 'foot-wet-asphalt' : surface === 'concrete' ? 'foot-concrete' : surface === 'metal' ? 'foot-metal' : 'foot-gravel';
    if (!this.want(id)) return false;
    const level = gait === 'sneak' ? .1 : gait === 'sprint' ? .3 : .21;
    const played = this.shot(id, this.buses.effects, level, { rate: .95 + this.random() * .1 });
    if (played && gait === 'sneak' && this.random() < .22) this.shot('foot-cloth', this.buses.effects, .12, { rate: 1.05, delay: .08 });
    return played;
  }

  /** Light and heavy body hits follow the simulation's collision impulse. */
  collision(impulse: number, at: Vec2): boolean {
    const heavy = impulse >= 12;
    const id: CitySfxId = heavy ? 'car-impact-heavy' : 'car-impact-light';
    if (!this.want(id)) return false;
    const level = heavy ? clamp(.55 + (impulse - 12) * .02, .55, .85) : clamp(.32 + impulse * .025, .35, .6);
    this.shot(id, this.buses.effects, level, { rate: .96 + this.random() * .08 });
    const now = this.context.currentTime, frame = this.frame;
    if (frame && now >= this.nextHorn && this.random() < .45) {
      const witness = frame.traffic.find(car => near(car, at, 14));
      if (witness && this.want('car-horn')) {
        this.nextHorn = now + 12;
        this.shot('car-horn', this.exterior, .42 * falloff(Math.hypot(witness.x - frame.listener.x, witness.z - frame.listener.z), 60), { pan: panFor(witness, frame.listener), delay: .35 + this.random() * .3 });
      }
    }
    return true;
  }

  update(frame: CityAudioFrame, dt: number): void {
    if (this.disposed) return;
    this.frame = frame;
    const now = this.context.currentTime, p = frame.listener;
    const inside = frame.inVehicle;
    this.target(this.exteriorFilter.frequency, inside ? 1300 : 18000, .18);
    this.target(this.exterior.gain, (inside ? .6 : 1) * (frame.speaking ? .55 : 1), .2);

    this.updateBed(p, dt);
    this.updateEmitters(frame, now);

    const rain = clamp(frame.rain, 0, 1), wind = clamp(frame.wind, 0, 1);
    this.loop('street-rain', 'wx-street-rain', this.exterior, rain > .04 ? rain * .62 : 0);
    this.loop('windshield-rain', 'wx-windshield-rain', this.buses.vehicle, inside && rain > .04 ? rain * .5 : 0);
    if (inside && rain > .2 && now >= this.nextWiper && this.want('car-wiper-pass')) {
      this.shot('car-wiper-pass', this.buses.vehicle, .16 + rain * .1);
      this.nextWiper = now + 2.7 - rain * 1.2;
    }
    if (districtAt(p.x, p.z)?.id === 'breakwater' && wind > .35 && now >= this.nextGust) {
      if (this.nextGust && this.want('wx-dock-gust')) this.shot('wx-dock-gust', this.exterior, .22 + wind * .2, { pan: (this.random() - .5) * 1.2 });
      this.nextGust = now + 40 + this.random() * 40;
    }

    // Vehicle layers sit on the vehicle bus, which AudioEngine mutes on foot.
    const speed = clamp(Math.abs(frame.speed), 0, 90), throttle = clamp(Math.abs(frame.throttle), 0, 1);
    const engine: CitySfxId = frame.vehicleKind === 'van' ? 'car-engine-diesel' : 'car-engine-petrol';
    const other: CitySfxId = engine === 'car-engine-diesel' ? 'car-engine-petrol' : 'car-engine-diesel';
    const rate = clamp(.72 + speed / 48 + throttle * .16, .7, 2);
    this.loop('engine:' + engine, engine, this.buses.vehicle, inside ? .3 + throttle * .3 + speed * .003 : 0, rate);
    this.loop('engine:' + other, other, this.buses.vehicle, 0);
    this.loop('wet-roll', 'car-wet-roll', this.buses.vehicle, inside ? (Math.min(speed, 30) / 30) ** 1.2 * (.3 + .55 * clamp(frame.wet, 0, 1)) : 0, .85 + Math.min(speed, 60) / 110);
    this.loop('rattle', 'car-damage-rattle', this.buses.vehicle, inside && frame.vehicleHealth < 65 && speed > 2.5 ? (65 - frame.vehicleHealth) / 65 * Math.min(speed / 18, 1) * .45 : 0);
    this.loop('am-hiss', 'radio-am-hiss', this.buses.vehicle, inside && frame.radioOn && frame.station === 'wvb-civic' ? .09 : 0);
    const skidding = inside && frame.handbrake && speed > 11;
    if (skidding && !this.handbrake && this.want('car-wet-skid')) this.shot('car-wet-skid', this.buses.vehicle, clamp(.3 + speed / 70, .3, .65));
    this.handbrake = skidding;
    if (inside && speed > 4) this.crossings(p);
    this.lastPosition = inside ? { x: p.x, z: p.z } : undefined;

    // The nearest active patrol carries the recorded siren.
    const chase = frame.pursuit === 'pursuit' ? .62 : frame.pursuit === 'alert' ? .46 : frame.pursuit === 'searching' ? .14 : 0;
    const patrol = frame.patrol;
    const sirenLevel = patrol ? chase * (.35 + .65 * falloff(Math.hypot(patrol.x - p.x, patrol.z - p.z), 170)) : 0;
    this.loop('siren', 'car-patrol-siren', this.exterior, sirenLevel * (frame.speaking ? .65 : 1), 1, patrol ? panFor(patrol, p) : 0);

    if (now >= this.nextTrafficPass) {
      for (const car of frame.traffic) {
        if (car.speed < 5 || !near(car, p, 10) || (this.passed.get(car.id) ?? -99) > now - 7) continue;
        if (!this.want('car-traffic-pass')) break;
        this.passed.set(car.id, now);
        this.nextTrafficPass = now + .9;
        this.shot('car-traffic-pass', this.exterior, clamp(.22 + car.speed / 60, .22, .5) * falloff(Math.hypot(car.x - p.x, car.z - p.z), 16), { pan: panFor(car, p), rate: .92 + Math.min(car.speed, 30) / 150 });
        break;
      }
      if (this.passed.size > 64) for (const [id, at] of this.passed) if (at < now - 30) this.passed.delete(id);
    }
  }

  silence(): void {
    for (const source of this.shots) {
      try { source.stop(); } catch { /* Already stopped. */ }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loads.abort();
    this.silence();
    for (const voice of this.loops.values()) this.release(voice);
    for (const node of this.nodes) node.disconnect();
    this.loops.clear();
    this.buffers.clear();
  }

  private updateBed(p: Vec2, dt: number): void {
    const here = districtAt(p.x, p.z)?.id;
    if (here && here !== this.bed) {
      // A short dwell keeps an intersection from flipping beds every frame.
      if (here !== this.bedCandidate) { this.bedCandidate = here; this.bedCandidateTime = 0; }
      this.bedCandidateTime += dt;
      if (!this.bed || this.bedCandidateTime > .8) this.bed = here;
    } else this.bedCandidate = undefined;
    const memorial = this.bed === 'low-ward' ? .6 + .4 * clamp(Math.hypot(p.x + 200, p.z + 255) / 45, 0, 1) : 1;
    for (const [district, bed] of Object.entries(BEDS) as [CityDistrictId, { id: CitySfxId; level: number }][]) {
      this.loop('bed:' + district, bed.id, this.exterior, district === this.bed ? bed.level * memorial : 0, 1, 0, .55);
    }
  }

  private updateEmitters(frame: CityAudioFrame, now: number): void {
    const p = frame.listener;
    let best: { index: number; emitter: Emitter; level: number } | undefined;
    CITY_EMITTERS.forEach((emitter, index) => {
      const distance = Math.hypot(emitter.at.x - p.x, emitter.at.z - p.z);
      const weather = emitter.when === 'rain' ? clamp(frame.rain * 1.4, 0, 1) : emitter.when === 'wind' ? clamp(frame.wind * 1.3, 0, 1) : 1;
      const level = emitter.level * falloff(distance, emitter.reach) * weather;
      if (!emitter.gap) {
        this.loop('emitter:' + index, emitter.id, this.exterior, level, 1, panFor(emitter.at, p));
        return;
      }
      const due = this.nextEmit.get(index);
      if (level <= .004) { if (due !== undefined && due < now + 2) this.nextEmit.set(index, now + 2 + this.random() * 4); return; }
      if (due === undefined) { this.nextEmit.set(index, now + 1.5 + this.random() * 4); return; }
      if (now >= due && (!best || level > best.level)) best = { index, emitter, level };
    });
    // The most audible due source wins, then the corner rests for a moment.
    if (best && now >= this.nextEmitterShot && this.want(best.emitter.id)) {
      const [min, max] = best.emitter.gap!;
      this.shot(best.emitter.id, this.exterior, best.level, { pan: panFor(best.emitter.at, p), rate: .97 + this.random() * .06 });
      this.nextEmit.set(best.index, now + min + this.random() * (max - min));
      this.nextEmitterShot = now + 2.5;
    }
  }

  private crossings(p: Vec2): void {
    let hit = '';
    for (const grate of DRAIN_GRATES) if (near(p, grate, 1.7)) { hit = `g${grate.x},${grate.z}`; break; }
    const last = this.lastPosition;
    if (!hit && last) for (const rail of RAIL_LINES) {
      if (p.x >= rail.minX && p.x <= rail.maxX && (last.z - rail.z) * (p.z - rail.z) < 0) { hit = `r${rail.z},${Math.round(p.x)}`; break; }
    }
    if (hit && hit !== this.lastGrate && this.want('car-tire-grate')) this.shot('car-tire-grate', this.buses.vehicle, .4);
    if (hit) this.lastGrate = hit;
    else if (this.lastGrate && !DRAIN_GRATES.some(g => near(p, g, 4))) this.lastGrate = '';
  }

  private want(id: CitySfxId): boolean {
    if (this.ready(id)) return true;
    if (this.disposed || typeof this.context.decodeAudioData !== 'function' || typeof fetch !== 'function') return false;
    for (const file of CITY_SFX[id].files) {
      if (this.buffers.has(file) || this.loading.has(file) || this.failed.has(file)) continue;
      this.loading.add(file);
      void fetch(this.base + file + '.ogg', { signal: this.loads.signal })
        .then(response => (response.ok ? response.arrayBuffer() : Promise.reject(new Error(response.statusText))))
        .then(data => this.context.decodeAudioData(data))
        .then(buffer => { if (!this.disposed) this.buffers.set(file, buffer); })
        // A missing or undecodable file is not requested again this session;
        // the procedural layer keeps covering it.
        .catch(() => { if (!this.loads.signal.aborted) this.failed.add(file); })
        .finally(() => this.loading.delete(file));
    }
    return false;
  }

  private pick(id: CitySfxId): AudioBuffer | undefined {
    const files = CITY_SFX[id].files.filter(file => this.buffers.has(file));
    if (!files.length) return undefined;
    const last = this.lastVariant.get(id) ?? -1;
    let index = Math.floor(this.random() * files.length);
    if (files.length > 1 && index === last) index = (index + 1) % files.length;
    this.lastVariant.set(id, index);
    return this.buffers.get(files[index]);
  }

  private shot(id: CitySfxId, destination: AudioNode, level: number, options: { pan?: number; rate?: number; delay?: number } = {}): boolean {
    if (level <= .002 || this.shots.size >= 24) return false;
    const buffer = this.pick(id);
    if (!buffer) return false;
    const context = this.context, at = context.currentTime + (options.delay ?? 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = options.rate ?? 1;
    const gain = context.createGain();
    gain.gain.value = level;
    const pan = options.pan ? context.createStereoPanner() : undefined;
    source.connect(gain);
    if (pan) { pan.pan.value = options.pan!; gain.connect(pan); pan.connect(destination); } else gain.connect(destination);
    this.shots.add(source);
    source.onended = () => {
      source.disconnect(); gain.disconnect(); pan?.disconnect();
      this.shots.delete(source);
    };
    source.start(at);
    return true;
  }

  /** Keeps a looping voice at a target level, starting it only when audible
   * and releasing the decoded bed or emitter after a long silence. */
  private loop(key: string, id: CitySfxId, destination: AudioNode, level: number, rate = 1, pan = 0, smoothing = .25): void {
    let voice = this.loops.get(key);
    const audible = level > .003;
    if (!voice) {
      if (!audible) return;
      const gain = this.keep(this.context.createGain());
      gain.gain.value = 0;
      const panner = this.keep(this.context.createStereoPanner());
      gain.connect(panner);
      panner.connect(destination);
      voice = { gain, pan: panner, idle: 0 };
      this.loops.set(key, voice);
    }
    if (audible && !voice.source && this.want(id)) {
      const buffer = this.pick(id)!;
      const source = this.context.createBufferSource();
      source.buffer = buffer;
      source.loop = true;
      source.loopStart = 0;
      source.loopEnd = Math.min(buffer.duration, CITY_SFX[id].duration);
      source.connect(voice.gain);
      source.start(0, this.random() * source.loopEnd);
      voice.source = source;
      voice.id = id;
    }
    this.target(voice.gain.gain, audible ? level : 0, smoothing);
    if (voice.source) this.target(voice.source.playbackRate, rate, .12);
    if (voice.pan) this.target(voice.pan.pan, pan, .2);
    voice.idle = audible ? 0 : voice.idle + 1;
    // About eight seconds of silence at frame rate; beds also free their buffer.
    if (voice.source && voice.idle > 480) {
      this.release(voice);
      if (key.startsWith('bed:') || key.startsWith('emitter:')) for (const file of CITY_SFX[id].files) this.buffers.delete(file);
    }
  }

  private release(voice: LoopVoice): void {
    if (!voice.source) return;
    try { voice.source.stop(); } catch { /* Already stopped. */ }
    voice.source.disconnect();
    voice.source = undefined;
  }

  private target(param: AudioParam, value: number, timeConstant: number): void {
    const now = this.context.currentTime;
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, timeConstant);
  }

  private keep<T extends AudioNode>(node: T): T {
    this.nodes.push(node);
    return node;
  }

  private random(): number {
    this.seed ^= this.seed << 13; this.seed ^= this.seed >>> 17; this.seed ^= this.seed << 5;
    return (this.seed >>> 0) / 0x100000000;
  }
}
