import { COUNTY_ROADS, isCountyWorld } from './bellwether';
import { REGIONS, regionalAccess } from './regions/world';
import type { GameState, Vec2, WorldDefinition } from './core/types';

/** The street furniture, drivers and police all read this same road authority. */
export type TrafficAxis = 'x' | 'z';
export type TrafficSignal = 'red' | 'amber' | 'green';
export interface TrafficJunction extends Vec2 {
  readonly id: string;
  readonly kind: 'signal' | 'stop';
  readonly stopDistance: number;
  /** Width of one driving lane, not the whole carriageway. */
  readonly laneWidth: number;
  readonly speedLimit: number;
  readonly speedLimitKph: number;
  readonly offset: number;
}
export interface TrafficApproach {
  readonly id: string;
  readonly junction: TrafficJunction;
  readonly axis: TrafficAxis;
  readonly direction: -1 | 1;
  readonly forward: Vec2;
  readonly right: Vec2;
  /** Centre of the painted inbound stop bar. */
  readonly stopLine: Vec2;
  readonly heading: number;
  readonly laneWidth: number;
  readonly approachLength: number;
  readonly speedLimit: number;
  readonly speedLimitKph: number;
}
interface RoadSegment { a: Vec2; b: Vec2; width: number; limit: number }
interface Road { name: string; width: number; nodes: Vec2[]; surface: string }
interface Catalogue {
  junctions: readonly TrafficJunction[];
  approaches: readonly TrafficApproach[];
  cells: Map<string, TrafficApproach[]>;
  segments: RoadSegment[];
  segmentCells: Map<string, RoadSegment[]>;
}
interface Arm { dx: number; dz: number; width: number; length: number; limit: number }
const approaches = new WeakMap<TrafficJunction, readonly TrafficApproach[]>();
const catalogues = new WeakMap<WorldDefinition['roads'], Map<string, Catalogue>>();
const CELL = 96;
const cellKey = (x: number, z: number) => `${Math.floor(x / CELL)}:${Math.floor(z / CELL)}`;
export const TRAFFIC_STOP_SPEED = .35;
export const TRAFFIC_STOP_DWELL = 1;
export const TRAFFIC_GREEN_SECONDS = 22;
export const TRAFFIC_AMBER_SECONDS = 3.2;
export const TRAFFIC_CLEARANCE_SECONDS = 2.4;
const HALF_CYCLE = TRAFFIC_GREEN_SECONDS + TRAFFIC_AMBER_SECONDS + TRAFFIC_CLEARANCE_SECONDS;
export const TRAFFIC_SIGNAL_CYCLE = HALF_CYCLE * 2;

/** A failed controller belongs to a live service scene, never to the cached
 * road catalogue. Separate game states and checkpoint restores stay isolated. */
export function trafficSignalOutage(state: Pick<GameState, 'civic'> | undefined,
  junctionId: string): 'failed' | 'testing' | undefined {
  for (const scene of state?.civic?.scenes ?? []) {
    const signal = scene.signal;
    if (signal?.junctionId === junctionId && signal.state !== 'restored') return signal.state;
  }
  return undefined;
}

/** Amber and an explicit all-red clearance separate incompatible movements. */
export function trafficSignal(junction: TrafficJunction, axis: TrafficAxis, time: number): TrafficSignal {
  if (junction.kind !== 'signal') return 'red';
  const t = ((time - junction.offset + (axis === 'z' ? HALF_CYCLE : 0)) % TRAFFIC_SIGNAL_CYCLE
    + TRAFFIC_SIGNAL_CYCLE) % TRAFFIC_SIGNAL_CYCLE;
  return t < TRAFFIC_GREEN_SECONDS ? 'green' : t < TRAFFIC_GREEN_SECONDS + TRAFFIC_AMBER_SECONDS ? 'amber' : 'red';
}

export function trafficSignalRemaining(junction: TrafficJunction, axis: TrafficAxis, time: number): number {
  const t = ((time - junction.offset + (axis === 'z' ? HALF_CYCLE : 0)) % TRAFFIC_SIGNAL_CYCLE
    + TRAFFIC_SIGNAL_CYCLE) % TRAFFIC_SIGNAL_CYCLE;
  return (t < TRAFFIC_GREEN_SECONDS ? TRAFFIC_GREEN_SECONDS
    : t < TRAFFIC_GREEN_SECONDS + TRAFFIC_AMBER_SECONDS ? TRAFFIC_GREEN_SECONDS + TRAFFIC_AMBER_SECONDS : TRAFFIC_SIGNAL_CYCLE) - t;
}

export function trafficApproaches(junction: TrafficJunction): readonly TrafficApproach[] {
  return approaches.get(junction) ?? [];
}

function addJunction(catalogue: Catalogue, id: string, point: Vec2, arms: Arm[], kind: TrafficJunction['kind'], urban: boolean): void {
  const halfWidth = Math.max(...arms.map(arm => arm.width / 2));
  const stopDistance = halfWidth + (urban ? 7 : 3.8);
  // Short driveways, bends, bridge decks and dead ends never acquire invented controls.
  const eligible = arms.filter(arm => arm.length > stopDistance + 6);
  if (eligible.length < 3) return;
  const limit = Math.max(...eligible.map(arm => arm.limit));
  const junction: TrafficJunction = Object.freeze({ id, ...point, kind, stopDistance,
    laneWidth: halfWidth, speedLimit: limit / 3.6, speedLimitKph: limit,
    // Progression follows the real block spacing at the posted arterial pace.
    offset: ((point.x + point.z) / (50 / 3.6) % TRAFFIC_SIGNAL_CYCLE + TRAFFIC_SIGNAL_CYCLE) % TRAFFIC_SIGNAL_CYCLE });
  const entries = eligible.map((arm, i): TrafficApproach => {
    const forward = Object.freeze({ x: -arm.dx, z: -arm.dz });
    const right = Object.freeze({ x: -forward.z, z: forward.x });
    const axis: TrafficAxis = Math.abs(forward.x) > Math.abs(forward.z) ? 'x' : 'z';
    const laneWidth = arm.width / 2;
    return Object.freeze({ id: `${id}:${i}`, junction, axis, direction: forward[axis] > 0 ? 1 : -1,
      forward, right, heading: Math.atan2(forward.x, -forward.z), laneWidth, approachLength: arm.length,
      speedLimit: arm.limit / 3.6, speedLimitKph: arm.limit,
      stopLine: Object.freeze({ x: point.x - forward.x * stopDistance + right.x * laneWidth / 2,
        z: point.z - forward.z * stopDistance + right.z * laneWidth / 2 }) });
  });
  approaches.set(junction, Object.freeze(entries));
  (catalogue.junctions as TrafficJunction[]).push(junction);
  (catalogue.approaches as TrafficApproach[]).push(...entries);
  const key = cellKey(point.x, point.z), bucket = catalogue.cells.get(key);
  if (bucket) bucket.push(...entries); else catalogue.cells.set(key, [...entries]);
}

function addSegment(catalogue: Catalogue, segment: RoadSegment): void {
  catalogue.segments.push(segment);
  const margin = segment.width / 2;
  for (let x = Math.floor((Math.min(segment.a.x, segment.b.x) - margin) / CELL); x <= Math.floor((Math.max(segment.a.x, segment.b.x) + margin) / CELL); x++) {
    for (let z = Math.floor((Math.min(segment.a.z, segment.b.z) - margin) / CELL); z <= Math.floor((Math.max(segment.a.z, segment.b.z) + margin) / CELL); z++) {
      const key = `${x}:${z}`, bucket = catalogue.segmentCells.get(key);
      if (bucket) bucket.push(segment); else catalogue.segmentCells.set(key, [segment]);
    }
  }
}

/** Actual shared vertices, including angled T junctions; no infinite road strips. */
function addRoadNetwork(catalogue: Catalogue, namespace: string, roads: readonly Road[], urban: boolean): void {
  const vertices = new Map<string, { point: Vec2; roads: Set<string>; arms: Arm[] }>();
  for (const road of roads) {
    if (road.surface === 'deck' || /yard|forecourt|turnout|gate|track|approach/i.test(road.name) && !urban) continue;
    const limit = urban ? road.width >= 13 ? 50 : 40 : road.name === 'County 8' ? 60 : 40;
    for (let i = 1; i < road.nodes.length; i++) {
      const a = road.nodes[i - 1], b = road.nodes[i], length = Math.hypot(b.x - a.x, b.z - a.z);
      if (length < .1) continue;
      addSegment(catalogue, { a, b, width: road.width, limit });
      for (const [point, other] of [[a, b], [b, a]]) {
        const key = `${point.x}:${point.z}`;
        let entry = vertices.get(key);
        if (!entry) { entry = { point, roads: new Set(), arms: [] }; vertices.set(key, entry); }
        entry.roads.add(road.name);
        const dx = (other.x - point.x) / length, dz = (other.z - point.z) / length;
        const existing = entry.arms.find(arm => arm.dx * dx + arm.dz * dz > .992);
        if (existing) { existing.width = Math.max(existing.width, road.width); existing.length = Math.max(existing.length, length); }
        else entry.arms.push({ dx, dz, width: road.width, length, limit });
      }
    }
  }
  for (const { point, roads: names, arms } of vertices.values()) {
    if (names.size < 2 || arms.length < 3) continue;
    // Only orthogonal four-way urban junctions use the two-axis signal plan.
    const cardinal = arms.length === 4 && arms.every(arm => Math.abs(arm.dx) < .01 || Math.abs(arm.dz) < .01);
    const signal = urban && cardinal && arms.some(arm => arm.width >= 13);
    addJunction(catalogue, `${namespace}:${point.x}:${point.z}`, point, arms, signal ? 'signal' : 'stop', urban);
  }
}

function catalogueFor(w: WorldDefinition): Catalogue {
  const stage = regionalAccess(w)?.stage ?? 0, county = isCountyWorld(w);
  const key = `${w.streetFixtures ? 1 : 0}:${county ? 1 : 0}:${stage}:${w.bounds.minX}:${w.bounds.maxX}:${w.bounds.minZ}:${w.bounds.maxZ}`;
  let variants = catalogues.get(w.roads);
  if (!variants) { variants = new Map(); catalogues.set(w.roads, variants); }
  const prior = variants.get(key); if (prior) return prior;
  const result: Catalogue = { junctions: [], approaches: [], cells: new Map(), segments: [], segmentCells: new Map() };
  variants.set(key, result);
  // Tiny simulation fixtures and indoor worlds have no authored street furniture.
  if (!w.streetFixtures) return result;
  const xs = [...w.roads.vertical].sort((a, b) => a - b), zs = [...w.roads.horizontal].sort((a, b) => a - b);
  const width = w.roads.width;
  const arterial = (value: number) => Math.abs(value / 160 - Math.round(value / 160)) < .001;
  for (const x of xs) addSegment(result, { a: { x, z: Math.max(w.bounds.minZ, zs[0] - 52) },
    b: { x, z: Math.min(w.bounds.maxZ, zs[zs.length - 1] + 52) }, width, limit: arterial(x) ? 50 : 40 });
  for (const z of zs) addSegment(result, { a: { x: Math.max(w.bounds.minX, xs[0] - 52), z },
    b: { x: Math.min(w.bounds.maxX, xs[xs.length - 1] + 52), z }, width, limit: arterial(z) ? 50 : 40 });
  for (let ix = 0; ix < xs.length; ix++) for (let iz = 0; iz < zs.length; iz++) {
    const x = xs[ix], z = zs[iz];
    const arms: Arm[] = [
      { dx: 0, dz: -1, width, length: iz ? z - zs[iz - 1] : Math.min(52, z - w.bounds.minZ), limit: arterial(x) ? 50 : 40 },
      { dx: 1, dz: 0, width, length: ix + 1 < xs.length ? xs[ix + 1] - x : Math.min(52, w.bounds.maxX - x), limit: arterial(z) ? 50 : 40 },
      { dx: 0, dz: 1, width, length: iz + 1 < zs.length ? zs[iz + 1] - z : Math.min(52, w.bounds.maxZ - z), limit: arterial(x) ? 50 : 40 },
      { dx: -1, dz: 0, width, length: ix ? x - xs[ix - 1] : Math.min(52, x - w.bounds.minX), limit: arterial(z) ? 50 : 40 },
    ];
    addJunction(result, `vesper:${x}:${z}`, { x, z }, arms, arterial(x) || arterial(z) ? 'signal' : 'stop', true);
  }
  if (county) addRoadNetwork(result, 'bellwether', COUNTY_ROADS, false);
  for (const region of REGIONS.slice(0, stage)) addRoadNetwork(result, region.id, region.roads, region.id !== 'upper');
  Object.freeze(result.junctions); Object.freeze(result.approaches);
  return result;
}

export function trafficJunctions(w: WorldDefinition): readonly TrafficJunction[] { return catalogueFor(w).junctions; }

export function nearbyTrafficApproaches(point: Vec2, w: WorldDefinition, radius = 80): TrafficApproach[] {
  const result: TrafficApproach[] = [], cells = catalogueFor(w).cells;
  for (let x = Math.floor((point.x - radius) / CELL); x <= Math.floor((point.x + radius) / CELL); x++) {
    for (let z = Math.floor((point.z - radius) / CELL); z <= Math.floor((point.z + radius) / CELL); z++) {
      for (const approach of cells.get(`${x}:${z}`) ?? []) if (Math.abs(approach.junction.x - point.x) <= radius
        && Math.abs(approach.junction.z - point.z) <= radius) result.push(approach);
    }
  }
  return result;
}

export interface TrafficRoadPosition {
  direction: Vec2;
  /** Signed distance to the right of the segment's canonical a-to-b direction. */
  lateral: number;
  width: number;
  speedLimit: number;
  speedLimitKph: number;
}

/** The posted limit belongs to a finite public road segment, including county bends. */
export function trafficRoadPosition(point: Vec2, w: WorldDefinition): TrafficRoadPosition | undefined {
  let nearest = Infinity, result: TrafficRoadPosition | undefined;
  for (const road of catalogueFor(w).segmentCells.get(cellKey(point.x, point.z)) ?? []) {
    const dx = road.b.x - road.a.x, dz = road.b.z - road.a.z, length2 = dx * dx + dz * dz;
    if (!length2) continue;
    const t = Math.max(0, Math.min(1, ((point.x - road.a.x) * dx + (point.z - road.a.z) * dz) / length2));
    const distance = Math.hypot(point.x - road.a.x - dx * t, point.z - road.a.z - dz * t);
    if (distance <= road.width / 2 && distance < nearest) {
      const length = Math.sqrt(length2), direction = { x: dx / length, z: dz / length };
      nearest = distance;
      result = { direction, lateral: (point.x - road.a.x) * -direction.z + (point.z - road.a.z) * direction.x,
        width: road.width, speedLimit: road.limit / 3.6, speedLimitKph: road.limit };
    }
  }
  return result;
}
export function trafficSpeedLimitKph(point: Vec2, w: WorldDefinition): number | undefined { return trafficRoadPosition(point, w)?.speedLimitKph; }
export function trafficSpeedLimit(point: Vec2, w: WorldDefinition): number { return (trafficSpeedLimitKph(point, w) ?? Infinity) / 3.6; }
