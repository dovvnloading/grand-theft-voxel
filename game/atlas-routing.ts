import type { AtlasPlace } from './atlas-catalog';
import type { NavigationMode } from './navigation-guidance';
import type { GameState, Vec2, WorldDefinition } from './core/types';
import { WORLD } from './world';
import { COUNTY_ROADS, playableWorld } from './bellwether';
import { clearFootSegment, findFootRoute } from './core/foot-navigation';
import { clearMarineSegment, findMarineRoute, marineWaterAt } from './core/marine-navigation';
import { isWatercraft } from './core/watercraft';
import { storeRouteReason } from './core/weapon-stores';
import { rateCollisionWorld } from './core/retaliation-rate';
import { findStreetRoute, routeDistance } from './navigation';
import { findRetailStoreRoute } from './weapon-store-navigation';
import { resolveVehicleModel } from './vehicle-catalog';
import { MARINAS } from './marine-world';
import { GATEWAYS, REGIONS, inOpenLand, regionalAccess } from './regions/world';
import { atFarShore, isFarShore } from './regions/finale';
import { ISLAND_BOUNDS, ISLAND_ENTRY, ISLAND_SOLIDS, islandCanStand } from './vacation-island';

export interface AtlasRoute {
  path: Vec2[];
  mode: NavigationMode;
  /** End of the currently usable leg: an entrance, curb, berth or air bearing. */
  target: Vec2;
  /** The actual selected point, retained when a journey needs a transfer. */
  destination: Vec2;
  note: string;
  error?: string;
  finalWalk?: Vec2[];
}

const FOOT_CLEARANCE = .58;
const MAX_PATH_POINTS = 2048;
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const copy = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const finite = (p: Vec2 | undefined): p is Vec2 => !!p && Number.isFinite(p.x) && Number.isFinite(p.z)
  && Math.abs(p.x) < 1_000_000 && Math.abs(p.z) < 1_000_000;
const compact = (path: readonly Vec2[]): Vec2[] => path.filter((point, index) => !index || gap(point, path[index - 1]) > .01).map(copy);

export function atlasPosition(state: GameState): Vec2 {
  return copy(state.lottery?.vacation.trip ?? state.vehicles.find(car => car.id === state.player.vehicleId) ?? state.player);
}

/** Route selection is reversible UI state and never cancels an assignment. */
export function atlasNavigationReason(state: GameState): string | null {
  if (state.openFile?.operation && state.openFile.operation.phase !== 'marked') return 'Finish or leave the evidence transfer before choosing a personal route.';
  if (state.rivals?.operation && state.rivals.operation.phase !== 'marked') return 'Finish or abandon the crew operation before choosing a personal route.';
  if (state.recoveryTimer > 0 || state.player.health <= 0) return 'Wait until recovery is complete before using personal navigation.';
  if (state.lottery?.vacation.trip) return null;
  if (state.safehouse.inside || state.venue) return 'Step outside to use personal navigation.';
  if (state.rail?.ride) return 'Leave the train before using personal navigation.';
  if (state.holdups.active || state.holdups.pending) return 'Resolve the current shop incident before using personal navigation.';
  if (storeRouteReason(state)) return state.racing.active ? 'Finish or retire from the race before using personal navigation.'
    : 'Finish or leave the current assignment to use personal navigation. Your objective remains selected.';
  return null;
}

function clearLand(a: Vec2, b: Vec2, world: WorldDefinition, radius: number): boolean {
  if (!finite(a) || !finite(b) || !inOpenLand(world, a) || !inOpenLand(world, b) || !clearFootSegment(a, b, world, radius)) return false;
  const steps = Math.ceil(gap(a, b) / 4);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    if (!inOpenLand(world, { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
  }
  return true;
}

/** A saved pin must belong to the current scene's actual accessible geography.
 * Rectangular overview bounds alone include locked gaps, sea and solid buildings.
 * This does not discover content, promise a route, or change the selected point. */
export function atlasPointInDomain(state: GameState, position: Vec2): boolean {
  if (!finite(position)) return false;
  if (state.lottery?.vacation.trip) return islandCanStand(position);
  const playable = playableWorld(state, WORLD);
  if (isFarShore(state.regional?.finale)) return atFarShore(position) && clearLand(position, position, playable, FOOT_CLEARANCE);
  return marineWaterAt(position, 0) || clearLand(position, position, rateCollisionWorld(state, playable), FOOT_CLEARANCE);
}

function completeLandPath(path: readonly Vec2[], from: Vec2, to: Vec2, world: WorldDefinition, radius: number): boolean {
  return path.length > 0 && path.length <= MAX_PATH_POINTS && gap(path[0], from) < .1 && gap(path[path.length - 1], to) < .1
    && path.every((point, i) => clearLand(i ? path[i - 1] : point, point, world, radius));
}

/** Regional roads have authored trunks but their endpoint connectors need clearance. */
function repairLandPath(proposal: Vec2[], from: Vec2, to: Vec2, world: WorldDefinition, radius: number): Vec2[] {
  if (!proposal.length || proposal.length > MAX_PATH_POINTS || proposal.some(point => !finite(point))
    || gap(proposal[0], from) > .1 || gap(proposal[proposal.length - 1], to) > .1) return [];
  const path = [copy(from)]; let repairs = 0;
  for (let i = 1; i < proposal.length; i++) {
    const a = proposal[i - 1], b = proposal[i];
    if (clearLand(a, b, world, radius)) { path.push(copy(b)); continue; }
    // Bound work; a missing regional connection is not a local driveway detour.
    if (++repairs > 6 || gap(a, b) > 220) return [];
    const detour = findFootRoute(a, b, world, radius);
    if (!completeLandPath(detour, a, b, world, radius)) return [];
    path.push(...detour.slice(1));
    if (path.length > MAX_PATH_POINTS) return [];
  }
  return completeLandPath(path, from, to, world, radius) ? compact(path) : [];
}

function landRoute(from: Vec2, to: Vec2, world: WorldDefinition, radius: number, driving: boolean): Vec2[] {
  if (!clearLand(from, from, world, radius) || !clearLand(to, to, world, radius)) return [];
  if (!driving || gap(from, to) <= 50) {
    const local = findFootRoute(from, to, world, radius);
    if (completeLandPath(local, from, to, world, radius)) return compact(local);
  }
  return repairLandPath(findStreetRoute(from, to, world), from, to, world, radius);
}

function projection(point: Vec2, a: Vec2, b: Vec2): Vec2 {
  const dx = b.x - a.x, dz = b.z - a.z, length = dx * dx + dz * dz;
  const amount = length > .0001 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / length)) : 0;
  return { x: a.x + amount * dx, z: a.z + amount * dz };
}

/** A curb is an explicit transfer, never a silent relocation of a custom pin. */
function nearbyRoadPoints(destination: Vec2, world: WorldDefinition, approach?: Vec2): Vec2[] {
  const points = approach && finite(approach) ? [copy(approach)] : [];
  const lanePoints = (a: Vec2, b: Vec2, width: number) => {
    const center = projection(destination, a, b), length = gap(a, b);
    if (length < .01) return;
    const offset = Math.max(0, width / 2 - 2), nx = -(b.z - a.z) / length, nz = (b.x - a.x) / length;
    points.push({ x: center.x + nx * offset, z: center.z + nz * offset },
      { x: center.x - nx * offset, z: center.z - nz * offset });
  };
  // These grid roads end at the city boundary; expanded world bounds do not
  // extend an imaginary city street across the county or a regional waterway.
  for (const x of WORLD.roads.vertical) lanePoints({ x, z: WORLD.bounds.minZ }, { x, z: WORLD.bounds.maxZ }, WORLD.roads.width);
  for (const z of WORLD.roads.horizontal) lanePoints({ x: WORLD.bounds.minX, z }, { x: WORLD.bounds.maxX, z }, WORLD.roads.width);
  const stage = regionalAccess(world)?.stage ?? 0;
  const roads = [...COUNTY_ROADS, ...REGIONS.slice(0, stage).flatMap(region => region.roads),
    ...GATEWAYS.filter(gate => REGIONS.slice(0, stage).some(region => region.id === gate.region)).map(gate => gate.road)];
  for (const road of roads) for (let i = 1; i < road.nodes.length; i++) lanePoints(road.nodes[i - 1], road.nodes[i], road.width);
  const seen = new Set<string>();
  return points.filter(point => {
    const key = `${point.x.toFixed(1)}:${point.z.toFixed(1)}`;
    if (seen.has(key) || gap(point, destination) > 160 || !inOpenLand(world, point)) return false;
    seen.add(key); return true;
  }).sort((a, b) => gap(a, destination) - gap(b, destination)).slice(0, 8);
}

const islandWorld: WorldDefinition = {
  bounds: { ...ISLAND_BOUNDS }, roads: { vertical: [], horizontal: [], width: 1 },
  obstacles: ISLAND_SOLIDS.map(solid => ({ ...solid })),
  locations: { yard: ISLAND_ENTRY, starter: ISLAND_ENTRY, target: ISLAND_ENTRY,
    repair: ISLAND_ENTRY, sideJob: ISLAND_ENTRY, sideDrop: ISLAND_ENTRY },
};
function clearIsland(a: Vec2, b: Vec2): boolean {
  if (!finite(a) || !finite(b) || !clearFootSegment(a, b, islandWorld, .32)) return false;
  const steps = Math.max(1, Math.ceil(gap(a, b) / .4));
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    if (!islandCanStand({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t })) return false;
  }
  return true;
}

// A bounded, cached one-metre lattice fills the irregular shoreline cases that
// a rectangular visibility graph cannot represent. Every edge uses actual footing.
const islandColumns = Math.floor(ISLAND_BOUNDS.maxX - ISLAND_BOUNDS.minX) + 1;
const islandRows = Math.floor(ISLAND_BOUNDS.maxZ - ISLAND_BOUNDS.minZ) + 1;
const islandPoint = (id: number): Vec2 => ({ x: ISLAND_BOUNDS.minX + id % islandColumns,
  z: ISLAND_BOUNDS.minZ + Math.floor(id / islandColumns) });
const islandStand = new Map<number, boolean>();
const islandEdges = new Map<number, { id: number; cost: number }[]>();
function islandNode(x: number, z: number): number | undefined {
  if (x < 0 || x >= islandColumns || z < 0 || z >= islandRows) return;
  const id = z * islandColumns + x;
  let valid = islandStand.get(id);
  if (valid === undefined) { valid = islandCanStand(islandPoint(id)); islandStand.set(id, valid); }
  return valid ? id : undefined;
}
function islandNeighbors(id: number) {
  const cached = islandEdges.get(id); if (cached) return cached;
  const x = id % islandColumns, z = Math.floor(id / islandColumns), point = islandPoint(id);
  const edges: { id: number; cost: number }[] = [];
  for (const dx of [-1, 0, 1]) for (const dz of [-1, 0, 1]) {
    if (!dx && !dz) continue;
    const other = islandNode(x + dx, z + dz);
    if (other !== undefined && clearIsland(point, islandPoint(other))) edges.push({ id: other, cost: Math.hypot(dx, dz) });
  }
  islandEdges.set(id, edges); return edges;
}
function islandAttachments(point: Vec2): { id: number; cost: number }[] {
  const x = Math.round(point.x - ISLAND_BOUNDS.minX), z = Math.round(point.z - ISLAND_BOUNDS.minZ);
  const result: { id: number; cost: number }[] = [];
  for (let dx = -2; dx <= 2; dx++) for (let dz = -2; dz <= 2; dz++) {
    const id = islandNode(x + dx, z + dz);
    if (id !== undefined && clearIsland(point, islandPoint(id))) result.push({ id, cost: gap(point, islandPoint(id)) });
  }
  return result;
}
class RouteQueue {
  private entries: { id: number; score: number }[] = [];
  get length() { return this.entries.length; }
  add(id: number, score: number) {
    const entry = { id, score }; let i = this.entries.length; this.entries.push(entry);
    while (i > 0) {
      const parent = (i - 1) >>> 1;
      if (this.entries[parent].score <= score) break;
      this.entries[i] = this.entries[parent]; i = parent;
    }
    this.entries[i] = entry;
  }
  take() {
    const first = this.entries[0], last = this.entries.pop()!;
    if (!this.entries.length) return first;
    let i = 0;
    while (i * 2 + 1 < this.entries.length) {
      let next = i * 2 + 1;
      if (next + 1 < this.entries.length && this.entries[next + 1].score < this.entries[next].score) next++;
      if (this.entries[next].score >= last.score) break;
      this.entries[i] = this.entries[next]; i = next;
    }
    this.entries[i] = last; return first;
  }
}
function islandRoute(from: Vec2, to: Vec2): Vec2[] {
  if (!islandCanStand(from) || !islandCanStand(to)) return [];
  const proposed = findFootRoute(from, to, islandWorld, .32);
  if (proposed.length && proposed.every((point, i) => clearIsland(i ? proposed[i - 1] : point, point))) return compact(proposed);
  const starts = islandAttachments(from), ends = new Map(islandAttachments(to).map(edge => [edge.id, edge.cost]));
  if (!starts.length || !ends.size) return [];
  const costs = new Map<number, number>(), previous = new Map<number, number>(), queue = new RouteQueue();
  for (const start of starts) { costs.set(start.id, start.cost); queue.add(start.id, start.cost + gap(islandPoint(start.id), to)); }
  let finish: number | undefined, best = Infinity, iterations = 0;
  while (queue.length && ++iterations < islandColumns * islandRows * 4) {
    const current = queue.take(), cost = costs.get(current.id)!;
    if (current.score >= best) break;
    if (current.score > cost + gap(islandPoint(current.id), to) + .001) continue;
    const tail = ends.get(current.id);
    if (tail !== undefined && cost + tail < best) { finish = current.id; best = cost + tail; }
    for (const edge of islandNeighbors(current.id)) {
      const next = cost + edge.cost;
      if (next >= (costs.get(edge.id) ?? Infinity)) continue;
      costs.set(edge.id, next); previous.set(edge.id, current.id);
      queue.add(edge.id, next + gap(islandPoint(edge.id), to));
    }
  }
  if (finish === undefined) return [];
  const points: Vec2[] = [copy(to)];
  for (let id: number | undefined = finish; id !== undefined; id = previous.get(id)) points.unshift(islandPoint(id));
  points.unshift(copy(from));
  const smooth = [points[0]]; let at = 0;
  while (at < points.length - 1) {
    let next = points.length - 1;
    while (next > at + 1 && !clearIsland(points[at], points[next])) next--;
    smooth.push(points[next]); at = next;
  }
  return compact(smooth);
}

function marineRoute(from: Vec2, to: Vec2, clearance: number): Vec2[] {
  const radius = Math.ceil(clearance * 4) / 4;
  // The shared marine planner can project invalid ends and return [start] on
  // failure. Personal navigation must never present either as a complete trip.
  if (!marineWaterAt(from, radius) || !marineWaterAt(to, radius)) return [];
  const path = findMarineRoute(from, to, radius);
  return path.length > 0 && gap(path[0], from) < .1 && gap(path[path.length - 1], to) < .1
    && path.every((point, i) => clearMarineSegment(i ? path[i - 1] : point, point, radius)) ? compact(path) : [];
}

/** A preview is pure; applying it is separately gated by atlasNavigationReason. */
export function buildAtlasRoute(state: GameState, place: AtlasPlace): AtlasRoute {
  const from = atlasPosition(state), car = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId);
  const holiday = !!state.lottery?.vacation.trip, farShore = isFarShore(state.regional?.finale);
  const mode: NavigationMode = holiday || farShore ? 'walk' : car?.flight ? 'air'
    : isWatercraft(car) || state.player.swimming ? 'water' : car ? 'road' : 'walk';
  const destination = finite(place.position) ? copy(place.position) : { x: 0, z: 0 };
  const result: AtlasRoute = { path: [], mode, target: copy(destination), destination, note: '' };
  const fail = (error: string): AtlasRoute => ({ ...result, error, note: error });
  if (!finite(from) || !finite(place.position)) return fail('This location is unavailable. Select another point.');
  if (!place.available) return fail(place.unavailableReason ?? 'This destination is not available right now.');
  if (state.safehouse.inside || state.venue) return fail('Step outside to plan a route from the street.');
  if (state.recoveryTimer > 0 || state.player.health <= 0) return fail('Wait until recovery is complete before planning a route.');
  if (state.rail?.ride) return fail('Leave the train to plan a route from the station.');
  if (holiday) {
    if (!islandCanStand(destination)) return fail('That point is outside the island paths or inside solid scenery. Choose open ground.');
    const path = islandRoute(from, destination);
    return path.length ? { ...result, path, note: 'Walking route · Saltwind Cay' } : fail('No clear walking route reaches this point. Choose another spot on the island.');
  }
  const playable = playableWorld(state, WORLD), world = farShore ? playable : rateCollisionWorld(state, playable);
  if (farShore) {
    if (!atFarShore(destination) || !clearLand(destination, destination, world, FOOT_CLEARANCE))
      return fail('Choose an open point on the Far Shore.');
    const path = landRoute(from, destination, world, FOOT_CLEARANCE, false);
    return path.length ? { ...result, path, note: 'Walking route · Far Shore' } : fail('No clear walking route reaches this point.');
  }
  const waterDestination = marineWaterAt(destination, 0);
  const landDestination = inOpenLand(world, destination);
  if (!waterDestination && !landDestination) return fail('This point is outside the accessible world. Choose an open street, path or harbor location.');
  if (landDestination && !clearLand(destination, destination, world, FOOT_CLEARANCE))
    return fail('That point is inside solid scenery. Choose an entrance or open ground.');
  if (mode === 'air') return { ...result, path: compact([from, destination]), note: 'Direct flight bearing · manage altitude and choose a clear landing.' };
  if (mode === 'water') {
    const clearance = car ? resolveVehicleModel(car).spec.width / 2 + .25 : .6;
    if (waterDestination) {
      const path = marineRoute(from, destination, clearance);
      return path.length ? { ...result, path, note: state.player.swimming ? 'Swimming route through the harbor' : 'Water route around the piers' }
        : fail('No clear water route reaches that point. Choose open water with room for your vessel.');
    }
    const docks = [...MARINAS].sort((a, b) => gap(a.access, destination) - gap(b.access, destination));
    for (const dock of docks.slice(0, 3)) {
      const path = marineRoute(from, dock.berth, clearance); if (!path.length) continue;
      const finalWalk = landRoute(dock.access, destination, world, FOOT_CLEARANCE, false); if (!finalWalk.length) continue;
      return { ...result, path, target: copy(dock.berth), finalWalk,
        note: `${state.player.swimming ? 'Use the ladder at' : 'Moor at'} ${dock.name}, then continue on foot.` };
    }
    return fail('No complete landing route reaches this destination. Choose a marina first.');
  }
  const clearance = car ? Math.max(.7, resolveVehicleModel(car).spec.width / 2 + .15) : FOOT_CLEARANCE;
  if (waterDestination) {
    const docks = [...MARINAS].sort((a, b) => gap(a.berth, destination) - gap(b.berth, destination));
    for (const dock of docks.slice(0, 3)) {
      const path = landRoute(from, dock.access, world, clearance, !!car); if (!path.length) continue;
      return { ...result, path, target: copy(dock.access), note: `Reach ${dock.name} and board a boat to continue to your water destination.` };
    }
    return fail('This is a water destination. Reach a marina and board a boat before continuing.');
  }
  if (place.approach && place.approachPath?.length && finite(place.approach) && place.approachPath.every(finite)) {
    const path = findRetailStoreRoute(from, { position: destination, approach: place.approach, approachPath: place.approachPath }, world, !!car);
    if (completeLandPath(path, from, destination, world, clearance)) return { ...result, path: compact(path),
      note: car ? 'Road route to the shop · park and visit the counter on foot.' : 'Walking route to the shop entrance' };
  }
  const direct = landRoute(from, destination, world, clearance, !!car);
  if (direct.length) return { ...result, path: direct, note: car ? 'Road route · stop before using the destination.' : 'Walking route' };
  if (car) for (const curb of nearbyRoadPoints(destination, world, place.approach)) {
    const path = landRoute(from, curb, world, clearance, true); if (!path.length) continue;
    const finalWalk = landRoute(curb, destination, world, FOOT_CLEARANCE, false);
    if (!finalWalk.length || routeDistance(finalWalk) > 260) continue;
    return { ...result, path, target: copy(curb), finalWalk, note: 'Park and continue on foot · the dotted leg leads to your destination.' };
  }
  return fail(car ? 'No clear road route reaches this point. Park and try a walking route, or choose a nearby street.'
    : 'No clear walking route reaches this point. Choose an entrance or an open path.');
}
