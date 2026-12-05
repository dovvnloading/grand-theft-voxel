import { BUSINESSES, businessDefinition } from '../business-content';
import { gridSupplyAt } from '../power-grid';
import type { BusinessAction, BusinessDefinition, BusinessHooks, BusinessId, BusinessMission, BusinessRecord, BusinessRun, BusinessState, BusinessStep } from '../business-types';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { clearFootSegment } from './foot-navigation';
import { createVehicleDamage, repairVehicleDamage } from './vehicle-damage';
import type { GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';

export const BUSINESS_REPEAT_LIMIT = 1000;
export const BUSINESS_INCOME_PERIOD = 300;
export const BUSINESS_CUSTOMER_ID = 'business-customer';
/** Legacy saves used one customer identity for the entire city. */
export const isBusinessCustomerId = (id: string): boolean => /^business-customer(?:-\d+-\d+)?$/.test(id);
const MAX_CASH = 10_000_000;
const gap = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const carFor = (s: GameState): VehicleState | undefined => s.vehicles.find(car => car.id === s.player.vehicleId);
const position = (s: GameState): Vec2 => carFor(s) ?? s.player;
const companyCar = (s: GameState): VehicleState | undefined => s.vehicles.find(car => car.id === s.businesses.active?.vehicleId);
const missionFor = (run: BusinessRun): BusinessMission | undefined => {
  const definition = businessDefinition(run.businessId);
  return (run.repeat ? definition?.repeatable : definition?.missions)?.find(mission => mission.id === run.missionId);
};
const customerStep = (run: BusinessRun, step: BusinessStep): boolean => run.businessId === 'recovery' && ['inspect', 'repair'].includes(step.action);
const sameCustomerSteps = (before: BusinessStep | undefined, after: BusinessStep | undefined): boolean =>
  !!before && !!after && before.action === 'inspect' && after.action === 'repair'
  && before.position.x === after.position.x && before.position.z === after.position.z
  && (before.customerModelId ?? 'mica-lx') === (after.customerModelId ?? 'mica-lx');

/** A retained customer's car cannot prevent dispatch from placing another call. */
export function businessCustomerId(run: BusinessRun, stepIndex = run.step): string {
  const steps = missionFor(run)?.steps;
  const inspection = sameCustomerSteps(steps?.[stepIndex - 1], steps?.[stepIndex]) ? stepIndex - 1 : stepIndex;
  return `${BUSINESS_CUSTOMER_ID}-${run.vehicleId.slice('business-recovery-'.length)}-${inspection}`;
}
const freshRecord = (): BusinessRecord => ({ owned: false, chapter: 0, repeats: 0, treasury: 0, incomeSeconds: 0,
  totalEarned: 0, collections: 0, incomeCollected: 0, chapterBonuses: [], repeatBonuses: [], vehicleSerial: 0 });

export function createBusinessState(): BusinessState {
  return { version: 1, records: { taxi: freshRecord(), medical: freshRecord(), recovery: freshRecord(), courier: freshRecord() },
    active: null, trackedId: null, lastResult: null, revision: 0 };
}

export function snapshotBusinesses(state: BusinessState): BusinessState {
  return { ...state, active: state.active ? { ...state.active } : null,
    records: Object.fromEntries(BUSINESSES.map(definition => {
      const record = state.records[definition.id];
      return [definition.id, { ...record, chapterBonuses: [...record.chapterBonuses], repeatBonuses: [...record.repeatBonuses] }];
    })) as Record<BusinessId, BusinessRecord> };
}

export function businessIncomeRate(definition: BusinessDefinition, record: BusinessRecord): number {
  return !record.owned || record.chapter < 3 ? 0
    : record.chapter >= definition.missions.length ? definition.incomePerPeriod : Math.floor(definition.incomePerPeriod / 2);
}

export const businessRewardKey = (kind: 'job' | 'bonus', id: BusinessId, missionId: string, run: number): string =>
  `business_${kind}_${id}_${missionId}_${run}`;

function atDesk(s: GameState, w: WorldDefinition, definition: BusinessDefinition): boolean {
  return !s.player.vehicleId && gap(s.player, definition.desk) <= 4.4 && clearFootSegment(s.player, definition.desk, w, .15);
}

function activityReason(s: GameState): string | null {
  if (s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until you are back on your feet.';
  if (s.safehouse.inside) return 'Step outside and visit the business desk.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before doing business.';
  if (s.city.active || crimePlayerBusy(s) || !cityCanStart(s, true)) return 'Finish or leave your current activity before taking company work.';
  return null;
}

/** The sheet and the simulation use exactly the same eligibility rules. */
export function businessActionReason(s: GameState, w: WorldDefinition, id: BusinessId, action: BusinessAction): string | null {
  const definition = businessDefinition(id);
  if (!definition) return 'This business is unavailable.';
  const record = s.businesses.records[id], active = s.businesses.active;
  if (action === 'abandon') return active?.businessId === id ? null : 'There is no shift to leave here.';
  const unavailable = activityReason(s); if (unavailable) return unavailable;
  if (!atDesk(s, w, definition)) return `Visit ${definition.contact} on foot at ${definition.name}.`;
  if (active && active.businessId !== id) return 'Finish or leave your other company shift first.';
  if (action === 'buy') {
    if (record.owned) return 'You already own this business.';
    if (active) return 'Finish the current shift before making another investment.';
    return s.player.cash < definition.price ? `You need $${definition.price - s.player.cash} more for this investment.` : null;
  }
  if (!record.owned) return 'Purchase this business to take company work.';
  if (action === 'collect') {
    if (record.treasury <= 0) return record.chapter < 3 ? 'Complete chapter 3 to start business income.' : 'The treasury is empty. Income builds during play.';
    return s.player.cash + record.treasury > MAX_CASH ? 'Spend some cash before collecting this treasury.' : null;
  }
  if (action === 'retry') return active?.businessId === id && active.suspended ? null : 'There is no suspended shift to resume.';
  if (active) return active.suspended ? 'Resume or leave the suspended shift first.' : 'Your company shift is already in progress.';
  if (action === 'start') return record.chapter >= definition.missions.length ? 'All five business chapters are complete. Open a repeat shift.' : null;
  if (action === 'repeat') {
    if (record.chapter < 1) return 'Complete chapter 1 to unlock open shifts.';
    return record.repeats >= BUSINESS_REPEAT_LIMIT ? 'The open-shift record is full.' : null;
  }
  return 'This business action is unavailable.';
}

function receipt(s: GameState, hooks: BusinessHooks, key: string, text: string, id: BusinessId, value?: number): void {
  s.businesses.lastResult = text.slice(0, 1000); s.businesses.revision++;
  hooks.capture(); hooks.emit('mission', key, { text, ref: id, ...(value === undefined ? {} : { value }) });
}

function releaseCustomer(s: GameState, run: BusinessRun): void {
  const customer = serviceCar(s, run);
  if (customer) { customer.role = 'parked'; customer.siren = false; }
  run.serviceVehicleId = null;
}

function retireCustomerVehicles(s: GameState): void {
  if (s.tick % 120 !== 0) return;
  const retained = new Set([s.player.vehicleId, s.checkpoint.vehicle.id, s.businesses.active?.serviceVehicleId,
    s.city.active?.vehicleId, s.story.ride, s.sideJob.carId, s.county.work?.vehicleId, s.county.parked?.id,
    ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId), ...s.peds.map(ped => ped.vehicleId),
    ...s.rare.vehicles.map(car => car.id)]);
  s.vehicles = s.vehicles.filter(car => !isBusinessCustomerId(car.id) || car.role !== 'parked'
    || car.driver !== null || retained.has(car.id) || gap(position(s), car) <= 160);
}

function issueVehicle(s: GameState, definition: BusinessDefinition, hooks: BusinessHooks): VehicleState | undefined {
  const record = s.businesses.records[definition.id], serial = record.vehicleSerial + 1;
  const car = hooks.spawn(`business-${definition.id}-${serial}`, definition.modelId, definition.bay, definition.heading);
  if (!car) { hooks.emit('vehicle', 'business_bay_blocked', { text: 'Dispatch cannot safely place the company vehicle yet. Clear the fleet bay and nearby parked cars, then try again.', ref: definition.id }); return; }
  record.vehicleSerial = serial;
  car.name = `${definition.name} · company vehicle`; car.color = definition.color; car.role = 'mission'; car.siren = false;
  // Retire only unoccupied former fleet cars after the replacement exists.
  // A borrowed car may still be someone's parked transport or story vehicle.
  const reserved = new Set([s.player.vehicleId, s.city.active?.vehicleId, s.story.ride, s.sideJob.carId,
    s.county.work?.vehicleId, s.county.parked?.id, ...Object.values(s.protagonists.poses).map(pose => pose.vehicleId),
    ...s.peds.map(ped => ped.vehicleId), ...s.rare.vehicles.map(vehicle => vehicle.id)]);
  s.vehicles = s.vehicles.filter(other => other === car || !other.id.startsWith(`business-${definition.id}-`) || other.driver !== null || reserved.has(other.id));
  return car;
}

export function performBusinessAction(s: GameState, w: WorldDefinition, hooks: BusinessHooks, id: BusinessId, action: BusinessAction): boolean {
  const reason = businessActionReason(s, w, id, action);
  if (reason) { hooks.emit('mission', 'business_blocked', { text: reason, ref: id }); return false; }
  const definition = businessDefinition(id)!, record = s.businesses.records[id];
  if (action === 'buy') {
    s.player.cash -= definition.price; record.owned = true; s.businesses.trackedId = id;
    receipt(s, hooks, 'business_bought', `${definition.name} purchased for $${definition.price}. ${definition.contact}: ${definition.premise}`, id); return true;
  }
  if (action === 'collect') {
    const amount = record.treasury; record.treasury = 0; record.incomeCollected += amount; record.totalEarned += amount; record.collections++;
    s.player.cash += amount;
    receipt(s, hooks, 'business_income', `${definition.name}: collected $${amount} from the treasury.`, id, amount); return true;
  }
  if (action === 'abandon') {
    const car = companyCar(s); if (car) { car.role = 'parked'; car.siren = false; }
    releaseCustomer(s, s.businesses.active!);
    s.businesses.active = null; s.businesses.trackedId = id;
    receipt(s, hooks, 'business_cancelled', `${definition.name}: shift left. Completed chapters and your investment are safe; restart this job at the desk.`, id); return true;
  }
  const car = issueVehicle(s, definition, hooks); if (!car) return false;
  if (action === 'retry') {
    const run = s.businesses.active!;
    releaseCustomer(s, run);
    Object.assign(run, { vehicleId: car.id, serviceVehicleId: null, lastHealth: car.health, damageTaken: Math.max(100, run.damageTaken), dwell: 0, suspended: false });
    s.businesses.trackedId = id;
    receipt(s, hooks, 'business_resumed', `${definition.name}: replacement vehicle ready at no charge. Continue from stop ${run.step + 1}; completed handoffs are saved.`, id); return true;
  }
  const repeat = action === 'repeat', mission = repeat ? definition.repeatable[record.repeats % definition.repeatable.length] : definition.missions[record.chapter];
  s.businesses.active = { businessId: id, missionId: mission.id, repeat, step: 0, vehicleId: car.id, serviceVehicleId: null,
    elapsed: 0, damageTaken: 0, lastHealth: car.health, dwell: 0, suspended: false, announcedStep: -1 };
  s.businesses.trackedId = id;
  receipt(s, hooks, 'business_started', `${mission.title} · ${definition.contact}: ${mission.briefing} ${mission.steps[0].message}`, id); return true;
}

export function recordBusinessVehicleDamage(s: GameState): void {
  const run = s.businesses.active; if (!run || run.suspended) return;
  const car = companyCar(s); if (!car) return;
  run.damageTaken = Math.min(1_000_000, run.damageTaken + Math.max(0, run.lastHealth - car.health));
  run.lastHealth = car.health;
}

function serviceCar(s: GameState, run: BusinessRun): VehicleState | undefined {
  return run.serviceVehicleId ? s.vehicles.find(car => car.id === run.serviceVehicleId) : undefined;
}

function stepTarget(s: GameState, run: BusinessRun, step: BusinessStep): Vec2 {
  return customerStep(run, step) ? serviceCar(s, run) ?? step.position : step.position;
}

const customerAttempts = new WeakMap<BusinessRun, number>();
function ensureCustomer(s: GameState, run: BusinessRun, step: BusinessStep, hooks: BusinessHooks): void {
  if (!customerStep(run, step)) return;
  const id = run.serviceVehicleId ?? businessCustomerId(run);
  const existing = s.vehicles.find(car => car.id === id);
  if (!existing) run.serviceVehicleId = null;
  if (gap(position(s), step.position) > 140) return;
  // A collision can move the assigned car. Keep its real pose rather than
  // replacing it at the original marker (and losing its saved condition).
  if (existing && run.serviceVehicleId === existing.id) return;
  if (s.time < (customerAttempts.get(run) ?? 0)) return;
  customerAttempts.set(run, s.time + 1);
  if (existing) {
    if (existing.driver !== null || s.player.vehicleId === existing.id || Object.values(s.protagonists.poses).some(pose => pose.vehicleId === existing.id)
      || s.peds.some(ped => ped.vehicleId === existing.id)) return;
    s.vehicles = s.vehicles.filter(car => car !== existing);
  }
  // If placement is obstructed, the checkpoint remains a valid pending callout
  // with no customer snapshot, instead of referring to a vehicle we removed.
  run.serviceVehicleId = null;
  const car = hooks.spawn(businessCustomerId(run), step.customerModelId ?? 'mica-lx', step.position, step.customerHeading ?? 0);
  if (!car) return;
  car.name = step.subject ? `${step.subject} · customer vehicle` : 'Patchwork customer vehicle'; car.health = 32; car.damage = createVehicleDamage(32);
  car.role = 'mission'; car.driver = null; car.siren = false; car.vx = car.vz = car.speed = 0;
  run.serviceVehicleId = car.id;
}

/** Null means the player is in the correct mode, parked, and at the real handoff. */
function handoffReason(s: GameState, w: WorldDefinition, run: BusinessRun, step: BusinessStep): string | null {
  const car = companyCar(s), target = stepTarget(s, run, step), current = carFor(s);
  if (!car || car.health <= 0) return 'Return to the depot for a free replacement vehicle.';
  if (s.wanted.phase !== 'clear') return 'Lose the pursuit before the handoff.';
  if (customerStep(run, step) && !serviceCar(s, run)) return 'Approach the callout; dispatch is placing the customer vehicle.';
  if (step.onFoot) {
    if (gap(car, target) > 14) return 'Park the assigned company vehicle within 14 m of the handoff.';
    if (current) return current.id === car.id ? 'Get out of the company vehicle for this handoff.' : 'Return to the assigned company vehicle.';
    if (gap(s.player, target) > 3.8 || !clearFootSegment(s.player, target, w, .15)) return customerStep(run, step) ? 'Walk beside the marked customer vehicle.' : 'Walk to the marked handoff.';
    if (car.speed >= 1.2 || s.player.moving) return step.action === 'repair' ? 'Stand still beside the customer car to finish the repair.' : 'Stand still for the handoff.';
  } else {
    if (current?.id !== car.id) return 'Get into the assigned company vehicle.';
    if (gap(car, target) > 6.2 || !clearFootSegment(car, target, w, .15)) return `Drive to ${step.label}.`;
    if (car.speed >= 1.2) return 'Bring the company vehicle to a full stop.';
  }
  return null;
}

function handoffText(step: BusinessStep): string {
  return step.action === 'repair' ? 'Finish repair · customer vehicle' : step.label;
}

function shiftPayment(run: BusinessRun, mission: BusinessMission): number {
  return mission.payout + (run.elapsed <= mission.parSeconds && run.damageTaken <= mission.cleanDamage ? mission.bonus : 0);
}

function paymentReason(s: GameState, run: BusinessRun, mission: BusinessMission): string | null {
  if (run.step + 1 !== mission.steps.length) return null;
  const excess = s.player.cash + shiftPayment(run, mission) - MAX_CASH;
  return excess > 0 ? `Spend $${excess} before closing this shift. Your completed work and payment are waiting.` : null;
}

function activeInteraction(s: GameState, w: WorldDefinition): { prompt: string; ready: boolean } | null {
  const run = s.businesses.active, mission = run && missionFor(run), step = run && mission?.steps[run.step];
  if (!run || run.suspended || !step) return null;
  const car = companyCar(s), current = carFor(s), target = stepTarget(s, run, step);
  // Leaving the car and getting into the assigned vehicle retain the ordinary E action.
  if (step.onFoot ? !!current : current?.id !== run.vehicleId) return null;
  if (gap(position(s), target) > (step.onFoot ? 5 : 8) || !car) return null;
  const reason = handoffReason(s, w, run, step) ?? paymentReason(s, run, mission!);
  if (reason) return { prompt: reason, ready: false };
  const remaining = (step.holdSeconds ?? 0) - run.dwell;
  if (remaining > .01) return { prompt: `${step.action === 'repair' ? 'Repair in progress' : step.onFoot ? 'Preparing the handoff' : 'Let the handoff finish'} · ${Math.ceil(remaining)}s`, ready: false };
  return { prompt: handoffText(step), ready: true };
}

export function businessInteractionPrompt(s: GameState, w: WorldDefinition): string | null {
  if (s.safehouse.inside || s.recoveryTimer > 0 || s.player.health <= 0) return null;
  const active = activeInteraction(s, w); if (active) return active.prompt;
  const definition = BUSINESSES.find(business => atDesk(s, w, business));
  return definition ? `Talk to ${definition.contact} · ${definition.name}${s.businesses.records[definition.id].owned ? '' : ` · $${definition.price}`}` : null;
}

function finishShift(s: GameState, definition: BusinessDefinition, mission: BusinessMission, hooks: BusinessHooks): void {
  const run = s.businesses.active!;
  recordBusinessVehicleDamage(s);
  const unavailable = paymentReason(s, run, mission);
  if (unavailable) { hooks.emit('mission', 'business_blocked', { text: unavailable, ref: definition.id }); return; }
  const record = s.businesses.records[definition.id], serial = run.repeat ? record.repeats : record.chapter;
  const baseKey = businessRewardKey('job', definition.id, mission.id, serial);
  if (!hooks.reward(baseKey, mission.payout)) return;
  let amount = mission.payout;
  if (run.elapsed <= mission.parSeconds && run.damageTaken <= mission.cleanDamage
    && hooks.reward(businessRewardKey('bonus', definition.id, mission.id, serial), mission.bonus)) {
    amount += mission.bonus; (run.repeat ? record.repeatBonuses : record.chapterBonuses).push(serial);
  }
  if (run.repeat) record.repeats++; else record.chapter++;
  record.totalEarned += amount; s.stats.completedJobs++;
  const car = companyCar(s); if (car) { car.role = 'parked'; car.siren = false; }
  releaseCustomer(s, run);
  s.businesses.active = null; s.businesses.trackedId = definition.id;
  const milestone = !run.repeat && record.chapter === 1 ? ' Open shifts are now available.'
    : !run.repeat && record.chapter === 3 ? ' Business income has started at half rate.'
      : !run.repeat && record.chapter === definition.missions.length ? ' Business income is now at full rate.' : '';
  const finalHandoff = mission.steps[run.step].completion;
  receipt(s, hooks, 'business_completed', `${mission.title} complete · $${amount}${amount > mission.payout ? ' including service bonus' : ''}. ${finalHandoff ? finalHandoff + ' ' : ''}${mission.completion}${milestone}`, definition.id, amount);
}

export function interactBusiness(s: GameState, w: WorldDefinition, hooks: BusinessHooks): boolean {
  if (s.safehouse.inside || s.recoveryTimer > 0 || s.player.health <= 0) return false;
  const interaction = activeInteraction(s, w);
  if (interaction) {
    if (!interaction.ready) { hooks.emit('mission', 'business_wait', { text: interaction.prompt }); return true; }
    const run = s.businesses.active!, definition = businessDefinition(run.businessId)!, mission = missionFor(run)!, step = mission.steps[run.step];
    if (customerStep(run, step) && step.action === 'repair') {
      const customer = serviceCar(s, run); if (!customer || customer.health <= 0) return true;
      customer.health = 100; repairVehicleDamage(customer); customer.role = 'parked';
    }
    if (run.step + 1 >= mission.steps.length) finishShift(s, definition, mission, hooks);
    else {
      run.step++; run.dwell = 0;
      const next = mission.steps[run.step];
      const sameCustomer = customerStep(run, step) && customerStep(run, next) && sameCustomerSteps(step, next);
      if (!sameCustomer) releaseCustomer(s, run);
      const confirmation = { pickup: 'Passenger aboard.', dropoff: 'Passenger dropped off.', load: 'Load collected.', deliver: 'Delivery signed for.',
        inspect: 'Inspection finished.', repair: 'Customer vehicle repaired.', return: 'Vehicle returned.' }[step.action];
      receipt(s, hooks, 'business_handoff', `${definition.contact}: ${step.completion ?? confirmation} ${mission.steps[run.step].message}`, definition.id);
    }
    return true;
  }
  const definition = BUSINESSES.find(business => atDesk(s, w, business));
  if (!definition) return false;
  hooks.emit('mission', 'business_open', { ref: definition.id, text: definition.name }); return true;
}

export function suspendBusinessShift(s: GameState, hooks: BusinessHooks, reason: string): void {
  const run = s.businesses.active; if (!run || run.suspended) return;
  const car = companyCar(s); run.lastHealth = car?.health ?? 0; run.dwell = 0; run.suspended = true;
  run.damageTaken = Math.max(100, run.damageTaken);
  receipt(s, hooks, 'business_suspended', `${reason} Your completed stops are saved. Return to ${businessDefinition(run.businessId)!.name} for a free retry from this stop.`, run.businessId);
}

/** Staff keep working during indoor visits and coach travel. District supply
 * determines productive time; earned deposits and authored shift pay stay intact. */
export function stepBusinessIncome(s: GameState, dt: number, hooks: BusinessHooks): void {
  if (!Number.isFinite(dt) || dt <= 0 || s.recoveryTimer > 0 || s.player.health <= 0) return;
  let changed = false, payment = false;
  for (const definition of BUSINESSES) {
    const record = s.businesses.records[definition.id], rate = businessIncomeRate(definition, record);
    if (!rate) continue;
    if (record.treasury >= definition.incomeCap) {
      if (record.incomeSeconds !== 0) { record.incomeSeconds = 0; changed = true; }
      continue;
    }
    const supply = gridSupplyAt(s, definition.desk.x, definition.desk.z);
    if (supply <= 0) continue;
    record.incomeSeconds += dt * supply; changed = true;
    if (record.incomeSeconds >= BUSINESS_INCOME_PERIOD) {
      const periods = Math.floor(record.incomeSeconds / BUSINESS_INCOME_PERIOD);
      record.incomeSeconds %= BUSINESS_INCOME_PERIOD;
      record.treasury = Math.min(definition.incomeCap, record.treasury + periods * rate); payment = true;
      if (record.treasury >= definition.incomeCap) record.incomeSeconds = 0;
    }
  }
  if (payment) s.businesses.revision++;
  // Metadata is committed without replacing a campaign encounter's retry pose.
  if (changed && (payment || Math.floor(s.time) !== Math.floor(s.time - dt))) hooks.persist();
}

export function stepBusinesses(s: GameState, dt: number, w: WorldDefinition, hooks: BusinessHooks): void {
  if (!Number.isFinite(dt) || dt <= 0 || s.recoveryTimer > 0 || s.player.health <= 0) return;
  retireCustomerVehicles(s);
  const run = s.businesses.active;
  if (!run || run.suspended) return;
  const mission = missionFor(run), step = mission?.steps[run.step]; if (!mission || !step) return;
  recordBusinessVehicleDamage(s);
  const car = companyCar(s);
  if (!car || car.health <= 0) { suspendBusinessShift(s, hooks, 'The company vehicle is disabled.'); return; }
  run.elapsed = Math.min(100_000_000, run.elapsed + dt);
  ensureCustomer(s, run, step, hooks);
  const customer = serviceCar(s, run);
  if (customerStep(run, step) && customer && customer.health <= 0) { suspendBusinessShift(s, hooks, 'Dispatch has paused the call after the customer vehicle was wrecked.'); return; }
  if (step.event && run.announcedStep !== run.step && gap(position(s), stepTarget(s, run, step)) <= 45) {
    run.announcedStep = run.step;
    receipt(s, hooks, 'business_arrival', `${step.event.title} · ${step.event.detail}`, run.businessId);
  }
  run.dwell = handoffReason(s, w, run, step) === null ? Math.min(step.holdSeconds ?? 0, run.dwell + dt) : 0;
}

export function businessObjective(s: GameState, w: WorldDefinition): Objective | null {
  const run = s.businesses.active;
  if (run) {
    const definition = businessDefinition(run.businessId), mission = missionFor(run), step = mission?.steps[run.step];
    if (!definition || !mission || !step) return null;
    if (run.suspended) return { business: definition.id, title: `${mission.title} · shift paused`,
      detail: `Completed stops are saved. Visit ${definition.contact} on foot at the depot and choose Free retry.`,
      target: { ...definition.desk }, label: 'FREE REPLACEMENT · CURRENT STOP SAVED', progress: run.step / mission.steps.length };
    const car = companyCar(s), target = stepTarget(s, run, step), wrongCar = s.player.vehicleId !== run.vehicleId;
    const needsCar = wrongCar && (!step.onFoot || !car || gap(car, target) > 14);
    const reason = handoffReason(s, w, run, step) ?? paymentReason(s, run, mission), remaining = Math.max(0, (step.holdSeconds ?? 0) - run.dwell);
    const handoffLabel = handoffText(step);
    const instructions = reason ?? (remaining > .01
      ? `${step.action === 'repair' ? 'Stay beside the customer car' : step.onFoot ? 'Stand still for the handoff' : 'Remain parked'} · ${Math.ceil(remaining)}s, then press E.`
      : `${handoffLabel}${/[.!?]$/.test(handoffLabel) ? '' : '.'} Press E.`);
    const missedBonus = run.elapsed > mission.parSeconds || run.damageTaken > mission.cleanDamage;
    const record = s.businesses.records[definition.id];
    return { business: definition.id, title: mission.title, detail: instructions + (missedBonus ? ' The base payment remains available.' : ''),
      target: needsCar && car ? { x: car.x, z: car.z } : { x: target.x, z: target.z },
      label: `${run.repeat ? `OPEN SHIFT ${record.repeats + 1}` : `CHAPTER ${record.chapter + 1}/${definition.missions.length}`} · STOP ${run.step + 1}/${mission.steps.length}`,
      progress: run.step / mission.steps.length };
  }
  const id = s.businesses.trackedId, definition = id && businessDefinition(id);
  if (!definition || s.city.active || activityReason(s)) return null;
  const record = s.businesses.records[definition.id], next = definition.missions[record.chapter];
  return { business: definition.id, title: definition.name,
    detail: record.owned ? `Visit ${definition.contact} at the desk.${next ? ` Next chapter: ${next.title}.` : ' Open shifts and business income are available.'}${record.treasury > 0 ? ` Treasury: $${record.treasury}.` : ''}`
      : `Meet ${definition.contact} on foot to inspect the business. Investment: $${definition.price}.`,
    target: { ...definition.desk }, label: record.owned ? `OWNED · ${record.chapter}/${definition.missions.length} CHAPTERS` : `FOR SALE · $${definition.price}`,
    progress: record.chapter / definition.missions.length };
}
