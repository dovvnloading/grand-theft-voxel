import { clearIndexedRouteSegment, worldCollisionIndex } from '../navigation';
import { vehicleSpec } from '../vehicle-catalog';
import { vehicleDamageHandling } from './vehicle-damage';
import { countyCruiseSpeed } from './county-vehicles';
import { regionalRouteAllowed } from './regional-traffic';
import { streetLineOfSight, hearsAt } from './street-senses';
import { distanceToVehicle } from './vehicle-footprint';
import { ensureTrafficDriver, isAmbientTrafficDriver, provokeTrafficDriver, requestTrafficHorn, tickTrafficTemper } from './traffic-personality';
import { releaseTrafficManeuver, reserveTrafficManeuver, senseTraffic, trafficManeuverClear, trafficManeuverPreempted, trafficPathClear,
  type TrafficObservation } from './traffic-perception';
import { buildTrafficPath, onTrafficRoad, sampleTrafficPath, trafficAngle, trafficRoadRoute, type TrafficPath, type TrafficPathSample } from './traffic-routing';
import { rememberTrafficPath, trafficControlDecision, trafficControlWillYield } from './traffic-controls';
import type { GameInput, GameState, Vec2, VehicleState, WorldDefinition } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const idle = (): GameInput => ({ throttle: 0, steer: 0, brake: 0, handbrake: false, moveX: 0, moveZ: 0, sprint: false, interact: false });
interface Passing {
  carId: string; heading: number; until: number; path: TrafficPath; cursor?: number; speedLimit: number;
  yielding?: boolean; siren?: boolean;
  /** Seconds the merge has been blocked by something other than a lawful oncoming wait. */
  blocked?: number;
}
/** A pass blocked this long at its merge stands down and hands the car back to
 * ordinary routing and stuck recovery, instead of holding the opposing lane. */
const PASS_MERGE_WAIT = 8;
interface Motion {
  source: Vec2[]; path: TrafficPath; cursor?: number; routeIndex: number; laps: number;
  excursion?: { path: TrafficPath; cursor?: number; purpose: 'pursuit' | 'return' };
  repathAt: number; lastDestination?: Vec2; wasPursuing: boolean;
  nextSense: number; hazard?: TrafficObservation; lastLeader?: string;
  waiting: number; pass?: Passing; passAfter: number; yieldAfter: number; sirenAfter: number;
  recoveryAfter: number; ramUntil: number; ramAfter: number; brakeCheckUntil: number; brakeCheckAfter: number;
}
const motions = new WeakMap<VehicleState, Motion>();
const hornInputs = new WeakMap<GameState, { held: boolean; after: number }>();
type SirenSample = Pick<VehicleState, 'id' | 'x' | 'z' | 'heading' | 'speed'>;
const sirenFrames = new WeakMap<GameState, { tick: number; time: number; units: SirenSample[] }>();

/** A bounded fleet snapshot is shared by all drivers observing this frame. */
function approachingSirens(s: GameState): readonly SirenSample[] {
  const frame = sirenFrames.get(s);
  if (frame?.tick === s.tick && frame.time === s.time) return frame.units;
  const units = s.vehicles.filter(car => car.siren && car.driver && car.health > 0
    && !car.damage?.burning && !car.flight && !car.marine && (car.role === 'emergency' || car.role === 'police'))
    .map(car => ({ id: car.id, x: car.x, z: car.z, heading: car.heading, speed: car.speed }));
  sirenFrames.set(s, { tick: s.tick, time: s.time, units });
  return units;
}

function motionFor(car: VehicleState, w: WorldDefinition): Motion {
  let memory = motions.get(car);
  if (!memory || memory.source !== car.route) {
    memory = { source: car.route, path: buildTrafficPath(car, car.route, true, w), routeIndex: car.routeIndex,
      laps: 0, repathAt: 0, wasPursuing: false, nextSense: 0, waiting: 0, passAfter: 0, yieldAfter: 0, sirenAfter: 0,
      recoveryAfter: 0, ramUntil: 0, ramAfter: 0, brakeCheckUntil: 0, brakeCheckAfter: 0 };
    motions.set(car, memory);
  }
  return memory;
}

function stopRetaliating(s: GameState, car: VehicleState): void {
  const driver = ensureTrafficDriver(s, car);
  driver.mood = 'cooling'; driver.moodUntil = s.time + 6;
  driver.cooldownUntil = Math.max(driver.cooldownUntil, s.time + 18 + driver.profile.patience);
  driver.offenderId = null; driver.lastKnown = undefined; driver.episodeUntil = 0;
  driver.anger = Math.min(driver.anger, .34);
}

/** A grudge follows something the driver saw, and stops when contact or the driver is lost. */
function retaliationTarget(s: GameState, car: VehicleState, w: WorldDefinition, memory: Motion): VehicleState | undefined {
  const driver = ensureTrafficDriver(s, car);
  if (driver.mood !== 'retaliating') return undefined;
  const target = s.vehicles.find(other => other.id === driver.offenderId);
  if (!target || !target.driver || target.health <= 0 || target.damage?.burning || car.health < 27
    || distance(car, target) > 100 || s.safehouse.inside || s.county.ride) {
    stopRetaliating(s, car); return undefined;
  }
  if (!memory.wasPursuing) {
    const active = s.vehicles.filter(other => other !== car && other.traffic?.mood === 'retaliating'
      && other.traffic.behavior === 'pursuing').length;
    if (active >= 3) { stopRetaliating(s, car); return undefined; }
  }
  const gap = distance(car, target), bearing = Math.atan2(target.x - car.x, car.z - target.z);
  const visible = gap < 68 && (gap < 13 || Math.abs(trafficAngle(bearing, car.heading)) < 2.3) && streetLineOfSight(s, car, target, w);
  if (visible) {
    driver.lastKnown = { x: target.x, z: target.z }; driver.lastSeenAt = s.time;
  } else if (s.time - driver.lastSeenAt > 4.5) { stopRetaliating(s, car); return undefined; }
  return visible ? target : undefined;
}

function beginReturn(s: GameState, car: VehicleState, w: WorldDefinition, memory: Motion): void {
  memory.excursion = undefined; memory.cursor = undefined; memory.pass = undefined;
  const sample = sampleTrafficPath(memory.path, car, undefined, 12, 1);
  if (!sample || sample.distanceFromPath < 3 && Math.abs(trafficAngle(sample.tangent, car.heading)) < .75) return;
  const route = trafficRoadRoute(car, sample.aim, w);
  if (route.length > 1) memory.excursion = { path: buildTrafficPath(car, route, false, w), purpose: 'return' };
}

function updatePursuit(s: GameState, car: VehicleState, w: WorldDefinition, memory: Motion, target?: VehicleState): void {
  const driver = ensureTrafficDriver(s, car), pursuing = driver.mood === 'retaliating';
  if (memory.pass?.yielding) return;
  if (!pursuing && memory.wasPursuing) beginReturn(s, car, w, memory);
  memory.wasPursuing = pursuing;
  if (!pursuing || countyCruiseSpeed(car.id) !== undefined || !driver.lastKnown || s.time < memory.repathAt) return;
  memory.repathAt = s.time + 1.1 + driver.profile.reactionTime;
  const destination = target ? { x: target.x + target.vx * .55, z: target.z + target.vz * .55 } : driver.lastKnown;
  if (!onTrafficRoad(destination, target?.heading ?? car.heading, car, w)) return;
  if (memory.excursion?.purpose === 'pursuit' && memory.lastDestination && distance(destination, memory.lastDestination) < 8) return;
  const route = trafficRoadRoute(car, destination, w);
  if (route.length < 2) return;
  memory.lastDestination = { ...destination };
  memory.excursion = { path: buildTrafficPath(car, route, false, w), purpose: 'pursuit' };
  memory.pass = undefined;
}

/** Drivers sometimes continue across blocks instead of circling the same four corners. */
function varyCircuit(s: GameState, car: VehicleState, w: WorldDefinition, memory: Motion): void {
  if (car.route.length !== 4 || countyCruiseSpeed(car.id) !== undefined || memory.excursion || car.traffic?.mood !== 'calm') return;
  const [a, b, c, d] = car.route;
  if (a.z !== b.z || b.x !== c.x || c.z !== d.z || d.x !== a.x || b.x <= a.x || d.z <= a.z) return;
  const xs = w.roads.vertical.filter(x => x > a.x + 8).sort((a, b) => a - b);
  const zs = w.roads.horizontal.filter(z => z > a.z + 8).sort((a, b) => a - b);
  if (!xs.length || !zs.length) return;
  const serial = Number(car.id.slice(8)) || 0, phase = (Math.imul(serial + 13, 1103515245) + s.seed + memory.laps * 97) >>> 0;
  const x = xs[Math.min(xs.length - 1, phase % 5 === 0 ? 2 : phase % 3 === 0 ? 1 : 0)] - 3;
  const z = zs[Math.min(zs.length - 1, phase % 7 === 0 ? 2 : phase % 4 === 0 ? 1 : 0)] - 3;
  if (x === b.x && z === c.z) return;
  const route = [{ ...a }, { x, z: a.z }, { x, z }, { x: a.x, z }];
  if (!regionalRouteAllowed(car.modelId, route)) return;
  const index = worldCollisionIndex(w), clearance = vehicleSpec(car).width / 2 + .35;
  if (!route.every((p, i) => clearIndexedRouteSegment(p, route[(i + 1) % 4], w, index, clearance))) return;
  car.route = route; memory.source = route; memory.path = buildTrafficPath(car, route, true, w); memory.cursor = undefined;
}

function atJunction(car: VehicleState, heading: number, w: WorldDefinition, reach: number): boolean {
  const fx = Math.sin(heading), fz = -Math.cos(heading);
  const coordinates = Math.abs(fx) > Math.abs(fz) ? w.roads.vertical : w.roads.horizontal;
  const position = Math.abs(fx) > Math.abs(fz) ? car.x : car.z;
  const direction = Math.abs(fx) > Math.abs(fz) ? fx : fz;
  return coordinates.some(c => (c - position) * direction > -9 && (c - position) * direction < reach);
}

/** Pull toward the right curb only where the whole car can leave a clear lane.
 * Near a junction the ordinary predictive priority rule remains in charge. */
function beginSirenYield(s: GameState, car: VehicleState, w: WorldDefinition, memory: Motion, sample: TrafficPathSample): void {
  if (memory.pass || s.time < memory.sirenAfter || car.reverseTimer > 0 || countyCruiseSpeed(car.id) !== undefined
    || Math.abs(trafficAngle(sample.tangent, car.heading)) > .24 || atJunction(car, sample.tangent, w, 23)) return;
  memory.sirenAfter = s.time + .4;
  const heading = sample.tangent, fx = Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx;
  let responder: SirenSample | undefined, nearest = Infinity;
  for (const other of approachingSirens(s)) {
    if (other.id === car.id || Math.cos(trafficAngle(other.heading, heading)) < .78) continue;
    const dx = other.x - car.x, dz = other.z - car.z, along = dx * fx + dz * fz, across = Math.abs(dx * rx + dz * rz);
    if (along > 3 || along < -54 || across > 6 || other.speed < .8 && along < -18
      || other.speed < car.speed - 1.5 && along < -15 || -along >= nearest) continue;
    if (!hearsAt(car, other, 60, w)) continue;
    responder = other; nearest = -along;
  }
  if (!responder) return;
  const spec = vehicleSpec(car), entry = Math.max(7, spec.length * 1.35, Math.min(11, car.speed * .7 + 5)), reach = entry + 6;
  // A long body needs a shallower entry. Try smaller offsets when a parked
  // vehicle or narrow curb denies the full maneuver; never enter the sidewalk.
  for (const offset of [2.35, 1.95, 1.55]) {
    const at = (along: number) => ({ x: car.x + fx * along + rx * offset, z: car.z + fz * along + rz * offset });
    const path = buildTrafficPath(car, [{ x: car.x, z: car.z }, at(entry), at(reach)], false, w);
    const maneuver = path.points.slice(1).map((point, i) => {
      const before = path.points[i], after = path.points[Math.min(i + 2, path.points.length - 1)];
      return { ...point, heading: i === path.points.length - 2 ? heading : Math.atan2(after.x - before.x, before.z - after.z) };
    });
    const horizon = reach / Math.max(3.5, Math.min(7, car.speed));
    if (!maneuver.every(p => onTrafficRoad(p, p.heading, car, w)) || !trafficPathClear(s, car, w, maneuver, horizon)) continue;
    memory.pass = { carId: responder.id, heading, until: s.time + 12, path, speedLimit: 7, yielding: true, siren: true };
    reserveTrafficManeuver(s, car, maneuver, horizon);
    memory.nextSense = 0; memory.waiting = 0;
    memory.ramUntil = 0; memory.brakeCheckUntil = 0;
    // A deliberate wait at the curb is not a navigation failure to reverse out of.
    car.stuckTimer = 0; memory.recoveryAfter = Math.max(memory.recoveryAfter, s.time + 12);
    return;
  }
}

function passingAim(s: GameState, car: VehicleState, w: WorldDefinition, memory: Motion, sample: TrafficPathSample, dt: number, heldByControl = false): Vec2 {
  const driver = ensureTrafficDriver(s, car), spec = vehicleSpec(car), hazard = memory.hazard;
  const heading = sample.tangent, fx = Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx;
  const leader = hazard?.leaderId ? s.vehicles.find(other => other.id === hazard.leaderId) : undefined;
  const opposing = leader?.driver && leader.health > 0 && Math.cos(trafficAngle(leader.heading, heading)) < -.7;
  beginSirenYield(s, car, w, memory, sample);
  // An opposing car in this lane is not an ordinary queue. Make room early,
  // before braking removes the steering room, then wait for a clear merge.
  // A distant stop approach must not lock both cars together. The control's
  // speed limit still constrains this maneuver before the actual stop line.
  if (!memory.pass && opposing && hazard?.reason === 'vehicle' && s.time >= memory.yieldAfter
    && countyCruiseSpeed(car.id) === undefined
    && Math.abs(trafficAngle(heading, car.heading)) < .3 && !atJunction(car, heading, w, 20)) {
    memory.yieldAfter = s.time + .45;
    const gap = hazard.gap ?? 0, otherSpec = vehicleSpec(leader);
    const across = (leader.x - car.x) * rx + (leader.z - car.z) * rz;
    const separation = (spec.width + otherSpec.width) / 2 + .75;
    const offsets = [Math.max(1.7, across + separation), Math.min(-1.7, across - separation)];
    if (gap < 4 && car.speed < .7 && s.time >= memory.recoveryAfter) {
      const rear = { x: car.x - fx * 3.5, z: car.z - fz * 3.5, heading: car.heading };
      if (trafficManeuverClear(s, car, w, rear, 1.4)) { car.reverseTimer = 1; memory.recoveryAfter = s.time + 6; }
    }
    if (gap > 4 && car.reverseTimer <= 0) for (const offset of offsets) {
      if (Math.abs(offset) > 4) continue;
      const entry = Math.max(6, Math.min(10, gap * .38)), reach = entry + 6;
      const at = (along: number) => ({ x: car.x + fx * along + rx * offset, z: car.z + fz * along + rz * offset });
      const path = buildTrafficPath(car, [{ x: car.x, z: car.z }, at(entry), at(reach)], false, w);
      const maneuver = path.points.slice(1).map((point, i) => {
        const before = path.points[i], after = path.points[Math.min(i + 2, path.points.length - 1)];
        return { ...point, heading: i === path.points.length - 2 ? heading : Math.atan2(after.x - before.x, before.z - after.z) };
      });
      const horizon = reach / Math.max(3, Math.min(7, car.speed));
      if (maneuver.every(p => onTrafficRoad(p, p.heading, car, w)) && trafficPathClear(s, car, w, maneuver, horizon)) {
        memory.pass = { carId: leader.id, heading, until: s.time + horizon + 5, path, speedLimit: 7, yielding: true };
        reserveTrafficManeuver(s, car, maneuver, horizon);
        memory.nextSense = 0; break;
      }
    }
  }
  if (!memory.pass && !heldByControl && leader && !trafficControlWillYield(s, leader.id) && hazard?.reason === 'vehicle' && s.time >= memory.passAfter
    && memory.waiting > driver.profile.patience && (hazard.gap ?? 0) > .7
    && countyCruiseSpeed(car.id) === undefined && !memory.excursion && driver.mood !== 'retaliating'
    && (leader.speed < .8 && !leader.driver || driver.profile.speedFactor > 1.06 && leader.speed < 8)
    && Math.abs(trafficAngle(heading, car.heading)) < .18 && !atJunction(car, heading, w, 32)) {
    const width = (spec.width + vehicleSpec(leader).width) / 2 + .9;
    const gap = hazard.gap ?? 0;
    // Ordinary following only backs up to pass an unattended obstruction.
    if (gap < 3.6 && !leader.driver && s.time >= memory.recoveryAfter) {
      const rear = { x: car.x - fx * 3.5, z: car.z - fz * 3.5, heading: car.heading };
      if (trafficManeuverClear(s, car, w, rear, 1.2)) { car.reverseTimer = 1; memory.recoveryAfter = s.time + 7; }
    }
    for (const offset of [-width, width]) {
      if (gap < 3.6 || car.reverseTimer > 0) break;
      const entry = Math.min(7, Math.max(3, gap - 1.3));
      const reach = Math.max(16, distance(car, leader) + vehicleSpec(leader).length + 5 + leader.speed * 2.5);
      if (reach > 48 || atJunction(car, heading, w, reach + 12)) continue;
      const at = (along: number, lateral: number) => ({ x: sample.point.x + fx * along + rx * lateral,
        z: sample.point.z + fz * along + rz * lateral, heading });
      const points = [at(entry, offset), at(reach, offset), at(reach + 7, 0)];
      const roadClear = points.every(point => onTrafficRoad(point, heading, car, w));
      const horizon = (reach + 8) / Math.max(6, car.speed, 10.5 * driver.profile.speedFactor);
      const path = buildTrafficPath(car, [{ x: car.x, z: car.z }, ...points], false, w);
      const maneuver = path.points.slice(1).map((point, i) => {
        const before = path.points[i], after = path.points[Math.min(i + 2, path.points.length - 1)];
        return { ...point, heading: i === path.points.length - 2 ? heading : Math.atan2(after.x - before.x, before.z - after.z) };
      });
      if (roadClear && maneuver.every(p => onTrafficRoad(p, p.heading, car, w)) && trafficPathClear(s, car, w, maneuver, horizon)) {
        memory.pass = { carId: leader.id, heading, until: s.time + horizon * 2 + 3, path, speedLimit: 10 };
        reserveTrafficManeuver(s, car, maneuver, horizon);
        memory.nextSense = 0; break;
      }
    }
    memory.passAfter = s.time + 2;
  }
  const pass = memory.pass;
  // Two drivers may commit overlapping maneuvers in one tick. The lower-priority
  // one stands down on its next tick, before it has moved into the shared space.
  if (pass && trafficManeuverPreempted(s, car)) {
    memory.pass = undefined; memory.passAfter = s.time + 2; memory.nextSense = 0;
    releaseTrafficManeuver(s, car.id);
    return sample.aim;
  }
  if (pass) {
    const planned = sampleTrafficPath(pass.path, car, pass.cursor, clamp(2.6 + car.speed * .28, 3, 5.8), driver.profile.cornering);
    const oncoming = pass.yielding ? s.vehicles.find(other => other.id === pass.carId) : undefined;
    const oncomingInLane = oncoming && Math.abs((oncoming.x - sample.point.x) * rx + (oncoming.z - sample.point.z) * rz)
      < (spec.width + vehicleSpec(oncoming).width) / 2 + .8;
    const oncomingAhead = !pass.siren && oncoming?.driver && oncoming.health > 0 && oncomingInLane
      && (oncoming.x - car.x) * fx + (oncoming.z - car.z) * fz > -(spec.length + vehicleSpec(oncoming).length) / 2 - 2
      && distance(car, oncoming) < 32 && Math.cos(trafficAngle(oncoming.heading, heading)) < -.5;
    const responderAlong = oncoming ? (oncoming.x - car.x) * fx + (oncoming.z - car.z) * fz : Infinity;
    const sirenPassing = pass.siren && oncoming?.siren && oncoming.driver && oncoming.health > 0 && s.time < pass.until
      && responderAlong < (spec.length + vehicleSpec(oncoming).length) / 2 + 5
      && responderAlong > -60 && Math.abs(trafficAngle(oncoming.heading, heading)) < .9;
    const canMerge = (s.time >= pass.until || !planned || planned.remaining <= 2) && !oncomingAhead && !sirenPassing
      && trafficManeuverClear(s, car, w, { ...sample.aim, heading }, 1.3);
    const earlyMerge = s.time >= pass.until && canMerge;
    if (planned && planned.remaining > 2 && !earlyMerge) {
      pass.cursor = planned.cursor; pass.speedLimit = Math.min(pass.yielding ? 7 : 11.5, planned.cornerSpeed);
      if (pass.yielding) pass.speedLimit = Math.min(pass.speedLimit, Math.sqrt(6 * Math.max(0, planned.remaining - 1.5)));
      return planned.aim;
    }
    // Rejoin only when the merge is clear. Never snap back across another car.
    if (canMerge) {
      memory.pass = undefined; memory.passAfter = s.time + 5; memory.nextSense = 0;
      releaseTrafficManeuver(s, car.id);
      if (pass.siren) memory.sirenAfter = s.time + 6;
    } else {
      // Waiting for an oncoming car or a passing responder is lawful and unbounded.
      // Any other blocked merge is bounded: after PASS_MERGE_WAIT the pass is
      // cancelled and the car rejoins through a road route and ordinary sensing.
      pass.blocked = oncomingAhead || sirenPassing ? 0 : (pass.blocked ?? 0) + dt;
      if (pass.blocked > PASS_MERGE_WAIT) {
        releaseTrafficManeuver(s, car.id);
        beginReturn(s, car, w, memory);
        memory.passAfter = s.time + 12; memory.nextSense = 0; memory.waiting = 0;
      }
      pass.speedLimit = 0;
      return { x: car.x + Math.sin(pass.heading) * 4, z: car.z - Math.cos(pass.heading) * 4 };
    }
  }
  return sample.aim;
}

/** Civilian decisions use the same pedals, tire grip and collision solver as the player. */
export function trafficInput(s: GameState, car: VehicleState, dt: number, w: WorldDefinition): GameInput {
  const controls = idle(), driver = tickTrafficTemper(s, car, dt), profile = driver.profile;
  if (car.health <= 0 || car.damage?.burning || !car.route.length) { controls.brake = 1; return controls; }
  const memory = motionFor(car, w), spec = vehicleSpec(car), rural = countyCruiseSpeed(car.id);
  const target = retaliationTarget(s, car, w, memory);
  updatePursuit(s, car, w, memory, target);
  const excursion = memory.excursion, path = excursion?.path ?? memory.path;
  const lookahead = clamp(3.1 + car.speed * .48, 3.4, 9.5);
  let sample = sampleTrafficPath(path, car, excursion ? excursion.cursor : memory.cursor, lookahead, profile.cornering);
  if (sample && sample.distanceFromPath > 9) sample = sampleTrafficPath(path, car, undefined, lookahead, profile.cornering);
  if (!sample) { controls.brake = 1; return controls; }
  if (!excursion && rural === undefined && (sample.distanceFromPath > 8 || Math.abs(trafficAngle(sample.tangent, car.heading)) > 1.3)
    && !memory.pass && s.time >= memory.repathAt) {
    memory.repathAt = s.time + 2;
    const route = trafficRoadRoute(car, sample.aim, w);
    if (route.length > 1) memory.excursion = { path: buildTrafficPath(car, route, false, w), purpose: 'return' };
  }
  if (excursion) {
    excursion.cursor = sample.cursor;
    if (sample.remaining < 3.5 && excursion.purpose === 'return') { memory.excursion = undefined; memory.cursor = undefined; }
  } else {
    memory.cursor = sample.cursor; car.routeIndex = sample.routeIndex;
    if (memory.routeIndex === 0 && car.routeIndex === 1) { memory.laps++; varyCircuit(s, car, w, memory); }
    memory.routeIndex = car.routeIndex;
  }
  const chasing = driver.mood === 'retaliating', fleeing = driver.mood === 'fleeing';
  let desired = (rural ?? 10.5) * (rural ? clamp(profile.speedFactor, .88, 1.08) : profile.speedFactor);
  desired = Math.min(desired * (chasing ? 1.38 : fleeing ? 1.21 : driver.mood === 'irritated' ? 1.06 : 1),
    spec.topSpeed * .62, sample.cornerSpeed);
  if (car.health < 40) desired *= .65 + car.health * .008;
  // Ambient drivers nurse damaged running gear instead of demanding full speed
  // while the shared physics pulls a flat tire across the lane.
  const condition = vehicleDamageHandling(car, s.time);
  desired *= Math.max(.22, Math.min(condition.grip, condition.topSpeed));
  if (sample.distanceFromPath > 3) desired = Math.min(desired, 5.5);
  const authority = trafficControlDecision(s, car, w, dt);
  let aim = passingAim(s, car, w, memory, sample, dt, authority.holding);
  if (memory.pass) desired = Math.min(desired, memory.pass.speedLimit);
  let ramTarget: string | undefined;
  if (chasing && target && !memory.pass?.yielding) {
    const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), dx = target.x - car.x, dz = target.z - car.z;
    const along = dx * fx + dz * fz, across = Math.abs(dx * -fz + dz * fx);
    const aligned = Math.abs(trafficAngle(target.heading, car.heading)) < .3 && across < 1.4;
    // A hothead hit from behind can answer with one short brake-check instead
    // of attempting an impossible instant U-turn across the oncoming lane.
    if (rural === undefined && aligned && along < -spec.length && along > -16 && car.speed > 5
      && target.speed > car.speed - 2 && profile.temper > .8 && s.time >= memory.brakeCheckAfter
      && !atJunction(car, car.heading, w, 16)) {
      memory.brakeCheckUntil = s.time + .8; memory.brakeCheckAfter = s.time + 6;
      requestTrafficHorn(s, car, true);
    }
    if (rural === undefined && along > 2 && along < 20 && aligned && car.health > 45 && profile.temper > .8
      && s.time >= memory.ramAfter && !atJunction(car, car.heading, w, 17)) {
      memory.ramUntil = s.time + 1.3; memory.ramAfter = s.time + 6.5;
    }
    if (along > 0 && along < 25 && aligned && onTrafficRoad(target, target.heading, car, w)) {
      aim = { x: target.x + target.vx * .4, z: target.z + target.vz * .4 };
      desired = Math.min(19, Math.max(desired, target.speed + (s.time < memory.ramUntil ? 3.8 : 1.8)), sample.cornerSpeed);
      if (s.time < memory.ramUntil) ramTarget = target.id;
    }
    if (distance(car, target) < 30) requestTrafficHorn(s, car, true);
  }
  if (chasing && s.time < memory.brakeCheckUntil) desired = Math.min(desired, 3.2);
  const turn = trafficAngle(Math.atan2(aim.x - car.x, car.z - aim.z), car.heading);
  controls.steer = clamp(turn * 1.9, -1, 1);
  desired = Math.min(desired, Math.max(3.3, desired * clamp(1 - Math.abs(turn) * .55, .24, 1)));
  if (!path.loop && sample.remaining < 10 && !memory.pass?.yielding) desired = Math.min(desired, Math.sqrt(2 * profile.comfortableBrake * Math.max(0, sample.remaining - 2)));
  if (!memory.hazard || s.time >= memory.nextSense || ramTarget) {
    memory.nextSense = s.time + Math.min(.16, profile.reactionTime * .48);
    memory.hazard = senseTraffic(s, car, w, { desiredSpeed: desired, headway: profile.headway * (chasing ? .65 : fleeing ? 1.1 : 1),
      minGap: profile.minGap * (chasing ? .65 : 1), comfortableBrake: profile.comfortableBrake,
      reactionTime: profile.reactionTime, intent: aim, ignoreTargetId: ramTarget });
    const hazard = memory.hazard, leader = s.vehicles.find(other => other.id === hazard.leaderId);
    if (leader && !leader.siren && hazard.leaderId !== memory.lastLeader && hazard.emergency && (hazard.gap ?? 100) < 5) {
      const lateralSpeed = Math.abs(leader.vx * Math.cos(car.heading) + leader.vz * Math.sin(car.heading));
      if (lateralSpeed > 1.8 && leader.speed > 3) provokeTrafficDriver(s, car, { kind: 'cutoff', offenderId: leader.id, severity: .65, at: leader });
    }
    memory.lastLeader = hazard.leaderId;
  }
  const hazard = memory.hazard;
  desired = Math.min(desired, hazard.speedLimit, authority.speedLimit);
  const lawfulWait = authority.holding || !!hazard.leaderId && trafficControlWillYield(s, hazard.leaderId);
  if (memory.pass && !trafficManeuverClear(s, car, w, { ...aim, heading: Math.atan2(aim.x - car.x, car.z - aim.z) }, .85)) desired = 0;
  memory.waiting = !lawfulWait && !chasing && !memory.pass && (desired < 4 || hazard.reason === 'vehicle' && desired < (rural ?? 10.5) * profile.speedFactor * .8)
    ? memory.waiting + dt : Math.max(0, memory.waiting - dt * 2);
  if (!lawfulWait && (hazard.reason === 'vehicle' || hazard.reason === 'junction') && memory.waiting > profile.patience) requestTrafficHorn(s, car);
  driver.behavior = memory.pass?.yielding ? 'yielding' : chasing ? 'pursuing' : fleeing ? 'fleeing' : memory.pass ? 'passing'
    : hazard.reason === 'vehicle' ? 'following' : authority.holding || hazard.reason !== 'clear' ? 'yielding' : 'cruise';
  driver.desiredSpeed = desired; driver.blockedBy = hazard.leaderId;
  driver.controlId = authority.approach?.id; driver.controlReason = authority.reason;
  const forward = car.vx * Math.sin(car.heading) - car.vz * Math.cos(car.heading), error = desired - forward;
  if (desired < .15) controls.brake = 1;
  else if (error < -.2) controls.brake = clamp(-error * .38, .08, 1);
  else if (error > .05) controls.throttle = clamp(error * .25 + .07, 0, profile.acceleration);
  // The target is already excluded from sensing during a committed bump;
  // pedestrians, buildings and every third-party car still demand braking.
  if (hazard.emergency) { controls.throttle = 0; controls.brake = 1; }
  // A queue or a person crossing is an intentional stop, not failed navigation.
  const unintended = !lawfulWait && car.speed < .45 && (desired > 2 && hazard.reason === 'clear'
    || hazard.reason === 'obstacle' && memory.waiting > 6 && !memory.pass);
  car.stuckTimer = unintended ? car.stuckTimer + dt : 0;
  const rear = { x: car.x - Math.sin(car.heading) * 4.5, z: car.z + Math.cos(car.heading) * 4.5, heading: car.heading };
  if (car.stuckTimer > 2.8 + profile.patience * .22 && s.time >= memory.recoveryAfter) {
    car.stuckTimer = 0; memory.recoveryAfter = s.time + 5;
    if (trafficManeuverClear(s, car, w, rear, 1.5)) car.reverseTimer = 1.1;
    memory.cursor = undefined;
  }
  if (lawfulWait) car.reverseTimer = 0;
  if (car.reverseTimer > 0) {
    car.reverseTimer = Math.max(0, car.reverseTimer - dt); driver.behavior = 'recovering';
    if (trafficManeuverClear(s, car, w, rear, 1)) {
      controls.throttle = -.48; controls.brake = 0; controls.steer *= -.65;
    } else { controls.throttle = 0; controls.brake = 1; car.reverseTimer = 0; }
  }
  rememberTrafficPath(s, car, memory.pass?.path ?? path, memory.pass ? memory.pass.cursor ?? 0 : sample.cursor);
  return controls;
}

/** One honk is one social event, even when held for many simulation ticks. */
export function hearPlayerHorn(s: GameState, input: GameInput, w: WorldDefinition): void {
  let memory = hornInputs.get(s);
  if (!memory) { memory = { held: false, after: 0 }; hornInputs.set(s, memory); }
  const held = !!input.horn, pressed = held && !memory.held; memory.held = held;
  if (!pressed || s.time < memory.after || !s.player.vehicleId) return;
  const player = s.vehicles.find(car => car.id === s.player.vehicleId);
  if (!player || player.health <= 0) return;
  memory.after = s.time + .8;
  const fx = Math.sin(player.heading), fz = -Math.cos(player.heading);
  for (const car of s.vehicles) {
    if (!isAmbientTrafficDriver(car)) continue;
    const dx = car.x - player.x, dz = car.z - player.z, ahead = dx * fx + dz * fz;
    if (ahead < -2 || ahead > 19 || Math.abs(dx * -fz + dz * fx) > 4.5 || !hearsAt(car, player, 22, w)) continue;
    provokeTrafficDriver(s, car, { kind: 'horn', offenderId: player.id, severity: clamp(1 - distance(car, player) / 24, .15, 1), at: player });
  }
}

/** Contact blame uses incoming velocities, before pair impulses or repair passes. */
export function trafficCollision(s: GameState, a: VehicleState, b: VehicleState, nx: number, nz: number, closing: number): void {
  if (closing < 1.8) return;
  const intoA = Math.max(0, -(a.vx * nx + a.vz * nz)), intoB = Math.max(0, b.vx * nx + b.vz * nz);
  const react = (victim: VehicleState, other: VehicleState, own: number, theirs: number) => {
    if (!isAmbientTrafficDriver(victim)) return;
    requestTrafficHorn(s, victim, closing > 6);
    // A responding service is an urgent road user, not an invitation to start
    // a civilian revenge pursuit through the incident it is trying to reach.
    if (other.siren && (other.role === 'emergency' || other.role === 'police')) return;
    if (victim.traffic?.mood === 'retaliating' && victim.traffic.offenderId === other.id) return;
    if (theirs < own * .65 || theirs < .8) return;
    provokeTrafficDriver(s, victim, { kind: 'collision', offenderId: other.id, severity: clamp(closing / 17, .08, 1), at: other });
  };
  react(a, b, intoA, intoB); react(b, a, intoB, intoA);
}

export function frightenTraffic(s: GameState, origin: Vec2, radius: number, w: WorldDefinition, offenderId: string): void {
  for (const car of s.vehicles) {
    if (!isAmbientTrafficDriver(car) || !hearsAt(car, origin, Math.min(radius, 38), w)) continue;
    const range = distanceToVehicle(origin, car);
    if (range < radius) provokeTrafficDriver(s, car, { kind: 'weapon', offenderId, severity: clamp(1 - range / radius, .15, 1), at: origin });
  }
}
