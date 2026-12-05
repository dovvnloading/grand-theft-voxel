import type { CityDistrictId } from './city-content';
import type { VehicleKind, VehicleSpec } from './core/types';
import type { VehicleAvailability, VehicleBody, VehicleCategory, VehicleDefinition, VehicleVisual } from './vehicle-types';
import { FARM_VEHICLE_ROSTER } from './farm-vehicle-roster';
import { REGIONAL_VEHICLE_ROSTER } from './regional-vehicle-roster';

/** Original 1998-era fleet. Speeds are arcade metres/second, masses relative to a compact.
 * Chassis profiles describe mechanical families; every row authors an individual model.
 * Reserved rows always start with zero ambient weight, regardless of body family. */
interface Chassis {
  kind: VehicleKind; category: VehicleCategory; body: VehicleBody;
  spec: Omit<VehicleSpec, 'name' | 'color'>; height: number; seats: number; resistance: number;
}
function chassis(kind: VehicleKind, category: VehicleCategory, body: VehicleBody,
  size: [number, number, number], drive: [number, number, number, number, number, number, number], seats: number, resistance = 1): Chassis {
  const [width, length, height] = size, [acceleration, topSpeed, reverseSpeed, grip, turnRate, brakeForce, mass] = drive;
  return { kind, category, body, height, seats, resistance, spec: { width, length, acceleration, topSpeed, reverseSpeed, grip, turnRate, brakeForce, mass } };
}
const CHASSIS = {
  hatch: chassis('compact', 'compact', 'hatchback', [1.9, 3.8, 1.72], [14.5, 29, 8, 9.4, 2.5, 26, 1], 4),
  sedan: chassis('sedan', 'sedan', 'sedan', [2.1, 4.8, 1.76], [13.5, 34, 8.5, 8.2, 2.02, 25, 1.45], 4, 1.08),
  estate: chassis('sedan', 'estate', 'wagon', [2.05, 4.9, 1.85], [12.2, 31, 8, 8.8, 1.95, 25, 1.6], 5, 1.12),
  coupe: chassis('coupe', 'coupe', 'coupe', [2, 4.25, 1.55], [19, 40, 10, 6.7, 2.18, 27, 1.18], 2),
  muscle: chassis('coupe', 'coupe', 'fastback', [2.18, 4.9, 1.58], [18.2, 39, 9, 6.1, 1.91, 25, 1.65], 2, 1.13),
  sport: chassis('coupe', 'sports', 'coupe', [1.96, 4.3, 1.36], [21.2, 44, 10, 9, 2.3, 30, 1.05], 2, .92),
  roadster: chassis('coupe', 'sports', 'convertible', [1.9, 4.1, 1.4], [20, 42, 9.5, 9.5, 2.4, 29, .98], 2, .9),
  suv: chassis('van', 'offroad', 'suv', [2.2, 4.85, 2.18], [12, 31, 7.5, 8.9, 1.87, 25, 2.05], 5, 1.35),
  pickup: chassis('van', 'pickup', 'pickup', [2.2, 5.35, 2.02], [12.4, 30, 7.5, 7.5, 1.81, 24, 1.95], 2, 1.25),
  van: chassis('van', 'van', 'van', [2.3, 5.05, 2.38], [10, 25, 7, 8, 1.62, 22, 2.1], 2, 1.25),
  minibus: chassis('van', 'transit', 'minibus', [2.35, 6.1, 2.65], [9, 26, 6.5, 8.2, 1.5, 23, 2.8], 12, 1.35),
  box: chassis('van', 'commercial', 'box-truck', [2.45, 6.5, 3.3], [7.8, 24, 6, 7.8, 1.32, 21, 3.5], 2, 1.55),
  flatbed: chassis('van', 'commercial', 'flatbed', [2.45, 6.8, 2.6], [8.4, 26, 6, 7.7, 1.35, 22, 3.2], 2, 1.45),
  tanker: chassis('van', 'commercial', 'tanker', [2.5, 7.8, 3.25], [7, 23, 5.5, 7.4, 1.15, 20, 5], 2, 1.65),
  bus: chassis('van', 'transit', 'bus', [2.5, 8.2, 3.1], [7.2, 25, 5.5, 8.1, 1.18, 23, 5.4], 28, 1.6),
  bike: chassis('compact', 'motorcycle', 'motorcycle', [.85, 2.35, 1.38], [23, 40, 4, 8.5, 2.8, 29, .35], 1, .55),
  scooter: chassis('compact', 'motorcycle', 'scooter', [.78, 1.9, 1.32], [12, 23, 3, 10, 3.1, 23, .22], 1, .5),
  buggy: chassis('compact', 'offroad', 'buggy', [1.78, 3.3, 1.8], [18, 33, 6, 8.5, 2.55, 25, .85], 2, .85),
  tow: chassis('van', 'utility', 'tow-truck', [2.4, 6.1, 2.65], [9, 25, 6, 8, 1.4, 23, 3.1], 2, 1.5),
  garbage: chassis('van', 'utility', 'garbage-truck', [2.5, 7.4, 3.3], [6.5, 22, 5, 8.2, 1.13, 22, 5.2], 2, 1.75),
  fire: chassis('van', 'fire', 'fire-engine', [2.5, 7.2, 3.15], [9.5, 29, 6, 8.5, 1.25, 26, 4.7], 6, 1.75),
  ambulance: chassis('van', 'medical', 'ambulance', [2.4, 6.2, 2.9], [12.6, 32, 7, 8.8, 1.5, 27, 2.9], 4, 1.35),
  patrol: chassis('patrol', 'police', 'sedan', [2.1, 4.8, 1.78], [15, 32, 8, 8.7, 2.14, 28, 1.6], 4, 1.25),
  armored: chassis('van', 'tactical', 'armored', [2.5, 6.25, 2.8], [8.8, 26, 6, 8.6, 1.35, 25, 4.6], 8, 2.5),
  apc: chassis('van', 'military', 'apc', [2.85, 7, 2.8], [7.8, 24, 5.5, 10, 1.2, 25, 7], 8, 3.4),
  tank: chassis('van', 'military', 'tank', [3.3, 8.1, 2.9], [5.8, 19, 4, 12, .95, 24, 12], 2, 5),
  tractor: chassis('van', 'utility', 'tractor', [2.15, 4.1, 2.55], [6.5, 17, 4, 10.5, 1.7, 21, 3], 1, 1.7),
  forklift: chassis('compact', 'utility', 'forklift', [1.55, 3.6, 2.35], [6, 13, 5, 11, 2.2, 22, 2.5], 1, 1.5),
  loader: chassis('van', 'utility', 'loader', [2.9, 6.3, 3.25], [5.4, 16, 4.5, 11.2, 1.35, 23, 6.8], 1, 2.8),
  monster: chassis('van', 'event', 'monster', [2.8, 5.6, 3.1], [16, 34, 6, 6.5, 1.65, 23, 4.1], 2, 1.9),
  limo: chassis('sedan', 'sedan', 'limousine', [2.2, 7.4, 1.85], [10.5, 32, 6.5, 8.4, 1.35, 24, 2.7], 8, 1.35),
} satisfies Record<string, Chassis>;
type Profile = keyof typeof CHASSIS;
type Tune = [topSpeed: number, acceleration: number, length: number];
interface Options {
  color?: number; accent?: number; variant?: number; roof?: VehicleVisual['roof']; livery?: VehicleVisual['livery'];
  lightbar?: VehicleVisual['lightbar']; axles?: 2 | 3; width?: number; height?: number; mass?: number;
  grip?: number; turnRate?: number; brakeForce?: number; reverseSpeed?: number; resistance?: number; seats?: number;
  traffic?: number; parked?: number; districts?: VehicleAvailability['districts'];
  missions?: readonly string[]; events?: readonly string[]; emergency?: VehicleAvailability['emergency'];
  kind?: VehicleKind; category?: VehicleCategory;
}
const WORKING: Partial<Record<CityDistrictId, number>> = { breakwater: 2.4, switchyard: 2.7, 'low-ward': 1.2, 'municipal-core': .7, 'crown-hill': .15, blackglass: .6 };
const EVERYDAY: Partial<Record<CityDistrictId, number>> = { 'low-ward': 2, breakwater: 1.5, switchyard: 1.2, 'municipal-core': 1.2, 'crown-hill': .45, blackglass: 1 };
const AFFLUENT: Partial<Record<CityDistrictId, number>> = { 'crown-hill': 3, blackglass: 2.2, 'municipal-core': 1, breakwater: .4, switchyard: .2, 'low-ward': .3 };
const NIGHTLIFE: Partial<Record<CityDistrictId, number>> = { blackglass: 3, 'crown-hill': 1.5, 'municipal-core': .6, breakwater: .8, switchyard: .7, 'low-ward': .7 };
const TRANSIT: Partial<Record<CityDistrictId, number>> = { 'municipal-core': 2.2, breakwater: 1.6, 'low-ward': 1.6, blackglass: 1.4, switchyard: .8, 'crown-hill': .5 };
function model(id: string, name: string, profile: Profile, tune: Tune, options: Options, reserved: boolean): VehicleDefinition {
  const p = CHASSIS[profile], o = options, [topSpeed, acceleration, length] = tune;
  const color = o.color ?? (p.category === 'commercial' || p.category === 'utility' ? 0xbfa477 : 0x647b77);
  return { id, name, kind: o.kind ?? p.kind, category: o.category ?? p.category,
    spec: { ...p.spec, name, color, topSpeed, acceleration, length, width: o.width ?? p.spec.width,
      mass: o.mass ?? p.spec.mass, grip: o.grip ?? p.spec.grip, turnRate: o.turnRate ?? p.spec.turnRate,
      brakeForce: o.brakeForce ?? p.spec.brakeForce, reverseSpeed: o.reverseSpeed ?? p.spec.reverseSpeed },
    seats: o.seats ?? p.seats, damageResistance: o.resistance ?? p.resistance,
    visual: { body: p.body, height: o.height ?? p.height, accent: o.accent ?? 0xc8c8b5,
      livery: o.livery ?? 'none', variant: o.variant ?? 0, roof: o.roof ?? 'plain', axles: o.axles ?? 2, lightbar: o.lightbar ?? 'none' },
    availability: { trafficWeight: reserved ? 0 : o.traffic ?? 1, parkedWeight: reserved ? 0 : o.parked ?? 1,
      districts: { ...(o.districts ?? EVERYDAY) }, missions: [...(o.missions ?? (reserved ? [] : ['recovery']))],
      events: [...(o.events ?? [])], ...(o.emergency ? { emergency: { ...o.emergency } } : {}) },
  };
}
const road = (id: string, name: string, profile: Profile, tune: Tune, options: Options = {}) => model(id, name, profile, tune, options, false);
const reserved = (id: string, name: string, profile: Profile, tune: Tune, options: Options) => model(id, name, profile, tune, options, true);
// Local patrols remain the supporting fleet as specialist responses escalate.
const police = { service: 'police', minTier: 1, maxTier: 5 } as const;
const fire = { service: 'fire', minTier: 1, maxTier: 5 } as const;
const medical = { service: 'medical', minTier: 1, maxTier: 5 } as const;
const rescue = { service: 'rescue', minTier: 1, maxTier: 5 } as const;
const tactical = { service: 'tactical', minTier: 4, maxTier: 5 } as const;
const military = { service: 'military', minTier: 5, maxTier: 5 } as const;

export const VEHICLE_ROSTER: VehicleDefinition[] = [
  // Small city cars: common, nimble, fragile, and plentiful in the working districts.
  road('aster-hatch', 'Aster Hatch', 'hatch', [29, 14.5, 3.8], { color: 0xd6a348, traffic: 2.4, parked: 2.4 }),
  road('aster-city', 'Aster City', 'hatch', [26, 13.2, 3.45], { width: 1.76, height: 1.68, variant: 1, mass: .87 }),
  road('finch-120', 'Finch 120', 'hatch', [27, 14, 3.6], { variant: 2, color: 0x81a09a, grip: 10.1 }),
  road('lark-runabout', 'Lark Runabout', 'hatch', [25, 12.4, 3.35], { width: 1.7, variant: 3, mass: .82 }),
  road('mica-lx', 'Mica LX', 'hatch', [31, 15, 3.9], { variant: 4, color: 0x944b44, grip: 9.1 }),
  road('orbit-five', 'Orbit Five', 'hatch', [28, 13.5, 4.05], { variant: 5, seats: 5, height: 1.8 }),
  road('pebble-mini', 'Pebble Mini', 'hatch', [24, 12, 3.2], { width: 1.65, variant: 1, mass: .75, turnRate: 2.8 }),
  road('brio-club', 'Brio Club', 'hatch', [32, 16.2, 3.7], { variant: 3, grip: 9.8, color: 0xb7ac58 }),
  road('comet-si', 'Comet Si', 'hatch', [34, 17, 3.85], { variant: 4, height: 1.6, grip: 10.2, traffic: .55, events: ['state-lottery'] }),
  road('knot-deluxe', 'Knot Deluxe', 'hatch', [27, 13, 3.65], { variant: 2, roof: 'rack', color: 0x889284 }),
  // Sedans span tired family cars, big domestic cruisers and executive saloons.
  road('crown-regent', 'Crown Regent', 'sedan', [34, 13.5, 4.8], { color: 0xd7d4c3, resistance: 1, traffic: 1.8 }),
  road('crown-envoy', 'Crown Envoy', 'sedan', [33, 12.8, 4.95], { variant: 1, mass: 1.6, color: 0x455a61 }),
  road('crown-sovereign', 'Crown Sovereign', 'sedan', [37, 14.1, 5.25], { variant: 4, width: 2.2, mass: 1.8, districts: AFFLUENT, traffic: .5 }),
  road('harbor-diplomat', 'Harbor Diplomat', 'sedan', [31, 12.2, 5.1], { variant: 2, width: 2.17, color: 0x796954 }),
  road('marlow-four', 'Marlow Four', 'sedan', [30, 13.1, 4.5], { variant: 3, width: 1.96, mass: 1.28 }),
  road('vesper-fleetline', 'Vesper Fleetline', 'sedan', [32, 13, 4.85], { variant: 5, color: 0x698279, traffic: 1.5 }),
  road('sterling-sable', 'Sterling Sable', 'sedan', [38, 15.2, 5.05], { variant: 4, color: 0x303c42, districts: AFFLUENT, traffic: .4 }),
  road('alder-executive', 'Alder Executive', 'sedan', [36, 14.5, 4.9], { variant: 2, grip: 9, districts: AFFLUENT, traffic: .55 }),
  road('meridian-240', 'Meridian 240', 'sedan', [33, 14.2, 4.65], { variant: 1, width: 2, mass: 1.35 }),
  road('roan-classic', 'Roan Classic', 'sedan', [28, 10.8, 5.3], { variant: 3, color: 0x916653, grip: 7.4, mass: 1.85 }),
  road('fable-s', 'Fable S', 'sedan', [35, 15.5, 4.6], { variant: 5, grip: 9.1, mass: 1.32 }),
  road('senator-v8', 'Senator V8', 'sedan', [39, 16, 5.15], { variant: 4, width: 2.18, mass: 1.78, districts: AFFLUENT, traffic: .4 }),
  // Estates have cargo rooflines and more settled handling than coupes.
  road('aster-estate', 'Aster Estate', 'estate', [29, 12.9, 4.55], { variant: 0, mass: 1.35, color: 0xa8a77c }),
  road('harbor-longroof', 'Harbor Longroof', 'estate', [30, 11.8, 5.2], { variant: 2, roof: 'rack', mass: 1.8 }),
  road('meridian-touring', 'Meridian Touring', 'estate', [34, 14, 4.8], { variant: 1, grip: 9.5, color: 0x506c77 }),
  road('roan-family', 'Roan Family', 'estate', [27, 10.5, 5.4], { variant: 3, seats: 6, color: 0x866c4a, mass: 1.9 }),
  road('alder-country', 'Alder Country', 'estate', [33, 13.7, 4.95], { variant: 4, roof: 'rack', districts: AFFLUENT }),
  road('union-traveller', 'Union Traveller', 'estate', [28, 11.4, 5.05], { variant: 5, districts: WORKING, roof: 'rack' }),
  road('fable-trek', 'Fable Trek', 'estate', [35, 14.6, 4.65], { variant: 1, grip: 9.8, mass: 1.42 }),
  road('crown-wagon', 'Crown Wagon', 'estate', [32, 12.4, 5.25], { variant: 2, width: 2.16, seats: 6, color: 0x928477 }),
  // Coupes and muscle cars reward throttle control with deliberately different grip.
  road('vandal-gt', 'Vandal GT', 'coupe', [40, 19, 4.25], { color: 0x9a3f35, traffic: .65, districts: NIGHTLIFE, events: ['state-lottery'] }),
  road('vandal-sport', 'Vandal Sport', 'coupe', [37, 17.6, 4.15], { variant: 1, grip: 7.8, color: 0x677b94 }),
  road('revere-ss', 'Revere SS', 'muscle', [41, 19.2, 4.95], { variant: 2, color: 0x803e38, districts: NIGHTLIFE }),
  road('outlaw-350', 'Outlaw 350', 'muscle', [40, 20, 5.1], { variant: 3, grip: 5.9, width: 2.2 }),
  road('cinder-fastback', 'Cinder Fastback', 'muscle', [38, 18.5, 4.7], { variant: 1, color: 0xb08743 }),
  road('sabre-six', 'Sabre Six', 'coupe', [35, 16.8, 4.4], { variant: 2, grip: 7.5 }),
  road('meridian-gt', 'Meridian GT', 'coupe', [39, 18.6, 4.35], { variant: 4, grip: 8.4, districts: AFFLUENT }),
  road('marlow-coupe', 'Marlow Coupe', 'coupe', [33, 15.1, 4.2], { variant: 5, mass: 1.12 }),
  road('roan-hardtop', 'Roan Hardtop', 'muscle', [34, 14.2, 5.35], { variant: 4, width: 2.24, mass: 1.9, color: 0x78877a }),
  road('bandit-rt', 'Bandit RT', 'muscle', [42, 20.4, 4.85], { variant: 5, grip: 5.8, traffic: .4, districts: NIGHTLIFE }),
  road('nova-club', 'Nova Club', 'coupe', [36, 17.2, 4.05], { variant: 3, width: 1.9, mass: 1.05 }),
  road('copperhead', 'Copperhead', 'muscle', [39, 18.8, 4.75], { variant: 0, color: 0xb77844, grip: 6.6 }),
  // Low sports cars and open roof roadsters remain rare street sightings.
  road('kestrel-rs', 'Kestrel RS', 'sport', [44, 21.2, 4.3], { variant: 0, color: 0x41867e, traffic: .32, districts: AFFLUENT }),
  road('falcon-turbo', 'Falcon Turbo', 'sport', [46, 22.4, 4.45], { variant: 3, grip: 8.7, traffic: .25, districts: NIGHTLIFE }),
  road('vireo-targa', 'Vireo Targa', 'roadster', [43, 20.8, 4.15], { variant: 2, traffic: .3, districts: AFFLUENT }),
  road('radian-sport', 'Radian Sport', 'sport', [45, 21.6, 4.2], { variant: 1, grip: 10, traffic: .3, districts: AFFLUENT }),
  road('solstice', 'Solstice', 'roadster', [41, 19.5, 4.05], { variant: 1, color: 0xd0bb84, traffic: .4, districts: NIGHTLIFE }),
  road('mariner-spider', 'Mariner Spider', 'roadster', [39, 18, 3.95], { variant: 3, mass: .92, traffic: .4, districts: AFFLUENT }),
  road('comet-r', 'Comet R', 'sport', [42, 20.5, 4], { variant: 4, width: 1.87, mass: .96, traffic: .45 }),
  road('zenith-8', 'Zenith 8', 'sport', [48, 23.1, 4.65], { variant: 5, width: 2.1, traffic: .12, parked: .2, districts: AFFLUENT }),
  road('revere-open', 'Revere Open', 'roadster', [37, 17.3, 4.8], { variant: 4, width: 2.12, mass: 1.5, grip: 7.3, traffic: .45 }),
  road('lark-roadster', 'Lark Roadster', 'roadster', [36, 17.8, 3.7], { variant: 0, width: 1.75, mass: .85, traffic: .45 }),
  // Off-road family vehicles and working pickups.
  road('trailhound', 'Trailhound', 'suv', [30, 12.2, 4.6], { variant: 0, roof: 'spare', color: 0x67744f }),
  road('ridgeback', 'Ridgeback', 'suv', [32, 12.8, 4.9], { variant: 1, roof: 'rack', grip: 9.4 }),
  road('summit-xl', 'Summit XL', 'suv', [33, 13.1, 5.35], { variant: 2, width: 2.3, seats: 7, mass: 2.5, districts: AFFLUENT }),
  road('bramble-4x4', 'Bramble 4×4', 'suv', [27, 11.8, 4.1], { variant: 3, width: 1.98, mass: 1.7, turnRate: 2.05, roof: 'spare' }),
  road('alder-overland', 'Alder Overland', 'suv', [34, 13.5, 5], { variant: 4, districts: AFFLUENT, color: 0x8b8a78 }),
  road('mesa-sport', 'Mesa Sport', 'suv', [35, 14.2, 4.55], { variant: 5, grip: 8.8, mass: 1.9 }),
  road('grit-scout', 'Grit Scout', 'suv', [26, 10.7, 4.3], { variant: 1, roof: 'rack', districts: WORKING }),
  road('northstar', 'Northstar', 'suv', [31, 12.6, 5.1], { variant: 2, color: 0x3f5861, seats: 6 }),
  road('union-half-ton', 'Union Half Ton', 'pickup', [29, 12.4, 5.35], { variant: 0, districts: WORKING }),
  road('workhorse', 'Workhorse', 'pickup', [27, 11.3, 5.65], { variant: 1, mass: 2.2, districts: WORKING, color: 0x9f805d }),
  road('longhorn', 'Longhorn', 'pickup', [31, 13, 5.8], { variant: 2, width: 2.3, mass: 2.3, districts: WORKING }),
  road('mesa-pickup', 'Mesa Pickup', 'pickup', [32, 13.6, 5], { variant: 3, width: 2.05, mass: 1.72 }),
  road('ridgeback-crew', 'Ridgeback Crew', 'pickup', [30, 12.7, 5.9], { variant: 4, seats: 4, mass: 2.3 }),
  road('bramble-ute', 'Bramble Ute', 'pickup', [28, 12.2, 4.65], { variant: 5, width: 1.95, mass: 1.55 }),
  road('sundog', 'Sundog', 'pickup', [33, 14.2, 5.2], { variant: 1, grip: 7, color: 0xbfa052 }),
  road('ironwood', 'Ironwood', 'pickup', [26, 10.5, 5.7], { variant: 3, width: 2.28, mass: 2.5, resistance: 1.5, districts: WORKING }),
  // Passenger vans and two-wheel city transport.
  road('union-panel', 'Union Panel', 'van', [25, 10, 5.05], { color: 0x61776b, resistance: 1, districts: WORKING, traffic: 1.7 }),
  road('union-family', 'Union Family', 'minibus', [27, 10.7, 5.3], { height: 2.2, variant: 1, seats: 7, mass: 2.3, category: 'van' }),
  road('harbor-shuttle', 'Harbor Shuttle', 'minibus', [26, 10, 5.65], { variant: 2, seats: 9, height: 2.4, category: 'van' }),
  road('alder-voyager', 'Alder Voyager', 'minibus', [30, 11.5, 5.2], { variant: 3, width: 2.18, height: 2.15, seats: 7, category: 'van', districts: AFFLUENT }),
  road('roam-camper', 'Roam Camper', 'van', [24, 8.9, 5.8], { variant: 4, roof: 'rack', seats: 4, height: 2.65, traffic: .4, parked: .65 }),
  road('union-window', 'Union Window', 'minibus', [25, 9.6, 5.5], { variant: 5, seats: 8, category: 'van', districts: WORKING }),
  road('wren-50', 'Wren 50', 'scooter', [21, 11, 1.85], { color: 0xa6b99b, variant: 0, traffic: .6, parked: .65 }),
  road('wren-125', 'Wren 125', 'scooter', [26, 14, 2], { variant: 1, mass: .25, traffic: .5, parked: .6 }),
  road('parcel-scooter', 'Parcel Scooter', 'scooter', [23, 12, 2.1], { variant: 2, roof: 'rack', color: 0xc7a34f, traffic: .45 }),
  road('sparrow-250', 'Sparrow 250', 'bike', [34, 19.5, 2.15], { variant: 0, mass: .3, traffic: .5 }),
  road('nightrider', 'Nightrider', 'bike', [40, 23, 2.45], { variant: 1, color: 0x30383f, traffic: .45, districts: NIGHTLIFE }),
  road('sidewinder', 'Sidewinder', 'bike', [45, 26, 2.3], { variant: 2, grip: 9.6, traffic: .25, districts: NIGHTLIFE }),
  road('iron-mule', 'Iron Mule', 'bike', [35, 18.5, 2.65], { variant: 3, mass: .48, grip: 7.7, color: 0x7a4a3a, traffic: .4 }),
  road('trailfox', 'Trailfox', 'bike', [33, 20, 2.25], { variant: 4, height: 1.52, grip: 9.8, traffic: .3, districts: WORKING }),
  // Civilian commercial fleet. Livery colors are retained rather than randomized.
  road('regent-cab', 'Regent Cab', 'sedan', [32, 13, 4.8], { category: 'taxi', livery: 'taxi', roof: 'taxi', color: 0xdab63d, districts: TRANSIT, traffic: 1.4, parked: .6, missions: ['taxi', 'recovery'] }),
  road('fleetline-taxi', 'Fleetline Taxi', 'sedan', [31, 12.5, 4.95], { variant: 2, category: 'taxi', livery: 'taxi', roof: 'taxi', color: 0xcfac45, districts: TRANSIT, traffic: 1.1, parked: .5, missions: ['taxi', 'recovery'] }),
  road('union-maxicab', 'Union Maxicab', 'minibus', [27, 10.6, 5.6], { category: 'taxi', livery: 'taxi', roof: 'taxi', color: 0xd0aa3d, variant: 1, districts: TRANSIT, traffic: .55, parked: .3, missions: ['taxi'] }),
  road('union-courier', 'Union Courier', 'van', [28, 11.5, 5.2], { variant: 1, color: 0x547e86, livery: 'utility', districts: WORKING, missions: ['freight', 'courier', 'recovery'] }),
  road('parcel-express', 'Parcel Express', 'van', [29, 12, 4.85], { variant: 2, color: 0x8b6c4b, livery: 'utility', districts: TRANSIT, missions: ['freight', 'courier', 'recovery'] }),
  road('dockrunner', 'Dockrunner', 'van', [24, 9.4, 5.65], { variant: 3, color: 0x557d78, livery: 'utility', districts: WORKING, missions: ['freight', 'recovery'] }),
  road('union-refrigerated', 'Union Refrigerated', 'box', [23, 8.3, 6.2], { variant: 1, color: 0xc2c7b8, livery: 'utility', districts: WORKING, traffic: .5, parked: .3, missions: ['freight', 'cold-chain'] }),
  road('mercer-bakery', 'Mercer Bakery Van', 'van', [24, 9.8, 4.95], { variant: 4, color: 0xc4a573, accent: 0x854d3e, livery: 'utility', districts: EVERYDAY, missions: ['freight', 'courier'] }),
  road('market-florist', 'Market Florist', 'van', [25, 10.4, 4.6], { width: 2.08, variant: 5, color: 0x668d69, livery: 'utility', districts: TRANSIT, missions: ['courier'] }),
  road('union-box', 'Union Box', 'box', [24, 7.8, 6.5], { variant: 0, districts: WORKING, traffic: .55, parked: .3, missions: ['freight'] }),
  road('atlas-mover', 'Atlas Mover', 'box', [25, 8.1, 7.1], { variant: 2, color: 0xc7b184, livery: 'utility', mass: 4, districts: WORKING, traffic: .4, parked: .2, missions: ['freight', 'moving'] }),
  road('paper-route', 'Paper Route Truck', 'box', [26, 8.8, 5.9], { variant: 3, width: 2.3, height: 3, color: 0x73928d, districts: TRANSIT, traffic: .45, parked: .25, missions: ['courier', 'freight'] }),
  road('harbor-flatbed', 'Harbor Flatbed', 'flatbed', [26, 8.4, 6.8], { variant: 0, districts: WORKING, traffic: .45, parked: .25, missions: ['freight', 'construction'] }),
  road('ironwood-stakeside', 'Ironwood Stakeside', 'flatbed', [24, 7.7, 7.2], { variant: 2, axles: 3, color: 0x7e8d69, districts: WORKING, traffic: .3, parked: .2, missions: ['freight', 'construction'] }),
  road('quay-fuel', 'Quay Fuel Tanker', 'tanker', [23, 7, 7.8], { variant: 0, livery: 'utility', color: 0xa89059, districts: WORKING, traffic: .18, parked: 0, missions: ['fuel-run'] }),
  road('vesper-citybus', 'Vesper Citybus', 'bus', [25, 7.2, 8.2], { variant: 0, color: 0x608e85, accent: 0xd5c69a, livery: 'transit', districts: TRANSIT, traffic: .3, parked: 0, missions: ['transit'] }),
  road('crosstown-bus', 'Crosstown Bus', 'bus', [24, 7.7, 7.5], { variant: 1, color: 0x8b744e, livery: 'transit', seats: 24, districts: TRANSIT, traffic: .3, parked: 0, missions: ['transit'] }),
  road('ferry-connector', 'Ferry Connector', 'minibus', [27, 9.8, 6.3], { variant: 2, color: 0x5d8793, livery: 'transit', districts: TRANSIT, traffic: .4, parked: .1, missions: ['transit', 'escort'] }),
  road('hotel-shuttle', 'Hotel Shuttle', 'minibus', [28, 10, 6], { variant: 3, color: 0xabac9c, livery: 'transit', districts: AFFLUENT, traffic: .35, parked: .2, missions: ['transit', 'escort'] }),
  road('rook-recovery', 'Rook Recovery Truck', 'tow', [25, 9, 6.1], { variant: 0, color: 0xb49356, livery: 'utility', roof: 'beacon', lightbar: 'amber', districts: WORKING, traffic: .3, parked: .2, missions: ['recovery-truck'] }),
  road('municipal-refuse', 'Municipal Refuse', 'garbage', [22, 6.5, 7.4], { variant: 0, color: 0x687f6a, livery: 'utility', roof: 'beacon', lightbar: 'amber', axles: 3, districts: TRANSIT, traffic: .18, parked: 0, missions: ['sanitation'] }),
  road('grid-service', 'Grid Service Pickup', 'pickup', [27, 11.5, 5.6], { variant: 4, color: 0xc1a24f, livery: 'utility', roof: 'ladder', districts: WORKING, traffic: .45, parked: .6, missions: ['utility'] }),
  road('waterworks-panel', 'Waterworks Panel', 'van', [24, 9.8, 5.35], { variant: 3, color: 0x688f9a, livery: 'utility', roof: 'rack', districts: WORKING, traffic: .5, parked: .6, missions: ['utility'] }),
  // Emergency services have no ambient traffic or parking entitlement.
  reserved('vesper-patrol', 'Vesper Patrol', 'patrol', [32, 15, 4.8], { color: 0x24383f, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', resistance: 1, emergency: police, missions: ['police-operation'] }),
  reserved('regent-interceptor', 'Regent Interceptor', 'patrol', [34, 15.7, 4.95], { variant: 1, color: 0x263e49, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: police, missions: ['police-operation'] }),
  reserved('fleetline-patrol', 'Fleetline Patrol', 'patrol', [31, 14.6, 4.75], { variant: 2, color: 0x2a4047, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: police }),
  reserved('county-cruiser', 'County Cruiser', 'patrol', [33, 15.1, 5.05], { variant: 3, color: 0x7e7961, livery: 'sheriff', roof: 'lightbar', lightbar: 'red-blue', emergency: police }),
  reserved('county-interceptor', 'County Highway Interceptor', 'patrol', [35, 15.4, 5.15], { variant: 5, width: 2.14, height: 1.8, mass: 1.75, color: 0xc4b894, accent: 0x4e6049, livery: 'sheriff', roof: 'lightbar', lightbar: 'red-blue', emergency: police, missions: ['county-patrol', 'police-operation'] }),
  reserved('county-trailwarden', 'Bellwether Trailwarden 4×4', 'suv', [30, 12.8, 4.55], { kind: 'patrol', category: 'police', variant: 5, width: 2.18, height: 2.16, seats: 4, mass: 2, grip: 9.3, turnRate: 2.05, brakeForce: 28, resistance: 1.35, color: 0x876c45, accent: 0xe0d2b1, livery: 'sheriff', roof: 'lightbar', lightbar: 'red-blue', emergency: police, missions: ['county-patrol', 'police-operation'] }),
  reserved('harbor-patrol-suv', 'Harbor Patrol SUV', 'suv', [30, 13.5, 4.9], { kind: 'patrol', category: 'police', variant: 1, color: 0x375b59, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: police }),
  reserved('metro-patrol-suv', 'Vesper Metro Patrol SUV', 'suv', [32, 13.8, 5.05], { kind: 'patrol', category: 'police', variant: 4, width: 2.24, height: 2.18, mass: 2.3, brakeForce: 28, color: 0x233d4c, accent: 0xd8dfdf, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: police, missions: ['police-operation'] }),
  reserved('detective-unmarked', 'Detective Unmarked', 'patrol', [34, 15.5, 4.9], { variant: 4, color: 0x495258, lightbar: 'red-blue', emergency: { ...police, minTier: 2 }, missions: ['surveillance'] }),
  reserved('traffic-motorcycle', 'Traffic Motorcycle', 'bike', [38, 21, 2.55], { kind: 'patrol', category: 'police', variant: 3, color: 0xd0d1bc, livery: 'police', lightbar: 'red-blue', missions: ['motorcade'], events: ['civic-parade'] }),
  reserved('police-transport', 'Police Transport Van', 'van', [27, 10.8, 5.8], { kind: 'patrol', category: 'police', variant: 2, seats: 8, color: 0x354650, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', missions: ['prisoner-transfer'] }),
  reserved('vesper-pumper', 'Vesper Pumper', 'fire', [29, 9.5, 7.2], { color: 0xb23c31, livery: 'fire', roof: 'lightbar', lightbar: 'red', emergency: fire, missions: ['fire-response'] }),
  reserved('vesper-ladder', 'Vesper Ladder', 'fire', [27, 8.2, 8.4], { variant: 1, axles: 3, color: 0xa8382d, livery: 'fire', roof: 'ladder', lightbar: 'red', emergency: fire, missions: ['fire-response'] }),
  reserved('fire-rescue-engine', 'Fire Rescue Engine', 'fire', [30, 10.1, 6.8], { variant: 2, color: 0xbc4634, livery: 'fire', roof: 'lightbar', lightbar: 'red', emergency: fire }),
  reserved('fire-chief', 'Fire Chief SUV', 'suv', [33, 13.5, 4.9], { category: 'fire', variant: 2, color: 0xa03d32, livery: 'fire', roof: 'lightbar', lightbar: 'red', emergency: fire }),
  reserved('brush-response', 'Brush Response', 'pickup', [29, 12.3, 5.6], { category: 'fire', variant: 4, color: 0xb9422f, livery: 'fire', roof: 'beacon', lightbar: 'red', emergency: fire, missions: ['disaster-relief'] }),
  reserved('vesper-ambulance', 'Vesper Ambulance', 'ambulance', [32, 12.6, 6.2], { color: 0xd5d6bc, accent: 0xa83f35, livery: 'medical', roof: 'lightbar', lightbar: 'red', emergency: medical, missions: ['medical-transfer'] }),
  reserved('mercer-paramedic', 'Mercer Paramedic', 'van', [31, 12.5, 5.5], { category: 'medical', variant: 1, seats: 4, color: 0xd2cdb5, livery: 'medical', roof: 'lightbar', lightbar: 'red', emergency: medical }),
  reserved('county-rescue-ambulance', 'County Rescue Ambulance', 'ambulance', [30, 11.8, 6.55], { variant: 2, color: 0xcab99b, livery: 'medical', roof: 'lightbar', lightbar: 'red', emergency: medical }),
  reserved('rapid-medic', 'Rapid Medic Estate', 'estate', [35, 14.7, 4.9], { category: 'medical', variant: 4, color: 0xddd8bf, livery: 'medical', roof: 'lightbar', lightbar: 'red', emergency: medical }),
  reserved('harbor-rescue', 'Harbor Rescue Truck', 'box', [28, 10, 6.4], { category: 'rescue', variant: 2, seats: 4, color: 0xc99443, livery: 'utility', roof: 'lightbar', lightbar: 'amber', emergency: rescue, missions: ['disaster-relief'] }),
  reserved('flood-responder', 'Flood Responder', 'suv', [29, 12.5, 5.2], { category: 'rescue', variant: 4, color: 0xb48c4a, livery: 'utility', roof: 'rack', lightbar: 'amber', emergency: rescue, missions: ['disaster-relief'] }),
  reserved('heavy-recovery', 'Heavy Recovery', 'tow', [23, 8.1, 7.5], { category: 'rescue', variant: 3, axles: 3, mass: 4.8, color: 0xb89443, livery: 'utility', roof: 'beacon', lightbar: 'amber', emergency: rescue, missions: ['heavy-recovery'] }),
  // Specialist dispatch has separate escalation and crew budgets in police-fleet.
  // Equipment without a response-pool entry remains reserved for authored scenes.
  reserved('swat-carrier', 'SWAT Carrier', 'armored', [26, 8.8, 6.25], { color: 0x2d3a3e, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: tactical, missions: ['swat-operation'] }),
  reserved('swat-entry-van', 'SWAT Entry Van', 'van', [28, 11, 6.1], { category: 'tactical', variant: 3, seats: 8, brakeForce: 27, resistance: 2, color: 0x2c363a, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: { ...tactical, minTier: 3 }, missions: ['swat-operation'] }),
  reserved('swat-command', 'SWAT Command', 'box', [24, 8.5, 7.2], { category: 'tactical', variant: 4, seats: 6, resistance: 1.8, color: 0x303c42, livery: 'police', roof: 'rack', lightbar: 'red-blue', emergency: tactical, missions: ['swat-operation'] }),
  reserved('riot-control', 'Riot Control Carrier', 'armored', [24, 8, 6.7], { variant: 2, color: 0x394a54, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: tactical, missions: ['riot-response'], events: ['civic-lockdown'] }),
  reserved('riot-water-cannon', 'Riot Water Cannon', 'tanker', [22, 7.8, 7.4], { category: 'tactical', variant: 3, resistance: 2.7, color: 0x40565f, livery: 'police', roof: 'lightbar', lightbar: 'red-blue', emergency: tactical, missions: ['riot-response'] }),
  reserved('tactical-rescue', 'Tactical Rescue APC', 'apc', [25, 8.5, 6.8], { category: 'tactical', variant: 1, color: 0x3a4545, livery: 'police', lightbar: 'red-blue', emergency: tactical, missions: ['swat-operation', 'hostage-extraction'] }),
  reserved('federal-armored', 'Federal Armored Unit', 'armored', [28, 10, 6.5], { variant: 4, color: 0x282f34, livery: 'security', lightbar: 'red-blue', emergency: tactical, missions: ['federal-convoy'] }),
  reserved('command-communications', 'Command Communications', 'box', [23, 8, 7.8], { category: 'tactical', variant: 5, seats: 6, color: 0x394347, livery: 'security', roof: 'rack', missions: ['command-post'] }),
  reserved('bastion-tank', 'Bastion Tank', 'tank', [19, 5.8, 8.1], { color: 0x69714b, livery: 'military', emergency: military, missions: ['military-convoy', 'armored-assault'], events: ['military-exhibition'] }),
  reserved('bulwark-tank', 'Bulwark Tank', 'tank', [17, 5.2, 8.7], { variant: 2, width: 3.5, mass: 14, resistance: 5.5, color: 0x8b805b, livery: 'military', emergency: military, missions: ['military-convoy', 'armored-assault'] }),
  reserved('sentinel-apc', 'Sentinel APC', 'apc', [24, 7.8, 7], { variant: 0, color: 0x73784e, livery: 'military', emergency: military, missions: ['military-convoy'] }),
  reserved('rampart-apc', 'Rampart APC', 'apc', [26, 8.4, 7.4], { variant: 3, axles: 3, width: 2.95, color: 0x91815f, livery: 'military', emergency: military, missions: ['military-convoy'] }),
  reserved('garrison-transport', 'Garrison Transport', 'flatbed', [25, 8, 7.8], { category: 'military', variant: 4, axles: 3, height: 3.05, seats: 8, mass: 5.5, turnRate: 1.15, brakeForce: 27, resistance: 2, color: 0x6f754f, livery: 'military', roof: 'rack', emergency: military, missions: ['military-convoy', 'disaster-relief'] }),
  reserved('garrison-jeep', 'Garrison Field Jeep', 'suv', [30, 13.2, 4.05], { category: 'military', variant: 0, width: 1.98, height: 2.02, seats: 4, mass: 1.75, grip: 9.6, turnRate: 2.15, brakeForce: 28, reverseSpeed: 6.5, resistance: 1.6, color: 0x66744a, accent: 0x89926b, livery: 'military', roof: 'spare', emergency: military, missions: ['military-convoy', 'reconnaissance'] }),
  reserved('garrison-recon', 'Garrison Recon 4×4', 'suv', [32, 13, 4.65], { category: 'military', variant: 2, width: 2.14, height: 2.2, seats: 4, mass: 2.35, grip: 9.3, turnRate: 1.94, brakeForce: 28, resistance: 1.85, color: 0x8a805a, accent: 0x5c6846, livery: 'military', roof: 'rack', emergency: military, missions: ['military-convoy', 'reconnaissance'] }),
  reserved('garrison-command', 'Garrison Command 4×4', 'suv', [30, 11.8, 4.95], { category: 'military', variant: 4, width: 2.25, height: 2.24, seats: 4, mass: 2.65, grip: 9.4, turnRate: 1.76, brakeForce: 29, resistance: 2, color: 0x53624a, accent: 0xa2a684, livery: 'military', roof: 'rack', emergency: military, missions: ['military-convoy', 'command-post'] }),
  reserved('recon-scout', 'Recon Scout', 'suv', [32, 13, 4.8], { category: 'military', variant: 5, resistance: 1.8, color: 0x727650, livery: 'military', roof: 'spare', emergency: military, missions: ['reconnaissance'] }),
  reserved('field-ambulance', 'Field Ambulance', 'ambulance', [27, 10.5, 6.5], { category: 'military', variant: 3, color: 0x79815a, accent: 0xd8d6bb, livery: 'medical', lightbar: 'red', missions: ['military-medical', 'disaster-relief'] }),
  reserved('garrison-fuel', 'Garrison Fuel Truck', 'tanker', [22, 6.5, 8.1], { category: 'military', variant: 2, axles: 3, color: 0x71764e, livery: 'military', missions: ['military-convoy'] }),
  // Authored story identities retain their original handling and checkpoint kinds.
  reserved('dispatch-pool-89', 'Vesper Dispatch Pool Car', 'sedan', [29, 10.5, 4.8], { category:'mission', variant:1, color:0x9e916d, livery:'utility', missions:['carbon-copy'] }),
  reserved('crown-fleet', 'Crown Fleet Sedan', 'sedan', [34, 13.5, 4.8], { category: 'mission', color: 0xd7d4c3, resistance: 1, livery: 'security', missions: ['p00'] }),
  reserved('tess-hatch', 'Tess’s Customer Car', 'hatch', [29, 14.5, 3.8], { category: 'mission', color: 0xcfb369, missions: ['m01'] }),
  reserved('breakwater-freight', 'Breakwater Freight Van', 'van', [25, 10, 5.05], { category: 'mission', color: 0x557b78, resistance: 1, livery: 'utility', missions: ['m02'] }),
  reserved('rival-courier', 'Rival Courier', 'coupe', [40, 19, 4.25], { category: 'mission', color: 0x943d3a, variant: 1, missions: ['m02'] }),
  reserved('lou-panel', 'Lou’s Panel Van', 'van', [25, 10, 5.05], { category: 'mission', color: 0xb98d4f, resistance: 1, variant: 2, missions: ['m02'] }),
  reserved('crown-armored-cash', 'Crown Armored Cash Truck', 'armored', [25, 8.5, 6.1], { category: 'mission', variant: 3, seats: 3, color: 0xa4aa98, livery: 'security', missions: ['cash-transfer', 'heist'] }),
  reserved('crown-limousine', 'Crown Limousine', 'limo', [32, 10.5, 7.4], { category: 'mission', variant: 1, color: 0x27343b, livery: 'security', missions: ['motorcade', 'vip-escort'] }),
  reserved('prison-bus', 'County Prison Bus', 'bus', [23, 6.8, 8.6], { category: 'mission', variant: 3, color: 0x8d907a, livery: 'security', resistance: 2, missions: ['prisoner-transfer'] }),
  reserved('blue-hour-broadcast', 'Blue Hour Broadcast Van', 'van', [26, 10.5, 5.8], { category: 'mission', variant: 4, color: 0x66879a, livery: 'news', roof: 'rack', seats: 4, missions: ['broadcast', 'surveillance'] }),
  reserved('vesper-news', 'Vesper News Truck', 'box', [25, 8.8, 6.7], { category: 'mission', variant: 5, color: 0xcbc8ac, livery: 'news', roof: 'rack', seats: 4, missions: ['broadcast'], events: ['civic-parade'] }),
  reserved('funeral-coach', 'Morrow Funeral Coach', 'estate', [28, 11.5, 6.2], { category: 'mission', variant: 5, height: 2.05, color: 0x2e3b3e, seats: 2, missions: ['funeral-procession'], events: ['memorial'] }),
  reserved('union-service-cover', 'Union Service Cover', 'van', [28, 12, 5.3], { category: 'mission', variant: 3, color: 0xb5b59b, livery: 'utility', roof: 'ladder', missions: ['infiltration', 'surveillance'] }),
  // Site equipment and oversize haulage are mission/event assets, never random road traffic.
  reserved('quay-forklift', 'Quay Forklift', 'forklift', [13, 6, 3.6], { color: 0xc49f45, livery: 'utility', roof: 'beacon', lightbar: 'amber', missions: ['dock-work', 'construction'] }),
  reserved('warehouse-reach', 'Warehouse Reach', 'forklift', [11, 5.5, 3.3], { variant: 2, width: 1.4, color: 0x8fa270, livery: 'utility', missions: ['warehouse'] }),
  reserved('ironwood-loader', 'Ironwood Loader', 'loader', [16, 5.4, 6.3], { color: 0xc9a04b, livery: 'utility', roof: 'beacon', lightbar: 'amber', missions: ['construction', 'disaster-relief'] }),
  reserved('quinn-scrap-loader', 'Quinn Scrap Loader', 'loader', [14, 5, 6.7], { variant: 3, width: 3, color: 0xb88d46, livery: 'utility', missions: ['scrapyard'] }),
  reserved('fieldhand-tractor', 'Fieldhand Tractor', 'tractor', [17, 6.5, 4.1], { color: 0x728849, variant: 0, lightbar: 'amber', missions: ['utility'], events: ['county-fair'] }),
  reserved('municipal-tractor', 'Municipal Tractor', 'tractor', [16, 6, 4.4], { color: 0xb49b4c, variant: 2, livery: 'utility', roof: 'beacon', lightbar: 'amber', missions: ['groundskeeping'] }),
  reserved('heavy-hauler', 'Heavy Hauler', 'flatbed', [22, 6.8, 9.4], { category: 'mission', variant: 5, axles: 3, width: 2.65, mass: 6.5, color: 0x8d7152, missions: ['heavy-haul', 'military-convoy'] }),
  reserved('intercity-coach', 'Intercity Coach', 'bus', [28, 7.4, 10], { category: 'mission', variant: 4, axles: 3, seats: 40, mass: 6.3, color: 0x9aa5a0, livery: 'transit', missions: ['transit-charter'], events: ['festival'] }),
  reserved('bellwether-school-bus', 'Bellwether District Bus', 'minibus', [23, 7.6, 6.6], { color: 0xd9a037, accent: 0x3e3933, livery: 'transit', width: 2.32, height: 2.74, seats: 16, missions: ['school-route'] }),
  // Closed-course/event fleet. No event activates itself merely because its assets exist.
  reserved('vandal-circuit', 'Vandal Circuit', 'sport', [47, 23, 4.3], { category: 'event', variant: 2, color: 0xa94433, livery: 'racing', grip: 10.5, events: ['street-circuit', 'track-day'] }),
  reserved('kestrel-endurance', 'Kestrel Endurance', 'sport', [49, 23.5, 4.5], { category: 'event', variant: 4, color: 0x598e82, livery: 'racing', grip: 10.2, events: ['track-day', 'street-circuit'] }),
  reserved('comet-rally', 'Comet Rally', 'hatch', [38, 20, 3.9], { category: 'event', variant: 4, color: 0xd3ba65, livery: 'racing', roof: 'spare', grip: 11, events: ['rally'] }),
  reserved('ridgeback-rally', 'Ridgeback Rally', 'suv', [36, 16, 4.7], { category: 'event', variant: 5, color: 0x99784a, livery: 'racing', roof: 'spare', grip: 10.8, events: ['rally'] }),
  reserved('outlaw-drag', 'Outlaw Drag', 'muscle', [52, 28, 5.2], { category: 'event', variant: 5, color: 0x793a44, livery: 'racing', grip: 5.6, turnRate: 1.5, events: ['drag-meet'] }),
  reserved('revere-stock', 'Revere Stock Car', 'muscle', [45, 22, 5], { category: 'event', variant: 2, color: 0xbf9d48, livery: 'racing', grip: 8.2, resistance: 1.45, events: ['stock-race', 'street-circuit'] }),
  reserved('roan-demolition', 'Roan Demolition', 'sedan', [30, 14.5, 5.3], { category: 'event', variant: 3, color: 0x876c4b, livery: 'racing', resistance: 2.2, events: ['demolition'] }),
  reserved('ironwood-monster', 'Ironwood Monster', 'monster', [34, 16, 5.6], { variant: 1, color: 0x557d48, livery: 'racing', events: ['monster-show'] }),
  reserved('thunderjaw', 'Thunderjaw', 'monster', [36, 17.2, 5.9], { variant: 3, color: 0x9a503a, width: 3, livery: 'racing', events: ['monster-show'] }),
  reserved('dune-skipper', 'Dune Skipper', 'buggy', [35, 19, 3.3], { category: 'event', variant: 0, color: 0xbda34f, events: ['beach-run', 'rally'] }),
  reserved('quarry-buggy', 'Quarry Buggy', 'buggy', [33, 18, 3.65], { category: 'event', variant: 2, color: 0x96673e, roof: 'spare', resistance: 1.1, events: ['rally', 'quarry-trial'] }),
  reserved('sidewinder-race', 'Sidewinder Race', 'bike', [49, 28.5, 2.4], { category: 'event', variant: 2, color: 0x4a8d93, livery: 'racing', grip: 10.3, events: ['motorcycle-race'] }),
  reserved('heritage-open', 'Heritage Open Top', 'roadster', [32, 13, 4.6], { category: 'event', variant: 5, color: 0xc7b18b, width: 2.05, events: ['heritage-show', 'civic-parade'] }),
  reserved('festival-float', 'Festival Float Truck', 'flatbed', [15, 5.8, 7.8], { category: 'event', variant: 5, color: 0x9e6a89, accent: 0xd2b65f, livery: 'racing', events: ['festival', 'civic-parade'] }),
  reserved('ice-cream-van', 'Seabreeze Ice Cream', 'van', [23, 9.8, 5.2], { category: 'event', variant: 5, color: 0xb7c9ba, accent: 0xc18179, livery: 'utility', roof: 'rack', events: ['festival', 'summer-market'] }),
  reserved('track-support', 'Track Support Truck', 'tow', [27, 10, 6.2], { category: 'event', variant: 2, color: 0xc79845, livery: 'racing', roof: 'beacon', lightbar: 'amber', events: ['track-day', 'street-circuit', 'stock-race'] }),
  ...FARM_VEHICLE_ROSTER,
  ...REGIONAL_VEHICLE_ROSTER,
];
