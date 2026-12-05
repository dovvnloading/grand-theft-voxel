import { FRIDAY,fridayBusy } from '../friday-list';
import { HEIST_BUSY_STAGES } from '../heist-types';
import { storyBusy } from '../people-like-us';
import { farmWorking } from './bellwether';
import { TEST_DONE } from '../siren-test';
import { contractsForStage, CITY_FINDS, CITY_JOB_LIMIT, CITY_SERVICES, cityContract, cityContactPoint, type CityContract, type CityFind, type CityService } from '../city-activities';
import { chapterNumber } from '../regions/chapter';
import { crossingAt, regionAt, stageForChapter } from '../regions/world';
import { districtAt } from '../city-content';
import { clearFootSegment } from './foot-navigation';
import { resolveVehicleModel } from '../vehicle-catalog';
import { repairVehicleDamage, vehicleNeedsRepair } from './vehicle-damage';
import type { CityState, GameEvent, GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';

export interface CityHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  reward(id: string, amount: number): boolean;
  capture(): void;
  /** Whether a vehicle may carry a road contract. Supplied by the simulation's boarding rules. */
  roadVehicle?(car: VehicleState): boolean;
}
type RoadVehicle = (car: VehicleState) => boolean;
const anyRoadVehicle: RoadVehicle = car => !car.flight && !car.marine;
export function createCityState(freeRoam = false): CityState {
  return { freeRoam, active: null, completed: {}, found: [], discovered: [], trackedContractId: null, totalEarned: 0, lastResult: null };
}
export function snapshotCity(city: CityState): CityState {
  return { ...city, active: city.active ? { ...city.active } : null, completed: { ...city.completed }, found: [...city.found], discovered: [...city.discovered] };
}
const carFor = (s: GameState): VehicleState | undefined => s.vehicles.find(car => car.id === s.player.vehicleId);
const position = (s: GameState): Vec2 => carFor(s) ?? s.player;
const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const reached = (s: GameState, p: Vec2, w: WorldDefinition, radius = 6): boolean => distance(position(s), p) < radius && clearFootSegment(position(s), p, w, .15);
const jobCount = (s: GameState): number => Object.values(s.city.completed).reduce((sum, count) => sum + count, 0);


/** City jobs can coexist with story offers; active story encounters keep their inputs. */
export function cityCanStart(s: GameState, allowBusiness = false, allowRivals = false, allowOpenFile = false): boolean {
  if (!allowOpenFile && s.openFile?.operation && s.openFile.operation.phase !== 'marked') return false;
  if (!allowRivals && s.rivals?.operation && s.rivals.operation.phase !== 'marked') return false;
  if (s.rampage?.active) return false;
  // An open Slack Water job is one encounter; while the crew lies low the city is open again.
  if (s.slack?.phase === 'run' && !s.slack.resting) return false;
  if (s.rail?.ride) return false;
  if (s.industrial?.active) return false;
  if (s.lottery?.vacation.trip) return false;
  if(fridayBusy(s)||s.regional?.pendingStatement)return false;
  if (s.racing?.active) return false;
  if (s.businesses?.active && !allowBusiness) return false;
  if (s.rare?.active || s.regional?.cargo || s.regional?.memorial?.active) return false;
  // Crown bags in hand, a truck under attack or the Vesper Mutual night are one encounter each.
  if (s.heist && HEIST_BUSY_STAGES.includes(s.heist.stage)) return false;
  if (s.armored && (s.armored.bags.length > 0 || !!s.armored.run && s.armored.run.phase !== 'route')) return false;
  if (storyBusy(s)) return false;
  if (farmWorking(s) || s.county.ride) return false;
  // Marr's seizure, chase and the drive back to Denny are one encounter.
  return !s.night.active && !(s.campaign.testGate >= 0 && s.campaign.testGate < TEST_DONE) && !['seized', 'escape', 'return'].includes(s.campaign.courtesy) && !s.sideJob.active && (s.city.freeRoam || s.mission.stage === 'offer' || s.mission.completed && ['m01_offer', 'm02_offer', 'm03_offer', 'complete'].includes(s.campaign.stage));
}
export function cancelCityContract(s: GameState, hooks: CityHooks): boolean {
  if (!s.city.active) return false;
  const title = cityContract(s.city.active.contractId)?.title ?? 'Contract';
  s.city.active = null; s.city.trackedContractId = null; s.city.lastResult = `${title} cancelled. Return to the contact to try again.`;
  hooks.capture(); hooks.emit('mission', 'city_cancelled', { text: s.city.lastResult }); return true;
}

type CityAction =
  | { kind: 'start'; contract: CityContract; vehicle?: VehicleState; prompt: string }
  | { kind: 'stop'; contract: CityContract; prompt: string }
  | { kind: 'find'; find: CityFind; prompt: string }
  | { kind: 'service'; service: CityService; prompt: string }
  | { kind: 'blocked'; prompt: string };
function cityAction(s: GameState, w: WorldDefinition, roadVehicle: RoadVehicle = anyRoadVehicle): CityAction | null {
  if (s.recoveryTimer > 0) return null;
  const active = s.city.active, car = carFor(s), moving = !!car && car.speed >= 2.5;
  if (active) {
    const contract = cityContract(active.contractId), stop = contract?.stops[active.step];
    if (contract && stop && contract.kind !== 'circuit' && reached(s, stop.position, w)) {
      if (moving) return { kind: 'blocked', prompt: 'Stop at the marked handoff' };
      if (s.wanted.phase !== 'clear') return { kind: 'blocked', prompt: 'Lose the tail before the handoff' };
      if (stop.onFoot && car) return null; // E must still let Mara leave the car.
      if (active.vehicleId && car?.id !== active.vehicleId) return null;
      return { kind: 'stop', contract, prompt: contract.kind === 'salvage'
        ? active.step === 0 ? 'Collect the marked salvage' : 'Hand over the salvage'
        : contract.kind === 'taxi' ? `Drop off · ${stop.label}` : `Deliver · ${stop.label}` };
    }
  }
  if (!cityCanStart(s) && !active) return null;
  if (!car) {
    const item = CITY_FINDS.find(find => !s.city.found.includes(find.id) && reached(s, find.position, w, 3.8));
    if (item) return s.wanted.phase === 'clear' ? { kind: 'find', find: item, prompt: `Recover ${item.title} · $${item.amount}` }
      : { kind: 'blocked', prompt: 'Lose the tail before collecting' };
  }
  const service = CITY_SERVICES.find(item => reached(s, item.position, w)
    && (item.kind === 'repair' ? !!car && vehicleNeedsRepair(car) : !car && s.player.health < 99.5));
  if (service && !moving) {
    if (s.wanted.phase !== 'clear') return { kind: 'blocked', prompt: 'Lose the tail before using the service' };
    if (voucherFor(s, service)) return { kind: 'service', service, prompt: "Repair vehicle · Petra's voucher" };
    if (s.player.cash < service.price) return { kind: 'blocked', prompt: `${service.title} · need $${service.price}` };
    return { kind: 'service', service, prompt: `${service.kind === 'repair' ? 'Repair vehicle' : 'First aid'} · $${service.price}` };
  }
  if (active) return null;
  const contract = contractsForStage(stageForChapter(chapterNumber(s.regional))).find(item => reached(s, cityContactPoint(item), w, car ? 4.2 : 3.1));
  if (!contract || moving) return null;
  if (s.wanted.phase !== 'clear') return { kind: 'blocked', prompt: 'Lose the tail before taking a contract' };
  if (jobCount(s) >= CITY_JOB_LIMIT) return { kind: 'blocked', prompt: 'City contract record complete' };
  if (contract.kind === 'salvage' && car) return null;
  const seated = (v: VehicleState) => resolveVehicleModel(v).seats >= 2;
  if (contract.kind !== 'salvage' && car && !roadVehicle(car)) return { kind: 'blocked', prompt: 'Bring a road vehicle to the ' + contract.contact.toLowerCase() };
  const nearby = car || contract.kind === 'salvage' ? [] : s.vehicles.filter(v => roadVehicle(v) && v.id!==FRIDAY.van.id && v.id!==FRIDAY.lift.id && v.driver === null && v.health >= 25 && v.speed < 1 &&
    (v.id !== 'crown' || s.mission.completed) && v.id !== s.sideJob.carId &&
    distance(v, s.player) < 12 && clearFootSegment(v, s.player, w, .15)).sort((a, b) => distance(s.player, a) - distance(s.player, b));
  // A fare is accepted with the actual vehicle that will carry the passenger.
  const vehicle = car ?? (contract.kind === 'taxi' ? nearby.find(seated) : nearby[0]);
  if (contract.kind === 'taxi' && (car ? !seated(car) : !vehicle && nearby.length > 0)) return { kind: 'blocked', prompt: 'Bring a vehicle with a passenger seat for this fare' };
  if (contract.kind !== 'salvage' && !vehicle) return { kind: 'blocked', prompt: 'Bring a working vehicle to the ' + contract.contact.toLowerCase() };
  if (vehicle && vehicle.health < 25) return { kind: 'blocked', prompt: 'Repair this vehicle before accepting a contract' };
  return { kind: 'start', contract, vehicle, prompt: `Talk to ${contract.contact} · ${contract.title} · $${contract.payout}` };
}
export function cityInteractionPrompt(s: GameState, w: WorldDefinition, roadVehicle?: RoadVehicle): string | null { return cityAction(s, w, roadVehicle)?.prompt ?? null; }

/** LE05's honest sale leaves Petra's one repair voucher at the Union Garage counter. It is used once. */
function voucherFor(s: GameState, service: CityService): boolean {
  const record = s.rare?.records.LE05;
  return service.id === 'union-repair' && !!record?.long?.effects.includes('LE05:repair-voucher') && !record.flags['voucher.used'];
}

/** All repair and checkpoint paths share the same damage accounting. */
export function recordCityVehicleDamage(s: GameState): void {
  const active = s.city.active;
  if (!active?.vehicleId) return;
  const car = s.vehicles.find(item => item.id === active.vehicleId); if (!car) return;
  active.damageTaken += Math.max(0, active.lastHealth - car.health);
  active.lastHealth = car.health;
}
function finishContract(s: GameState, contract: CityContract, hooks: CityHooks): void {
  const active = s.city.active; if (!active || active.contractId !== contract.id) return;
  recordCityVehicleDamage(s);
  const run = s.city.completed[contract.id] ?? 0;
  let amount = 0;
  if (hooks.reward(`city_job_${contract.id}_${run}`, contract.payout)) {
    amount += contract.payout;
    const bonus = contract.bonusRule === 'clean' ? active.damageTaken < 12 : active.elapsed <= contract.timeLimit * .72;
    if (bonus && hooks.reward(`city_bonus_${contract.id}_${run}`, contract.bonus)) amount += contract.bonus;
    s.city.completed[contract.id] = run + 1; s.city.totalEarned += amount; s.stats.completedJobs++;
  }
  s.city.active = null; s.city.trackedContractId = null;
  s.city.lastResult = `${contract.title} complete · $${amount}${amount > contract.payout ? ' including bonus' : ''}.`;
  hooks.capture(); hooks.emit('mission', 'city_completed', { text: s.city.lastResult, value: amount, ref: contract.id });
}
function advanceStop(s: GameState, contract: CityContract, hooks: CityHooks): void {
  const active = s.city.active; if (!active) return;
  active.step++;
  if (active.step >= contract.stops.length) { finishContract(s, contract, hooks); return; }
  hooks.capture(); hooks.emit('mission', 'city_stop', { text: `${contract.title}: next stop, ${contract.stops[active.step].label}.`, ref: contract.id });
}
export function interactCity(s: GameState, w: WorldDefinition, hooks: CityHooks): boolean {
  const action = cityAction(s, w, hooks.roadVehicle); if (!action) return false;
  if (action.kind === 'blocked') { hooks.emit('vehicle', 'city_blocked', { text: action.prompt }); return true; }
  if (action.kind === 'start') {
    const car = action.vehicle, contract = action.contract;
    s.city.active = { contractId: contract.id, step: 0, elapsed: 0, vehicleId: contract.kind === 'salvage' ? null : car!.id,
      startHealth: car?.health ?? 100, damageTaken: 0, lastHealth: car?.health ?? 100 };
    s.city.trackedContractId = contract.id; s.city.lastResult = null;
    if (car) { car.vx = car.vz = car.speed = 0; }
    hooks.capture(); hooks.emit('mission', 'city_started', { text: `${contract.title} · ${contract.description}` }); return true;
  }
  if (action.kind === 'stop') { advanceStop(s, action.contract, hooks); return true; }
  if (action.kind === 'find') {
    const item = action.find;
    if (hooks.reward(`city_find_${item.id}`, item.amount)) {
      s.city.found.push(item.id); s.city.totalEarned += item.amount;
      s.city.lastResult = `${item.title}: ${item.description}`;
      hooks.capture(); hooks.emit('mission', 'city_find', { text: `${item.title} · ${s.city.found.length}/${CITY_FINDS.length} street finds. ${item.description}`, value: item.amount, ref: item.id });
    }
    return true;
  }
  recordCityVehicleDamage(s);
  const voucher = voucherFor(s, action.service), price = voucher ? 0 : action.service.price;
  if (voucher) { s.rare.records.LE05!.flags['voucher.used'] = true; s.rare.revision++; }
  s.player.cash -= price;
  if (action.service.kind === 'repair') {
    const car = carFor(s)!; car.health = 100; repairVehicleDamage(car);
    if (s.city.active?.vehicleId === car.id) s.city.active.lastHealth = 100;
  } else s.player.health = 100;
  hooks.capture(); hooks.emit('repair', 'city_service', { text: `${action.service.title}: ${action.service.kind === 'repair' ? 'vehicle repaired' : 'health restored'} · ${voucher ? "Petra's voucher, used" : `$${price}`}.`, value: price, ref: action.service.kind });
  return true;
}
function failContract(s: GameState, reason: string, hooks: CityHooks): void {
  const contract = cityContract(s.city.active?.contractId); if (!contract) return;
  s.city.active = null; s.city.trackedContractId = null;
  s.city.lastResult = `${contract.title}: ${reason} Return to the contact to retry.`;
  hooks.capture(); hooks.emit('mission', 'city_failed', { text: s.city.lastResult });
}
/** `grounded` is false in aircraft, boats and the water: contract clocks and failure checks still
 * run, but districts are only discovered from the street. */
export function stepCity(s: GameState, dt: number, w: WorldDefinition, hooks: CityHooks, grounded = true): void {
  // A downed player cannot pass a final gate or settle a contract in the tick they fall.
  if (!Number.isFinite(dt) || dt <= 0 || s.recoveryTimer > 0 || s.player.health <= 0) return;
  recordCityVehicleDamage(s);
  const p=position(s);
  const district = !grounded || regionAt(p) || crossingAt(p) ? undefined : districtAt(p.x,p.z);
  if (district && !s.city.discovered.includes(district.id)) {
    s.city.discovered.push(district.id);
    // Do not replace a story encounter's authored recovery point on district entry.
    const vehicle = carFor(s);
    if (cityCanStart(s) && s.wanted.phase === 'clear' && (!vehicle || vehicle.health > 0)) hooks.capture();
    else {
      // Discoveries are journal metadata. Persist them without replacing a
      // campaign encounter or pursuit's authored recovery position.
      const committed = snapshotCity(s.checkpoint.city ?? createCityState(s.city.freeRoam));
      committed.discovered = [...s.city.discovered]; s.checkpoint.city = committed;
    }
    hooks.emit('mission', 'city_district', { text: `${district.name} · ${district.description}` });
  }
  const active = s.city.active; if (!active) return;
  const contract = cityContract(active.contractId); if (!contract) return;
  active.elapsed += dt;
  const contractCar = active.vehicleId ? s.vehicles.find(car => car.id === active.vehicleId) : undefined;
  if (active.vehicleId && (!contractCar || contractCar.health <= 0)) { failContract(s, 'The contract vehicle is disabled.', hooks); return; }
  if (contract.kind === 'taxi' && active.damageTaken >= 45) { failContract(s, 'The passengers called off the fare after the damage.', hooks); return; }
  if (active.elapsed >= contract.timeLimit) { failContract(s, 'Time expired.', hooks); return; }
  if (contract.kind === 'circuit' && contractCar && s.player.vehicleId === contractCar.id) {
    const next = contract.stops[active.step];
    if (next && reached(s, next.position, w, 9) && (active.step < contract.stops.length - 1 || s.wanted.phase === 'clear')) advanceStop(s, contract, hooks);
  }
}
const clock = (seconds: number): string => {
  const remaining = Math.ceil(Math.max(0, seconds));
  return `${Math.floor(remaining / 60)}:${String(remaining % 60).padStart(2, '0')}`;
};
export function cityObjective(s: GameState, _w: WorldDefinition): Objective | null {
  const active = s.city.active, contract = cityContract(active?.contractId);
  if (active && contract) {
    const stop = contract.stops[active.step];
    if (!stop) return null;
    const car = active.vehicleId ? s.vehicles.find(item => item.id === active.vehicleId) : undefined;
    const wrongCar = !!active.vehicleId && s.player.vehicleId !== active.vehicleId;
    return { title: contract.title,
      detail: wrongCar ? 'Get back in your contract vehicle. The clock is still running.'
        : contract.kind === 'circuit' ? `Pass gate ${active.step + 1}/${contract.stops.length} in order. ${clock(contract.timeLimit - active.elapsed)} remaining.`
          : `${stop.onFoot ? 'Get out and press E' : 'Stop and press E'} at ${stop.label}. ${clock(contract.timeLimit - active.elapsed)} remaining.`,
      target: wrongCar && car ? { x: car.x, z: car.z } : { ...stop.position },
      label: `${contract.kind.toUpperCase()} · ${active.step + 1}/${contract.stops.length} · ${clock(contract.timeLimit - active.elapsed)}`,
      progress: active.step / contract.stops.length };
  }
  if (!s.city.freeRoam) return null;
  return { title: 'Vesper Bay is open', detail: 'Meet the people working the docks, transit stands and garages for jobs around the city.',
    target: null, label: `${s.city.discovered.length}/6 DISTRICTS · ${s.city.found.length}/${CITY_FINDS.length} FINDS`, progress: 1 };
}
