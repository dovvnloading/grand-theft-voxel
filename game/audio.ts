import { playTelephone, type TelephoneAnswer } from './telephone-audio';
import { HomeSoundscape, type InteriorFrame } from './home-soundscape';
import { onBoardwalk } from './boardwalk';
import { HelicopterAudio, type HelicopterSound } from './helicopter-audio';
import { MarineAudio, type MarineSound } from './marine-audio';
import { RailAudio } from './rail-audio';
import { StreetDamageAudio } from './street-damage-audio';
import { streetPropCatalog, streetPropDefinition, STREET_HYDRANT_SPRAY_SECONDS, type StreetDamageState } from './street-damage';
import { WORLD } from './world';
import type { RailTransitState } from './core/rail-transit';
import { AnimalAudio } from './animal-audio';
import type { AnimalState } from './core/animals';
import { VenueSoundscape, type VenueAudioFrame } from './venue-soundscape';
import { HomeFoley, type HomeFoleyCue } from './home-foley';
import { OpeningVoicePlayer } from './opening-voice';
import { RacingVoicePlayer, type RacingCaption } from './racing-voice';
import { PALLET_LANDING_SECONDS } from './m11-yard';
import { setMusicMuted, ThemeScore } from './theme-score';
import { STREET_JOB_TURNS, streetJobRecording } from './street-job-takes';
import type { nightBroadcast } from './core/night-work';
import { HARBOR_PHONE } from './content';
import { WeaponSoundBank } from './weapon-audio';
import { CitySoundBank, engineFor, surfaceAt, type CityFoley, type DrivingSound, type EmergencyTone, type EngineFamily, type RideBody, type TrafficSample } from './city-audio';
import type { SidewalkListening } from './sidewalk-voices';
import type { StreetSpeaker } from './pedestrian-voices';
import type { NeighborLine } from './neighbor-voice';
import type { GameEvent, Vec2, VehicleCollisionSurface, VehicleKind, WorldDefinition } from './core/types';
import type { VehicleBody } from './vehicle-types';
import type { WeaponEffect } from './core/types';
import { WEAPONS, type FirearmId, type WeaponId } from './weapon-catalog';
import { WEAPONS as STREET_WEAPONS, type Equipment as StreetEquipment } from './arsenal';
import { arsenalWeaponMechanism, weaponMechanism } from './render/weapon-presentation';
import { reloadMilestones } from './weapon-feedback';
import type { WeaponLock } from './core/weapon-targeting';
import type { VehicleConditionFeedback } from './vehicle-feedback';
import type { Weather } from './climate';

/**
 * Web Audio mixing and procedural sound for LOW WATER. Continuous voices are
 * allocated once; short musical/effect voices
 * are bounded, scheduled ahead, and released after their envelopes finish.
 */
import type { RadioStationId } from './radio-content';

export type PursuitAudioState = 'clear' | 'alert' | 'pursuit' | 'searching' | 'cooldown';
export type AudioCue = 'pager' | 'notice' | 'impact' | 'reward' | 'interact' | 'repair' | 'complete' | 'swing' | 'hit' | 'dodge' | 'alert'
  | 'door' | 'ignition' | 'handoff' | 'pickup' | 'first-aid' | 'reel' | 'forms' | 'radio-toggle'
  | 'gunshot' | 'automatic' | 'scattergun' | 'reload' | 'empty' | 'body-impact' | 'metal-impact' | 'concrete-impact' | 'explosion'
  | 'precision-shot' | 'heavy-shot' | 'suppressed-shot' | 'electric' | 'flame' | 'throw' | 'heal' | 'armor' | 'spray' | 'launch'
  | 'bullet-hit' | 'bike-mount' | 'wreck' | 'draw' | 'holster' | 'ready' | 'busted' | 'down' | 'fail' | 'cash'
  | 'yard-latch' | 'yard-land' | 'tire-pop' | 'tire-air' | 'lamp-break';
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
const CIVIC_FOLEY: Partial<Record<string, { cue: CityFoley; reach: number }>> = {
  civic_bin_lift: { cue: 'civic-bin-lift', reach: 20 }, civic_bin_load: { cue: 'civic-bin-load', reach: 30 },
  civic_compact: { cue: 'civic-compact', reach: 34 }, civic_tools: { cue: 'civic-tools', reach: 24 },
  civic_power_test: { cue: 'civic-power-test', reach: 16 }, civic_power_restored: { cue: 'civic-power-restored', reach: 20 },
  civic_papers: { cue: 'civic-papers', reach: 13 }, civic_door: { cue: 'civic-door', reach: 28 },
  civic_stop_chirp: { cue: 'civic-stop-chirp', reach: 80 },
};

export interface AudioCueOptions { weapon?: WeaponId; strength?: number }
export const AUDIO_TRANSIENT_LIMIT = 72;
const COMBAT_CUES = new Set<AudioCue>(['gunshot', 'automatic', 'scattergun', 'reload', 'ready', 'draw', 'holster',
  'empty', 'body-impact', 'bullet-hit', 'metal-impact', 'concrete-impact', 'precision-shot', 'heavy-shot', 'suppressed-shot', 'electric', 'flame', 'throw', 'heal', 'armor', 'spray', 'launch', 'explosion', 'swing', 'hit']);
const WEAPON_SOUND = {
  sidearm: { crack: 2900, attack: .15, body: 155, end: 54, bass: .105, tail: 910, length: .18, tailLevel: .064, casing: .25 },
  automatic: { crack: 3500, attack: .112, body: 179, end: 76, bass: .075, tail: 1260, length: .105, tailLevel: .037, casing: .20 },
  scattergun: { crack: 2100, attack: .19, body: 112, end: 35, bass: .145, tail: 560, length: .29, tailLevel: .10, casing: .48 },
} as const;

export interface AudioFrame {
  /** Outdoor nightlife follows the saved city clock and the resolved weather setting. */
  nightlife?: { time: number; weather?: Weather; music: number; closedVenues?: readonly string[] };
  /** Persistent street damage drives water pressure; only fresh events make impact sounds. */
  streetDamage?: StreetDamageState;
  rail?: RailTransitState;
  railTime?: number;
  animals?: readonly AnimalState[];
  helicopters?: readonly HelicopterSound[];
  helicopter?: boolean;
  watercraft?: readonly MarineSound[];
  marine?: boolean;
  swimming?: boolean;
  listenerAltitude?: number;
  venue?: VenueAudioFrame;
  home?:InteriorFrame;
  broadcast?: ReturnType<typeof nightBroadcast>;
  speed: number;
  throttle: number;
  /** Signed carriage velocity scaled by proximity to the working lift. */
  yardPump?: number;
  handbrake: boolean;
  braking?: number;
  puddle?: number;
  inVehicle: boolean;
  pursuit: PursuitAudioState;
  paused: boolean;
  indoors?: boolean;
  /** The holiday scene has its own surf and sand/jetty footsteps, without city spill. */
  vacation?: boolean;
  walking?: boolean;
  sprinting?: boolean;
  sneaking?: boolean;
  rain?: number;
  wind?: number;
  wet?: number;
  snowCover?: number;
  thunder?: number;
  /** The same front/gust envelope used by the road simulation and atmosphere. */
  storm?: number;
  blizzard?: number;
  gust?: number;
  /** Listener and city context for the recorded street layers. */
  x?: number;
  z?: number;
  vehicleKind?: VehicleKind;
  vehicleBody?: RideBody;
  vehicleHealth?: number;
  engineRevs?: number;
  engineRunning?: boolean;
  tireSlip?: number;
  /** The driven vehicle's physical tire state; clock/id changes reset transient history. */
  vehicleDamage?: VehicleConditionFeedback & { id: string; time: number };
  engineFamily?: EngineFamily;
  driving?: DrivingSound;
  emergency?: Partial<Record<EmergencyTone, Vec2>>;
  /** An actual working fire crew, independent of the player's extinguisher. */
  serviceSpray?: Vec2;
  sidewalkDensity?: number;
  vehicleFire?: Vec2 & { intensity: number };
  horn?: boolean;
  crowd?: readonly StreetSpeaker[];
  sidewalk?: SidewalkListening;
  dialogueBusy?: boolean;
  /** Panicking pedestrians near the listener. */
  panic?: Vec2 & { count: number };
  musician?: Vec2 & { pulse: number };
  patrol?: Vec2;
  traffic?: readonly TrafficSample[];
  station?: RadioStationId;
  radioOn?: boolean;
  radioSpeech?: number;
  /** Presentation follows the simulation clock, so cancelled reloads stay silent. */
  combat?: { equipped: WeaponId; reloadWeapon: FirearmId | null; reloadTimer: number };
  arsenal?: { equipped: StreetEquipment; reloadLeft: number };
  weaponLock?: Pick<WeaponLock, 'targetId' | 'progress' | 'locked' | 'occluded'>;
}

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Number.isFinite(n) ? n : a));
const midi = (note: number) => 440 * 2 ** ((note - 69) / 12);
const scores = {
  'saint-fm': { bpm: 124, roots: [36, 44, 41, 46], chord: [0, 3, 7, 10], kick: [0, 4, 8, 12], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 3, 6, 8, 11, 14], keys: [2, 7, 10, 14], drum: 1850, bassWave: 'triangle' },
  'iron-radio': { bpm: 108, roots: [33, 33, 36, 31], chord: [0, 7, 12], kick: [0, 3, 8, 11, 14], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14], bass: [0, 2, 3, 6, 8, 11, 14], keys: [0, 3, 8, 14], drum: 1090, bassWave: 'sawtooth' },
  'wvb-civic': { bpm: 106, roots: [48, 45, 50, 43], chord: [0, 4, 7, 11, 14], kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14], bass: [0, 4, 8, 12], keys: [0, 6, 10, 13], drum: 1260, bassWave: 'sine' },
  'dead-air': { bpm: 93, roots: [35, 35, 38, 33], chord: [0, 3, 7, 10], kick: [0, 3, 7, 10], snare: [4, 12, 15], hat: [1, 3, 6, 9, 12, 14], bass: [0, 5, 8, 13], keys: [3, 11], drum: 1520, bassWave: 'triangle' },
} satisfies Record<Exclude<(typeof import('./radio-content').RADIO_STATIONS)[number]['id'], 'blue-hour'>, {
  bpm: number; roots: number[]; chord: number[]; kick: number[]; snare: number[]; hat: number[];
  bass: number[]; keys: number[]; drum: number; bassWave: OscillatorType;
}>;

export class AudioEngine {
  private animalSounds?: AnimalAudio;
  opening?: OpeningVoicePlayer;
  theme?: ThemeScore;
  private racing = new RacingVoicePlayer(() => this.city?.streetVoices.silence());
  private lastRaceSignal = -Infinity;
  get racingBusy(): boolean { return this.racing.busy; }
  prepareRacing(): void { this.racing.prepare(); }
  clearRacing(): void { this.racing.clear(true); this.lastRaceSignal = -Infinity; }
  /** Union Taproom table sounds, made on the spot: ball clicks, cushion thumps, jaw knocks, drops and the cue tip. */
  poolImpact(kind: 'ball' | 'cushion' | 'jaw' | 'pocket' | 'cue', speed: number, pan = 0): void {
    const context = this.context, bus = this.effects;
    if (!context || context.state !== 'running' || !bus || !this.enabled || this.paused || this.disposed) return;
    const level = Math.min(1, speed / 4);
    if (level < .015 && kind !== 'pocket') return;
    const now = context.currentTime, out = context.createStereoPanner();
    out.pan.value = Math.max(-.85, Math.min(.85, pan)); out.connect(bus);
    const voice = (from: number, to: number, length: number, gain: number, type: OscillatorType) => {
      const oscillator = context.createOscillator(), amp = context.createGain();
      oscillator.type = type; oscillator.frequency.setValueAtTime(from, now); oscillator.frequency.exponentialRampToValueAtTime(to, now + length);
      amp.gain.setValueAtTime(Math.max(.0002, gain), now); amp.gain.exponentialRampToValueAtTime(.0001, now + length);
      oscillator.connect(amp).connect(out); oscillator.start(now); oscillator.stop(now + length + .02);
    };
    const noise = (length: number, gain: number, frequency: number, q: number) => {
      const source = context.createBufferSource(), filter = context.createBiquadFilter(), amp = context.createGain();
      source.buffer = this.poolNoise(context); filter.type = 'bandpass'; filter.frequency.value = frequency; filter.Q.value = q;
      amp.gain.setValueAtTime(Math.max(.0002, gain), now); amp.gain.exponentialRampToValueAtTime(.0001, now + length);
      source.connect(filter).connect(amp).connect(out); source.start(now); source.stop(now + length + .02);
    };
    if (kind === 'ball') { voice(3000 + 600 * level, 2500, .045, .16 * level, 'sine'); noise(.03, .12 * level, 4200, 1.4); }
    else if (kind === 'cushion') { voice(150, 85, .09, .2 * level, 'sine'); noise(.05, .05 * level, 900, .8); }
    else if (kind === 'jaw') { voice(420, 250, .07, .16 * level, 'triangle'); noise(.04, .08 * level, 1800, 1.2); }
    else if (kind === 'pocket') { voice(118, 66, .17, .24 * Math.max(.4, level), 'sine'); noise(.24, .06, 600, .7); }
    else { voice(1900, 1350, .03, .12 * Math.max(.3, level), 'triangle'); noise(.025, .1 * Math.max(.3, level), 2600, 1); }
    setTimeout(() => out.disconnect(), 700);
  }
  private poolNoiseBuffer?: AudioBuffer;
  private poolNoise(context: AudioContext): AudioBuffer {
    if (this.poolNoiseBuffer?.sampleRate === context.sampleRate) return this.poolNoiseBuffer;
    const buffer = context.createBuffer(1, Math.ceil(context.sampleRate * .4), context.sampleRate), data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return this.poolNoiseBuffer = buffer;
  }
  racingCue(event: GameEvent, caption: RacingCaption, at?: Vec2): boolean {
    const context = this.context, bus = this.effects;
    const signal = event.key === 'racing_light' || event.key === 'racing_start' || event.key === 'racing_gate';
    if (signal && context?.state === 'running' && bus && this.enabled && !this.paused && !this.disposed
      && context.currentTime - this.lastRaceSignal > .08) {
      const now = context.currentTime;
      this.lastRaceSignal = now;
      if (event.key === 'racing_start') {
        this.tone(1046.5, now, .27, .07, 'sine', bus);
        this.tone(1568, now + .025, .23, .028, 'sine', bus);
      } else if (event.key === 'racing_light') this.tone(523.25, now, .12, .055, 'sine', bus);
      else this.tone(1318.5, now, .055, .026, 'triangle', bus, 988);
    }
    if (event.key === 'racing_discovered' || event.key === 'racing_grid') this.prepareRacing();
    return this.racing.play(event, caption, at) || signal;
  }
  private testimony?: OpeningVoicePlayer;
  private homeFoley?: HomeFoley;
  private homeRoom?:HomeSoundscape;
  private venueRoom?: VenueSoundscape;
  private indoor = false;
  private homeOutput?:AudioNode;
  private chapterEffects=new Map<string,Promise<AudioBuffer>>();
  async chapterEffect(cue:'paper'|'case'):Promise<void>{
    const ctx=this.context, bus=this.effects;
    if(!ctx||!bus||!this.enabled||this.paused)return;
    let pending=this.chapterEffects.get(cue);
    if(!pending){
      pending=fetch((import.meta.env.BASE_URL??'./')+'audio/high-water/'+cue+'.ogg')
        .then(r=>{if(!r.ok)throw Error('Missing Foley');return r.arrayBuffer();}).then(b=>ctx.decodeAudioData(b));
      this.chapterEffects.set(cue,pending);
    }
    try{const buffer=await pending;if(this.context!==ctx||this.paused||!this.enabled)return;
      const sound=ctx.createBufferSource();sound.buffer=buffer;sound.connect(bus);sound.onended=()=>sound.disconnect();sound.start();
    }catch{this.chapterEffects.delete(cue);}
  }
  /** One Slack Water mission recording (public/audio/slack-water/sfx), played once on the effects bus. */
  async slackEffect(name: string, level = 1): Promise<void> {
    const ctx = this.context, bus = this.effects;
    if (!ctx || !bus || !this.enabled || this.paused) return;
    const key = 'slack-water/sfx/' + name;
    let pending = this.chapterEffects.get(key);
    if (!pending) {
      pending = fetch((import.meta.env.BASE_URL ?? './') + 'audio/' + key + '.ogg')
        .then(r => { if (!r.ok) throw Error('Missing Foley'); return r.arrayBuffer(); }).then(b => ctx.decodeAudioData(b));
      this.chapterEffects.set(key, pending);
    }
    try {
      const buffer = await pending; if (this.context !== ctx || this.paused || !this.enabled) return;
      const sound = ctx.createBufferSource(), gain = ctx.createGain(); gain.gain.value = level;
      sound.buffer = buffer; sound.connect(gain).connect(bus); sound.onended = () => { sound.disconnect(); gain.disconnect(); }; sound.start();
    } catch { this.chapterEffects.delete(key); }
  }
  home(cue: HomeFoleyCue): void { if (this.enabled && (!this.paused || cue === 'cabinet')) this.homeFoley?.play(cue); }
  tuneHome() { return this.homeRoom?.tune(); }
  private arsenal?: WeaponSoundBank;
  private city?: CitySoundBank;
  private helicopters?: HelicopterAudio;
  private watercraft?: MarineAudio;
  private rail?: RailAudio;
  private streetDamage?: StreetDamageAudio;
  private streetDamageInVehicle = false;
  private streetDamageAltitude = 0;
  private streetDamageSpeech = false;
  private nextMarineHorn = 0;
  streetReaction(ped: StreetSpeaker, cue: string | NeighborLine, caption: (active:boolean)=>void): void {
    if (this.racing.busy) return;
    void this.city?.streetVoices.react(ped,cue,caption);
  }
  prepareNight(id: string): void {
    if (STREET_JOB_TURNS[id]?.length) this.opening?.prepare('night-' + id, streetJobRecording(id,'vo'));
    if (id === 'dead-air') this.prepareTestimony();
    void this.city?.prepareNight(id);
  }
  nightFoley(id: string, at: Vec2): void {
    if (this.enabled && !this.paused) void this.city?.nightFoley(id, at);
  }
  private prepareTestimony(): void {
    this.testimony?.prepare('dead-air-testimony', 'audio/street-jobs/dead-air-testimony.ogg');
  }
  private syncTestimony(signal: AudioFrame['broadcast']): void {
    const player = this.testimony;
    if (!player) return;
    if (!signal?.live || this.paused || !this.enabled) {
      if (player.scene) player.stop();
      return;
    }
    if (!player.scene || Math.abs((player.time ?? signal.time) - signal.time) > .28) {
      this.prepareTestimony();
      player.play('dead-air-testimony', signal.time, signal.at);
    }
  }
  private lastUpdate = 0;
  private context: AudioContext | null = null;
  private master: GainNode | null = null;
  private music: GainNode | null = null;
  private radioFilter: BiquadFilterNode | null = null;
  private radioOutput: GainNode | null = null;
  private scorePlaying = false;
  private ambience: GainNode | null = null;
  private effects: GainNode | null = null;
  private vehicle: GainNode | null = null;
  /** Menu clicks bypass the pause mute, so they are heard on the menus themselves. */
  private interface: GainNode | null = null;
  private engineBody: OscillatorNode | null = null;
  private engineHarmonic: OscillatorNode | null = null;
  private engineFilter: BiquadFilterNode | null = null;
  private engineGain: GainNode | null = null;
  private pumpGain?: GainNode;
  private pumpMotor?: OscillatorNode;
  private roadGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private windGain: GainNode | null = null;
  private stormBody?: GainNode;
  private stormAir?: GainNode;
  private snowGrain?: GainNode;
  private surfGain?: GainNode;
  private surfFoam?: GainNode;
  private tireGain: GainNode | null = null;
  private rimGrindGain?: GainNode;
  private rimRingGain?: GainNode;
  private rimRing?: OscillatorNode;
  private nextTireFlap = 0;
  private vehicleDamageAudio?: { id: string; time: number; puncturedMask: number; blownMask: number; lampMask: number };
  private lastVehicleDamageEvent = -1;
  private nextVehicleCrackle = 0;
  private siren: OscillatorNode | null = null;
  private sirenHarmony: OscillatorNode | null = null;
  private sirenGain: GainNode | null = null;
  private sirenPan: StereoPannerNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private readonly continuous = new Set<AudioScheduledSourceNode>();
  private readonly voices = new Set<AudioScheduledSourceNode>();
  private readonly combatVoices = new Set<AudioScheduledSourceNode>();
  private readonly reloadVoices = new Set<AudioScheduledSourceNode>();
  private readonly handlingVoices = new Set<AudioScheduledSourceNode>();
  private readonly voiceCleanup = new Map<AudioScheduledSourceNode, () => void>();
  private readonly nodes = new Set<AudioNode>();
  private voiceGroup: 'weapon' | 'reload' | 'handling' | null = null;
  private lastCombatEventId = -1;
  private reloadAudio: { weapon: FirearmId | StreetEquipment; progress: number; street?: boolean } | null = null;
  private seekerAudio: { targetId: string; stage: number; locked: boolean; occluded: boolean } | null = null;
  private transientSeed = 0x6a09e667;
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
  private sprintingOnFoot = false;
  private thunderActive = false;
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
        this.homeFoley = new HomeFoley(this.context, this.effects!, this.interface!);
        this.city = new CitySoundBank(this.context, { ambience: this.ambience!, vehicle: this.vehicle!, effects: this.effects!, interface: this.interface!, radio: this.radioOutput! });
        this.city.setMusicMuted(this.scorePlaying);
        this.animalSounds = new AnimalAudio(this.context,this.effects!);
        void this.city.preload();
      } catch {
        // Audio is an enhancement: unavailable devices must not block play.
        this.dispose();
        // The caption channel has no device dependency. Keep authored race
        // dialogue available even when Web Audio initialization itself fails.
        this.racing = new RacingVoicePlayer(() => this.city?.streetVoices.silence());
        this.racing.setPaused(this.paused);
        return;
      }
    }
    if (this.context.state === 'suspended') {
      await this.context.resume().catch(() => undefined);
    }
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if(!enabled) { this.animalSounds?.silence(); this.watercraft?.silence(); this.rail?.silence(); this.streetDamage?.silence(); }
    this.racing.update(!!this.opening?.scene || !!this.testimony?.scene, enabled);
    this.theme?.setEnabled(enabled);
    if (!enabled) { this.homeRoom?.pause(); this.venueRoom?.pause(); this.clearCombatAudio(); this.arsenal?.silence(); this.city?.silence(); this.testimony?.stop(); }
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

  setScorePlaying(playing: boolean): void {
    if (this.scorePlaying === playing) return;
    this.scorePlaying = playing;
    if (this.context && this.radioOutput) setMusicMuted(this.radioOutput.gain, this.context.currentTime, playing);
    this.city?.setMusicMuted(playing);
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

  connectRadio(element: HTMLAudioElement,layer='music'): ((volume: number) => void) | undefined {
    const context = this.context;
    if (this.disposed || !context || !this.radioFilter || !context.createMediaElementSource) return;
    const source = this.keep(context.createMediaElementSource(element));
    const trim = this.keep(context.createGain());
    trim.gain.value = 0;
    source.connect(trim);
    trim.connect(this.radioFilter);
    if(import.meta.env?.DEV)void import('../scripts/regional-review/mix').then(m=>m.observeRegionalMix(context,layer,trim,()=>element.currentSrc));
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
    if(paused) { this.animalSounds?.silence(); this.watercraft?.silence(); this.rail?.silence(); this.streetDamage?.silence(); }
    this.racing.setPaused(paused);
    this.theme?.setPaused(paused);
    if (paused) { this.clearCombatAudio(); this.sprintingOnFoot = false; }
    this.opening?.setPaused(paused);
    if (paused) this.testimony?.stop();
    if (paused) { this.homeRoom?.pause(); this.venueRoom?.pause(); this.arsenal?.silence(); this.city?.silence(); this.homeFoley?.silence(); }
    this.refreshMaster();
    if (this.context) this.nextStep = this.context.currentTime + 0.07;
  }

  update(frame: AudioFrame): void {
    this.setPaused(frame.paused);
    this.racing.update(!!frame.dialogueBusy || !!this.opening?.scene || !!this.testimony?.scene, this.enabled);
    const context = this.context;
    if (!context || context.state !== 'running' || this.disposed) return;
    const now = context.currentTime;
    const speed = clamp(Math.abs(frame.speed), 0, 90);
    const throttle = clamp(Math.abs(frame.throttle), 0, 1);
    const pump = this.enabled && !frame.paused ? frame.yardPump ?? 0 : 0;
    if (pump && !this.pumpGain && this.effects) {
      this.pumpGain = this.keep(context.createGain()); this.pumpGain.gain.value = 0;
      this.pumpGain.connect(this.effects);
      this.pumpMotor = this.loopTone('triangle', 187, this.pumpGain, .7);
      this.loopNoise(this.pumpGain, .2, 1280, 'bandpass', 1.4);
    }
    if (this.pumpGain && this.pumpMotor) {
      this.target(this.pumpGain.gain, Math.abs(pump) * .087, .065);
      this.target(this.pumpMotor.frequency, pump < 0 ? 126 : 187 + Math.abs(pump) * 42, .09);
    }
    this.pursuit = frame.pursuit;
    const listener = frame.x !== undefined && frame.z !== undefined ? { x: frame.x, z: frame.z } : undefined;
    if (listener) {
      this.opening?.setListener(listener, frame.inVehicle);
      this.testimony?.setListener(listener, frame.inVehicle);
    }
    this.syncTestimony(frame.broadcast);
    if(frame.home && this.enabled && !frame.paused && this.homeOutput && typeof context.createMediaElementSource==='function' && typeof context.createConvolver==='function') {
      this.homeRoom ??= new HomeSoundscape(context, this.homeOutput, this.radioOutput!);
      this.homeRoom.update(frame.home);
    } else if(this.homeRoom) this.homeRoom.pause();
    if (frame.venue && this.enabled && !frame.paused && this.homeOutput && this.radioOutput && typeof context.createMediaElementSource === 'function') {
      this.venueRoom ??= new VenueSoundscape(context, this.homeOutput, this.radioOutput);
      this.venueRoom.update(frame.venue);
    } else this.venueRoom?.pause();
    const dt = clamp(now - (this.lastUpdate || now), 0, .1);
    this.lastUpdate = now;
    const city = listener && this.enabled && !frame.paused && !frame.indoors ? this.city : undefined;
    if (frame.indoors && !this.indoor) this.city?.silence(true);
    this.indoor = !!frame.indoors;
    const thunder = (frame.thunder ?? 0) > .12;
    if (thunder && !this.thunderActive && this.enabled && !frame.paused && this.ambience && !city?.thunder(.6 + (frame.rain ?? .6) * .4)) {
      this.noiseHit(now, 1.9, .25, 150, 'lowpass', this.ambience);
      this.noiseHit(now + .46, 2.3, .16, 88, 'lowpass', this.ambience);
    }
    this.thunderActive = thunder;
    const runningOnFoot = !frame.paused && !frame.inVehicle && !frame.indoors && !frame.swimming && !!frame.walking && !!frame.sprinting;
    if (this.sprintingOnFoot && !frame.walking && !frame.inVehicle && !frame.indoors) city?.footScuff();
    this.sprintingOnFoot = runningOnFoot;
    if (this.flame && now > this.flame.until) this.flame = undefined;
    if (this.spray && now > this.spray.until) this.spray = undefined;
    this.updateWeaponAudio(frame, now);
    this.updateSeekerAudio(frame, now);
    if (this.enabled && !frame.paused && !frame.inVehicle && frame.walking && this.effects && now >= this.nextFootstep) {
      const gait = frame.sneaking ? 'sneak' : frame.sprinting ? 'sprint' : 'walk';
      const snow = frame.snowCover ?? 0;
      if (frame.swimming) {
        this.noiseHit(now, .26, frame.sprinting ? .068 : .042, 1200, 'lowpass', this.effects, .045);
        this.noiseHit(now + .14, .21, .026, 2100, 'bandpass', this.effects, .045);
      } else if (frame.vacation) {
        const jetty = Math.abs(frame.x ?? 0) < 3.5 && (frame.z ?? 0) > 28;
        this.noiseHit(now, jetty ? .075 : .11, frame.sprinting ? .064 : .038, jetty ? 420 : 1450, jetty ? 'lowpass' : 'bandpass', this.effects, .012);
        if (jetty) this.noiseHit(now + .025, .04, .015, 940, 'bandpass', this.effects);
      } else if (frame.indoors) {
        this.noiseHit(now, .087, frame.sprinting ? .077 : .05, 540, 'lowpass', this.effects, .009);
        this.noiseHit(now+.032, .048, .023, 1120, 'bandpass', this.effects);
      } else if (snow > .22 && listener && surfaceAt(listener) !== 'metal' && !city?.ready('foot-snow')) {
        const weight = (frame.sneaking ? .12 : frame.sprinting ? .28 : .21) * snow;
        this.noiseHit(now, .12, weight, 980, 'bandpass', this.effects, .012);
        this.noiseHit(now + .050, .105, weight * .52, 2600, 'lowpass', this.effects, .019);
      } else if (listener && snow <= .22 && onBoardwalk(listener)) {
        const weight = frame.sneaking ? .016 : frame.sprinting ? .064 : .038;
        this.noiseHit(now, .075, weight, 420, 'lowpass', this.effects, .012);
        this.noiseHit(now + .025, .04, weight * .39, 940, 'bandpass', this.effects);
      } else if (!city?.footstep(listener!, gait, frame.puddle, frame.wet, snow)) this.noiseHit(now, .065, frame.sneaking ? .018 : frame.sprinting ? .07 : .045, 650, 'lowpass', this.effects);
      this.nextFootstep = now + (frame.swimming ? frame.sprinting ? .42 : .65 : frame.sneaking ? .53 : frame.sprinting ? .24 : .36);
    }

    const speaking = !!this.opening?.scene || !!this.testimony?.scene || this.racing.speaking;
    this.animalSounds?.update(frame.animals??[],listener??{x:0,z:0},!this.enabled||frame.paused||!!frame.indoors||!listener,
      frame.inVehicle,speaking||!!frame.dialogueBusy,frame.listenerAltitude??0);
    if (frame.helicopters?.length && !this.helicopters && this.effects) this.helicopters = new HelicopterAudio(context, this.effects);
    this.helicopters?.update(frame.helicopters ?? [], listener ?? { x: 0, z: 0 }, frame.listenerAltitude ?? 0,
      !this.enabled || frame.paused || !!frame.indoors, speaking ? .48 : 1 - clamp((frame.radioSpeech ?? 0) * .35, 0, .35));
    if (frame.watercraft?.length && !this.watercraft && this.effects) this.watercraft = new MarineAudio(context, this.effects);
    this.watercraft?.update(frame.watercraft ?? [], listener ?? { x: 0, z: 0 },
      !this.enabled || frame.paused || !!frame.indoors || !!frame.vacation || !listener,
      speaking ? .48 : 1 - clamp((frame.radioSpeech ?? 0) * .35, 0, .35));
    if (frame.rail && !this.rail && this.effects) this.rail = new RailAudio(context, this.effects);
    this.rail?.update(frame.rail, listener ?? { x: 0, z: 0 }, frame.railTime ?? 0,
      !this.enabled || frame.paused || !!frame.indoors || !!frame.vacation || !listener,
      speaking || !!frame.dialogueBusy, frame.listenerAltitude ?? 0);
    this.streetDamageInVehicle = frame.inVehicle;
    this.streetDamageAltitude = frame.listenerAltitude ?? 0;
    this.streetDamageSpeech = speaking || !!frame.dialogueBusy;
    if (frame.streetDamage?.records.length && !this.streetDamage && this.effects)
      this.streetDamage = new StreetDamageAudio(context, this.effects);
    if (this.streetDamage) {
      const damage = frame.streetDamage, catalog = streetPropCatalog(WORLD);
      const sprays = damage?.records.flatMap(record => {
        if (record.brokenAt === null) return [];
        const prop = catalog.get(record.id), age = damage.time - record.brokenAt;
        if (prop?.kind !== 'hydrant' || age < 0 || age >= STREET_HYDRANT_SPRAY_SECONDS) return [];
        return [{ id: record.id, x: prop.x, z: prop.z,
          pressure: Math.min(1, age / .18, (STREET_HYDRANT_SPRAY_SECONDS - age) / 6) }];
      }) ?? [];
      this.streetDamage.update(sprays, listener ?? { x: 0, z: 0 }, damage?.time ?? 0,
        !this.enabled || frame.paused || !!frame.indoors || !!frame.vacation || !listener || !damage,
        frame.inVehicle, this.streetDamageSpeech, frame.listenerAltitude ?? 0);
    }
    const roadVehicle = !frame.helicopter && !frame.marine;
    if (frame.marine && frame.horn && !frame.paused && this.enabled && this.effects && now >= this.nextMarineHorn) {
      this.tone(154, now, .62, .07, 'sine', this.effects, 150);
      this.tone(231, now, .61, .035, 'triangle', this.effects, 225);
      this.nextMarineHorn = now + .9;
    }
    city?.update({
      nightlife: frame.nightlife,
      listener: listener!, listenerAltitude: frame.listenerAltitude ?? 0, inVehicle: frame.inVehicle, vehicleKind: frame.vehicleKind, vehicleBody: frame.vehicleBody, vehicleHealth: frame.vehicleHealth ?? 100,
      engineRevs: frame.engineRevs, engineRunning: roadVehicle && frame.engineRunning, tireSlip: roadVehicle ? frame.tireSlip : 0, engineFamily: frame.engineFamily, driving: roadVehicle ? frame.driving : undefined, emergency: frame.emergency,
      sidewalkDensity: frame.sidewalkDensity, vehicleFire: frame.vehicleFire,
      speed: roadVehicle ? speed : 0, throttle: roadVehicle ? throttle : 0, handbrake: roadVehicle && frame.handbrake, braking: roadVehicle ? frame.braking : 0, puddle: roadVehicle ? frame.puddle : 0, horn: roadVehicle && frame.horn, rain: frame.rain ?? .62, wind: frame.wind ?? .46, wet: frame.wet ?? .9, snowCover: frame.snowCover,
      storm: frame.storm, blizzard: frame.blizzard, gust: frame.gust,
      pursuit: frame.pursuit, patrol: frame.patrol, traffic: frame.traffic ?? [], station: frame.station, radioOn: !!frame.radioOn, speaking,
      flame: this.flame, spray: this.spray, serviceSpray: frame.serviceSpray, panic: frame.panic, musician: frame.musician,
      crowd: frame.crowd, sidewalk: frame.sidewalk, dialogueBusy: frame.dialogueBusy || this.racing.busy,
      authoritativeWildlife: frame.animals !== undefined,
    }, dt);
    // A decoded recording replaces its procedural stand-in; the stand-in stays if a file never arrives.
    const recordedEngine = !!city?.ready(engineFor(frame.vehicleKind, frame.vehicleBody)) || !!city?.engineLayersReady(frame.engineFamily);
    const recordedRoad = !!city?.ready('car-wet-roll');
    const recordedRain = !!city?.ready('wx-street-rain');
    const recordedSiren = !!city?.ready('car-patrol-siren') && !!frame.patrol;
    // Keep the engine and rain under the spoken station. Mission speech takes precedence.
    const radioPresence = clamp((frame.radioSpeech ?? 0) * 2, 0, 1);
    const ambienceGain = frame.vacation ? .62 : frame.indoors ? .085 : speaking ? .40 : .70 * (1 - .31 * radioPresence);
    const vehicleGain = frame.inVehicle && roadVehicle ? (speaking ? .50 : 1 - .40 * radioPresence) : 0;
    if (this.ambience) this.target(this.ambience.gain, ambienceGain, .18);
    if (this.vehicle) this.target(this.vehicle.gain, vehicleGain, .16);
    const revs = frame.engineRevs === undefined ? clamp((speed * 1.65 + throttle * 19) / 110, 0, 1) : clamp(frame.engineRevs, 0, 1);
    const running = frame.engineRunning !== false;
    const misfire = (frame.vehicleHealth ?? 100) < 28 ? .78 + Math.sin(now * 31) * .14 : 1;
    if (this.engineBody) this.target(this.engineBody.frequency, 31 + revs * 118, 0.07);
    if (this.engineHarmonic) this.target(this.engineHarmonic.frequency, 62 + revs * 236, 0.065);
    if (this.engineFilter) this.target(this.engineFilter.frequency, 200 + revs * 900 + throttle * 240, 0.1);
    if (this.engineGain) this.target(this.engineGain.gain, recordedEngine || !running ? 0 : (.075 + throttle * .055 + revs * .025) * misfire, 0.08);
    if (this.roadGain) this.target(this.roadGain.gain, recordedRoad ? 0 : .002 + Math.min(speed, 45) * (.00043 + .00042 * (frame.wet ?? .9)), .15);
    if (this.rainGain) this.target(this.rainGain.gain, recordedRain ? 0 : (frame.rain ?? .62) * .088, .65);
    if (this.windGain) this.target(this.windGain.gain, .010 + (frame.wind ?? .46) * .053, .9);
    // A low pressure bed, a separate stereo gust and granular blowing snow
    // breathe with the visible fronts. Three lazy voices, never one per flake.
    const severe = frame.indoors || frame.vacation ? 0 : clamp(frame.storm ?? 0, 0, 1);
    const whiteout = severe * clamp(frame.blizzard ?? 0, 0, 1);
    const gust = clamp(frame.gust ?? .5, 0, 1), cabin = frame.inVehicle ? .57 : 1;
    if (severe > .01 && this.ambience) {
      this.stormBody ??= this.loopNoise(this.ambience, 0, 190, 'lowpass', .65, -.32);
      this.stormAir ??= this.loopNoise(this.ambience, 0, 1150, 'bandpass', .68, .43);
      this.snowGrain ??= this.loopNoise(this.ambience, 0, 4400, 'highpass', .45, -.55);
    }
    if (this.stormBody) this.target(this.stormBody.gain, severe * (.025 + .057 * gust) * cabin, .48);
    if (this.stormAir) this.target(this.stormAir.gain, severe * (.012 + .049 * gust * gust) * cabin, .26);
    if (this.snowGrain) this.target(this.snowGrain.gain, whiteout * (.008 + .024 * gust) * cabin, .32);
    if (frame.vacation && this.ambience) {
      this.surfGain ??= this.loopNoise(this.ambience, 0, 720, 'lowpass', .7, -.35);
      this.surfFoam ??= this.loopNoise(this.ambience, 0, 1800, 'bandpass', .45, .42);
    }
    const swell = .5 + Math.sin(now * .48) * .32 + Math.sin(now * .19 + 1.4) * .18;
    if (this.surfGain) this.target(this.surfGain.gain, frame.vacation ? .045 + swell * .075 : 0, .75);
    if (this.surfFoam) this.target(this.surfFoam.gain, frame.vacation ? .012 + Math.max(0, swell - .3) * .04 : 0, .9);
    const tireSlip = frame.tireSlip ?? (frame.handbrake && speed > 5 ? Math.min(speed / 35, 1) : 0);
    if (this.tireGain) {
      const slide = (frame.wet ?? .9) >= .38 ? 'car-slip-sustain-wet' : 'car-slip-sustain-dry';
      this.target(this.tireGain.gain, tireSlip > .28 && city?.ready(slide) ? 0 : clamp(tireSlip, 0, 1) * .075, .055);
    }
    this.updateVehicleDamageAudio(frame, now);
    if (frame.vehicleFire && listener && this.enabled && !frame.paused && this.effects && now >= this.nextVehicleCrackle && !city?.ready('car-fire') && !city?.ready('wpn-flame')) {
      const distance = Math.hypot(frame.vehicleFire.x - listener.x, frame.vehicleFire.z - listener.z);
      const level = Math.max(0, 1 - distance / 50) ** 2 * clamp(frame.vehicleFire.intensity, 0, 1);
      this.noiseHit(now, .38, level * .12, 480, 'lowpass', this.effects, .06);
      this.noiseHit(now + .05, .12, level * .055, 2300, 'bandpass', this.effects, .008);
      this.nextVehicleCrackle = now + .3;
    }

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
      const relay={ 'shift-change':'iron-radio','cut-creek':'wvb-civic','soundings':'dead-air','charter-stereo':'saint-fm' } as const;
      const channel=this.radioStation in relay?relay[this.radioStation as keyof typeof relay]:this.radioStation;
      const score = channel in scores ? scores[channel as keyof typeof scores] : undefined;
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

  playStormSignal(parade:boolean):void{
    const ctx=this.context,bus=this.ambience;
    if(!ctx||ctx.state!=='running'||!this.enabled||this.paused||!bus)return;
    const notes=parade?[196,246.94,293.66,246.94]:[587.33,440];
    notes.forEach((pitch,i)=>{const start=ctx.currentTime+i*(parade ? .32 : .45);
      this.tone(pitch,start,parade ? .25 : .37,parade ? .032 : .024,'triangle',bus);
      if(parade)this.tone(pitch/2,start,.24,.017,'sine',bus);
    });
  }
  playPhoneRing(listener:Vec2,source:Vec2=HARBOR_PHONE):void {
    const ctx = this.context;
    if (!ctx || ctx.state !== 'running' || !this.enabled || this.paused || !this.effects) return;
    if (this.city?.play('payphone',0,source,32)) return;
    const level = .055 * Math.max(0, 1 - Math.hypot(listener.x-source.x, listener.z-source.z) / 32);
    for (const offset of [0, .31]) {
      for (const frequency of [440, 480]) this.tone(frequency, ctx.currentTime + offset, .22, level, 'triangle', this.effects);
    }
  }

  /** Municipal work uses the existing recordings, without UI pings or invented dialogue. */
  civicEvent(event: GameEvent): void {
    const entry = CIVIC_FOLEY[event.key];
    if (!entry || event.x === undefined || event.z === undefined || !this.context || this.context.state !== 'running'
      || !this.enabled || this.paused || this.indoor || this.disposed) return;
    this.city?.play(entry.cue, 0, { x: event.x, z: event.z }, entry.reach);
  }

  /** One report per authoritative attack; scatter pellets never multiply the audio. */
  combatEvent(event: GameEvent, listener?: Vec2, equipped?: WeaponId, impactAudible = true, world?: WorldDefinition): void {
    if (event.id === this.lastCombatEventId) return;
    this.lastCombatEventId = event.id;
    // Recorded takes lead when decoded; a damage thump below still layers on body hits.
    // Reload handling is tied to simulation phase, so it stops exactly on holster or cancellation.
    const recorded = event.key !== 'weapon_reload' && !!listener && this.enabled && !this.paused
      && !!this.arsenal?.playCatalog(event, listener, world);
    if (recorded && event.key === 'weapon_fired') {
      if (event.shot && listener && Math.hypot(event.shot.fromX - listener.x, event.shot.fromZ - listener.z) < 2.5)
        this.recordedWeaponMechanism(event.shot.weapon);
      return;
    }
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
      // Recorded shots carry their own surface hits; the procedural stand-in adds them here.
      if (impactAudible && (event.shot.hitKind === 'metal' || event.shot.hitKind === 'concrete') && weapon.effect !== 'burn' && weapon.effect !== 'stun') {
        this.play(event.shot.hitKind === 'metal' ? 'metal-impact' : 'concrete-impact', 0, { x: event.shot.toX, z: event.shot.toZ });
      }
    } else if (event.key === 'weapon_reload') this.play('reload', 0, undefined, { weapon: equipped });
    // Draw and holster are heard from the hand in main.ts, which covers both arsenals.
    else if (event.key === 'weapon_reloaded') this.play('ready', 0, undefined, { weapon: equipped });
    else if (event.key === 'weapon_empty') this.play('empty');
    else if (event.key === 'damage_impact' && event.impact && ['civilian', 'npc', 'player'].includes(event.impact.targetKind)) {
      const impact = event.impact, source = impact.source;
      const contact = at && listener && this.enabled && !this.paused && this.context?.state === 'running'
        && this.city?.personImpact(impact, at, listener);
      if (!contact && source !== 'fire' && source !== 'electric')
        this.play(source === 'melee' ? 'hit' : source === 'firearm' ? 'bullet-hit' : 'body-impact', 0, at, { strength: impact.strength });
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
  /** A page arriving: the pager's own chirp. City notices use 'notice' instead. */
  pagerAlert(): void { this.play('pager'); }
  /** Receiver, keypad, ring and line for a payphone call. Returns seconds until the other end answers. */
  telephone(digits: string, rings: number, answer: TelephoneAnswer, talk: number): number {
    const context = this.context;
    if (!context || context.state !== 'running' || !this.enabled || this.paused || !this.effects || this.disposed) return 1.2;
    return playTelephone(context, this.effects, digits, rings, answer, talk);
  }
  play(cue: AudioCue, delay = 0, at?: Vec2, options: AudioCueOptions = {}): void {
    const context = this.context;
    if (!context || context.state !== 'running' || !this.enabled || this.paused || !this.effects || this.disposed) return;
    const now = context.currentTime + delay;
    const gap = cue === 'impact' || cue === 'body-impact' || cue === 'bullet-hit' ? .12 : cue === 'pager' ? .6 : cue === 'empty' ? .22 : cue === 'explosion' ? .3
      : cue === 'flame' || cue === 'spray' ? .2 : cue === 'electric' ? .14 : cue === 'busted' || cue === 'down' || cue === 'fail' ? 1.5 : .05;
    if (now - (this.lastCue.get(cue) ?? -10) < gap) return;
    this.lastCue.set(cue, now);
    const recorded = RECORDED[cue];
    if (recorded && this.city?.play(recorded, delay, at, REACH[cue])) return;
    this.voiceGroup = cue === 'reload' ? 'reload' : COMBAT_CUES.has(cue) ? 'weapon' : null;
    try { switch (cue) {
      case 'pager':
        for (let i = 0; i < 3; i++) this.tone(1244, now + i * 0.13, 0.075, 0.034, 'square', this.effects);
        break;
      case 'notice':
        this.tone(988, now, .06, .022, 'sine', this.effects);
        this.tone(1319, now + .085, .08, .018, 'sine', this.effects);
        break;
      case 'impact':
        this.noiseHit(now, 0.19, 0.23, 510, 'lowpass', this.effects);
        this.tone(63, now, 0.21, 0.15, 'sine', this.effects, 28);
        break;
      case 'tire-pop': {
        const level = clamp(options.strength ?? 1, 0, 1);
        this.noiseHit(now, .045, .22 * level, 2200, 'highpass', this.effects, .002);
        this.tone(112, now, .16, .16 * level, 'sine', this.effects, 31);
        this.noiseHit(now + .025, .48, .085 * level, 2100, 'bandpass', this.effects, .018);
        break;
      }
      case 'tire-air': {
        const level = clamp(options.strength ?? 1, 0, 1);
        this.noiseHit(now, .62, .055 * level, 3600, 'highpass', this.effects, .035);
        break;
      }
      case 'lamp-break': {
        const level = clamp(options.strength ?? 1, 0, 1);
        this.noiseHit(now, .04, .075 * level, 4900, 'highpass', this.effects, .002);
        this.tone(2850, now + .018, .09, .023 * level, 'sine', this.effects, 1700);
        this.tone(4230, now + .044, .075, .016 * level, 'triangle', this.effects, 2700);
        this.noiseHit(now + .09, .12, .025 * level, 6100, 'bandpass', this.effects);
        break;
      }
      case 'swing':
        this.noiseHit(now, .13, .075, 1450, 'bandpass', this.effects);
        break;
      case 'hit':
        this.noiseHit(now, .095, .13, 790, 'lowpass', this.effects);
        this.tone(102, now, .115, .09, 'sine', this.effects, 48);
        break;
      case 'gunshot':
        this.weaponReport('sidearm', now);
        break;
      case 'automatic':
        this.weaponReport('automatic', now);
        break;
      case 'scattergun':
        this.weaponReport('scattergun', now);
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
      case 'reload': {
        this.cancelReloadAudio();
        this.cancelHandlingAudio();
        const weapon = options.weapon && options.weapon !== 'unarmed' ? options.weapon : 'sidearm';
        this.reloadAudio = { weapon, progress: 0 };
        this.noiseHit(now, .09, .035, 1200, 'bandpass', this.effects);
        this.mechanism(now + .018, weapon === 'scattergun' ? 410 : 720, .035);
        break;
      }
      case 'ready':
        this.cancelReloadAudio();
        this.mechanism(now, options.weapon === 'scattergun' ? 340 : options.weapon === 'automatic' ? 570 : 760, .04);
        break;
      case 'draw':
      case 'holster':
        this.cancelReloadAudio();
        this.cancelHandlingAudio();
        this.noiseHit(now, .075, .026, 1150, 'bandpass', this.effects);
        if (cue === 'draw') this.mechanism(now + .04, 530, .024);
        break;
      case 'empty':
        this.noiseHit(now, .025, .04, 2200, 'bandpass', this.effects);
        this.tone(440, now, .035, .025, 'triangle', this.effects, 240);
        break;
      case 'body-impact':
      case 'bullet-hit':
        { const strength = .45 + clamp(options.strength ?? .8, 0, 1) * .55;
          this.noiseHit(now, .045, .085 * strength, 1350, 'bandpass', this.effects);
          this.noiseHit(now + .008, .14, .10 * strength, 480, 'lowpass', this.effects);
          this.tone(92, now, .15, .095 * strength, 'sine', this.effects, 38); }
        break;
      case 'yard-latch':
        this.noiseHit(now, .048, .071, 1950, 'bandpass', this.effects);
        this.tone(560, now, .105, .052, 'triangle', this.effects, 313);
        this.tone(920, now + .035, .07, .022, 'sine', this.effects, 480);
        break;
      case 'yard-land':
        this.noiseHit(now, .12, .11, 780, 'lowpass', this.effects);
        this.tone(103, now, PALLET_LANDING_SECONDS, .1, 'sine', this.effects, 47);
        this.noiseHit(now + .055, .074, .053, 1650, 'bandpass', this.effects);
        break;
      case 'metal-impact':
        this.noiseHit(now, .035, .085, 3600, 'highpass', this.effects);
        this.tone(1640 + this.randomTransient() * 240, now + .006, .085, .027, 'triangle', this.effects, 960);
        this.noiseHit(now + .012, .095, .032, 1120, 'bandpass', this.effects);
        break;
      case 'concrete-impact':
        this.noiseHit(now, .045, .085, 2150, 'bandpass', this.effects);
        this.noiseHit(now + .012, .12, .045, 720, 'lowpass', this.effects);
        break;
      case 'explosion': {
        const strength = clamp(options.strength ?? 1, .03, 1);
        this.noiseHit(now, .24, .22 * strength, 1500, 'lowpass', this.effects);
        this.noiseHit(now + .04, .68, .13 * strength, 280, 'lowpass', this.effects);
        this.tone(72, now, .65, .16 * strength, 'sine', this.effects, 24);
        break;
      }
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
      case 'bike-mount':
        this.noiseHit(now, .09, .09, 900, 'bandpass', this.effects);
        break;
      case 'wreck':
        this.noiseHit(now, .5, .26, 700, 'lowpass', this.effects);
        this.tone(55, now, .6, .16, 'sine', this.effects, 30);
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
    } } finally { this.voiceGroup = null; }
  }
  /** Three struck outdoor bells. The recorded player sequence uses these same pitches. */
  rareBell(note: number, origin: Vec2, listener: Vec2): void {
    const context = this.context;
    if (!context || context.state !== 'running' || !this.effects || !this.enabled || this.paused || this.disposed) return;
    const distance = Math.hypot(origin.x - listener.x, origin.z - listener.z);
    if (distance > 100) return;
    const frequency = [392, 493.88, 587.33][Math.abs(Math.round(note)) % 3], now = context.currentTime;
    const gain = context.createGain(), pan = context.createStereoPanner();
    gain.gain.value = .8 * Math.max(0, 1 - distance / 100);
    pan.pan.value = Math.max(-.85, Math.min(.85, (origin.x - listener.x) / 35));
    gain.connect(pan); pan.connect(this.effects);
    this.tone(frequency, now, 2.6, .08, 'sine', gain);
    this.tone(frequency * 2.76, now, 1.4, .025, 'sine', gain);
    this.tone(frequency * 4.1, now, .65, .012, 'sine', gain);
    setTimeout(() => { gain.disconnect(); pan.disconnect(); }, 3200);
  }

  /** Each report has a transient, body, outdoor tail and quiet mechanical detail. */
  private weaponReport(weapon: keyof typeof WEAPON_SOUND, at: number): void {
    const destination = this.effects!, profile = WEAPON_SOUND[weapon];
    const pitch = .955 + this.randomTransient() * .09;
    const level = .975 + this.randomTransient() * .05;
    this.noiseHit(at, weapon === 'scattergun' ? .052 : .035, profile.attack * level, profile.crack * pitch, 'highpass', destination, .0015);
    this.tone(profile.body * pitch, at, weapon === 'scattergun' ? .20 : .105, profile.bass * level, 'sine', destination, profile.end);
    this.noiseHit(at + .009, profile.length, profile.tailLevel, profile.tail * pitch, 'lowpass', destination);
    // A single dark reflection gives space without a ringing, looping delay line.
    this.noiseHit(at + .062, profile.length * .8, profile.tailLevel * .30, profile.tail * .78, 'bandpass', destination, .012);
    const previousGroup = this.voiceGroup;
    this.voiceGroup = 'handling';
    try {
      if (weapon === 'scattergun') {
        this.mechanism(at + .24, 420, .041);
        this.mechanism(at + .45, 590, .048);
      } else this.mechanism(at + (weapon === 'automatic' ? .078 : .108), weapon === 'automatic' ? 830 : 1050, .021);
    } finally { this.voiceGroup = previousGroup; }
    // Casing accents are intentionally below the report: texture, not a chime on every shot.
    const casingAt = at + profile.casing + this.randomTransient() * .035;
    if (weapon === 'scattergun') {
      this.noiseHit(casingAt, .045, .018, 1600, 'bandpass', destination);
    } else {
      this.tone(2200 + this.randomTransient() * 650, casingAt, .033, .009, 'sine', destination, 1750);
      this.noiseHit(casingAt + .024, .025, .012, 2900, 'highpass', destination);
    }
  }

  private mechanism(at: number, frequency: number, level: number): void {
    this.noiseHit(at, .038, level, frequency * 2.4, 'bandpass', this.effects!);
    this.tone(frequency, at + .004, .035, level * .36, 'triangle', this.effects!, frequency * .58);
  }

  private updateWeaponAudio(frame: AudioFrame, now: number): void {
    const combat = frame.combat;
    const street = frame.arsenal && frame.arsenal.equipped !== 'unarmed' ? frame.arsenal : undefined;
    const streetId = street?.equipped !== 'unarmed' ? street?.equipped : undefined;
    const catalogId = !street && combat?.reloadWeapon && combat.reloadWeapon === combat.equipped ? combat.reloadWeapon : undefined;
    const weapon = streetId ?? catalogId;
    const remaining = street ? street.reloadLeft : combat?.reloadTimer ?? 0;
    if (!weapon || remaining <= 0 || frame.paused || !this.enabled || frame.inVehicle && (!streetId || !STREET_WEAPONS[streetId].oneHanded)) {
      this.cancelReloadAudio(); return;
    }
    const duration = streetId ? STREET_WEAPONS[streetId].refill : WEAPONS[catalogId!].reloadTime;
    const mechanism = streetId ? arsenalWeaponMechanism(streetId) : weaponMechanism(catalogId!);
    const progress = clamp(1 - remaining / Math.max(.01, duration), 0, 1);
    const same = this.reloadAudio?.weapon === weapon && !!this.reloadAudio?.street === !!street;
    const previous = same ? this.reloadAudio!.progress : progress;
    this.reloadAudio = { weapon, progress, street: !!street };
    // Resuming, restoring or jumping a frame never catches up a queue of old handling sounds.
    if (progress < previous || progress - previous > .3) return;
    const phases = reloadMilestones(mechanism);
    let crossed = -1;
    for (let index = 0; index < phases.length; index++) if (previous < phases[index] && progress >= phases[index]) crossed = index;
    if (crossed < 0 || progress - phases[crossed] > .12) return;
    this.voiceGroup = 'reload';
    try {
      if (mechanism === 'pump' && crossed < 3) {
        this.noiseHit(now, .07, .025, 950, 'bandpass', this.effects!);
        this.mechanism(now + .018, 620 + crossed * 60, .04);
      } else if (mechanism === 'launcher' || mechanism === 'rotary') {
        this.mechanism(now, crossed === 0 ? 280 : crossed === 1 ? 180 : 460, crossed === 1 ? .055 : .038);
        this.noiseHit(now + .015, crossed === 1 ? .12 : .06, .028, crossed === 1 ? 620 : 1450, 'bandpass', this.effects!);
      } else if (mechanism === 'cell' || mechanism === 'field') {
        this.mechanism(now, crossed === 1 ? 310 : 690, .035);
        if (crossed === phases.length - 1) this.tone(190, now + .02, .13, .018, 'sine', this.effects!, mechanism === 'field' ? 380 : 620);
      } else if (mechanism === 'revolver' || mechanism === 'break') {
        this.mechanism(now, crossed === 0 ? 640 : crossed === 1 ? 1150 : 380, .04);
        if (crossed === 1) this.mechanism(now + .045, mechanism === 'revolver' ? 1680 : 860, .026);
      } else if (crossed === phases.length - 1) {
        this.noiseHit(now, .07, .041, 1450, 'bandpass', this.effects!);
        this.mechanism(now + .075, weapon === 'scattergun' ? 420 : 790, .06);
      } else if (crossed === 0) {
        this.mechanism(now, weapon === 'automatic' ? 510 : 810, .034);
        this.noiseHit(now + .025, .08, .02, 1350, 'bandpass', this.effects!);
      } else {
        this.noiseHit(now, .045, .058, 1150, 'bandpass', this.effects!);
        this.tone(weapon === 'automatic' ? 235 : 360, now, .055, .027, 'triangle', this.effects!, 150);
      }
    } finally { this.voiceGroup = null; }
  }

  /** Recorded reports get a quiet, family-specific mechanical tail from the same bounded voice pool. */
  private recordedWeaponMechanism(weapon: FirearmId): void {
    if (!this.context || !this.effects || !this.enabled || this.paused) return;
    const now = this.context.currentTime, mechanism = weaponMechanism(weapon);
    this.voiceGroup = 'handling';
    try {
      if (mechanism === 'pump') {
        this.mechanism(now + .20, 430, .023); this.mechanism(now + .42, 620, .028);
      } else if (WEAPONS[weapon].category === 'precision' && WEAPONS[weapon].interval >= .9) {
        this.mechanism(now + .26, 550, .023); this.mechanism(now + .52, 790, .025);
      } else if (mechanism === 'revolver') this.mechanism(now + .12, 1250, .017);
      else if (mechanism === 'slide' || mechanism === 'bolt') this.mechanism(now + .06, mechanism === 'slide' ? 980 : 680, .012);
    } finally { this.voiceGroup = null; }
  }

  /** Acquisition chirps follow progress, never wall-clock catch-up or a paused aim. */
  private updateSeekerAudio(frame: AudioFrame, now: number): void {
    const lock = frame.weaponLock;
    if (!lock?.targetId || frame.paused || frame.inVehicle || !this.enabled || !this.effects) { this.seekerAudio = null; return; }
    const stage = Math.floor(clamp(lock.progress, 0, 1) * 5), previous = this.seekerAudio;
    this.seekerAudio = { targetId: lock.targetId, stage, locked: lock.locked, occluded: lock.occluded };
    if (!previous || previous.targetId !== lock.targetId) return;
    this.voiceGroup = 'weapon';
    try {
      if (lock.occluded && !previous.occluded) this.tone(510, now, .09, .019, 'triangle', this.effects, 280);
      else if (lock.locked && !previous.locked) {
        this.tone(1175, now, .075, .026, 'sine', this.effects);
        this.tone(1568, now + .09, .12, .021, 'sine', this.effects);
      } else if (!lock.locked && !lock.occluded && stage > previous.stage && stage - previous.stage <= 2)
        this.tone(640 + stage * 110, now, .037, .019, 'sine', this.effects);
    } finally { this.voiceGroup = null; }
  }

  private randomTransient(): number {
    let value = this.transientSeed;
    value ^= value << 13; value ^= value >>> 17; value ^= value << 5;
    this.transientSeed = value >>> 0;
    return this.transientSeed / 0x100000000;
  }

  private cancelReloadAudio(): void {
    for (const source of this.reloadVoices) this.stopVoice(source);
    this.reloadAudio = null;
  }

  private cancelHandlingAudio(): void {
    for (const source of this.handlingVoices) this.stopVoice(source);
  }

  private clearCombatAudio(): void {
    this.lastCombatEventId = -1;
    for (const source of this.combatVoices) this.stopVoice(source);
    this.reloadAudio = null;
    this.seekerAudio = null;
  }

  private stopVoice(source: AudioScheduledSourceNode): void {
    try { source.stop(); } catch { /* Already stopped or never started. */ }
    this.voiceCleanup.get(source)?.();
  }

  private trackVoice(source: AudioScheduledSourceNode, dependencies: AudioNode[]): void {
    this.voices.add(source);
    if (this.voiceGroup) this.combatVoices.add(source);
    if (this.voiceGroup === 'reload') this.reloadVoices.add(source);
    if (this.voiceGroup === 'handling') this.handlingVoices.add(source);
    const cleanup = () => {
      if (!this.voices.delete(source)) return;
      source.disconnect();
      for (const node of dependencies) node.disconnect();
      this.combatVoices.delete(source);
      this.reloadVoices.delete(source);
      this.handlingVoices.delete(source);
      this.voiceCleanup.delete(source);
    };
    this.voiceCleanup.set(source, cleanup);
    source.onended = cleanup;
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

  /** The shop uses the interface bus: its counter remains audible while the street is paused. */
  store(cue: 'door' | 'purchase' | 'equip' | 'decline'): void {
    const context = this.context, bus = this.interface;
    if (!context || context.state !== 'running' || !this.enabled || !bus || this.disposed) return;
    const now = context.currentTime;
    if (cue === 'door') {
      this.tone(1046.5, now, .12, .025, 'sine', bus);
      this.tone(783.99, now + .13, .18, .021, 'sine', bus);
    } else if (cue === 'purchase') {
      this.tone(190, now, .035, .025, 'triangle', bus, 90);
      this.tone(1046.5, now + .045, .08, .025, 'sine', bus);
      this.tone(1567.98, now + .12, .14, .018, 'sine', bus);
    } else if (cue === 'equip') {
      this.tone(240, now, .045, .035, 'triangle', bus, 90);
      this.tone(540, now + .065, .045, .018, 'triangle', bus, 290);
    } else {
      this.tone(180, now, .09, .024, 'triangle', bus, 145);
      this.tone(145, now + .115, .09, .018, 'triangle', bus, 120);
    }
  }

  streetFoley(cue: CityFoley, delay = 0, at?: Vec2): boolean {
    return this.enabled && !this.paused && this.context?.state === 'running'
      ? this.city?.play(cue, delay, at) ?? false : false;
  }

  vehicleDoor(entering: boolean, family?: EngineFamily, alreadyRunning = false, body?: VehicleBody, at?: Vec2): void {
    if (body === 'watercraft') {
      if (!this.enabled || this.paused || this.disposed || this.context?.state !== 'running' || !this.effects) return;
      const now = this.context.currentTime;
      this.noiseHit(now, .16, .055, 440, 'lowpass', this.effects, .014);
      this.tone(125, now + .025, .16, .025, 'triangle', this.effects, 70);
      this.noiseHit(now + .09, .24, .035, 1700, 'bandpass', this.effects, .035);
      return;
    }
    const door = body === 'bus' ? 'door-bus' : body === 'van' || body === 'minibus' ? 'door-van' : 'door-open';
    const special = door !== 'door-open' && this.streetFoley(door, 0, at);
    if (!special) {
      this.streetFoley('door-open', 0, at);
      this.play('door', .28, at);
    }
    if (entering && body !== 'bus') this.streetFoley('seat-belt', special ? .66 : .43);
    if (entering && !alreadyRunning && body !== 'helicopter') {
      const starter = family === 'compact' ? 'start-compact' : family === 'fleet-sedan' ? 'start-fleet-sedan'
        : family === 'delivery-diesel' || family === 'heavy-diesel' ? 'start-delivery-diesel' : undefined;
      const delay = special ? .83 : .53;
      if (!starter || !this.streetFoley(starter, delay)) this.play('ignition', delay);
    }
  }

  vehicleShutdown(family: EngineFamily, at?: Vec2): void {
    this.streetFoley(family === 'delivery-diesel' || family === 'heavy-diesel' ? 'shutdown-diesel' : 'shutdown-petrol', .05, at);
  }

  /** Nearby traffic uses authoritative receipts; the occupied car uses its state below. */
  vehicleDamageEvent(event: GameEvent, listener: Vec2, drivenVehicleId?: string | null): void {
    if (!event.key.startsWith('vehicle_tire_') || event.id === this.lastVehicleDamageEvent) return;
    this.lastVehicleDamageEvent = event.id;
    if (event.ref === drivenVehicleId || event.x === undefined || event.z === undefined) return;
    const distance = Math.hypot(event.x - listener.x, event.z - listener.z);
    const strength = clamp(1 - distance / 46, 0, 1) ** 2;
    if (strength < .015) return;
    if (event.key === 'vehicle_tire_blowout') this.play('tire-pop', distance / 343, { x: event.x, z: event.z }, { strength });
    else if (event.key === 'vehicle_tire_puncture') this.play('tire-air', distance / 343, { x: event.x, z: event.z }, { strength });
  }

  private updateVehicleDamageAudio(frame: AudioFrame, now: number): void {
    const damage = frame.vehicleDamage;
    const audible = this.enabled && !frame.paused && frame.inVehicle && !frame.helicopter && !frame.marine && !frame.indoors;
    const previous = this.vehicleDamageAudio;
    // Never replay a puncture when entering an already damaged car or restoring a save.
    const continuous = audible && damage && previous?.id === damage.id
      && damage.time >= previous.time && damage.time - previous.time < .5;
    if (continuous) {
      if (damage.blownMask & ~previous.blownMask) this.play('tire-pop');
      else if (damage.puncturedMask & ~previous.puncturedMask) this.play('tire-air');
      if (damage.lampMask & ~previous.lampMask) this.play('lamp-break');
    }
    this.vehicleDamageAudio = damage && audible ? { id: damage.id, time: damage.time,
      puncturedMask: damage.puncturedMask, blownMask: damage.blownMask, lampMask: damage.lampMask } : undefined;
    const flap = audible ? clamp(damage?.tireFlap ?? 0, 0, 1) : 0;
    const hz = audible ? clamp(damage?.wheelHz ?? 0, 0, 24) : 0;
    const surface = frame.x !== undefined && frame.z !== undefined ? surfaceAt({ x: frame.x, z: frame.z }) : 'asphalt';
    const scrape = audible ? clamp(damage?.rimScrape ?? 0, 0, 1)
      * (surface === 'gravel' ? .18 : 1) * (1 - clamp(frame.wet ?? 0, 0, 1) * .28) : 0;
    if (this.vehicle && scrape > .01 && !this.rimGrindGain) {
      // Two continuous voices for the whole occupied car, irrespective of failed wheel count.
      this.rimGrindGain = this.loopNoise(this.vehicle, 0, 2300, 'bandpass', 1.2);
      this.rimRingGain = this.keep(this.context!.createGain()); this.rimRingGain.gain.value = 0;
      this.rimRingGain.connect(this.vehicle);
      this.rimRing = this.loopTone('triangle', 710, this.rimRingGain, 1);
    }
    if (this.rimGrindGain) this.target(this.rimGrindGain.gain, scrape * .075, .065);
    if (this.rimRingGain) this.target(this.rimRingGain.gain, scrape * (.012 + .004 * Math.sin(now * 17)), .035);
    if (this.rimRing) this.target(this.rimRing.frequency, 520 + hz * 29 + Math.sin(now * 23) * 35, .035);
    if (flap > .015 && hz > .35 && this.vehicle && now >= this.nextTireFlap) {
      // A flattened carcass strikes once per revolution; no catch-up burst after a stalled frame.
      this.noiseHit(now, .048, flap * .065, 540, 'lowpass', this.vehicle, .002);
      this.tone(91 + hz * 2, now, .065, flap * .032, 'triangle', this.vehicle, 43);
      this.nextTireFlap = now + 1 / clamp(hz, .6, 16);
    } else if (flap <= .015) this.nextTireFlap = now;
  }

  /** Fresh material contacts are separate from generic car/body collision audio. */
  streetDamageEvent(event: GameEvent, listener: Vec2, world: WorldDefinition = WORLD): void {
    const context = this.context;
    if (!context || context.state !== 'running' || !this.effects || !this.enabled || this.paused || this.indoor || this.disposed
      || !event.ref || event.key !== 'street_prop_hit' && event.key !== 'street_prop_broken') return;
    const prop = streetPropDefinition(world, event.ref);
    if (!prop) return;
    this.streetDamage ??= new StreetDamageAudio(context, this.effects);
    this.streetDamage.impact(event.ref, prop.kind, prop, listener, event.value ?? .5, event.key === 'street_prop_broken',
      this.streetDamageInVehicle, this.streetDamageSpeech, this.streetDamageAltitude);
  }

  /** Collision feedback scaled by the simulation impulse. */
  collision(impulse: number, at: Vec2, scrape = false, surface?: VehicleCollisionSurface): void {
    const context = this.context;
    if (!context || context.state !== 'running' || !this.enabled || this.paused || this.disposed) return;
    const now = context.currentTime;
    if (now - (this.lastCue.get('impact') ?? -10) < .16) return;
    if (this.city?.collision(impulse, at, scrape, surface)) { this.lastCue.set('impact', now); return; }
    this.play('impact');
  }

  playWeapon(fx: WeaponEffect, origin: Vec2, listener: Vec2, world?: WorldDefinition): void {
    const context = this.context, bus = this.effects;
    if (context?.state !== 'running' || !bus || !this.enabled || this.paused || this.disposed) return;
    if (fx.kind === 'reload') {
      this.cancelReloadAudio();
      this.cancelHandlingAudio();
      this.reloadAudio = { weapon: fx.weapon, street: true, progress: 0 };
      this.voiceGroup = 'reload';
      try { this.mechanism(context.currentTime, 600, .03); }
      finally { this.voiceGroup = null; }
      return;
    }
    if (this.arsenal?.play(fx, origin, listener, world)) return;
    const blast = fx.kind === 'blast';
    const level = fx.kind === 'shot' ? .27 : blast ? .42 : .075;
    this.noiseHit(context.currentTime, blast ? .27 : .06, level, blast ? 480 : 1800, 'lowpass', bus);
  }

  /** Terminal cleanup, including voices that were scheduled but not yet played. */
  dispose(): void {
    // A failed audio device can leave an unattached caption-only replacement.
    this.racing.dispose();
    if (this.disposed) return;
    this.disposed = true;
    this.theme?.dispose();
    this.opening?.dispose();
    this.testimony?.dispose();
    this.homeRoom?.dispose(); this.venueRoom?.dispose(); this.homeFoley?.dispose();
    this.arsenal?.dispose();
    this.city?.dispose();
    this.animalSounds?.dispose();
    this.helicopters?.dispose();
    this.helicopters = undefined;
    this.watercraft?.dispose();
    this.watercraft = undefined;
    this.rail?.dispose(); this.rail = undefined;
    this.streetDamage?.dispose(); this.streetDamage = undefined;
    for (const source of this.voices) this.stopVoice(source);
    for (const source of this.continuous) {
      try { source.stop(); } catch { /* Already stopped. */ }
      source.disconnect();
    }
    for (const node of this.nodes) node.disconnect();
    this.continuous.clear();
    this.voices.clear();
    this.combatVoices.clear();
    this.reloadVoices.clear();
    this.handlingVoices.clear();
    this.voiceCleanup.clear();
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
    limiter.connect(this.master); this.homeOutput=limiter;
    const review=import.meta.env?.DEV && ['localhost','127.0.0.1'].includes(location.hostname) && new URLSearchParams(location.search).get('review')==='high-water-mix';
    const regionalMix=import.meta.env?.DEV && ['localhost','127.0.0.1'].includes(location.hostname) && ['act-v','act-vi','finale','early-leads'].includes(new URLSearchParams(location.search).get('mix')??'');
    const dialogueBus=review||regionalMix?this.keep(context.createGain()):limiter;
    if(review||regionalMix)dialogueBus.connect(limiter);
    this.opening = new OpeningVoicePlayer(context, dialogueBus);
    this.opening.setPaused(this.paused);
    this.racing.attach(context, limiter);
    const microphone = this.keep(context.createGain());
    microphone.gain.value = 1;
    microphone.connect(limiter);
    this.testimony = new OpeningVoicePlayer(context, microphone, false);
    this.master.connect(context.destination);

    this.ambience = this.keep(context.createGain());
    this.ambience.gain.value = 0.7;
    this.ambience.connect(limiter);
    this.vehicle = this.keep(context.createGain());
    this.vehicle.gain.value = 0;
    this.vehicle.connect(limiter);
    if(import.meta.env?.DEV)void import('../scripts/regional-review/mix').then(m=>{m.observeRegionalMix(context,'engine',this.vehicle!);m.observeRegionalMix(context,'street',this.ambience!);m.observeRegionalMix(context,'master',this.master!);});
    if(regionalMix)void import('../scripts/regional-review/act-v-mix').then(m=>m.installActMix(context,dialogueBus,this.vehicle!,this.ambience!,()=>this.opening?.scene));
    if(review){const nodes={voice:dialogueBus,engine:this.vehicle,street:this.ambience,mix:this.master};
      void import('../scripts/high-water-qa/mix').then(({installMixReview})=>installMixReview(context,nodes));}
    this.effects = this.keep(context.createGain());
    this.effects.gain.value = 0.7;
    // Control rapid-fire/impact overlap before it reaches the shared mix, preserving dialogue and radio headroom.
    const effectsLimiter = this.keep(context.createDynamicsCompressor());
    effectsLimiter.threshold.value = -12;
    effectsLimiter.knee.value = 12;
    effectsLimiter.ratio.value = 5;
    effectsLimiter.attack.value = .002;
    effectsLimiter.release.value = .12;
    this.effects.connect(effectsLimiter);
    effectsLimiter.connect(limiter);
    this.interface = this.keep(context.createGain());
    this.interface.gain.value = 0;
    this.interface.connect(context.destination);
    this.theme = new ThemeScore(context, limiter, this.interface);
    this.theme.setEnabled(this.enabled);
    this.theme.setPaused(this.paused);
    this.music = this.keep(context.createGain());
    this.music.gain.value = this.musicVolume;
    this.radioFilter = this.keep(context.createBiquadFilter());
    this.radioFilter.type = 'lowpass';
    this.radioFilter.frequency.value = this.radioStation === 'wvb-civic' ? 5100 : 11500;
    this.music.connect(this.radioFilter);
    this.radioOutput = this.keep(context.createGain());
    this.radioOutput.gain.value = this.scorePlaying ? 0 : 1;
    this.radioFilter.connect(this.radioOutput).connect(limiter);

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
    if (this.voices.size >= AUDIO_TRANSIENT_LIMIT) return;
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
    this.trackVoice(oscillator, [gain]);
    oscillator.start(at);
    oscillator.stop(at + duration + 0.025);
  }

  private noiseHit(at: number, duration: number, level: number, frequency: number, type: BiquadFilterType, destination: AudioNode, attack = .004): void {
    const context = this.context!;
    if (this.voices.size >= AUDIO_TRANSIENT_LIMIT) return;
    const source = context.createBufferSource();
    source.buffer = this.noiseBuffer;
    const filter = context.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(level, at + Math.min(attack, duration * .3));
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    this.trackVoice(source, [filter, gain]);
    source.start(at, this.randomTransient() * 2.8);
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
