import { WORLD } from '../world';
import { sidewalkFixtures } from '../sidewalk-fixtures';
import { M03_ENCOUNTER } from '../m03-content';
import { clearIndexedRouteSegment, findStreetRoute, routeDistance, worldCollisionIndex, type WorldCollisionIndex } from '../navigation';
import type { Collider, Vec2, WorldDefinition } from './types';

export const FOOT_RADIUS = .6;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
function hitsBox(a: Vec2, b: Vec2, box: Collider, padding: number): boolean {
  let near = 0, far = 1;
  const dx = b.x - a.x, dz = b.z - a.z;
  const minX = box.x - box.width / 2 - padding, maxX = box.x + box.width / 2 + padding;
  const minZ = box.z - box.depth / 2 - padding, maxZ = box.z + box.depth / 2 + padding;
  if (Math.abs(dx) < 1e-9) { if (a.x < minX || a.x > maxX) return false; }
  else { const first = (minX - a.x) / dx, last = (maxX - a.x) / dx; near = Math.max(near, Math.min(first, last)); far = Math.min(far, Math.max(first, last)); }
  if (near > far) return false;
  if (Math.abs(dz) < 1e-9) { if (a.z < minZ || a.z > maxZ) return false; }
  else { const first = (minZ - a.z) / dz, last = (maxZ - a.z) / dz; near = Math.max(near, Math.min(first, last)); far = Math.min(far, Math.max(first, last)); }
  return near <= far;
}
let cityFootIndex: WorldCollisionIndex | undefined;
function footIndex(world: WorldDefinition) {
  if (world !== WORLD) return worldCollisionIndex(world);
  if (!cityFootIndex) {
    const obstacles = [...world.obstacles, ...sidewalkFixtures(world.roads).bases];
    Object.freeze(obstacles);
    cityFootIndex = worldCollisionIndex(Object.freeze({...world, obstacles}));
  }
  return cityFootIndex;
}
export function clearFootSegment(a: Vec2, b: Vec2, world: WorldDefinition, radius = FOOT_RADIUS - .02): boolean {
  return clearIndexedRouteSegment(a, b, world, footIndex(world), radius);
}
export function actorLineOfSight(a: Vec2, b: Vec2, world: WorldDefinition): boolean {
  const index = worldCollisionIndex(world);
  return !index.query(Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z))
    .some(box => box.height >= 1.6 && hitsBox(a, b, box, 0));
}
interface Graph { nodes: Vec2[]; edges: { to: number; cost: number }[][] }
interface Cache { signature: string; regions: Map<string, Graph> }
const graphs = new WeakMap<WorldDefinition, Cache>();
function localGraph(from: Vec2, to: Vec2, world: WorldDefinition, index: WorldCollisionIndex, margin: number, radius: number): Graph {
  const minX = Math.floor((Math.min(from.x, to.x) - margin) / 80) * 80;
  const maxX = Math.ceil((Math.max(from.x, to.x) + margin) / 80) * 80;
  const minZ = Math.floor((Math.min(from.z, to.z) - margin) / 80) * 80;
  const maxZ = Math.ceil((Math.max(from.z, to.z) + margin) / 80) * 80;
  let cache = graphs.get(world);
  if (cache?.signature !== index.signature) { cache = { signature: index.signature, regions: new Map() }; graphs.set(world, cache); }
  const key = `${minX}:${minZ}:${maxX}:${maxZ}:${radius}`, existing = cache.regions.get(key);
  if (existing) return existing;
  const inside = (p: Vec2) => p.x >= minX && p.x <= maxX && p.z >= minZ && p.z <= maxZ;
  const candidates: Vec2[] = M03_ENCOUNTER.footNodes.filter(inside).map(p => ({ ...p }));
  // Local obstacle corners preserve narrow gates. The rest of the city is a
  // street backbone, not an all-pairs visibility graph over thousands of corners.
  for (const box of index.query(minX, minZ, maxX, maxZ)) for (const x of [-1, 1]) for (const z of [-1, 1]) {
    const p = { x: box.x + x * (box.width / 2 + radius + .1), z: box.z + z * (box.depth / 2 + radius + .1) };
    if (inside(p)) candidates.push(p);
  }
  for (const x of world.roads.vertical) if (x >= minX && x <= maxX) {
    for (let z = minZ; z <= maxZ; z += 40) candidates.push({ x, z });
  }
  for (const z of world.roads.horizontal) if (z >= minZ && z <= maxZ) {
    for (let x = minX; x <= maxX; x += 40) candidates.push({ x, z });
  }
  const unique = new Set<string>(), nodes: Vec2[] = [];
  const clear = (a: Vec2, b: Vec2) => clearIndexedRouteSegment(a, b, world, index, radius);
  for (const p of candidates) {
    const id = `${p.x.toFixed(3)}:${p.z.toFixed(3)}`;
    if (!unique.has(id) && clear(p, p)) { unique.add(id); nodes.push(p); }
  }
  const edges: Graph['edges'] = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const cost = distance(nodes[i], nodes[j]);
    if (cost <= 120 && clear(nodes[i], nodes[j])) { edges[i].push({ to: j, cost }); edges[j].push({ to: i, cost }); }
  }
  const graph = { nodes, edges };
  if (cache.regions.size >= 48) cache.regions.delete(cache.regions.keys().next().value!);
  cache.regions.set(key, graph); return graph;
}
function localRoute(from: Vec2, to: Vec2, world: WorldDefinition, index: WorldCollisionIndex, margin = 24, radius = FOOT_RADIUS - .02): Vec2[] {
  const clear = (a: Vec2, b: Vec2) => clearIndexedRouteSegment(a, b, world, index, radius);
  if (clear(from, to)) return [{ ...from }, { ...to }];
  const graph = localGraph(from, to, world, index, margin, radius), nodes = [...graph.nodes, { ...from }, { ...to }];
  const start = nodes.length - 2, finish = nodes.length - 1;
  const costs = nodes.map(() => Infinity), previous = nodes.map(() => -1), visited = new Set<number>();
  const startLinks = graph.nodes.flatMap((point, i) => clear(from, point) ? [{ to: i, cost: distance(from, point) }] : []);
  const finishLinks = graph.nodes.map(point => clear(point, to));
  costs[start] = 0;
  while (visited.size < nodes.length) {
    let current = -1, best = Infinity;
    for (let i = 0; i < nodes.length; i++) if (!visited.has(i)) {
      const score = costs[i] + distance(nodes[i], to); if (score < best) { current = i; best = score; }
    }
    if (current < 0) return []; if (current === finish) break; visited.add(current);
    const edges = current === start ? startLinks : graph.edges[current];
    for (const edge of edges) {
      const next = costs[current] + edge.cost;
      if (next < costs[edge.to]) { costs[edge.to] = next; previous[edge.to] = current; }
    }
    if (current < graph.nodes.length && finishLinks[current]) {
      const next = costs[current] + distance(nodes[current], to);
      if (next < costs[finish]) { costs[finish] = next; previous[finish] = current; }
    }
  }
  const path: Vec2[] = []; let cursor = finish;
  while (cursor !== -1) { path.unshift({ ...nodes[cursor] }); if (cursor === start) return path; cursor = previous[cursor]; }
  return [];
}
/** Nearby feet use cover corners; long trips join the shared city street network. */
export function findFootRoute(from: Vec2, to: Vec2, world: WorldDefinition, radius = FOOT_RADIUS - .02): Vec2[] {
  const index = footIndex(world);
  const clear = (a: Vec2, b: Vec2) => clearIndexedRouteSegment(a, b, world, index, radius);
  if (!clear(from, from) || !clear(to, to)) return [];
  if (clear(from, to)) return [{ ...from }, { ...to }];
  if (distance(from, to) <= 200) {
    const local = localRoute(from, to, world, index, 24, radius);
    if (local.length) return local;
    const wider = localRoute(from, to, world, index, 80, radius);
    if (wider.length) return wider;
  }
  const street = findStreetRoute(from, to, world);
  if (street.length && street.slice(1).every((p, i) => clear(street[i], p))) return street;
  const accesses = (p: Vec2): Vec2[][] => {
    const candidates = [...world.roads.vertical.map(x => ({ x, z: p.z })), ...world.roads.horizontal.map(z => ({ x: p.x, z }))]
      .filter(point => distance(p, point) <= 160 && clear(point, point)).sort((a, b) => distance(p, a) - distance(p, b));
    const paths: Vec2[][] = [];
    for (const anchor of candidates.slice(0, 8)) {
      const path = localRoute(p, anchor, world, index, 24, radius);
      if (path.length) paths.push(path);
      if (paths.length === 3) break;
    }
    return paths;
  };
  const starts = accesses(from), ends = accesses(to); let best: Vec2[] = [], bestCost = Infinity;
  for (const start of starts) for (const end of ends) {
    const middle = findStreetRoute(start.at(-1)!, end.at(-1)!, world);
    if (!middle.length) continue;
    const path = [...start, ...middle.slice(1), ...end.slice(0, -1).reverse()];
    const cost = routeDistance(path);
    if (cost < bestCost && path.slice(1).every((p, i) => clear(path[i], p))) { best = path; bestCost = cost; }
  }
  return best;
}
