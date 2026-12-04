import { clearIndexedRouteSegment, worldCollisionIndex } from '../navigation';
import { vehicleSpec } from '../vehicle-catalog';
import { vehicleBounds, vehicleObstacleContact } from './vehicle-footprint';
import type { Vec2, VehicleState, WorldDefinition } from './types';

const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, v));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const trafficAngle = (a: number, b: number) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
/** Authored waypoint being approached by the segment leaving this point. */
interface LanePoint extends Vec2 { routeIndex: number }
export interface TrafficPath { points: LanePoint[]; loop: boolean }
export interface TrafficPathSample {
  cursor: number; routeIndex: number; point: Vec2; aim: Vec2; tangent: number;
  distanceFromPath: number; remaining: number; cornerSpeed: number;
}

function clearPose(car: VehicleState, point: Vec2, heading: number, w: WorldDefinition): boolean {
  const pose = { kind: car.kind, modelId: car.modelId, ...point, heading }, bounds = vehicleBounds(pose, .15);
  if (bounds.minX < w.bounds.minX || bounds.maxX > w.bounds.maxX || bounds.minZ < w.bounds.minZ || bounds.maxZ > w.bounds.maxZ) return false;
  return worldCollisionIndex(w).query(bounds.minX, bounds.minZ, bounds.maxX, bounds.maxZ)
    .every(box => !vehicleObstacleContact(pose, box, .15));
}

/** Round route corners inside the available street, without changing authored waypoints. */
export function buildTrafficPath(car: VehicleState, route: Vec2[], loop: boolean, w: WorldDefinition): TrafficPath {
  const points: LanePoint[] = [], n = route.length, spec = vehicleSpec(car);
  const push = (p: Vec2, routeIndex: number) => {
    if (!points.length || distance(points[points.length - 1], p) > .025) points.push({ ...p, routeIndex });
  };
  for (let i = 0; i < n; i++) {
    const p = route[i], prev = route[(i + n - 1) % n], next = route[(i + 1) % n];
    const nextIndex = loop ? (i + 1) % n : Math.min(i + 1, n - 1);
    if (n < 3 || !loop && (i === 0 || i === n - 1)) { push(p, nextIndex); continue; }
    const incoming = distance(prev, p), outgoing = distance(p, next);
    if (incoming < .1 || outgoing < .1) { push(p, nextIndex); continue; }
    const ux = (p.x - prev.x) / incoming, uz = (p.z - prev.z) / incoming;
    const vx = (next.x - p.x) / outgoing, vz = (next.z - p.z) / outgoing;
    const bend = Math.acos(clamp(ux * vx + uz * vz, -1, 1));
    if (bend < .12 || bend > 2.65) { push(p, nextIndex); continue; }
    const radius = Math.min(5.5, Math.max(2.5, spec.length * .72), incoming * .22, outgoing * .22);
    let arc: LanePoint[] | undefined;
    for (const scale of [1, .65, .35]) {
      const r = radius * scale, a = { x: p.x - ux * r, z: p.z - uz * r }, b = { x: p.x + vx * r, z: p.z + vz * r };
      const candidate: LanePoint[] = [];
      for (let j = 0; j <= 6; j++) {
        const t = j / 6, q = 1 - t;
        candidate.push({ x: q * q * a.x + 2 * q * t * p.x + t * t * b.x,
          z: q * q * a.z + 2 * q * t * p.z + t * t * b.z, routeIndex: t < .5 ? i : nextIndex });
      }
      if (candidate.every((at, j) => {
        const t = j / 6, dx = ux * (1 - t) + vx * t, dz = uz * (1 - t) + vz * t;
        return clearPose(car, at, Math.atan2(dx, -dz), w);
      })) { arc = candidate; break; }
    }
    if (arc) for (const p of arc) push(p, p.routeIndex); else push(p, nextIndex);
  }
  return { points, loop };
}

/** Project locally once underway so a crossing street cannot steal the path cursor. */
export function sampleTrafficPath(path: TrafficPath, car: VehicleState, cursor: number | undefined, lookahead: number, cornering: number): TrafficPathSample | undefined {
  const nodes = path.points, count = path.loop ? nodes.length : nodes.length - 1;
  if (count < 1) return undefined;
  let best = Infinity, selected = 0, fraction = 0, point: Vec2 = nodes[0];
  const candidates = cursor === undefined ? Array.from({ length: count }, (_, i) => i)
    : Array.from({ length: Math.min(count, 11) }, (_, i) => path.loop ? (cursor + i - 2 + count) % count : clamp(cursor + i - 2, 0, count - 1));
  for (const i of candidates) {
    const a = nodes[i], b = nodes[(i + 1) % nodes.length], dx = b.x - a.x, dz = b.z - a.z, length2 = dx * dx + dz * dz;
    const t = length2 ? clamp(((car.x - a.x) * dx + (car.z - a.z) * dz) / length2, 0, 1) : 0;
    const p = { x: a.x + dx * t, z: a.z + dz * t };
    const headingCost = cursor === undefined ? Math.max(0, -Math.sin(car.heading) * dx + Math.cos(car.heading) * dz) / Math.max(1, Math.sqrt(length2)) * 9 : 0;
    const score = (car.x - p.x) ** 2 + (car.z - p.z) ** 2 + headingCost;
    if (score < best) { best = score; selected = i; fraction = t; point = p; }
  }
  const a = nodes[selected], b = nodes[(selected + 1) % nodes.length];
  const tangent = Math.atan2(b.x - a.x, a.z - b.z);
  let aim: Vec2 = point, walked = 0, cornerSpeed = Infinity, remaining = 0;
  let priorHeading = tangent;
  for (let k = 0; k < count; k++) {
    const i = (selected + k) % count;
    if (!path.loop && selected + k >= count) break;
    const from = k ? nodes[i] : point, to = nodes[(i + 1) % nodes.length], length = distance(from, to);
    if (length < .001) continue;
    const heading = Math.atan2(to.x - from.x, from.z - to.z);
    if (walked < 24) {
      const angle = Math.abs(trafficAngle(heading, priorHeading));
      if (angle > .025) {
        const curvature = angle / Math.max(1.4, length);
        const atCorner = Math.sqrt((3.4 + Math.min(3, vehicleSpec(car).grip * .22)) * cornering / curvature);
        cornerSpeed = Math.min(cornerSpeed, Math.sqrt(Math.max(3.5, atCorner) ** 2 + 2 * 3.4 * Math.max(0, walked - 2)));
      }
    }
    if (walked <= lookahead && walked + length >= lookahead && length) {
      const t = (lookahead - walked) / length; aim = { x: from.x + (to.x - from.x) * t, z: from.z + (to.z - from.z) * t };
    } else if (walked + length < lookahead) aim = to;
    walked += length; remaining += length; priorHeading = heading;
    if (path.loop && walked >= Math.max(lookahead, 24)) break;
  }
  return { cursor: selected, routeIndex: fraction >= .9999 ? b.routeIndex : a.routeIndex, point, aim, tangent,
    distanceFromPath: distance(car, point), remaining, cornerSpeed };
}

const DIRECTIONS: readonly Vec2[] = [{ x: 0, z: -1 }, { x: 1, z: 0 }, { x: 0, z: 1 }, { x: -1, z: 0 }];
interface RoadAnchor extends Vec2 { direction: number; error: number }
interface TrafficGraph {
  signature: string; xs: number[]; zs: number[]; nodes: Vec2[]; neighbors: number[][];
  clearEdges: Map<string, boolean>;
}
const trafficGraphs = new WeakMap<WorldDefinition, TrafficGraph>();

function trafficGraph(w: WorldDefinition, signature: string): TrafficGraph {
  const previous = trafficGraphs.get(w);
  if (previous?.signature === signature) return previous;
  const xs = [...new Set(w.roads.vertical)].sort((a, b) => a - b), zs = [...new Set(w.roads.horizontal)].sort((a, b) => a - b);
  const nodes = xs.flatMap(x => zs.map(z => ({ x, z }))), neighbors: number[][] = [];
  for (let x = 0; x < xs.length; x++) for (let z = 0; z < zs.length; z++) {
    neighbors.push([z > 0 ? x * zs.length + z - 1 : -1, x + 1 < xs.length ? (x + 1) * zs.length + z : -1,
      z + 1 < zs.length ? x * zs.length + z + 1 : -1, x > 0 ? (x - 1) * zs.length + z : -1]);
  }
  const graph = { signature, xs, zs, nodes, neighbors, clearEdges: new Map<string, boolean>() };
  trafficGraphs.set(w, graph); return graph;
}

/** Civilian excursions stay on public streets, enter their proper lane, and take
 * a block around when a target is behind. Heading is part of the route search,
 * so lane conversion never has to disguise an impossible mid-street U-turn. */
export function trafficRoadRoute(car: VehicleState, destination: Vec2, w: WorldDefinition): Vec2[] {
  const spec = vehicleSpec(car), index = worldCollisionIndex(w), clearance = spec.width / 2 + .25;
  if (!Number.isFinite(destination.x) || !Number.isFinite(destination.z) || !onTrafficRoad(car, car.heading, car, w)) return [];
  const graph = trafficGraph(w, index.signature), lane = Math.min(3, w.roads.width * .23);
  // Expanding the world's bounds into the county does not extend city streets
  // into infinite strips across fields. This graph ends at its outer junctions.
  const inGrid = (p: Vec2) => p.x >= graph.xs[0] - w.roads.width / 2 && p.x <= graph.xs[graph.xs.length - 1] + w.roads.width / 2
    && p.z >= graph.zs[0] - w.roads.width / 2 && p.z <= graph.zs[graph.zs.length - 1] + w.roads.width / 2;
  if (!inGrid(car) || !inGrid(destination)) return [];
  const fx = Math.sin(car.heading), fz = -Math.cos(car.heading), room = w.roads.width / 2 - spec.width / 2 - .35;
  const anchors = (point: Vec2, starting: boolean): RoadAnchor[] => {
    const result: RoadAnchor[] = [];
    const add = (center: Vec2, direction: number) => {
      const d = DIRECTIONS[direction], side = (point.x - center.x) * -d.z + (point.z - center.z) * d.x;
      if (starting ? fx * d.x + fz * d.z < .45 : side < -.8) return;
      if (!onTrafficRoad(point, Math.atan2(d.x, -d.z), car, w)) return;
      const shifted = { x: center.x - d.z * lane, z: center.z + d.x * lane };
      result.push({ ...center, direction, error: distance(point, shifted)
        + (starting ? Math.abs(trafficAngle(Math.atan2(d.x, -d.z), car.heading)) * 4 : 0) });
    };
    for (const x of graph.xs) if (Math.abs(point.x - x) <= room) { add({ x, z: point.z }, 0); add({ x, z: point.z }, 2); }
    for (const z of graph.zs) if (Math.abs(point.z - z) <= room) { add({ x: point.x, z }, 1); add({ x: point.x, z }, 3); }
    return result.sort((a, b) => a.error - b.error);
  };
  const starts = anchors(car, true), ends = anchors(destination, false);
  if (!starts.length || !ends.length) return [];
  const laneClear = (a: Vec2, b: Vec2, direction: number) => {
    const d = DIRECTIONS[direction];
    return clearIndexedRouteSegment({ x: a.x - d.z * lane, z: a.z + d.x * lane },
      { x: b.x - d.z * lane, z: b.z + d.x * lane }, w, index, clearance);
  };
  const ahead = (a: Vec2, b: Vec2, direction: number) => {
    const d = DIRECTIONS[direction], dx = b.x - a.x, dz = b.z - a.z;
    return Math.abs(dx * -d.z + dz * d.x) < .05 && dx * d.x + dz * d.z >= -.01;
  };
  const turnCost = (from: number, to: number) => from === to ? 0 : (to - from + 4) % 4 === 1 ? 2 : 4.5;
  const stateCount = graph.nodes.length * 4, costs = new Float64Array(stateCount).fill(Infinity);
  const previous = new Int32Array(stateCount).fill(-1), origins = new Int32Array(stateCount).fill(-1), visited = new Uint8Array(stateCount);
  const finishes: { cost: number; state: number; start: number; end: RoadAnchor }[] = [];
  const minimumTurn = Math.max(7, spec.length * 1.15, car.speed * .65);
  let bestFinish = Infinity;
  starts.forEach((start, origin) => {
    for (const end of ends) if (end.direction === start.direction && ahead(start, end, start.direction) && laneClear(start, end, start.direction)) {
      const cost = distance(start, end) + start.error + end.error;
      finishes.push({ cost, state: -1, start: origin, end }); bestFinish = Math.min(bestFinish, cost);
    }
    const junction = graph.nodes.reduce((best, point, id) => ahead(start, point, start.direction)
      && (best < 0 || distance(start, point) < distance(start, graph.nodes[best])) ? id : best, -1);
    if (junction < 0 || !laneClear(start, graph.nodes[junction], start.direction)) return;
    const state = junction * 4 + start.direction, cost = distance(start, graph.nodes[junction]) + start.error;
    if (cost < costs[state]) { costs[state] = cost; origins[state] = origin; }
  });
  for (let count = 0; count < stateCount; count++) {
    let state = -1, cheapest = Infinity;
    for (let i = 0; i < stateCount; i++) if (!visited[i] && costs[i] < cheapest) { state = i; cheapest = costs[i]; }
    if (state < 0 || cheapest > bestFinish + 40) break;
    visited[state] = 1;
    const node = Math.floor(state / 4), incoming = state % 4, point = graph.nodes[node], start = starts[origins[state]];
    const canTurn = previous[state] >= 0 || distance(start, point) >= minimumTurn;
    for (const end of ends) {
      const direction = distance(point, end) < .05 ? incoming : end.direction;
      if (direction !== end.direction || (direction - incoming + 4) % 4 === 2 || direction !== incoming && !canTurn
        || !ahead(point, end, direction) || !laneClear(point, end, direction)) continue;
      const cost = cheapest + distance(point, end) + turnCost(incoming, direction) + end.error;
      finishes.push({ cost, state, start: origins[state], end }); bestFinish = Math.min(bestFinish, cost);
    }
    for (let direction = 0; direction < 4; direction++) {
      const next = graph.neighbors[node][direction];
      if (next < 0 || (direction - incoming + 4) % 4 === 2 || direction !== incoming && !canTurn) continue;
      const key = `${clearance}:${node}:${direction}`;
      let clear = graph.clearEdges.get(key);
      if (clear === undefined) { clear = laneClear(point, graph.nodes[next], direction); graph.clearEdges.set(key, clear); }
      if (!clear) continue;
      const nextState = next * 4 + direction, cost = cheapest + distance(point, graph.nodes[next]) + turnCost(incoming, direction);
      if (cost < costs[nextState]) { costs[nextState] = cost; previous[nextState] = state; origins[nextState] = origins[state]; }
    }
  }
  for (const finish of finishes.sort((a, b) => a.cost - b.cost).slice(0, 8)) {
    const raw: Vec2[] = [{ x: finish.end.x, z: finish.end.z }];
    for (let state = finish.state; state >= 0; state = previous[state]) raw.unshift(graph.nodes[Math.floor(state / 4)]);
    raw.unshift({ x: starts[finish.start].x, z: starts[finish.start].z });
    const route: Vec2[] = [];
    for (const p of raw) {
      const a = route.at(-2), b = route.at(-1);
      if (b && distance(b, p) < .05) continue;
      if (a && b && Math.abs((b.x - a.x) * (p.z - b.z) - (b.z - a.z) * (p.x - b.x)) < .01
        && (b.x - a.x) * (p.x - b.x) + (b.z - a.z) * (p.z - b.z) > 0) route.pop();
      route.push(p);
    }
    if (route.length < 2) continue;
    const points: Vec2[] = [{ x: car.x, z: car.z }], start = starts[finish.start], forward = DIRECTIONS[start.direction];
    const lead = Math.max(6, start.error * 1.7, spec.length + car.speed * .5);
    if (distance(route[0], route[1]) > lead + 5) points.push({ x: start.x + forward.x * lead - forward.z * lane,
      z: start.z + forward.z * lead + forward.x * lane });
    for (let i = 1; i < route.length; i++) {
      const prev = route[i - 1], p = route[i], next = route[i + 1], incoming = distance(prev, p);
      const ux = (p.x - prev.x) / incoming, uz = (p.z - prev.z) / incoming;
      let shifted = { x: p.x - uz * lane, z: p.z + ux * lane };
      if (next) {
        const outgoing = distance(p, next), vx = (next.x - p.x) / outgoing, vz = (next.z - p.z) / outgoing;
        const divisor = 1 + ux * vx + uz * vz;
        if (divisor < .5) { points.length = 0; break; }
        shifted = { x: p.x + (-uz - vz) * lane / divisor, z: p.z + (ux + vx) * lane / divisor };
      }
      if (distance(points[points.length - 1], shifted) > .1) points.push(shifted);
    }
    if (points.length < 2) continue;
    const initial = points[1], initialDistance = distance(car, initial);
    if (((initial.x - car.x) * fx + (initial.z - car.z) * fz) / initialDistance < .45) continue;
    const clear = points.slice(1).every((b, i) => {
      const a = points[i], length = distance(a, b), heading = Math.atan2(b.x - a.x, a.z - b.z), steps = Math.max(1, Math.ceil(length / 3));
      if (!clearIndexedRouteSegment(a, b, w, index, clearance)) return false;
      for (let j = 0; j <= steps; j++) {
        const p = { x: a.x + (b.x - a.x) * j / steps, z: a.z + (b.z - a.z) * j / steps };
        if (!onTrafficRoad(p, heading, car, w) || !clearPose(car, p, heading, w)) return false;
      }
      return true;
    });
    if (clear) return points;
  }
  return [];
}

/** A lane change must remain on asphalt, including the complete body at each sample. */
export function onTrafficRoad(point: Vec2, heading: number, car: VehicleState, w: WorldDefinition): boolean {
  const spec = vehicleSpec(car), fx = Math.sin(heading), fz = -Math.cos(heading), rx = -fz, rz = fx;
  const paved = (p: Vec2) => w.roads.vertical.some(x => Math.abs(p.x - x) <= w.roads.width / 2 - .35)
    || w.roads.horizontal.some(z => Math.abs(p.z - z) <= w.roads.width / 2 - .35);
  for (const forward of [-1, 1]) for (const side of [-1, 1]) {
    if (!paved({ x: point.x + fx * spec.length * .5 * forward + rx * spec.width * .5 * side,
      z: point.z + fz * spec.length * .5 * forward + rz * spec.width * .5 * side })) return false;
  }
  return true;
}
