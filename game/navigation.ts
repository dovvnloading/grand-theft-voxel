import { routeAcrossRegion } from './regions/routes';
import { COUNTY_EDGE, countyRoute, pt } from './bellwether';
import { WORLD } from './world';
import { sidewalkFixtures } from './sidewalk-fixtures';
import { brokenStreetPropIds, streetDamageWorldMetadata, type StreetDamageState } from './street-damage';
import type { Collider, Vec2, WorldDefinition } from './core/types';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const same = (a: Vec2, b: Vec2) => distance(a, b) < .01;
const copy = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
/** Covers the widest vehicle's half-width, with a small lateral margin. */
export const NAVIGATION_CLEARANCE = 1.25;

export interface WorldCollisionIndex {
  readonly signature: string;
  readonly byId: ReadonlyMap<string, Collider>;
  query(minX: number, minZ: number, maxX: number, maxZ: number): Collider[];
}
const collisionIndexes = new WeakMap<WorldDefinition, WorldCollisionIndex>();
const immutableWorlds = new WeakSet<WorldDefinition>();
const liveCollisionIndexes = new WeakMap<WorldDefinition, { base: WorldCollisionIndex; state: StreetDamageState; index: WorldCollisionIndex }>();
const CELL_SIZE = 64;
/** Reused by navigation and each simulation tick. Mutable test worlds invalidate it. */
export function worldCollisionIndex(world: WorldDefinition): WorldCollisionIndex {
  const base = staticWorldCollisionIndex(world), metadata = streetDamageWorldMetadata(world);
  if (!metadata) return base;
  const cached = liveCollisionIndexes.get(world);
  if (cached?.base === base && cached.state === metadata.state) return cached.index;
  const state = metadata.state, active = new Map(base.byId);
  let revision = -1, signatureRevision = -1, signature = '';
  const refresh = () => {
    if (revision === state.collisionRevision) return;
    const broken = brokenStreetPropIds(state);
    // Retained map and index handles both observe a newly broken piece within
    // the current collision pass, rather than retaining an invisible wall.
    active.clear(); for (const [id, box] of base.byId) if (!broken.has(id)) active.set(id, box);
    revision = state.collisionRevision;
  };
  const byId = new Proxy(active, { get(target, key) {
    refresh(); const value = Reflect.get(target, key, target);
    return typeof value === 'function' ? value.bind(target) : value;
  } });
  const index: WorldCollisionIndex = {
    get signature() {
      if (signatureRevision !== state.collisionRevision) {
        signature = `${base.signature}|street-damage:${state.collisionRevision}`;
        signatureRevision = state.collisionRevision;
      }
      return signature;
    },
    byId,
    query(minX, minZ, maxX, maxZ) {
      const broken = brokenStreetPropIds(state);
      return base.query(minX, minZ, maxX, maxZ).filter(box => !broken.has(box.id));
    },
  };
  liveCollisionIndexes.set(world, { base, state, index });
  return index;
}
function staticWorldCollisionIndex(world: WorldDefinition): WorldCollisionIndex {
  const cached = collisionIndexes.get(world);
  if (cached && immutableWorlds.has(world)) return cached;
  const signature = [!!world.streetFixtures, world.bounds.minX, world.bounds.maxX, world.bounds.minZ, world.bounds.maxZ,
    world.roads.vertical.join(','), world.roads.horizontal.join(','), world.roads.width,
    ...world.obstacles.map(box => `${box.id}:${box.x}:${box.z}:${box.width}:${box.depth}:${box.height}`)].join('|');
  if (cached?.signature === signature) return cached;
  const boxes = world.streetFixtures ? [...world.obstacles, ...sidewalkFixtures(world.roads).bases] : world.obstacles;
  const cells = new Map<string, Collider[]>();
  for (const box of boxes) {
    for (let x = Math.floor((box.x - box.width / 2) / CELL_SIZE); x <= Math.floor((box.x + box.width / 2) / CELL_SIZE); x++) {
      for (let z = Math.floor((box.z - box.depth / 2) / CELL_SIZE); z <= Math.floor((box.z + box.depth / 2) / CELL_SIZE); z++) {
        const key = `${x}:${z}`, values = cells.get(key);
        if (values) values.push(box); else cells.set(key, [box]);
      }
    }
  }
  const index: WorldCollisionIndex = {
    signature, byId: new Map(boxes.map(box => [box.id, box])),
    query(minX, minZ, maxX, maxZ) {
      const result = new Set<Collider>();
      for (let x = Math.floor(minX / CELL_SIZE); x <= Math.floor(maxX / CELL_SIZE); x++) {
        for (let z = Math.floor(minZ / CELL_SIZE); z <= Math.floor(maxZ / CELL_SIZE); z++) {
          for (const box of cells.get(`${x}:${z}`) ?? []) {
            if (box.x + box.width / 2 >= minX && box.x - box.width / 2 <= maxX
              && box.z + box.depth / 2 >= minZ && box.z - box.depth / 2 <= maxZ) result.add(box);
          }
        }
      }
      return [...result];
    },
  };
  collisionIndexes.set(world, index);
  if (Object.isFrozen(world) && Object.isFrozen(world.bounds) && Object.isFrozen(world.roads)
    && Object.isFrozen(world.roads.vertical) && Object.isFrozen(world.roads.horizontal)
    && Object.isFrozen(world.obstacles) && world.obstacles.every(Object.isFrozen)) immutableWorlds.add(world);
  return index;
}
export function clearIndexedRouteSegment(a: Vec2, b: Vec2, world: WorldDefinition, index: WorldCollisionIndex, clearance = NAVIGATION_CLEARANCE): boolean {
  const bounds = world.bounds;
  for (const p of [a, b]) if (p.x < bounds.minX + clearance || p.x > bounds.maxX - clearance
    || p.z < bounds.minZ + clearance || p.z > bounds.maxZ - clearance) return false;
  const candidates = index.query(Math.min(a.x, b.x) - clearance, Math.min(a.z, b.z) - clearance,
    Math.max(a.x, b.x) + clearance, Math.max(a.z, b.z) + clearance);
  for (const box of candidates) {
    let enter = 0, leave = 1, intersects = true;
    for (const [origin, delta, min, max] of [
      [a.x, b.x - a.x, box.x - box.width / 2 - clearance, box.x + box.width / 2 + clearance],
      [a.z, b.z - a.z, box.z - box.depth / 2 - clearance, box.z + box.depth / 2 + clearance],
    ]) {
      if (Math.abs(delta) < 1e-8) {
        if (origin < min || origin > max) { intersects = false; break; }
      } else {
        const first = (min - origin) / delta, last = (max - origin) / delta;
        enter = Math.max(enter, Math.min(first, last)); leave = Math.min(leave, Math.max(first, last));
        if (enter > leave) { intersects = false; break; }
      }
    }
    if (intersects) return false;
  }
  return true;
}
/** Swept footprint clearance, including low fences that block cars but not sight. */
export function clearRouteSegment(a: Vec2, b: Vec2, world: WorldDefinition, clearance = NAVIGATION_CLEARANCE): boolean {
  return clearIndexedRouteSegment(a, b, world, worldCollisionIndex(world), clearance);
}
interface Access { id: string; gate: Vec2 }
interface Attachment { anchor: Vec2; path: Vec2[] }
const compact = (path: Vec2[]) => path.filter((p, i) => !i || !same(p, path[i - 1]));
function simplify(path: Vec2[]): Vec2[] {
  const result: Vec2[] = [];
  for (const p of compact(path)) {
    const a = result.at(-2), b = result.at(-1);
    if (a && b && Math.abs((b.x - a.x) * (p.z - b.z) - (b.z - a.z) * (p.x - b.x)) < .001
      && (b.x - a.x) * (p.x - b.x) + (b.z - a.z) * (p.z - b.z) >= 0) result.pop();
    result.push(copy(p));
  }
  return result;
}
function endpointClearance(p: Vec2, world: WorldDefinition, index: WorldCollisionIndex): number {
  const bounds = world.bounds;
  let room = Math.min(NAVIGATION_CLEARANCE + .01, p.x - bounds.minX, bounds.maxX - p.x, p.z - bounds.minZ, bounds.maxZ - p.z);
  for (const box of index.query(p.x - room, p.z - room, p.x + room, p.z + room)) {
    const dx = Math.max(0, Math.abs(p.x - box.x) - box.width / 2);
    const dz = Math.max(0, Math.abs(p.z - box.z) - box.depth / 2);
    room = Math.min(room, Math.hypot(dx, dz));
  }
  return Math.min(NAVIGATION_CLEARANCE, room - .01);
}
function drivewayAt(p: Vec2, world: WorldDefinition, index: WorldCollisionIndex): Access | null {
  const garage = index.byId.get('rook-venn'), westFence = index.byId.get('yard-fence-west');
  const eastFence = index.byId.get('yard-fence-east'), southFence = index.byId.get('yard-fence-south');
  if (garage && westFence && eastFence && southFence && p.x > westFence.x && p.x < eastFence.x
    && p.z > garage.z + garage.depth / 2 && p.z < southFence.z) {
    const westRoad = world.roads.vertical.filter(x => x < westFence.x).sort((a, b) => a - b).at(-1);
    if (westRoad !== undefined) return { id: 'yard', gate: { x: westRoad, z: world.locations.yard.z } };
  }
  const motel = index.byId.get('blackglass-motel'), club = index.byId.get('saint-electric'), blueHour = index.byId.get('blue-hour');
  if (motel && club && blueHour && p.x > club.x - club.width / 2 && p.x < blueHour.x + blueHour.width / 2 + 2
    && p.z > motel.z + motel.depth / 2 && p.z < club.z - club.depth / 2) {
    const eastRoad = world.roads.vertical.filter(x => x > blueHour.x + blueHour.width / 2).sort((a, b) => a - b)[0];
    if (eastRoad !== undefined) return { id: 'saint-electric', gate: { x: eastRoad, z: -47 } };
  }
  return null;
}
function orthogonalPaths(from: Vec2, to: Vec2, world: WorldDefinition, index: WorldCollisionIndex): Vec2[][] {
  const clearance = Math.min(endpointClearance(from, world, index), endpointClearance(to, world, index));
  if (clearance < .55) return [];
  return [compact([copy(from), { x: from.x, z: to.z }, copy(to)]), compact([copy(from), { x: to.x, z: from.z }, copy(to)])]
    .filter(path => path.slice(1).every((p, i) => clearIndexedRouteSegment(path[i], p, world, index, clearance)));
}
function streetAttachments(p: Vec2, world: WorldDefinition, index: WorldCollisionIndex): Attachment[] {
  const driveway = drivewayAt(p, world, index);
  if (driveway) return orthogonalPaths(p, driveway.gate, world, index).map(path => ({ anchor: driveway.gate, path }));
  const clearance = endpointClearance(p, world, index);
  if (clearance < .55) return [];
  const candidates = [...world.roads.vertical.map(x => ({ x, z: p.z })), ...world.roads.horizontal.map(z => ({ x: p.x, z }))];
  // A point already on a street must join that street, not take a shorter
  // attachment across the pavement to the next parallel road. Driveways above
  // retain their authored gates; off-road destinations still find clear access.
  const containing = candidates.filter(anchor => distance(p, anchor) + clearance <= world.roads.width / 2);
  return (containing.length ? containing : candidates)
    .filter(anchor => clearIndexedRouteSegment(p, anchor, world, index, clearance))
    .map(anchor => ({ anchor, path: compact([copy(p), anchor]) }));
}
interface Edge { to: number; path: Vec2[]; cost: number }
interface StreetGraph { signature: string; nodes: Vec2[]; edges: Edge[][] }
const streetGraphs = new WeakMap<WorldDefinition, StreetGraph>();
function graphFor(world: WorldDefinition, index: WorldCollisionIndex): StreetGraph {
  const existing = streetGraphs.get(world); if (existing?.signature === index.signature) return existing;
  const xs = [...new Set(world.roads.vertical)].sort((a, b) => a - b), zs = [...new Set(world.roads.horizontal)].sort((a, b) => a - b);
  const nodes = xs.flatMap(x => zs.map(z => ({ x, z }))), edges: Edge[][] = nodes.map(() => []);
  const connect = (a: number, b: number) => {
    if (!clearIndexedRouteSegment(nodes[a], nodes[b], world, index)) return;
    const cost = distance(nodes[a], nodes[b]);
    edges[a].push({ to: b, path: [nodes[a], nodes[b]], cost }); edges[b].push({ to: a, path: [nodes[b], nodes[a]], cost });
  };
  for (let x = 0; x < xs.length; x++) for (let z = 0; z < zs.length; z++) {
    const id = x * zs.length + z;
    if (x + 1 < xs.length) connect(id, id + zs.length);
    if (z + 1 < zs.length) connect(id, id + 1);
  }
  const graph = { signature: index.signature, nodes, edges }; streetGraphs.set(world, graph); return graph;
}

/** Build the shared road graph before the first route request or patrol dispatch. */
export function prepareStreetNavigation(world: WorldDefinition): void {
  graphFor(world, worldCollisionIndex(world));
}

/** Shared cached street graph for map guidance and responding vehicles. */
export function findStreetRoute(from: Vec2, to: Vec2, world: WorldDefinition): Vec2[] {
  const regional=routeAcrossRegion(from,to,world,(a,b)=>findCityRoute(a,b,world),(a,b)=>clearRouteSegment(a,b,world));
  if(regional)return regional;
  if (world.bounds.maxX > COUNTY_EDGE && (from.x > COUNTY_EDGE || to.x > COUNTY_EDGE)) {
    if (from.x > COUNTY_EDGE && to.x > COUNTY_EDGE) return countyRoute(from,to);
    const gateway=pt(560,-320);
    const outward=to.x>COUNTY_EDGE;
    const city=findCityRoute(outward?from:to,gateway,world);
    if (!city.length) return [];
    const route=[...city,...countyRoute(gateway,outward?to:from).slice(1)];
    return outward?route:route.reverse();
  }
  return findCityRoute(from,to,world);
}
function findCityRoute(from:Vec2,to:Vec2,world:WorldDefinition):Vec2[]{
  const index=worldCollisionIndex(world);
  if(index.byId.has('storm-flood-0')){
    const east=from.x>to.x?from:to,west=east===from?to:from;
    if(west.x<=430&&east.x>=450&&Math.min(Math.abs(west.z+320),Math.abs(east.z+320))<=12&&Math.max(Math.abs(west.z+320),Math.abs(east.z+320))<=130){
      const high=[{x:400,z:-400},{x:480,z:-400}];if(east===from)high.reverse();
      const before=findCityStreetPath(from,high[0],world,index),after=findCityStreetPath(high[1],to,world,index);
      if(before.length&&after.length&&clearIndexedRouteSegment(high[0],high[1],world,index))return simplify([...before,...after]);
    }
  }
  return findCityStreetPath(from,to,world,index);
}
function findCityStreetPath(from:Vec2,to:Vec2,world:WorldDefinition,index:WorldCollisionIndex):Vec2[]{
  if (same(from, to)) return [copy(from)];
  const fromDriveway = drivewayAt(from, world, index), toDriveway = drivewayAt(to, world, index);
  if (fromDriveway && fromDriveway.id === toDriveway?.id) {
    const local = orthogonalPaths(from, to, world, index);
    if (local.length) return local.sort((a, b) => routeDistance(a) - routeDistance(b))[0];
  }
  const starts = streetAttachments(from, world, index), ends = streetAttachments(to, world, index);
  if (!starts.length || !ends.length) return [];
  const graph = graphFor(world, index), nodes = graph.nodes.map(copy), edges = graph.edges.map(values => [...values]);
  const start = nodes.length; nodes.push(copy(from), copy(to)); edges.push([], []); const finish = start + 1;
  const connect = (a: number, b: number, path: Vec2[], both = false) => {
    if (a === b) return;
    const cost = routeDistance(path); edges[a].push({ to: b, path, cost });
    if (both) edges[b].push({ to: a, path: [...path].reverse(), cost });
  };
  const anchorIndex = (p: Vec2): number => {
    const found = nodes.findIndex((node, i) => i !== start && i !== finish && same(node, p));
    if (found >= 0) return found;
    const id = nodes.length; nodes.push(copy(p)); edges.push([]); return id;
  };
  for (const attachment of starts) connect(start, anchorIndex(attachment.anchor), attachment.path);
  for (const attachment of ends) connect(anchorIndex(attachment.anchor), finish, [...attachment.path].reverse());
  const onSameStreet = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) < .01 && world.roads.vertical.includes(a.x)
    || Math.abs(a.z - b.z) < .01 && world.roads.horizontal.includes(a.z);
  // Only endpoint anchors need new edges. Existing intersections stay cached.
  for (let i = finish + 1; i < nodes.length; i++) {
    const neighbors = new Map<string, number>();
    for (let j = 0; j < nodes.length; j++) {
      if (i === j || j === start || j === finish || !onSameStreet(nodes[i], nodes[j])) continue;
      const dx = nodes[j].x - nodes[i].x, dz = nodes[j].z - nodes[i].z;
      const direction = Math.abs(dx) < .01 ? dz < 0 ? 'north' : 'south' : dx < 0 ? 'west' : 'east';
      const previous = neighbors.get(direction);
      if (previous === undefined || distance(nodes[i], nodes[j]) < distance(nodes[i], nodes[previous])) neighbors.set(direction, j);
    }
    for (const j of neighbors.values()) if (clearIndexedRouteSegment(nodes[i], nodes[j], world, index)) connect(i, j, [nodes[i], nodes[j]], true);
  }
  const costs = nodes.map(() => Infinity), previous: ({ node: number; path: Vec2[] } | null)[] = nodes.map(() => null);
  const visited = new Set<number>(); costs[start] = 0;
  while (visited.size < nodes.length) {
    let current = -1, best = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!visited.has(i)) {
      const score = costs[i] + distance(nodes[i], to);
      if (score < best) { best = score; current = i; }
    }
    if (current < 0 || current === finish) break;
    visited.add(current);
    for (const edge of edges[current]) {
      const next = costs[current] + edge.cost;
      if (next < costs[edge.to]) { costs[edge.to] = next; previous[edge.to] = { node: current, path: edge.path }; }
    }
  }
  if (!Number.isFinite(costs[finish])) return [];
  const path: Vec2[] = []; let cursor = finish;
  while (cursor !== start) {
    const edge = previous[cursor]; if (!edge) return [];
    path.unshift(...edge.path.slice(1)); cursor = edge.node;
  }
  return simplify([copy(from), ...path]);
}
export function streetRoute(from: Vec2, to: Vec2): Vec2[] { return findStreetRoute(from, to, WORLD); }
export function routeDistance(route: Vec2[]): number { return route.slice(1).reduce((sum, p, i) => sum + distance(p, route[i]), 0); }
