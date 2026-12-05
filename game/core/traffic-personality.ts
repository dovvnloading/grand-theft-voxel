import { countyCruiseSpeed } from './county-vehicles';
import type { GameState, Vec2, VehicleState } from './types';

export type TrafficPersonality = 'cautious' | 'relaxed' | 'commuter' | 'assertive' | 'hothead' | 'professional';
export type TrafficMood = 'calm' | 'irritated' | 'retaliating' | 'fleeing' | 'cooling';
export type TrafficProvocationKind = 'collision' | 'horn' | 'cutoff' | 'weapon';

/** A temperament is stable for this driver. Distances are metres and times seconds. */
export interface TrafficProfile {
  kind: TrafficPersonality;
  speedFactor: number;
  headway: number;
  minGap: number;
  /** Available accelerator fraction, independent of the vehicle's actual power. */
  acceleration: number;
  /** Comfortable deceleration in metres per second squared. */
  comfortableBrake: number;
  cornering: number;
  reactionTime: number;
  patience: number;
  temper: number;
  courage: number;
}

export interface TrafficDriverState {
  /** Admission granted only when an authored race hands its driver back to traffic. */
  raceDeparture?: boolean;
  profile: TrafficProfile;
  mood: TrafficMood;
  anger: number;
  fear: number;
  offenderId: string | null;
  lastKnown?: Vec2;
  lastSeenAt: number;
  moodUntil: number;
  /** An encounter has a fixed end; repeated contact cannot renew a pursuit forever. */
  episodeUntil: number;
  cooldownUntil: number;
  hornUntil: number;
  hornAfter: number;
  hornSerial: number;
  provokedAfter: Record<TrafficProvocationKind, number>;
  lastTemperAt: number;
  /** Controller-owned diagnostics also describe what the driver is actually doing. */
  behavior?: 'cruise' | 'following' | 'yielding' | 'passing' | 'recovering' | 'pursuing' | 'fleeing';
  desiredSpeed?: number;
  blockedBy?: string;
  controlId?: string;
  controlReason?: import('./traffic-controls').TrafficControlReason;
}

export interface TrafficProvocation {
  kind: TrafficProvocationKind;
  offenderId: string;
  /** Normalized seriousness of the incident, from zero to one. */
  severity: number;
  /** The observed source position; drivers never discover a target through this API. */
  at?: Vec2;
}

const clamp = (n: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, n));

const PROFILES: readonly (TrafficProfile & { weight: number })[] = [
  { kind: 'cautious', weight: 19, speedFactor: .84, headway: 1.95, minGap: 2.4,
    acceleration: .56, comfortableBrake: 3.2, cornering: .80, reactionTime: .27, patience: 10, temper: .14, courage: .24 },
  { kind: 'relaxed', weight: 18, speedFactor: .91, headway: 1.65, minGap: 2.1,
    acceleration: .59, comfortableBrake: 3.4, cornering: .91, reactionTime: .34, patience: 11, temper: .20, courage: .33 },
  { kind: 'commuter', weight: 28, speedFactor: 1, headway: 1.35, minGap: 1.8,
    acceleration: .73, comfortableBrake: 4.1, cornering: 1, reactionTime: .23, patience: 6.6, temper: .38, courage: .51 },
  { kind: 'assertive', weight: 15, speedFactor: 1.13, headway: 1.03, minGap: 1.4,
    acceleration: .86, comfortableBrake: 4.9, cornering: 1.10, reactionTime: .18, patience: 3.4, temper: .63, courage: .73 },
  { kind: 'hothead', weight: 9, speedFactor: 1.24, headway: .85, minGap: 1.15,
    acceleration: .95, comfortableBrake: 5.5, cornering: 1.16, reactionTime: .17, patience: 2.3, temper: .91, courage: .85 },
  { kind: 'professional', weight: 11, speedFactor: .96, headway: 1.85, minGap: 2.2,
    acceleration: .66, comfortableBrake: 3.8, cornering: .85, reactionTime: .21, patience: 8.5, temper: .23, courage: .62 },
];

/** Separate hashed channels avoid changing fleet selection or any campaign random stream. */
function driverSample(seed: number, id: string, channel: number): number {
  let hash = (2166136261 ^ seed ^ Math.imul(channel + 1, 0x9e3779b9)) >>> 0;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 16777619) >>> 0;
  hash ^= hash >>> 16; hash = Math.imul(hash, 0x7feb352d);
  hash ^= hash >>> 15; hash = Math.imul(hash, 0x846ca68b);
  return ((hash ^ hash >>> 16) >>> 0) / 4294967296;
}

function profileFor(seed: number, id: string): TrafficProfile {
  let roll = driverSample(seed, id, 0) * 100;
  const base = PROFILES.find(profile => (roll -= profile.weight) < 0) ?? PROFILES[PROFILES.length - 1];
  const vary = (value: number, spread: number, channel: number) => value + (driverSample(seed, id, channel) * 2 - 1) * spread;
  return {
    kind: base.kind,
    speedFactor: vary(base.speedFactor, .055, 1),
    headway: vary(base.headway, .13, 2),
    minGap: vary(base.minGap, .18, 3),
    acceleration: clamp(vary(base.acceleration, .05, 4), .4, 1),
    comfortableBrake: vary(base.comfortableBrake, .3, 5),
    cornering: vary(base.cornering, .04, 6),
    reactionTime: vary(base.reactionTime, .035, 7),
    patience: vary(base.patience, .8, 8),
    temper: clamp(vary(base.temper, .06, 9)),
    courage: clamp(vary(base.courage, .06, 10)),
  };
}

/** Authored escapes and ambulance arrivals share a driver tag, but not civilian free will. */
export function isAmbientTrafficDriver(car: VehicleState): boolean {
  return car.driver === 'traffic' && car.role === 'traffic'
    && (/^traffic-\d+$/.test(car.id) || countyCruiseSpeed(car.id) !== undefined
      || car.traffic?.raceDeparture === true && /^street-race-\d+-[a-z0-9]+-(switch|dime|fuse)$/.test(car.id));
}

export function ensureTrafficDriver(s: GameState, car: VehicleState): TrafficDriverState {
  return car.traffic ??= {
    profile: profileFor(s.seed, car.id), mood: 'calm', anger: 0, fear: 0,
    offenderId: null, lastSeenAt: -1, moodUntil: 0, episodeUntil: 0, cooldownUntil: 0,
    hornUntil: 0, hornAfter: 0, hornSerial: 0,
    provokedAfter: { collision: 0, horn: 0, cutoff: 0, weapon: 0 }, lastTemperAt: s.time,
  };
}

function forgetOffender(driver: TrafficDriverState): void {
  driver.offenderId = null;
  driver.lastKnown = undefined;
  driver.lastSeenAt = -1;
}

function coolDown(driver: TrafficDriverState, at: number): void {
  driver.mood = 'cooling';
  driver.moodUntil = at + 5 + driver.profile.patience * .3;
  driver.cooldownUntil = Math.max(driver.cooldownUntil, at + 14 + driver.profile.patience);
  driver.episodeUntil = 0;
  driver.anger = Math.min(driver.anger, .34);
  forgetOffender(driver);
}

/** Expiry uses game time so a sleeping/stopped driver cannot carry an immortal grudge. */
export function tickTrafficTemper(s: GameState, car: VehicleState, _dt: number): TrafficDriverState {
  const driver = ensureTrafficDriver(s, car), now = s.time;
  const elapsed = clamp(now - driver.lastTemperAt, 0, 180);
  driver.lastTemperAt = now;
  if (!isAmbientTrafficDriver(car) || car.health <= 0 || car.damage?.burning) {
    driver.mood = 'calm'; driver.anger = driver.fear = 0;
    driver.moodUntil = driver.episodeUntil = driver.hornUntil = 0;
    forgetOffender(driver);
    return driver;
  }
  driver.anger = Math.max(0, driver.anger - elapsed * (driver.mood === 'cooling' ? .085 : driver.mood === 'retaliating' ? .012 : .028));
  driver.fear = Math.max(0, driver.fear - elapsed * (driver.mood === 'cooling' ? .10 : .045));
  if (driver.episodeUntil > 0 && now >= driver.episodeUntil) coolDown(driver, driver.episodeUntil);
  else if (driver.mood !== 'calm' && driver.mood !== 'cooling' && now >= driver.moodUntil) coolDown(driver, driver.moodUntil);
  if (driver.mood === 'cooling' && now >= driver.moodUntil) {
    driver.mood = 'calm';
    driver.anger = Math.min(driver.anger, .12); driver.fear = Math.min(driver.fear, .15);
  }
  return driver;
}

export function requestTrafficHorn(s: GameState, car: VehicleState, urgent = false): boolean {
  if (!isAmbientTrafficDriver(car) || car.health <= 0 || car.damage?.burning) return false;
  const driver = ensureTrafficDriver(s, car);
  if (s.time < driver.hornAfter) return false;
  driver.hornSerial++;
  driver.hornUntil = s.time + (urgent ? .65 : .22 + driver.profile.temper * .2);
  driver.hornAfter = s.time + (urgent ? 2.1 : 3.2) + driver.profile.patience * .18;
  return true;
}

const INCIDENT_GAP: Readonly<Record<TrafficProvocationKind, number>> = {
  collision: 1.35, horn: 2.8, cutoff: 3, weapon: .85,
};

/** Only attributed incidents change anger. Other traffic is never assumed to be the player. */
export function provokeTrafficDriver(s: GameState, car: VehicleState, event: TrafficProvocation): boolean {
  if (!isAmbientTrafficDriver(car) || car.health <= 0 || car.damage?.burning
    || !event.offenderId || event.offenderId === car.id || !Number.isFinite(event.severity)) return false;
  const driver = tickTrafficTemper(s, car, 0), now = s.time, severity = clamp(event.severity);
  if (severity <= .015 || now < driver.provokedAfter[event.kind]) return false;
  driver.provokedAfter[event.kind] = now + INCIDENT_GAP[event.kind];
  // A new bystander cannot steal the target of an existing chase by brushing the angry car.
  if (driver.mood === 'retaliating' && driver.offenderId !== event.offenderId && event.kind !== 'weapon') return false;
  requestTrafficHorn(s, car, event.kind === 'weapon' || event.kind === 'collision' && severity > .38);
  const inCooldown = now < driver.cooldownUntil;
  // Cooling off prevents another grudge, not self-preservation. New weapon
  // danger can start a bounded escape; an existing escape keeps its deadline.
  if (inCooldown && event.kind !== 'weapon') return true;

  const profile = driver.profile;
  const police = s.vehicles.some(other => other.id === event.offenderId && other.driver === 'police');
  const anger = event.kind === 'collision' ? (.16 + severity * .62) * (.35 + profile.temper * .85)
    : event.kind === 'cutoff' ? (.10 + severity * .17) * (.35 + profile.temper)
    : event.kind === 'horn' ? (.035 + severity * .075) * (.25 + profile.temper) : .10;
  const fear = event.kind === 'weapon' ? .72 + severity * .28
    : event.kind === 'collision' ? severity * (.30 + (1 - profile.courage) * .80)
    : event.kind === 'cutoff' ? severity * (1 - profile.courage) * .22 : 0;
  driver.anger = clamp(driver.anger + (inCooldown ? 0 : anger));
  driver.fear = clamp(driver.fear + fear + (police ? .24 : 0));
  if (driver.mood !== 'retaliating' || driver.offenderId === event.offenderId || event.kind === 'weapon') {
    if (driver.offenderId !== event.offenderId) forgetOffender(driver);
    driver.offenderId = event.offenderId;
    if (event.at && Number.isFinite(event.at.x) && Number.isFinite(event.at.z)) {
      driver.lastKnown = { x: event.at.x, z: event.at.z };
      driver.lastSeenAt = now;
    }
  }

  if (driver.episodeUntil <= 0) driver.episodeUntil = now + 28;
  const frightened = event.kind === 'weapon' || driver.fear >= .57 && driver.fear > driver.anger * .85
    || police && severity > .3 || car.health < 24;
  if (frightened && driver.mood !== 'fleeing') {
    driver.mood = 'fleeing';
    driver.moodUntil = Math.min(driver.episodeUntil, now + 7 + (1 - profile.courage) * 5);
    driver.episodeUntil = driver.moodUntil;
    return true;
  }
  // Impatience is audible, but a horn alone cannot turn a whole queue into pursuers.
  const retaliates = event.kind !== 'horn' && event.kind !== 'weapon' && !police
    && profile.temper > .54 && profile.courage > .51 && driver.anger >= .86 - profile.temper * .36;
  if (retaliates && driver.mood !== 'retaliating' && driver.mood !== 'fleeing') {
    driver.mood = 'retaliating';
    driver.moodUntil = Math.min(driver.episodeUntil, now + 10 + profile.courage * 7 + profile.temper * 4);
    driver.episodeUntil = driver.moodUntil;
  } else if (driver.mood === 'calm' || driver.mood === 'irritated') {
    driver.mood = 'irritated';
    driver.moodUntil = Math.min(driver.episodeUntil, now + 4 + profile.patience * .45);
  }
  return true;
}
