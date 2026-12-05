import type { Vec2, VehicleDamageState, VehicleSnapshot } from './core/types';
import { createVehicleDamage, createVehicleWheelDamage, vehicleWheelLayout } from './core/vehicle-damage';
import { VEHICLE_CATALOG, vehicleDefinition } from './vehicle-catalog';
import { civilianPaint, stableHash } from './vehicle-paint';
import { FACTORY_PACKAGES, FACTORY_PACKAGE_IDS, factoryPackage, ROOF_TONES, GLASS_TINTS, streetRoller, streetTrim, TWO_TONE_BODIES,
  type FactoryPackage, type StreetTrim } from './vehicle-trim';
import type { VehicleCategory, VehicleDefinition } from './vehicle-types';
import { CITY_DAY_SECONDS, START_MINUTES } from './world-clock';
import { isWorkshopModel, WORKSHOP_PAINTS, WORKSHOP_PARTS, WORKSHOP_STOCK, type VehicleBuild } from './workshop';

/** VESPER BAY EVENING REGISTER · MOTOR CLASSIFIEDS.
 * Pure content and rules: sellers, the used-car market, listing generation, ad copy,
 * inspection findings and negotiation. The simulation owns presence, cash and ownership. */

export const CLASSIFIED_LIMITS = Object.freeze({
  listings: 6, page: 10, ads: 4, offers: 3, column: 10, sellers: 12, models: 80, sightings: 400,
  provenance: 6, serial: 1_000_000, price: 99_995,
});
export const CLASSIFIED_FEES = Object.freeze({ ad: 35, dealer: .62, adRuns: 2 });
/** Presence and test-drive distances in metres; times in simulation seconds. */
export const VISIT = Object.freeze({
  spawn: 150, despawn: 215, talk: 2.9, inspect: 1.8, inspectTime: 1.4,
  driveTime: 165, leash: 420, curb: 16, marketTick: 540,
});
export type SellerKind = 'keeper' | 'hustler' | 'hardup';
export type HistoryFlag = 'one-owner' | 'service-book' | 'garaged' | 'accident' | 'flood' | 'fleet' | 'clocked';
export type Lie = 'clocked' | 'owners' | 'accident' | 'flood' | 'fleet' | 'badge';
export type InspectionPoint = 'front' | 'left' | 'right' | 'rear' | 'cabin' | 'papers' | 'drive';
export const INSPECTION_POINTS: readonly InspectionPoint[] = ['front', 'left', 'right', 'rear', 'cabin', 'papers', 'drive'];
export const INSPECTION_BIT: Readonly<Record<InspectionPoint, number>> = Object.freeze({ front: 1, left: 2, right: 4, rear: 8, cabin: 16, papers: 32, drive: 64 });
export const INSPECTION_LABEL: Readonly<Record<InspectionPoint, string>> = Object.freeze({
  front: 'the engine bay', left: 'the driver’s side', right: 'the passenger side', rear: 'the rear and the spare-wheel well',
  cabin: 'the cabin', papers: 'the papers', drive: 'a test drive',
});
type Wardrobe = 'slicker' | 'clinic' | 'coat' | 'overalls' | 'apron' | 'suit' | 'bomber' | 'hood';
export type SellerSpot =
  | { kind: 'curb'; roadX: number; z: number; side: 1 | -1 }
  | { kind: 'shoulder'; car: Vec2; heading: number; seller: Vec2 };
export interface SellerProfile {
  id: string; name: string; short: string; kind: SellerKind; county: boolean;
  district: string; address: string; hours: string; spot: SellerSpot;
  /** Regional traffic zones whose local models this seller can own. */
  zones: readonly string[];
  prefers: Partial<Record<VehicleCategory, number>>;
  ages?: readonly [number, number]; miles?: readonly [number, number];
  look: { color: number; wardrobe: Wardrobe; skin: number };
  greeting: string;
  /** Hard-up sellers say why. */
  reason?: string;
  /** The part a grateful hard-up seller hands over. */
  gift?: string;
}

const curb = (roadX: number, z: number): SellerSpot => ({ kind: 'curb', roadX, z, side: 1 });
export const SELLERS: readonly SellerProfile[] = Object.freeze([
  { id: 'ruth', name: 'Ruth Abernathy', short: 'Ruth', kind: 'keeper', county: false, district: 'Low Ward', address: '14 Tannery Row', hours: 'Evenings',
    spot: curb(-240, -280), zones: ['low-ward'], prefers: { compact: 1, sedan: 1.3, estate: 1, coupe: .25 },
    look: { color: 0x7a5c58, wardrobe: 'coat', skin: 0xd9b19a },
    greeting: 'You’ll be here about the car. I taught at St. Agnes for thirty-one years, so I’ll tell you everything wrong with it before you find it.' },
  { id: 'walt', name: 'Walt Kessler', short: 'Walt', kind: 'keeper', county: false, district: 'Switchyard', address: 'Kessler’s yard, 9 Siding Lane', hours: 'Most days',
    spot: curb(320, -280), zones: ['switchyard'], prefers: { coupe: 1.3, sedan: .7, pickup: .8, sports: .45, offroad: .5 },
    look: { color: 0x4a5160, wardrobe: 'overalls', skin: 0xc69c80 },
    greeting: 'Forty years on the tools. I don’t sell anything I wouldn’t drive to my own funeral. Have a look underneath; I’ll wait.' },
  { id: 'imani', name: 'Dr. Imani Okafor', short: 'Dr. Okafor', kind: 'keeper', county: false, district: 'Crown Hill', address: '22 Larch Crescent', hours: 'After seven',
    spot: curb(-160, -680), zones: ['crown-hill'], prefers: { sports: 1, coupe: 1, sedan: .8, estate: .35 }, ages: [2, 14],
    look: { color: 0x2f3340, wardrobe: 'suit', skin: 0x6b4532 },
    greeting: 'I keep records of everything. Every service, every receipt, every chip in the paint. Ask for any of it.' },
  { id: 'glen', name: 'Glen Harrow', short: 'Glen', kind: 'keeper', county: true, district: 'Wren Orchard', address: 'Harrow’s orchard gate', hours: 'Daylight',
    spot: { kind: 'shoulder', car: { x: 905.5, z: -599.6 }, heading: .1, seller: { x: 907.8, z: -598.2 } },
    zones: ['bellwether-farms', 'bellwether-roads', 'bellwether-village'], prefers: { estate: 1, pickup: 1.1, offroad: 1, van: .4 },
    look: { color: 0x5e6a46, wardrobe: 'slicker', skin: 0xd0a283 },
    greeting: 'She’s only ever done the orchard run and church on Sundays. Mud on the sills, mind. It’s the county.' },
  { id: 'sonny', name: '“Sonny” Vale', short: 'Sonny', kind: 'hustler', county: false, district: 'Blackglass', address: 'outside the Lyric, Blackglass Row', hours: 'Late',
    spot: curb(400, -520), zones: ['blackglass'], prefers: { sports: 1.3, coupe: 1.3, sedan: .35 }, ages: [4, 14],
    look: { color: 0x8a2f3a, wardrobe: 'bomber', skin: 0xc89a78 },
    greeting: 'Beautiful, isn’t she? I’ve had three calls already, so if you’re serious, be serious.' },
  { id: 'dex', name: 'Dex Moran', short: 'Dex', kind: 'hustler', county: false, district: 'Breakwater', address: 'the East Quay car park', hours: 'Any time',
    spot: curb(480, -120), zones: ['breakwater'], prefers: { van: 1, pickup: .9, sedan: .8, compact: .6, coupe: .4 },
    look: { color: 0x3b3f46, wardrobe: 'hood', skin: 0xa77a5c },
    greeting: 'You the one who called? Good. Cash, today, and she’s yours. Don’t mind the quay smell, that’s the quay.' },
  { id: 'marty', name: 'Marty Pike', short: 'Marty', kind: 'hustler', county: false, district: 'Municipal Core', address: 'behind the Civic Arcade', hours: 'Office hours',
    spot: curb(-320, -440), zones: ['municipal-core'], prefers: { sedan: 1.1, coupe: .8, estate: .6, compact: .6 },
    look: { color: 0x5a4f3f, wardrobe: 'suit', skin: 0xe0b597 },
    greeting: 'Marty Pike. Private sale, all above board. I only sell cars I’d be proud to see my mother drive.' },
  { id: 'clyde', name: 'Clyde Bastable', short: 'Clyde', kind: 'hustler', county: true, district: 'Salt Landing', address: 'the old slipway', hours: 'Low tide',
    spot: { kind: 'shoulder', car: { x: 770.4, z: -583.1 }, heading: -1.471, seller: { x: 771.8, z: -585.3 } },
    zones: ['bellwether-farms', 'bellwether-roads', 'bellwether-village'], prefers: { offroad: 1, pickup: 1, estate: .8, van: .5 },
    look: { color: 0x6f5a3e, wardrobe: 'slicker', skin: 0xcf9f80 },
    greeting: 'Dry as a sermon, this one. Never been near the water, whatever the neighbours say.' },
  { id: 'rosa', name: 'Rosa Delgado', short: 'Rosa', kind: 'hardup', county: false, district: 'Low Ward', address: '3 Weir Street', hours: 'Any time, please',
    spot: curb(-80, -200), zones: ['low-ward'], prefers: { compact: 1, estate: .8, van: .6, sedan: .6 },
    look: { color: 0x5d6f8c, wardrobe: 'clinic', skin: 0xb08060 },
    reason: 'the rent is two months behind and the twins need winter shoes', gift: 'handling-grip',
    greeting: 'I’m on nights at the clinic, so I don’t drive it much any more. I just need it gone before the landlord comes.' },
  { id: 'tom', name: 'Tom Whitaker', short: 'Tom', kind: 'hardup', county: false, district: 'Switchyard', address: 'yard gate 4', hours: 'Any time',
    spot: curb(480, -200), zones: ['switchyard'], prefers: { pickup: 1, van: .8, sedan: .6, coupe: .3 },
    look: { color: 0x4d5a3c, wardrobe: 'coat', skin: 0xd8ab8c },
    reason: 'the yard laid off the whole night shift', gift: 'engine-torque',
    greeting: 'Twenty-two years at the yard and they told us with a note on the gate. Anyway. Here she is.' },
  { id: 'june', name: 'June Ashby', short: 'Mrs. Ashby', kind: 'hardup', county: false, district: 'Crown Hill', address: '6 Linden Walk', hours: 'Mornings',
    spot: curb(0, -600), zones: ['crown-hill'], prefers: { coupe: 1.2, sports: .9, sedan: .7 }, ages: [12, 24], miles: [.22, .55],
    look: { color: 0x3e4a5c, wardrobe: 'coat', skin: 0xe6c2a8 },
    reason: 'my husband Arthur passed in the spring, the house is being sold, and I never learned to drive', gift: 'brakes-ventilated',
    greeting: 'This was Arthur’s. He washed it every Sunday and never let me eat in it. I don’t know what it’s worth. I only know I can’t keep it.' },
  { id: 'eli', name: 'Eli Brandt', short: 'Eli', kind: 'hardup', county: true, district: 'Rook Beck Dairy', address: 'the dairy lane', hours: 'After milking',
    spot: { kind: 'shoulder', car: { x: 1350, z: -70.3 }, heading: 1.571, seller: { x: 1348.8, z: -67.9 } },
    zones: ['bellwether-farms', 'bellwether-roads', 'bellwether-village'], prefers: { pickup: 1, offroad: .8, estate: .5, van: .4 },
    look: { color: 0x6a4f3a, wardrobe: 'overalls', skin: 0xc79a76 },
    reason: 'the dairy is selling up and I’m owed three months’ wages', gift: 'handling-grip',
    greeting: 'It pulls hay, it pulls calves out of ditches, and it starts in frost. That’s more than I can say for me.' },
]);
export const sellerProfile = (id: string): SellerProfile | undefined => SELLERS.find(seller => seller.id === id);

/** Car and seller placement, computed for the advertised model's real footprint. The seller waits
 * off the front kerbside corner, clear of all five walk-around marks, facing the car. */
export function sellerPlacement(seller: SellerProfile, model: Pick<VehicleDefinition, 'spec'>): { car: Vec2; heading: number; seller: Vec2; facing: number } {
  const half = model.spec.width / 2;
  let car: Vec2, heading: number, beside: number;
  if (seller.spot.kind === 'shoulder') {
    const spot = seller.spot;
    car = { ...spot.car }; heading = spot.heading;
    // Keep the verge side and the distance the spot was drawn with.
    const lateral = (spot.seller.x - car.x) * Math.cos(heading) + (spot.seller.z - car.z) * Math.sin(heading);
    beside = (lateral < 0 ? -1 : 1) * Math.max(half + .6, Math.abs(lateral));
  } else {
    // The city's parked cars keep their inner edge 6.25 m from the road centre (simulation.ts).
    const { roadX, z, side } = seller.spot;
    car = { x: roadX + side * (6.25 + half), z }; heading = side > 0 ? 0 : Math.PI;
    beside = Math.min(9.9, 6.25 + model.spec.width + 1.15) - 6.25 - half;
  }
  const ahead = -(model.spec.length / 2 + 1.2), sin = Math.sin(heading), cos = Math.cos(heading);
  const at = { x: car.x + beside * cos - ahead * sin, z: car.z + beside * sin + ahead * cos };
  return { car, heading, seller: at, facing: Math.atan2(car.x - at.x, -(car.z - at.z)) };
}

/** Inspection points around a parked car, in world space. The cabin is the kerbside front door. */
export function inspectionSpot(car: Pick<VehicleSnapshot, 'x' | 'z' | 'heading'>, model: Pick<VehicleDefinition, 'spec'>, point: InspectionPoint): Vec2 | null {
  const w = model.spec.width / 2 + .85, l = model.spec.length / 2 + .85;
  const local: Partial<Record<InspectionPoint, [number, number]>> = {
    front: [0, -l], rear: [0, l], left: [-w, model.spec.length * .12], right: [w, model.spec.length * .2], cabin: [w, -model.spec.length * .16],
  };
  const offset = local[point]; if (!offset) return null;
  const sin = Math.sin(car.heading), cos = Math.cos(car.heading);
  return { x: car.x + offset[0] * cos - offset[1] * sin, z: car.z + offset[0] * sin + offset[1] * cos };
}

/** Every road car Bell Auto can keep can be advertised. */
export const CLASSIFIED_MODELS: readonly VehicleDefinition[] = Object.freeze(VEHICLE_CATALOG.filter(isWorkshopModel));
const regionalOnly = (model: VehicleDefinition) => model.availability.trafficWeight <= 0 && model.availability.parkedWeight <= 0;
function streetWeight(model: VehicleDefinition): number {
  const pools = Object.values(model.availability.regional ?? {}).map(pool => Math.max(pool.traffic, pool.parked));
  return Math.max(model.availability.trafficWeight, model.availability.parkedWeight * .8, ...pools, 0) || .3;
}
function sellerModels(seller: SellerProfile): { model: VehicleDefinition; weight: number }[] {
  return CLASSIFIED_MODELS.flatMap(model => {
    const preference = seller.prefers[model.category] ?? 0;
    if (preference <= 0) return [];
    if (regionalOnly(model) && !Object.keys(model.availability.regional ?? {}).some(zone => seller.zones.includes(zone))) return [];
    const local = Object.keys(model.availability.regional ?? {}).some(zone => seller.zones.includes(zone)) ? 1.6 : 1;
    return [{ model, weight: preference * local * Math.min(2.4, streetWeight(model)) ** .45 }];
  });
}

// ─── Valuation ────────────────────────────────────────────────────────────────────────────
/** Category references: base price for a car of that top speed and acceleration. Bell Auto's six
 * stock cars anchor the scale at 1.2 × book. */
const CATEGORY_BOOK: Readonly<Record<string, { base: number; speed: number; accel: number }>> = {
  compact: { base: 790, speed: 29, accel: 14.5 }, sedan: { base: 1540, speed: 34, accel: 13.5 },
  estate: { base: 2165, speed: 34, accel: 14 }, van: { base: 1835, speed: 25, accel: 10 },
  coupe: { base: 3040, speed: 37, accel: 17.6 }, sports: { base: 4207, speed: 44, accel: 21.2 },
  offroad: { base: 2400, speed: 32, accel: 12.8 }, pickup: { base: 1900, speed: 29, accel: 12.4 },
};
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const books = new Map<string, number>();
export function bookValue(model: VehicleDefinition): number {
  const cached = books.get(model.id); if (cached !== undefined) return cached;
  const stock = WORKSHOP_STOCK.find(item => item.modelId === model.id);
  let book: number;
  if (stock) book = Math.round(stock.price / 1.2 / 5) * 5;
  else {
    const ref = CATEGORY_BOOK[model.category] ?? CATEGORY_BOOK.sedan;
    const speed = clamp(model.spec.topSpeed / ref.speed, .7, 1.45) ** 1.6;
    const accel = clamp(model.spec.acceleration / ref.accel, .7, 1.45) ** .8;
    const rarity = (1 / clamp(streetWeight(model), .12, 1)) ** .18;
    const districts = model.availability.districts;
    const prestige = (districts['crown-hill'] ?? 1) > 1.25 || model.availability.regional?.['crown-hill'] ? 1.12
      : (districts.blackglass ?? 1) > 1.25 || model.availability.regional?.blackglass ? 1.05 : 1;
    book = Math.round(ref.base * speed * accel * rarity * prestige / 5) * 5;
  }
  books.set(model.id, book);
  return book;
}

export interface ConditionReport {
  factor: number; shell: number; engine: number; tread: number; suspension: number;
  panels: number; worstPanel: 'front' | 'rear' | 'left' | 'right'; lampsBroken: number; tiresFailed: number; grime: number;
}
export function conditionReport(car: Pick<VehicleSnapshot, 'health' | 'damage'>): ConditionReport {
  const d = car.damage, wheels = d?.wheels ?? [];
  const average = (key: 'tread' | 'suspension') => wheels.length ? wheels.reduce((sum, wheel) => sum + wheel[key], 0) / wheels.length : 1;
  const shell = clamp(car.health / 100, 0, 1), engine = clamp(d?.engine ?? 1, 0, 1);
  const tread = average('tread'), suspension = average('suspension');
  const sides = ['front', 'rear', 'left', 'right'] as const;
  const worstPanel = sides.reduce((worst, side) => (d?.[side] ?? 0) > (d?.[worst] ?? 0) ? side : worst, 'front' as (typeof sides)[number]);
  const panels = d ? (d.front + d.rear + d.left + d.right) / 4 : 0;
  const lampsBroken = d?.lamps ? Object.values(d.lamps).filter(value => value < .5).length : 0;
  const tiresFailed = wheels.filter(wheel => wheel.punctured || wheel.blown || wheel.rubber < .5).length;
  const factor = car.health <= 0 || d?.exploded ? .12 : clamp((.55 + .45 * shell) * (.72 + .28 * engine) * (.9 + .1 * tread)
    * (.88 + .12 * suspension) * (1 - .2 * panels) * (1 - .04 * tiresFailed) * (1 - .012 * lampsBroken), .3, 1);
  return { factor, shell, engine, tread, suspension, panels, worstPanel, lampsBroken, tiresFailed, grime: d?.grime ?? 0 };
}

const HISTORY_FACTOR: Readonly<Record<HistoryFlag, number>> = {
  'one-owner': 1.06, 'service-book': 1.05, garaged: 1.03, accident: .86, flood: .65, fleet: .9, clocked: .92,
};
export const WORLD_YEAR = 1998;
export interface ValuationInput {
  modelId: string; year: number; trueKm: number; history: readonly HistoryFlag[]; pkg: FactoryPackage | null;
  car: Pick<VehicleSnapshot, 'health' | 'damage' | 'workshop'>;
}
export interface Valuation { value: number; book: number; age: number; ageFactor: number; mileFactor: number; historyFactor: number; packageFactor: number; condition: ConditionReport; parts: number }
export function valuation(input: ValuationInput): Valuation {
  const model = vehicleDefinition(input.modelId)!;
  const book = bookValue(model), age = Math.max(1, WORLD_YEAR - input.year);
  const classic = age >= 20 && (model.category === 'coupe' || model.category === 'sports');
  const ageFactor = classic ? Math.max(.62, 1.18 - .032 * age) : clamp(1.18 - .032 * age, .36, 1.15);
  const mileFactor = clamp(1.16 - .16 * input.trueKm / (age * 16000), .7, 1.12);
  const historyFactor = [...new Set(input.history)].reduce((product, flag) => product * HISTORY_FACTOR[flag], 1);
  const repainted = !!input.car.workshop && input.car.workshop.paint !== 'original';
  const packageFactor = input.pkg ? 1 + FACTORY_PACKAGES[input.pkg].premium * (repainted ? .5 : 1) : 1;
  const condition = conditionReport(input.car);
  const build = input.car.workshop;
  const parts = build ? Math.round(WORKSHOP_PARTS.filter(part => part.price > 0 && build[part.group] === part.value)
    .reduce((sum, part) => sum + part.price, 0) * .35) : 0;
  const value = Math.round((book * ageFactor * mileFactor * historyFactor * packageFactor * condition.factor + parts) / 5) * 5;
  return { value: Math.max(50, value), book, age, ageFactor, mileFactor, historyFactor, packageFactor, condition, parts };
}

// ─── Editions ─────────────────────────────────────────────────────────────────────────────
/** The Register prints at 17:00 city time. Edition zero is the evening before the game begins. */
const EDITION_MINUTE = 17 * 60, MINUTES_PER_SECOND = 1440 / CITY_DAY_SECONDS;
export function editionAt(time: number): number {
  const minutes = START_MINUTES + Math.max(0, Number.isFinite(time) ? time : 0) * MINUTES_PER_SECOND;
  return Math.max(0, Math.floor((minutes - EDITION_MINUTE) / 1440));
}
export function editionTime(edition: number): number { return (EDITION_MINUTE + 1440 * edition - START_MINUTES) / MINUTES_PER_SECOND; }
const WEEKDAYS = ['SUNDAY', 'MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY'];
const MONTHS = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
export function editionDate(edition: number): string {
  const date = new Date(Date.UTC(1998, 9, 16 + edition));
  return `${WEEKDAYS[date.getUTCDay()]}, ${MONTHS[date.getUTCMonth()]} ${date.getUTCDate()}, ${date.getUTCFullYear()}`;
}

// ─── State ────────────────────────────────────────────────────────────────────────────────
export type ListingStatus = 'open' | 'sold' | 'bought' | 'withdrawn' | 'stolen' | 'reported';
export interface ClassifiedListing {
  id: string; serial: number; seller: string; edition: number; runs: number; status: ListingStatus;
  modelId: string; year: number; seed: number;
  /** Kilometres wound off the dash. True distance is the dash reading plus this. */
  clockedKm: number;
  owners: number; history: HistoryFlag[]; lies: Lie[];
  accidentSide: 'front' | 'left' | 'right' | 'rear' | null;
  /** The package the ad claims. Honest sellers claim only the real one. */
  claimed: FactoryPackage | null;
  asking: number; floor: number; bottom: number; patience: number;
  found: number; confronted: Lie[]; exposed: boolean; held: boolean;
  /** The physical car at the curb: paint, damage and dash reading. */
  car: VehicleSnapshot;
}
export interface Provenance {
  carId: string; modelId: string; year: number; seed: number; seller: string; paid: number; edition: number;
  owners: number; history: HistoryFlag[]; clockedKm: number; pkg: FactoryPackage | null; helped: boolean;
  /** Undiscovered truths stay hidden until Tess Bell has the car in a bay. */
  revealed: boolean; lies: Lie[];
}
export interface BuyerOffer { id: number; buyer: string; amount: number; collector: boolean; expires: number }
export interface PlayerAd { carId: string; asking: number; edition: number; expires: number; offers: BuyerOffer[]; nextOffer: number; calls: number }
export type ColumnKind = 'thanks' | 'regret' | 'warning' | 'stolen' | 'notice' | 'bell';
export interface ColumnNote { edition: number; kind: ColumnKind; text: string; sign: string }
export interface SellerMemory { id: string; sold: number; helped: number; cheated: number; reported: number; stolen: number; bannedUntil: number }
export interface WantedNotice { modelId: string; pkg: FactoryPackage | null; premium: number; box: number }
export interface ClassifiedsState {
  version: 1; serial: number; edition: number; revision: number; offerSerial: number;
  listings: ClassifiedListing[]; tracked: string | null;
  ads: PlayerAd[]; provenance: Provenance[]; column: ColumnNote[]; sellers: SellerMemory[];
  /** Model ids seen in the paper and owned through it; `model|package` keys for factory trims. */
  register: { seen: string[]; owned: string[]; trims: string[]; ownedTrims: string[] };
  ledger: { bought: number; sold: number; spent: number; earned: number; helped: number; reported: number; traded: number };
  wanted: WantedNotice | null;
  /** Next private-buyer market tick, in simulation seconds. */
  market: number;
}
export const freshClassifieds = (): ClassifiedsState => ({
  version: 1, serial: 0, edition: -1, revision: 0, offerSerial: 0, listings: [], tracked: null,
  ads: [], provenance: [], column: [], sellers: [],
  register: { seen: [], owned: [], trims: [], ownedTrims: [] },
  ledger: { bought: 0, sold: 0, spent: 0, earned: 0, helped: 0, reported: 0, traded: 0 },
  wanted: null, market: 0,
});

// ─── Listing truth ────────────────────────────────────────────────────────────────────────
export const classifiedCarId = (seed: number) => `classified-${(seed >>> 0).toString(16).padStart(8, '0')}`;
export const isClassifiedCar = (id: string) => /^classified-[0-9a-f]{8}$/.test(id);
const trims = new Map<string, StreetTrim>();
export function listingTrim(seed: number, modelId: string): StreetTrim {
  const key = `${seed}|${modelId}`, cached = trims.get(key); if (cached) return cached;
  const model = vehicleDefinition(modelId)!, trim = streetTrim(seed, model);
  if (trims.size > 256) trims.clear();
  trims.set(key, trim);
  return trim;
}
export const listingPackage = (listing: Pick<ClassifiedListing, 'seed' | 'modelId'>): FactoryPackage | null =>
  factoryPackage(listingTrim(listing.seed, listing.modelId));
export const dashKm = (car: Pick<VehicleSnapshot, 'damage'>) => Math.round((car.damage?.odometer ?? 0) / 1000);
export const trueKm = (listing: Pick<ClassifiedListing, 'clockedKm' | 'car'>) => dashKm(listing.car) + listing.clockedKm;
export function listingValuation(listing: ClassifiedListing): Valuation {
  return valuation({ modelId: listing.modelId, year: listing.year, trueKm: trueKm(listing), history: listing.history,
    pkg: listingPackage(listing), car: listing.car });
}
export const discovered = (listing: Pick<ClassifiedListing, 'found'>, point: InspectionPoint) => (listing.found & INSPECTION_BIT[point]) !== 0;
/** Which inspections reveal each lie. */
const EVIDENCE: Readonly<Record<Lie, readonly InspectionPoint[]>> = {
  clocked: ['cabin', 'papers'], owners: ['papers'], fleet: ['papers'], badge: ['cabin'], flood: ['front', 'rear', 'drive'], accident: [],
};
export function lieEvidence(listing: ClassifiedListing, lie: Lie): InspectionPoint[] {
  if (lie === 'accident') return [listing.accidentSide ?? 'left', 'drive'].filter(point => point !== 'drive' || listing.accidentSide !== 'rear') as InspectionPoint[];
  return [...EVIDENCE[lie]];
}
export const caughtLies = (listing: ClassifiedListing): Lie[] => listing.lies.filter(lie => lieEvidence(listing, lie).some(point => discovered(listing, point)));
/** The Register's price guide for what the buyer knows: the ad's claims stand until an inspection disproves them. */
export function knownValuation(listing: ClassifiedListing): Valuation {
  const caught = caughtLies(listing), believed = (lie: Lie) => listing.lies.includes(lie) && !caught.includes(lie);
  const history = listing.history.filter(flag => !(flag === 'accident' || flag === 'flood' || flag === 'fleet' || flag === 'clocked') || !believed(flag));
  if (believed('owners')) history.push('one-owner', 'service-book');
  const real = listingPackage(listing);
  return valuation({ modelId: listing.modelId, year: listing.year, trueKm: dashKm(listing.car) + (believed('clocked') ? 0 : listing.clockedKm),
    history, pkg: believed('badge') ? listing.claimed : real, car: listing.car });
}
export type DealWord = 'steal' | 'bargain' | 'fair' | 'full' | 'over';
export function dealWord(asking: number, guide: number): DealWord {
  const ratio = asking / Math.max(1, guide);
  return ratio < .8 ? 'steal' : ratio < .94 ? 'bargain' : ratio < 1.04 ? 'fair' : ratio < 1.14 ? 'full' : 'over';
}

// ─── Names and descriptions ───────────────────────────────────────────────────────────────
const PAINT_NAMES: Readonly<Record<number, string>> = {
  0xe4e2da: 'Chalk White', 0xd8d0bd: 'Cream', 0xc9ccce: 'Silver Mist', 0x8e9396: 'Pewter Grey', 0x55595d: 'Gunmetal',
  0x1f2124: 'Black', 0x2d3f63: 'Navy Blue', 0x4a6a96: 'Cadet Blue', 0x7d93b0: 'Powder Blue', 0x47506b: 'Slate Blue',
  0x7a2a2e: 'Burgundy', 0xa33a33: 'Brick Red', 0x3e5a3a: 'Forest Green', 0x6b7046: 'Olive', 0x6e4a35: 'Saddle Brown',
  0x9e8b78: 'Fawn', 0x5a3d55: 'Aubergine', 0xb5603a: 'Burnt Orange',
  0xe7e6e0: 'Fleet White', 0xd5d3cb: 'Stone', 0xb9bcbe: 'Silver', 0x80858a: 'Dove Grey', 0x2b3a57: 'Dark Navy',
  0x3d5a8a: 'Royal Blue', 0x9c3530: 'Tractor Red', 0x3d5538: 'Field Green', 0x5f4636: 'Bark Brown', 0x232528: 'Black',
  0xb8322c: 'Racing Red', 0x7c1f24: 'Claret', 0x2f55a4: 'Regatta Blue', 0xc4542a: 'Sunset Orange', 0x2f6b3c: 'Racing Green',
  0x5b3a78: 'Violet', 0x3a3d41: 'Graphite',
};
export function paintName(color: number, build?: Pick<VehicleBuild, 'paint'>): string {
  const respray = build && build.paint !== 'original' ? WORKSHOP_PAINTS.find(paint => paint.id === build.paint) : undefined;
  if (respray) return `${respray.name} (Bell Auto respray)`;
  return PAINT_NAMES[color] ?? 'Original paint';
}
const RIMS = { steel: 'steel wheels', chrome: 'chrome wheels', black: 'black wheels', body: 'body-colour wheels' } as const;
const ROOFS = new Map<number, string>([[ROOF_TONES[0], 'ivory roof'], [ROOF_TONES[1], 'black roof'], [ROOF_TONES[2], 'silver roof'], [ROOF_TONES[3], 'tan roof']]);
const EXTRAS: Readonly<Record<string, string>> = {
  rack: 'roof rack', 'roof-box': 'roof box', 'roof-lamps': 'roof lamps', 'roof-ladder': 'roof ladder', 'roof-spoiler': 'roof spoiler',
  'trunk-spoiler': 'boot spoiler', stripes: 'racing stripes', pinstripe: 'pinstripe', band: 'side band', antenna: 'long aerial',
  primer: 'primer patches', visor: 'sun visor', 'mud-flaps': 'mud flaps', 'bull-bar': 'bull bar', 'side-steps': 'side steps',
  tonneau: 'tonneau cover', 'bed-box': 'bed toolbox',
};
export function trimWords(trim: StreetTrim): string[] {
  const words: string[] = [];
  if (trim.finishIndex === 1) words.push('metallic'); else if (trim.finish.weathered) words.push('faded paint');
  words.push(RIMS[trim.rimStyle]);
  if (trim.roofTone !== null) words.push(ROOFS.get(trim.roofTone) ?? 'two-tone roof');
  if (trim.glassTint === GLASS_TINTS[2]) words.push('smoked glass'); else if (trim.glassTint === GLASS_TINTS[3]) words.push('blue-tinted glass');
  for (const extra of trim.extras) if (extra !== 'primer') words.push(EXTRAS[extra] ?? extra);
  return words;
}
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven'];
export const money = (value: number) => '$' + Math.round(value).toLocaleString('en-US');
export const km = (value: number) => `${Math.round(value).toLocaleString('en-US')} km`;
const roundTo = (value: number, step: number) => Math.round(value / step) * step;
export function sellerPrice(value: number, kind: SellerKind): number {
  if (kind === 'hustler') return clamp(Math.round(value / 100) * 100 - 5, 95, CLASSIFIED_LIMITS.price);
  return clamp(roundTo(value, 50), 50, CLASSIFIED_LIMITS.price);
}

// ─── Listing generation ──────────────────────────────────────────────────────────────────
export interface ListingRequest {
  edition: number; serial: number; seller: SellerProfile;
  /** Vehicle ids already in use in the world. */
  taken: ReadonlySet<string>;
  /** The collector's wanted notice nudges the page toward the car people are hunting. */
  wanted?: WantedNotice | null;
}
const AGES: Readonly<Record<SellerKind, readonly [number, number]>> = { keeper: [3, 22], hustler: [4, 15], hardup: [6, 24] };
const MILES: Readonly<Record<SellerKind, readonly [number, number]>> = { keeper: [.45, 1.05], hustler: [1.15, 2.2], hardup: [.8, 1.6] };
const PACKAGE_ODDS: Readonly<Record<SellerKind, number>> = { keeper: .26, hustler: .12, hardup: .22 };
export function createListing(request: ListingRequest): ClassifiedListing | null {
  const { seller, edition, serial } = request;
  const rng = streetRoller(stableHash(`register|${edition}|${serial}|${seller.id}`));
  const between = (low: number, high: number) => low + (high - low) * rng();
  const chance = (p: number) => rng() < p;
  const pool = sellerModels(seller);
  if (!pool.length) return null;
  let model = pool[pool.length - 1].model;
  const wantedEntry = request.wanted && pool.find(entry => entry.model.id === request.wanted!.modelId);
  if (wantedEntry && chance(.35)) model = wantedEntry.model;
  else {
    let pick = rng() * pool.reduce((sum, entry) => sum + entry.weight, 0);
    for (const entry of pool) { pick -= entry.weight; if (pick <= 0) { model = entry.model; break; } }
  }
  const kind = seller.kind;
  const [ageLow, ageHigh] = seller.ages ?? AGES[kind];
  const age = Math.round(between(ageLow, ageHigh)), year = WORLD_YEAR - age;
  const [mileLow, mileHigh] = seller.miles ?? MILES[kind];
  const distance = Math.max(900, Math.round(age * 16000 * between(mileLow, mileHigh) / 10) * 10);
  // History is true; the hustler's lies are what the ad says instead.
  const history: HistoryFlag[] = [], lies: Lie[] = [];
  let owners = 1, accidentSide: ClassifiedListing['accidentSide'] = null;
  const sides = ['front', 'left', 'right', 'rear'] as const;
  if (kind === 'keeper') {
    owners = chance(.5) ? 1 : 2 + Math.floor(rng() * 2);
    if (chance(.85)) history.push('service-book');
    if (chance(.5)) history.push('garaged');
    if (chance(.2)) { history.push('accident'); accidentSide = sides[Math.floor(rng() * 4)]; }
    if (chance(.1)) history.push('fleet');
  } else if (kind === 'hardup') {
    owners = 1 + Math.floor(rng() * 3);
    if (chance(.45)) history.push('service-book');
    if (chance(.2)) history.push('garaged');
    if (chance(.15)) { history.push('accident'); accidentSide = sides[Math.floor(rng() * 4)]; }
  } else {
    owners = 3 + Math.floor(rng() * 4);
    lies.push('owners');
    if (chance(.75)) lies.push('clocked');
    if (chance(seller.id === 'clyde' ? .65 : .2)) lies.push('flood');
    if (chance(.6)) { lies.push('accident'); accidentSide = sides[Math.floor(rng() * 4)]; }
    if (chance(.35)) lies.push('fleet');
    for (const lie of lies) if (lie === 'clocked' || lie === 'accident' || lie === 'flood' || lie === 'fleet') history.push(lie);
  }
  if (owners === 1) history.push('one-owner');
  // Find a seed whose real street trim is the intended factory package.
  let target: FactoryPackage | null = null;
  const odds = PACKAGE_ODDS[kind] + (request.wanted?.modelId === model.id && request.wanted.pkg ? .45 : 0);
  if (chance(odds)) {
    const wantedPackage = request.wanted?.modelId === model.id ? request.wanted.pkg : null;
    target = wantedPackage ?? FACTORY_PACKAGE_IDS[Math.floor(rng() * FACTORY_PACKAGE_IDS.length)];
    if (target === 'coachman' && !TWO_TONE_BODIES.has(model.visual.body)) target = 'grand-touring';
  }
  const start = stableHash(`seed|${edition}|${serial}|${model.id}`);
  let seed = -1, fallback = -1;
  for (let i = 0; i < 9000 && seed < 0; i++) {
    const candidate = (start + Math.imul(i, 0x9e3779b9)) >>> 0;
    if (request.taken.has(classifiedCarId(candidate))) continue;
    const pkg = factoryPackage(streetTrim(candidate, model));
    if (pkg === target) seed = candidate;
    else if (fallback < 0 && pkg === null) fallback = candidate;
  }
  if (seed < 0) seed = fallback;
  if (seed < 0) return null;
  const trim = streetTrim(seed, model), truth = factoryPackage(trim);
  let claimed = truth;
  if (kind === 'hustler' && !truth && trim.rimStyle !== 'steel' && chance(.4)) {
    claimed = trim.rimStyle === 'black' ? 'nightline' : trim.rimStyle === 'body' ? 'colour-keyed'
      : TWO_TONE_BODIES.has(model.visual.body) && trim.roofTone !== null ? 'coachman' : 'grand-touring';
    lies.push('badge');
  }
  const clockedKm = lies.includes('clocked') ? Math.round(distance * between(.4, .65) / 100) * 100 : 0;
  const car = listingCar(seed, model, seller, kind, distance - clockedKm, lies, accidentSide, rng);
  const listing: ClassifiedListing = {
    id: `ad-${serial}`, serial, seller: seller.id, edition, status: 'open',
    runs: kind === 'hardup' ? 1 + Number(chance(.5)) : 2 + Number(chance(kind === 'keeper' ? .5 : .4)),
    modelId: model.id, year, seed, clockedKm, owners, history, lies, accidentSide, claimed,
    asking: 0, floor: 0, bottom: 0, patience: kind === 'keeper' ? 4 : kind === 'hustler' ? 5 : 6,
    found: 0, confronted: [], exposed: false, held: false, car,
  };
  const value = listingValuation(listing).value;
  if (kind === 'keeper') {
    listing.asking = sellerPrice(value * between(1.04, 1.12), kind);
    listing.floor = listing.bottom = roundTo(value * between(.92, .97), 25);
  } else if (kind === 'hardup') {
    listing.asking = sellerPrice(value * between(.72, .88), kind);
    listing.floor = listing.bottom = roundTo(value * between(.55, .65), 25);
  } else {
    const claimedHistory: HistoryFlag[] = ['one-owner', 'service-book'];
    const story = valuation({ modelId: model.id, year, trueKm: dashKm(car), history: claimedHistory, pkg: claimed, car }).value;
    listing.asking = sellerPrice(Math.max(story, value * 1.08) * between(1.02, 1.12), kind);
    listing.floor = Math.min(roundTo(value * between(1.04, 1.15), 25), roundTo(listing.asking * .94, 25));
    listing.bottom = roundTo(value * between(.8, .9), 25);
  }
  listing.floor = Math.max(50, Math.min(listing.floor, listing.asking));
  listing.bottom = Math.max(50, Math.min(listing.bottom, listing.floor));
  return listing;
}

function listingCar(seed: number, model: VehicleDefinition, seller: SellerProfile, kind: SellerKind, dash: number,
  lies: readonly Lie[], accidentSide: ClassifiedListing['accidentSide'], rng: () => number): VehicleSnapshot {
  const between = (low: number, high: number) => low + (high - low) * rng();
  const chance = (p: number) => rng() < p;
  const id = classifiedCarId(seed), place = sellerPlacement(seller, model);
  const health = Math.round(kind === 'keeper' ? between(88, 100) : kind === 'hustler' ? between(74, 96) : between(62, 92));
  const damage: VehicleDamageState = createVehicleDamage(health);
  damage.engine = Math.round((lies.includes('flood') ? between(.45, .66) : kind === 'keeper' ? between(.8, 1) : kind === 'hustler' ? between(.52, .86) : between(.58, .95)) * 100) / 100;
  damage.grime = Math.round((kind === 'hustler' ? 0 : kind === 'keeper' ? between(0, .12) : between(.12, .45)) * 100) / 100;
  const treads = kind === 'keeper' ? [.55, 1] : kind === 'hustler' ? [.22, .62] : [.18, .72];
  const bent = lies.includes('accident') || accidentSide ? accidentSide : null;
  damage.wheels = vehicleWheelLayout({ kind: model.kind, modelId: model.id }).map(wheel => {
    const state = createVehicleWheelDamage(wheel.id);
    state.tread = Math.round(between(treads[0], treads[1]) * 100) / 100;
    const struck = bent === 'left' && wheel.x < 0 || bent === 'right' && wheel.x > 0 || bent === 'front' && wheel.z < 0;
    state.suspension = Math.round((struck && lies.includes('accident') ? between(.74, .86) : kind === 'keeper' ? between(.94, 1) : between(.84, .98)) * 100) / 100;
    return state;
  });
  damage.lamps = { frontLeft: 1, frontRight: 1, rearLeft: 1, rearRight: 1 };
  if (kind === 'hardup' && chance(.3)) damage.lamps[(['frontLeft', 'frontRight', 'rearLeft', 'rearRight'] as const)[Math.floor(rng() * 4)]] = Math.round(between(.25, .45) * 100) / 100;
  const dent = kind === 'keeper' ? .3 : kind === 'hardup' ? .55 : .1;
  if (chance(dent)) {
    const side = (['front', 'rear', 'left', 'right'] as const)[Math.floor(rng() * 4)];
    damage[side] = Math.min(1, Math.round((damage[side] + between(.12, .32)) * 100) / 100);
  }
  damage.odometer = Math.max(0, dash) * 1000;
  damage.lastHealth = health;
  return { id, kind: model.kind, modelId: model.id, x: place.car.x, z: place.car.z, heading: place.heading,
    health, color: civilianPaint(id, model), damage };
}

// ─── Ad copy ──────────────────────────────────────────────────────────────────────────────
export interface AdCopy { headline: string; body: string; price: string; contact: string; tone: SellerKind }
export const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const list = (items: readonly string[]) => items.length <= 1 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
const SIDE_WORDS = { front: 'front end', rear: 'rear end', left: 'driver’s side', right: 'passenger side' } as const;
export function adCopy(listing: ClassifiedListing): AdCopy {
  const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!;
  const rng = streetRoller(stableHash(`copy|${listing.serial}`));
  const pick = <T>(items: readonly T[]): T => items[Math.floor(rng() * items.length)];
  const trim = listingTrim(listing.seed, listing.modelId), condition = conditionReport(listing.car);
  const name = model.name.toUpperCase(), paint = paintName(listing.car.color);
  const shown = dashKm(listing.car), words = trimWords(trim);
  const claimedName = listing.claimed ? FACTORY_PACKAGES[listing.claimed].name : '';
  if (seller.kind === 'hustler') {
    const opener = pick(['MUST SELL!!', 'BARGAIN!!', 'GENUINE!!', 'LOW MILES!!', 'STUNNING!!']);
    const claims = [`ONLY ${km(shown).toUpperCase()}!!`, 'ONE OWNER', 'FULL SERVICE HISTORY', pick(['NEVER CRASHED', 'NO ACCIDENTS', 'NOT A MARK ON HER'])];
    if (listing.lies.includes('flood') || seller.id === 'clyde') claims.push('NEVER FLOODED');
    const extras = words.filter(word => !word.includes('wheels')).slice(0, 2);
    return { tone: 'hustler', headline: `${opener} ${listing.year} ${name}${claimedName ? ` ${claimedName.toUpperCase()}!!` : '!'}`,
      body: `${claims.join(', ')}. ${paint}${extras.length ? `, ${extras.join(', ')}` : ''}. ${pick(['Showroom condition.', 'Drives like new.', 'Immaculate inside and out.', 'Garage queen.'])} ${pick(['First to see will buy!', 'Won’t last!!', 'Priced to sell!!', 'Serious buyers only.'])}`,
      price: `${money(listing.asking)} ${pick(['ONO', 'firm', 'cash only'])}`,
      contact: `Ask for ${seller.short}, ${seller.address}, ${seller.district}. ${pick(['No time wasters.', 'Cash talks.', 'No dealers.'])}` };
  }
  const facts: string[] = [];
  facts.push(`${paint}${words.length ? `, ${words.slice(0, 3).join(', ')}` : ''}`);
  facts.push(`${km(shown)}${listing.owners === 1 ? ', one owner from new' : `, ${NUMBER[listing.owners] ?? listing.owners} owners`}`);
  if (listing.history.includes('service-book')) facts.push('full service book');
  if (listing.history.includes('garaged')) facts.push('always garaged');
  if (listing.history.includes('fleet')) facts.push('ex-company car');
  if (listing.history.includes('accident') && listing.accidentSide) facts.push(`${SIDE_WORDS[listing.accidentSide]} repaired after a knock, receipts with the car`);
  const faults: string[] = [];
  if (condition.engine < .7) faults.push('engine tired'); else if (condition.engine < .86) faults.push('small oil leak');
  if (condition.tread < .45) faults.push('tires due');
  if (condition.panels > .1) faults.push(`dent on the ${condition.worstPanel === 'left' || condition.worstPanel === 'right' ? SIDE_WORDS[condition.worstPanel] : `${condition.worstPanel} bumper`}`);
  if (condition.lampsBroken) faults.push('one lamp cracked');
  if (condition.grime > .3) faults.push('needs a wash');
  const packageLine = listing.claimed ? `Genuine ${claimedName} trim. ` : '';
  if (seller.kind === 'keeper') {
    return { tone: 'keeper', headline: `${listing.year} ${name}${claimedName ? ` · ${claimedName.toUpperCase()}` : ''}`,
      body: `${packageLine}${cap(facts.join('. '))}. ${faults.length ? `${cap(list(faults))}; priced accordingly.` : pick(['No known faults.', 'Nothing to spend.', 'Ready to drive away.'])}`,
      price: money(listing.asking),
      contact: `${seller.name}, ${seller.address}, ${seller.district}. ${seller.hours}.` };
  }
  return { tone: 'hardup', headline: `${listing.year} ${name}${claimedName ? ` (${claimedName})` : ''}`,
    body: `${packageLine}${cap(facts.join('. '))}. ${faults.length ? `${cap(list(faults))}.` : 'Runs well.'} Selling because ${seller.reason}.`,
    price: `${money(listing.asking)} or nearest offer`,
    contact: `${seller.name}, ${seller.address}, ${seller.district}. ${seller.hours}.` };
}

// ─── Inspection findings ──────────────────────────────────────────────────────────────────
export type NoteTone = 'good' | 'wear' | 'fault' | 'lie';
export interface InspectionNote { point: InspectionPoint; tone: NoteTone; text: string; lie?: Lie }
const treadWords = (tread: number) => tread > .75 ? 'plenty of tread' : tread > .5 ? 'half worn' : tread > .3 ? 'getting thin' : 'close to bald';
export function inspectionNotes(listing: ClassifiedListing, point: InspectionPoint): InspectionNote[] {
  const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!;
  const condition = conditionReport(listing.car), d = listing.car.damage, notes: InspectionNote[] = [];
  const add = (tone: NoteTone, text: string, lie?: Lie) => notes.push({ point, tone, text, ...(lie ? { lie } : {}) });
  const lied = (lie: Lie) => listing.lies.includes(lie);
  const wheels = d?.wheels ?? [];
  const sideTread = (left: boolean) => {
    const side = wheels.filter((_, index) => (vehicleWheelLayout({ kind: model.kind, modelId: model.id })[index]?.x ?? 0) < 0 === left);
    return side.length ? side.reduce((sum, wheel) => sum + wheel.tread, 0) / side.length : 1;
  };
  const accidentHere = (side: 'front' | 'left' | 'right' | 'rear') => listing.accidentSide === side;
  const panel = (side: 'front' | 'left' | 'right' | 'rear', words: string) => {
    const dent = (d?.[side] ?? 0) - (100 - listing.car.health) / 180;
    if (dent > .08) add('wear', `A ${dent > .2 ? 'deep' : 'shallow'} dent in the ${words}.`);
  };
  switch (point) {
    case 'front': {
      const engine = condition.engine;
      add(engine >= .9 ? 'good' : engine >= .76 ? 'wear' : 'fault', engine >= .9 ? 'Engine bay clean and dry. It starts first turn and idles evenly.'
        : engine >= .76 ? 'A little oil weeping at the rocker cover. The engine is sound enough.'
        : engine >= .6 ? 'The engine rattles on a cold start and the oil is black. It has been worked hard.'
        : 'Blue smoke on start-up and a knock under load. This engine wants a rebuild.');
      if (lied('flood')) add('lie', 'Silt in the air-filter box and a tide line along the inner wings. This car has been under water.', 'flood');
      if (accidentHere('front')) lied('accident') ? add('lie', 'Fresh welds on the front cross-member and a new radiator support. The front has been rebuilt after a crash.', 'accident')
        : add('wear', 'The front was repaired after a knock. Neat work, and the receipts match.');
      panel('front', 'front bumper');
      break;
    }
    case 'left': case 'right': {
      const left = point === 'left', tread = sideTread(left), side = left ? 'driver’s-side' : 'passenger-side';
      add(tread > .5 ? 'good' : tread > .3 ? 'wear' : 'fault', `${cap(side)} tires: ${treadWords(tread)}.`);
      if (accidentHere(point)) lied('accident') ? add('lie', 'Ripples under the paint and overspray on the rubber seals. This side has been filled and resprayed.', 'accident')
        : add('wear', 'This side was repaired after a knock. The colour match is good; you’d only spot it in low sun.');
      panel(point, `${side} doors`);
      if (!notes.some(note => note.tone !== 'good')) add('good', 'Straight panels and even gaps.');
      break;
    }
    case 'rear': {
      if (condition.engine < .6) add('fault', 'Blue smoke at the exhaust once it warms up.');
      if (lied('flood')) add('lie', 'Rust and a dried water line in the spare-wheel well. The carpet has been replaced, badly.', 'flood');
      if (accidentHere('rear')) lied('accident') ? add('lie', 'The boot floor is crumpled under the mat and the rear panel is thick with filler. A rear-end crash.', 'accident')
        : add('wear', 'The rear was repaired after someone backed into it. Tidy.');
      panel('rear', 'rear bumper');
      if (!notes.length) add('good', 'Clean spare-wheel well, no rust, dry carpet.');
      break;
    }
    case 'cabin': {
      const dash = dashKm(listing.car);
      if (lied('clocked')) add('lie', `Worn-through pedal rubbers, a collapsed driver’s seat and a shiny wheel rim. That is not a ${km(dash)} car.`, 'clocked');
      else add('good', `Pedals, seat and wheel all match the ${km(dash)} on the dash.`);
      const real = listingPackage(listing);
      if (lied('badge') && listing.claimed) add('lie', `The trim tag under the dash reads STANDARD. The ${FACTORY_PACKAGES[listing.claimed].name} badges are stuck on with glue.`, 'badge');
      else if (real) add('good', `Factory trim tag: ${FACTORY_PACKAGES[real].name.toUpperCase()}. The real thing.`);
      if (condition.grime > .3) add('wear', 'Mud on the mats and dog hair on the back seat.');
      break;
    }
    case 'papers': {
      const dash = dashKm(listing.car), real = dash + listing.clockedKm;
      if (lied('owners')) add('lie', `The log book lists ${NUMBER[listing.owners] ?? listing.owners} previous keepers. ${seller.short} is not one of them; the last name is a dealer’s.`, 'owners');
      else add('good', listing.owners === 1 ? `One keeper since new: ${seller.name}.` : `${cap(NUMBER[listing.owners] ?? String(listing.owners))} keepers, ${seller.name} the latest.`);
      if (lied('clocked')) add('lie', `The last service stamp, from ${Math.min(WORLD_YEAR - 1, listing.year + Math.max(1, WORLD_YEAR - listing.year - 2))}, records ${km(Math.round(real * .9 / 100) * 100)}. The dash now reads ${km(dash)}.`, 'clocked');
      else if (listing.history.includes('service-book')) add('good', `Service stamps every year, the last at ${km(Math.max(0, Math.round(dash * .96 / 100) * 100))}.`);
      else add('wear', 'No service book. A few loose receipts.');
      if (lied('fleet')) add('lie', 'The first keeper was Harbor Car Rental. Ex-hire, not private.', 'fleet');
      else if (listing.history.includes('fleet')) add('wear', 'First registered to a company fleet. Honestly disclosed.');
      break;
    }
    case 'drive': {
      add(condition.engine >= .82 ? 'good' : 'fault', condition.engine >= .82 ? 'Pulls cleanly through the gears.' : 'It feels flat when you ask for speed, and the engine labours on hills.');
      add(condition.tread >= .45 ? 'good' : 'fault', condition.tread >= .45 ? 'The tires hold a line through the corners.' : 'The rear steps out in corners. The tires are tired.');
      if (condition.suspension < .9) add('fault', 'It pulls to one side under braking. Something in the suspension is bent.');
      if (lied('flood')) add('lie', 'A damp, musty smell when the heater comes on.', 'flood');
      if (lied('accident') && listing.accidentSide !== 'rear') add('lie', 'The steering wheel sits off-centre on a straight road. It has been in a crash.', 'accident');
      break;
    }
  }
  return notes;
}
export function listingNotes(listing: ClassifiedListing): InspectionNote[] {
  return INSPECTION_POINTS.filter(point => discovered(listing, point)).flatMap(point => inspectionNotes(listing, point));
}

// ─── Negotiation ──────────────────────────────────────────────────────────────────────────
export type DealOutcome = 'accept' | 'counter' | 'refuse' | 'final';
export interface DealResponse { outcome: DealOutcome; asking: number; patience: number; price: number; line: string }
const LINES = {
  keeper: {
    accept: ['That’s fair. We have a deal.', 'Done. I’ll fetch the spare keys.'],
    counter: ['I can come down a little. {price}, and I’ll throw in the service book.', 'Meet me at {price}. It’s honestly priced.'],
    refuse: ['No. That isn’t what it’s worth, and you know it.', 'I’d rather keep it than give it away.'],
    final: ['I’ve told you what it’s worth. {price}, or good evening.'],
    above: ['That’s more than I asked. Are you sure? Thank you.'],
  },
  hustler: {
    accept: ['Pleasure doing business. No refunds.', 'Sold. You’ve stolen it, honestly.'],
    counter: ['You’re killing me. {price}, and that’s me losing money.', '{price}. I’ve got a fella coming at six with cash.'],
    refuse: ['Are you joking? Somebody hold me back.', 'Insulting. Absolutely insulting.'],
    final: ['That’s it, we’re done haggling. {price} or walk.'],
    above: ['Generous. I like you.'],
  },
  hardup: {
    accept: ['Oh. Yes. Yes, all right. Thank you.', 'That would help. Thank you.'],
    counter: ['Could you manage {price}? I’m sorry, it’s just...', 'I really need {price}. I’m sorry to haggle.'],
    refuse: ['I can’t. I’m sorry. I need more than that.', 'Please. That won’t even cover the rent.'],
    final: ['I can’t go lower than {price}. I just can’t.'],
    above: ['That’s more than I asked. I... thank you. You don’t know what this means.'],
  },
} as const;
const line = (kind: SellerKind, key: keyof (typeof LINES)['keeper'], price: number, serial: number) => {
  const options = LINES[kind][key];
  return options[(serial + price) % options.length].replace('{price}', money(price));
};
/** Offers move in $25 steps. A firm seller still sells at the asking price. */
export function respondToOffer(listing: ClassifiedListing, offer: number): DealResponse {
  const seller = sellerProfile(listing.seller)!, kind = seller.kind;
  const amount = roundTo(clamp(offer, 25, CLASSIFIED_LIMITS.price), 25);
  const floor = listing.exposed ? listing.bottom : listing.floor;
  if (amount >= listing.asking) return { outcome: 'accept', asking: listing.asking, patience: listing.patience, price: amount,
    line: line(kind, amount > listing.asking ? 'above' : 'accept', amount, listing.serial) };
  if (listing.patience <= 0) return { outcome: 'final', asking: listing.asking, patience: 0, price: listing.asking, line: line(kind, 'final', listing.asking, listing.serial) };
  if (amount >= floor) {
    const keep = kind === 'keeper' ? .55 : kind === 'hustler' ? listing.exposed ? .35 : .62 : .4;
    const counter = Math.max(amount, roundTo(amount + (listing.asking - amount) * keep, 25));
    if (counter - amount <= (kind === 'hardup' ? 75 : 25)) return { outcome: 'accept', asking: amount, patience: listing.patience, price: amount, line: line(kind, 'accept', amount, listing.serial) };
    const patience = listing.patience - 1;
    return { outcome: patience <= 0 ? 'final' : 'counter', asking: counter, patience, price: counter,
      line: line(kind, patience <= 0 ? 'final' : 'counter', counter, listing.serial) };
  }
  const patience = Math.max(0, listing.patience - (amount < floor * .8 ? 2 : 1));
  return { outcome: patience <= 0 ? 'final' : 'refuse', asking: listing.asking, patience, price: listing.asking,
    line: patience <= 0 ? line(kind, 'final', listing.asking, listing.serial) : line(kind, 'refuse', amount, listing.serial) };
}

/** Putting a caught lie to a hustler. Two lies, or a flood, and he wants the car gone. */
export const LIE_NAMES: Readonly<Record<Lie, string>> = {
  clocked: 'The odometer has been wound back', owners: 'It isn’t a one-owner car, and it isn’t his',
  accident: 'It has been in a crash and filled', flood: 'It has been under water', fleet: 'It’s an ex-rental',
  badge: 'The trim badges are fake',
};
const LIE_CUT: Readonly<Record<Lie, number>> = { clocked: .12, owners: .05, accident: .12, flood: .25, fleet: .08, badge: .15 };
const CONFESSIONS: Readonly<Record<Lie, string>> = {
  clocked: 'Clocked? Says who? ...All right. All right. Keep your voice down.',
  owners: 'So I’m selling it for a friend. Friends are allowed cars.',
  accident: 'Every car’s been kissed. Fine. A little filler never killed anybody.',
  flood: 'It was one storm. It dried out. ...Make me an offer before I change my mind.',
  fleet: 'Rental cars get serviced more than yours ever will.',
  badge: 'Badges are badges. Who’s going to check? Apart from you, apparently.',
};
export function confront(listing: ClassifiedListing, lie: Lie): { asking: number; exposed: boolean; patience: number; line: string } {
  const exposed = listing.exposed || lie === 'flood' || listing.confronted.length + 1 >= 2;
  const floor = exposed ? listing.bottom : listing.floor;
  const cut = Math.round(listing.asking * LIE_CUT[lie] / 25) * 25;
  const asking = Math.max(floor + 25, sellerPrice(listing.asking - cut, 'hustler'));
  return { asking: Math.min(listing.asking, asking), exposed, patience: Math.min(6, listing.patience + 1),
    line: `${CONFESSIONS[lie]}${exposed ? ` ${money(Math.min(listing.asking, asking))}, and take it away tonight.` : ` Call it ${money(Math.min(listing.asking, asking))}.`}` };
}
export const reportReward = (listing: ClassifiedListing) => Math.min(300, 150 + 50 * caughtLies(listing).length);

// ─── Private buyers, collectors and the dealer ────────────────────────────────────────────
const BUYERS = ['a night-shift nurse from Low Ward', 'a Breakwater crane driver', 'a young couple off Weir Street', 'a student from the Polytechnic',
  'a taxi driver looking for a spare', 'a father of three from Switchyard', 'a Crown Hill dentist', 'a Latchford farmer', 'a removals man from the quay',
  'a retired harbour pilot', 'a music teacher', 'a mechanic who restores them'];
const COLLECTORS = ['a collector of factory trims (Box 114)', 'the Vesper Bay Motor Club secretary', 'a Crown Hill collector who restores them', 'a private museum in Latchford'];
export function wantedNotice(edition: number): WantedNotice {
  const rng = streetRoller(stableHash(`wanted|${edition}`));
  const pool = CLASSIFIED_MODELS.filter(model => model.category !== 'van' && !regionalOnly(model) || model.category === 'sports');
  const model = pool[Math.floor(rng() * pool.length)];
  let pkg: FactoryPackage | null = rng() < .75 ? FACTORY_PACKAGE_IDS[Math.floor(rng() * FACTORY_PACKAGE_IDS.length)] : null;
  if (pkg === 'coachman' && !TWO_TONE_BODIES.has(model.visual.body)) pkg = 'nightline';
  return { modelId: model.id, pkg, premium: Math.round((.18 + rng() * .17) * 100) / 100, box: 100 + Math.floor(rng() * 400) };
}
/** One private buyer's offer for an advertised car, or none if nobody calls. */
export function buyerOffer(value: number, asking: number, matchesWanted: boolean, hasPackage: boolean, roll: () => number):
  { buyer: string; amount: number; collector: boolean } | null {
  const ratio = asking / Math.max(1, value);
  const collector = matchesWanted || hasPackage && roll() < .35;
  const interest = collector ? (ratio <= 1.35 ? .95 : .3) : ratio <= .95 ? 1 : ratio <= 1.05 ? .75 : ratio <= 1.15 ? .42 : ratio <= 1.3 ? .14 : .03;
  if (roll() > interest) return null;
  const top = collector ? value * (matchesWanted ? 1.12 + roll() * .22 : 1.04 + roll() * .14) : value * (.84 + roll() * .18);
  const amount = Math.max(25, Math.min(asking, Math.round(top / 25) * 25));
  const names = collector ? COLLECTORS : BUYERS;
  return { buyer: names[Math.floor(roll() * names.length)], amount, collector };
}
export const dealerOffer = (value: number) => Math.max(25, Math.round(value * CLASSIFIED_FEES.dealer / 25) * 25);
