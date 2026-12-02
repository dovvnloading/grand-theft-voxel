import { OpeningVoicePlayer } from './opening-voice';
import { HARBOR_PHONE } from './content';
import { WeaponSoundBank } from './weapon-audio';
import { CitySoundBank, engineFor, type CityFoley, type RideBody, type TrafficSample } from './city-audio';
import type { GameEvent, Vec2, VehicleKind, WorldDefinition } from './core/types';
import type { WeaponEffect } from './core/types';
import { WEAPONS } from './weapon-catalog';

/**
 * Web Audio mixing and procedural sound for LOW WATER. Continuous voices are
 * allocated once; short musical/effect voices
 * are bounded, scheduled ahead, and released after their envelopes finish.
 */
import type { RadioStationId } from './radio-content';

export type PursuitAudioState = 'clear' | 'alert' | 'pursuit' | 'searching' | 'cooldown';
export type AudioCue = 'pager' | 'impact' | 'reward' | 'interact' | 'repair' | 'complete' | 'swing' | 'hit' | 'dodge' | 'alert'
  | 'door' | 'ignition' | 'handoff' | 'pickup' | 'first-aid' | 'reel' | 'forms' | 'radio-toggle'
  | 'gunshot' | 'automatic' | 'scattergun' | 'reload' | 'empty' | 'body-impact' | 'explosion'
  | 'precision-shot' | 'heavy-shot' | 'suppressed-shot' | 'electric' | 'flame' | 'throw' | 'heal' | 'armor' | 'spray' | 'launch'
  | 'bullet-hit' | 'bike-mount' | 'wreck' | 'draw' | 'holster' | 'ready' | 'busted' | 'down' | 'fail' | 'cash';
export type InterfaceCue = 'ui-move' | 'ui-select' | 'ui-back';
const RECORDED: Partial<Record<AudioCue, CityFoley>> = {
  pager: 'pager', swing: 'swing', hit: 'hit', dodge: 'dodge', alert: 'alert', repair: 'repair', door: 'door', ignition: 'ignition',
  handoff: 'handoff', pickup: 'pickup', 'first-aid': 'first-aid', reel: 'reel', forms: 'forms', 'radio-toggle': 'radio-toggle',
  'suppressed-shot': 'suppressed', throw: 'throw', heal: 'heal', armor: 'armor', 'bullet-hit': 'bullet-body',
  'bike-mount': 'bike-mount', wreck: 'wreck', draw: 'draw', holster: 'holster', ready: 'ready',
  busted: 'busted', down: 'down', fail: 'fail', cash: 'cash',
};
/** How far a positioned recording carries, in metres. */
const REACH: Partial<Record<AudioCue, number>> = { wreck: 90, 'suppressed-shot': 35, 'bullet-hit': 40 };

export interface AudioFrame {
  speed: number;
  throttle: number;
  handbrake: boolean;
  inVehicle: boolean;
  pursuit: PursuitAudioState;
  paused: boolean;
  walking?: boolean;
  sprinting?: boolean;
  sneaking?: boolean;
  rain?: number;
  wind?: number;
  wet?: number;
  thunder?: number;
  /** Listener and city context for the recorded street layers. */
  x?: number;
  z?: number;
  vehicleKind?: VehicleKind;
  vehicleBody?: RideBody;
  vehicleHealth?: number;
  horn?: boolean;
  /** Panicking pedestrians near the listener. */
  panic?: Vec2 & { count: number };
  patrol?: Vec2;
  traffic?: readonly TrafficSample[];
  station?: RadioStationId;
  radioOn?: boolean;
}

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Number.isFinite(n) ? n : a));
const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);
const scores = {
  'saint-fm': { bpm: 124, roots: [36, 44, 41, 46], chord: [0, 3, 7, 10], kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 3, 6, 8, 11, 14], keys: [2, 7, 10, 14], drum: 1850, bassWave: 'triangle' },
  'iron-radio': { bpm: 108, roots: [33, 33, 36, 31], chord: [0, 7, 12], kick: [0, 3, 8, 11, 14], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], bass: [0, 2, 3, 6, 8, 11, 14], keys: [0, 3, 8, 14], drum: 1090, bassWave: 'sawtooth' },
  'wvb-civic': { bpm: 106, roots: [48, 45, 50, 43], chord: [0, 4, 7, 11, 14], kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 4, 8, 12], keys: [0, 6, 10, 13], drum: 1260, bassWave: 'sine' },
  'dead-air': { bpm: 93, roots: [35, 35, 38, 33], chord: [0, 3, 7, 10], kick: [0, 3, 7, 10], snare: [4, 12, 15], hat: [1, 3, 6, 9, 12, 14], bass: [0, 5, 8, 13], keys: [3, 11], drum: 1520, bassWave: 'triangle' },
} satisfies Record<Exclude<RadioStationId, 'blue-hour'>, {
  bpm: number; roots: number[]; chord: number[]; kick: number[]; snare: number[]; hat: number[];
  bass: number[]; keys: number[]; drum: number; bassWave: OscillatorType;
}>;

export class AudioEngine {
  opening?: OpeningVoicePlayer;
  private arsenal?: WeaponSoundBank;
  private city?: CitySoundBank;
  private lastUpdate = 0;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;
  private ambience: GainNode | null = null;
  private effects: GainNode | null = null;
  private vehicle: GainNode | null = null;
  /** Menu clicks bypass the pause mute, so they are heard on the menus themselves. */
  private interface: GainNode | null = null;
  private engineBody: OscillatorNode | null = null;
  private engineHarmonic: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private roadGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private tireGain: GainNode | null = null;
  private siren: OscillatorNode | null = null;
  private sirenHarmony: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPan: StereoPannerNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly continuous = new Set<AudioScheduledSourceNode>();
  private readonly voices = new Set<AudioScheduledSourceNode>();
  private readonly nodes = new Set<AudioNode>();
  private enabled = true;
  private volume = 0.6;
  private musicVolume = 0;
  private radioStation: RadioStationId = 'blue-hour';
  private paused = false;
  private disposed = false;
  private nextStep = 0;
  private step = 0;
  private nextHorn = 0;
  private lastCue = new Map<AudioCue, number>();
  private pursuit: PursuitAudioState = 'clear';
  private nextFootstep = 0;
  private thunderActive = false;
  private lastCombatEventId = -1;
  private flame?: Vec2 & { until: number };
  private spray?: Vec2 & { until: number };

  /** Call from a click, keyboard press, or gamepad start gesture. */
  async start(): Promise<void> {
    if (this.disposed) return;
    if (!this.context) {
      const Constructor = globalThis.AudioContext;
      if (!Constructor) return;
      try {
        this.context = new Constructor({ latencyHint: 'interactive' });
        this.buildGraph(this.context);
        this.arsenal = new WeaponSoundBank(this.context, this.effects!);
        void this.arsenal.preload();
        this.city = new CitySoundBank(this.context, { ambience: this.ambience!, vehicle: this.vehicle!, effects: this.effects!, interface: this.interface! });
        void this.city.preload();
      } catch {
        // Audio is an enhancement: unavailable devices must not block play.
        this.dispose();
        return;
      }
    }
    if (this.context.state === 'suspended') {
      await this.context.resume().catch(() => undefined);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) { this.arsenal?.silence(); this.city?.silence(); }
    this.refreshMaster();
    if (enabled && this.context?.state === 'suspended') {
      void this.context.resume().catch(() => undefined);
    }
  }

  setVolume(volume: number): void {
    this.volume = clamp(volume, 0, 1);
    this.refreshMaster();
  }

  setMusicVolume(volume: number): void {
    const next = clamp(volume, 0, 1);
    if (this.musicVolume === next) return;
    this.musicVolume = next;
    if (this.music && this.context) this.target(this.music.gain, this.musicVolume, 0.18);
  }

  setRadioBed(station: RadioStationId, fallbackVolume: number): void {
    if (station !== this.radioStation) {
      this.radioStation = station;
      this.step = 0;
      if (this.context && this.radioFilter) {
        this.nextStep = this.context.currentTime + .06;
        this.target(this.radioFilter.frequency, station === 'wvb-civic' ? 5100 : 11500, .1);
      }
    }
    this.setMusicVolume(fallbackVolume);
  }

  connectRadio(element: HTMLAudioElement): ((volume: number) => void) | undefined {
    const context = this.context;
    if (this.disposed || !context || !this.radioFilter || !context.createMediaElementSource) return;
    const source = this.keep(context.createMediaElementSource(element));
    const trim = this.keep(context.createGain());
    trim.gain.value = 0;
    source.connect(trim);
    trim.connect(this.radioFilter);
    let last = 0;
    return volume => {
      if (this.context !== context || volume === last) return;
      last = volume;
      this.target(trim.gain, volume, .075);
    };
  }

  /** Silence immediately when a tab loses focus, even if its render loop stops. */
  setPaused(paused: boolean): void {
    if (this.paused === paused) return;
    this.paused = paused;
    this.opening?.setPaused(paused);
    if (paused) { this.arsenal?.silence(); this.city?.silence(); }
    this.refreshMaster();
    if (this.context) this.nextStep = this.context.currentTime + 0.07;
  }

  update(frame: AudioFrame): void {
    const context = this.context;
    if (!context || context.state !== 'running' || this.disposed) return;
    const now = context.currentTime;
    const speed = clamp(Math.abs(frame.speed), 0, 90);
    const throttle = clamp(Math.abs(frame.throttle), 0, 1);
    this.setPaused(frame.paused);
    this.pursuit = frame.pursuit;
    const listener = frame.x !== undefined && frame.z !== undefined ? { x: frame.x, z: frame.z } : undefined;
    const dt = clamp(now - (this.lastUpdate || now), 0, .1);
    this.lastUpdate = now;
    const city = listener && this.enabled && !frame.paused ? this.city : undefined;
    const thunder = (frame.thunder ?? 0) > .12;
    if (thunder && !this.thunderActive && this.enabled && !frame.paused && this.ambience && !city?.thunder(.6 + (frame.rain ?? .6) * .4)) {
      this.noiseHit(now, 1.9, .25, 150, 'lowpass', this.ambience);
      this.noiseHit(now + .46, 2.3, .16, 88, 'lowpass', this.ambience);
    }
    this.thunderActive = thunder;
    if (this.flame && now > this.flame.until) this.flame = undefined;
    if (this.spray && now > this.spray.until) this.spray = undefined;
    if (!frame.paused && !frame.inVehicle && frame.walking && this.effects && now >= this.nextFootstep) {
      const gait = frame.sneaking ? 'sneak' : frame.sprinting ? 'sprint' : 'walk';
      if (!city?.footstep(listener!, gait)) this.noiseHit(now, .065, frame.sneaking ? .018 : frame.sprinting ? .07 : .045, 650, 'lowpass', this.effects);
      this.nextFootstep = now + (frame.sneaking ? .53 : frame.sprinting ? .24 : .36);
    }

    const speaking = !!this.opening?.scene;
    city?.update({
      listener: listener!, inVehicle: frame.inVehicle, vehicleKind: frame.vehicleKind, vehicleBody: frame.vehicleBody, vehicleHealth: frame.vehicleHealth ?? 100,
      speed, throttle, handbrake: frame.handbrake, horn: frame.horn, rain: frame.rain ?? .62, wind: frame.wind ?? .46, wet: frame.wet ?? .9,
      pursuit: frame.pursuit, patrol: frame.patrol, traffic: frame.traffic ?? [], station: frame.station, radioOn: !!frame.radioOn, speaking,
      flame: this.flame, spray: this.spray, panic: frame.panic,
    }, dt);
    // A decoded recording replaces its procedural stand-in; the stand-in stays if a file never arrives.
    const recordedEngine = !!city?.ready(engineFor(frame.vehicleKind, frame.vehicleBody));
    const recordedRoad = !!city?.ready('car-wet-roll');
    const recordedRain = !!city?.ready('wx-street-rain');
    const recordedSiren = !!city?.ready('car-patrol-siren') && !!frame.patrol;
    if (this.ambience) this.target(this.ambience.gain, speaking ? .40 : .70, .18);
    if (this.vehicle) this.target(this.vehicle.gain, frame.inVehicle ? (speaking ? .50 : 1) : 0, .16);
    if (this.engineBody) this.target(this.engineBody.frequency, 39 + speed * 1.65 + throttle * 19, 0.1);
    if (this.engineHarmonic) this.target(this.engineHarmonic.frequency, 78 + speed * 3.3 + throttle * 38, 0.09);
    if (this.engineFilter) this.target(this.engineFilter.frequency, 260 + speed * 15 + throttle * 320, 0.15);
    if (this.engineGain) this.target(this.engineGain.gain, recordedEngine ? 0 : 0.08 + throttle * 0.046 + speed * 0.0007, 0.08);
    if (this.roadGain) this.target(this.roadGain.gain, recordedRoad ? 0 : .002 + Math.min(speed, 45) * (.00043 + .00042 * (frame.wet ?? .9)), .15);
    if (this.rainGain) this.target(this.rainGain.gain, recordedRain ? 0 : (frame.rain ?? .62) * .088, .65);
    if (this.windGain) this.target(this.windGain.gain, .010 + (frame.wind ?? .46) * .053, .9);
    if (this.tireGain) this.target(this.tireGain.gain, frame.handbrake && speed > 5 ? Math.min(speed / 35, 1) * 0.075 : 0, 0.055);

    // A restrained, breathing alert layer. Search is audibly quieter than chase.
    const chaseLevel = frame.pursuit === 'pursuit' ? 0.019 : frame.pursuit === 'alert' ? 0.014 : frame.pursuit === 'searching' ? 0.0035 : 0;
    const breathing = 0.65 + Math.sin(now * 0.7) * 0.35;
    if (this.sirenGain) this.target(this.sirenGain.gain, recordedSiren ? 0 : chaseLevel * breathing * (speaking ? .65 : 1), 0.32);
    if (this.siren) this.target(this.siren.frequency, 650 + Math.sin(now * 3.7) * 190, 0.025);
    if (this.sirenHarmony) this.target(this.sirenHarmony.frequency, 845 + Math.sin(now * 3.7 + 0.32) * 150, 0.025);
    if (this.sirenPan) this.target(this.sirenPan.pan, Math.sin(now * 0.31) * 0.35, 0.2);

    if (!this.enabled || this.paused) {
      this.nextStep = now + 0.07;
      return;
    }
    if (this.nextStep < now - 0.2) this.nextStep = now + 0.04;
    // At most two lookahead steps in an ordinary frame; never catch up a backlog.
    let scheduled = 0;
    while (this.nextStep < now + 0.11 && scheduled < 2) {
      const score = this.radioStation === 'blue-hour' ? undefined : scores[this.radioStation];
      if (this.musicVolume > 0) {
        if (score) this.scheduleStationStep(this.nextStep, this.step, score);
        else this.scheduleMusicStep(this.nextStep, this.step);
      }
      this.step++;
      const swing = this.radioStation === 'blue-hour' || this.radioStation === 'dead-air' ? (this.step % 2 ? .014 : -.014) : 0;
      this.nextStep += (score ? 60 / score.bpm / 4 : 60 / 82 / 2) + swing;
      scheduled++;
    }
    // The recorded ferry horn is a positioned emitter at South Ferry Terminal.
    const ferryFar = listener ? Math.hypot(listener.x + 360, listener.z - 107) > 480 : false;
    if (now >= this.nextHorn && frame.pursuit === 'clear') {
      if (!city?.ready('loc-ferry-horn') && !ferryFar) this.harborHorn(now);
      this.nextHorn = now + 48;
    }
  }

  playPhoneRing(listener: Vec2): void {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || !this.enabled || this.paused || !this.effects) return;
    if (this.city?.play('payphone', 0, HARBOR_PHONE, 32)) return;
    const level = .055 * Math.max(0, 1 - Math.hypot(listener.x - HARBOR_PHONE.x, listener.z - HARBOR_PHONE.z) / 32);
    for (const offset of [0, .31]) {
      for (const frequency of [440, 480]) this.tone(frequency, ctx.currentTime + offset, .22, level, 'triangle', this.effects);
    }
  }

  /** One report per authoritative attack; scatter pellets never multiply the audio. */
  combatEvent(event: GameEvent, listener?: Vec2): void {
    if (event.id === this.lastCombatEventId) return;
    this.lastCombatEventId = event.id;
    // Recorded takes lead when decoded; a damage thump below still layers on body hits.
    const recorded = !!listener && this.enabled && !this.paused && !!this.arsenal?.playCatalog(event, listener);
    if (recorded && (event.key === 'weapon_fired' || event.key === 'weapon_reload')) return;
    const at = event.x !== undefined && event.z !== undefined ? { x: event.x, z: event.z } : undefined;
    const now = this.context?.currentTime ?? 0;
    if (event.key === 'weapon_fired' && event.shot) {
      const weapon = WEAPONS[event.shot.weapon], muzzle = { x: event.shot.fromX, z: event.shot.fromZ };
      // The flame stream is one held loop, refreshed by each tick of fire.
      if (weapon.mode === 'beam') this.flame = { ...muzzle, until: now + .3 };
      if (weapon.mode === 'beam' && this.city?.ready('wpn-flame')) return;
      this.play(weapon.effect === 'stun' ? 'electric' : weapon.mode === 'beam' ? 'flame'
        : weapon.noiseRadius < 40 ? 'suppressed-shot' : weapon.category === 'shotgun' ? 'scattergun'
        : weapon.category === 'precision' ? 'precision-shot' : weapon.category === 'heavy' ? 'heavy-shot'
        : weapon.automatic || weapon.burstCount ? 'automatic' : weapon.damage >= 50 ? 'heavy-shot' : 'gunshot', 0, muzzle);
    } else if (event.key === 'weapon_reload') this.play('reload');
    else if (event.key === 'weapon_reloaded') this.play('ready');
    else if (event.key === 'weapon_empty') this.play('empty');
    else if (event.key === 'damage_impact' && event.impact && ['civilian', 'npc', 'player'].includes(event.impact.targetKind)) {
      const source = event.impact.source;
      if (source !== 'fire' && source !== 'electric') this.play(source === 'melee' ? 'hit' : source === 'firearm' ? 'bullet-hit' : 'body-impact', 0, at);
    }
    if (event.effect && (event.effect.kind === 'extinguish' || event.effect.kind === 'smoke') && at) {
      // A smoke canister hisses for a moment; the extinguisher holds while the trigger does.
      this.spray = { ...at, until: now + (event.effect.kind === 'smoke' ? 1.6 : .3) };
      if (this.city?.ready('wpn-spray')) return;
    }
    if (event.effect?.kind === 'fire' && at) this.flame = { ...at, until: now + .9 };
    if (event.effect && !(recorded && (event.effect.kind === 'explosion' || event.effect.kind === 'stun'))) {
      const kind = event.effect.kind;
      this.play(kind === 'explosion' ? 'explosion' : kind === 'stun' ? 'electric' : kind === 'melee' ? 'swing'
        : kind === 'heal' ? 'heal' : kind === 'armor' ? 'armor' : kind === 'repair' ? 'repair'
        : kind === 'extinguish' || kind === 'smoke' ? 'spray' : kind === 'fire' ? 'flame'
        : WEAPONS[event.effect.weapon].mode === 'throwable' ? 'throw' : 'launch');
    }
  }

  /** A gameplay cue. A position makes a recorded take pan and fade from the listener. */
  play(cue: AudioCue, delay = 0, at?: Vec2): void {
    const context = this.context;
    if (!context || context.state !== 'running' || !this.enabled || this.paused || !this.effects || this.disposed) return;
    const now = context.currentTime + delay;
    const gap = cue === 'impact' || cue === 'body-impact' || cue === 'bullet-hit' ? .16 : cue === 'pager' ? .6 : cue === 'empty' ? .22 : cue === 'explosion' ? .3
      : cue === 'flame' || cue === 'spray' ? .2 : cue === 'electric' ? .14 : cue === 'busted' || cue === 'down' || cue === 'fail' ? 1.5 : .05;
    if (now - (this.lastCue.get(cue) ?? -10) < gap) return;
    this.lastCue.set(cue, now);
    const recorded = RECORDED[cue];
    if (recorded && this.city?.play(recorded, delay, at, REACH[cue])) return;
    switch (cue) {
      case 'pager':
        for (let i = 0; i < 3; i++) this.tone(1244, now + i * 0.13, 0.075, 0.034, 'square', this.effects);
        break;
      case 'impact':
        this.noiseHit(now, 0.19, 0.23, 510, 'lowpass', this.effects);
        this.tone(63, now, 0.21, 0.15, 'sine', this.effects, 28);
        break;
      case 'swing':
        this.noiseHit(now, .13, .075, 1450, 'bandpass', this.effects);
        break;
      case 'hit':
        this.noiseHit(now, .095, .13, 790, 'lowpass', this.effects);
        this.tone(102, now, .115, .09, 'sine', this.effects, 48);
        break;
      case 'gunshot':
        this.noiseHit(now, .075, .18, 2600, 'highpass', this.effects);
        this.noiseHit(now + .018, .19, .08, 950, 'lowpass', this.effects);
        this.tone(142, now, .12, .11, 'triangle', this.effects, 51);
        break;
      case 'automatic':
        this.noiseHit(now, .05, .145, 3100, 'highpass', this.effects);
        this.tone(162, now, .085, .09, 'triangle', this.effects, 65);
        this.noiseHit(now + .025, .085, .045, 680, 'lowpass', this.effects);
        break;
      case 'scattergun':
        this.noiseHit(now, .09, .23, 1900, 'highpass', this.effects);
        this.noiseHit(now + .025, .3, .14, 540, 'lowpass', this.effects);
        this.tone(95, now, .26, .16, 'sine', this.effects, 30);
        break;
      case 'precision-shot':
        this.noiseHit(now, .055, .2, 3600, 'highpass', this.effects);
        this.tone(110, now, .24, .12, 'triangle', this.effects, 38);
        this.noiseHit(now + .06, .28, .055, 720, 'lowpass', this.effects);
        break;
      case 'heavy-shot':
        this.noiseHit(now, .065, .17, 1800, 'highpass', this.effects);
        this.tone(100, now, .16, .12, 'triangle', this.effects, 34);
        break;
      case 'suppressed-shot':
        this.noiseHit(now, .035, .075, 1500, 'bandpass', this.effects);
        this.tone(240, now, .055, .045, 'triangle', this.effects, 120);
        break;
      case 'electric':
        this.tone(720, now, .11, .05, 'sawtooth', this.effects, 210);
        this.noiseHit(now, .075, .07, 2600, 'bandpass', this.effects);
        break;
      case 'flame':
        this.noiseHit(now, .23, .08, 950, 'lowpass', this.effects);
        this.tone(82, now, .18, .025, 'triangle', this.effects, 55);
        break;
      case 'throw':
        this.noiseHit(now, .13, .055, 1150, 'bandpass', this.effects);
        this.tone(410, now, .035, .025, 'triangle', this.effects, 240);
        break;
      case 'launch':
        this.noiseHit(now, .24, .14, 1250, 'bandpass', this.effects);
        this.tone(150, now, .26, .1, 'triangle', this.effects, 42);
        break;
      case 'heal':
        this.noiseHit(now, .06, .025, 2000, 'bandpass', this.effects);
        this.tone(440, now, .18, .04, 'sine', this.effects);
        this.tone(660, now + .12, .24, .035, 'sine', this.effects);
        break;
      case 'armor':
        this.noiseHit(now, .09, .065, 720, 'lowpass', this.effects);
        this.tone(330, now + .06, .17, .045, 'triangle', this.effects, 494);
        break;
      case 'spray':
        this.noiseHit(now, .28, .065, 3100, 'highpass', this.effects);
        break;
      case 'reload':
        this.noiseHit(now, .055, .06, 2100, 'bandpass', this.effects);
        this.tone(680, now + .12, .035, .035, 'triangle', this.effects, 390);
        this.noiseHit(now + .2, .065, .07, 1400, 'bandpass', this.effects);
        break;
      case 'empty':
        this.noiseHit(now, .025, .04, 2200, 'bandpass', this.effects);
        this.tone(440, now, .035, .025, 'triangle', this.effects, 240);
        break;
      case 'body-impact':
        this.noiseHit(now, .17, .15, 390, 'lowpass', this.effects);
        this.tone(78, now, .19, .12, 'sine', this.effects, 32);
        break;
      case 'explosion':
        this.noiseHit(now, .24, .22, 1500, 'lowpass', this.effects);
        this.noiseHit(now + .04, .68, .13, 280, 'lowpass', this.effects);
        this.tone(72, now, .65, .16, 'sine', this.effects, 24);
        break;
      case 'dodge':
        this.noiseHit(now, .22, .06, 1200, 'bandpass', this.effects);
        break;
      case 'alert':
        this.tone(196, now, .55, .055, 'triangle', this.effects, 146.83);
        this.tone(207.65, now + .08, .6, .03, 'sine', this.effects);
        break;
      case 'reward':
      case 'cash':
        [74, 77, 81].forEach((note, i) => this.tone(midi(note), now + i * 0.11, 0.42, 0.09, 'sine', this.effects!));
        break;
      case 'bullet-hit':
        this.noiseHit(now, .17, .15, 390, 'lowpass', this.effects);
        this.tone(78, now, .19, .12, 'sine', this.effects, 32);
        break;
      case 'bike-mount':
        this.noiseHit(now, .09, .09, 900, 'bandpass', this.effects);
        break;
      case 'wreck':
        this.noiseHit(now, .5, .26, 700, 'lowpass', this.effects);
        this.tone(55, now, .6, .16, 'sine', this.effects, 30);
        break;
      case 'draw':
      case 'holster':
      case 'ready':
        this.noiseHit(now, .05, .05, cue === 'holster' ? 1300 : 2100, 'bandpass', this.effects);
        this.tone(cue === 'ready' ? 720 : 520, now + .04, .03, .03, 'triangle', this.effects, 380);
        break;
      case 'busted':
        [62, 58].forEach((note, i) => this.tone(midi(note), now + i * .22, .5, .08, 'triangle', this.effects!));
        break;
      case 'down':
        this.tone(midi(45), now, 1.6, .09, 'sine', this.effects, midi(38));
        break;
      case 'fail':
        [57, 56].forEach((note, i) => this.tone(midi(note), now + i * .3, .7, .07, 'sine', this.effects!));
        break;
      case 'door':
        this.noiseHit(now, .12, .14, 420, 'lowpass', this.effects);
        this.tone(88, now, .14, .08, 'sine', this.effects, 52);
        break;
      case 'ignition':
      case 'radio-toggle':
        this.noiseHit(now, .035, .04, 2400, 'bandpass', this.effects);
        break;
      case 'interact':
      case 'handoff':
      case 'pickup':
      case 'first-aid':
      case 'reel':
      case 'forms':
        this.tone(510, now, 0.045, 0.055, 'triangle', this.effects, 290);
        this.noiseHit(now, 0.055, 0.06, 1700, 'bandpass', this.effects);
        break;
      case 'repair':
        for (let i = 0; i < 4; i++) this.noiseHit(now + i * 0.08, 0.055, 0.11, 1700 + i * 140, 'bandpass', this.effects);
        this.tone(392, now + 0.32, 0.3, 0.06, 'sine', this.effects);
        break;
      case 'complete':
        [50, 57, 60, 64, 69].forEach((note, i) => this.tone(midi(note), now + i * 0.065, 3.4, 0.095, 'sine', this.effects!));
        break;
    }
  }

  /** Menu navigation. Plays on the interface bus, so it is heard while the game is paused. */
  ui(cue: InterfaceCue): void {
    const context = this.context, bus = this.interface;
    if (!context || context.state !== 'running' || !this.enabled || !bus || this.disposed) return;
    const now = context.currentTime;
    if (now - (this.lastCue.get(cue as AudioCue) ?? -10) < .05) return;
    this.lastCue.set(cue as AudioCue, now);
    if (this.city?.play(cue)) return;
    const frequency = cue === 'ui-move' ? 1180 : cue === 'ui-select' ? 880 : 560;
    this.tone(frequency, now, .04, cue === 'ui-move' ? .02 : .035, 'triangle', bus, cue === 'ui-back' ? 420 : undefined);
  }

  /** Collision feedback scaled by the simulation impulse (4.5 and up). */
  collision(impulse: number, at: Vec2): void {
    const context = this.context;
    if (!context || context.state !== 'running' || !this.enabled || this.paused || this.disposed) return;
    const now = context.currentTime;
    if (now - (this.lastCue.get('impact') ?? -10) < .16) return;
    if (this.city?.collision(impulse, at)) { this.lastCue.set('impact', now); return; }
    this.play('impact');
  }

  playWeapon(fx: WeaponEffect, origin: Vec2, listener: Vec2, world?: WorldDefinition): void {
    const context = this.context, bus = this.effects;
    if (context?.state !== 'running' || !bus || !this.enabled || this.paused || this.disposed) return;
    if (this.arsenal?.play(fx, origin, listener, world)) return;
    const blast = fx.kind === 'blast';
    const level = fx.kind === 'shot' ? .27 : blast ? .42 : .075;
    this.noiseHit(context.currentTime, blast ? .27 : .06, level, blast ? 480 : 1800, 'lowpass', bus);
  }

  /** Terminal cleanup, including voices that were scheduled but not yet played. */
  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.opening?.dispose();
    this.arsenal?.dispose();
    this.city?.dispose();
    for (const source of [...this.continuous, ...this.voices]) {
      try { source.stop(); } catch { /* Already stopped. */ }
      source.disconnect();
    }
    for (const node of this.nodes) node.disconnect();
    this.continuous.clear();
    this.voices.clear();
    this.nodes.clear();
    this.lastCue.clear();
    if (this.context) void this.context.close().catch(() => undefined);
    this.context = null;
  }

  private keep<T extends AudioNode>(node: T): T {
    this.nodes.add(node);
    return node;
  }

  private buildGraph(context: AudioContext): void {
    this.master = this.keep(context.createGain());
    this.master.gain.value = 0;
    const limiter = this.keep(context.createDynamicsCompressor());
    limiter.threshold.value = -17;
    limiter.knee.value = 18;
    limiter.ratio.value = 4;
    limiter.attack.value = 0.006;
    limiter.release.value = 0.21;
    limiter.connect(this.master);
    this.opening = new OpeningVoicePlayer(context, limiter);
    this.opening.setPaused(this.paused);
    this.master.connect(context.destination);

    this.ambience = this.keep(context.createGain());
    this.ambience.gain.value = 0.7;
    this.ambience.connect(limiter);
    this.vehicle = this.keep(context.createGain());
    this.vehicle.gain.value = 0;
    this.vehicle.connect(limiter);
    this.effects = this.keep(context.createGain());
    this.effects.gain.value = 0.7;
    this.effects.connect(limiter);
    this.interface = this.keep(context.createGain());
    this.interface.gain.value = 0;
    this.interface.connect(context.destination);
    this.music = this.keep(context.createGain());
    this.music.gain.value = this.musicVolume;
    this.radioFilter = this.keep(context.createBiquadFilter());
    this.radioFilter.type = 'lowpass';
    this.radioFilter.frequency.value = this.radioStation === 'wvb-civic' ? 5100 : 11500;
    this.music.connect(this.radioFilter);
    this.radioFilter.connect(limiter);

    this.noiseBuffer = this.makeNoise(context);
    this.windGain = this.loopNoise(this.ambience, .025, 560, 'lowpass', .54, -.25);
    this.rainGain = this.loopNoise(this.ambience, .045, 3400, 'highpass', .4, .35);

    this.engineFilter = this.keep(context.createBiquadFilter());
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 450;
    this.engineFilter.Q.value = 0.7;
    this.engineGain = this.keep(context.createGain());
    this.engineGain.gain.value = 0.08;
    this.engineFilter.connect(this.engineGain);
    this.engineGain.connect(this.vehicle);
    this.engineBody = this.loopTone('triangle', 39, this.engineFilter, 0.8);
    this.engineHarmonic = this.loopTone('sawtooth', 78, this.engineFilter, 0.18);
    this.loopNoise(this.vehicle, 0.015, 180, 'bandpass', 1.3);
    this.roadGain = this.loopNoise(this.vehicle, 0, 1750, 'lowpass', 0.6);
    this.tireGain = this.loopNoise(this.vehicle, 0, 2250, 'bandpass', 3.8);

    this.sirenGain = this.keep(context.createGain());
    this.sirenGain.gain.value = 0;
    this.sirenPan = this.keep(context.createStereoPanner());
    this.sirenGain.connect(this.sirenPan);
    this.sirenPan.connect(limiter);
    this.siren = this.loopTone('sine', 650, this.sirenGain, 0.7);
    this.sirenHarmony = this.loopTone('sine', 845, this.sirenGain, 0.22);

    this.nextStep = context.currentTime + 0.12;
    this.nextHorn = context.currentTime + 18;
    this.refreshMaster();
  }

  private makeNoise(context: AudioContext): AudioBuffer {
    const length = Math.floor(context.sampleRate * 4);
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const samples = buffer.getChannelData(0);
    let seed = 0x51e7a11;
    let smooth = 0;
    for (let i = 0; i < length; i++) {
      seed ^= seed << 13; seed ^= seed >>> 17; seed ^= seed << 5;
      const white = (seed >>> 0) / 0x100000000 * 2 - 1;
      smooth = smooth * 0.86 + white * 0.14;
      samples[i] = white * 0.65 + smooth * 0.35;
    }
    // Crossfade the loop edge so rain never clicks once per buffer length.
    const fade = Math.floor(context.sampleRate * 0.025);
    for (let i = 0; i < fade; i++) {
      const t = i / fade;
      const a = samples[i];
      const b = samples[length - fade + i];
      samples[i] = a * t + b * (1 - t);
    }
    return buffer;
  }

  private loopTone(type: OscillatorType, frequency: number, destination: AudioNode, level: number): OscillatorNode {
    const context = this.context!;
    const oscillator = this.keep(context.createOscillator());
    oscillator.type = type;
    oscillator.frequency.value = frequency;
    const gain = this.keep(context.createGain());
    gain.gain.value = level;
    oscillator.connect(gain);
    gain.connect(destination);
    oscillator.start();
    this.continuous.add(oscillator);
    return oscillator;
  }

  private loopNoise(destination: AudioNode, level: number, frequency: number, type: BiquadFilterType, q: number, pan = 0): GainNode {
    const context = this.context!;
    const source = this.keep(context.createBufferSource());
    source.buffer = this.noiseBuffer;
    source.loop = true;
    const filter = this.keep(context.createBiquadFilter());
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    const gain = this.keep(context.createGain());
    gain.gain.value = level;
    const panner = this.keep(context.createStereoPanner());
    panner.pan.value = pan;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(panner);
    panner.connect(destination);
    source.start(0, (frequency % 13) * 0.2);
    this.continuous.add(source);
    return gain;
  }

  private refreshMaster(): void {
    if (this.master && this.context) this.target(this.master.gain, this.enabled && !this.paused ? this.volume : 0, 0.12);
    if (this.interface && this.context) this.target(this.interface.gain, this.enabled ? this.volume : 0, 0.05);
  }

  private target(param: AudioParam, value: number, timeConstant: number): void {
    const now = this.context!.currentTime;
    // Cancel queued smoothing targets before replacing them; no automation grows
    // in proportion to the number of rendered frames.
    param.cancelScheduledValues(now);
    param.setTargetAtTime(value, now, timeConstant);
  }

  private tone(frequency: number, at: number, duration: number, level: number, type: OscillatorType, destination: AudioNode, endFrequency?: number): void {
    const context = this.context!;
    if (this.voices.size >= 72) return;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, at);
    if (endFrequency !== undefined) oscillator.frequency.exponentialRampToValueAtTime(Math.max(1, endFrequency), at + duration * 0.85);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + Math.min(0.012, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    oscillator.connect(gain);
    gain.connect(destination);
    this.voices.add(oscillator);
    oscillator.onended = () => {
      oscillator.disconnect();
      gain.disconnect();
      this.voices.delete(oscillator);
    };
    oscillator.start(at);
    oscillator.stop(at + duration + 0.025);
  }

  private noiseHit(at: number, duration: number, level: number, frequency: number, type: BiquadFilterType, destination: AudioNode): void {
    const context = this.context!;
    if (this.voices.size >= 72) return;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    this.voices.add(source);
    source.onended = () => {
      source.disconnect();
      filter.disconnect();
      gain.disconnect();
      this.voices.delete(source);
    };
    source.start(at, (this.step % 9) * 0.14);
    source.stop(at + duration + 0.025);
  }

  private scheduleMusicStep(at: number, globalStep: number): void {
    if (!this.music || this.musicVolume < 0.001) return;
    const step = globalStep % 16;
    const bar = Math.floor(globalStep / 16) % 4;
    const chasing = this.pursuit === 'pursuit' || this.pursuit === 'alert';
    const roots = [38, 34, 31, 33];
    const chords = [
      [50, 57, 60, 64],
      [46, 53, 57, 60],
      [43, 50, 53, 57],
      [45, 52, 55, 62],
    ];
    if (step === 0) {
      chords[bar].forEach((note, i) => this.tone(midi(note), at + i * 0.018, 2.7, 0.073, 'sine', this.music!));
    }
    if (step === 0 || step === 6 || step === 8 || (chasing && step === 14)) {
      this.tone(118, at, 0.2, 0.28, 'sine', this.music, 43);
    }
    if (step === 4 || step === 12) {
      this.noiseHit(at, 0.145, 0.15, 1450, 'bandpass', this.music);
      this.tone(172, at, 0.075, 0.035, 'triangle', this.music, 105);
    }
    if (step % 2 === 0 || chasing) {
      this.noiseHit(at, step === 10 ? 0.11 : 0.04, step % 4 === 0 ? 0.033 : 0.019, 6600, 'highpass', this.music);
    }
    if (step === 0 || step === 7 || step === 10) {
      const note = roots[bar] + (step === 10 ? 7 : 0);
      this.tone(midi(note), at + 0.015, step === 0 ? 0.9 : 0.55, 0.24, 'sine', this.music);
    }
    if (step === 3 || step === 11 || (chasing && step === 14)) {
      const note = chords[bar][step === 3 ? 2 : 3] + 12;
      this.tone(midi(note), at + 0.025, 0.9, chasing ? 0.052 : 0.034, 'triangle', this.music);
    }
  }

  private scheduleStationStep(at: number, globalStep: number, score: (typeof scores)[keyof typeof scores]): void {
    if (!this.music || this.musicVolume < .001) return;
    const step = globalStep % 16;
    const bar = Math.floor(globalStep / 16);
    const root = score.roots[bar % score.roots.length];
    const drumLevel = this.radioStation === 'wvb-civic' ? .48 : 1;
    if (score.kick.includes(step)) this.tone(119, at, .16, .2 * drumLevel, 'sine', this.music, 42);
    if (score.snare.includes(step)) this.noiseHit(at, .11, .115 * drumLevel, score.drum, 'bandpass', this.music);
    if (score.hat.includes(step)) this.noiseHit(at, .045, .026 * drumLevel, 6250, 'highpass', this.music);
    if (score.bass.includes(step)) {
      const bass = root + (step >= 12 && bar % 2 ? 7 : step === 6 ? 12 : 0);
      this.tone(midi(bass), at, step === 0 ? .35 : .15, score.bassWave === 'sawtooth' ? .062 : .13, score.bassWave, this.music);
    }
    if (score.keys.includes(step)) {
      const voicing = score.chord.slice(bar % 4 === 3 ? 1 : 0);
      voicing.forEach((note, index) => this.tone(midi(root + 24 + note), at + index * .009, this.radioStation === 'dead-air' ? .48 : .19, .043, 'triangle', this.music!));
    }
  }

  private harborHorn(at: number): void {
    if (!this.ambience) return;
    this.tone(110, at, 2.8, 0.028, 'sine', this.ambience);
    this.tone(164.81, at + 0.06, 2.6, 0.013, 'sine', this.ambience);
  }
}
