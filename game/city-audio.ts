import { CITY_SFX as CITY_RECORDINGS } from './city-sfx-manifest';
import { lowerCounty, regionAt, crossingAt, nearestLane } from './regions/world';
const REGIONAL_BEDS={ 'regional-mill':{files:['regional-mill'],loop:true,duration:5,channels:2},'regional-pump':{files:['regional-pump'],loop:true,duration:5,channels:2},'regional-ice':{files:['regional-ice'],loop:true,duration:5,channels:2},'regional-rail':{files:['regional-rail'],loop:true,duration:5,channels:2} } as const;
const CITY_SFX = { ...CITY_RECORDINGS,...REGIONAL_BEDS, 'amb-bellwether': { files:['amb-bellwether'], loop:true, duration:24, channels:2 } } as const;
type CitySfxId=keyof typeof CITY_SFX;
import { COUNTY, COUNTY_EDGE, EAST_BANK, countySurface } from './bellwether';
import { CITY_LANDMARKS, districtAt, type CityDistrictId } from './city-content';
import { WORLD } from './world';
import { RAILWAYS } from './rail-network';
import { STREET_DRAINS } from './street-plan';
import type { SidewalkListening } from './sidewalk-voices';
import { PedestrianVoices, type StreetSpeaker } from './pedestrian-voices';
import { STREET_JOB_FOLEY, streetJobRecording } from './street-job-takes';
import type { DamageImpact, Vec2, VehicleCollisionSurface, VehicleKind } from './core/types';
import type { VehicleBody, VehicleDefinition } from './vehicle-types';
import type { RadioStationId } from './radio-content';
import { setMusicMuted } from './theme-score';
import type { Weather } from './climate';
import { nightlifeFrame } from './nightlife-events';
import { NightlifeSoundscape, nightlifeDetailRecording, nightlifePerformanceMix } from './nightlife-soundscape';

/**
 * Recorded Vesper Bay sound: district beds, landmark emitters, weather,
 * vehicle loops and foley. Every sound has a procedural fallback in
 * AudioEngine, so a missing or slow file never leaves a gap.
 */
export type CityFoley =
  | 'pager' | 'swing' | 'hit' | 'dodge' | 'alert' | 'repair' | 'door' | 'ignition'
  | 'handoff' | 'pickup' | 'first-aid' | 'reel' | 'forms' | 'radio-toggle'
  | 'bike-mount' | 'wreck' | 'draw' | 'holster' | 'ready' | 'suppressed' | 'throw' | 'bullet-body'
  | 'heal' | 'armor' | 'busted' | 'down' | 'fail' | 'cash' | 'payphone'
  | 'door-open' | 'start-compact' | 'start-fleet-sedan' | 'start-delivery-diesel'
  | 'door-van' | 'door-bus' | 'seat-belt' | 'shutdown-petrol' | 'shutdown-diesel' | 'stone-step'
  | 'ui-move' | 'ui-select' | 'ui-back'
  | 'civic-bin-lift' | 'civic-bin-load' | 'civic-compact' | 'civic-tools' | 'civic-power-test'
  | 'civic-power-restored' | 'civic-papers' | 'civic-door' | 'civic-stop-chirp';
/** Two-wheelers carry their own engine loop and mount sound. */
export type RideBody = 'motorcycle' | 'scooter';
export type Surface = 'asphalt' | 'concrete' | 'metal' | 'gravel';
export interface TrafficSample extends Vec2 {
  id: string; speed: number; vx?: number; vz?: number; family?: EngineFamily; large?: boolean;
  body?: VehicleBody; braking?: boolean;
  /** Simulation-owned horn decisions; an expired cue must never replay on approach. */
  hornSerial?: number; honking?: boolean;
}
export interface DrivingSound {
  id: string; body: VehicleBody; gear: string; steering: number; glassStress?: number;
}
export type EmergencyTone = 'ambulance' | 'fire';
export interface CityAudioFrame {
  nightlife?: { time: number; weather?: Weather; music: number; closedVenues?: readonly string[] };
  authoritativeWildlife?: boolean;
  listener: Vec2; inVehicle: boolean;
  /** Listener height above the street (aircraft, elevated rail); zero on the ground. */
  listenerAltitude?: number; vehicleKind?: VehicleKind; vehicleBody?: RideBody; vehicleHealth: number;
  speed: number; throttle: number; handbrake: boolean; horn?: boolean;
  braking?: number; puddle?: number;
  engineRevs?: number; engineRunning?: boolean; tireSlip?: number; engineFamily?: EngineFamily;
  sidewalkDensity?: number; driving?: DrivingSound;
  emergency?: Partial<Record<EmergencyTone, Vec2>>;
  vehicleFire?: Vec2 & { intensity: number };
  rain: number; wind: number; wet: number;
  snowCover?: number;
  storm?: number; blizzard?: number; gust?: number;
  pursuit: 'clear' | 'alert' | 'pursuit' | 'searching' | 'cooldown';
  patrol?: Vec2; traffic: readonly TrafficSample[];
  station?: RadioStationId; radioOn: boolean; speaking: boolean;
  crowd?: readonly StreetSpeaker[];
  sidewalk?: SidewalkListening;
  dialogueBusy?: boolean;
  /** Where a flame or extinguisher stream is running this frame. */
  flame?: Vec2; spray?: Vec2;
  /** A working service crew remains outside the car's acoustic enclosure. */
  serviceSpray?: Vec2;
  /** Panicking pedestrians near the listener and where they are. */
  panic?: Vec2 & { count: number };
  musician?: Vec2 & { pulse: number };
}

/** Interface cues skip the pause mute; street sounds outside sit behind the car body. */
type FoleyBus = 'effects' | 'exterior' | 'interface';
const FOLEY: Record<CityFoley, { id: CitySfxId; level: number; bus?: FoleyBus; fixed?: boolean; rate?: number; duration?: number }> = {
  pager: { id: 'fdbk-pager', level: .42 },
  swing: { id: 'foot-swing', level: .42 },
  hit: { id: 'foot-contact', level: .55 },
  dodge: { id: 'foot-cloth', level: .36 },
  alert: { id: 'foot-guard-alert', level: .55 },
  repair: { id: 'fdbk-repair', level: .55 },
  door: { id: 'car-door', level: .5 },
  ignition: { id: 'car-ignition', level: .42 },
  'door-open': { id: 'car-door-open', level: .43 },
  'start-compact': { id: 'car-starter-compact', level: .53 },
  'start-fleet-sedan': { id: 'car-starter-fleet-sedan', level: .53 },
  'start-delivery-diesel': { id: 'car-starter-delivery-diesel', level: .53 },
  'door-van': { id: 'car-van-door', level: .49 },
  'door-bus': { id: 'car-bus-door', level: .51 },
  'seat-belt': { id: 'car-cabin-controls-buckle', level: .29 },
  'shutdown-petrol': { id: 'car-engine-shutdown-petrol', level: .41 },
  'shutdown-diesel': { id: 'car-engine-shutdown-diesel', level: .41 },
  'stone-step': { id: 'foot-stone-step', level: .31 },
  handoff: { id: 'fdbk-handoff', level: .55 },
  pickup: { id: 'fdbk-pickup', level: .5 },
  'first-aid': { id: 'fdbk-first-aid', level: .55 },
  reel: { id: 'loc-radio-reel', level: .6 },
  forms: { id: 'loc-title-forms', level: .6 },
  'radio-toggle': { id: 'car-cabin-controls-switch', level: .4 },
  'bike-mount': { id: 'car-bike-mount', level: .5 },
  wreck: { id: 'car-wreck', level: .8 },
  draw: { id: 'wpn-draw', level: .42 },
  holster: { id: 'wpn-holster', level: .4 },
  ready: { id: 'wpn-ready', level: .45 },
  suppressed: { id: 'wpn-suppressed', level: .55 },
  throw: { id: 'wpn-throw', level: .42 },
  'bullet-body': { id: 'wpn-bullet-body', level: .52 },
  heal: { id: 'fdbk-heal', level: .5 },
  armor: { id: 'fdbk-armor', level: .5 },
  busted: { id: 'fdbk-busted', level: .6, fixed: true },
  down: { id: 'fdbk-down', level: .62, fixed: true },
  fail: { id: 'fdbk-fail', level: .55, fixed: true },
  cash: { id: 'fdbk-cash', level: .5 },
  payphone: { id: 'loc-payphone-ring', level: .6, bus: 'exterior', fixed: true },
  'ui-move': { id: 'ui-move', level: .2, bus: 'interface', fixed: true },
  'ui-select': { id: 'ui-select', level: .28, bus: 'interface', fixed: true },
  'ui-back': { id: 'ui-back', level: .26, bus: 'interface', fixed: true },
  // Existing recorded material, placed at the actual work. These do not use UI feedback buses.
  'civic-bin-lift': { id: 'fdbk-pickup', level: .18, bus: 'exterior' },
  'civic-bin-load': { id: 'car-hit-curbside-bin', level: .22, bus: 'exterior', rate: .92 },
  'civic-compact': { id: 'loc-shipyard-chain', level: .19, bus: 'exterior', rate: .88, duration: 1.5 },
  'civic-tools': { id: 'loc-garage-tools', level: .25, bus: 'exterior' },
  'civic-power-test': { id: 'car-cabin-controls-switch', level: .21, bus: 'exterior', fixed: true },
  'civic-power-restored': { id: 'car-cabin-controls-switch', level: .24, bus: 'exterior', fixed: true },
  'civic-papers': { id: 'loc-title-forms', level: .18, bus: 'exterior' },
  'civic-door': { id: 'car-door', level: .28, bus: 'exterior', fixed: true },
  // A short warning excerpt is independent of the player's pursuit state.
  'civic-stop-chirp': { id: 'car-patrol-siren', level: .34, bus: 'exterior', fixed: true, duration: .85 },
};
const ENGINE_LAYERS = {
  compact: ['car-engine-compact-idle', 'car-engine-compact-pull-low', 'car-engine-compact-pull-high', 'car-engine-compact-coast'],
  'fleet-sedan': ['car-engine-fleet-sedan-idle', 'car-engine-fleet-sedan-pull-low', 'car-engine-fleet-sedan-pull-high', 'car-engine-fleet-sedan-coast'],
  'delivery-diesel': ['car-engine-delivery-diesel-idle', 'car-engine-delivery-diesel-pull-low', 'car-engine-delivery-diesel-pull-high', 'car-engine-delivery-diesel-coast'],
  'muscle': ['car-engine-muscle-idle', 'car-engine-muscle-pull-low', 'car-engine-muscle-pull-high', 'car-engine-muscle-coast'],
  'sport-turbo': ['car-engine-sport-turbo-idle', 'car-engine-sport-turbo-pull-low', 'car-engine-sport-turbo-pull-high', 'car-engine-sport-turbo-coast'],
  'utility-petrol': ['car-engine-utility-petrol-idle', 'car-engine-utility-petrol-pull-low', 'car-engine-utility-petrol-pull-high', 'car-engine-utility-petrol-coast'],
  'heavy-diesel': ['car-engine-heavy-diesel-idle', 'car-engine-heavy-diesel-pull-low', 'car-engine-heavy-diesel-pull-high', 'car-engine-heavy-diesel-coast'],
  'motorcycle': ['car-engine-motorcycle-idle', 'car-engine-motorcycle-pull-low', 'car-engine-motorcycle-pull-high', 'car-engine-motorcycle-coast'],
  'scooter': ['car-engine-scooter-idle', 'car-engine-scooter-pull-low', 'car-engine-scooter-pull-high', 'car-engine-scooter-coast'],
} as const satisfies Record<string, readonly CitySfxId[]>;
export type EngineFamily = keyof typeof ENGINE_LAYERS;

export function engineFamilyFor(model: VehicleDefinition): EngineFamily {
  const body = model.visual.body;
  if (body === 'motorcycle' || body === 'scooter') return body;
  if (model.category === 'sports') return 'sport-turbo';
  if (body === 'fastback' || body === 'coupe' || body === 'convertible' || body === 'monster') return 'muscle';
  if (body === 'pickup' || body === 'suv' || body === 'buggy') return 'utility-petrol';
  if (body === 'sedan' || body === 'wagon' || body === 'limousine') return 'fleet-sedan';
  if (body === 'van' || body === 'minibus' || body === 'ambulance') return 'delivery-diesel';
  return body === 'hatchback' ? 'compact' : 'heavy-diesel';
}

export function emergencyTone(body?: VehicleBody): EmergencyTone | undefined {
  return body === 'ambulance' ? 'ambulance' : body === 'fire-engine' ? 'fire' : undefined;
}

const EMERGENCY_SIRENS = {
  ambulance: 'traffic-emergency-ambulance',
  fire: 'traffic-emergency-fire',
} as const satisfies Record<EmergencyTone, CitySfxId>;

const COLLISION_FOLEY = {
  bollard: 'car-hit-curbside-bollard', fence: 'car-hit-curbside-fence',
  crate: 'car-hit-curbside-crate', bin: 'car-hit-curbside-bin',
} as const satisfies Record<VehicleCollisionSurface, CitySfxId>;

const ENGINES: readonly CitySfxId[] = ['car-engine-petrol', 'car-engine-diesel', 'car-bike-engine', 'car-scooter-engine'];
/** The recorded engine loop for a vehicle: vans and trucks run diesel, two-wheelers their own. */
export function engineFor(kind?: VehicleKind, body?: RideBody): CitySfxId {
  return body === 'scooter' ? 'car-scooter-engine' : body === 'motorcycle' ? 'car-bike-engine' : kind === 'van' ? 'car-engine-diesel' : 'car-engine-petrol';
}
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
  ...ENGINES, 'car-wet-roll', 'car-wet-skid', 'car-impact-light', 'car-impact-heavy', 'car-horn-player',
  'car-patrol-siren', 'car-traffic-pass', 'car-horn', 'car-tire-grate', 'car-wiper-pass', 'wpn-flame', 'wpn-spray', 'crowd-panic',
  'foot-wet-asphalt', 'foot-concrete', 'foot-metal', 'foot-gravel', 'foot-puddle',
  'car-brake-service', 'car-brake-hard-dry', 'car-brake-hard-wet', 'car-slip-dry', 'car-road-puddle',
  'foot-contact-heavy', 'voice-contact-oh', 'voice-contact-pain', 'voice-final-breath',
  'foot-dry-asphalt', 'foot-sprint-concrete', 'car-road-curb', 'car-side-scrape',
  'car-roll-dry', 'car-slip-sustain-dry', 'car-slip-sustain-wet',
  'traffic-pass-car-dry', 'traffic-pass-van', 'traffic-pass-bus', 'traffic-pass-truck',
  'traffic-pass-bike-motorcycle', 'traffic-pass-bike-scooter', 'traffic-horn-double', 'traffic-horn-heavy',
  'radio-toggle', 'car-brake-creep', 'car-air-brake', 'car-handbrake-lever-pull', 'car-handbrake-lever-release',
  'car-road-bridge', 'car-road-rail', 'car-shift-up', 'car-shift-down', 'car-glass-break', 'car-cabin-controls-indicator',
  'foot-snow', 'foot-scuff', ...Object.values(COLLISION_FOLEY), ...Object.values(EMERGENCY_SIRENS), 'car-fire',
])];

interface Emitter {
  id: keyof typeof CITY_RECORDINGS; at: Vec2; reach: number; level: number;
  gap?: readonly [number, number]; when?: 'rain' | 'wind' | 'people';
}
const site = (id: string, toward = .4, offset: Vec2 = { x: 0, z: 0 }): Vec2 => {
  const landmark = CITY_LANDMARKS.find(item => item.id === id)!;
  const { position: p, block: b } = landmark;
  return { x: p.x + (b.x - p.x) * toward + offset.x, z: p.z + (b.z - p.z) * toward + offset.z };
};
/** Each landmark speaks from the street-facing side of its building. */
export const CITY_EMITTERS: readonly Emitter[] = [
  { id:'loc-mercer-dishes',at:{x:1518,z:-333},reach:21,level:.37,gap:[8,18] },
  { id:'loc-freight-pallet',at:{x:1524,z:-306},reach:24,level:.29,gap:[12,24] },
  { id:'loc-market-tarp',at:{x:1536,z:-305},reach:20,level:.32,when:'rain' },
  { id:'loc-garage-tools',at:{x:1544,z:-362},reach:23,level:.37,gap:[15,29] },
  { id:'loc-shipyard-chain',at:{x:1256,z:-114},reach:20,level:.16,gap:[23,46] },
  { id:'loc-memorial-runoff', at:{x:1434,z:-514}, reach:52, level:.38 },
  { id:'loc-archive-vent', at:{x:1646,z:-351}, reach:75, level:.32 },
  { id:'loc-terrace-leaves', at:{x:786,z:-310}, reach:62, level:.30, gap:[10,24], when:'wind' },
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
  { id: 'loc-quay-gulls', at: site('ferry-terminal', 0, { x: 18, z: 30 }), reach: 130, level: .39, gap: [26, 56] },
  { id: 'loc-quay-rope', at: site('ship-repair', .15, { x: 0, z: 12 }), reach: 27, level: .42, gap: [12, 31] },
  { id: 'loc-market-work', at: site('canal-market', .24), reach: 24, level: .40, gap: [12, 24], when: 'people' },
  { id: 'loc-court-window', at: site('sutter-court', .27), reach: 28, level: .38, gap: [21, 41] },
  { id: 'loc-rail-yard', at: site('freight-exchange', .60), reach: 120, level: .37, gap: [28, 53] },
  { id: 'loc-bus-corner', at: site('civic-hall', -.32), reach: 37, level: .36, gap: [12, 29], when: 'people' },
  { id: 'loc-terrace-wind', at: site('highwater-gardens', .40), reach: 58, level: .42, when: 'wind' },
  { id: 'loc-theater-queue', at: site('blackglass-palace', .12), reach: 28, level: .42, gap: [12, 28], when: 'people' },
  { id: 'street-shop-door', at: site('mercer-diner', .15), reach: 25, level: .44, gap: [13, 25], when: 'people' },
  { id: 'street-shop-door', at: site('blue-hour-arcade', .20), reach: 24, level: .40, gap: [16, 33], when: 'people' },
  { id: 'street-loading-door', at: site('union-garage', .42), reach: 43, level: .43, gap: [24, 49] },
  { id: 'street-litter-wind', at: site('sutter-court', .12), reach: 25, level: .38, gap: [15, 38], when: 'wind' },
  { id: 'street-litter-wind', at: site('civic-hall', -.18), reach: 24, level: .36, gap: [25, 50], when: 'wind' },
  { id: 'wx-roof-runoff', at: site('mercer-diner', .35), reach: 17, level: .43, when: 'rain' },
  { id: 'wx-roof-runoff', at: site('union-garage', .25), reach: 18, level: .42, when: 'rain' },
  { id: 'wx-tarp-gust', at: site('canal-market', .15), reach: 30, level: .39, gap: [17, 37], when: 'wind' },
  { id: 'wx-tarp-gust', at: site('ferry-terminal', .24), reach: 37, level: .38, gap: [21, 43], when: 'wind' },
];

const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, Number.isFinite(n) ? n : a));
const falloff = (distance: number, reach: number) => clamp(1 - distance / reach, 0, 1) ** 2;
const panFor = (at: Vec2, listener: Vec2) => clamp((at.x - listener.x) / 30, -.85, .85);
const HALF_ROAD = WORLD.roads.width / 2;
const near = (p: Vec2, at: Vec2, radius: number) => (p.x - at.x) ** 2 + (p.z - at.z) ** 2 < radius * radius;
const METAL = [site('ship-repair', .2), site('scrapworks', .2)];
const GRAVEL = [site('highwater-gardens', .3), site('scrapworks', .12, { x: -18, z: 12 })];
const CIVIC_STEPS = [site('civic-hall', .2), site('highwater-gardens', .18)];
const BRIDGE_JOINTS = [COUNTY_EDGE, EAST_BANK].map(x => ({
  a: { x, z: COUNTY.bridge.z - 6.5 }, b: { x, z: COUNTY.bridge.z + 6.5 },
}));

/** Recorded footsteps follow the real map: roadway, kerb and plaza, two
 * metal yards and the Highwater garden paths. */
export function surfaceAt(p: Vec2): Surface {
  const region=regionAt(p);if(region){const lane=nearestLane(p,region.roads);return lane.road&&lane.distance<=lane.road.width/2 ? lane.road.surface==='gravel'?'gravel':'asphalt':region.id==='upper'?'gravel':'concrete';}
  if(crossingAt(p))return 'metal';
  if (p.x>COUNTY_EDGE) return p.x<EAST_BANK?'metal':countySurface(p)==='paved'?'asphalt':'gravel';
  if (METAL.some(at => near(p, at, 24))) return 'metal';
  if (GRAVEL.some(at => near(p, at, 28))) return 'gravel';
  const road = WORLD.roads.vertical.some(x => Math.abs(p.x - x) <= HALF_ROAD) || WORLD.roads.horizontal.some(z => Math.abs(p.z - z) <= HALF_ROAD);
  return road ? 'asphalt' : 'concrete';
}
/** The gutter drains the city draws, so a tyre clunk always has a grate under it. */
export const DRAIN_GRATES: readonly Vec2[] = STREET_DRAINS;
/** Every straight piece of the Switchyard railway, curves included, so road crossings clunk too. */
export const RAIL_LINES: readonly { a: Vec2; b: Vec2 }[] = RAILWAYS.flatMap(path =>
  path.points.slice(1).map((point, index) => ({ a: path.points[index], b: point })));
/** Whether the movement from `p` to `q` crosses the segment `a`-`b`. Sides are
 * half-open, so a frame that lands exactly on a rail still counts once. */
function crossesSegment(p: Vec2, q: Vec2, a: Vec2, b: Vec2): boolean {
  const side = (o: Vec2, u: Vec2, v: Vec2) => (u.x - o.x) * (v.z - o.z) - (u.z - o.z) * (v.x - o.x) < 0;
  return side(p, q, a) !== side(p, q, b) && side(a, b, p) !== side(a, b, q);
}

const BUSKER_CHORDS = [[50, 57, 60, 65], [43, 55, 59, 64], [48, 55, 59, 64], [45, 55, 60, 64],
  [50, 57, 60, 65], [43, 53, 59, 62], [48, 55, 59, 62], [48, 55, 59, 64]] as const;

/** silentAt: audio-clock time the voice fell silent; undefined while audible. */
interface LoopVoice { gain: GainNode; pan?: StereoPannerNode; source?: AudioBufferSourceNode; silentAt?: number; id?: CitySfxId }
/** A silent loop keeps its source this many audio-clock seconds, independent of
 * frame rate. The clock stops while the context is suspended (a paused game),
 * so pausing never retires a voice and resuming continues the same countdown. */
const LOOP_IDLE_SECONDS = 8;

export class CitySoundBank {
  private readonly base = (import.meta.env?.BASE_URL ?? './') + 'audio/sfx/';
  private readonly buffers = new Map<string, AudioBuffer>();
  private readonly loading = new Set<string>();
  private readonly failed = new Set<string>();
  private readonly loops = new Map<string, LoopVoice>();
  private readonly shots = new Set<AudioScheduledSourceNode>();
  private readonly lastVariant = new Map<CitySfxId, number>();
  private readonly nextEmit = new Map<number, number>();
  private readonly passed = new Map<string, number>();
  private readonly loads = new AbortController();
  private readonly nightBuffers = new Map<string, Promise<AudioBuffer | undefined>>();
  private silenceSerial = 0;
  private readonly exterior: GainNode;
  private readonly exteriorFilter: BiquadFilterNode;
  readonly streetVoices: PedestrianVoices;
  private readonly nodes: AudioNode[] = [];
  private bed?: CityDistrictId;
  private bedCandidate?: CityDistrictId;
  private bedCandidateTime = 0;
  private handbrake = false;
  private previousSpeed = 0;
  private braking = false;
  private inPuddle = false;
  private nextSplash = 0;
  private nextCurb = 0;
  private nextCrowdDetail = 0;
  private nextNightlifeDetail = 0;
  private lastNightlifeDetailAt = 0;
  private lastNightlifeMoment = '';
  private nightlifeDetailVariant = 0;
  private nightlifeMusic?: NightlifeSoundscape;
  private nextIndicator = 0;
  private nextGear = 0;
  private nextCreep = 0;
  private nextAirBrake = 0;
  private pastDrive?: { id: string; gear: string; running: boolean; lever: boolean; glassStress: number; horn: boolean };
  private readonly trafficSpeeds = new Map<string, { speed: number; at: number }>();
  private readonly trafficHorns = new Map<string, { serial: number; at: number }>();
  private nextReaction = 0;
  private nextWiper = 0;
  private nextGust = 0;
  private nextEmitterShot = 0;
  private nextTrafficPass = 0;
  private nextHorn = 0;
  private nextPanic = 0;
  private lastPluck = -1;
  private guitar?: PeriodicWave;
  private guitarPan?: StereoPannerNode;
  private guitarGain?: GainNode;
  private musicMuted = false;
  private panicCount = 0;
  private lastGrate = '';
  private lastPosition?: Vec2;
  private frame?: CityAudioFrame;
  private seed = 0x2f6e2b1;
  private disposed = false;

  constructor(private context: AudioContext, private buses: { ambience: AudioNode; vehicle: AudioNode; effects: AudioNode; interface?: AudioNode; radio?: AudioNode }) {
    this.exteriorFilter = this.keep(context.createBiquadFilter());
    this.exteriorFilter.type = 'lowpass';
    this.exteriorFilter.frequency.value = 18000;
    this.exterior = this.keep(context.createGain());
    this.exterior.connect(this.exteriorFilter);
    this.exteriorFilter.connect(buses.ambience);
    this.streetVoices = new PedestrianVoices(context, this.exterior);
  }

  /** True once at least one take of this sound is decoded. */
  ready(id: CitySfxId): boolean {
    return CITY_SFX[id].files.some(file => this.buffers.has(file));
  }

  engineLayersReady(family: EngineFamily | undefined): boolean {
    return !!family && ENGINE_LAYERS[family].every(id => this.ready(id));
  }

  preload(): Promise<void> {
    return Promise.all(CORE.map(id => this.want(id))).then(() => undefined);
  }

  prepareNight(id: string): Promise<AudioBuffer | undefined> | undefined {
    if (!STREET_JOB_FOLEY.has(id) || !this.context.decodeAudioData || this.disposed) return;
    let pending = this.nightBuffers.get(id);
    if (!pending) {
      const path = (import.meta.env?.BASE_URL ?? './') + streetJobRecording(id, 'sfx');
      pending = fetch(path, { signal: this.loads.signal }).then(async response =>
        response.ok ? this.context.decodeAudioData(await response.arrayBuffer()) : undefined
      ).catch(() => undefined);
      this.nightBuffers.set(id, pending);
    }
    return pending;
  }

  async nightFoley(id: string, at: Vec2): Promise<void> {
    const serial = this.silenceSerial;
    const buffer = await this.prepareNight(id);
    const listener = this.frame?.listener;
    if (!buffer || !listener || this.disposed || serial !== this.silenceSerial) return;
    const distance = Math.hypot(at.x-listener.x, at.z-listener.z);
    this.playBuffer(buffer, this.buses.effects, .90 * falloff(distance, 42), {pan:panFor(at,listener)});
  }

  /** Recorded foley for gameplay feedback. Returns false to keep the synth fallback.
   * A sound given a position pans and fades with distance from the last listener;
   * one too far away is still handled, so its stand-in does not play instead. */
  play(cue: CityFoley, delay = 0, at?: Vec2, reach = 60): boolean {
    const entry = FOLEY[cue];
    const id = cue === 'radio-toggle' && !this.want(entry.id) ? 'radio-toggle' : entry.id;
    if (!this.want(id)) return false;
    const listener = this.frame?.listener;
    const level = entry.level * (at && listener ? falloff(Math.hypot(at.x - listener.x, at.z - listener.z), reach) : 1);
    if (level <= .002) return true;
    const rate = entry.rate ?? (entry.fixed || cue === 'door' || cue === 'ignition' ? 1 : .97 + this.random() * .06);
    const ui = entry.bus === 'interface';
    const bus = ui ? this.buses.interface ?? this.buses.effects : entry.bus === 'exterior' ? this.exterior : this.buses.effects;
    return this.shot(id, bus, level, { rate, delay, pan: at && listener ? panFor(at, listener) : 0, ui, duration: entry.duration });
  }

  /** One recorded thunder roll, heard outside and muffled in the car. */
  thunder(level: number): boolean {
    if (!this.want('wx-thunder')) return false;
    this.shot('wx-thunder', this.exterior, clamp(level, 0, 1) * .7, { rate: .94 + this.random() * .1 });
    return true;
  }

  footScuff(): void {
    this.shot('foot-scuff', this.buses.effects, .24);
  }

  footstep(at: Vec2, gait: 'sneak' | 'walk' | 'sprint', puddle = 0, wet = .9, snow = 0): boolean {
    const surface = surfaceAt(at);
    const base: CitySfxId = surface === 'asphalt' ? 'foot-wet-asphalt' : surface === 'concrete' ? 'foot-concrete'
      : surface === 'metal' ? 'foot-metal' : 'foot-gravel';
    const detail = snow > .22 && surface !== 'metal' ? 'foot-snow' : puddle > .26 ? 'foot-puddle'
      : surface === 'asphalt' && wet < .38 ? 'foot-dry-asphalt' : surface !== 'asphalt' && CIVIC_STEPS.some(step => near(at, step, 3.6)) ? 'foot-stone-step'
      : surface === 'concrete' && gait === 'sprint' ? 'foot-sprint-concrete' : undefined;
    const id = detail && this.want(detail) ? detail : base;
    if (!this.want(id)) return false;
    const level = gait === 'sneak' ? .1 : gait === 'sprint' ? .3 : .21;
    const played = this.shot(id, this.buses.effects, level, { rate: .95 + this.random() * .1 });
    if (played && gait === 'sneak' && this.random() < .22) this.shot('foot-cloth', this.buses.effects, .12, { rate: 1.05, delay: .08 });
    return played;
  }

  personImpact(impact: DamageImpact, at: Vec2, listener: Vec2): boolean {
    if (impact.damage <= 0) return false;
    const level = falloff(Math.hypot(at.x - listener.x, at.z - listener.z), 38);
    const heavy = impact.source === 'vehicle' || (impact.source === 'melee' && impact.strength >= .42);
    const pan = panFor(at, listener);
    const force = clamp(impact.strength, 0, 1);
    const handled = heavy && this.want('foot-contact-heavy') && (level < .002
      || this.shot('foot-contact-heavy', this.buses.effects, level * (.52 + force * .29), { pan, rate: .96 + this.random() * .08 }));
    const now = this.context.currentTime;
    if (impact.targetKind !== 'player' && level > .02 && (impact.fatal || now >= this.nextReaction)) {
      const voice = impact.fatal ? 'voice-final-breath' : force >= .38 ? 'voice-contact-pain' : 'voice-contact-oh';
      if (this.want(voice) && this.shot(voice, this.buses.effects, level * (impact.fatal ? .40 : .38 + force * .15),
        { pan, delay: impact.fatal ? .17 : .055, rate: .95 + this.random() * .10 })) this.nextReaction = now + .28;
    }
    return handled;
  }

  /** Light and heavy body hits follow the simulation's collision impulse. */
  collision(impulse: number, at: Vec2, scrape = false, surface?: VehicleCollisionSurface): boolean {
    const heavy = impulse >= 12;
    const material = surface ? COLLISION_FOLEY[surface] : undefined;
    const id = material && this.want(material) ? material : scrape && this.want('car-side-scrape') ? 'car-side-scrape'
      : heavy ? 'car-impact-heavy' : 'car-impact-light';
    if (!this.want(id)) return false;
    const level = heavy ? clamp(.55 + (impulse - 12) * .02, .55, .85) : clamp(.32 + impulse * .025, .35, .6);
    this.shot(id, this.buses.effects, level, { rate: .96 + this.random() * .08 });
    return true;
  }

  update(frame: CityAudioFrame, dt: number): void {
    if (this.disposed) return;
    this.frame = frame;
    const now = this.context.currentTime, p = frame.listener;
    const inside = frame.inVehicle;
    // High-altitude policy: up to 6 m the street mix is unchanged. Above that,
    // sidewalk detail stops and street beds thin out until 46 m, where only distant
    // traffic and loud warning cues (sirens, horns) carry. Street sources use true
    // 3D distance from the listener, as rotors and wildlife already do.
    const lift = Math.max(0, frame.listenerAltitude ?? 0), street = clamp(1 - (lift - 6) / 40, 0, 1), grounded = lift <= 6;
    const reach = (at: Vec2) => Math.hypot(at.x - p.x, at.z - p.z, lift);
    this.streetVoices.update(frame);
    const snow = frame.snowCover ?? 0;
    const district = districtAt(p.x, p.z)?.id;
    const people = frame.sidewalkDensity ?? 0;
    const busy = (district === 'low-ward' || district === 'blackglass') ? clamp((people - 3) / 6, 0, 1) : 0;
    const voices = (frame.speaking || frame.dialogueBusy ? .3 : 1) * clamp(people / 5, 0, 1) * street;
    this.loop('street-people-small', 'street-walla-small', this.exterior, .24 * voices * (1 - busy), 1, 0, .5);
    this.loop('street-people-busy', 'street-walla-busy', this.exterior, .26 * voices * busy, 1, 0, .5);
    const trafficFloor = district === 'municipal-core' || district === 'blackglass' ? .1 : .04;
    const trafficActivity = clamp(frame.traffic.length / 8, 0, 1);
    const streetMix = district ? clamp(trafficActivity + trafficFloor * 2.6, 0, 1) : 0;
    this.loop('traffic-distance', 'traffic-bed-arterial', this.exterior, streetMix * .30 * (.35 + .65 * street), 1, 0, .6);
    this.loop('traffic-side-street', 'traffic-bed-side-street', this.exterior, district ? (1 - streetMix) * .24 * street : 0, 1, 0, .6);
    if (grounded && voices > .24 && now >= this.nextCrowdDetail && !frame.dialogueBusy && !frame.speaking) {
      const source = frame.crowd?.find(person => (person.mode === 'walk' || person.mode === 'idle') && near(person, p, 15));
      if (source) {
        const sound = source.moving ? 'street-crowd-detail-walk-by' : 'street-crowd-detail-laugh';
        if (this.want(sound)) {
          this.shot(sound, this.exterior, .41 * falloff(Math.hypot(source.x - p.x, source.z - p.z), 31), { pan: panFor(source, p) });
          this.nextCrowdDetail = now + 9 + this.random() * 13;
        }
      }
    }
    this.target(this.exteriorFilter.frequency, inside ? 1300 - snow * 210 : 18000 - snow * 9900, .24);
    this.target(this.exterior.gain, (inside ? .6 : 1) * (frame.speaking ? .55 : 1), .2);

    this.updateBed(p, dt, lift);
    this.updateEmitters(frame, now);
    this.updateNightlife(frame, now);
    this.playBusker(this.musicMuted || frame.dialogueBusy || frame.speaking ? undefined : frame.musician, p, now);

    const rain = clamp(frame.rain, 0, 1), wind = clamp(frame.wind, 0, 1);
    const severe = clamp(frame.storm ?? 0, 0, 1), gust = clamp(frame.gust ?? .5, 0, 1);
    const storm = clamp((rain - .61) / .35, 0, 1);
    if (storm > .02) this.want('wx-rain-heavy');
    const stormMix = this.ready('wx-rain-heavy') ? storm : 0;
    this.loop('street-rain', 'wx-street-rain', this.exterior, rain > .04 ? rain * .62 * (1 - stormMix) : 0);
    this.loop('heavy-rain', 'wx-rain-heavy', this.exterior, stormMix * (.70 + severe * gust * .10), 1, (gust - .5) * severe * .24, .7);
    this.loop('windshield-rain', 'wx-windshield-rain', this.buses.vehicle, inside && rain > .04 ? rain * .5 : 0);
    const windshield = Math.max(rain, (frame.blizzard ?? 0) * .65);
    if (inside && windshield > .2 && now >= this.nextWiper && this.want('car-wiper-pass')) {
      this.shot('car-wiper-pass', this.buses.vehicle, .16 + windshield * .1);
      this.nextWiper = now + 2.7 - windshield * 1.2 - severe * .45;
    }
    if (districtAt(p.x, p.z)?.id === 'breakwater' && wind > .35 && now >= this.nextGust) {
      if (this.nextGust && this.want('wx-dock-gust')) this.shot('wx-dock-gust', this.exterior, .22 + wind * .2, { pan: (this.random() - .5) * 1.2 });
      this.nextGust = now + 40 + this.random() * 40;
    }

    // Vehicle layers sit on the vehicle bus, which AudioEngine mutes on foot.
    const speed = clamp(Math.abs(frame.speed), 0, 90), throttle = clamp(Math.abs(frame.throttle), 0, 1);
    const engine = engineFor(frame.vehicleKind, frame.vehicleBody), twoWheels = !!frame.vehicleBody;
    // Small engines rev higher through the same speed range.
    const rate = frame.engineRevs === undefined ? (twoWheels ? clamp(.78 + speed / 40 + throttle * .2, .75, 2.2) : clamp(.72 + speed / 48 + throttle * .16, .7, 2))
      : (twoWheels ? .67 : .63) + clamp(frame.engineRevs, 0, 1) * (twoWheels ? 1.45 : 1.1);
    const misfire = frame.vehicleHealth < 28 ? .78 + Math.sin(now * 31) * .14 : 1;
    const load = (frame.braking ?? 0) > .1 ? 0 : throttle;
    const engineLevel = inside && frame.engineRunning !== false ? (.38 + load * .27 + speed * .002) * misfire : 0;
    const damage = frame.engineFamily !== 'delivery-diesel' && frame.engineFamily !== 'heavy-diesel'
      && frame.vehicleHealth < 28 && engineLevel > 0 && this.want('car-engine-damaged') ? clamp((28 - frame.vehicleHealth) / 22, 0, .8) : 0;
    this.loop('rough-engine', 'car-engine-damaged', this.buses.vehicle, engineLevel * damage, .9 + speed / 130);
    if (inside && frame.engineFamily) for (const id of ENGINE_LAYERS[frame.engineFamily]) this.want(id);
    const layered = this.engineLayersReady(frame.engineFamily);
    for (const id of ENGINES) this.loop('engine:' + id, id, this.buses.vehicle, !layered && id === engine ? engineLevel * (1 - damage) : 0, rate);
    const revs = clamp(frame.engineRevs ?? (rate - .65) / 1.15, 0, 1);
    const moving = clamp(speed / 6 + load * .75, 0, 1);
    const high = clamp((revs - .44) / .35, 0, 1);
    const pull = clamp((load + .06) * 1.45, 0, 1);
    const levels = [1 - moving, moving * pull * (1 - high), moving * pull * high, moving * (1 - pull)];
    const rates = [1 + load * .17, .77 + revs * .58, .78 + revs * .35, .8 + revs * .48];
    for (const [family, ids] of Object.entries(ENGINE_LAYERS)) for (const [i, id] of ids.entries()) {
      this.loop('engine:' + id, id, this.buses.vehicle, layered && frame.engineFamily === family ? engineLevel * (1 - damage) * levels[i] : 0, rates[i], 0, .12);
    }
    if (inside) this.want('car-roll-dry');
    const wetMix = this.ready('car-roll-dry') ? clamp((frame.wet - .2) / .55, 0, 1) : 1;
    const roll = inside ? (Math.min(speed, 32) / 32) ** 1.2 * (twoWheels ? .55 : 1) * (1 - snow * .48) : 0;
    const rollRate = .85 + Math.min(speed, 60) / 110 - snow * .16;
    const gravel = roll > .002 && surfaceAt(p) === 'gravel' && this.want('car-roll-gravel') ? 1 : 0;
    const snowRoll = roll > .002 && snow > .22 && this.want('car-roll-snow') ? clamp((snow - .18) / .4, 0, 1) : 0;
    const paved = (1 - gravel) * (1 - snowRoll);
    this.loop('gravel-roll', 'car-roll-gravel', this.buses.vehicle, roll * gravel * (1 - snowRoll) * .58, rollRate);
    this.loop('snow-roll', 'car-roll-snow', this.buses.vehicle, roll * snowRoll * .64, rollRate);
    this.loop('wet-roll', 'car-wet-roll', this.buses.vehicle, roll * paved * wetMix * (.45 + .36 * frame.wet), rollRate);
    this.loop('dry-roll', 'car-roll-dry', this.buses.vehicle, roll * paved * (1 - wetMix) * .51, rollRate);
    const service = emergencyTone(frame.driving?.body);
    const heavyHorn = frame.engineFamily === 'heavy-diesel' && this.want('traffic-horn-heavy');
    this.loop('horn', 'car-horn-player', this.buses.vehicle, inside && frame.horn && !service && !heavyHorn ? .55 : 0, 1, 0, .025);
    this.updateDrivingFoley(frame, speed, now);
    this.loop('rattle', 'car-damage-rattle', this.buses.vehicle, inside && frame.vehicleHealth < 65 && speed > 2.5 ? (65 - frame.vehicleHealth) / 65 * Math.min(speed / 18, 1) * .45 : 0);
    this.loop('am-hiss', 'radio-am-hiss', this.buses.radio ?? this.buses.vehicle,
      inside && frame.radioOn && frame.station === 'wvb-civic' ? (frame.speaking ? .045 : .09) : 0);
    const skidding = inside && speed > 5 && (frame.tireSlip === undefined ? frame.handbrake && speed > 11 : frame.tireSlip > .28);
    const skid = frame.wet < .38 && this.want('car-slip-dry') ? 'car-slip-dry' : 'car-wet-skid';
    if (skidding && !this.handbrake && this.want(skid)) this.shot(skid, this.buses.vehicle, clamp(.3 + speed / 70, .3, .65));
    this.handbrake = skidding;
    const slideLevel = skidding ? clamp((frame.tireSlip ?? .36) * .72, .13, .48) : 0;
    this.loop('dry-slide', 'car-slip-sustain-dry', this.buses.vehicle, slideLevel * (1 - wetMix), .9 + speed / 80, 0, .09);
    this.loop('wet-slide', 'car-slip-sustain-wet', this.buses.vehicle, slideLevel * wetMix, .9 + speed / 80, 0, .09);
    const brake = frame.braking ?? 0;
    if (!inside || brake < .06 || speed < .75) this.braking = false;
    if (inside && brake >= .06 && !skidding && !frame.handbrake && !this.braking && speed > 1.5 && this.previousSpeed > speed + .04) {
      const id = brake > .7 && speed > 10 ? (frame.wet > .38 ? 'car-brake-hard-wet' : 'car-brake-hard-dry') : 'car-brake-service';
      if (this.want(id)) this.braking = this.shot(id, this.buses.vehicle, clamp(.38 + speed / 55, .38, .76));
    }
    this.previousSpeed = inside ? speed : 0;
    const water = frame.puddle ?? 0;
    if (!inside || water < .17) this.inPuddle = false;
    if (inside && water > .29 && speed > 2.8 && !this.inPuddle && now >= this.nextSplash && this.want('car-road-puddle')) {
      this.inPuddle = this.shot('car-road-puddle', this.buses.vehicle, clamp(.23 + speed / 60 + water * .2, .26, .72));
      this.nextSplash = now + .52;
    }
    if (inside && speed > 4) {
      this.crossings(p);
      const previous = this.lastPosition;
      if (district && previous && now >= this.nextCurb && Math.hypot(p.x - previous.x, p.z - previous.z) < 4
        && (surfaceAt(p) === 'asphalt') !== (surfaceAt(previous) === 'asphalt') && this.want('car-road-curb')) {
        this.shot('car-road-curb', this.buses.vehicle, clamp(.18 + speed / 70, .24, .54));
        this.nextCurb = now + .65;
      }
    }
    this.lastPosition = inside ? { x: p.x, z: p.z } : undefined;

    // The nearest active patrol carries the recorded siren.
    const chase = frame.pursuit === 'pursuit' ? .62 : frame.pursuit === 'alert' ? .46 : frame.pursuit === 'searching' ? .14 : 0;
    const patrol = frame.patrol;
    const sirenLevel = patrol ? chase * (.35 + .65 * falloff(Math.hypot(patrol.x - p.x, patrol.z - p.z), 170)) : 0;
    this.loop('siren', 'car-patrol-siren', this.exterior, sirenLevel * (frame.speaking ? .65 : 1), 1, patrol ? panFor(patrol, p) : 0);
    for (const tone of ['ambulance', 'fire'] as const) {
      const responder = frame.emergency?.[tone];
      const playerSiren = inside && frame.horn && service === tone;
      const volume = playerSiren ? .49 : responder ? .64 * falloff(Math.hypot(responder.x - p.x, responder.z - p.z), 130) : 0;
      this.loop('emergency:' + tone, EMERGENCY_SIRENS[tone], this.exterior, volume * (frame.speaking ? .6 : 1),
        1, !playerSiren && responder ? panFor(responder, p) : 0, .13);
    }

    // Held weapon streams loop while they run and stop with a short release.
    const stream = (at?: Vec2) => at ? falloff(Math.hypot(at.x - p.x, at.z - p.z), 50) : 0;
    this.loop('flame', 'wpn-flame', this.buses.effects, .5 * stream(frame.flame), 1, frame.flame ? panFor(frame.flame, p) : 0, .06);
    const fireLevel = .65 * stream(frame.vehicleFire) * (frame.vehicleFire?.intensity ?? 0);
    const fireReady = fireLevel > .002 && this.want('car-fire');
    const firePan = frame.vehicleFire ? panFor(frame.vehicleFire, p) : 0;
    this.loop('vehicle-fire', 'car-fire', this.exterior, fireReady ? fireLevel : 0, 1, firePan, .12);
    this.loop('vehicle-fire-fallback', 'wpn-flame', this.exterior, fireReady ? 0 : fireLevel, .72, firePan, .12);
    this.loop('spray', 'wpn-spray', this.buses.effects, .42 * stream(frame.spray), 1, frame.spray ? panFor(frame.spray, p) : 0, .06);
    this.loop('service-spray', 'wpn-spray', this.exterior, .34 * stream(frame.serviceSpray), 1,
      frame.serviceSpray ? panFor(frame.serviceSpray, p) : 0, .09);
    if (rain > .5) this.want('wx-thunder');

    // A crowd breaking into a run gets one burst of voices, not one per frightened person.
    const panic = frame.panic, count = panic?.count ?? 0;
    if (panic && count >= 2 && (this.panicCount < 2 || count >= this.panicCount + 3) && now >= this.nextPanic && this.want('crowd-panic')) {
      this.shot('crowd-panic', this.exterior, clamp(.3 + count * .04, .3, .6) * falloff(reach(panic), 45), { pan: panFor(panic, p), rate: .96 + this.random() * .08 });
      this.nextPanic = now + 7;
    }
    this.panicCount = count;

    this.updateTrafficHorns(frame, now);
    let slow: TrafficSample | undefined, slowDistance = 20;
    for (const car of frame.traffic) {
      const distance = Math.hypot(car.x - p.x, car.z - p.z);
      if (car.large) {
        const previous = this.trafficSpeeds.get(car.id);
        if (previous && now - previous.at < .3 && previous.speed > 1.7 && car.speed <= 1.7 && car.braking
          && now >= this.nextAirBrake && distance < 30 && this.want('car-air-brake')) {
          this.shot('car-air-brake', this.exterior, .62 * falloff(distance, 43), { pan: panFor(car, p) });
          this.nextAirBrake = now + .8;
        }
        this.trafficSpeeds.set(car.id, { speed: car.speed, at: now });
      }
      if (car.speed < 4 && car.family && distance < slowDistance) {
        slow = car; slowDistance = distance;
      }
      if (now < this.nextTrafficPass || car.speed < 4 || distance > 24 || (this.passed.get(car.id) ?? -99) > now - 7) continue;
      const approach = (car.x - p.x) * (car.vx ?? 0) + (car.z - p.z) * (car.vz ?? 0);
      if (car.vx !== undefined && approach > 0) continue;
      const sample = car.body === 'motorcycle' ? 'traffic-pass-bike-motorcycle' : car.body === 'scooter' ? 'traffic-pass-bike-scooter'
        : car.body === 'bus' ? 'traffic-pass-bus' : car.large ? 'traffic-pass-truck' : car.family === 'delivery-diesel' ? 'traffic-pass-van'
        : frame.wet < .38 ? 'traffic-pass-car-dry' : 'car-traffic-pass';
      const id = this.want(sample) ? sample : 'car-traffic-pass';
      if (!this.want(id)) continue;
      if (this.shot(id, this.exterior, clamp(.38 + car.speed / 65, .38, .78) * falloff(distance, 46),
        { pan: panFor(car, p), rate: .92 + Math.min(car.speed, 30) / 160 })) {
        this.passed.set(car.id, now);
        this.nextTrafficPass = now + .68;
      }
    }
    for (const [family, ids] of Object.entries(ENGINE_LAYERS)) {
      const idle = slow?.family === family ? slow : undefined;
      this.loop('traffic-idle:' + family, ids[0], this.exterior, idle ? .40 * falloff(slowDistance, 30) : 0,
        idle ? 1 + idle.speed * .035 : 1, idle ? panFor(idle, p) : 0, .26);
    }
    if (this.passed.size > 64) for (const [id, at] of this.passed) if (at < now - 30) this.passed.delete(id);
    if (this.trafficSpeeds.size > 36) for (const [id, sample] of this.trafficSpeeds) if (sample.at < now - 2) this.trafficSpeeds.delete(id);
  }

  /** Drivers sound their own horns. Competing cues are consumed instead of
   * building a delayed chorus, and the nearest actual response gets the mix. */
  private updateTrafficHorns(frame: CityAudioFrame, now: number): void {
    let nearest: TrafficSample | undefined, nearestDistance = 60;
    for (const car of frame.traffic) {
      if (car.hornSerial === undefined) continue;
      const previous = this.trafficHorns.get(car.id);
      this.trafficHorns.set(car.id, { serial: car.hornSerial, at: now });
      if (!car.honking || car.hornSerial <= 0 || previous?.serial === car.hornSerial || now < this.nextHorn) continue;
      const distance = Math.hypot(car.x - frame.listener.x, car.z - frame.listener.z);
      if (distance < nearestDistance) { nearest = car; nearestDistance = distance; }
    }
    if (nearest) {
      const sample = nearest.large ? 'traffic-horn-heavy' : 'traffic-horn-double';
      const horn = this.want(sample) ? sample : 'car-horn';
      if (this.want(horn) && this.shot(horn, this.exterior, .52 * falloff(nearestDistance, 60),
        { pan: panFor(nearest, frame.listener) })) this.nextHorn = now + .9;
    }
    if (this.trafficHorns.size > 64) for (const [id, heard] of this.trafficHorns) {
      if (heard.at < now - 30) this.trafficHorns.delete(id);
    }
  }

  private updateDrivingFoley(frame: CityAudioFrame, speed: number, now: number): void {
    const vehicle = frame.driving, last = this.pastDrive;
    if (!frame.inVehicle || !vehicle) {
      this.pastDrive = undefined;
      this.loop('reverse-gear', 'car-reverse-whine', this.buses.vehicle, 0);
      this.loop('cabin-wind', 'car-cabin-speed', this.buses.vehicle, 0);
      return;
    }
    const twoWheels = vehicle.body === 'motorcycle' || vehicle.body === 'scooter';
    const heavy = frame.engineFamily === 'heavy-diesel';
    const diesel = heavy || frame.engineFamily === 'delivery-diesel';
    const running = frame.engineRunning !== false;
    const bus = this.buses.vehicle;
    const sound = (name: CitySfxId, level: number) => this.want(name) && this.shot(name, bus, level);
    this.pastDrive = { id: vehicle.id, gear: vehicle.gear, running, lever: frame.handbrake, glassStress: vehicle.glassStress ?? 0, horn: !!frame.horn };
    this.loop('reverse-gear', 'car-reverse-whine', bus, vehicle.gear === 'R' && !twoWheels && running ? clamp(speed / 8, 0, 1) * .37 : 0, .9 + speed * .045);
    this.loop('cabin-wind', 'car-cabin-speed', bus, !twoWheels ? clamp((speed - 17) / 19, 0, 1) * .41 : 0);
    if (frame.horn && !last?.horn && heavy && !emergencyTone(vehicle.body)) sound('traffic-horn-heavy', .67);
    if (!last || last.id !== vehicle.id) return;
    if (last.lever !== frame.handbrake && !twoWheels) sound(frame.handbrake ? 'car-handbrake-lever-pull' : 'car-handbrake-lever-release', .38);
    if (last.running && !running) sound(diesel ? 'car-engine-shutdown-diesel' : 'car-engine-shutdown-petrol', .48);
    if (!twoWheels && (vehicle.glassStress ?? 0) >= .38 && last.glassStress < .38) sound('car-glass-break', .58);
    const gear = Number(vehicle.gear), previousGear = Number(last.gear);
    if (running && gear > 0 && previousGear > 0 && gear !== previousGear && now >= this.nextGear) {
      sound(gear > previousGear ? 'car-shift-up' : 'car-shift-down', .40);
      this.nextGear = now + .45;
    }
    const nearJunction = WORLD.roads.vertical.some(x => Math.abs(frame.listener.x - x) < 10)
      && WORLD.roads.horizontal.some(z => Math.abs(frame.listener.z - z) < 10);
    if (!twoWheels && running && nearJunction && speed > 1 && speed < 12 && Math.abs(vehicle.steering) > .48 && now >= this.nextIndicator) {
      sound('car-cabin-controls-indicator', .36);
      this.nextIndicator = now + .56;
    }
    if (this.previousSpeed > 1.7 && speed <= 1.7 && (frame.braking ?? 0) > .12 && !frame.handbrake) {
      if (heavy && now >= this.nextAirBrake) {
        sound('car-air-brake', .57);
        this.nextAirBrake = now + .8;
      } else if (!heavy && !twoWheels && now >= this.nextCreep) {
        sound('car-brake-creep', .33);
        this.nextCreep = now + 3 + this.random() * 4;
      }
    }
  }

  setMusicMuted(muted: boolean): void {
    this.musicMuted = muted;
    if (muted) this.nightlifeMusic?.pause();
    if (this.guitarGain) setMusicMuted(this.guitarGain.gain, this.context.currentTime, muted);
  }

  silence(stopLoops = false): void {
    this.silenceSerial++;
    this.previousSpeed = 0; this.braking = false; this.inPuddle = false; this.lastPosition = undefined; this.handbrake = false;
    this.pastDrive = undefined; this.trafficSpeeds.clear();
    this.streetVoices.silence();
    this.nightlifeMusic?.pause();
    if (stopLoops) for (const voice of this.loops.values()) {
      this.release(voice);
      voice.gain.gain.cancelScheduledValues(this.context.currentTime);
      voice.gain.gain.setValueAtTime(0, this.context.currentTime);
    }
    for (const source of this.shots) {
      try { source.stop(); } catch { /* Already stopped. */ }
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    this.loads.abort();
    this.silence();
    this.nightlifeMusic?.dispose();
    for (const voice of this.loops.values()) this.release(voice);
    for (const node of this.nodes) node.disconnect();
    this.loops.clear();
    this.buffers.clear();
  }

  private updateBed(p: Vec2, dt: number, lift = 0): void {
    const here = districtAt(p.x, p.z)?.id;
    if (here && here !== this.bed) {
      // A short dwell keeps an intersection from flipping beds every frame.
      if (here !== this.bedCandidate) { this.bedCandidate = here; this.bedCandidateTime = 0; }
      this.bedCandidateTime += dt;
      if (!this.bed || this.bedCandidateTime > .8) this.bed = here;
    } else this.bedCandidate = undefined;
    const region=regionAt(p);
    const rural=region?.id==='upper'?1:lowerCounty(p)?clamp((p.x-COUNTY_EDGE)/(EAST_BANK-COUNTY_EDGE),0,1):0;
    const sources=[['regional-mill',431,-956,86],['regional-pump',1025,-1364,52],['regional-ice',1822,348,62],['regional-rail',868,-2002,92]] as const;
    for(const [id,x,z,reach] of sources){const at={x,z};this.loop('emitter:'+id,id,this.exterior,.58*falloff(Math.hypot(p.x-x,p.z-z,lift),reach),1,panFor(at,p),.48);}
    this.loop('county-fields','amb-bellwether',this.exterior,rural*.54,1,0,.65);
    const memorial = this.bed === 'low-ward' ? .6 + .4 * clamp(Math.hypot(p.x + 200, p.z + 255) / 45, 0, 1) : 1;
    for (const [district, bed] of Object.entries(BEDS) as [CityDistrictId, { id: CitySfxId; level: number }][]) {
      this.loop('bed:' + district, bed.id, this.exterior, district === this.bed ? bed.level * memorial * (region?0:1-rural) : 0, 1, 0, .55);
    }
  }

  private updateEmitters(frame: CityAudioFrame, now: number): void {
    const p = frame.listener, lift = Math.max(0, frame.listenerAltitude ?? 0);
    let best: { index: number; emitter: Emitter; level: number } | undefined;
    CITY_EMITTERS.forEach((emitter, index) => {
      // Nearby gulls now own their calls and disappear when the birds leave.
      if(frame.authoritativeWildlife&&emitter.id==='loc-quay-gulls')return;
      const distance = Math.hypot(emitter.at.x - p.x, emitter.at.z - p.z, lift);
      const weather = emitter.when === 'rain' ? clamp(frame.rain * 1.4, 0, 1)
        : emitter.when === 'wind' ? clamp(frame.wind * 1.3, 0, 1)
        : emitter.when === 'people' ? clamp((frame.sidewalkDensity ?? 0) / 2.5, 0, 1) : 1;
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

  /** Saved night programs place real recorded room spill at their physical addresses. */
  private updateNightlife(frame: CityAudioFrame, now: number): void {
    const scheduled = frame.nightlife ? nightlifeFrame(frame.nightlife.time, frame.nightlife.weather) : undefined;
    const closed = frame.nightlife?.closedVenues;
    const night = scheduled && closed?.length ? { ...scheduled, spots: scheduled.spots.filter(spot => !spot.venueId || !closed.includes(spot.venueId)) } : scheduled;
    const listener = frame.listener, lift = Math.max(0, frame.listenerAltitude ?? 0);
    const street = clamp(1 - (lift - 6) / 40, 0, 1);
    const duck = (frame.dialogueBusy || frame.speaking ? .25 : 1) * street;
    let nearest: { spot: NonNullable<typeof night>['spots'][number]; level: number; performance: ReturnType<typeof nightlifePerformanceMix> } | undefined;
    let kitchen: typeof nearest;
    for (const spot of night?.spots ?? []) {
      const distance = Math.hypot(spot.x - listener.x, spot.z - listener.z, lift);
      const level = spot.energy * falloff(distance, spot.outdoors ? 44 : 27);
      if (level <= .008) continue;
      const performance = nightlifePerformanceMix(spot);
      if (!nearest || level * performance.crowd > nearest.level * nearest.performance.crowd) nearest = { spot, level, performance };
      if (spot.kind === 'food' && (!kitchen || level > kitchen.level)) kitchen = { spot, level, performance };
    }
    const talk = nearest ? nearest.level * duck * .15 * nearest.performance.crowd : 0;
    const busy = nearest?.performance.busy ?? .2;
    const pan = nearest ? panFor(nearest.spot, listener) : 0;
    this.loop('nightlife-talk-small', 'street-walla-small', this.exterior, talk * (1 - busy), 1, pan, .65);
    this.loop('nightlife-talk-busy', 'street-walla-busy', this.exterior, talk * busy, 1, pan, .65);
    const kitchenRush = kitchen?.spot.moment?.kind === 'supper' ? 1 + kitchen.spot.moment.strength * .22 : 1;
    this.loop('nightlife-kitchen', 'loc-lantern-griddle', this.exterior, kitchen ? kitchen.level * duck * .13 * kitchenRush : 0, 1,
      kitchen ? panFor(kitchen.spot, listener) : 0, .55);
    const moment = nearest?.spot.moment;
    const freshMoment = moment && moment.id !== this.lastNightlifeMoment && moment.strength > .35 && now - this.lastNightlifeDetailAt >= 7;
    if (lift <= 6 && nearest && nearest.level > .08 && !frame.speaking && !frame.dialogueBusy && (now >= this.nextNightlifeDetail || freshMoment)) {
      const source = nearest.spot;
      const id = nightlifeDetailRecording(source, this.nightlifeDetailVariant);
      if (id && this.want(id) && this.shot(id, this.exterior, nearest.level * .23, { pan })) {
        this.lastNightlifeDetailAt = now; this.lastNightlifeMoment = moment?.id ?? '';
        this.nightlifeDetailVariant = (this.nightlifeDetailVariant + 1) % 96;
        this.nextNightlifeDetail = now + 13 + this.random() * 13;
      }
    }
    if (!this.nightlifeMusic && night && (frame.nightlife?.music ?? 0) > 0
      && street > 0 && night.spots.some(spot => spot.energy > .04 && (spot.x - listener.x) ** 2 + (spot.z - listener.z) ** 2 + lift * lift < 75 * 75)
      && typeof Audio !== 'undefined' && typeof this.context.createMediaElementSource === 'function')
      this.nightlifeMusic = new NightlifeSoundscape(this.context, this.exterior);
    this.nightlifeMusic?.update(night, listener, this.musicMuted ? 0 : (frame.nightlife?.music ?? 0) * street,
      !!frame.dialogueBusy || frame.speaking, frame.inVehicle && frame.radioOn, lift);
  }

  private crossings(p: Vec2): void {
    let hit = '';
    for (const grate of DRAIN_GRATES) if (near(p, grate, 1.7)) { hit = `g${grate.x},${grate.z}`; break; }
    const last = this.lastPosition;
    if (!hit && last) for (const rail of RAIL_LINES) {
      if (crossesSegment(last, p, rail.a, rail.b)) { hit = `r${rail.a.x},${rail.a.z},${Math.round(p.x)},${Math.round(p.z)}`; break; }
    }
    if (!hit && last && Math.hypot(p.x - last.x, p.z - last.z) < 6) {
      const bridge = BRIDGE_JOINTS.find(joint => crossesSegment(last, p, joint.a, joint.b));
      if (bridge) hit = 'b' + bridge.a.x;
    }
    if (hit && hit !== this.lastGrate) {
      const sample = hit.startsWith('r') ? 'car-road-rail' : hit.startsWith('b') ? 'car-road-bridge' : 'car-tire-grate';
      const id = this.want(sample) ? sample : 'car-tire-grate';
      if (this.want(id)) this.shot(id, this.buses.vehicle, .47);
    }
    if (hit) this.lastGrate = hit;
    else if (this.lastGrate && !DRAIN_GRATES.some(g => near(p, g, 4))) this.lastGrate = '';
  }

  private want(id: CitySfxId): boolean {
    if (this.ready(id)) return true;
    if (this.disposed || typeof this.context.decodeAudioData !== 'function' || typeof fetch !== 'function') return false;
    for (const file of CITY_SFX[id].files) {
      if (this.buffers.has(file) || this.loading.has(file) || this.failed.has(file)) continue;
      this.loading.add(file);
      const extension = id === 'car-wet-skid' || id === 'car-road-puddle' ? '.ogg?v=2' : '.ogg';
      void fetch(this.base + file + extension, { signal: this.loads.signal })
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

  private shot(id: CitySfxId, destination: AudioNode, level: number, options: { pan?: number; rate?: number; delay?: number; ui?: boolean; duration?: number } = {}): boolean {
    if (level <= .002 || this.shots.size >= 24) return false;
    const buffer = this.pick(id);
    if (!buffer) return false;
    return this.playBuffer(buffer,destination,level,options);
  }

  private playBuffer(buffer: AudioBuffer, destination: AudioNode, level: number, options: { pan?: number; rate?: number; delay?: number; ui?: boolean; duration?: number }): boolean {
    if (level <= .002 || this.shots.size >= 24) return false;
    const context = this.context, at = context.currentTime + (options.delay ?? 0);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.value = options.rate ?? 1;
    const gain = context.createGain();
    gain.gain.value = level;
    const pan = options.pan ? context.createStereoPanner() : undefined;
    source.connect(gain);
    if (pan) { pan.pan.value = options.pan!; gain.connect(pan); pan.connect(destination); } else gain.connect(destination);
    // Interface clicks outlive the pause silence: they play on the menus it opens.
    if (!options.ui) this.shots.add(source);
    source.onended = () => {
      source.disconnect(); gain.disconnect(); pan?.disconnect();
      this.shots.delete(source);
    };
    if (options.duration !== undefined) {
      const duration = Math.min(buffer.duration, options.duration), wall = duration / (options.rate ?? 1), attack = Math.min(.02, wall / 4);
      // Trim loop recordings into warning/mechanical excerpts without a hard click at either boundary.
      gain.gain.setValueAtTime(0, at); gain.gain.linearRampToValueAtTime(level, at + attack);
      gain.gain.setValueAtTime(level, at + Math.max(attack, wall - .07));
      gain.gain.linearRampToValueAtTime(0, at + wall);
      source.start(at, 0, duration);
    } else source.start(at);
    return true;
  }

  /** Keeps a looping voice at a target level, starting it only when audible
   * and releasing the decoded bed or emitter after a long silence. */
  /** A fingerpicked street waltz on the exterior bus. Only the performer at
   * their post plays. A dropped frame skips time instead of queuing missed notes. */
  private playBusker(at: CityAudioFrame['musician'], listener: Vec2, now: number): void {
    if (!at || at.pulse === this.lastPluck) return;
    const level = falloff(Math.hypot(at.x - listener.x, at.z - listener.z), 24);
    if (level <= .01) return;
    this.lastPluck = at.pulse;
    const step = at.pulse % 6, chord = BUSKER_CHORDS[Math.floor(at.pulse / 6) % BUSKER_CHORDS.length];
    if (at.pulse % 12 === 11) return;
    if (!this.guitarPan) {
      this.guitarPan = this.keep(this.context.createStereoPanner());
      this.guitarGain = this.keep(this.context.createGain());
      this.guitarPan.connect(this.guitarGain);
      this.guitarGain.connect(this.exterior);
      this.guitar = this.context.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, .45, .20, .14, .06, .04]));
    }
    this.target(this.guitarPan.pan, panFor(at, listener), .09);
    const string = this.context.createOscillator(), env = this.context.createGain();
    const note = chord[[0, 2, 1, 3, 2, 1][step]];
    string.setPeriodicWave(this.guitar!); string.frequency.value = 440 * 2 ** ((note - 69) / 12);
    env.gain.setValueAtTime(.0001, now); env.gain.exponentialRampToValueAtTime(level * (step ? .115 : .15), now + .007);
    env.gain.exponentialRampToValueAtTime(.0001, now + .91);
    string.connect(env); env.connect(this.guitarPan); this.shots.add(string); string.start(now); string.stop(now + .93);
    string.onended = () => { this.shots.delete(string); string.disconnect(); env.disconnect(); };
  }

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
      voice = { gain, pan: panner };
      this.loops.set(key, voice);
      if(import.meta.env?.DEV && (key.startsWith('emitter:regional-')||key.startsWith('traffic-idle:')))void import('../scripts/regional-review/mix').then(m=>m.observeRegionalMix(this.context,key,gain));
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
    const now = this.context.currentTime;
    voice.silentAt = audible ? undefined : voice.silentAt ?? now;
    if (voice.source && voice.silentAt !== undefined && now - voice.silentAt > LOOP_IDLE_SECONDS) {
      const released = voice.id ?? id;
      this.release(voice);
      // Beds and emitters also free their decoded buffer, unless another live loop still plays it.
      if ((key.startsWith('bed:') || key.startsWith('emitter:'))
        && ![...this.loops.values()].some(other => other !== voice && other.source && other.id === released))
        for (const file of CITY_SFX[released].files) this.buffers.delete(file);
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
