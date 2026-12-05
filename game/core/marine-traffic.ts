import { MARINE_BOUNDS, MARINE_ROUTES, MARINE_WATER_LEVEL, MARINAS, supportsMarineWorld, type Marina } from '../marine-world';
import { vehicleDefinition, vehicleSpec } from '../vehicle-catalog';
import { watercraftProfile } from '../watercraft-roster';
import { clearMarineSegment, findMarineRoute, marineHullFits, marineWaterAt, nearestMarineWater } from './marine-navigation';
import { ensureWatercraft, isWatercraft, marineCanSee, type WatercraftHooks } from './watercraft';
import { responseProfile } from './police-response';
import { policeAgencyMayRespond, policeUnitProfile } from '../police-fleet';
import { policeIdentifies } from './police-identification';
import { policeHuntOrder, reportPoliceHuntProgress } from './police-hunt';
import { streetLineOfSight } from './street-senses';
import type { GameInput, GameState, Vec2, VehicleState, ViewBounds, WorldDefinition } from './types';

// Retained hulls leave room for civilian activity, temporary transport and police responses.
export const MARINE_RETAINED_LIMIT = 32;
export const MARINE_VEHICLE_BUDGET = 48;
const CIVILIAN_BUDGET = 12, POLICE_BUDGET = 3;
export const MARINE_ARREST_HOLD = 4;
const MARINE_RESPONSE_DELAY = 10;
const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const angle = (value: number): number => Math.atan2(Math.sin(value), Math.cos(value));
const headingTo = (a: Vec2, b: Vec2): number => Math.atan2(b.x - a.x, a.z - b.z);
const idle = (): GameInput => ({ throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false });
const hash = (text: string): number => { let value = 2166136261; for (const character of text) value = Math.imul(value ^ character.charCodeAt(0), 16777619); return value >>> 0; };
const civilianModels = ['needle-jetski', 'pelican-skiff', 'mako-runabout', 'skipper-cruiser', 'pelican-skiff', 'beacon-rescue', 'needle-jetski', 'breakwater-tug', 'mako-runabout'] as const;
const civilianColors = [0x537f79, 0xbd674a, 0xe0c897, 0x5085a0, 0x728563, 0xb4b5a2, 0xd9a04f];

type SailingMode = 'cruise' | 'approach' | 'berth' | 'depart' | 'pursuit' | 'retire';
interface SailingMemory {
  mode: SailingMode; dock?: Marina; approachReached: boolean; backingOut: boolean;
  waitingUntil: number; nextDockAt: number; repathAt: number;
  destination?: Vec2; path: Vec2[]; cursor: number; clearance: number; nextWarning: number; firstSeen: number;
}
const sailing = new WeakMap<VehicleState, SailingMemory>();
interface Director { nextAmbient: number; nextPolice: number; serial: number; wanted: GameState['wanted'] }
const directors = new WeakMap<GameState, Director>();
const wreckedSince = new WeakMap<VehicleState, number>();
const crewRestored = new WeakSet<VehicleState>();
interface ArrestMemory { wanted: GameState['wanted']; unit: string; target: string; held: number }
const arrests = new WeakMap<GameState, ArrestMemory>();
const routinePatrol = (car: VehicleState): boolean => car.id.startsWith('marine-patrol-');
function marineSlotAvailable(state: GameState, maxVehicles: number, reservePolice = false): boolean {
  const boats = state.vehicles.filter(isWatercraft);
  const reserved = reservePolice ? Math.max(0, POLICE_BUDGET - boats.filter(car => car.driver === 'police' && car.health > 0).length) : 0;
  return state.vehicles.length < maxVehicles && boats.length < MARINE_VEHICLE_BUDGET - reserved;
}
function marineInterest(point: Vec2): boolean {
  return marineWaterAt(point) || point.z >= MARINE_BOUNDS.minZ - 13
    && distance(point, nearestMarineWater(point, .2)) < 18;
}

function targetOf(state: GameState): Vec2 {
  return state.vehicles.find(car => car.id === state.player.vehicleId) ?? state.player;
}
function inView(point: Vec2, view?: ViewBounds): boolean {
  return !!view && point.x >= view.minX - 24 && point.x <= view.maxX + 24 && point.z >= view.minZ - 24 && point.z <= view.maxZ + 24;
}
function offscreen(point: Vec2, state: GameState, view?: ViewBounds): boolean {
  return distance(point, targetOf(state)) > 145 && !inView(point, view);
}
function referenced(state: GameState, car: VehicleState): boolean {
  return car.id === state.player.vehicleId || car.driver === 'player'
    || Object.values(state.protagonists.poses).some(pose => pose.vehicleId === car.id)
    || state.peds.some(ped => ped.vehicleId === car.id);
}
function directorFor(state: GameState): Director {
  let result = directors.get(state);
  if (!result) {
    const serial = state.vehicles.reduce((maximum, car) => {
      const match = /^marine-(?:ambient|police|patrol)-(\d+)$/.exec(car.id);
      return match ? Math.max(maximum, Number(match[1]) + 1) : maximum;
    }, 0);
    result = { nextAmbient: state.time + 25, nextPolice: state.time + MARINE_RESPONSE_DELAY, serial, wanted: state.wanted };
    directors.set(state, result);
  }
  if (result.wanted !== state.wanted) { result.wanted = state.wanted; result.nextPolice = state.time + MARINE_RESPONSE_DELAY; }
  return result;
}
/** Restoring a checkpoint reuses GameState identity but can import later-generation hulls. */
function nextMarineId(state: GameState, director: Director, kind: 'ambient' | 'police' | 'patrol'): string {
  let id: string;
  do { id = `marine-${kind}-${director.serial++}`; }
  while (state.vehicles.some(car => car.id === id) || state.checkpoint?.watercraft?.some(car => car.id === id));
  return id;
}
function routeForModel(modelId: string): string {
  const hull = watercraftProfile(modelId)?.hull;
  return hull === 'fishing' ? 'netters' : hull === 'tug' || hull === 'police' ? 'pilot-channel'
    : hull === 'jet-ski' || hull === 'runabout' ? 'breakwater-run' : 'inner-harbor';
}
function assignCircuit(car: VehicleState, routeId = routeForModel(car.modelId), start = 0): void {
  const route = MARINE_ROUTES.find(candidate => candidate.id === routeId) ?? MARINE_ROUTES[0];
  ensureWatercraft(car).routeId = route.id;
  car.route = route.points.map(point => ({ ...point }));
  car.routeIndex = ((start % car.route.length) + car.route.length) % car.route.length;
}
function createBoat(id: string, modelId: string, point: Vec2, heading: number,
  driver: VehicleState['driver'], role: VehicleState['role'] = driver === 'police' ? 'marine-police' : driver ? 'traffic' : 'parked'): VehicleState | undefined {
  const model = vehicleDefinition(modelId);
  if (!model || !watercraftProfile(modelId)) return;
  const car: VehicleState = {
    id, kind: model.kind, modelId, role, name: model.name, x: point.x, z: point.z, heading,
    previous: { ...point, heading }, vx: 0, vz: 0, speed: 0, health: 100, color: model.spec.color,
    steering: 0, wheelSpin: 0, brakeLight: false, siren: false, driver,
    route: [], routeIndex: 0, aiTimer: 0, stuckTimer: 0, reverseTimer: 0, damageCooldown: 0, wreckTimer: 0,
  };
  ensureWatercraft(car); assignCircuit(car); return car;
}
function memoryFor(state: GameState, car: VehicleState): SailingMemory {
  let memory = sailing.get(car);
  if (memory) return memory;
  const home = MARINAS.find(candidate => car.id === `marine-${candidate.id}`);
  const dock = car.marine?.moored ? MARINAS.find(candidate => distance(car, candidate.berth) < 10) ?? home : home;
  memory = {
    mode: dock && car.marine?.moored ? 'berth' : 'cruise', dock,
    approachReached: false, backingOut: false,
    waitingUntil: state.time + 18 + hash(car.id) % 19,
    nextDockAt: state.time + 70 + hash(car.id) % 80, repathAt: 0,
    path: [], cursor: 0, clearance: 0, nextWarning: 0, firstSeen: 0,
  };
  sailing.set(car, memory); return memory;
}

/** Fixed access boats and a deterministic living harbor; street traffic never picks these models. */
export function spawnMarinaFleet(state: GameState, world: WorldDefinition, maxVehicles = Infinity): void {
  if (!supportsMarineWorld(world)) return;
  for (const dock of MARINAS) {
    const id = `marine-${dock.id}`;
    if (state.vehicles.some(car => car.id === id)) continue;
    if (!marineSlotAvailable(state, maxVehicles, true)) break;
    const crew = dock.kind === 'fishing' || dock.kind === 'work' || dock.id === 'south-ferry';
    const car = createBoat(id, dock.modelId, dock.berth, dock.heading, crew ? 'traffic' : null);
    if (!car) continue;
    car.color = dock.color; ensureWatercraft(car).moored = true; state.vehicles.push(car);
  }
  const director = directorFor(state);
  let count = state.vehicles.filter(car => isWatercraft(car) && car.driver === 'traffic').length;
  for (let index = 0; count < CIVILIAN_BUDGET && index < civilianModels.length
    && marineSlotAvailable(state, maxVehicles, true); index++) {
    const modelId = civilianModels[index], routeId = index === 3 ? 'outer-bay' : routeForModel(modelId);
    const route = MARINE_ROUTES.find(candidate => candidate.id === routeId)!;
    const waypoint = (index * 3 + 1) % route.points.length, point = route.points[waypoint];
    if (state.vehicles.some(car => isWatercraft(car) && distance(car, point) < 16)) continue;
    const car = createBoat(nextMarineId(state, director, 'ambient'), modelId, point,
      headingTo(point, route.points[(waypoint + 1) % route.points.length]), 'traffic');
    if (!car) continue;
    car.color = civilianColors[index % civilianColors.length]; assignCircuit(car, route.id, waypoint + 1);
    state.vehicles.push(car); count++;
  }
  if (!state.vehicles.some(car => routinePatrol(car) && car.driver === 'police' && car.health > 0)
    && marineSlotAvailable(state, maxVehicles)) {
    const id = state.vehicles.some(car => car.id === 'marine-patrol-0') ? nextMarineId(state, director, 'patrol') : 'marine-patrol-0';
    const patrol = createBoat(id, 'vesper-police-boat', { x: 491, z: 232 }, 1.8, 'police');
    if (patrol) { assignCircuit(patrol, 'pilot-channel', 2); state.vehicles.push(patrol); }
  }
}

function berthAvailable(state: GameState, car: VehicleState, dock: Marina): boolean {
  return dock.kind !== 'police' && state.vehicles.every(other => other === car || !isWatercraft(other) || distance(other, dock.berth) > 12);
}
function cruiseTarget(state: GameState, car: VehicleState, memory: SailingMemory): { point: Vec2; speed: number; reverse?: boolean } {
  const marine = ensureWatercraft(car), spec = vehicleSpec(car);
  const circuit = MARINE_ROUTES.find(route => route.id === marine.routeId) ?? MARINE_ROUTES[0];
  if (!car.route.length) assignCircuit(car, circuit.id);
  if (memory.mode === 'pursuit' || memory.mode === 'retire') { memory.mode = 'cruise'; memory.path = []; }
  if (memory.mode === 'berth') {
    if (state.time < memory.waitingUntil) { marine.moored = true; return { point: car, speed: 0 }; }
    marine.moored = false; memory.mode = 'depart'; memory.path = [];
    memory.backingOut = Math.cos(car.heading) > 0;
  }
  if (memory.mode === 'depart' && memory.dock) {
    const point = { x: memory.dock.berth.x, z: 168 };
    if (car.z < 163) return { point, speed: memory.backingOut ? 3.1 : 4.2, reverse: memory.backingOut };
    memory.mode = 'cruise'; memory.path = []; memory.nextDockAt = state.time + 110 + hash(car.id) % 80;
  }
  if (memory.mode === 'cruise' && state.time >= memory.nextDockAt) {
    memory.nextDockAt = state.time + 20;
    const available = MARINAS.filter(dock => berthAvailable(state, car, dock)).sort((a, b) => distance(car, a.berth) - distance(car, b.berth));
    if (available[0] && distance(car, available[0].berth) < 300) {
      memory.dock = available[0]; memory.mode = 'approach'; memory.approachReached = false; memory.path = [];
    }
  }
  if (memory.mode === 'approach' && memory.dock) {
    if (!berthAvailable(state, car, memory.dock)) { memory.mode = 'cruise'; memory.path = []; memory.nextDockAt = state.time + 25; }
    else {
      const approach = { x: memory.dock.berth.x, z: 170 };
      if (distance(car, approach) < 4) { memory.approachReached = true; memory.path = []; }
      const point = memory.approachReached ? memory.dock.berth : approach, gap = distance(car, point);
      if (memory.approachReached && gap < 2.1 && car.speed < 1.25) {
        car.vx = car.vz = car.speed = 0; marine.moored = true; memory.mode = 'berth';
        memory.waitingUntil = state.time + 20 + hash(car.id) % 21; memory.path = [];
        return { point: car, speed: 0 };
      }
      return { point, speed: memory.approachReached ? clamp(gap * .38, .7, 3.8) : 5.2 };
    }
  }
  let point = car.route[car.routeIndex % car.route.length];
  if (distance(car, point) < Math.max(7, car.speed * .65)) {
    car.routeIndex = (car.routeIndex + 1) % car.route.length; point = car.route[car.routeIndex]; memory.path = [];
  }
  return { point, speed: spec.topSpeed * circuit.speedFactor * (marine.panicTimer > 0 ? .72 : 1) };
}

function policeTarget(state: GameState, car: VehicleState, memory: SailingMemory, world: WorldDefinition): { point: Vec2; speed: number } {
  const marine = ensureWatercraft(car), wanted = state.wanted;
  const active = wanted.tier > 0 && wanted.phase !== 'clear' && wanted.phase !== 'cooldown'
    && marineInterest(wanted.lastKnown);
  if (!active || marine.retiring) {
    car.siren = false;
    // The director can keep a routine launch on its circuit without allowing it
    // to join an already staffed response or refresh sight of a hidden suspect.
    if (routinePatrol(car)) return cruiseTarget(state, car, memory);
    marine.retiring = true; memory.mode = 'retire';
    const exits = [{ x: MARINE_BOUNDS.minX + 18, z: 651 }, { x: MARINE_BOUNDS.maxX - 18, z: 651 }, { x: 80, z: 676 }];
    exits.sort((a, b) => distance(b, wanted.lastKnown) - distance(a, wanted.lastKnown));
    return { point: exits[0], speed: 16 };
  }
  marine.moored = false; memory.mode = 'pursuit'; car.siren = true;
  const seen = policeIdentifies(state, car.id) && marineCanSee(state, car, world);
  const order = policeHuntOrder(state, car.id), tracking = seen && (!order || order.direct);
  const playerCar = tracking ? state.vehicles.find(candidate => candidate.id === state.player.vehicleId) : undefined;
  const known = tracking ? targetOf(state) : order?.target ?? wanted.lastKnown;
  const gap = distance(car, known), lead = tracking && playerCar ? clamp(gap / 42, .2, 1.5) : 0;
  let point: Vec2 = { x: known.x + (playerCar?.vx ?? 0) * lead, z: known.z + (playerCar?.vz ?? 0) * lead };
  if (!order && !seen && wanted.phase === 'search') {
    const units = state.vehicles.filter(unit => isWatercraft(unit) && unit.driver === 'police' && unit.health > 0 && !unit.marine?.retiring);
    const bearing = (units.indexOf(car) + 1) * Math.PI * .7;
    point = { x: known.x + Math.sin(bearing) * 20, z: known.z + Math.cos(bearing) * 20 };
  }
  if (tracking && gap < 24 && (!playerCar || playerCar.speed < 5)) {
    const side = hash(car.id) % 2 ? 1 : -1, heading = playerCar?.heading ?? state.player.heading;
    point = { x: known.x + Math.cos(heading) * side * 6.2, z: known.z + Math.sin(heading) * side * 6.2 };
  }
  point = nearestMarineWater(point, vehicleSpec(car).width / 2 + .6);
  const topSpeed = wanted.tier <= 2 ? 16 + wanted.tier * 2 : 31;
  const limit = order?.speed ?? topSpeed;
  const speed = gap < 25 ? clamp(distance(car, point) * .85, 0, Math.min(limit, tracking && playerCar && playerCar.speed > 5 ? topSpeed : 9))
    : Math.min(limit, tracking ? topSpeed : responseProfile(wanted.tier).searchSpeed + 4);
  return { point, speed };
}

function reportMarineSearch(state: GameState, car: VehicleState, point: Vec2, dt: number, world: WorldDefinition, blocked = false): void {
  const order = policeHuntOrder(state, car.id);
  if (car.marine?.retiring || !order) return;
  const arrived = distance(car, point) <= Math.max(6, vehicleSpec(car).length * .65)
    && clearMarineSegment(car, point, .15) && streetLineOfSight(state, car, order.target, world);
  // A projected shore assignment is searched from the reachable water. Merely
  // selecting a sector never clears it; the hull must arrive and hold sight.
  const tracking = policeIdentifies(state, car.id) && marineCanSee(state, car, world);
  const scanning = !tracking && arrived && car.speed < 3;
  reportPoliceHuntProgress(state, car.id, { at: car, dt, arrived, scanning, blocked, target: point });
}

/** Water traffic keeps a right-side passing bias, brakes for crossings, and slows in the slips. */
export function marineInput(state: GameState, car: VehicleState, dt: number, world: WorldDefinition): GameInput {
  const controls = idle();
  if (!supportsMarineWorld(world) || !isWatercraft(car) || car.health <= 0
    || car.driver !== 'traffic' && car.driver !== 'police') return controls;
  const marine = ensureWatercraft(car), memory = memoryFor(state, car), spec = vehicleSpec(car);
  marine.panicTimer = Math.max(0, marine.panicTimer - dt);
  const goal = car.driver === 'police' ? policeTarget(state, car, memory, world) : cruiseTarget(state, car, memory);
  const order = car.driver === 'police' && !marine.retiring && memory.mode === 'pursuit'
    ? policeHuntOrder(state, car.id) : undefined;
  if (goal.speed < .1 || marine.moored) {
    if (order) reportMarineSearch(state, car, goal.point, dt, world);
    controls.handbrake = true; return controls;
  }
  // Open-water routing allows the whole hull to turn around a corner. Slip
  // approaches deliberately use a narrower, straight corridor beside the pier.
  const clearance = car.z >= 165 && goal.point.z >= 165 ? Math.hypot(spec.width, spec.length) / 2 + .35 : spec.width / 2 + .65;
  // The boarding point is only six metres beside the suspect. A cruising-size
  // replan threshold would keep steering into their old centre instead of it.
  const destinationTolerance = memory.mode === 'pursuit' && distance(car, goal.point) < 35 ? 1.5 : 9;
  const failedRouteCoolingDown = order && !memory.path.length && memory.destination
    && distance(memory.destination, goal.point) <= destinationTolerance && state.time < memory.repathAt;
  if (!failedRouteCoolingDown && (!memory.path.length || Math.abs(memory.clearance - clearance) > .1 || !memory.destination
    || distance(memory.destination, goal.point) > destinationTolerance && state.time >= memory.repathAt)) {
    memory.destination = { ...goal.point }; memory.path = findMarineRoute(car, goal.point, clearance);
    memory.cursor = memory.path.length > 1 ? 1 : 0; memory.clearance = clearance; memory.repathAt = state.time + .8;
  }
  if (order && !memory.path.length && distance(car, goal.point) > Math.max(6, spec.length * .65)) {
    reportMarineSearch(state, car, goal.point, dt, world, true);
    controls.brake = 1; controls.handbrake = true; return controls;
  }
  while (memory.cursor < memory.path.length - 1 && distance(car, memory.path[memory.cursor]) < Math.max(3.2, car.speed * .35)
    && clearMarineSegment(car, memory.path[memory.cursor + 1], clearance)) memory.cursor++;
  const aim = memory.path[memory.cursor] ?? goal.point;
  const reverse = 'reverse' in goal && goal.reverse;
  const error = angle(headingTo(car, aim) + (reverse ? Math.PI : 0) - car.heading);
  controls.steer = clamp(error * (reverse ? -1.7 : 1.7), -1, 1);
  let desired = goal.speed * clamp(1 - Math.abs(error) * .45, .22, 1);
  if (car.z < 180) desired = Math.min(desired, 5.5);
  if (car.health < 35) desired = Math.min(desired, 5);
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), rx = Math.cos(car.heading), rz = Math.sin(car.heading);
  for (const other of state.vehicles) {
    if (other === car || !isWatercraft(other)) continue;
    const dx = other.x - car.x, dz = other.z - car.z, gap = Math.hypot(dx, dz);
    if (gap > 46) continue;
    if (other.id === state.player.vehicleId && gap < 20 && other.speed > 15 && car.driver === 'traffic') marine.panicTimer = 5;
    const otherSpec = vehicleSpec(other), forward = dx * fx + dz * fz, lateral = dx * rx + dz * rz;
    const safeWidth = (spec.width + otherSpec.width) / 2 + 1.8;
    const closingX = other.vx - car.vx, closingZ = other.vz - car.vz;
    const closingSquared = closingX * closingX + closingZ * closingZ;
    const meeting = closingSquared > .1 ? clamp(-(dx * closingX + dz * closingZ) / closingSquared, 0, 3) : 0;
    const crossing = Math.hypot(dx + closingX * meeting, dz + closingZ * meeting) < safeWidth + 2;
    if (forward > -2 && (Math.abs(lateral) < safeWidth && forward < 10 + car.speed * 1.25 || crossing && meeting > .1)) {
      const separation = gap - (spec.length + otherSpec.length) * .35;
      desired = Math.min(desired, Math.max(0, separation * .52));
      if (forward > 2 && gap < 24 && !(car.driver === 'police' && other.id === state.player.vehicleId
        && policeIdentifies(state, car.id) && marineCanSee(state, car, world)))
        controls.steer = clamp(controls.steer + .5, -1, 1);
    }
  }
  const prediction = { x: car.x + fx * Math.max(3, car.speed * .8), z: car.z + fz * Math.max(3, car.speed * .8),
    heading: car.heading + controls.steer * .18, width: spec.width, length: spec.length };
  if (!reverse && !marineHullFits(prediction, .25)) desired = Math.min(desired, 1.8);
  const signedSpeed = car.vx * fx + car.vz * fz, requestedSpeed = reverse ? -desired : desired;
  const speedError = requestedSpeed - signedSpeed;
  // Feed-forward balances drag; proportional correction handles braking and arrivals.
  const drag = watercraftProfile(car.modelId)!.waterDrag;
  const equilibrium = desired * drag * (.5 + desired / spec.topSpeed * .85) / spec.acceleration;
  controls.throttle = clamp(speedError * .26 + equilibrium * (reverse ? -1 : 1), -1, 1);
  if (!reverse && speedError < -2) { controls.brake = clamp(-speedError / 8, 0, 1); controls.throttle = 0; }
  // Two yielding skippers must eventually back apart; zeroed hazard speed is
  // not evidence that a civilian intended to remain stationary forever.
  marine.stuckTimer = car.speed < .5 && goal.speed > 2 ? marine.stuckTimer + dt : Math.max(0, marine.stuckTimer - dt * 2);
  const backingOut = marine.stuckTimer > 4 && car.reverseTimer <= 0;
  // Retask when the physical recovery begins. An earlier hold would freeze
  // the stuck timer and immediately cancel each subsequent route attempt.
  if (order) reportMarineSearch(state, car, goal.point, dt, world, backingOut);
  if (backingOut) { car.reverseTimer = 1.8; marine.stuckTimer = 0; memory.path = []; }
  if (car.reverseTimer > 0) {
    car.reverseTimer = Math.max(0, car.reverseTimer - dt); controls.throttle = -.45; controls.brake = 0;
    controls.steer = hash(car.id) % 2 ? .6 : -.6;
    if (!marineHullFits({ ...prediction, x: car.x - fx * 2.5, z: car.z - fz * 2.5, heading: car.heading }, .15)) controls.throttle = 0;
  }
  return controls;
}

function nearbyGroundResponse(state: GameState): number {
  const assigned = new Set<string>(), scene = state.wanted.lastKnown;
  // A confirmed move into water hands the reachable response to harbor units.
  // A street officer holding the quay cannot occupy a boat's assignment forever.
  if (marineWaterAt(scene)) return 0;
  for (const car of state.vehicles) if (car.role === 'police' && car.health > 0 && !car.damage?.burning && !car.policeCrew?.detached
    && (car.driver === 'police' || car.policeCrew?.members.some(member => member.state === 'aboard' && member.health > 0))
    && policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, state.wanted.tier)
    && !car.flight && !isWatercraft(car) && distance(car, scene) < 180) assigned.add(car.id);
  for (const officer of state.peds) if (officer.pursuit?.carId && officer.pursuit.action !== 'return'
    && policeAgencyMayRespond(officer.pursuit.agency ?? policeUnitProfile(officer.pursuit.modelId).agency, state.wanted.tier)
    && officer.health > 0 && officer.mode !== 'retreat' && officer.mode !== 'downed' && distance(officer, scene) < 180)
    assigned.add(officer.pursuit.carId);
  return assigned.size;
}

/** Bounded streaming and offscreen police arrivals; the simulation advances hulls separately. */
export function stepMarineTraffic(state: GameState, dt: number, world: WorldDefinition, view?: ViewBounds, maxVehicles = Infinity): void {
  if (!supportsMarineWorld(world)) return;
  // Ownership snapshots deliberately omit transient occupants. Restore the
  // three unclaimed working crews once, without putting a new skipper aboard
  // an acquired hull or another protagonist's reserved transport.
  for (const dock of MARINAS) {
    if (dock.kind !== 'fishing' && dock.kind !== 'work' && dock.id !== 'south-ferry') continue;
    const car = state.vehicles.find(candidate => candidate.id === `marine-${dock.id}`);
    if (!car || crewRestored.has(car)) continue;
    crewRestored.add(car);
    if (!car.driver && !car.marine?.claimed && car.health > 0 && !car.damage?.burning && !car.damage?.exploded && !referenced(state, car)) {
      car.driver = 'traffic'; car.role = 'traffic';
      assignCircuit(car);
      if (!MARINAS.some(candidate => distance(car, candidate.berth) < 10)) ensureWatercraft(car).moored = false;
    }
  }
  // Clear abandoned temporary transport before dispatch so a full harbor can
  // immediately use the released slot. Retained and referenced boats stay put.
  state.vehicles = state.vehicles.filter(car => {
    if (!isWatercraft(car) || referenced(state, car) || car.marine?.claimed) return true;
    if (car.marine?.temporary && car.driver === null && car.health > 0 && !car.damage?.burning && !car.damage?.exploded
      && !MARINAS.some(dock => car.id === `marine-${dock.id}`) && offscreen(car, state, view)) return false;
    if (car.marine?.retiring && !routinePatrol(car) && offscreen(car, state, view)) return false;
    if (car.health > 0) { wreckedSince.delete(car); return true; }
    const since = wreckedSince.get(car) ?? state.time; wreckedSince.set(car, since);
    return state.time - since < 110 || !offscreen(car, state, view) || MARINAS.some(dock => car.id === `marine-${dock.id}`);
  });
  const director = directorFor(state);
  const boats = state.vehicles.filter(isWatercraft), wanted = state.wanted;
  const active = wanted.tier > 0 && wanted.phase !== 'clear' && wanted.phase !== 'cooldown'
    && marineInterest(wanted.lastKnown);
  const canAssign = active && (wanted.phase === 'alert' || wanted.phase === 'pursuit') && (wanted.dispatchIn ?? 0) <= 0;
  const police = boats.filter(car => car.driver === 'police' && car.health > 0);
  // Low-level shoreline incidents share their response allowance with the
  // street patrols. Routine harbor traffic is not a free extra pursuit unit.
  const allowance = wanted.tier <= 2 ? Math.max(0, responseProfile(wanted.tier).groundUnits - nearbyGroundResponse(state)) : POLICE_BUDGET;
  const desiredPolice = active ? Math.min(allowance, wanted.tier >= 4 ? 3 : wanted.tier >= 2 ? 2 : 1) : 0;
  const committed = (car: VehicleState) => !car.marine?.retiring && sailing.get(car)?.mode === 'pursuit';
  const responding = police.filter(car => canAssign
    ? (!car.marine?.retiring || routinePatrol(car)) && (!routinePatrol(car) || distance(car, wanted.lastKnown) < 260)
    : active && committed(car))
    .sort((a, b) => Number(committed(b)) - Number(committed(a)) || distance(a, wanted.lastKnown) - distance(b, wanted.lastKnown))
    .slice(0, desiredPolice);
  const selected = new Set(responding);
  for (const car of police) {
    const marine = ensureWatercraft(car);
    marine.retiring = active ? !selected.has(car) : !routinePatrol(car);
    if (marine.retiring || !active) car.siren = false;
  }
  if (canAssign && responding.length < desiredPolice && police.length < POLICE_BUDGET
    && state.time >= director.nextPolice && state.time >= (wanted.nextDispatchAt ?? 0) && marineSlotAvailable(state, maxVehicles)) {
    const candidates: Vec2[] = [];
    for (let index = 0; index < 20; index++) {
      const bearing = index * Math.PI / 10;
      const candidate = nearestMarineWater({ x: wanted.lastKnown.x + Math.sin(bearing) * 195, z: wanted.lastKnown.z + Math.cos(bearing) * 195 }, 6);
      if (distance(candidate, wanted.lastKnown) > 145 && offscreen(candidate, state, view)
        && boats.every(car => distance(car, candidate) > 18)) candidates.push(candidate);
    }
    const point = candidates[0];
    if (point) {
      const car = createBoat(nextMarineId(state, director, 'police'), 'vesper-police-boat', point, headingTo(point, wanted.lastKnown), 'police');
      if (car) {
        car.siren = true; state.vehicles.push(car);
        wanted.nextDispatchAt = state.time + responseProfile(wanted.tier).backupInterval;
      }
      director.nextPolice = state.time + Math.max(15, responseProfile(wanted.tier).backupInterval);
    } else director.nextPolice = state.time + 2;
  }
  if (state.time >= director.nextAmbient) {
    director.nextAmbient = state.time + 12;
    const existing = state.vehicles.filter(isWatercraft), civilians = existing.filter(car => car.driver === 'traffic' && car.health > 0);
    if (civilians.length < CIVILIAN_BUDGET && marineSlotAvailable(state, maxVehicles, true)) {
      const modelId = civilianModels[director.serial % civilianModels.length], routeId = routeForModel(modelId);
      const circuit = MARINE_ROUTES.find(route => route.id === routeId)!;
      const index = circuit.points.findIndex(point => offscreen(point, state, view) && existing.every(car => distance(car, point) > 23));
      if (index >= 0) {
        const point = circuit.points[index], car = createBoat(nextMarineId(state, director, 'ambient'), modelId, point,
          headingTo(point, circuit.points[(index + 1) % circuit.points.length]), 'traffic');
        if (car) { assignCircuit(car, routeId, index + 1); car.color = civilianColors[director.serial % civilianColors.length]; state.vehicles.push(car); }
      }
    }
    // A stolen or sunk routine launch does not permanently empty the harbor of patrols.
    if (!active && !existing.some(car => routinePatrol(car) && car.driver === 'police' && car.health > 0)
      && existing.filter(car => car.driver === 'police' && car.health > 0).length < POLICE_BUDGET
      && marineSlotAvailable(state, maxVehicles)) {
      const circuit = MARINE_ROUTES.find(route => route.id === 'pilot-channel')!, occupied = state.vehicles.filter(isWatercraft);
      const index = circuit.points.findIndex(point => offscreen(point, state, view) && occupied.every(car => distance(car, point) > 23));
      if (index >= 0) {
        const point = circuit.points[index], car = createBoat(nextMarineId(state, director, 'patrol'), 'vesper-police-boat', point,
          headingTo(point, circuit.points[(index + 1) % circuit.points.length]), 'police');
        if (car) { assignCircuit(car, circuit.id, index + 1); state.vehicles.push(car); }
      }
    }
    for (const dock of MARINAS) {
      const car = state.vehicles.find(candidate => candidate.id === `marine-${dock.id}`);
      if (!car || car.health > 0 || car.marine?.claimed || referenced(state, car) || !offscreen(car, state, view)
        || !offscreen(dock.berth, state, view) || state.time - (wreckedSince.get(car) ?? state.time) < 110
        || state.vehicles.some(other => other !== car && isWatercraft(other) && distance(other, dock.berth) < 12)) continue;
      const replacement = createBoat(car.id, dock.modelId, dock.berth, dock.heading, null);
      if (replacement) {
        Object.assign(car, replacement, { damage: undefined }); car.color = dock.color;
        sailing.delete(car); crewRestored.delete(car); wreckedSince.delete(car);
      }
    }
  }
}

function occupiedFiringLane(state: GameState, officer: VehicleState, target: VehicleState): boolean {
  const dx = target.x - officer.x, dz = target.z - officer.z, lengthSquared = dx * dx + dz * dz;
  const intersects = (point: Vec2, radius: number): boolean => {
    const t = ((point.x - officer.x) * dx + (point.z - officer.z) * dz) / Math.max(.01, lengthSquared);
    return t > .04 && t < .96 && Math.hypot(point.x - officer.x - dx * t, point.z - officer.z - dz * t) < radius;
  };
  return (state.marinePeople ?? []).some(person => intersects(person, 1.2)) || state.vehicles.some(other => {
    if (other === officer || other === target || !isWatercraft(other)) return false;
    return intersects(other, Math.hypot(vehicleSpec(other).width, vehicleSpec(other).length) / 2 + .4);
  });
}

/** Hails precede boarding arrests. Lethal escalation targets an armed suspect's hull, never a swimmer. */
export function stepMarineEnforcement(state: GameState, dt: number, world: WorldDefinition, hooks: WatercraftHooks): void {
  const wanted = state.wanted, playerCar = state.vehicles.find(car => car.id === state.player.vehicleId);
  if (!supportsMarineWorld(world) || state.recoveryTimer > 0 || wanted.phase !== 'pursuit'
    || wanted.tier < 1 || (!playerCar || !isWatercraft(playerCar)) && !state.player.swimming) {
    arrests.delete(state);
    for (const car of state.vehicles) {
      const memory = sailing.get(car);
      if (memory && car.driver === 'police' && isWatercraft(car)) memory.firstSeen = 0;
    }
    return;
  }
  const target = playerCar ?? state.player;
  const officers = state.vehicles.filter(car => car.driver === 'police' && policeIdentifies(state, car.id) && marineCanSee(state, car, world));
  officers.sort((a, b) => distance(a, target) - distance(b, target));
  const closest = officers[0], stopped = playerCar ? playerCar.speed < 1.5 : !state.player.moving;
  const observed = new Set(officers);
  for (const car of state.vehicles) if (car.driver === 'police' && isWatercraft(car) && !observed.has(car)) {
    const memory = sailing.get(car);
    if (memory) memory.firstSeen = 0;
  }
  let arrest = arrests.get(state);
  if (!arrest || arrest.wanted !== wanted) { arrest = { wanted, unit: '', target: '', held: 0 }; arrests.set(state, arrest); }
  const warning = closest && memoryFor(state, closest);
  if (closest && closest.speed < 2.5 && stopped && warning && warning.firstSeen > 0 && state.time - warning.firstSeen >= 1.5
    && distance(closest, target) < (playerCar ? 9.5 : 8)) {
    const targetId = playerCar?.id ?? 'swimmer';
    if (arrest.unit !== closest.id || arrest.target !== targetId) arrest.held = 0;
    arrest.unit = closest.id; arrest.target = targetId; arrest.held += dt;
    wanted.captureTimer = Math.max(wanted.captureTimer, arrest.held); wanted.arrestingOfficerId = closest.id;
    if (arrest.held >= MARINE_ARREST_HOLD) {
      state.player.moving = state.player.sprinting = false; state.foot.dodgeTimer = 0;
      const taken = state.campaign.courtesy === 'escape' || state.campaign.courtesy === 'seized';
      state.recoveryTimer = taken ? 1.6 : 1.4; state.recoveryReason = taken ? 'taken' : 'arrested';
      hooks.emit('recovery', taken ? 'm05_taken' : 'arrested', { ref: closest.id,
        text: taken ? 'Taken at sea. Returning to the last checkpoint.' : 'Boarded by Harbor Patrol. Returning to your last checkpoint.' });
      return;
    }
  } else { arrest.held = 0; arrest.unit = ''; arrest.target = ''; }
  for (const officer of officers) {
    const memory = memoryFor(state, officer), marine = ensureWatercraft(officer), gap = distance(officer, target);
    if (!memory.firstSeen) memory.firstSeen = state.time;
    if (gap < 75 && state.time >= memory.nextWarning) {
      memory.nextWarning = state.time + 12;
      hooks.emit('pursuit', 'marine_police_warning', { ref: officer.id, x: officer.x, z: officer.z,
        text: 'Vesper Marine Police: cut your engine and prepare to be boarded.' });
    }
    marine.fireTimer = Math.max(0, marine.fireTimer - dt);
    if (!playerCar || !isWatercraft(playerCar) || wanted.tier < 3 || !wanted.firedOnPeople || gap > 65
      || gap < 12 || state.time - memory.firstSeen < 3 || marine.fireTimer > 0 || occupiedFiringLane(state, officer, playerCar)) continue;
    marine.fireTimer = 1.8 + hash(officer.id) % 5 * .13;
    const dx = (playerCar.x - officer.x) / Math.max(.01, gap), dz = (playerCar.z - officer.z) / Math.max(.01, gap);
    hooks.hitVehicle(playerCar, 4.5, dx, dz);
    hooks.emit('combat', 'police_shot', { ref: officer.id, x: playerCar.x, z: playerCar.z,
      shot: { weapon: 'service-pistol', instigatorId: officer.id,
        fromX: officer.x + dx * 1.8, fromZ: officer.z + dz * 1.8, fromY: MARINE_WATER_LEVEL + 2,
        toX: playerCar.x, toZ: playerCar.z, toY: MARINE_WATER_LEVEL + watercraftProfile(playerCar.modelId)!.deckHeight + .25,
        hitKind: 'metal' } });
  }
}
