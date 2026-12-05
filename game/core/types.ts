import type { Equipment, Loadout, WeaponId } from '../arsenal';
import type { CombatState, CombatSnapshot } from './combat';
import type { CrowdPedestrian } from './crowd';
import type { FirearmId } from '../weapon-catalog';
import type { ProtagonistState, RareState } from '../rare-types';
import type { PoliceAgency } from '../police-fleet';

/** Renderer-independent contracts. Distances are metres; time is seconds. */
export interface Vec2 { x: number; z: number }
export interface ViewBounds { minX: number; maxX: number; minZ: number; maxZ: number }
export interface Collider extends Vec2 { id: string; width: number; depth: number; height: number }
export interface WorldDefinition {
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  roads: { vertical: number[]; horizontal: number[]; width: number };
  obstacles: Collider[];
  streetFixtures?: boolean;
  locations: { yard: Vec2; starter: Vec2; target: Vec2; repair: Vec2; sideJob: Vec2; sideDrop: Vec2 };
}
export type VehicleKind = 'compact' | 'sedan' | 'coupe' | 'van' | 'patrol';
export type VehicleRole = 'parked' | 'traffic' | 'police' | 'marine-police' | 'emergency' | 'mission';
export interface VehicleSpec {
  name: string; acceleration: number; topSpeed: number; reverseSpeed: number;
  grip: number; turnRate: number; brakeForce: number; mass: number;
  width: number; length: number; color: number;
}
export type VehicleWheelId = 'front-left' | 'front-right' | 'middle-left' | 'middle-right'
  | 'rear-left' | 'rear-right' | 'front' | 'rear';
/** Per-wheel condition: one is sound/full; temperature alone is zero when cold. */
export interface VehicleWheelDamage {
  id: VehicleWheelId;
  integrity: number; pressure: number; tread: number; temperature: number;
  rubber: number; rim: number; suspension: number;
  punctured: boolean; blown: boolean;
}
export interface VehicleLampDamage {
  frontLeft: number; frontRight: number; rearLeft: number; rearRight: number;
}
/** Persistent bodywork and thermal state. Panel damage and heat are normalized. */
export interface VehicleDamageState {
  front: number; rear: number; left: number; right: number;
  heat: number; burning: boolean; fireTime: number; exploded: boolean;
  /** Extinguishing buys time to make a repair; another fire can still consume it. */
  suppression: number;
  /** Tracks repairs performed by older service/mission code. */
  lastHealth: number;
  /** Additive fields keep older saves and authored scenes valid. */
  wheels?: VehicleWheelDamage[];
  lamps?: VehicleLampDamage;
  /** Mechanical integrity is separate from the shell's global health. */
  engine?: number;
  grime?: number;
  /** Lifetime distance in metres, retained by a workshop repair. */
  odometer?: number;
}
/** Helicopter skids are measured above the same world-zero as collider heights. */
export interface HelicopterState {
  altitude: number; previousAltitude: number; verticalSpeed: number;
  /** Airframe attitude in radians: pitch is nose-down positive, roll is right-bank positive.
   * Forward acceleration is derived from the actual pitch, so the visible tilt is the thrust. */
  rotor: number; pitch: number; roll: number; grounded: boolean; supportHeight: number;
  /** Transient flight dynamics; never persisted. */
  pitchRate?: number; rollRate?: number; yawRate?: number;
  /** Smoothed lateral assist acceleration (m/s²) used by the hover hold and stabilizer. */
  lateral?: number;
  /** Rotor power demand, 0–1, for blade slap, turbine pitch and rotor wash. */
  load?: number;
  /** Skid-gear compression in metres (negative is compressed) and its rate. */
  squash?: number; squashRate?: number;
  /** The stabilizer is actively braking the aircraft into a hover. */
  stabilizing?: boolean;
  /** Vertical radar clearance beneath the center; narrow surfaces need not support landing. */
  clearance?: number;
  /** Theft is reported once, and remains claimed across checkpoints. */
  claimed: boolean;
  /** Air support's transient targeting state; never persisted. */
  sightTimer: number; fireTimer: number; burstRemaining: number; burstTimer: number;
  /** Warning/burst elevation is frozen with route[0], so climbing can evade it. */
  aimAltitude?: number;
  orbit: number; retiring: boolean;
}
/** Water motion and skipper intent are transient; ownership and mooring survive saves. */
export interface MarineState {
  bob: number; previousBob: number; pitch: number; roll: number; throttle: number;
  moored: boolean; claimed: boolean; routeId: string;
  /** At the retention limit, a borrowed hull remains saved while actively used. */
  temporary?: boolean;
  panicTimer: number; stuckTimer: number; fireTimer: number; retiring: boolean;
  targetId?: string; berthTimer?: number; repathTimer?: number; signalTimer?: number;
}
export interface MarineCastaway extends Vec2 {
  id: string; heading: number; kind: 'civilian' | 'police'; ttl: number; target: Vec2;
}
/** Response crews are an encounter roster, never a source of replacement officers. */
export interface PoliceCrewMember {
  seat: number;
  station: 'driver' | 'front' | 'rear';
  officerId: string;
  health: number;
  state: 'aboard' | 'deployed' | 'returning' | 'dead' | 'missing';
}
export interface PoliceCrewState {
  agency: PoliceAgency;
  members: PoliceCrewMember[];
  mode: 'aboard' | 'deploying' | 'deployed' | 'regrouping';
  nextDeployAt: number;
  /** A stolen or reassigned vehicle can never reclaim its former crew. */
  detached?: boolean;
}
export interface VehicleState extends Vec2 {
  /** Personal workshop setup belongs to this physical car, never its shared model. */
  workshop?: import('../workshop').VehicleBuild;
  id: string; kind: VehicleKind; modelId: string; role: VehicleRole; name: string;
  /** 0 faces north (-Z), positive angles turn clockwise. */
  heading: number;
  vx: number; vz: number; speed: number; health: number;
  previous: { x: number; z: number; heading: number };
  color: number; steering: number; wheelSpin: number;
  brakeLight: boolean; siren: boolean; driver: 'player' | 'traffic' | 'police' | 'emergency' | 'rival' | 'racer' | 'mara' | 'kian' | null;
  /** Scene warning lights can remain on after the audible siren is silenced. */
  beacons?: boolean;
  route: Vec2[]; routeIndex: number; aiTimer: number; stuckTimer: number;
  reverseTimer: number; damageCooldown: number; wreckTimer: number;
  /** Optional for older saves and authored scene fixtures. */
  damage?: VehicleDamageState;
  /** A living ambient driver's temperament and short-term memory; never saved as vehicle ownership. */
  traffic?: import('./traffic-personality').TrafficDriverState;
  /** Parked work lights, independent of the engine and driver. */
  workLights?: boolean;
  /** The recovery truck this car is hooked to; it trails the truck and skips their pair contact. */
  towedBy?: string;
  flight?: HelicopterState;
  marine?: MarineState;
  /** Per-seat response occupants; deliberately excluded from VehicleSnapshot. */
  policeCrew?: PoliceCrewState;
}
export interface PlayerState extends Vec2 {
  heading: number; vehicleId: string | null; health: number; cash: number;
  moving: boolean; sprinting: boolean; damageCooldown: number;
  /** Swimming is transient. Checkpoints resume aboard a vessel or on safe ground. */
  swimming?: boolean; swimStamina?: number;
}
export type WantedPhase = 'clear' | 'alert' | 'pursuit' | 'search' | 'cooldown';
export interface WantedState {
  /** Transient evidence for systemic pursuits. Authored chases retain their own rules. */
  identity?: import('../police-identification').PoliceIdentificationState;
  /** Per-pursuit evidence, coordinated assignments and reactive behavior execution. */
  hunt?: import('../police-hunt').PoliceHuntState;
  sightedAt?: number; travelHeading?: number;
  dispatchIn?: number; civilianReport?: boolean;
  /** Dispatch/search clocks are transient and belong to this pursuit only. */
  dispatchTotal?: number; nextDispatchAt?: number;
  alertDuration?: number; searchDuration?: number;
  sightTimer?: number; reportedAt?: number;
  firedOnPeople?: boolean;
  arrestingOfficerId?: string;
  phase: WantedPhase; tier: number; timer: number;
  elapsed: number; lostTimer: number; captureTimer: number; lastKnown: Vec2; spawned: boolean;
}
export type MissionStage = 'offer' | 'delivery' | 'ticket' | 'collect' | 'escape' | 'return' | 'debrief' | 'complete';
export interface MissionState {
  id: 'P00'; stage: MissionStage; completed: boolean; elapsed: number; stageTime: number;
  deliveryRewarded: boolean; rewarded: boolean; evidence: boolean;
  satchelRecovered: boolean; targetWrecked: boolean; failures: number;
}
export interface SideJobState { active: boolean; carId: string | null; completed: number; payout: number }
export interface NightProgress {
  rng: number;
  cooldown: number;
  offer: { id: string } | null;
  completed: Record<string, { outcome: string; payout: number }>;
}
export interface NightState extends NightProgress {
  active: import('./night-work').NightRun | null;
}
export interface CityContractState {
  contractId: string;
  step: number;
  elapsed: number;
  vehicleId: string | null;
  startHealth: number;
  damageTaken: number;
  lastHealth: number;
}
export interface CityState {
  freeRoam: boolean;
  active: CityContractState | null;
  completed: Record<string, number>;
  found: string[];
  discovered: string[];
  trackedContractId: string | null;
  totalEarned: number;
  lastResult: string | null;
}
export type CampaignStage = 'm01_offer' | 'm01_collect' | 'm01_return' | 'm02_offer' | 'm02_collect' | 'm02_drive' | 'm02_choice' | 'm02_assist' | 'm02_deliver' | 'm03_offer' | 'm03_reach_worker' | 'm03_escort' | 'm03_return' | 'complete';
/** M05 runs on its own track after the Siren Test, like M04's lap gate. */
export type CourtesyStage = 'locked' | 'paged' | 'seized' | 'escape' | 'return' | 'done';
export interface CampaignState {
  stage: CampaignStage; m01Complete: boolean; m02Complete: boolean;
  carefulDelivery: boolean; m01StartHealth: number;
  m02Choice: 'cargo' | 'partner' | null; partnerRescued: boolean; pressureTriggered: boolean;
  distance: number; breakwaterTrust: number; workshopUnlocked: boolean; freightUnlocked: boolean; lastPayout: number;
  testGate: number; testTime: number; testBest: number; testSport: boolean;
  m03Complete: boolean; workerRecruited: boolean; workerSafe: boolean; yardProtected: boolean;
  m03Approach: 'quiet' | 'confront' | null;
  courtesy: CourtesyStage;
}
export type NpcMode = 'patrol' | 'suspicious' | 'chase' | 'windup' | 'stunned' | 'retreat' | 'waiting' | 'following' | 'riding' | 'safe' | 'downed';
export interface NpcSnapshot extends Vec2 {
  id: string; role: 'guard' | 'worker' | 'officer' | 'incident-hostile' | 'incident-local'; heading: number; health: number; mode: NpcMode;
  awareness: number; attackCooldown: number; actionTimer: number; stunTimer: number; searchTimer: number; damageCooldown: number;
  patrolIndex: number; lastKnown: Vec2; vehicleId: string | null;
}
export interface NpcState extends NpcSnapshot {
  pursuit?: import('./police-pursuit').FootPursuit;
  attention?: import('./enemy-attention').EnemyAttention;
  previous: { x: number; z: number; heading: number }; moving: boolean;
  path: Vec2[]; pathIndex: number; repathTimer: number;
  /** Transient physical reaction, never written into mission actor snapshots. */
  reaction?: { vx: number; vz: number; time: number };
}
export interface FootState {
  cover?: import('./cover').PlayerCover;
  coverCandidate?: import('./cover').CoverCandidate;
  aimX: number; aimZ: number; attackCooldown: number; attackTimer: number;
  /** The direction the current unarmed strike resolved in (#73). Aim keeps updating for the next strike. */
  strikeX?: number; strikeZ?: number;
  dodgeCooldown: number; dodgeTimer: number; dodgeX: number; dodgeZ: number;
  attackHeld: boolean; commandHeld: boolean; sneaking: boolean;
}
export interface GameInput {
  /** Contextual surrender chord shared by keyboard, controller and touch. */
  noScriptSurrender?: boolean;
  /** Continuous USE state for deliberate held interactions; ordinary interact remains an edge. */
  interactDown?: boolean;
  /** Deliberate held command at a staffed cash counter; independent of attack and interact. */
  holdup?: boolean;
  horn?: boolean;
  /** Helicopter collective: positive ascends, negative descends, zero holds altitude. */
  lift?: number;
  /** In the yard, the command binding operates the lift or signals the partner. */
  yardWork?: boolean;
  /** Forward/reverse in [-1, 1]. Negative throttle brakes before reversing. */
  throttle: number; steer: number; brake: number; handbrake: boolean;
  moveX: number; moveZ: number; sprint: boolean; interact: boolean;
  attack?: boolean; dodge?: boolean; sneak?: boolean; command?: boolean; aimX?: number; aimZ?: number;
  equip?: Equipment; reload?: boolean; deliberateAim?: boolean; aimDistance?: number; weaponCycle?: boolean; weaponSlot?: number;
}
export type DamageSource = 'melee' | 'firearm' | 'vehicle' | 'explosion' | 'fire' | 'electric';
export interface DamageImpact {
  source: DamageSource;
  /** A bounded presentation variation; collision damage and attribution remain in the simulation. */
  machinery?: 'harvester';
  targetId: string;
  instigatorId?: string;
  targetKind: 'player' | 'npc' | 'civilian' | 'animal' | 'vehicle' | 'world';
  /** Actor awareness immediately before damage applied its own stun/reaction. */
  targetWasConscious?: boolean;
  directionX: number; directionZ: number;
  /** Strength is normalized to [0, 1]; damage remains health points. */
  damage: number; fatal: boolean; strength: number;
  normalX?: number; normalZ?: number;
}
export interface ShotTrace {
  weapon: FirearmId;
  /** Presentation provenance. Only the matching player weapon may reanchor this receipt. */
  instigatorId?: string;
  /** Original firing position, before the physical muzzle is clipped against cover. */
  originX?: number; originZ?: number;
  fromX: number; fromZ: number; toX: number; toZ: number;
  /** Optional absolute heights; legacy street shots remain at their presentation defaults. */
  fromY?: number; toY?: number;
  hitKind: 'flesh' | 'metal' | 'concrete' | 'none';
}
export interface Flight extends Vec2 {
  id: number; weapon: 'dead-letter' | 'roman-candle' | 'depth-charge' | 'eventide';
  dx: number; dz: number; y: number; age: number; travel: number; limit: number; bounces: number;
  phase: 'flying' | 'waiting' | 'well'; timer: number; lastHit?: string;
  /** Fired seeker identity is independent of whichever weapon the player draws next. */
  targetId?: string; speed?: number;
  /** Seeker vertical velocity survives lock loss and drives projectile pitch. */
  vy?: number;
  /** A low-cover throw begins at the same height as the animated hand. */
  launchHeight?: number;
}
export interface ArsenalState extends Loadout {
  inventoryRevision: number;
  emptyTriggerHeld: boolean;
  aiming: boolean; aimDistance: number; cooldown: number; reloadLeft: number; kick: number; shots: number; flights: Flight[];
  bloom: number; aimBlend: number; hitMarker: number;
  lock: import('./weapon-targeting').WeaponLock;
}
export type ImpactSurface = 'stone' | 'metal' | 'actor';
export interface ArsenalTrace { from: Vec2 & { y?: number }; to: Vec2 & { y?: number }; hit?: boolean; surface?: ImpactSurface; normal?: Vec2 }
export interface WeaponEffect {
  weapon: WeaponId; kind: 'shot' | 'impact' | 'bounce' | 'well' | 'blast' | 'reload';
  traces?: ArsenalTrace[]; heading?: number; surface?: ImpactSurface;
  /** Exact-aim physical clearance from the actor center, including projectile launches. */
  muzzleClearance?: number;
  /** Authoritative flight identity for a short cosmetic transition from the held socket. */
  projectileId?: number;
}
export type GameEventType = 'dialogue' | 'mission' | 'collision' | 'pursuit' | 'reward' | 'repair' | 'recovery' | 'vehicle' | 'combat' | 'companion';
export type VehicleCollisionSurface = 'bollard' | 'fence' | 'crate' | 'bin';
/** An immutable presentation snapshot, taken at the impact rather than the next rendered frame.
 * Routes, drivers and other simulation-owned objects never travel with visual debris receipts. */
export type VehicleEffectState = Pick<VehicleState, 'id' | 'kind' | 'modelId' | 'x' | 'z' | 'heading'
  | 'color' | 'vx' | 'vz' | 'health' | 'damage'> & {
    flight?: Pick<HelicopterState, 'altitude'>;
    marine?: Pick<MarineState, 'bob'>;
  };
export interface GameEvent {
  id: number; type: GameEventType; key: string;
  text?: string; speaker?: string; value?: number; x?: number; z?: number; y?: number;
  /** Contract, service kind or street find behind a city event. */
  ref?: string;
  /** Long-event cue identity; captions and recorded VO resolve their lines from it. */
  cue?: string;
  collisionSurface?: VehicleCollisionSurface;
  /** Local arsenal presentation receipt (see game/core/weapons.ts). */
  weaponFx?: WeaponEffect;
  impact?: DamageImpact;
  /** Vehicle body origin and condition at this receipt; never a live VehicleState reference. */
  vehicleState?: VehicleEffectState;
  /** The finite attached parts before this impact, including first-observed vehicles. */
  vehiclePreviousDamage?: VehicleDamageState;
  /** Explosions retain the original momentum before the simulation slows the wreck. */
  vehicleMotion?: { vx: number; vz: number };
  shot?: ShotTrace;
  /** A presentation receipt. The simulation has already applied the effect. */
  effect?: {
    kind: 'explosion' | 'fire' | 'smoke' | 'stun' | 'heal' | 'armor' | 'repair' | 'extinguish' | 'melee' | 'launch';
    weapon: FirearmId; radius: number; duration: number; directionX?: number; directionZ?: number;
    /** Launch presentation may follow the held socket without moving the physical projectile. */
    instigatorId?: string; originX?: number; originZ?: number; muzzleClearance?: number; projectileId?: number;
  };
}
export interface Objective {
  chapter?: import('../rare-types').LongId;
  partner?: 'meet' | 'return' | 'rescue';
  friday?: true;
  industrial?: string;
  business?: import('../business-types').BusinessId;
  mission?: 'M11' | import('../high-water').HighMission | import('../regions/chapter').RegionalMission | import('../regions/act-v').ActMission | import('../regions/act-vi').StormMission | import('../regions/finale').FinaleMission;
  crime?: number;
  incident?: number;
  title: string; detail: string; target: Vec2 | null; label: string; progress: number;
  county?: 'pass' | 'coach' | 'waybill' | 'survey' | 'work';
}
export interface VehicleSnapshot extends Vec2 {
  workshop?: import('../workshop').VehicleBuild;
  id: string; kind: VehicleKind;
  /** Absent in older version 1 checkpoints; resolved to the legacy kind's model. */
  modelId?: string;
  flight?: { altitude: number; claimed: boolean };
  marine?: { claimed: boolean; moored: boolean; temporary?: boolean };
  heading: number; health: number; color: number;
  damage?: VehicleDamageState;
}
export interface Checkpoint {
  /** Additive robbery receipts, merchandise and incident state. */
  noScript?: import('../no-script').NoScriptProgress;
  /** Additive free-roam partnership. Older checkpoints begin without an outing. */
  partner?: import('../partner-types').PartnerProgress;
  /** Additive personal ownership; older saves begin with two empty collection bays. */
  workshop?: import('../workshop').WorkshopState;
  /** Additive Evening Register state: the current page, your ads and the provenance of cars bought through it. */
  classifieds?: import('../classifieds').ClassifiedsState;
  /** Industrial work resumes at the current stage's safe setup. */
  industrial?: import('../industrial-types').IndustrialProgress;
  /** Additive receipts, allowance, prize ownership and an optional island visit. */
  lottery?: import('../lottery').LotteryProgress;
  animalInjury?: import('./animal-injuries').AnimalInjuryState;
  /** Sparse wildlife injuries and deaths survive streaming and checkpoint recovery. */
  animals?: ReturnType<typeof import('./animals').animalSnapshot>;
  /** Additive v1 nutrition; older saves keep each protagonist's original build. */
  nutrition?: import('../nutrition').NutritionState;
  /** Additive after-hours records: pool racks, winnings and the regulars' memory of the player. */
  nightlife?: import('../nightlife').NightlifeProgress;
  /** Additive till lockouts and an unresolved police report; active gestures are transient. */
  holdups?: import('../holdups').HoldupProgress;
  /** Crown Armored robbery record, the Route Nine badge and the fence’s outstanding installments. */
  armored?: import('../heist-types').ArmoredProgress;
  /** The one-time Vesper Mutual job resumes from its last safe stage; the night itself is never saved. */
  heist?: import('../heist-types').HeistProgress;
  /** Slack Water: jobs done, the crew's ledger and the open job's last quiet point. */
  slack?: import('../slack-types').SlackProgress;
  /** Only the two authored pickup aircraft, including their relocated or wrecked state. */
  helicopters?: VehicleSnapshot[];
  /** Authored moorings plus a bounded set of acquired hulls. Ambient skippers rebuild. */
  watercraft?: VehicleSnapshot[];
  /** Additive v1 state; absent legacy saves retain each lead’s original clothes. */
  wardrobe?: import('../clothing-catalog').WardrobeState;
  friday?: import('../friday-list').FridayState;
  regional?: import('../regions/chapter').RegionalProgress;
  racing?: import('../street-racing-types').StreetRacingProgress;
  /** Settled Rampage records and an unfinished entry receipt; combat is transient. */
  rampage?: import('../rampage-types').RampageProgress;
  protagonists?: ProtagonistState;
  protagonistVehicles?: VehicleSnapshot[];
  rare?: RareState;
  crownAccess?: import('./crown-access').CrownAccess;
  highWater?: import('../high-water').HighWaterProgress;
  highRide?: VehicleSnapshot;
  inspectionCar?: VehicleSnapshot;
  crownFleet?: VehicleSnapshot[];
  retaliation?: import('../retaliation-rate').RateProgress;
  freightTruck?: VehicleSnapshot;
  mission: MissionState; cash: number; health: number; vehicle: VehicleSnapshot;
  /** Added to version 1 saves without breaking older checkpoints. Essential cargo stays where it was left. */
  targetVehicle?: VehicleSnapshot;
  /** The opening delivery car while Denny's signed ticket is pending. */
  deliveryVehicle?: VehicleSnapshot;
  /** Optional on legacy version 1 saves; the Act I continuation is additive. */
  campaign?: CampaignState;
  campaignVehicles?: VehicleSnapshot[];
  playerPose?: Vec2 & { heading: number; vehicleId: string | null };
  peds?: NpcSnapshot[];
  companionVehicle?: VehicleSnapshot;
  city?: CityState;
  /** Additive business ownership and the current service shift for legacy save compatibility. */
  businesses?: import('../business-types').BusinessState;
  businessVehicle?: VehicleSnapshot;
  businessServiceVehicle?: VehicleSnapshot;
  /** Re-enter a street scene from its contact after recovery. */
  night?: NightProgress;
  /** Settled city incidents only; their transient cast is rebuilt between visits. */
  crime?: import('./crime-types').CrimeProgress;
  worldIncidents?: import('./world-incident-types').WorldIncidentProgress;
  /** Municipal director progress only; live crews and signal overrides are transient. */
  civic?: import('./civic-types').CivicProgress;
  story?: import('../people-like-us').StoryProgress;
  storyVehicle?: VehicleSnapshot;
  county?: import('./bellwether').CountyRecord;
  cityVehicle?: VehicleSnapshot;
  safehouse?: import('../safehouse').SafehouseState;
  loadout?: Loadout;
  /** Additive ticket state: absent on older version 1 checkpoints. */
  sideJob?: SideJobState;
  /** Preserve the issued ticket even while Mara is using another vehicle.
   * Dispatch-desk saves wrote this alone (accepted tickets only); restoreSave migrates them. */
  sideVehicle?: VehicleSnapshot;
  /** Optional in legacy version 1 saves. Transient firing/reload timers reset on restore. */
  combat?: CombatSnapshot;
  rewardLedger: string[]; sideCompleted: number;
}
export interface GameStats { distance: number; collisions: number; topSpeed: number; pursuitsEscaped: number; completedJobs: number }
export interface GameState {
  /** One shared incident, independent of the controlled protagonist. */
  noScript?: import('../no-script').NoScriptState;
  /** One independently owned sandbox partner; authored mission companions keep their own cast. */
  partner?: import('../partner-types').PartnerState;
  /** The street keeps impact damage across mission retries; debris remains presentation-only. */
  streetDamage: import('../street-damage').StreetDamageState;
  /** Rival identities, crew power and committed memories travel with played time, across retries. */
  rivals: import('../rival-types').RivalState;
  /** Acquired police evidence and case outcomes survive a cleared chase and mission retries. */
  openFile: import('../open-file-types').OpenFileState;
  /** Dispatched crews and calls are transient; acquired vehicles save normally. */
  emergency?: import('../emergency-response').EmergencyResponseState;
  workshop: import('../workshop').WorkshopState;
  classifieds: import('../classifieds').ClassifiedsState;
  /** Inspection and test-drive progress at a private seller. Transient. */
  classifiedVisit?: import('./classifieds').ClassifiedVisit;
  /** City rail service is transient; saves retain a safe station entrance. */
  rail?: import('./rail-transit').RailTransitState;
  industrial: import('../industrial-types').IndustrialState;
  lottery: import('../lottery').LotteryProgress;
  animalInjury: import('./animal-injuries').AnimalInjuryState;
  animals: import('./animals').AnimalWorldState;
  nutrition: import('../nutrition').NutritionState;
  nightlife: import('../nightlife').NightlifeProgress;
  wardrobe: import('../clothing-catalog').WardrobeState;
  friday?: import('../friday-list').FridayState;
  regional?: import('../regions/chapter').RegionalProgress;
  racing: import('../street-racing-types').StreetRacingState;
  rampage: import('../rampage-types').RampageState;
  protagonists: ProtagonistState;
  rare: RareState;
  crownAccess?: import('./crown-access').CrownAccess;
  highWater?: import('../high-water').HighWaterProgress;
  retaliation?: import('../retaliation-rate').RateProgress;
  yard?: import('./m11-yard').YardRehearsal;
  time: number; tick: number; seed: number; rng: number;
  vehicles: VehicleState[]; player: PlayerState; wanted: WantedState;
  /** Civil road enforcement is separate from violent-crime wanted state and is never a vehicle save field. */
  trafficLaw?: import('./traffic-law').TrafficLawState;
  /** Physical interception equipment is transient; damaged tires persist with their car. */
  containment: import('../police-containment').PoliceContainmentState;
  marinePeople?: MarineCastaway[];
  safehouse: import('../safehouse').SafehouseState;
  /** Local room visits are transient; checkpoints retain the clear street threshold. */
  venue: import('../venue-types').VenueVisit | null;
  venueWaypoint: string | null;
  holdups: import('../holdups').HoldupState;
  armored: import('../heist-types').ArmoredState;
  heist: import('../heist-types').HeistState;
  slack: import('../slack-types').SlackState;
  trackHome?: boolean;
  mission: MissionState; campaign: CampaignState; city: CityState; night: NightState; sideJob: SideJobState; events: GameEvent[]; eventSerial: number;
  /** Last event id the presentation frame has handled; older events may be trimmed freely. */
  eventAck?: number;
  /** Unhandled events lost to the bounded ring, reported in development diagnostics. */
  eventsDropped?: number;
  /** Doc 53. Optional so authored fixtures need not carry it. */
  worldIncidents?: import('./world-incident-types').WorldIncidentState;
  civic?: import('./civic-types').CivicState;
  businesses: import('../business-types').BusinessState;
  peds: NpcState[]; foot: FootState; arsenal: ArsenalState;
  story: import('../people-like-us').StoryProgress;
  county: import('./bellwether').CountyState;
  palace?: import('./palace-witness').PalaceIncident;
  crowd: CrowdPedestrian[]; combat: CombatState;
  street: import('./street-memory').StreetState;
  crime: import('./crime-types').CrimeState;
  rewardLedger: string[]; checkpoint: Checkpoint; stats: GameStats;
  interactHeld: boolean; recoveryTimer: number; recoveryReason: string | null;
  /** Ephemeral witnessed incidents; traffic offences never count as violent acts. */
  disturbance: { incidents: number[]; collisionIncidents?: number[]; lastCollisionAt?: number;
    lastIncidentAt: number; lastViolenceAt?: number; call?: import('./street-report').WitnessCall };
  /** Mara’s and Kian’s pagers. Pages travel with played time, like street memory. */
  pager: import('../pager-types').PagerState;
}
