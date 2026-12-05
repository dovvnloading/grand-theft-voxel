import { vehicleDefinition } from '../vehicle-catalog';
import { freshWorkshop, isWorkshopModel, WORKSHOP_GROUPS, WORKSHOP_LIMITS, WORKSHOP_LOCATION, WORKSHOP_PAINTS,
  WORKSHOP_PARTS, WORKSHOP_STOCK, type PersonalCar, type VehicleBuild, type WorkshopState } from '../workshop';
import type { VehicleSnapshot } from './types';

type Fail = (message: string) => never;
function object(value: unknown, label: string, fail: Fail): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail(`${label} must be an object.`);
  return value as Record<string, unknown>;
}
function keys(source: Record<string, unknown>, allowed: readonly string[], label: string, fail: Fail): void {
  if (Object.keys(source).some(key => !allowed.includes(key))) fail(`${label} has unknown fields.`);
}
function integer(value: unknown, low: number, high: number, label: string, fail: Fail): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < low || value > high) return fail(`${label} is out of range.`);
  return value;
}
export function readVehicleBuild(value: unknown, modelId: string, id: string, color: number, fail: Fail): VehicleBuild | undefined {
  if (value === undefined) {
    if (id.startsWith('personal-')) fail('A personal vehicle is missing its workshop configuration.');
    return;
  }
  const source = object(value, 'Vehicle workshop configuration', fail), model = vehicleDefinition(modelId);
  keys(source, ['version', 'originalColor', 'appearanceSeed', 'engine', 'handling', 'brakes', 'body', 'paint', 'owned'], 'Vehicle workshop configuration', fail);
  if (!/^personal-[1-9]\d{0,6}$/.test(id) || !model || !isWorkshopModel(model)) fail('Workshop configuration requires a registered ordinary road car.');
  if (source.version !== 1) fail('Unknown workshop configuration version.');
  const originalColor = integer(source.originalColor, 0, 0xffffff, 'Original vehicle paint', fail);
  const appearanceSeed = source.appearanceSeed === undefined ? undefined
    : integer(source.appearanceSeed, 0, 0xffffffff, 'Original vehicle appearance', fail);
  const paint = typeof source.paint === 'string' ? source.paint : fail('Unknown workshop finish.');
  const finish = WORKSHOP_PAINTS.find(item => item.id === paint);
  if (paint !== 'original' && !finish) fail('Unknown workshop finish.');
  if (color !== (finish?.color ?? originalColor)) fail('Vehicle paint disagrees with its workshop finish.');
  if (!Array.isArray(source.owned) || source.owned.length > WORKSHOP_PARTS.filter(part => part.price > 0).length
    || source.owned.some(id => typeof id !== 'string' || !WORKSHOP_PARTS.some(part => part.id === id && part.price > 0))
    || new Set(source.owned).size !== source.owned.length) fail('Unknown or duplicate owned workshop part.');
  const owned = [...source.owned as string[]];
  for (const group of WORKSHOP_GROUPS) {
    const part = WORKSHOP_PARTS.find(part => part.group === group && part.value === source[group]);
    if (!part || part.price > 0 && !owned.includes(part.id)) fail('A fitted workshop part has no matching purchase.');
  }
  return { version: 1, originalColor, ...(appearanceSeed === undefined ? {} : { appearanceSeed }),
    paint, owned, engine: source.engine as VehicleBuild['engine'],
    handling: source.handling as VehicleBuild['handling'], brakes: source.brakes as VehicleBuild['brakes'], body: source.body as VehicleBuild['body'] };
}

/** Missing state is a legacy checkpoint; explicit records are bounded and fail closed. */
export function readWorkshop(value: unknown,
  readVehicle: (value: unknown, label: string, minimumHealth: number) => VehicleSnapshot, fail: Fail): WorkshopState {
  if (value === undefined) return freshWorkshop();
  const source = object(value, 'Personal garage', fail);
  keys(source, ['version', 'slots', 'serial', 'revision', 'cars'], 'Personal garage', fail);
  if (source.version !== 1) fail('Unknown personal garage version.');
  const slots = integer(source.slots, WORKSHOP_LIMITS.initialSlots, WORKSHOP_LIMITS.maxSlots, 'Personal garage capacity', fail);
  const serial = integer(source.serial, 0, WORKSHOP_LIMITS.maxSerial, 'Personal garage registration count', fail);
  const revision = integer(source.revision, 0, 1_000_000_000, 'Personal garage revision', fail);
  if (!Array.isArray(source.cars) || source.cars.length > slots || source.cars.length > serial) fail('Personal garage exceeds its collection capacity.');
  const seen = new Set<string>();
  const cars: PersonalCar[] = (source.cars as unknown[]).map((value, index) => {
    const record = object(value, 'Personal car', fail);
    keys(record, ['id', 'status', 'acquired', 'vehicle'], 'Personal car', fail);
    const id = record.id;
    if (typeof id !== 'string' || !/^personal-[1-9]\d{0,6}$/.test(id)
      || Number(id.slice(9)) > serial || seen.has(id)) return fail('A personal registration is missing or duplicated.');
    seen.add(id);
    if (record.status !== 'stored' && record.status !== 'out') return fail('Unknown personal car location.');
    if (record.acquired !== 'registered' && record.acquired !== 'purchased' && record.acquired !== 'classified') return fail('Unknown personal car acquisition.');
    const vehicle = readVehicle(record.vehicle, `Personal car ${index + 1}`, 0);
    if (vehicle.id !== id || !vehicle.workshop || vehicle.flight || vehicle.marine) fail('A personal car does not match its registration.');
    const model = vehicleDefinition(vehicle.modelId!)!;
    if (!isWorkshopModel(model)) fail('The personal garage contains an unsupported vehicle.');
    if (record.acquired === 'purchased' && (!WORKSHOP_STOCK.some(item => item.modelId === model.id)
      || vehicle.workshop!.originalColor !== model.spec.color || vehicle.workshop!.appearanceSeed !== undefined))
      fail('A purchased car does not match Bell Auto stock.');
    if (record.status === 'stored' && (vehicle.x !== WORKSHOP_LOCATION.bay.x || vehicle.z !== WORKSHOP_LOCATION.bay.z
      || vehicle.heading !== WORKSHOP_LOCATION.heading || vehicle.damage?.burning || (vehicle.damage?.heat ?? 0) >= .65))
      fail('A stored personal car has an unsafe or inconsistent storage position.');
    return { id, status: record.status, acquired: record.acquired, vehicle };
  });
  return { version: 1, slots, serial, revision, cars };
}

export function validateWorkshopOwnership(workshop: WorkshopState, identities: Map<string, VehicleSnapshot>,
  garages: readonly VehicleSnapshot[], sameVehicle: (a: VehicleSnapshot, b: VehicleSnapshot) => boolean, fail: Fail): void {
  const records = new Map(workshop.cars.map(record => [record.id, record]));
  for (const car of [...identities.values(), ...garages]) {
    if (car.id.startsWith('personal-') && !records.has(car.id)) fail('A personal car has no ownership record.');
    if (car.workshop && !records.has(car.id)) fail('Workshop parts have no personal ownership record.');
  }
  for (const record of workshop.cars) {
    const street = identities.get(record.id), homes = garages.filter(car => car.id === record.id), home = homes[0];
    if (homes.length > 1) fail('The same personal car appears in two garages.');
    if (record.status === 'stored') {
      if (street || home) fail('A stored personal car also appears outside the workshop.');
      continue;
    }
    if (home) {
      if (street || !sameVehicle(home, record.vehicle)) fail('The home garage and personal collection disagree.');
    } else {
      if (street && !sameVehicle(street, record.vehicle)) fail('The street car and personal collection disagree.');
      identities.set(record.id, record.vehicle);
    }
  }
}
