import { resolveVehicleModel, vehicleSpec } from '../vehicle-catalog';
import { nearbyTrafficApproaches, trafficApproaches, trafficJunctions, trafficSignal, trafficSignalOutage, trafficSignalRemaining, trafficSpeedLimit,
  TRAFFIC_STOP_DWELL, TRAFFIC_STOP_SPEED, type TrafficApproach, type TrafficJunction } from '../traffic-controls';
import type { GameState, Vec2, VehicleState, WorldDefinition } from './types';

export { TRAFFIC_STOP_DWELL, TRAFFIC_STOP_SPEED } from '../traffic-controls';
export interface TrafficApproachSample { approach: TrafficApproach; distance: number }
export type TrafficControlReason = 'clear' | 'signal' | 'stop-sign' | 'right-of-way' | 'blocked-junction';
export interface TrafficControlDecision {
  speedLimit: number; reason: TrafficControlReason; holding: boolean;
  approach?: TrafficApproach; distance?: number;
}
interface Body extends Vec2 {
  car: VehicleState; id: string; heading: number; width: number; length: number;
  speed: number; vx: number; vz: number; brake: number; driver: VehicleState['driver'];
  siren: boolean; leaderId?: string; path?: PathIntent; sample?: TrafficApproachSample;
}
interface PathIntent {
  driver: VehicleState['driver']; source: Vec2[]; time: number;
  points: readonly Vec2[]; cursor: number; loop: boolean;
}
interface Memory {
  driver: VehicleState['driver']; approach: TrafficApproach; stopped: number; arrivedAt: number;
  committed: boolean; entered: boolean; lastGap: number; lastPoint: Vec2;
}
interface Grant { car: VehicleState; approach: TrafficApproach; expires: number; entered: boolean }
interface ControlFrame {
  tick: number; time: number; world: WorldDefinition; bodies: Map<string, Body>;
  decisions: Map<string, TrafficControlDecision>; memory: Map<VehicleState, Memory>; grants: Map<string, Grant>;
}
const frames = new WeakMap<GameState, ControlFrame>();
const paths = new WeakMap<VehicleState, PathIntent>();
const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const dot = (a: Vec2, b: Vec2) => a.x * b.x + a.z * b.z;
const delta = (a: Vec2, b: Vec2): Vec2 => ({ x: a.x - b.x, z: a.z - b.z });

function extent(heading: number, width: number, length: number, axis: Vec2): number {
  return Math.abs(Math.sin(heading) * axis.x - Math.cos(heading) * axis.z) * length / 2
    + Math.abs(Math.cos(heading) * axis.x + Math.sin(heading) * axis.z) * width / 2;
}

/** Signed front-bumper distance. Positive is before the painted bar. */
export function trafficApproachDistance(car: Pick<VehicleState, 'x' | 'z' | 'heading' | 'kind' | 'modelId' | 'workshop'>,
  approach: TrafficApproach): number {
  const spec = vehicleSpec(car);
  return dot(delta(approach.stopLine, car), approach.forward) - extent(car.heading, spec.width, spec.length, approach.forward);
}

/** Read-only lookup: asking for a dashboard hint cannot grant a right of way. */
export function trafficApproach(car: VehicleState, w: WorldDefinition, lookahead = 64): TrafficApproachSample | undefined {
  const forward = { x: Math.sin(car.heading), z: -Math.cos(car.heading) }, spec = vehicleSpec(car);
  let found: TrafficApproachSample | undefined;
  for (const approach of nearbyTrafficApproaches(car, w, lookahead + 24)) {
    if (dot(forward, approach.forward) < .72) continue;
    const relative = delta(car, approach.junction);
    if (-dot(relative, approach.forward) > approach.approachLength + 1) continue;
    const across = dot(relative, approach.right);
    if (across < -spec.width / 2 - .2 || across > approach.laneWidth + spec.width / 2) continue;
    const distance = trafficApproachDistance(car, approach);
    if (distance < -.8 || distance > lookahead || found && found.distance < distance) continue;
    found = { approach, distance };
  }
  return found;
}

function activeRoadVehicle(car: VehicleState): boolean {
  const model = resolveVehicleModel(car);
  return model.visual.body !== 'helicopter' && model.category !== 'marine';
}

/** Publish the driven path, including detours. The following frame snapshots it
 * before any driver runs, keeping turn priority independent of update order. */
export function rememberTrafficPath(s: GameState, car: VehicleState,
  path: { points: readonly Vec2[]; loop: boolean }, cursor: number): void {
  paths.set(car, { driver: car.driver, source: car.route, time: s.time,
    points: path.points, cursor, loop: path.loop });
}

function exitFor(body: Body, approach: TrafficApproach): { forward: Vec2; right: Vec2; lane: number } {
  const junction = approach.junction, route = body.car.route;
  let forward = approach.forward;
  if (body.path) {
    const path = body.path, radius = junction.laneWidth * 1.6 + 3;
    let inside = false;
    // Follow the smoothed bend until it leaves the junction. Short arc segments
    // cannot be mistaken for the long outgoing street leg.
    for (let step = 0; step < Math.min(path.points.length, 48); step++) {
      const raw = path.cursor + step;
      if (!path.loop && raw + 1 >= path.points.length) break;
      const point = path.points[raw % path.points.length], next = path.points[(raw + 1) % path.points.length];
      inside ||= Math.hypot(point.x - junction.x, point.z - junction.z) <= radius;
      if (inside && Math.hypot(next.x - junction.x, next.z - junction.z) > radius) {
        const length = Math.hypot(next.x - point.x, next.z - point.z);
        if (length > .1) forward = { x: (next.x - point.x) / length, z: (next.z - point.z) / length };
        break;
      }
      if (!inside && step > 0 && dot(delta(point, junction), approach.forward) > radius) break;
    }
  } else {
    // Authored routes put their bend inside the junction. Read the next leg
    // instead of reserving an imaginary straight exit for a turning driver.
    for (let step = 0; step < Math.min(route.length, 3); step++) {
      const i = (body.car.routeIndex + step) % route.length, point = route[i];
      if (Math.hypot(point.x - junction.x, point.z - junction.z) > junction.laneWidth * 1.6 + 3) break;
      const next = route[(i + 1) % route.length], length = Math.hypot(next.x - point.x, next.z - point.z);
      if (length > junction.stopDistance) { forward = { x: (next.x - point.x) / length, z: (next.z - point.z) / length }; break; }
    }
  }
  const outbound = trafficApproaches(junction).reduce<TrafficApproach | undefined>((best, arm) =>
    !best || dot(arm.forward, forward) < dot(best.forward, forward) ? arm : best, undefined);
  if (outbound && dot(outbound.forward, forward) < -.6) forward = { x: -outbound.forward.x, z: -outbound.forward.z };
  return { forward, right: { x: -forward.z, z: forward.x }, lane: (outbound?.laneWidth ?? approach.laneWidth) / 2 };
}

function blockedExit(body: Body, approach: TrafficApproach, bodies: Iterable<Body>): boolean {
  const exit = exitFor(body, approach), junction = approach.junction;
  const required = junction.stopDistance + body.length + 2;
  for (const other of bodies) {
    if (other.id === body.id || other.speed > 2) continue;
    const fromBar = delta(other, approach.stopLine), inbound = dot(fromBar, approach.forward);
    const inboundFront = extent(other.heading, other.width, other.length, approach.forward);
    // Every turn first needs the inbound lane between its bar and the centre.
    // A stopped leader there can be outside a left turn's outgoing corridor.
    if (inbound + inboundFront > 0 && inbound - inboundFront < junction.stopDistance
      && Math.abs(dot(fromBar, approach.right)) < body.width / 2
        + extent(other.heading, other.width, other.length, approach.right) + .55) return true;
    const relative = delta(other, junction), along = dot(relative, exit.forward);
    const front = extent(other.heading, other.width, other.length, exit.forward);
    // A stopped leader beyond the entry bar is already an occupied exit.
    // Requiring its centre to reach the far curb let followers block the box.
    if (along + front < -junction.stopDistance || along > required + other.length) continue;
    const across = Math.abs(dot(relative, exit.right) - exit.lane);
    if (across > body.width / 2 + extent(other.heading, other.width, other.length, exit.right) + .55) continue;
    if (along - front < required) return true;
  }
  return false;
}

function inConflictBox(body: Body, junction: TrafficJunction): boolean {
  return Math.abs(body.x - junction.x) < junction.laneWidth + extent(body.heading, body.width, body.length, { x: 1, z: 0 }) + .3
    && Math.abs(body.z - junction.z) < junction.laneWidth + extent(body.heading, body.width, body.length, { x: 0, z: 1 }) + .3;
}

function crossTrafficInside(body: Body, approach: TrafficApproach, frame: ControlFrame): boolean {
  for (const other of frame.bodies.values()) {
    if (body.id === other.id) continue;
    const memory = frame.memory.get(other.car), same = memory?.approach.junction.id === approach.junction.id;
    if (same && memory.committed && memory.approach.axis !== approach.axis
      && Math.hypot(other.x - approach.junction.x, other.z - approach.junction.z) < approach.junction.stopDistance + other.length / 2) return true;
    const alignment = Math.abs(dot({ x: Math.sin(other.heading), z: -Math.cos(other.heading) }, approach.forward));
    if (alignment < .6 && inConflictBox(other, approach.junction)) return true;
  }
  return false;
}

/** A circular green is permissive: a left turn yields to the opposing through
 * lane and its right turns. Opposing left turns use a stable priority rather
 * than each waiting for the other driver to disappear. */
function opposingTrafficHasPriority(body: Body, approach: TrafficApproach, frame: ControlFrame): boolean {
  if (dot(exitFor(body, approach).forward, approach.right) >= -.4) return false;
  const opposite = trafficApproaches(approach.junction).find(arm => dot(arm.forward, approach.forward) < -.9);
  if (!opposite) return false;
  const ownGap = Math.max(0, body.sample?.distance ?? 0);
  const crossingTime = (ownGap + approach.junction.stopDistance + approach.junction.laneWidth + body.length + 2)
    / Math.max(3.5, Math.min(7, body.speed));
  for (const other of frame.bodies.values()) {
    if (other.id === body.id || !other.driver || other.car.health <= 0) continue;
    const memory = frame.memory.get(other.car);
    if (memory?.entered && memory.approach.id === opposite.id) return true;
    const forward = { x: Math.sin(other.heading), z: -Math.cos(other.heading) };
    if (dot(forward, opposite.forward) < .72) continue;
    const relative = delta(other, approach.junction), across = dot(relative, opposite.right);
    if (across < -other.width / 2 - .2 || across > opposite.laneWidth + other.width / 2) continue;
    const gap = dot(delta(opposite.stopLine, other), opposite.forward)
      - extent(other.heading, other.width, other.length, opposite.forward);
    if (gap < -.8 || gap > Math.min(opposite.approachLength, 110)) continue;
    if (Math.max(0, gap) / Math.max(3.5, other.speed) > crossingTime + .8) continue;
    // An occupied opposing exit must not lock up an otherwise open left turn.
    if (other.speed < .8 && gap > .2 && blockedExit(other, opposite, frame.bodies.values())) continue;
    // Never infer a player's intention from the route their car had before it
    // was borrowed. Their opposing lane retains its through priority.
    const otherTurnsLeft = other.driver !== 'player' && dot(exitFor(other, opposite).forward, opposite.right) < -.4;
    if (!otherTurnsLeft || other.id.localeCompare(body.id) < 0) return true;
  }
  return false;
}

function stopSpeed(body: Body, gap: number): number {
  const comfortable = clamp(body.car.traffic?.profile.comfortableBrake ?? 3.8, 1.5, body.brake * .65);
  const reaction = body.car.traffic?.profile.reactionTime ?? .25, lag = comfortable * reaction;
  return Math.max(0, Math.sqrt(lag * lag + 2 * comfortable * Math.max(0, gap - .75)) - lag);
}

/** Snapshot before integration, like prepareTrafficFrame. Stop priority is thus
 * independent of iteration order, frame rate and which car first asks for input. */
export function prepareTrafficControls(s: GameState, w: WorldDefinition, dt: number,
  cars: readonly VehicleState[] = s.vehicles): void {
  const previous = frames.get(s);
  if (previous?.tick === s.tick && previous.time === s.time && (previous.world === w
    || trafficJunctions(previous.world) === trafficJunctions(w))) return;
  const continuous = previous && s.time >= previous.time && s.time - previous.time < 1;
  const frame: ControlFrame = { tick: s.tick, time: s.time, world: w, bodies: new Map(), decisions: new Map(),
    memory: continuous ? previous.memory : new Map(), grants: continuous ? previous.grants : new Map() };
  frames.set(s, frame);
  if (!w.streetFixtures) { frame.memory.clear(); frame.grants.clear(); return; }
  const live = new Set(cars), elapsed = clamp(dt, 0, .1);
  for (const car of frame.memory.keys()) if (!live.has(car)) frame.memory.delete(car);
  for (const car of cars) {
    if (!activeRoadVehicle(car)) continue;
    const intent = paths.get(car);
    const path = intent && intent.driver === car.driver && intent.source === car.route
      && s.time >= intent.time && s.time - intent.time < .25 ? intent : undefined;
    const spec = vehicleSpec(car), body: Body = { car, id: car.id, x: car.x, z: car.z, heading: car.heading,
      width: spec.width, length: spec.length, speed: Math.hypot(car.vx, car.vz), vx: car.vx, vz: car.vz,
      brake: spec.brakeForce, driver: car.driver, siren: car.siren, leaderId: car.traffic?.blockedBy, path };
    frame.bodies.set(car.id, body);
    const decision: TrafficControlDecision = { speedLimit: trafficSpeedLimit(car, w), reason: 'clear', holding: false };
    frame.decisions.set(car.id, decision);
    if (!car.driver || car.health <= 0) { frame.memory.delete(car); continue; }
    let memory = frame.memory.get(car);
    if (memory && (memory.driver !== car.driver || Math.hypot(car.x - memory.lastPoint.x, car.z - memory.lastPoint.z) > 12)) {
      frame.memory.delete(car); memory = undefined;
    }
    if (memory) {
      const gap = trafficApproachDistance(car, memory.approach), junction = memory.approach.junction;
      const radius = junction.stopDistance + spec.length / 2 + 2;
      if (memory.lastGap >= 0 && gap < 0) { memory.committed = true; memory.entered = true; }
      // A dilemma-zone decision is not a permanent permission slip. If a queue
      // or pedestrian stops the driver before entry, the current lamp owns it again.
      if (memory.committed && !memory.entered && (gap > .1 && body.speed < .8
        || junction.kind === 'signal' && (trafficSignalOutage(s, junction.id)
          || trafficSignal(junction, memory.approach.axis, s.time) === 'red'))) memory.committed = false;
      // A right turn exits before the old approach axis reaches the junction
      // centre. Once entered, release by physical body clearance in any direction.
      const cleared = memory.entered && Math.hypot(car.x - junction.x, car.z - junction.z) > radius;
      if (memory.entered && !cleared) {
        memory.lastPoint = { x: car.x, z: car.z }; memory.lastGap = gap;
        decision.approach = memory.approach; decision.distance = gap;
        continue;
      }
      if (cleared) { frame.memory.delete(car); memory = undefined; }
    }
    const sample = trafficApproach(car, w);
    if (!sample) { if (!memory?.committed) frame.memory.delete(car); continue; }
    body.sample = sample;
    if (!memory || memory.approach.id !== sample.approach.id) {
      // A restored or externally displaced vehicle may already straddle the
      // bar. Keep it clearing the junction; never park its rear in the crossing.
      const entered = sample.distance < 0;
      memory = { driver: car.driver, approach: sample.approach, stopped: 0, arrivedAt: Infinity,
        committed: entered, entered, lastGap: sample.distance, lastPoint: { x: car.x, z: car.z } };
      frame.memory.set(car, memory);
    }
    memory.lastGap = sample.distance; memory.lastPoint = { x: car.x, z: car.z };
    if (sample.distance >= -.35 && sample.distance <= 2.8 && body.speed <= TRAFFIC_STOP_SPEED) {
      if (!memory.stopped) memory.arrivedAt = s.time;
      memory.stopped += elapsed;
    } else if (memory.stopped < TRAFFIC_STOP_DWELL) { memory.stopped = 0; memory.arrivedAt = Infinity; }
    decision.approach = sample.approach; decision.distance = sample.distance;
  }

  // A grant remains with the physical vehicle until its rear clears. A driver
  // who cannot enter loses an unused grant, so a blocked exit cannot starve peers.
  for (const [id, grant] of frame.grants) {
    const body = frame.bodies.get(grant.car.id), memory = frame.memory.get(grant.car);
    if (!body || !body.driver || body.car.health <= 0 || !memory || memory.approach.junction.id !== id
      || !grant.entered && s.time > grant.expires) { frame.grants.delete(id); continue; }
    if (memory.committed) grant.entered = true;
  }
  const waiting = new Map<string, Body[]>();
  for (const body of frame.bodies.values()) {
    const memory = frame.memory.get(body.car), approach = body.sample?.approach;
    if (!approach || (approach.junction.kind !== 'stop' && trafficSignalOutage(s, approach.junction.id) !== 'failed')
      || !memory || memory.stopped < TRAFFIC_STOP_DWELL
      || body.sample!.distance > 2.8 || body.sample!.distance < -.35 || body.car.health <= 0) continue;
    const list = waiting.get(approach.junction.id);
    if (list) list.push(body); else waiting.set(approach.junction.id, [body]);
  }
  for (const [id, candidates] of waiting) {
    if (frame.grants.has(id)) continue;
    const junction = candidates[0].sample!.approach.junction;
    if ([...frame.bodies.values()].some(body => inConflictBox(body, junction))) continue;
    const ready = candidates.filter(body => !blockedExit(body, body.sample!.approach, frame.bodies.values()));
    ready.sort((a, b) => frame.memory.get(a.car)!.arrivedAt - frame.memory.get(b.car)!.arrivedAt || a.id.localeCompare(b.id));
    if (!ready.length) continue;
    const firstAt = frame.memory.get(ready[0].car)!.arrivedAt;
    const simultaneous = ready.filter(body => frame.memory.get(body.car)!.arrivedAt - firstAt <= .08);
    // In a simultaneous pair yield to the right; a four-way tie uses a stable
    // identity fallback so everybody cannot wait for everybody indefinitely.
    const winner = simultaneous.find(body => !simultaneous.some(other => other !== body
      && dot(delta(other, junction), body.sample!.approach.right) > junction.laneWidth)) ?? ready[0];
    frame.grants.set(id, { car: winner.car, approach: winner.sample!.approach, expires: s.time + 6, entered: false });
  }

  const amberCommitments: Memory[] = [];
  for (const body of frame.bodies.values()) {
    const sample = body.sample, decision = frame.decisions.get(body.id)!;
    if (!sample) continue;
    const { approach, distance } = sample, memory = frame.memory.get(body.car)!;
    decision.speedLimit = Math.min(decision.speedLimit, approach.speedLimit);
    if (body.siren || memory.entered) continue;
    let reason: TrafficControlReason = 'clear';
    let clearAmber = false;
    const outage = trafficSignalOutage(s, approach.junction.id);
    if (approach.junction.kind === 'stop' || outage === 'failed') {
      if (memory.stopped < TRAFFIC_STOP_DWELL) reason = 'stop-sign';
      else if (frame.grants.get(approach.junction.id)?.car !== body.car) reason = 'right-of-way';
    } else {
      // Restoration holds new approaches. Bodies already across their bar
      // skipped this branch above and keep clearing the physical junction.
      const signal = outage === 'testing' ? 'red' : trafficSignal(approach.junction, approach.axis, s.time);
      if (signal === 'red') reason = 'signal';
      else if (signal === 'amber') {
        const brake = body.car.traffic?.profile.comfortableBrake ?? 3.8;
        const stopping = body.speed * .3 + body.speed * body.speed / (2 * brake) + 1;
        const timeToLine = Math.max(0, distance) / Math.max(.1, body.speed);
        if (body.speed > 2 && (memory.committed || distance < stopping)
          && timeToLine + .1 < trafficSignalRemaining(approach.junction, approach.axis, s.time)) clearAmber = true;
        else reason = 'signal';
      }
      if (reason === 'clear' && (crossTrafficInside(body, approach, frame)
        || distance < 35 && opposingTrafficHasPriority(body, approach, frame))) reason = 'right-of-way';
    }
    if (reason === 'clear' && distance < 35 && blockedExit(body, approach, frame.bodies.values())) reason = 'blocked-junction';
    memory.committed = false;
    if (reason === 'clear' && clearAmber) amberCommitments.push(memory);
    if (reason !== 'clear') {
      decision.reason = reason; decision.holding = true;
      decision.speedLimit = Math.min(decision.speedLimit, stopSpeed(body, distance));
    }
  }
  // Publish permissions only after every driver has read the same snapshot.
  for (const memory of amberCommitments) memory.committed = true;
}

export function trafficControlDecision(s: GameState, car: VehicleState, w: WorldDefinition, dt: number): TrafficControlDecision {
  const frame = frames.get(s);
  if (!frame || frame.tick !== s.tick || frame.time !== s.time || frame.world !== w) prepareTrafficControls(s, w, dt);
  return frames.get(s)!.decisions.get(car.id) ?? { speedLimit: trafficSpeedLimit(car, w), reason: 'clear', holding: false };
}

/** A restarting signal must also wait for a driver already past its stop bar,
 * even while that driver is still short of the central crossing. Read live
 * positions against the prepared authority so entry during physics counts too.
 * Queues that have not crossed their bar never hold the restart open. */
export function trafficJunctionHasCommittedTraffic(s: GameState, junction: TrafficJunction): boolean {
  const frame = frames.get(s);
  if (!frame || frame.tick !== s.tick || frame.time !== s.time) return false;
  for (const [car, memory] of frame.memory) {
    if (memory.approach.junction.id !== junction.id) continue;
    const crossed = memory.entered || memory.lastGap >= 0 && trafficApproachDistance(car, memory.approach) < 0;
    if (!crossed && !memory.committed) continue;
    const radius = junction.stopDistance + vehicleSpec(car).length / 2 + 2;
    if (Math.hypot(car.x - junction.x, car.z - junction.z) <= radius) return true;
  }
  // A control transfer can discard approach memory after a body has crossed
  // its bar. Read its live physical occupation until the rear clears the
  // controlled lanes; queues whose front is still behind their bar stay out.
  for (const body of frame.bodies.values()) {
    const car = body.car, relative = delta(car, junction);
    for (const approach of trafficApproaches(junction)) {
      const across = dot(relative, approach.right);
      const side = extent(car.heading, body.width, body.length, approach.right);
      if (across < -side - .2 || across > approach.laneWidth + side) continue;
      const along = dot(relative, approach.forward);
      const front = extent(car.heading, body.width, body.length, approach.forward);
      if (along + front <= -junction.stopDistance || along - front >= junction.stopDistance + 2) continue;
      return true;
    }
  }
  return false;
}

/** Read the prepared authority without rebuilding against a physics wrapper.
 * This guard covers ordinary traffic, municipal work, routine patrols and
 * departing responders. Players, siren responses and authored pursuits retain control. */
export function trafficStopBarrier(s: GameState, car: VehicleState): TrafficApproach | undefined {
  if (car.siren || car.health <= 0 || car.driver === 'player') return;
  const patrol = car.driver === 'police' && car.role === 'police' && !!s.trafficLaw?.patrolRoutes[car.id]
    && s.trafficLaw?.stop?.patrolId !== car.id && !car.policeCrew?.detached
    && (!car.policeCrew || car.policeCrew.mode === 'aboard')
    && (s.wanted.phase === 'clear' || s.wanted.phase === 'cooldown');
  const service = s.worldIncidents?.scene?.vehicles.some(entry => entry.id === car.id && !entry.taken && !entry.claimed)
    || s.civic?.scenes.some(scene => !scene.claimed && scene.vehicleId === car.id
      || scene.stop?.vehicleId === car.id && !scene.stop.released);
  const lawful = car.driver === 'traffic' && (car.role === 'traffic' || service)
    || car.driver === 'emergency' && car.role === 'emergency' || patrol;
  if (!lawful) return;
  const frame = frames.get(s), decision = frame?.decisions.get(car.id);
  if (frame?.tick === s.tick && frame.time === s.time && decision?.holding && (decision.distance ?? -1) >= 0) return decision.approach;
}

/** Cross-traffic arbitration ignores a car held behind its own stop bar. The
 * collision sensor still has absolute authority over imminent body contact. */
export function trafficControlWillYield(s: GameState, carId: string): boolean {
  const frame = frames.get(s);
  if (frame?.tick !== s.tick || frame.time !== s.time) return false;
  const seen = new Set<string>();
  let leader: string | undefined = carId;
  while (leader && !seen.has(leader)) {
    seen.add(leader);
    const decision = frame.decisions.get(leader);
    if (decision?.holding && (decision.distance ?? -1) >= -.2) return true;
    // The reason for waiting propagates beyond the approach's lookahead, so
    // a long lawful queue never becomes a passing or reversing opportunity.
    leader = frame.bodies.get(leader)?.leaderId;
  }
  return false;
}
