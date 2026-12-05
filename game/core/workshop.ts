import { pagerHeldPrice } from './pager-sources';
import { resolveVehicleModel, vehicleDefinition } from '../vehicle-catalog';
import { vehicleAppearanceSeed } from '../vehicle-paint';
import { buildWithPart, freshVehicleBuild, isWorkshopModel, recoveryPrice, repairPrice, slotPrice,
  WORKSHOP_LIMITS, WORKSHOP_LOCATION, WORKSHOP_ORIGINAL_PAINT_PRICE, WORKSHOP_PAINTS, WORKSHOP_PARTS, WORKSHOP_STOCK,
  type PersonalCar, type WorkshopAction, type WorkshopQuote } from '../workshop';
import { betweenJobs } from './safehouse';
import { crimePlayerBusy } from './city-crime';
import { cityCanStart } from './city-life';
import { clearFootSegment } from './foot-navigation';
import { isCountyFleetCar } from './county-vehicles';
import { createVehicleDamage, ensureVehicleDamage, repairVehicleDamage, vehicleNeedsRepair } from './vehicle-damage';
import type { GameState, Vec2, VehicleSnapshot, VehicleState, WorldDefinition } from './types';

export type { WorkshopAction, WorkshopQuote } from '../workshop';
export interface WorkshopHooks {
  snapshot(car: VehicleState): VehicleSnapshot;
  /** Null means no vehicle was created and no existing vehicle was removed. */
  spawn(snapshot: VehicleSnapshot): VehicleState | null;
  canPlace(snapshot: VehicleSnapshot): boolean;
  remove(id: string): void;
  capture(): void;
}
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const money = (value: number) => '$' + value.toLocaleString('en-US');
const refuse = (message: string, cost = 0): WorkshopQuote => ({ ok: false, message, cost });
const accept = (cost = 0, message = ''): WorkshopQuote => ({ ok: true, message, cost });
const stopped = (car: VehicleState) => Math.hypot(car.vx, car.vz) < .65 && Math.abs(car.speed) < .65;
const cool = (car: Pick<VehicleSnapshot, 'damage'>) => !car.damage?.burning && (car.damage?.heat ?? 0) < .65;
const liveCar = (s: GameState, id: string) => s.vehicles.find(car => car.id === id);
export function personalCarIds(s: GameState): Set<string> { return new Set(s.workshop.cars.map(car => car.id)); }
export function workshopCar(s: GameState, record: PersonalCar): VehicleSnapshot | VehicleState {
  return s.safehouse.garage?.id === record.id ? s.safehouse.garage
    : s.crownAccess?.stored?.id === record.id ? s.crownAccess.stored : liveCar(s, record.id) ?? record.vehicle;
}

/** Checkpoint snapshots refresh the ledger without healing a car or copying its identity. */
export function syncWorkshop(s: GameState, snapshot: WorkshopHooks['snapshot']): void {
  for (const record of s.workshop.cars) {
    if (record.status !== 'out') continue;
    if (s.safehouse.garage?.id === record.id) record.vehicle = structuredClone(s.safehouse.garage);
    else if (s.crownAccess?.stored?.id === record.id) record.vehicle = structuredClone(s.crownAccess.stored);
    else { const car = liveCar(s, record.id); if (car) record.vehicle = snapshot(car); }
  }
}

export function workshopSafety(s: GameState): { ok: boolean; message: string } {
  if (s.yard || s.recoveryTimer > 0 || s.player.health <= 0) return refuse('The workshop is unavailable during recovery.');
  if (s.safehouse.inside || s.venue || s.rail?.ride || s.lottery.vacation.trip || s.player.swimming)
    return refuse('Visit Bell Auto on the street to use your garage.');
  if (s.wanted.phase !== 'clear') return refuse('Lose the pursuit before visiting Bell Auto. Paint and registration do not clear police attention.');
  if (!betweenJobs(s) || !cityCanStart(s) || crimePlayerBusy(s)
    || s.highWater && s.highWater.beat !== 'done' || s.regional?.storm || s.regional?.finale
    || s.crownAccess?.ticket || s.crownAccess?.kian === 'work')
    return refuse('Finish or leave the current assignment before using the workshop.');
  if (s.disturbance.call) return refuse('Wait for the outstanding witness report to resolve before using the workshop.');
  if (s.combat.projectiles.length || s.arsenal.flights.length
    || s.combat.statuses.some(status => status.targetId === 'player' && status.remaining > 0)
    || s.combat.hazards.some(hazard => hazard.kind === 'fire' && gap(hazard, s.player) < hazard.radius + 5)
    || s.peds.some(ped => ped.health > 0 && !['worker', 'incident-local'].includes(ped.role)
      && ['chase', 'windup'].includes(ped.mode) && gap(ped, s.player) < 24)
    || s.vehicles.some(car => car.damage?.burning && gap(car, s.player) < 12))
    return refuse('Let the immediate danger pass before opening the workshop.');
  return accept();
}

/** Safe personal-car travel may save from the opening job onward, on foot or driving. */
export function workshopTravelReady(s: GameState): boolean { return workshopSafety(s).ok; }

export function workshopAccess(s: GameState, w: WorldDefinition): { ok: boolean; message: string } {
  const safety = workshopSafety(s); if (!safety.ok) return safety;
  if (s.player.vehicleId) return refuse('Step out and visit the service desk at Bell Auto to make a purchase or change a car.');
  if (gap(s.player, WORKSHOP_LOCATION.counter) > 2.8 || !clearFootSegment(s.player, WORKSHOP_LOCATION.counter, w, .12))
    return refuse('Visit the brass service desk at Bell Auto to make a purchase or change a car.');
  return accept();
}

function attachedElsewhere(s: GameState, id: string): boolean {
  const other = s.protagonists.active === 'mara' ? 'kian' : 'mara';
  return s.protagonists.poses[other].vehicleId === id || s.peds.some(ped => ped.vehicleId === id);
}
function assignedVehicle(s: GameState, id: string): boolean {
  return id === s.story.ride || id === s.regional?.ride || id === s.highWater?.ride
    || s.highWater?.beat !== 'done' && id === s.highWater?.presentCar?.id
    || id === s.sideJob.carId || id === s.city.active?.vehicleId || id === s.businesses.active?.vehicleId
    || id === s.businesses.active?.serviceVehicleId || id === s.county.work?.vehicleId
    || !!s.rare.active?.vehicles.includes(id);
}
export function workshopRegistrationReason(s: GameState, car: VehicleState | undefined): string | null {
  if (!car) return 'Bring an ordinary road car to the service apron first.';
  if (s.workshop.cars.some(record => record.id === car.id)) return 'This car is already in your personal collection.';
  if (!isWorkshopModel(resolveVehicleModel(car))) return 'Bell Auto registers ordinary cars, estates, pickups and vans. Special-service vehicles keep their own arrangements.';
  const ordinaryId = /^(traffic-\d+|city-parked-\d+|parked-coupe|parked-van|starter)$/.test(car.id) || isCountyFleetCar(car.id);
  if (!ordinaryId || assignedVehicle(s, car.id) || car.role === 'mission' || car.role === 'police' || car.role === 'marine-police'
    || s.lottery.ownedCars.includes(car.id) || s.rare.vehicles.some(vehicle => vehicle.id === car.id)
    || car.id === s.story.ride || car.id === s.regional?.ride || car.id === s.sideJob.carId
    || car.id === s.city.active?.vehicleId || car.id === s.businesses.active?.vehicleId
    || car.id === s.county.work?.vehicleId)
    return 'This vehicle belongs to an assignment, event or another ownership record.';
  if (attachedElsewhere(s, car.id) || car.driver !== null && car.driver !== 'player') return 'The car must be free of other drivers and passengers.';
  if (!stopped(car) || gap(car, WORKSHOP_LOCATION.bay) > 7) return 'Park the car fully on the marked service apron.';
  if (car.health <= 0 || car.damage?.exploded) return 'Only a running car can enter the collection. Repair it before registration.';
  if (!cool(car)) return 'Put out the fire and let the engine cool before registration.';
  return null;
}
/** An unattended car on the actual apron can be registered from the counter. */
export function workshopRegistrationVehicle(s: GameState): VehicleState | undefined {
  if (s.player.vehicleId) return liveCar(s, s.player.vehicleId);
  const nearby = s.vehicles.filter(car => gap(car, WORKSHOP_LOCATION.bay) <= 7)
    .sort((a, b) => gap(a, WORKSHOP_LOCATION.bay) - gap(b, WORKSHOP_LOCATION.bay));
  return nearby.find(car => !workshopRegistrationReason(s, car)) ?? nearby[0];
}
function serviceReason(s: GameState, record: PersonalCar): string | null {
  if (assignedVehicle(s, record.id)) return 'This car is assigned to a story or work order. Finish that handoff before workshop service.';
  if (record.status === 'stored') return null;
  const car = liveCar(s, record.id);
  if (!car || gap(car, WORKSHOP_LOCATION.bay) > 7 || !stopped(car)) return 'Bring this car to the service apron, or recover it into storage first.';
  if (attachedElsewhere(s, record.id) || car.driver !== null && car.driver !== 'player') return 'The car must be free of other drivers and passengers.';
  if (!cool(car)) return 'Put out the fire and let the engine cool before service.';
  return null;
}

/** Quotes are read-only. Transactions obtain a fresh quote immediately before committing. */
export function quoteWorkshop(s: GameState, w: WorldDefinition, action: WorkshopAction): WorkshopQuote {
  const record = 'id' in action ? s.workshop.cars.find(car => car.id === action.id) : undefined;
  const car = record ? workshopCar(s, record) : undefined;
  const part = action.kind === 'fit' ? WORKSHOP_PARTS.find(item => item.id === action.partId) : undefined;
  const paint = action.kind === 'paint' ? WORKSHOP_PAINTS.find(item => item.id === action.paintId) : undefined;
  const stock = action.kind === 'buy' ? WORKSHOP_STOCK.find(item => item.modelId === action.modelId) : undefined;
  const cost = action.kind === 'register' ? WORKSHOP_LIMITS.registration : action.kind === 'buy' ? stock?.price ?? 0
    : action.kind === 'slot' ? slotPrice(s.workshop.slots) : action.kind === 'repair' && car ? repairPrice(car)
    : action.kind === 'recover' && car ? recoveryPrice(car) : action.kind === 'paint' ? paint?.price ?? WORKSHOP_ORIGINAL_PAINT_PRICE
    : action.kind === 'fit' && part ? car?.workshop?.owned.includes(part.id) ? 0 : pagerHeldPrice(s, action.id, part.id) ?? part.price : 0;
  const access = workshopAccess(s, w); if (!access.ok) return refuse(access.message, cost);
  if (!Number.isSafeInteger(s.player.cash) || s.player.cash < 0) return refuse('Your cash balance is unavailable.', cost);
  if (s.player.cash < cost) return refuse(`You need ${money(cost - s.player.cash)} more for this work.`, cost);
  if (action.kind === 'slot') return s.workshop.slots >= WORKSHOP_LIMITS.maxSlots
    ? refuse('All six collection bays are already yours.', cost) : accept(cost);
  if (action.kind === 'register' || action.kind === 'buy') {
    if (s.workshop.cars.length >= s.workshop.slots) return refuse('Your collection is full. Purchase another bay before adding a car.', cost);
    if (s.workshop.serial >= WORKSHOP_LIMITS.maxSerial) return refuse('The collection ledger cannot issue another registration.', cost);
    if (action.kind === 'buy') return stock && isWorkshopModel(vehicleDefinition(stock.modelId)!) ? accept(cost) : refuse('Choose a car from Bell Auto’s used-car list.');
    const reason = workshopRegistrationReason(s, workshopRegistrationVehicle(s));
    return reason ? refuse(reason, cost) : accept(cost);
  }
  if (!record || !car || !car.workshop) return refuse('Choose a car from your personal collection.', cost);
  if (action.kind === 'release') {
    if (record.status !== 'stored') return refuse('Store this car at Bell Auto before releasing its registration.');
    if (assignedVehicle(s, record.id)) return refuse('This car is assigned to a story or work order. Finish that handoff before releasing it.');
    return accept(0, 'Release this car and every part bought for it. There is no refund.');
  }
  if (action.kind === 'retrieve') {
    if (record.status !== 'stored') return refuse('This car is already out. Its location is shown in the collection.', cost);
    if (s.player.vehicleId) return refuse('Step out and visit the service desk before collecting another car.', cost);
    if (car.health <= 0 || car.damage?.exploded || !cool(car)) return refuse('Repair this car before collecting it.', cost);
    return accept(cost);
  }
  if (action.kind === 'recover') {
    if (record.status === 'stored') return refuse('This car is already stored safely.', cost);
    const live = liveCar(s, record.id);
    if (assignedVehicle(s, record.id)) return refuse('This car is assigned to a story or work order. Finish that handoff before recovery.', cost);
    if (s.player.vehicleId === record.id || attachedElsewhere(s, record.id) || live && (live.driver !== null || !stopped(live)))
      return refuse('Recovery is for unattended, stopped cars. Leave this car safely first.', cost);
    if (!cool(car)) return refuse('The recovery crew waits until the fire is out and the engine has cooled.', cost);
    return accept(cost);
  }
  const reason = serviceReason(s, record); if (reason) return refuse(reason, cost);
  if (action.kind === 'store') return record.status === 'stored' ? refuse('This car is already in storage.', cost) : accept(cost);
  if (action.kind === 'repair') return vehicleNeedsRepair(car) ? accept(cost) : refuse('This car is sound. No repair is needed.', cost);
  if (car.health <= 0 || car.damage?.exploded) return refuse('Repair this car before fitting parts or painting it.', cost);
  if (action.kind === 'paint') {
    if (!paint && action.paintId !== 'original') return refuse('Choose a paint finish from the workshop palette.', cost);
    return car.workshop.paint === action.paintId ? refuse('This finish is already on the car.', cost) : accept(cost);
  }
  if (!part) return refuse('Choose a part from the workshop catalogue.', cost);
  return car.workshop[part.group] === part.value ? refuse('This part is already fitted.', cost) : accept(cost);
}

function nextIdentity(s: GameState): { id: string; serial: number } {
  let serial = s.workshop.serial + 1;
  while (serial <= WORKSHOP_LIMITS.maxSerial && (s.vehicles.some(car => car.id === `personal-${serial}`)
    || s.workshop.cars.some(car => car.id === `personal-${serial}`) || s.safehouse.garage?.id === `personal-${serial}`)) serial++;
  return { id: `personal-${serial}`, serial };
}
/** A private sale from the Evening Register. The physical car keeps its trim, paint, condition and dash reading. */
export function adoptClassifiedCar(s: GameState, car: VehicleState, snapshot: WorkshopHooks['snapshot']): string | null {
  if (s.workshop.cars.length >= s.workshop.slots || s.workshop.cars.some(record => record.id === car.id)) return null;
  const identity = nextIdentity(s);
  if (identity.serial > WORKSHOP_LIMITS.maxSerial) return null;
  const oldId = car.id, appearanceSeed = vehicleAppearanceSeed(car);
  car.id = identity.id; car.role = 'parked'; car.traffic = undefined;
  car.route = []; car.routeIndex = 0; car.siren = false;
  car.workshop = freshVehicleBuild(car.color, appearanceSeed);
  if (s.player.vehicleId === oldId) s.player.vehicleId = car.id;
  const pose = s.protagonists.poses[s.protagonists.active]; if (pose.vehicleId === oldId) pose.vehicleId = car.id;
  s.workshop.cars.push({ id: car.id, acquired: 'classified', status: 'out', vehicle: snapshot(car) });
  s.workshop.serial = identity.serial;
  s.workshop.revision = Math.min(1_000_000_000, s.workshop.revision + 1);
  return car.id;
}
/** Cash, ownership, presence and fitted parts commit together before the checkpoint. */
export function transaction(s: GameState, w: WorldDefinition, action: WorkshopAction, hooks: WorkshopHooks): WorkshopQuote {
  const quote = quoteWorkshop(s, w, action); if (!quote.ok) return quote;
  let message = '';
  if (action.kind === 'slot') {
    s.workshop.slots++;
    message = `Collection bay ${s.workshop.slots} reserved. ${money(quote.cost)} paid.`;
  } else if (action.kind === 'register' || action.kind === 'buy') {
    const identity = nextIdentity(s);
    if (identity.serial > WORKSHOP_LIMITS.maxSerial) return refuse('The collection ledger cannot issue another registration.', quote.cost);
    if (action.kind === 'register') {
      const car = workshopRegistrationVehicle(s)!, oldId = car.id, appearanceSeed = vehicleAppearanceSeed(car);
      car.id = identity.id; car.role = 'parked'; car.traffic = undefined;
      car.route = []; car.routeIndex = 0; car.siren = false;
      car.workshop = freshVehicleBuild(car.color, appearanceSeed);
      if (s.player.vehicleId === oldId) s.player.vehicleId = car.id;
      const pose = s.protagonists.poses[s.protagonists.active]; if (pose.vehicleId === oldId) pose.vehicleId = car.id;
      // The coach's parked-car bookmark is retention, not separate ownership.
      if (s.county.parked?.id === oldId) s.county.parked = hooks.snapshot(car);
      s.rare.wrecks = s.rare.wrecks.filter(wreck => wreck.id !== oldId);
      s.workshop.cars.push({ id: car.id, acquired: 'registered', status: 'out', vehicle: hooks.snapshot(car) });
      message = `${car.name} is yours to keep. ${money(quote.cost)} registration paid; its condition and mileage stay with it.`;
    } else {
      const model = vehicleDefinition(action.modelId)!;
      const vehicle: VehicleSnapshot = { id: identity.id, kind: model.kind, modelId: model.id,
        ...WORKSHOP_LOCATION.bay, heading: WORKSHOP_LOCATION.heading, health: 100, color: model.spec.color,
        damage: createVehicleDamage(100), workshop: freshVehicleBuild(model.spec.color) };
      s.workshop.cars.push({ id: identity.id, status: 'stored', acquired: 'purchased', vehicle });
      message = `${model.name} purchased for ${money(quote.cost)} and placed in your collection. Collect it when the apron is clear.`;
    }
    s.workshop.serial = identity.serial;
  } else {
    const record = s.workshop.cars.find(car => car.id === action.id)!;
    const live = liveCar(s, record.id);
    const source = live ? hooks.snapshot(live) : structuredClone(workshopCar(s, record));
    if (action.kind === 'release') {
      s.workshop.cars.splice(s.workshop.cars.indexOf(record), 1);
      message = `${resolveVehicleModel(source).name} and its purchased parts have been released. No refund; one collection space is now free.`;
    } else if (action.kind === 'retrieve') {
      const placed = { ...structuredClone(record.vehicle), ...WORKSHOP_LOCATION.bay, heading: WORKSHOP_LOCATION.heading };
      if (!hooks.canPlace(placed)) return refuse('The delivery apron is occupied. Clear the car, person or obstruction, then collect again.', quote.cost);
      const created = hooks.spawn(placed);
      if (!created) return refuse('There is no safe space to bring the car out yet. Your car remains stored.', quote.cost);
      record.status = 'out'; record.vehicle = hooks.snapshot(created);
      message = `${resolveVehicleModel(placed).name} is waiting on the service apron. Its condition and fitted parts are unchanged.`;
    } else if (action.kind === 'store' || action.kind === 'recover') {
      hooks.remove(record.id);
      if (s.safehouse.garage?.id === record.id) s.safehouse.garage = null;
      if (s.crownAccess?.stored?.id === record.id) s.crownAccess.stored = null;
      if (s.county.parked?.id === record.id) s.county.parked = undefined;
      record.vehicle = { ...source, ...WORKSHOP_LOCATION.bay, heading: WORKSHOP_LOCATION.heading };
      record.status = 'stored';
      message = action.kind === 'store' ? `${resolveVehicleModel(source).name} stored safely. Its condition and fitted parts are preserved.`
        : `${resolveVehicleModel(source).name} recovered into storage for ${money(quote.cost)}. Repairs are a separate choice.`;
    } else if (action.kind === 'repair') {
      // The established repair routine restores tires, lamps and shell while retaining distance.
      const repaired = live ?? ({ ...source, modelId: resolveVehicleModel(source).id, wreckTimer: 0 } as VehicleState);
      repaired.health = 100; repaired.damage ??= createVehicleDamage(100);
      repairVehicleDamage(repaired, 100); ensureVehicleDamage(repaired);
      record.vehicle = live ? hooks.snapshot(live) : { ...source, health: 100, damage: structuredClone(repaired.damage) };
      message = `Full mechanical and body repair complete. ${money(quote.cost)} paid; the odometer and fitted parts are unchanged.`;
    } else {
      const build = structuredClone(source.workshop!);
      if (action.kind === 'paint') {
        const paint = WORKSHOP_PAINTS.find(item => item.id === action.paintId);
        source.color = paint?.color ?? build.originalColor; build.paint = action.paintId;
        message = `${paint?.name ?? 'Original finish'} applied for ${money(quote.cost)}. Existing dents, glass and mechanical damage remain.`;
      } else if (action.kind === 'fit') {
        const part = WORKSHOP_PARTS.find(item => item.id === action.partId)!;
        Object.assign(build, buildWithPart(build, part.id));
        if (part.price > 0 && !build.owned.includes(part.id)) build.owned.push(part.id);
        message = `${part.name} fitted. ${quote.cost ? `${money(quote.cost)} paid; this part can now be refitted free.` : 'No charge; the part was already yours.'}`;
      }
      source.workshop = build;
      if (live) { live.workshop = structuredClone(build); live.color = source.color; }
      record.vehicle = live ? hooks.snapshot(live) : source;
    }
  }
  s.player.cash -= quote.cost;
  s.workshop.revision = Math.min(1_000_000_000, s.workshop.revision + 1);
  syncWorkshop(s, hooks.snapshot);
  hooks.capture();
  return accept(quote.cost, message);
}
