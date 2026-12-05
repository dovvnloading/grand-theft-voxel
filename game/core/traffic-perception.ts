import { worldCollisionIndex } from '../navigation';
import { ANIMAL_SPECIES } from './animal-catalog';
import { vehicleSpec } from '../vehicle-catalog';
import { rectangleContact, vehicleVerticalSpan, verticalSpansOverlap, type Rectangle } from './vehicle-footprint';
import { trafficControlWillYield } from './traffic-controls';
import type { GameState, Vec2, VehicleState, WorldDefinition } from './types';

export type TrafficHazard = 'clear' | 'vehicle' | 'junction' | 'pedestrian' | 'obstacle' | 'emergency';
export interface TrafficSenseOptions {
  desiredSpeed: number;
  headway: number;
  minGap: number;
  comfortableBrake: number;
  reactionTime: number;
  /** World-space point along the intended path, before the next sharp bend. */
  intent?: Vec2;
  /** Optional lateral displacement of that path, positive to the driver's right. */
  offset?: number;
  /** A deliberate pursuit may close on its target; other road users still count. */
  ignoreTargetId?: string;
}
export interface TrafficObservation {
  speedLimit: number;
  emergency: boolean;
  reason: TrafficHazard;
  leaderId?: string;
  /** Free space between projected bumpers, not distance between car centres. */
  gap?: number;
  blockingStationary?: boolean;
}

interface CarSample extends Rectangle {
  id: string;
  vx: number;
  vz: number;
  speed: number;
  siren: boolean;
  occupied: boolean;
  health: number;
  brakeForce: number;
  base: number;
  height: number;
}
interface PersonSample extends Vec2 { id: string; vx: number; vz: number }
interface TrafficFrame {
  tick: number;
  time: number;
  cars: Map<string, CarSample>;
  vehicleCells: Map<string, CarSample[]>;
  peopleCells: Map<string, PersonSample[]>;
  player: Vec2;
}

const frames = new WeakMap<GameState, TrafficFrame>();
/** Aircraft are perceived only where their hull band overlaps a road vehicle's,
 * with this extra clearance so a planner never trusts a near miss overhead. */
const AIR_CLEARANCE = .5;
const overlapsVertically = (a: CarSample, b: CarSample) => verticalSpansOverlap(a, b, a.base || b.base ? AIR_CLEARANCE : 0);

/** A committed maneuver's swept body, shared so drivers deciding in the same
 * tick see each other's intent. Earlier commitments outrank later ones; a tie
 * within one tick goes to the smaller vehicle id, independent of array order. */
interface Reservation { carId: string; tick: number; until: number; rects: Rectangle[];
  minX: number; maxX: number; minZ: number; maxZ: number }
const reservations = new WeakMap<GameState, Reservation[]>();
const outranks = (r: Reservation, carId: string, tick: number) => r.tick < tick || r.tick === tick && r.carId < carId;
function liveReservations(s: GameState): Reservation[] {
  const list = (reservations.get(s) ?? []).filter(r => r.until > s.time && r.until - s.time <= 8);
  reservations.set(s, list);
  return list;
}
function sweptRects(self: CarSample, waypoints: readonly TrafficManeuverPoint[]): Rectangle[] {
  const rects: Rectangle[] = [], points = [self, ...waypoints];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], steps = clamp(Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 1.5), 1, 32);
    for (let step = 1; step <= steps; step++) {
      const t = step / steps;
      rects.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, heading: a.heading + angleDelta(b.heading, a.heading) * t,
        width: self.width + .3, length: self.length + .3 });
    }
  }
  return rects;
}
export function reserveTrafficManeuver(s: GameState, car: VehicleState, waypoints: readonly TrafficManeuverPoint[], horizon: number): void {
  const self = sampleCar(car), rects = sweptRects(self, waypoints.slice(0, 32));
  const reach = Math.hypot(self.width, self.length) / 2 + .3;
  const list = liveReservations(s).filter(r => r.carId !== car.id);
  list.push({ carId: car.id, tick: s.tick, until: s.time + clamp(horizon, .5, 6), rects,
    minX: Math.min(...rects.map(r => r.x)) - reach, maxX: Math.max(...rects.map(r => r.x)) + reach,
    minZ: Math.min(...rects.map(r => r.z)) - reach, maxZ: Math.max(...rects.map(r => r.z)) + reach });
  reservations.set(s, list);
}
export function releaseTrafficManeuver(s: GameState, carId: string): void {
  const list = reservations.get(s);
  if (list) reservations.set(s, list.filter(r => r.carId !== carId));
}
function conflictsWithReservation(s: GameState, carId: string, rect: Rectangle): boolean {
  const own = liveReservations(s).find(r => r.carId === carId), tick = own?.tick ?? s.tick;
  const reach = Math.hypot(rect.width, rect.length) / 2;
  return liveReservations(s).some(r => r.carId !== carId && outranks(r, carId, tick)
    && rect.x + reach >= r.minX && rect.x - reach <= r.maxX && rect.z + reach >= r.minZ && rect.z - reach <= r.maxZ
    && r.rects.some(other => !!rectangleContact(rect, other)));
}
/** True when this car's own reservation overlaps one that outranks it: it
 * committed in the same tick as a higher-priority maneuver and must stand down. */
export function trafficManeuverPreempted(s: GameState, car: VehicleState): boolean {
  const own = liveReservations(s).find(r => r.carId === car.id);
  // Earlier ticks were already respected when this maneuver was checked; only
  // a same-tick commitment by a higher-priority driver can preempt it.
  return !!own && liveReservations(s).some(r => r.carId !== car.id && r.tick === own.tick && r.carId < car.id
    && own.minX <= r.maxX && own.maxX >= r.minX && own.minZ <= r.maxZ && own.maxZ >= r.minZ
    && own.rects.some(rect => r.rects.some(other => !!rectangleContact(rect, other))));
}
const CELL_SIZE = 16, MAX_LOOKAHEAD = 64;
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const angleDelta = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const cross = (ax: number, az: number, bx: number, bz: number) => ax * bz - az * bx;
const cellKey = (x: number, z: number) => `${Math.floor(x / CELL_SIZE)}:${Math.floor(z / CELL_SIZE)}`;

function insert<T extends Vec2>(cells: Map<string, T[]>, item: T) {
  const key = cellKey(item.x, item.z), bucket = cells.get(key);
  if (bucket) bucket.push(item); else cells.set(key, [item]);
}
function nearby<T extends Vec2>(cells: Map<string, T[]>, x: number, z: number, radius: number): T[] {
  const result: T[] = [];
  for (let cx = Math.floor((x - radius) / CELL_SIZE); cx <= Math.floor((x + radius) / CELL_SIZE); cx++) {
    for (let cz = Math.floor((z - radius) / CELL_SIZE); cz <= Math.floor((z + radius) / CELL_SIZE); cz++) {
      for (const body of cells.get(`${cx}:${cz}`) ?? []) {
        if (Math.abs(body.x - x) <= radius && Math.abs(body.z - z) <= radius) result.push(body);
      }
    }
  }
  return result;
}
function sampleCar(car: VehicleState): CarSample {
  const spec = vehicleSpec(car);
  return { id: car.id, x: car.x, z: car.z, heading: car.heading, width: spec.width, length: spec.length,
    vx: car.vx, vz: car.vz, speed: Math.hypot(car.vx, car.vz), siren: car.siren,
    occupied: !!car.driver, health: car.health, brakeForce: spec.brakeForce, ...vehicleVerticalSpan(car) };
}

/** Snapshot before integrating any car. Every driver then sees the same street,
 * independent of its position in the vehicle array. The frame is transient. */
export function prepareTrafficFrame(s: GameState, cars: readonly VehicleState[] = s.vehicles): void {
  const previous = frames.get(s);
  const elapsed = previous ? s.time - previous.time : 1 / 60;
  const dt = elapsed > 0 && elapsed <= .1 ? elapsed : 1 / 60;
  const frame: TrafficFrame = { tick: s.tick, time: s.time, cars: new Map(), vehicleCells: new Map(),
    peopleCells: new Map(), player: { x: s.player.x, z: s.player.z } };
  for (const car of cars) {
    // Every vehicle is sampled with its height band; each pair is then tested
    // with the physics overlap rule instead of a fixed altitude cutoff.
    const snapshot = sampleCar(car);
    frame.cars.set(car.id, snapshot); insert(frame.vehicleCells, snapshot);
  }
  // Every simulated person and ground animal is indexed, wherever the player is: a driver's
  // safety must not change at a player-distance boundary (#135). Queries stay bounded by cell.
  const addPerson = (person: Vec2 & { id: string; previous: Vec2; moving: boolean }) => {
    const vx = person.moving ? (person.x - person.previous.x) / dt : 0;
    const vz = person.moving ? (person.z - person.previous.z) / dt : 0;
    // Teleports and knockback are not a prediction of somebody's walking route.
    const scale = Math.min(1, 10 / (Math.hypot(vx, vz) || 1));
    insert(frame.peopleCells, { id: person.id, x: person.x, z: person.z, vx: vx * scale, vz: vz * scale });
  };
  for (const person of s.crowd) if (person.health > 0 && person.mode !== 'dead') addPerson(person);
  for (const person of s.peds) if (person.health > 0 && person.mode !== 'riding' && person.mode !== 'safe' && !person.vehicleId) addPerson(person);
  // Drivers yield to substantial ground animals using the same predictive lane
  // model. Rodents and flying birds cannot hold an entire traffic lane hostage.
  for (const animal of s.animals?.actors ?? []) {
    const species = ANIMAL_SPECIES[animal.speciesId];
    if (animal.health <= 0 || animal.y > .35 || species.radius < .3) continue;
    addPerson({ ...animal, moving: animal.speed > .05 });
  }
  if (!s.player.vehicleId && !s.rail?.ride && s.player.health > 0) {
    const vx = previous && elapsed > 0 && elapsed <= .1 ? (s.player.x - previous.player.x) / dt : 0;
    const vz = previous && elapsed > 0 && elapsed <= .1 ? (s.player.z - previous.player.z) / dt : 0;
    const scale = Math.min(1, 13 / (Math.hypot(vx, vz) || 1));
    insert(frame.peopleCells, { id: 'player', ...frame.player, vx: vx * scale, vz: vz * scale });
  }
  frames.set(s, frame);
}

function frameFor(s: GameState): TrafficFrame {
  const frame = frames.get(s);
  if (frame?.tick === s.tick && frame.time === s.time) return frame;
  prepareTrafficFrame(s);
  return frames.get(s)!;
}

/** Radius of an oriented body projected on an arbitrary unit axis. */
function support(body: Rectangle, x: number, z: number): number {
  const c = Math.cos(body.heading), s = Math.sin(body.heading);
  return Math.abs(x * c + z * s) * body.width / 2 + Math.abs(x * s - z * c) * body.length / 2;
}

/** Continuous SAT: both rectangles may translate during the interval. This
 * catches fast oncoming vehicles between samples instead of checking only the end. */
function sweepTime(a: Rectangle, b: Rectangle, dx: number, dz: number, duration: number): number | undefined {
  let enter = 0, leave = duration;
  const ac = Math.cos(a.heading), as = Math.sin(a.heading), bc = Math.cos(b.heading), bs = Math.sin(b.heading);
  for (const [nx, nz] of [[ac, as], [as, -ac], [bc, bs], [bs, -bc]]) {
    const separation = (b.x - a.x) * nx + (b.z - a.z) * nz;
    const radius = Math.abs(nx * ac + nz * as) * a.width / 2 + Math.abs(nx * as - nz * ac) * a.length / 2
      + Math.abs(nx * bc + nz * bs) * b.width / 2 + Math.abs(nx * bs - nz * bc) * b.length / 2;
    const speed = dx * nx + dz * nz;
    if (Math.abs(speed) < 1e-8) {
      if (Math.abs(separation) >= radius) return;
    } else {
      const first = (separation - radius) / speed, last = (separation + radius) / speed;
      enter = Math.max(enter, Math.min(first, last)); leave = Math.min(leave, Math.max(first, last));
      if (enter > leave) return;
    }
  }
  return enter <= duration && leave >= 0 ? Math.max(0, enter) : undefined;
}

function stopSpeed(gap: number, brake: number, reaction: number, leaderSpeed = 0): number {
  const lag = brake * reaction;
  return Math.max(0, Math.sqrt(lag * lag + Math.max(0, leaderSpeed) ** 2 + 2 * brake * Math.max(0, gap)) - lag);
}
function onGridRoad(p: Vec2, w: WorldDefinition): boolean {
  const edge = w.roads.width / 2;
  return w.roads.vertical.some(x => Math.abs(p.x - x) <= edge) || w.roads.horizontal.some(z => Math.abs(p.z - z) <= edge);
}

/** Local, predictive speed constraints. Personalities supply comfort margins;
 * the chassis still supplies the last-resort braking limit. */
export function senseTraffic(s: GameState, car: VehicleState, w: WorldDefinition, options: TrafficSenseOptions): TrafficObservation {
  const frame = frameFor(s), self = frame.cars.get(car.id) ?? sampleCar(car);
  const desired = Math.max(0, options.desiredSpeed), headway = clamp(options.headway, .45, 3.5);
  const minGap = clamp(options.minGap, .55, 5), brake = clamp(options.comfortableBrake, 1.5, self.brakeForce);
  const reaction = clamp(options.reactionTime, .08, 1.8);
  const intentDistance = options.intent ? Math.hypot(options.intent.x - self.x, options.intent.z - self.z) : 0;
  const intendedHeading = options.intent && intentDistance > .1 ? Math.atan2(options.intent.x - self.x, -(options.intent.z - self.z)) : self.heading;
  const bend = angleDelta(intendedHeading, self.heading);
  const heading = self.heading + clamp(bend, -.48, .48);
  const fx = Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx;
  const offset = clamp(options.offset ?? 0, -5, 5);
  const origin = { x: self.x + rx * offset, z: self.z + rz * offset };
  const front = support(self, fx, fz), halfWidth = support(self, rx, rz);
  const speed = Math.max(0, self.vx * fx + self.vz * fz);
  const lookahead = clamp(front + minGap + speed * (reaction + headway) + speed * speed / (2 * brake) + 7, 14, MAX_LOOKAHEAD);
  const result: TrafficObservation = { speedLimit: desired, emergency: false, reason: 'clear' };
  const limit = (value: number, reason: TrafficHazard, emergency = false) => {
    value = Math.max(0, value);
    if (value < result.speedLimit - .001) { result.speedLimit = value; result.reason = reason; }
    else if (emergency && value <= result.speedLimit + .001) result.reason = reason;
    result.emergency ||= emergency;
  };

  for (const other of nearby(frame.vehicleCells, self.x, self.z, Math.min(MAX_LOOKAHEAD, lookahead + 12))) {
    if (other.id === self.id || other.id === options.ignoreTargetId || !overlapsVertically(self, other)) continue;
    const dx = other.x - origin.x, dz = other.z - origin.z;
    const ahead = dx * fx + dz * fz, across = dx * rx + dz * rz;
    const otherFront = support(other, fx, fz), otherWidth = support(other, rx, rz);
    const along = other.vx * fx + other.vz * fz;
    const ofx = Math.sin(other.heading), ofz = -Math.cos(other.heading), alignment = fx * ofx + fz * ofz;
    const crossingCar = other.occupied && other.health > 0 && Math.abs(alignment) <= .82;
    if (other.siren && other.occupied && other.health > 0 && other.speed > 1 && Math.abs(across) < 6) {
      // Make room for an overtaking responder; a receding siren ahead isn't an obstacle.
      if (alignment > .65 && ahead < 6 && ahead > -32 || alignment < -.65 && ahead > -4 && ahead < 27) {
        limit(Math.min(3.5, desired * .5), 'emergency');
      }
    }

    const inCorridor = ahead > 0 && ahead - front - otherFront < lookahead && Math.abs(across) < halfWidth + otherWidth + .25;
    // Cross traffic gets the junction decision below. Treating its lateral
    // velocity as a stopped leader makes both cars brake regardless of priority.
    // Actual impending body contact always overrides that right of way.
    const crossingPace = Math.max(speed, Math.min(3, desired));
    const crossingContact = crossingCar && inCorridor ? sweepTime({ ...self, ...origin }, other,
      fx * crossingPace - other.vx, fz * crossingPace - other.vz, .9) : undefined;
    if (inCorridor && (!crossingCar || crossingContact !== undefined)) {
      const gap = ahead - front - otherFront, closing = speed - along;
      const stationary = other.speed < .6;
      if (result.gap === undefined || gap < result.gap) {
        result.gap = gap; result.leaderId = other.id; result.blockingStationary = stationary;
      }
      const free = gap - minGap + Math.min(0, along) * reaction;
      const stopping = stopSpeed(free, brake, reaction, along);
      const spacing = Math.max(0, along + (gap - minGap - Math.max(0, along) * headway) / Math.max(.75, headway));
      const requiredBrake = closing > 0 ? closing * closing / (2 * Math.max(.15, gap - .4)) : 0;
      const emergency = gap < .35 || closing > .5 && (gap / closing < .65 || requiredBrake > self.brakeForce * .72);
      limit(Math.min(stopping, spacing), 'vehicle', emergency);
    }

    // Solve where the two intended centre lines meet. Stable arrival priority
    // prevents the symmetric stop/go dance of two equally cautious drivers.
    if (!crossingCar || trafficControlWillYield(s, other.id)) continue;
    const determinant = cross(fx, fz, ofx, ofz);
    if (Math.abs(determinant) < .25) continue;
    const toCrossing = cross(dx, dz, ofx, ofz) / determinant;
    const otherToCrossing = cross(dx, dz, fx, fz) / determinant;
    if (toCrossing < -front || otherToCrossing < -other.length / 2 || toCrossing > Math.min(42, lookahead) || otherToCrossing > 42) continue;
    // Use the same estimate for both participants. Giving only this driver its
    // desired speed lets two stopped cars each decide they would arrive first.
    const ownPace = Math.max(3.5, self.speed), otherPace = Math.max(3.5, other.speed);
    const ownClearance = front + otherFront + .4;
    const otherClearance = other.length / 2 + support(self, ofx, ofz) + .4;
    const ownEntry = Math.max(0, toCrossing - ownClearance) / ownPace;
    const ownExit = Math.max(0, toCrossing + ownClearance) / ownPace;
    const otherEntry = Math.max(0, otherToCrossing - otherClearance) / otherPace;
    const otherExit = Math.max(0, otherToCrossing + otherClearance) / otherPace;
    if (ownEntry > otherExit + .45 || otherEntry > ownExit + .45) continue;
    const ownInside = toCrossing <= ownClearance;
    const otherInside = otherToCrossing <= otherClearance;
    const ownArrival = Math.max(0, toCrossing) / ownPace, otherArrival = Math.max(0, otherToCrossing) / otherPace;
    const otherFirst = otherArrival < ownArrival - .55 || Math.abs(otherArrival - ownArrival) <= .55 && other.id < self.id;
    const yieldToOther = otherInside && !ownInside || other.siren || ownInside === otherInside && otherFirst;
    if (!yieldToOther) continue;
    const gap = Math.max(0, toCrossing - ownClearance - .8);
    limit(stopSpeed(gap, brake, reaction), other.siren ? 'emergency' : 'junction',
      crossingContact !== undefined && crossingContact < .55 && speed > 2);
  }

  const gridRoad = onGridRoad(self, w);
  for (const person of nearby(frame.peopleCells, self.x, self.z, Math.min(MAX_LOOKAHEAD, lookahead + 6))) {
    const dx = person.x - origin.x, dz = person.z - origin.z;
    const ahead = dx * fx + dz * fz, across = dx * rx + dz * rz;
    // Forward travel carries the rear bumper away from someone behind the car.
    // Reverse and passing maneuvers inspect the full swept body separately.
    if (ahead < 0 || ahead > lookahead + 4) continue;
    const along = person.vx * fx + person.vz * fz, lateral = person.vx * rx + person.vz * rz;
    const gap = ahead - front - .55, arrival = gap / Math.max(1.5, speed, desired * .6);
    if (arrival > 3.5) continue;
    const t = clamp(arrival, 0, 3.5), first = across + lateral * Math.max(0, t - .35), last = across + lateral * (t + .35);
    const nearestAcross = first * last <= 0 ? 0 : Math.min(Math.abs(first), Math.abs(last));
    const immediate = Math.abs(across) < halfWidth + .65 && gap < Math.max(3, speed * .4);
    if (!immediate && nearestAcross >= halfWidth + .75) continue;
    const predicted = { x: person.x + person.vx * t, z: person.z + person.vz * t };
    // A person walking parallel on the pavement cannot halt the adjacent lane.
    // County lanes aren't represented by the city's orthogonal road arrays.
    if (!immediate && gridRoad && !onGridRoad(predicted, w)) continue;
    const available = Math.min(gap, ahead + along * t - front - .75) - .7;
    limit(stopSpeed(available, brake, reaction), 'pedestrian', available < Math.max(.8, speed * .55));
  }

  const staticReach = Math.abs(bend) > .08 && intentDistance > .1 ? Math.min(lookahead, Math.max(4, intentDistance)) : lookahead;
  const shape: Rectangle = { ...self, ...origin, width: self.width + .22, length: self.length + .16 };
  const end = { x: origin.x + fx * staticReach, z: origin.z + fz * staticReach };
  const radius = Math.hypot(self.width, self.length) / 2 + .3;
  const index = worldCollisionIndex(w);
  for (const box of index.query(Math.min(origin.x, end.x) - radius, Math.min(origin.z, end.z) - radius,
    Math.max(origin.x, end.x) + radius, Math.max(origin.z, end.z) + radius)) {
    const obstacle: Rectangle = { x: box.x, z: box.z, width: box.width, length: box.depth, heading: 0 };
    const contact = sweepTime(shape, obstacle, fx, fz, staticReach);
    if (contact === undefined) continue;
    // A harmless margin overlap while moving away must not prevent recovery.
    if (contact < .001) {
      const overlap = rectangleContact(shape, obstacle);
      if (overlap && fx * overlap.nx + fz * overlap.nz > .1) continue;
    }
    const gap = contact - .5;
    limit(stopSpeed(gap, brake, reaction), 'obstacle', gap < Math.max(.4, speed * .5));
  }
  const xRadius = support(shape, 1, 0), zRadius = support(shape, 0, 1), bounds = w.bounds;
  const edgeX = Math.abs(fx) > .001 ? (fx > 0 ? bounds.maxX - origin.x - xRadius : origin.x - bounds.minX - xRadius) / Math.abs(fx) : Infinity;
  const edgeZ = Math.abs(fz) > .001 ? (fz > 0 ? bounds.maxZ - origin.z - zRadius : origin.z - bounds.minZ - zRadius) / Math.abs(fz) : Infinity;
  const edgeGap = Math.min(edgeX, edgeZ);
  if (edgeGap < staticReach) limit(stopSpeed(edgeGap - .5, brake, reaction), 'obstacle', edgeGap < Math.max(.4, speed * .5));
  return result;
}

export type TrafficManeuverPoint = Vec2 & { heading: number };

/** Check a proposed pull-over or reverse against the entire swept body. */
export function trafficManeuverClear(s: GameState, car: VehicleState, w: WorldDefinition,
  destination: TrafficManeuverPoint, horizon = 1.2): boolean {
  return trafficPathClear(s, car, w, [destination], horizon);
}

/** A pass has an entry, an alongside section and a merge. Check those actual
 * segments, rather than a diagonal shortcut through the vehicle being passed.
 * Predictions use elapsed time across the complete path and never mutate the
 * shared frame. Targets receive the same clearance as every other road user. */
export function trafficPathClear(s: GameState, car: VehicleState, w: WorldDefinition,
  waypoints: readonly TrafficManeuverPoint[], horizon = 3): boolean {
  if (!Number.isFinite(horizon) || !waypoints.length || waypoints.length > 32
    || waypoints.some(p => ![p.x, p.z, p.heading].every(Number.isFinite))) return false;
  const frame = frameFor(s), self = frame.cars.get(car.id) ?? sampleCar(car);
  const points: readonly TrafficManeuverPoint[] = [self, ...waypoints];
  const weights: number[] = [];
  let distance = 0, weight = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i], length = Math.hypot(b.x - a.x, b.z - a.z);
    const value = Math.max(.01, length, Math.abs(angleDelta(b.heading, a.heading)) * self.length / 2);
    weights.push(value); weight += value; distance += length;
  }
  if (distance > MAX_LOOKAHEAD) return false;
  const duration = clamp(horizon, .1, 6), radius = Math.hypot(self.width, self.length) / 2 + .6;
  const minX = Math.min(...points.map(p => p.x)) - radius, maxX = Math.max(...points.map(p => p.x)) + radius;
  const minZ = Math.min(...points.map(p => p.z)) - radius, maxZ = Math.max(...points.map(p => p.z)) + radius;
  const cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
  // A fast oncoming car may start beyond the local sensing radius but enter
  // a multi-second pass. This cheap fleet broad phase considers its full sweep.
  const cars = [...frame.cars.values()].filter(other => {
    if (other.id === self.id || !overlapsVertically(self, other)) return false;
    const x = other.x + other.vx * duration, z = other.z + other.vz * duration;
    const hx = support(other, 1, 0), hz = support(other, 0, 1);
    return Math.max(other.x, x) + hx >= minX && Math.min(other.x, x) - hx <= maxX
      && Math.max(other.z, z) + hz >= minZ && Math.min(other.z, z) - hz <= maxZ;
  });
  const people = nearby(frame.peopleCells, cx, cz, Math.max(maxX - minX, maxZ - minZ) / 2 + duration * 13);
  const index = worldCollisionIndex(w), bounds = w.bounds;
  const boxes = index.query(minX, minZ, maxX, maxZ);
  const obstructs = (a: Rectangle, b: Rectangle, mx: number, mz: number) => {
    const at = sweepTime(a, b, mx, mz, 1);
    if (at === undefined) return false;
    if (at <= .0001) {
      const overlap = rectangleContact(a, b);
      if (overlap && mx * overlap.nx + mz * overlap.nz > .001) {
        const after = rectangleContact({ ...a, x: a.x + mx, z: a.z + mz }, b);
        if (!after || after.depth < overlap.depth - .001) return false;
      }
    }
    return true;
  };
  let elapsed = 0;
  for (let segment = 1; segment < points.length; segment++) {
    const from = points[segment - 1], to = points[segment];
    const dx = to.x - from.x, dz = to.z - from.z, turn = angleDelta(to.heading, from.heading);
    const segmentTime = duration * weights[segment - 1] / weight;
    const steps = clamp(Math.ceil(Math.max(Math.hypot(dx, dz) / 1.5, Math.abs(turn) / .10)), 1, 32);
    const margin = .14 + Math.abs(turn) / steps * Math.hypot(self.width, self.length) / 4;
    for (let step = 0; step < steps; step++) {
      const first = step / steps, last = (step + 1) / steps, at = elapsed + segmentTime * first;
      const a: Rectangle = { x: from.x + dx * first, z: from.z + dz * first,
        heading: from.heading + turn * (first + last) / 2, width: self.width + margin * 2, length: self.length + margin * 2 };
      const mx = dx / steps, mz = dz / steps, dt = segmentTime / steps;
      const extentX = support(a, 1, 0), extentZ = support(a, 0, 1);
      for (const t of [first, last]) {
        const x = from.x + dx * t, z = from.z + dz * t;
        if (x - extentX < bounds.minX || x + extentX > bounds.maxX || z - extentZ < bounds.minZ || z + extentZ > bounds.maxZ) return false;
      }
      for (const box of boxes) {
        if (obstructs(a, { x: box.x, z: box.z, heading: 0, width: box.width, length: box.depth }, mx, mz)) return false;
      }
      if (conflictsWithReservation(s, self.id, a)) return false;
      for (const other of cars) {
        const b: Rectangle = { ...other, x: other.x + other.vx * at, z: other.z + other.vz * at };
        if (obstructs(a, b, mx - other.vx * dt, mz - other.vz * dt)) return false;
      }
      for (const person of people) {
        const b: Rectangle = { x: person.x + person.vx * at, z: person.z + person.vz * at,
          heading: 0, width: 1.15, length: 1.15 };
        if (obstructs(a, b, mx - person.vx * dt, mz - person.vz * dt)) return false;
      }
    }
    elapsed += segmentTime;
  }
  return true;
}
