import type { VehicleSnapshot, VehicleSpec } from './core/types';
import type { VehicleDefinition } from './vehicle-types';

/** A personal car owns its parts. Stock and previously bought parts refit free. */
export interface VehicleBuild {
  version: 1;
  originalColor: number;
  /** Retains a registered street car's original trim and accessories after its identity changes. */
  appearanceSeed?: number;
  engine: 'stock' | 'torque' | 'longleg';
  handling: 'stock' | 'grip' | 'drift';
  brakes: 'stock' | 'ventilated';
  body: 'stock' | 'reinforced' | 'lightweight';
  paint: string;
  owned: string[];
}
export type WorkshopPartGroup = 'engine' | 'handling' | 'brakes' | 'body';
export interface WorkshopPart {
  id: string; group: WorkshopPartGroup; value: string; name: string; price: number;
  description: string;
  effects: Partial<Record<'acceleration' | 'topSpeed' | 'grip' | 'turnRate' | 'brakeForce' | 'mass' | 'damageResistance', number>>;
}
export interface PersonalCar {
  id: string; status: 'stored' | 'out';
  /** Registered street cars carry a Bell Auto slip; purchased and classified cars carry a log book and can be sold on. */
  acquired: 'registered' | 'purchased' | 'classified'; vehicle: VehicleSnapshot;
}
export interface WorkshopState {
  version: 1; slots: number; serial: number; revision: number; cars: PersonalCar[];
}
export type WorkshopAction =
  | { kind: 'register' }
  | { kind: 'buy'; modelId: string }
  | { kind: 'slot' }
  | { kind: 'store' | 'retrieve' | 'recover' | 'repair' | 'release'; id: string }
  | { kind: 'paint'; id: string; paintId: string }
  | { kind: 'fit'; id: string; partId: string };
export interface WorkshopQuote { ok: boolean; message: string; cost: number }

export const WORKSHOP_LOCATION = Object.freeze({
  name: 'Bell Auto · Personal garage',
  counter: Object.freeze({ x: -100.5, z: 59.2 }),
  bay: Object.freeze({ x: -109, z: 64.5 }),
  heading: Math.PI,
});
export const WORKSHOP_LIMITS = Object.freeze({ initialSlots: 2, maxSlots: 6, registration: 150, maxSerial: 1_000_000 });
export const WORKSHOP_ORIGINAL_PAINT_PRICE = 75;
export const WORKSHOP_STOCK = Object.freeze([
  { modelId: 'aster-hatch', price: 950, pitch: 'A nimble first keeper. Easy to place, cheap to look after.' },
  { modelId: 'crown-regent', price: 1850, pitch: 'Four seats and an unhurried ride. A car for the long way home.' },
  { modelId: 'meridian-touring', price: 2600, pitch: 'A sure-footed estate with room for the people who matter.' },
  { modelId: 'union-panel', price: 2200, pitch: 'The working van. Carry the load and keep something for yourself.' },
  { modelId: 'vandal-sport', price: 3650, pitch: 'A lively coupe that rewards a measured right foot.' },
  { modelId: 'kestrel-rs', price: 6200, pitch: 'A light, rare sports car. Fast enough to deserve your attention.' },
]);
export const WORKSHOP_PAINTS = Object.freeze([
  { id: 'chalk', name: 'Porcelain', tone: 'Warm ivory', color: 0xded9c6, price: 125 },
  { id: 'ink', name: 'Night Ink', tone: 'Blue-black', color: 0x263238, price: 125 },
  { id: 'silver', name: 'Pewter', tone: 'Cool silver-grey', color: 0x9ea7a5, price: 125 },
  { id: 'oxblood', name: 'Oxblood', tone: 'Deep brown-red', color: 0x813f43, price: 175 },
  { id: 'ochre', name: 'Worklight Ochre', tone: 'Warm yellow-brown', color: 0xd4a052, price: 175 },
  { id: 'harbor', name: 'Harbor Teal', tone: 'Muted blue-green', color: 0x4e8985, price: 175 },
  { id: 'moss', name: 'County Moss', tone: 'Olive green', color: 0x697852, price: 175 },
  { id: 'navy', name: 'Midnight Blue', tone: 'Deep blue', color: 0x3e526e, price: 175 },
  { id: 'copper', name: 'Burnished Copper', tone: 'Copper brown', color: 0xb6754d, price: 225 },
  { id: 'plum', name: 'Blackglass Plum', tone: 'Dark violet', color: 0x70536f, price: 225 },
  { id: 'seafoam', name: 'Saltwater Mint', tone: 'Pale mint green', color: 0x8db8a6, price: 225 },
  { id: 'red', name: 'Signal Red', tone: 'Brick red', color: 0xb44c3f, price: 225 },
]);
export const WORKSHOP_PARTS: readonly WorkshopPart[] = Object.freeze([
  { id: 'engine-stock', group: 'engine', value: 'stock', name: 'Factory gearing', price: 0,
    description: 'The original balance of pull and cruising speed.', effects: {} },
  { id: 'engine-torque', group: 'engine', value: 'torque', name: 'Short-ratio gearing', price: 450,
    description: '12% stronger acceleration; 6% lower top speed. Pull out of slow corners.', effects: { acceleration: 1.12, topSpeed: .94 } },
  { id: 'engine-longleg', group: 'engine', value: 'longleg', name: 'Long-leg gearing', price: 550,
    description: '8% more top speed; 8% softer acceleration. Give it a long straight.', effects: { acceleration: .92, topSpeed: 1.08 } },
  { id: 'handling-stock', group: 'handling', value: 'stock', name: 'Factory suspension', price: 0,
    description: 'Keep the chassis character its makers intended.', effects: {} },
  { id: 'handling-grip', group: 'handling', value: 'grip', name: 'Touring grip', price: 380,
    description: '15% more tire grip; 7% calmer steering. A settled road car.', effects: { grip: 1.15, turnRate: .93 } },
  { id: 'handling-drift', group: 'handling', value: 'drift', name: 'Loose-tail setup', price: 380,
    description: '16% less grip; 10% quicker steering. Easier rotation demands countersteer.', effects: { grip: .84, turnRate: 1.10 } },
  { id: 'brakes-stock', group: 'brakes', value: 'stock', name: 'Factory brakes', price: 0,
    description: 'Original brake response and unsprung weight.', effects: {} },
  { id: 'brakes-ventilated', group: 'brakes', value: 'ventilated', name: 'Vented brake kit', price: 320,
    description: '18% stronger braking; added hardware costs 2% acceleration and adds 3% mass.', effects: { brakeForce: 1.18, acceleration: .98, mass: 1.03 } },
  { id: 'body-stock', group: 'body', value: 'stock', name: 'Factory shell', price: 0,
    description: 'Original weight and crash resistance.', effects: {} },
  { id: 'body-reinforced', group: 'body', value: 'reinforced', name: 'Reinforced shell', price: 650,
    description: '25% more damage resistance; 12% heavier, 8% slower acceleration and 4% slower steering.',
    effects: { damageResistance: 1.25, mass: 1.12, acceleration: .92, turnRate: .96 } },
  { id: 'body-lightweight', group: 'body', value: 'lightweight', name: 'Lightweight panels', price: 650,
    description: '12% lighter, 7% stronger acceleration and 3% quicker steering; 18% less damage resistance.',
    effects: { damageResistance: .82, mass: .88, acceleration: 1.07, turnRate: 1.03 } },
]);
export const WORKSHOP_GROUPS: readonly WorkshopPartGroup[] = ['engine', 'handling', 'brakes', 'body'];
export const freshWorkshop = (): WorkshopState => ({ version: 1, slots: WORKSHOP_LIMITS.initialSlots, serial: 0, revision: 0, cars: [] });
export const freshVehicleBuild = (originalColor: number, appearanceSeed?: number): VehicleBuild => ({
  version: 1, originalColor, engine: 'stock', handling: 'stock', brakes: 'stock', body: 'stock', paint: 'original', owned: [],
  ...(appearanceSeed === undefined ? {} : { appearanceSeed }),
});
export const slotPrice = (slots: number): number => [0, 0, 600, 850, 1100, 1400][slots] ?? 0;
export const recoveryPrice = (car: Pick<VehicleSnapshot, 'health' | 'damage'>): number => car.health <= 0 || car.damage?.exploded ? 350 : 175;
export function repairPrice(car: Pick<VehicleSnapshot, 'health' | 'damage'>): number {
  const d = car.damage;
  const wheels = d?.wheels?.reduce((sum, wheel) => sum + (wheel.blown || wheel.rubber < .5 ? 30 : wheel.punctured ? 15 : 0), 0) ?? 0;
  const lamps = d?.lamps ? Object.values(d.lamps).filter(value => value < .98).length * 8 : 0;
  return Math.min(650, Math.ceil(35 + (100 - car.health) * 3.5 + wheels + lamps + (d?.exploded ? 120 : 0)));
}
export function isWorkshopModel(model: VehicleDefinition): boolean {
  const roadBody = ['hatchback', 'sedan', 'wagon', 'coupe', 'fastback', 'convertible', 'pickup', 'suv', 'van', 'minibus'];
  const ambient = model.availability.trafficWeight > 0 || model.availability.parkedWeight > 0
    || Object.values(model.availability.regional ?? {}).some(pool => pool.traffic > 0 || pool.parked > 0);
  return ambient && roadBody.includes(model.visual.body) && model.visual.livery === 'none'
    && !model.availability.emergency && model.spec.width <= 3 && model.spec.length <= 7;
}
export function buildWithPart(build: VehicleBuild, partId: string): VehicleBuild {
  const part = WORKSHOP_PARTS.find(candidate => candidate.id === partId);
  if (!part) return structuredClone(build);
  return { ...build, [part.group]: part.value, owned: [...build.owned] };
}
export function workshopMultipliers(build?: VehicleBuild): Required<WorkshopPart['effects']> {
  const result = { acceleration: 1, topSpeed: 1, grip: 1, turnRate: 1, brakeForce: 1, mass: 1, damageResistance: 1 };
  if (!build) return result;
  for (const group of WORKSHOP_GROUPS) {
    const part = WORKSHOP_PARTS.find(candidate => candidate.group === group && candidate.value === build[group]);
    if (part) for (const [key, value] of Object.entries(part.effects)) result[key as keyof typeof result] *= value;
  }
  return result;
}

/** Legal combinations are cached by model and package, never by a mutable car. */
const specifications = new WeakMap<VehicleSpec, Map<string, VehicleSpec>>();
export function applyVehicleBuild(spec: VehicleSpec, build?: VehicleBuild): VehicleSpec {
  if (!build || WORKSHOP_GROUPS.every(group => build[group] === 'stock')) return spec;
  const key = WORKSHOP_GROUPS.map(group => build[group]).join(':');
  let models = specifications.get(spec);
  if (!models) { models = new Map(); specifications.set(spec, models); }
  const cached = models.get(key); if (cached) return cached;
  const factors = workshopMultipliers(build), result = { ...spec };
  for (const field of ['acceleration', 'topSpeed', 'grip', 'turnRate', 'brakeForce', 'mass'] as const) result[field] *= factors[field];
  const frozen = Object.freeze(result); models.set(key, frozen); return frozen;
}
