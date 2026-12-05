import { forkSocket, pocketAlignment as alignment } from './fork-pockets';
import { PALLET_LANDING_SECONDS, YARD, YARD_RAILS } from '../m11-yard';
import { vehicleSpec } from '../vehicle-catalog';
import type { WorldCollisionIndex } from '../navigation';
import type { GameEvent, GameInput, GameState, NpcState, Objective, Vec2, VehicleSpec, VehicleState, WorldDefinition } from './types';
import { maxVehicleRadius, pointVehicleContact, rectangleContact, vehicleBounds, vehicleContact, vehicleRectangle, type Rectangle } from './vehicle-footprint';
import { createActor, walkTo } from './actors';
import { PedestrianFlow } from './pedestrian-flow';

type Lead = 'mara' | 'kian';
type Lane = 'wide' | 'short';
type LiftOrder = 'approach' | 'raise' | 'reverse' | 'lower' | 'park';
type Pose = Vec2 & { heading: number };
export interface YardPallet extends Pose {
  height: number;
  previous: Pose & { height: number };
  attached: boolean;
  fallSpeed: number;
  condition: number;
}
export interface YardRehearsal {
  lead: Lead;
  truck: VehicleState;
  lift: VehicleState;
  van: VehicleState;
  street: VehicleState[];
  handling: { truck: VehicleSpec; empty: VehicleSpec; loaded: VehicleSpec };
  crew: { actor: NpcState; seat: number; pathIndex: number }[];
  calledCrew: boolean;
  pallet: YardPallet;
  forkHeight: number;
  previousForkHeight: number;
  order: LiftOrder | null;
  spareWaypoint?: number;
  lastLiftProgress?: Vec2 & { height: number; order: LiftOrder; time: number };
  lane: Lane | null;
  /** 'hurt' ends a run whose lead was taken out; 'disabled' means a rig was wrecked. */
  outcome: Lane | 'disabled' | 'hurt' | null;
  clear: boolean;
  clearanceCalled: boolean;
  clearanceAfter?: number;
  needsNeutral: boolean;
  handoffLeft: number;
  workHeld: boolean;
  bumpTime: number;
}
type Drive = (car: VehicleState, input: GameInput, spec: VehicleSpec) => void;
type Report = (key: string, extra?: Partial<GameEvent>) => void;
const idle: GameInput = { throttle: 0, steer: 0, brake: 1, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false };
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));

export function stageYard(truck: VehicleState, lift: VehicleState, van: VehicleState, street: VehicleState[]): YardRehearsal {
  truck.driver = 'mara'; truck.name = 'Crown freight truck';
  lift.driver = 'kian'; lift.siren = true;
  const pose = { x: YARD.pallet.x, z: YARD.pallet.z, heading: YARD.pallet.heading, height: 0 };
  const fork = vehicleSpec(lift);
  return {
    lead: 'mara', truck, lift, van, street, calledCrew: false,
    handling: {
      truck: { ...vehicleSpec(truck), topSpeed: 12 },
      empty: { ...fork, topSpeed: 6.2, reverseSpeed: 4.3 },
      loaded: { ...fork, topSpeed: 4.4, reverseSpeed: 3.35, acceleration: fork.acceleration * .66,
        turnRate: fork.turnRate * .76, brakeForce: fork.brakeForce * .65 },
    },
    crew: [1, 2].map((seat, i) => ({ seat, pathIndex: 0,
      actor: createActor('m11-docker-' + seat, 'incident-local', { x: 226.6 + i * 2.3, z: 52.2 + i * 1.2 }, -Math.PI / 2) })),
    pallet: { ...pose, previous: { ...pose }, attached: false, fallSpeed: 0, condition: 100 },
    forkHeight: 0, previousForkHeight: 0, order: null, lane: null, outcome: null, clear: false, clearanceCalled: false,
    needsNeutral: true, handoffLeft: 0, workHeld: false, bumpTime: 0,
  };
}

function loadAt(p: Pose): Rectangle {
  return { x: p.x, z: p.z, heading: p.heading, width: YARD.pallet.width, length: YARD.pallet.length };
}
function socket(lift: Pose): Rectangle {
  return loadAt(forkSocket(lift));
}
const railBoxes: Rectangle[] = YARD_RAILS.map(r => ({ ...r, length: r.depth, heading: 0 }));
const onMark = (p: Vec2) => [YARD.cradle, YARD.overflow].some(mark => gap(p, mark) < 1.5);
export const canCallYardCrew = (y: YardRehearsal) => y.clear && !y.calledCrew && !y.pallet.attached
  && y.pallet.height === 0 && onMark(y.pallet);
const nearLane: Rectangle = { x: 196.6, z: YARD.pallet.z, width: 19.8, length: 4.1, heading: 0 };
const receivingMark = loadAt({ ...YARD.cradle, heading: YARD.pallet.heading });
function receivingOccupied(y: YardRehearsal, vehicles: readonly VehicleState[]): boolean {
  return vehicles.some(car => car !== y.lift && Math.abs(car.x - YARD.cradle.x) < maxVehicleRadius + 2 &&
    Math.abs(car.z - YARD.cradle.z) < maxVehicleRadius + 2 && !!rectangleContact(vehicleRectangle(car), receivingMark));
}

function loadBlocked(load: Rectangle, s: GameState, y: YardRehearsal, index: WorldCollisionIndex): boolean {
  const radius = Math.hypot(load.width, load.length) / 2;
  const reach = radius + maxVehicleRadius;
  const people = PedestrianFlow.current(s)?.around(load) ?? [];
  return s.vehicles.some(car => car !== y.lift && Math.abs(car.x - load.x) < reach && Math.abs(car.z - load.z) < reach
      && rectangleContact(load, vehicleRectangle(car)))
    || people.some(({person}) => rectangleContact(load, {...person, width: .85, length: .85}))
    || y.crew.some(({ actor }) => !actor.vehicleId && rectangleContact(load, { ...actor, width: .85, length: .85 }))
    || railBoxes.some(box => rectangleContact(load, box))
    || index.query(load.x - radius, load.z - radius, load.x + radius, load.z + radius)
      .some(box => rectangleContact(load, { ...box, length: box.depth, heading: 0 }));
}

function carriedLoadBlocked(s: GameState, y: YardRehearsal, index: WorldCollisionIndex): boolean {
  const lift = y.lift, from = lift.previous, turn = angle(lift.heading - from.heading);
  // Include the outer corner swinging around the mast, including any chassis correction by the world solver.
  const travel = gap(lift, from) + Math.abs(turn) * (YARD.forkReach + Math.hypot(YARD.pallet.width, YARD.pallet.length) / 2);
  const samples = Math.max(1, Math.ceil(travel / .12));
  for (let step = 1; step <= samples; step++) {
    const t = step / samples;
    if (loadBlocked(socket({ x: from.x + (lift.x - from.x) * t, z: from.z + (lift.z - from.z) * t,
      heading: from.heading + turn * t }), s, y, index)) return true;
  }
  return false;
}

function groundContact(body: Rectangle, car: Pose, yard: YardRehearsal, isLift: boolean): number {
  if (isLift && alignment(car, yard.pallet).square && yard.forkHeight < .23) {
    // Low tines can enter the pockets up to the mast. The rear and chassis still collide.
    const cut = .8;
    body = { ...body, length: body.length - cut, x: body.x - Math.sin(car.heading) * cut / 2,
      z: body.z + Math.cos(car.heading) * cut / 2 };
  }
  return rectangleContact(body, loadAt(yard.pallet))?.depth ?? 0;
}

function liftForks(s: GameState, y: YardRehearsal, axis: number, dt: number, index: WorldCollisionIndex, report: Report): void {
  if (Math.abs(axis) < .03 || y.lift.speed > .55) return;
  const height = clamp(y.forkHeight + axis * dt * .82, 0, YARD.maxLift);
  const p = y.pallet;
  if (!p.attached && p.height === 0 && y.forkHeight < .16 && height >= .16 && alignment(y.lift, p).seated) {
    const load = socket(y.lift);
    if (loadBlocked(load, s, y, index)) {
      if (y.bumpTime <= 0) {
        y.bumpTime = 2;
        report('m11_obstruction', { text: 'Pocket obstructed. Square up from the other end.' });
      }
      return;
    }
    p.attached = true;
    report('m11_latched', { x: p.x, z: p.z });
  }
  y.forkHeight = height;
  if (p.attached && height <= .15 && axis < 0) {
    p.attached = false; p.height = 0; p.fallSpeed = 0;
    report('m11_set_down', { x: p.x, z: p.z, text: onMark(p) ? 'Pallet landed in receiving.' : 'Pallet on the apron. You can pick it up again.' });
  }
}

function stop(car: VehicleState): void {
  car.speed = car.vx = car.vz = 0;
  car.brakeLight = true;
}

function endRun(y: YardRehearsal, outcome: NonNullable<YardRehearsal['outcome']>, report: Report): void {
  y.outcome = outcome;
  stop(y.truck); stop(y.lift); y.order = null;
  report('m11_finished', { ref: outcome });
}

/** A lead taken out in the yard ends the run: a downed driver cannot keep moving a rig or finish the load. */
export function yardLeadDown(s: GameState, y: YardRehearsal, report: Report): boolean {
  if (y.outcome || s.player.health > 0) return false;
  endRun(y, 'hurt', report);
  return true;
}

/** Street traffic integrates first. It must yield to the apron vehicles even when their operators are stopped. */
export function yieldToYardVehicles(car: VehicleState, rigs: readonly VehicleState[]): void {
  for (const rig of rigs) {
    if (Math.abs(car.x - rig.x) > 2 * maxVehicleRadius || Math.abs(car.z - rig.z) > 2 * maxVehicleRadius) continue;
    const contact = vehicleContact(car, rig);
    if (!contact) continue;
    const before = {kind: car.kind, modelId: car.modelId, ...car.previous};
    if (contact.depth <= (vehicleContact(before, rig)?.depth ?? 0) + 1e-7) continue;
    Object.assign(car, car.previous);
    stop(car);
    return;
  }
}

function moveRig(s: GameState, y: YardRehearsal, car: VehicleState, controls: GameInput, drive: Drive,
  index: WorldCollisionIndex, spec: VehicleSpec, report: Report): void {
  const isLift = car === y.lift, partner = isLift ? y.truck : y.lift;
  const previousSpeed = car.speed, health = car.health, spin = car.wheelSpin;
  drive(car, controls, spec);
  const shape = vehicleRectangle(car), previousShape = { ...shape, ...car.previous };
  const hitPartner = !!rectangleContact(shape, vehicleRectangle(partner)) || !!rectangleContact(shape, vehicleRectangle(y.van));
  const people = PedestrianFlow.current(s)?.around(car);
  const crewInLane = people?.some(({ person }) => pointVehicleContact(person, .65, car)) ||
    y.crew.some(({ actor }) => !actor.vehicleId && pointVehicleContact(actor, .65, car));
  const streetCar = s.vehicles.some(other => other !== car && other !== partner && other !== y.van
    && Math.abs(other.x - car.x) < 2 * maxVehicleRadius && Math.abs(other.z - car.z) < 2 * maxVehicleRadius
    && rectangleContact(shape, vehicleRectangle(other)));
  const hitRail = railBoxes.some(box => rectangleContact(shape, box));
  // Keep both operators on the authored apron. The truck clears the west gate before the road.
  const escaped = car.x < (isLift ? 172 : 163) || car.x > 232 || car.z < 11 || car.z > 69;
  let hitLoad = false;
  if (y.pallet.attached && isLift) hitLoad = carriedLoadBlocked(s, y, index);
  else if (!isLift || !y.pallet.attached) {
    const depth = groundContact(shape, car, y, isLift);
    // Allow withdrawal after lowering the load or a hard drop with the forks inserted.
    hitLoad = depth > 0 && depth >= groundContact(previousShape, car.previous, y, isLift) - 1e-7;
  }
  if (hitPartner || hitRail || hitLoad || escaped || crewInLane || streetCar) {
    Object.assign(car, car.previous);
    car.wheelSpin = spin;
    stop(car);
    if (y.bumpTime <= 0 && (previousSpeed > .65 || Math.abs(controls.throttle) > .25)) {
      y.bumpTime = 1.6;
      const atPockets = isLift && !y.pallet.attached && alignment(car, y.pallet).seated;
      report('m11_obstruction', { x: car.x, z: car.z, text: atPockets ? 'Tines seated. Hold the lift control and raise.'
        : isLift && y.pallet.attached && receivingOccupied(y, s.vehicles) ? 'Receiving is occupied. Use the spare bay beside it.'
        : hitLoad ? 'Load clearance. Back out and square up.'
        : crewInLane ? 'Give the floor crew room.' : hitPartner || streetCar ? 'The other vehicle is in this lane.'
        : escaped ? 'Stay on the marked yard routes.' : 'Mind the loading rail.' });
    }
  }
  if (isLift && y.pallet.attached) {
    if (previousSpeed > 3.25 && (hitLoad || hitRail || hitPartner || streetCar || car.health < health)) {
      y.pallet.attached = false; y.pallet.fallSpeed = 0;
      y.pallet.condition = Math.max(0, y.pallet.condition - 25); y.order = null;
      report('m11_dropped', { x: y.pallet.x, z: y.pallet.z });
    } else {
      const at = socket(car);
      Object.assign(y.pallet, { x: at.x, z: at.z, heading: at.heading, height: Math.max(0, y.forkHeight - .15) });
    }
  }
}

/** A single, signed straight run. Partners brake if play leaves the rehearsed approach. */
function alongApron(car: VehicleState, x: number, z: number, speed: number): GameInput {
  if (Math.abs(z - car.z) > .85 || Math.abs(angle(car.heading + Math.PI / 2)) > .21) return idle;
  const distance = car.x - x;
  if (Math.abs(distance) < .08) return idle;
  const target = clamp(distance * 1.25, -speed, speed);
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading);
  const correction = target - forward;
  if (correction * forward < 0 && Math.abs(forward) > Math.abs(target) + .08)
    return { ...idle, brake: clamp(Math.abs(correction), .15, 1) };
  return { ...idle, throttle: clamp(correction * .9 + Math.sign(target) * .12, -1, 1), brake: 0 };
}

// Back through the shelter opening before turning around a truck in receiving.
// These waypoints follow the lift centre. The pallet itself determines when to stop.
const spareRoute = [{x:203.3,z:YARD.pallet.z},{x:206.8,z:36.6},{x:212,z:31.9},
  {x:216.4,z:YARD.overflow.z},{x:YARD.overflow.x+YARD.forkReach,z:YARD.overflow.z}];

function reverseTo(lift: VehicleState, to: Vec2, speed: number): GameInput {
  const dx = to.x - lift.x, dz = to.z - lift.z;
  const error = angle(Math.atan2(-dx, dz) - lift.heading);
  const target = Math.min(speed, Math.hypot(dx, dz) * 1.1);
  return { ...idle, brake: lift.speed > target + .15 ? .6 : 0,
    throttle: lift.speed < target ? -.7 : 0, steer: clamp(-error * 2.6, -1, 1) };
}

function partnerLift(y: YardRehearsal, vehicles: readonly VehicleState[]): GameInput {
  if (!y.order) return idle;
  const lift = y.lift;
  if (y.order === 'approach') {
    if (!alignment(lift, y.pallet).seated || lift.speed > .32)
      return alongApron(lift, y.pallet.x + YARD.forkReach, YARD.pallet.z, 1.35);
    y.order = 'raise';
  }
  if (y.order === 'raise') {
    if (!y.pallet.attached || y.forkHeight < .72) return { ...idle, yardWork: true, throttle: 1 };
    y.order = 'reverse';
  }
  if (y.order === 'reverse') {
    if (y.spareWaypoint === undefined && receivingOccupied(y, vehicles)) y.spareWaypoint = 0;
    if(y.spareWaypoint!==undefined){
      while(y.spareWaypoint<spareRoute.length-1 && lift.x>=spareRoute[y.spareWaypoint].x-.55)y.spareWaypoint++;
      const target=spareRoute[y.spareWaypoint];
      if(gap(y.pallet,YARD.overflow)>=1.2)return reverseTo(lift,target,1.65);
      if(lift.speed>.32)return idle;
    }else{
      const target = YARD.cradle.x + YARD.forkReach;
      if (Math.abs(lift.x - target) > .18 || lift.speed > .32) return alongApron(lift, target, YARD.cradle.z, 1.65);
    }
    y.order = 'lower';
  }
  if (y.order === 'lower') {
    if (y.forkHeight > .015) return { ...idle, yardWork: true, throttle: -1 };
    y.order = 'park';
  }
  if(y.spareWaypoint!==undefined){
    if(gap(lift,y.pallet)<YARD.forkReach+1.7)
      return {...idle,brake:0,throttle:lift.speed<1.15?-.55:0};
    y.order=null;return idle;
  }
  const parkingX = YARD.cradle.x + 4.7;
  if (Math.abs(lift.x - parkingX) > .16) return alongApron(lift, parkingX, YARD.cradle.z, 1.2);
  y.order = null; return idle;
}

function callLift(y: YardRehearsal, report: Report): void {
  if (y.order || y.clear && !y.pallet.attached) return;
  const facing = Math.abs(angle(y.lift.heading + Math.PI / 2)) < .15;
  const inAisle = Math.abs(y.lift.z - YARD.pallet.z) < .28;
  if (facing && inAisle && y.pallet.attached) y.order = y.forkHeight < .72 ? 'raise' : 'reverse';
  else if (facing && inAisle && y.forkHeight < .16 && gap(y.pallet, YARD.pallet) < .35
    && y.lift.x >= y.pallet.x + 1.65 && y.lift.x <= YARD.cradle.x + 5) y.order = 'approach';
  if (y.order) { y.spareWaypoint = undefined; y.lastLiftProgress = undefined; report('m11_call'); }
  else report('m11_take_lift', { text: 'Take Kian’s controls to finish this placement.' });
}

function boardCrew(s: GameState, y: YardRehearsal, dt: number, w: WorldDefinition, report: Report): void {
  for (const member of y.crew) {
    const actor = member.actor;
    actor.previous.x = actor.x; actor.previous.z = actor.z; actor.previous.heading = actor.heading;
    if (!y.calledCrew || actor.vehicleId) continue;
    const door = { x: y.van.x + (member.seat === 1 ? 1.4 : -.6), z: y.van.z + 2.05 };
    const path = [{ x: 229.85, z: 53.7 }, { x: 229.85, z: 64.7 }, { x: 227.3, z: 67.1 }, door];
    const next = path[member.pathIndex];
    actor.repathTimer = Math.max(0, actor.repathTimer - dt);
    // The horn calls the crew to a departing van. Jog the aisle, then approach the door on foot.
    const speed = member.pathIndex < path.length - 1 ? 3.6 : 2.4;
    walkTo(actor, next, speed, dt, s, w, .26);
    if (gap(actor, next) > .38) continue;
    if (++member.pathIndex < path.length) continue;
    actor.mode = 'riding'; actor.vehicleId = y.van.id; actor.moving = false;
    report('m11_crew_boarded', { x: door.x, z: door.z, value: y.crew.filter(m => m.actor.vehicleId).length });
  }
}

export function stepYard(s: GameState, y: YardRehearsal, input: GameInput, dt: number, w: WorldDefinition,
  index: WorldCollisionIndex, drive: Drive, report: Report): void {
  const p = y.pallet;
  p.previous.x = p.x; p.previous.z = p.z; p.previous.heading = p.heading; p.previous.height = p.height;
  y.previousForkHeight = y.forkHeight;
  y.bumpTime = Math.max(0, y.bumpTime - dt);
  boardCrew(s, y, dt, w, report);
  if (y.outcome || yardLeadDown(s, y, report)) return;
  if (input.interact && !s.interactHeld) {
    y.lead = y.lead === 'mara' ? 'kian' : 'mara';
    y.order = null; y.needsNeutral = true; y.handoffLeft = .48;
    report('m11_switch', { ref: y.lead });
  }
  s.interactHeld = input.interact;
  y.handoffLeft = Math.max(0, y.handoffLeft - dt);
  if (y.needsNeutral) y.needsNeutral = Math.abs(input.throttle) > .08 || Math.abs(input.steer) > .12 || !!input.yardWork || input.handbrake;
  if (y.needsNeutral || y.handoffLeft > 0) input = idle;
  const isKian = y.lead === 'kian', active = isKian ? y.lift : y.truck;
  s.player.vehicleId = active.id;
  if (isKian && input.horn && canCallYardCrew(y)) {
    y.calledCrew = true; report('m11_call_crew');
  }
  if (!isKian && input.yardWork && !y.workHeld) callLift(y, report);
  y.workHeld = !!input.yardWork;
  const liftInput = isKian ? input : partnerLift(y, s.vehicles);
  if (liftInput.yardWork) liftForks(s, y, liftInput.throttle, dt, index, report);
  const truckInput = !isKian ? input : y.truck.x > YARD.stop.x && y.truck.x <= YARD.truck.x + .5
    ? alongApron(y.truck, YARD.stop.x, YARD.stop.z, 1.5) : idle;
  moveRig(s, y, y.truck, truckInput, drive, index, y.handling.truck, report);
  moveRig(s, y, y.lift, liftInput.yardWork ? idle : liftInput, drive, index, p.attached ? y.handling.loaded : y.handling.empty, report);
  if (!isKian && y.order) {
    const last = y.lastLiftProgress;
    if (!last || last.order !== y.order || gap(y.lift, last) > .2 || Math.abs(y.forkHeight - last.height) > .08) {
      y.lastLiftProgress = { x: y.lift.x, z: y.lift.z, height: y.forkHeight, order: y.order, time: s.time };
    } else if (s.time - last.time > 2) {
      y.order = null;
      report('m11_take_lift', {text:'Lift route blocked. Move the truck or take Kian’s controls.'});
    }
  }
  if (!p.attached && p.height > 0) { p.fallSpeed += 9.81 * dt; p.height = Math.max(0, p.height - p.fallSpeed * dt); }
  // Kian speaks after the landing thud. The truck and horn can use the cleared lane immediately.
  if (p.previous.height > 0 && p.height === 0) y.clearanceAfter = s.time + PALLET_LANDING_SECONDS;
  const open = !rectangleContact(loadAt(p), nearLane) && !rectangleContact(vehicleRectangle(y.lift), nearLane);
  if (open && !y.clearanceCalled && !p.attached && p.height === 0 && onMark(p) && s.time >= (y.clearanceAfter ?? 0)) {
    y.clearanceCalled=true;report('m11_clear');
  }
  y.clear = open;
  const truck = y.truck;
  if (truck.previous.x >= YARD.pallet.x && truck.x < YARD.pallet.x) y.lane = truck.z > 52 ? 'wide' : 'short';
  if (truck.previous.x < YARD.pallet.x && truck.x >= YARD.pallet.x) y.lane = null;
  // Collision damage this step can take the lead down; that outranks a wrecked rig or a clean exit.
  if (s.player.health <= 0) endRun(y, 'hurt', report);
  else if (truck.health <= 0 || y.lift.health <= 0) endRun(y, 'disabled', report);
  else if (!isKian && y.lane && vehicleBounds(truck).maxX < 170.65 && Math.abs(truck.z - YARD.exit.z) < 7)
    endRun(y, y.lane, report);
  s.player.x = active.x; s.player.z = active.z; s.player.heading = active.heading;
  s.player.moving = active.speed > .25;
}

export function yardObjective(y: YardRehearsal, vehicles: readonly VehicleState[] = [y.truck, y.van, ...y.street]): Objective {
  const objective = (title: string, detail: string, label: string, target: Vec2 | null, progress: number): Objective =>
    ({ title, detail, label, target, progress });
  if (y.outcome === 'disabled') return objective('Vehicle disabled', 'Restart at the dock.', 'CROWN YARD', null, 0);
  if (y.outcome === 'hurt') return objective('Taken out', 'Restart at the dock.', 'CROWN YARD', null, 0);
  if (y.outcome) return objective('Truck clear', 'Freight condition · '+y.pallet.condition+'%',
    y.outcome === 'wide' ? 'WIDE LOOP' : 'SHORT CUT', null, 1);
  if (y.needsNeutral && y.handoffLeft === 0) return objective('Release the pedals', 'Center the steering to take control.', y.lead === 'mara' ? 'CROWN FREIGHT TRUCK' : 'QUAY FORKLIFT', null, .15);
  if (y.lead === 'mara') {
    if (y.lane) return objective('Clear the west gate', 'Take the rear wheels past the white bars.', 'WEST GATE', YARD.exit, .8);
    return y.clear
      ? objective('Take the truck through', 'Blue cut or amber loop.', 'WEST GATE', YARD.exit, .6)
      : objective('Take the truck out', 'Amber goes wide. Kian can open the blue cut.', 'WIDE LOOP', { x: 185, z: 60 }, .15);
  }
  if (y.pallet.attached) return receivingOccupied(y, vehicles)
    ? objective('Use the spare bay', 'Lower the pallet inside the white corners.', 'SPARE BAY', YARD.overflow, .55)
    : objective('Set the pallet down', 'Reverse onto the stripes. Stop and lower.', 'RECEIVING', YARD.cradle, .55);
  if (y.clear) return objective('Switch to Mara', !y.calledCrew && onMark(y.pallet)
    ? 'Horn calls the dockers to their van.' : 'Take the truck through the blue cut.', 'CROWN TRUCK', y.truck, .7);
  if (onMark(y.pallet)) return objective('Back out of the cut', 'Clear the blue lane.', 'RECEIVING', YARD.cradle, .6);
  if (y.forkHeight >= .16) return objective('Lower the forks', 'Line up with the pallet pockets.', 'PALLET', y.pallet, .3);
  if (alignment(y.lift, y.pallet).seated) return objective('Lift the pallet', 'Stop and raise the forks.', 'FORKS SEATED', y.pallet, .4);
  return objective('Pick up the pallet', 'Slide both forks into the pockets.', 'PALLET', y.pallet, .25);
}
