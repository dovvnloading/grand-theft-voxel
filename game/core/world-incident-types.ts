import type { CityDistrictId } from '../city-content';
import type { Vec2 } from './types';

/** Doc 53: problems the city has on its own. Only the director's progress persists. */
export type WorldIncidentFamily = 'collision' | 'breakdown' | 'shop-fire';
export type WorldIncidentOutcome = 'assisted' | 'exploited' | 'cleared' | 'passed';
export type WorldIncidentDeed = 'first-aid' | 'comfort' | 'lane' | 'recovery' | 'glovebox' | 'repair' | 'patch' | 'lift'
  | 'tool-roll' | 'evacuation' | 'extinguished' | 'helped-fire' | 'till' | 'vehicle-theft' | 'harm';

export interface WorldIncidentRecord {
  serial: number;
  family: WorldIncidentFamily;
  title: string;
  district: CityDistrictId;
  outcome: WorldIncidentOutcome;
  deeds: WorldIncidentDeed[];
  /** Fares, fees and anything taken. Never a loss. */
  cash: number;
  at: number;
}
export interface WorldIncidentStats {
  witnessed: number;
  assisted: number;
  exploited: number;
  cleared: number;
  passed: number;
  earned: number;
}
export interface WorldIncidentProgress {
  rng: number;
  serial: number;
  cooldown: number;
  recent: WorldIncidentFamily[];
  history: WorldIncidentRecord[];
  stats: WorldIncidentStats;
}

/** A straight stretch of grid street. `axis: 'x'` runs east-west with its centerline at z = line. */
export interface IncidentRoad {
  axis: 'x' | 'z';
  line: number;
  along: number;
  /** Travel direction of the scene lane along the axis. */
  direction: 1 | -1;
  /** Offset sign of the scene lane, its curb and sidewalk. */
  side: 1 | -1;
}

export type ResponderService = 'medical' | 'recovery' | 'roadside' | 'fire';
export type ResponderState = 'dispatched' | 'inbound' | 'on-scene' | 'boarding' | 'outbound' | 'gone' | 'lost';
export interface ResponderUnit {
  service: ResponderService;
  vehicleId: string | null;
  crew: string[];
  state: ResponderState;
  /** Curb stand, the lane point before it, and the stand's heading. */
  stand: Vec2;
  approach: Vec2;
  heading: number;
  /** Travel direction of the stand's lane along the scene road. */
  direction: 1 | -1;
  /** Curb approach appended to the unit's road route; it ends at the stand. */
  finish: Vec2[];
  dispatchAt: number;
  nextTry: number;
  spawnedAt: number;
  arrivedAt: number;
  departAt: number;
  /** A unit that is no longer needed still drives away physically. */
  recalled: boolean;
  /** Scene people riding out with this unit. */
  carrying: string[];
}

export type IncidentCastRole = 'owner' | 'other-driver' | 'patient' | 'stranded' | 'shopkeeper' | 'customer' | 'overcome'
  | 'medic' | 'operator' | 'mechanic' | 'firefighter';
export interface IncidentCast {
  id: string;
  role: IncidentCastRole;
  name: string;
  pose?: 'sitting' | 'down' | 'working';
  /** Where the family script returns this person when idle. */
  home: Vec2;
  /** Family-specific step for this person. */
  task: string;
  timer: number;
  /** A live, geometrically valid hose stream. Presentation never invents suppression. */
  spray?: { target: Vec2; hose: Vec2[] };
}
export type IncidentVehicleRole = 'struck' | 'striking' | 'stranded' | ResponderService;
export interface IncidentVehicle {
  id: string;
  role: IncidentVehicleRole;
  staged: Vec2 & { heading: number };
  /** The player drove it away. It is no longer the scene's to delete. */
  taken: boolean;
  /** Successful player entry releases deletion and autonomous vehicle ownership,
   * even before the distance-based theft deed is recorded. */
  claimed?: boolean;
  /** A civilian car driving out under its own driver. */
  leaving: boolean;
  leftAt: number;
}
export interface FirePatch extends Vec2 { heat: number }

export interface WorldIncidentScene {
  id: number;
  family: WorldIncidentFamily;
  title: string;
  /** Street or shop name used in receipts. */
  place: string;
  district: CityDistrictId;
  road: IncidentRoad;
  origin: Vec2;
  phase: 'live' | 'resolved';
  elapsed: number;
  discovered: boolean;
  /** Seconds until the next line-of-sight discovery check. */
  lookTimer: number;
  reportAt: number;
  reported: boolean;
  cast: IncidentCast[];
  vehicles: IncidentVehicle[];
  units: ResponderUnit[];
  deeds: WorldIncidentDeed[];
  cash: number;
  exploited: boolean;
  witnessedExploit: boolean;
  watched: boolean;
  lastBark: number;
  resolvedAt: number;
  /** Last game event read for sprays and repair-kit receipts. */
  seenEvent: number;
  outcome?: WorldIncidentOutcome | 'unseen';
  argument?: { over: boolean; endAt: number };
  patient?: { stabilized: boolean; treated: boolean; aboard: boolean; done: boolean; comfortUntil: number };
  /** `byPlayer`: the player drove the striking car out of the lane. */
  lane?: { blocked: boolean; byPlayer: boolean };
  recovery?: { active: boolean; garage: Vec2; garageName: string; away: number; done: boolean; failed: boolean; lapsed: boolean; fee: number };
  repair?: { done: boolean; by?: 'player' | 'mechanic'; patchUntil: number };
  lift?: { offered: boolean; boarded: boolean; done: boolean; failed: boolean; destination: Vec2; name: string;
    vehicleId: string | null; seatWarned: boolean; waiting: number };
  wander?: { out: boolean; until: number; target: Vec2 };
  fire?: { patches: FirePatch[]; door: Vec2; normal: Vec2; removed: number; player: number; burnTick: number; out: boolean; outAt: number;
    /** Attended inspection time after knockdown, not an unattended countdown. */
    overhaul?: number };
  evacuation?: { rescued: boolean; by?: 'player' | 'crew' };
  taken: { glovebox?: boolean; toolRoll?: boolean; till?: boolean };
  /** Counter for scene people ids; the cast list shrinks as people leave. */
  people: number;
}
export interface WorldIncidentState extends WorldIncidentProgress {
  scene: WorldIncidentScene | null;
  nextThink: number;
  /** Incident cars the player took and left behind; removed once far away and unseen. */
  strays: string[];
}

export interface WorldIncidentActorView {
  role: IncidentCastRole;
  name: string;
  pose?: IncidentCast['pose'];
}
export interface WorldIncidentView {
  id: number;
  family: WorldIncidentFamily;
  label: string;
  title: string;
  phase: string;
  detail: string;
  hint: string;
  services: string;
  target: Vec2;
  distance: number;
  involved: boolean;
  secondsLeft?: number;
}
export interface WorldIncidentMarker {
  id: number;
  at: Vec2;
  label: string;
  kind: 'incident' | 'destination';
}
export interface WorldIncidentFire extends Vec2 { heat: number; seed: number }

/** The player's open job at a scene: driving the wreck to a garage, or giving the stranded driver a lift.
 * Lives here, with no runtime imports, so the crime director can read it without an import cycle. */
export function worldIncidentJob(scene: WorldIncidentScene | null | undefined): 'recovery' | 'lift' | undefined {
  if (!scene || scene.phase !== 'live') return undefined;
  const recovery = scene.recovery, lift = scene.lift;
  if (recovery?.active && !recovery.done && !recovery.failed && !recovery.lapsed) return 'recovery';
  if (lift?.offered && !lift.done && !lift.failed) return 'lift';
  return undefined;
}
