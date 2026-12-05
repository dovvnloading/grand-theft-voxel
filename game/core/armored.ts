import { ARMORED, ARMORED_BADGE, ARMORED_ROUTES, ARMORED_STOPS, FENCE, FENCE_ITEMS } from '../armored';
import { WEAPONS, WEAPON_IDS, type EquipmentId } from '../weapon-catalog';
import { cityCanStart } from './city-life';
import { worldClock } from '../world-clock';
import { ARMORED_RESPONDER_PREFIX, ARMORED_TRUCK_PREFIX, type ArmoredBag, type ArmoredInstallment, type ArmoredProgress,
  type ArmoredRun, type ArmoredState } from '../heist-types';
import { createActor, walkTo } from './actors';
import { applyPlayerDamage } from './combat';
import type { DamageSource, GameEvent, GameInput, GameState, Objective, Vec2, VehicleState, WorldDefinition } from './types';
import { CASH_LIMIT } from './cash';

/* Crown Armored cash-in-transit robbery. A truck runs curbside collections near the player.
 * Hitting it sends the crew running; once it is stopped they seal themselves in and the
 * rear doors have to be beaten open while Crown's response and the police close in. The
 * bags are only money after the pursuit is lost and Augie Moret has taken them. */

export interface ArmoredHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  capture(): void;
  canCapture(): boolean;
  reportCrime(tier: number, at: Vec2): void;
  spawnVehicle(id: string, modelId: string, at: Vec2, heading: number): VehicleState | undefined;
  route(from: Vec2, to: Vec2): Vec2[];
  clear(p: Vec2, radius: number): boolean;
  /** True while a point is outside the camera's current view. */
  hidden(p: Vec2): boolean;
}

const TRUCK_LENGTH = 6.25, TRUCK_WIDTH = 2.5;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
const isEquipment = (id: string): id is EquipmentId => (WEAPON_IDS as readonly string[]).includes(id);

export function freshArmored(progress?: ArmoredProgress): ArmoredState {
  return {
    robberies: progress?.robberies ?? 0, cooldownUntil: progress?.cooldownUntil ?? 0, badge: progress?.badge ?? false,
    installments: structuredClone(progress?.installments ?? []), lastDropAt: progress?.lastDropAt ?? -1,
    fenceMet: progress?.fenceMet ?? false,
    run: null, bags: [], stripTimer: 0, pingTimer: 0, spawnCheck: 0, serial: progress?.robberies ?? 0, sighted: 0,
  };
}
export function snapshotArmored(state: ArmoredState): ArmoredProgress {
  return { robberies: state.robberies, cooldownUntil: state.cooldownUntil, badge: state.badge,
    installments: structuredClone(state.installments), lastDropAt: state.lastDropAt, fenceMet: state.fenceMet };
}

/** Stable per-run randomness that never disturbs the shared world generator. */
function roll(s: GameState, salt: number): number {
  let x = (Math.imul(s.armored.serial + 17, 2654435761) ^ Math.imul(salt + 3, 40503) ^ Math.floor(s.time * 13)) >>> 0;
  x ^= x >>> 15; x = Math.imul(x, 2246822519) >>> 0; x ^= x >>> 13; x = Math.imul(x, 3266489917) >>> 0; x ^= x >>> 16;
  return (x >>> 0) / 4294967296;
}

export function armoredTruck(s: GameState): VehicleState | undefined {
  const run = s.armored.run;
  return run ? s.vehicles.find(car => car.id === run.vehicleId) : undefined;
}
export function carriedBags(s: GameState): ArmoredBag[] { return s.armored.bags.filter(bag => bag.carried); }
export function armoredBusy(s: GameState): boolean {
  const run = s.armored.run;
  return !!run && run.phase !== 'route' || s.armored.bags.length > 0;
}
function liveTracker(s: GameState): ArmoredBag | undefined {
  return s.armored.bags.find(bag => bag.carried && bag.tracker && !bag.stripped);
}

function forwardOf(car: VehicleState) { return { x: Math.sin(car.heading), z: -Math.cos(car.heading) }; }
/** The back doors and the few metres behind them. Everything else is plate and gun ports. */
export function atTruckRear(car: VehicleState, p: Vec2): boolean {
  const f = forwardOf(car), rx = p.x - car.x, rz = p.z - car.z;
  const along = rx * f.x + rz * f.z, across = Math.abs(rx * -f.z + rz * f.x);
  return along < -1.4 && along > -6.6 && across < TRUCK_WIDTH / 2 + 1.3;
}
export function truckRearPoint(car: VehicleState, back = TRUCK_LENGTH / 2 + 1.4): Vec2 {
  const f = forwardOf(car);
  return { x: car.x - f.x * back, z: car.z - f.z * back };
}

function beginAlarm(s: GameState, run: ArmoredRun): void {
  if (run.phase !== 'route') return;
  run.phase = 'alarm'; run.phaseTime = 0; run.alarmAt = -1; run.dwell = 0; run.stuck = 0;
}

/** Weapon and blast damage to the active truck. Returns the chassis damage that still applies. */
export function armoredDamage(s: GameState, car: VehicleState, amount: number, source: DamageSource,
  from: Vec2 | undefined, dx: number, dz: number): number | undefined {
  const run = s.armored.run;
  if (!run || car.id !== run.vehicleId || !(amount > 0)) return undefined;
  if (run.phase === 'route') beginAlarm(s, run);
  if (run.phase === 'lockdown') {
    let rear = false;
    if (source === 'explosion') {
      // The push points from the blast into the truck; a blast behind pushes it forward.
      const length = Math.hypot(dx, dz) || 1, f = forwardOf(car);
      rear = (dx * f.x + dz * f.z) / length > .35;
    } else rear = !!from && atTruckRear(car, from);
    if (rear) {
      run.door = Math.max(0, run.door - amount * (ARMORED.doorFactor[source] ?? 0));
      if (source === 'explosion') run.burned = Math.min(.36, run.burned + ARMORED.blastBurn);
    }
    return amount * .1;
  }
  return run.phase === 'breached' ? 0 : amount * ARMORED.chassisShare;
}
/** Ramming. Only counts when the player's own vehicle is the one making contact. */
export function armoredRam(s: GameState, car: VehicleState, amount: number, contact: Vec2): number | undefined {
  const run = s.armored.run;
  if (!run || car.id !== run.vehicleId) return undefined;
  const mine = s.vehicles.find(v => v.id === s.player.vehicleId);
  if (!mine || distance(mine, car) > 10) return run.phase === 'lockdown' || run.phase === 'breached' ? 0 : amount * .4;
  return armoredDamage(s, car, amount, 'vehicle', contact, car.x - mine.x, car.z - mine.z);
}
export function armoredHealthFloor(s: GameState, car: VehicleState): void {
  if (s.armored.run?.vehicleId === car.id) car.health = Math.max(car.health, ARMORED.chassisFloor);
}

/** Driving orders for the truck. Undefined for every other vehicle. */
export function armoredDriving(s: GameState, car: VehicleState): 'hold' | { speed: number; yieldToPeople: boolean } | undefined {
  const run = s.armored.run;
  if (!run || car.id !== run.vehicleId) return undefined;
  if (run.phase === 'lockdown' || run.phase === 'breached') return 'hold';
  if (run.phase === 'alarm') return { speed: ARMORED.flee, yieldToPeople: false };
  return run.dwell > 0 ? 'hold' : { speed: ARMORED.cruise, yieldToPeople: true };
}

function serviceOpen(s: GameState): boolean {
  const hour = worldClock(s.time).hour, [open, close] = ARMORED.serviceHours;
  return hour >= open && hour < close;
}

function routeTruck(car: VehicleState, to: Vec2, hooks: ArmoredHooks): void {
  const route = hooks.route(car, to);
  car.route = route.length ? route : [{ ...to }]; car.routeIndex = 0; car.aiTimer = 0; car.stuckTimer = 0;
}

function trySpawn(s: GameState, hooks: ArmoredHooks): void {
  const p = s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
  const candidates = ARMORED_STOPS.filter(stop => {
    const gap = distance(stop.at, p);
    return gap >= ARMORED.spawnMin && gap <= ARMORED.spawnMax && hooks.hidden(stop.at);
  });
  if (!candidates.length) return;
  const start = candidates[Math.floor(roll(s, 1) * candidates.length)];
  // Collections run toward the player's neighborhood first, then on through the city.
  const onward = ARMORED_STOPS.filter(stop => stop !== start)
    .sort((a, b) => distance(a.at, p) - distance(b.at, p)).slice(0, 4);
  if (!onward.length) return;
  const heading = Math.atan2(onward[0].at.x - start.at.x, -(onward[0].at.z - start.at.z));
  const serial = ++s.armored.serial;
  const car = hooks.spawnVehicle(`${ARMORED_TRUCK_PREFIX}${serial}`, ARMORED.modelId, start.at, heading);
  if (!car) return;
  const route = ARMORED_ROUTES[Math.floor(roll(s, 2) * ARMORED_ROUTES.length)];
  car.driver = 'traffic'; car.role = 'mission'; car.name = `Crown Armored · ${route}`; car.health = 100;
  s.armored.run = { vehicleId: car.id, route, phase: 'route', stops: onward.map(stop => ({ ...stop.at })), stopIndex: 0,
    dwell: 0, door: ARMORED.door, doorMax: ARMORED.door, stage: 0, alarmAt: 0, lockedAt: 0, responseAt: 0, responders: [],
    portCooldown: 1, burned: 0, stuck: 0, phaseTime: 0, spawnedAt: s.time };
  routeTruck(car, s.armored.run.stops[0], hooks);
  if (s.armored.sighted < 2 && s.armored.robberies === 0) {
    s.armored.sighted++;
    hooks.emit('mission', 'ca_sighted', { ref: route, x: car.x, z: car.z,
      text: `Crown Armored ${route} is running collections nearby. Stop the truck, beat the rear doors open, keep the bags.` });
  }
}

function endRun(s: GameState, hooks: ArmoredHooks, key: string, text: string): void {
  const run = s.armored.run;
  if (!run) return;
  const car = armoredTruck(s);
  if (car) { car.driver = null; car.role = 'parked'; car.siren = false; car.route = []; car.vx = car.vz = car.speed = 0; }
  s.armored.run = null;
  s.armored.cooldownUntil = s.time + ARMORED.cooldown;
  hooks.emit('mission', key, { ref: run.route, text });
}

function spawnBags(s: GameState, car: VehicleState, run: ArmoredRun): void {
  const [low, high] = ARMORED.bags;
  const count = low + Math.floor(roll(s, 11) * (high - low + 1));
  const dye = roll(s, 12) < ARMORED.dyeChance ? Math.floor(roll(s, 13) * count) : -1;
  const tracker = count >= 4 && roll(s, 14) < ARMORED.trackerChance ? Math.floor(roll(s, 15) * count) : -1;
  const f = forwardOf(car), side = { x: -f.z, z: f.x };
  s.armored.bags = Array.from({ length: count }, (_, i): ArmoredBag => {
    const back = TRUCK_LENGTH / 2 + 1.1 + (i % 2) * .9, across = (Math.floor(i / 2) - (count - 1) / 4) * 1.15;
    const [lowValue, highValue] = ARMORED.bagValue;
    const value = Math.round((lowValue + roll(s, 20 + i) * (highValue - lowValue)) * (1 - run.burned) / 100) * 100;
    return { id: `bag-${s.armored.serial}-${i}`, x: car.x - f.x * back + side.x * across, z: car.z - f.z * back + side.z * across,
      value, dye: i === dye, tracker: i === tracker && i !== dye, carried: false, dyeAt: 0, burst: false, stripped: false };
  });
}

function spawnResponders(s: GameState, car: VehicleState, run: ArmoredRun, hooks: ArmoredHooks): void {
  const away = { x: car.x - s.player.x, z: car.z - s.player.z }, length = Math.hypot(away.x, away.z) || 1;
  const base = Math.atan2(away.x / length, -(away.z / length));
  for (let i = 0; i < 2; i++) {
    for (let attempt = 0; attempt < 10; attempt++) {
      const angle = base + (i ? .7 : -.7) + (attempt % 2 ? 1 : -1) * attempt * .35, radius = 19 + attempt;
      const at = { x: car.x + Math.sin(angle) * radius, z: car.z - Math.cos(angle) * radius };
      if (!hooks.clear(at, .7)) continue;
      const id = `${ARMORED_RESPONDER_PREFIX}${s.armored.serial}-${i}`;
      if (s.peds.some(ped => ped.id === id)) break;
      const guard = createActor(id, 'incident-hostile', at, Math.atan2(s.player.x - at.x, -(s.player.z - at.z)));
      guard.health = 80; guard.mode = 'chase'; guard.awareness = 1; guard.attackCooldown = 1.5 + i * .6;
      s.peds.push(guard); run.responders.push(id);
      break;
    }
  }
  if (run.responders.length) hooks.emit('mission', 'ca_response', { x: car.x, z: car.z,
    text: 'Crown response on scene. Two armed guards are coming for the truck.' });
}

function shootAtPlayer(s: GameState, from: Vec2, damage: number, chance: number, instigatorId: string, hooks: ArmoredHooks): void {
  const length = Math.max(.01, distance(from, s.player));
  const dx = (s.player.x - from.x) / length, dz = (s.player.z - from.z) / length;
  const exposed = !s.player.vehicleId && s.foot.dodgeTimer <= 0 && s.player.damageCooldown <= 0;
  const hit = exposed && roll(s, Math.floor(s.time * 31)) < chance * (s.player.sprinting ? .6 : 1);
  const miss = { x: s.player.x + (roll(s, 5) - .5) * 2.4, z: s.player.z + (roll(s, 6) - .5) * 2.4 };
  const end = hit ? s.player : miss;
  hooks.emit('combat', 'ca_shot', { x: from.x, z: from.z, ref: instigatorId, shot: {
    weapon: 'sidearm', instigatorId, fromX: from.x + dx * .6, fromZ: from.z + dz * .6, toX: end.x, toZ: end.z, hitKind: hit ? 'flesh' : 'concrete' } });
  if (!hit) return;
  const dealt = applyPlayerDamage(s, damage);
  s.player.damageCooldown = .6;
  hooks.emit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, value: dealt, impact: {
    source: 'firearm', targetKind: 'player', targetId: 'player', instigatorId, directionX: dx, directionZ: dz,
    damage: dealt, fatal: s.player.health <= 0, strength: .4 } });
}

function stepResponders(s: GameState, run: ArmoredRun, dt: number, w: WorldDefinition, hooks: ArmoredHooks): void {
  for (const id of run.responders) {
    const guard = s.peds.find(ped => ped.id === id);
    if (!guard || guard.health <= 0 || guard.stunTimer > 0) continue;
    const gap = distance(guard, s.player);
    guard.mode = 'chase';
    if (gap > 9.5) walkTo(guard, s.player, 3.7, dt, s, w, 8);
    guard.heading = Math.atan2(s.player.x - guard.x, -(s.player.z - guard.z));
    if (gap < ARMORED.responderRange && guard.attackCooldown <= 0 && !s.player.vehicleId) {
      guard.attackCooldown = 1.9 + roll(s, guard.x * 7) * .9;
      shootAtPlayer(s, guard, ARMORED.responderDamage, .42, guard.id, hooks);
    }
  }
}

function payInstallments(s: GameState, hooks: ArmoredHooks): void {
  if (!s.armored.installments.length || s.recoveryTimer > 0) return;
  const due = s.armored.installments.filter(item => item.at <= s.time);
  if (!due.length) return;
  s.armored.installments = s.armored.installments.filter(item => item.at > s.time);
  for (const item of due) {
    let text = '';
    if (item.item && isEquipment(item.item) && grantSupply(s, item.item, item.quantity ?? 1)) text = item.note;
    else if (item.item) item.cash += 1500;
    const cash = Math.max(0, Math.min(item.cash, CASH_LIMIT - Math.floor(s.player.cash)));
    s.player.cash += cash;
    text = [cash ? `${money(cash)} washed and paid.` : '', text].filter(Boolean).join(' ');
    const left = s.armored.installments.length;
    hooks.emit('mission', 'ca_installment', { value: cash, text: `${text} ${left ? `${left} more coming.` : 'That clears the Crown money.'}` });
  }
  if (hooks.canCapture()) hooks.capture();
}

/** Stores a supply item exactly like the lottery's prize packs; false when the slot is full. */
export function grantSupply(s: GameState, id: EquipmentId, quantity: number): boolean {
  const definition = WEAPONS[id], ammo = s.combat.ammo[id];
  if (!definition || !ammo || quantity <= 0) return false;
  if (definition.magazineSize + definition.maxReserve - ammo.magazine - ammo.reserve < quantity) return false;
  const loaded = Math.min(quantity, definition.magazineSize - ammo.magazine);
  if (!s.combat.owned.includes(id)) s.combat.owned.push(id);
  ammo.magazine += loaded; ammo.reserve += quantity - loaded;
  s.arsenal.inventoryRevision++;
  return true;
}

function policeNear(s: GameState, p: Vec2, radius: number): boolean {
  return s.vehicles.some(car => car.role === 'police' && car.health > 0 && distance(car, p) < radius)
    || s.peds.some(ped => ped.role === 'officer' && ped.health > 0 && distance(ped, p) < radius);
}

export function stepArmored(s: GameState, input: GameInput, dt: number, w: WorldDefinition, hooks: ArmoredHooks): void {
  payInstallments(s, hooks);
  const state = s.armored;
  const run = state.run;
  if (!run) {
    // Tidy emptied trucks and Crown's leftovers once nobody can see them go.
    s.vehicles = s.vehicles.filter(car => !car.id.startsWith(ARMORED_TRUCK_PREFIX) || car.id === s.player.vehicleId
      || distance(car, s.player) < 260 || !hooks.hidden(car));
    s.peds = s.peds.filter(ped => !ped.id.startsWith(ARMORED_RESPONDER_PREFIX) || distance(ped, s.player) < 160 || !hooks.hidden(ped));
    state.spawnCheck -= dt;
    if (state.spawnCheck <= 0) {
      state.spawnCheck = 6;
      if (s.time >= state.cooldownUntil && serviceOpen(s) && s.wanted.phase === 'clear' && !state.bags.length
        && !s.venue && !s.safehouse.inside && !s.yard && !s.racing.active && !s.industrial.active && !s.rare.active
        && s.recoveryTimer <= 0 && s.player.x < 612 && s.heist.stage !== 'walk' && cityCanStart(s)) trySpawn(s, hooks);
    }
  } else {
    const car = armoredTruck(s);
    run.phaseTime += dt;
    if (!car) { s.armored.run = null; state.cooldownUntil = s.time + ARMORED.cooldown; }
    else if (run.phase === 'route') {
      if (distance(car, s.player) > ARMORED.despawn && hooks.hidden(car)) {
        s.vehicles = s.vehicles.filter(v => v !== car); s.armored.run = null; state.cooldownUntil = s.time + 40;
      } else if (run.dwell > 0) {
        run.dwell -= dt;
        if (run.dwell <= 0) {
          run.stopIndex = (run.stopIndex + 1) % run.stops.length;
          routeTruck(car, run.stops[run.stopIndex], hooks);
        }
      } else if (distance(car, run.stops[run.stopIndex]) < 9 && car.speed < 2.4) run.dwell = ARMORED.dwell;
      else if (car.stuckTimer > 2 && car.reverseTimer <= 0 && run.phaseTime > 4) {
        run.phaseTime = 0; routeTruck(car, run.stops[run.stopIndex], hooks);
      }
    } else if (run.phase === 'alarm') {
      if (run.alarmAt < 0) {
        run.alarmAt = s.time;
        // Flee toward the stop farthest from the attacker.
        const far = [...ARMORED_STOPS].sort((a, b) => distance(b.at, s.player) - distance(a.at, s.player))
          .find(stop => distance(stop.at, car) < 700) ?? ARMORED_STOPS[0];
        routeTruck(car, far.at, hooks);
        hooks.reportCrime(2, car);
        hooks.emit('mission', 'ca_alarm', { ref: run.route, x: car.x, z: car.z,
          text: `${run.route} hit the panic button. The crew are running for Crown's depot.` });
      }
      const near = distance(car, s.player) < 26;
      run.stuck = car.speed < 1.6 && near ? run.stuck + dt : Math.max(0, run.stuck - dt * .5);
      if (car.health <= 58 || run.stuck > 2.2) {
        run.phase = 'lockdown'; run.phaseTime = 0; run.lockedAt = s.time; run.responseAt = s.time + ARMORED.responseDelay;
        car.route = []; car.vx *= .3; car.vz *= .3;
        hooks.emit('mission', 'ca_lockdown', { ref: run.route, x: car.x, z: car.z,
          text: 'The truck is dead in the road and the crew have sealed themselves in. Beat the rear doors open.' });
      } else if (run.phaseTime > 70 || distance(car, s.player) > 190 && hooks.hidden(car)) {
        endRun(s, hooks, 'ca_escaped', `${run.route} got away. Crown will be running doubled crews for a while.`);
      }
    } else if (run.phase === 'lockdown') {
      car.vx *= Math.exp(-4 * dt); car.vz *= Math.exp(-4 * dt);
      const ratio = run.door / run.doorMax;
      const stage = ratio <= 0 ? 4 : ratio < .25 ? 3 : ratio < .5 ? 2 : ratio < .78 ? 1 : 0;
      if (stage > run.stage) {
        run.stage = stage;
        if (stage === 2) hooks.reportCrime(3, car);
        if (stage < 4) hooks.emit('mission', stage === 1 ? 'ca_dented' : stage === 2 ? 'ca_buckled' : 'ca_hinges',
          { ref: run.route, x: car.x, z: car.z, value: Math.round(ratio * 100) });
      }
      if (run.responders.length === 0 && s.time >= run.responseAt) spawnResponders(s, car, run, hooks);
      stepResponders(s, run, dt, w, hooks);
      run.portCooldown -= dt;
      if (run.portCooldown <= 0 && !s.player.vehicleId && distance(car, s.player) < ARMORED.portRange && !atTruckRear(car, s.player)) {
        run.portCooldown = ARMORED.portInterval + roll(s, 40) * .8;
        const f = forwardOf(car), side = Math.sign((s.player.x - car.x) * -f.z + (s.player.z - car.z) * f.x) || 1;
        const port = { x: car.x + -f.z * side * (TRUCK_WIDTH / 2 + .1), z: car.z + f.x * side * (TRUCK_WIDTH / 2 + .1) };
        if (run.phaseTime > 3 && roll(s, 41) < .55) hooks.emit('mission', 'ca_port', { ref: run.route, x: port.x, z: port.z });
        shootAtPlayer(s, port, ARMORED.portDamage, .5, car.id, hooks);
      }
      if (run.door <= 0) {
        run.phase = 'breached'; run.phaseTime = 0;
        spawnBags(s, car, run);
        hooks.reportCrime(3, car);
        hooks.emit('mission', 'ca_breached', { ref: run.route, x: car.x, z: car.z, value: state.bags.length,
          text: `The doors are open. ${state.bags.length} bags on the road. Grab them and go.` });
        if (!state.badge) {
          state.badge = true;
          hooks.emit('mission', 'ca_badge', { text: `Taken from the messenger's belt: ${ARMORED_BADGE}.` });
        }
      }
    } else if (run.phase === 'breached') {
      stepResponders(s, run, dt, w, hooks);
      const loose = state.bags.filter(bag => !bag.carried);
      const carrying = state.bags.some(bag => bag.carried);
      if (!loose.length || carrying && distance(car, s.player) > 75) {
        state.bags = state.bags.filter(bag => bag.carried);
        endRun(s, hooks, 'ca_cleared', carrying ? 'Crown will count what is missing by tonight. Lose the police, then get the bags to Augie.' : 'The truck is empty.');
      }
    }
  }
  // Carried bags: dye packs, the transponder and the hold to cut it out.
  const carried = carriedBags(s);
  for (const bag of carried) if (bag.dye && !bag.burst && s.time >= bag.dyeAt) {
    bag.burst = true;
    hooks.emit('mission', 'ca_dye', { x: s.player.x, z: s.player.z, text: 'Dye pack! One bag just went off. That money is stained now.' });
  }
  const tracker = liveTracker(s);
  if (tracker) {
    state.pingTimer -= dt;
    if (state.pingTimer <= 0) {
      state.pingTimer = ARMORED.ping;
      const at = s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
      hooks.reportCrime(1, at);
      hooks.emit('mission', 'ca_ping', { x: at.x, z: at.z, text: 'Crown’s transponder just pinged your position. Stop somewhere quiet and cut it out.' });
    }
    const cutting = !!input.interact && !s.player.vehicleId && !vehicleNearby(s) && !policeNear(s, s.player, 30) && s.recoveryTimer <= 0;
    state.stripTimer = cutting ? state.stripTimer + dt : 0;
    if (state.stripTimer >= ARMORED.strip) {
      tracker.stripped = true; state.stripTimer = 0;
      hooks.emit('mission', 'ca_stripped', { text: 'Transponder out and crushed under your heel. They are blind now.' });
    }
  } else state.stripTimer = 0;
}

export function armoredPrompt(s: GameState): string | null {
  if (s.player.vehicleId) return null;
  const run = s.armored.run;
  if (run?.phase === 'breached') {
    const bag = s.armored.bags.filter(item => !item.carried && distance(item, s.player) < 1.9)
      .sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
    if (bag) return `Grab the cash bag · ${money(bag.value)}`;
  }
  if (liveTracker(s) && !vehicleNearby(s)) {
    if (policeNear(s, s.player, 30)) return 'Transponder · lose the police before cutting it out';
    if (distance(s.player, FENCE.drop) > 4) return 'Hold to cut out Crown’s transponder';
  }
  if (carriedBags(s).length && distance(s.player, FENCE.drop) < 3.4)
    return s.wanted.phase !== 'clear' ? 'Lose the police before the drop' : liveTracker(s) ? 'Cut out the transponder before the drop' : 'Drop the bags in drum six';
  return null;
}

/** Edge-triggered interact; returns true when the press belonged to the robbery. */
export function armoredInteract(s: GameState, hooks: ArmoredHooks): boolean {
  if (s.player.vehicleId) return false;
  const run = s.armored.run;
  if (run?.phase === 'breached') {
    const bag = s.armored.bags.filter(item => !item.carried && distance(item, s.player) < 1.9)
      .sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
    if (bag) {
      bag.carried = true; bag.dyeAt = s.time + 8 + roll(s, 50) * 5;
      const left = s.armored.bags.filter(item => !item.carried).length;
      hooks.emit('mission', 'ca_bag', { value: bag.value, x: bag.x, z: bag.z,
        text: `${money(bag.value)} bag${bag.tracker ? ' · something inside it is blinking' : ''}. ${left ? `${left} left on the road.` : 'That is all of it.'}` });
      return true;
    }
  }
  const bags = carriedBags(s);
  if (bags.length && distance(s.player, FENCE.drop) < 3.4) {
    if (s.wanted.phase !== 'clear') { hooks.emit('mission', 'ca_blocked', { text: 'Augie will not touch it with police on you.' }); return true; }
    if (liveTracker(s)) { hooks.emit('mission', 'ca_blocked', { text: 'There is still a transponder in one of the bags. Cut it out first.' }); return true; }
    settleDrop(s, bags, hooks);
    return true;
  }
  // The hold to cut the transponder starts on the press; keep the press from entering a car.
  return !!liveTracker(s) && !vehicleNearby(s) && !policeNear(s, s.player, 30) && distance(s.player, FENCE.drop) > 4;
}
/** A press beside a car still enters the car; the transponder hold needs open ground. */
function vehicleNearby(s: GameState): boolean {
  return s.vehicles.some(car => car.health > 0 && distance(car, s.player) < 5.5);
}

function settleDrop(s: GameState, bags: ArmoredBag[], hooks: ArmoredHooks): void {
  const state = s.armored;
  const dyed = bags.some(bag => bag.burst);
  const gross = bags.reduce((sum, bag) => sum + bag.value * (bag.burst ? 1 - ARMORED.dyeLoss : 1), 0);
  const net = Math.round(gross * (1 - ARMORED.fenceCut));
  const first = Math.round(net * ARMORED.firstShare / 100) * 100;
  const rest = Math.max(0, net - first), count = ARMORED.installments;
  const kind = roll(s, 60) < .55 ? Math.floor(roll(s, 61) * count) : -1;
  const plan: ArmoredInstallment[] = [];
  for (let i = 0; i < count; i++) {
    const share = Math.round(rest / count / 100) * 100;
    const item = i === kind ? FENCE_ITEMS[Math.floor(roll(s, 62 + i) * FENCE_ITEMS.length)] : undefined;
    plan.push({ at: s.time + ARMORED.installmentGap * (i + 1), cash: item ? Math.round(share * .6 / 100) * 100 : share,
      ...(item ? { item: item.id, quantity: item.quantity } : {}), note: item?.note ?? '' });
  }
  const cash = Math.max(0, Math.min(first, CASH_LIMIT - Math.floor(s.player.cash)));
  s.player.cash += cash;
  const firstTime = !state.fenceMet;
  state.installments.push(...plan);
  state.bags = []; state.robberies = Math.min(1_000_000, state.robberies + 1); state.lastDropAt = s.time;
  state.fenceMet = true; state.cooldownUntil = s.time + ARMORED.cooldown; state.stripTimer = 0;
  hooks.capture();
  hooks.emit('mission', 'ca_drop', { value: cash, ref: firstTime ? 'first' : dyed ? 'dye' : 'repeat', x: FENCE.phone.x, z: FENCE.phone.z,
    text: `${money(cash)} now. Augie keeps ${Math.round(ARMORED.fenceCut * 100)}% for the wash and pays the other ${money(rest)} in ${count} installments${kind >= 0 ? ', one of them in kind' : ''}.` });
}

/** Recovery forfeits loose and carried bags. Installments already promised still arrive. */
export function forfeitArmored(s: GameState, hooks: Pick<ArmoredHooks, 'emit'>): void {
  const state = s.armored, carried = carriedBags(s);
  const value = carried.reduce((sum, bag) => sum + bag.value, 0);
  const run = state.run;
  if (run) {
    const car = armoredTruck(s);
    if (car) { car.driver = null; car.role = 'parked'; car.route = []; }
    state.run = null; state.cooldownUntil = s.time + ARMORED.cooldown;
  }
  state.bags = []; state.stripTimer = 0;
  if (value) hooks.emit('mission', 'ca_forfeit', { value, text: `${money(value)} in Crown bags lost. Nothing to show for it but bruises.` });
}

export function armoredObjective(s: GameState): Objective | undefined {
  const run = s.armored.run, car = armoredTruck(s), bags = carriedBags(s);
  if (run && car && run.phase === 'alarm') return { title: `Stop ${car.name}`, detail: 'The crew are running for the depot. Ram it, shoot it up or box it in before it gets away.',
    target: { x: car.x, z: car.z }, label: `CROWN ARMORED · ${run.route}`, progress: Math.min(1, run.phaseTime / 70) };
  if (run && car && run.phase === 'lockdown') {
    const response = Math.max(0, Math.ceil(run.responseAt - s.time));
    return { title: 'Get through the rear doors', detail: `Half-inch plate. Bullets spark off it; hammers, crowbars, rams and explosives work, and blasts burn some cash. Stay off the gun ports at the sides.${response ? ` Crown response in ${response}s.` : ' Crown response is on scene.'}`,
      target: truckRearPoint(car), label: `REAR DOORS · ${Math.ceil(run.door / run.doorMax * 100)}% INTACT`, progress: 1 - run.door / run.doorMax };
  }
  if (run && run.phase === 'breached') {
    const loose = s.armored.bags.filter(bag => !bag.carried);
    const next = loose.sort((a, b) => distance(a, s.player) - distance(b, s.player))[0];
    if (next) return { title: 'Grab the bags', detail: `${loose.length} bags on the road behind the truck. Every second here is a second closer to cuffs.`,
      target: { x: next.x, z: next.z }, label: `CASH BAGS · ${bags.length} CARRIED`, progress: bags.length / Math.max(1, s.armored.bags.length) };
  }
  if (!bags.length) return;
  const value = bags.reduce((sum, bag) => sum + bag.value, 0);
  if (s.wanted.phase !== 'clear') return { title: 'Lose the police', detail: liveTracker(s) ? 'One bag carries Crown’s transponder. It keeps telling them where you are until you cut it out.' : 'The bags are only money once nobody is following you.',
    target: null, label: `${money(value)} IN CROWN BAGS`, progress: .5 };
  if (liveTracker(s)) return { title: 'Cut out the transponder', detail: 'Get out somewhere quiet with no police in sight, then hold the interact key until it is out.',
    target: null, label: 'CROWN TRANSPONDER · LIVE', progress: s.armored.stripTimer / ARMORED.strip };
  return { title: `Take the bags to ${FENCE.name}`, detail: 'Brine Ship Repair, the dry dock. Drum six by the slipway. Augie calls the yard booth when they are in.',
    target: { ...FENCE.drop }, label: 'BRINE SHIP REPAIR · DRUM SIX', progress: .8 };
}

/** The score stays hot while the player is working the doors. */
export function armoredThemeHot(s: GameState): boolean {
  const run = s.armored.run, car = armoredTruck(s);
  return !!run && !!car && (run.phase === 'lockdown' || run.phase === 'alarm') && distance(car, s.player) < 45;
}

export interface ArmoredPropView extends Vec2 { id: string; kind: 'bag' | 'drum' | 'doors'; heading: number; label?: string; status: number; tracker?: boolean }
/** Presentation only: loose bags, Augie's drum and the state of the rear doors. */
export function armoredProps(s: GameState): ArmoredPropView[] {
  const props: ArmoredPropView[] = [];
  const run = s.armored.run, car = armoredTruck(s);
  if (run && car && (run.phase === 'lockdown' || run.phase === 'breached')) {
    const rear = truckRearPoint(car, TRUCK_LENGTH / 2 + .02);
    props.push({ id: 'doors', kind: 'doors', x: rear.x, z: rear.z, heading: car.heading, status: run.phase === 'breached' ? 1 : 1 - run.door / run.doorMax });
  }
  for (const bag of s.armored.bags) if (!bag.carried)
    props.push({ id: bag.id, kind: 'bag', x: bag.x, z: bag.z, heading: 0, status: 0, label: money(bag.value), tracker: bag.tracker });
  if (carriedBags(s).length) props.push({ id: 'drum', kind: 'drum', x: FENCE.drop.x, z: FENCE.drop.z, heading: 0, status: 0, label: 'DRUM SIX' });
  return props;
}
