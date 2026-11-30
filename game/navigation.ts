import { WORLD } from './world';
import type { Vec2, WorldDefinition } from './core/types';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const same = (a: Vec2, b: Vec2) => distance(a, b) < .01;
const copy = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
/** Covers the widest vehicle's half-width, with a small lateral margin. */
export const NAVIGATION_CLEARANCE = 1.25;

/** Swept footprint clearance, including low fences that block cars but not sight. */
export function clearRouteSegment(a: Vec2, b: Vec2, world: WorldDefinition, clearance = NAVIGATION_CLEARANCE): boolean {
  const bounds = world.bounds;
  for (const p of [a, b]) if (p.x < bounds.minX + clearance || p.x > bounds.maxX - clearance
    || p.z < bounds.minZ + clearance || p.z > bounds.maxZ - clearance) return false;
  for (const box of world.obstacles) {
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

interface Access { id: string; gate: Vec2 }
interface Attachment { anchor: Vec2; path: Vec2[] }
const compact = (path: Vec2[]) => path.filter((p, i) => !i || !same(p, path[i - 1]));

function endpointClearance(p: Vec2, world: WorldDefinition): number {
  const bounds = world.bounds;
  let room = Math.min(p.x - bounds.minX, bounds.maxX - p.x, p.z - bounds.minZ, bounds.maxZ - p.z);
  for (const box of world.obstacles) {
    const dx = Math.max(0, Math.abs(p.x - box.x) - box.width / 2);
    const dz = Math.max(0, Math.abs(p.z - box.z) - box.depth / 2);
    room = Math.min(room, Math.hypot(dx, dz));
  }
  // Mara can stand 0.6 m from a wall, and a stopped car can rest closer than
  // the navigation margin. Relax only their street attachment; graph edges
  // keep full clearance, and an endpoint inside a footprint has no route.
  return Math.min(NAVIGATION_CLEARANCE, room - .01);
}

/** Entrances use the same authored footprints as collision, rather than a nearest-road guess. */
function drivewayAt(p: Vec2, world: WorldDefinition): Access | null {
  const footprint = (id: string) => world.obstacles.find(box => box.id === id);
  const garage = footprint('rook-venn'), westFence = footprint('yard-fence-west');
  const eastFence = footprint('yard-fence-east'), southFence = footprint('yard-fence-south');
  if (garage && westFence && eastFence && southFence && p.x > westFence.x && p.x < eastFence.x
    && p.z > garage.z + garage.depth / 2 && p.z < southFence.z) {
    const westRoad = world.roads.vertical.filter(x => x < westFence.x).at(-1);
    if (westRoad !== undefined) return { id: 'yard', gate: { x: westRoad, z: world.locations.yard.z } };
  }
  const motel = footprint('blackglass-motel'), club = footprint('saint-electric'), blueHour = footprint('blue-hour');
  if (motel && club && blueHour && p.x > club.x - club.width / 2 && p.x < blueHour.x + blueHour.width / 2 + 2
    && p.z > motel.z + motel.depth / 2 && p.z < club.z - club.depth / 2) {
    const eastRoad = world.roads.vertical.find(x => x > blueHour.x + blueHour.width / 2);
    if (eastRoad !== undefined) return { id: 'crown', gate: { x: eastRoad, z: world.locations.target.z } };
  }
  return null;
}

function orthogonalPaths(from: Vec2, to: Vec2, world: WorldDefinition): Vec2[][] {
  const clearance = Math.min(endpointClearance(from, world), endpointClearance(to, world));
  if (clearance < .55) return [];
  return [
    compact([copy(from), { x: from.x, z: to.z }, copy(to)]),
    compact([copy(from), { x: to.x, z: from.z }, copy(to)]),
  ].filter(path => path.slice(1).every((p, i) => clearRouteSegment(path[i], p, world, clearance)));
}

function streetAttachments(p: Vec2, world: WorldDefinition): Attachment[] {
  const driveway = drivewayAt(p, world);
  if (driveway) return orthogonalPaths(p, driveway.gate, world).map(path => ({ anchor: driveway.gate, path }));
  const clearance = endpointClearance(p, world);
  if (clearance < .55) return [];
  const candidates = [
    ...world.roads.vertical.map(x => ({ x, z: p.z })),
    ...world.roads.horizontal.map(z => ({ x: p.x, z })),
  ];
  return candidates.filter(anchor => clearRouteSegment(p, anchor, world, clearance)).map(anchor => ({ anchor, path: compact([copy(p), anchor]) }));
}

/** Shared street/driveway graph for map guidance and the actual responding vehicles. */
export function findStreetRoute(from: Vec2, to: Vec2, world: WorldDefinition): Vec2[] {
  if (same(from, to)) return [copy(from)];
  const fromDriveway = drivewayAt(from, world), toDriveway = drivewayAt(to, world);
  if (fromDriveway && fromDriveway.id === toDriveway?.id) {
    const local = orthogonalPaths(from, to, world);
    if (local.length) return local.sort((a, b) => routeDistance(a) - routeDistance(b))[0];
  }
  const starts = streetAttachments(from, world), ends = streetAttachments(to, world);
  if (!starts.length || !ends.length) return [];
  const nodes = [copy(from), copy(to), ...world.roads.vertical.flatMap(x => world.roads.horizontal.map(z => ({ x, z })))];
  const indexOf = (p: Vec2) => {
    const existing = nodes.findIndex(node => same(node, p));
    if (existing >= 0) return existing;
    nodes.push(copy(p)); return nodes.length - 1;
  };
  const attachments = [
    ...starts.map(item => ({ from: 0, to: indexOf(item.anchor), path: item.path })),
    ...ends.map(item => ({ from: indexOf(item.anchor), to: 1, path: [...item.path].reverse() })),
  ];
  interface Edge { to: number; path: Vec2[]; cost: number }
  const edges: Edge[][] = nodes.map(() => []);
  const connect = (a: number, b: number, path: Vec2[]) => {
    if (a !== b) edges[a].push({ to: b, path, cost: routeDistance(path) });
  };
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) {
    const a = nodes[i], b = nodes[j];
    const onRoad = (Math.abs(a.x - b.x) < .01 && world.roads.vertical.includes(a.x))
      || (Math.abs(a.z - b.z) < .01 && world.roads.horizontal.includes(a.z));
    if ((onRoad || same(a, b)) && clearRouteSegment(a, b, world)) {
      connect(i, j, [a, b]); connect(j, i, [b, a]);
    }
  }
  for (const attachment of attachments) connect(attachment.from, attachment.to, attachment.path);
  const costs = nodes.map(() => Infinity), previous: ({ node: number; path: Vec2[] } | null)[] = nodes.map(() => null);
  const visited = new Set<number>(); costs[0] = 0;
  while (visited.size < nodes.length) {
    let current = -1;
    for (let i = 0; i < nodes.length; i++) if (!visited.has(i) && (current < 0 || costs[i] < costs[current])) current = i;
    if (current < 0 || !Number.isFinite(costs[current]) || current === 1) break;
    visited.add(current);
    for (const edge of edges[current]) {
      const next = costs[current] + edge.cost;
      if (next < costs[edge.to]) { costs[edge.to] = next; previous[edge.to] = { node: current, path: edge.path }; }
    }
  }
  if (!Number.isFinite(costs[1])) return [];
  const path: Vec2[] = []; let cursor = 1;
  while (cursor !== 0) {
    const edge = previous[cursor]; if (!edge) return [];
    path.unshift(...edge.path.slice(1)); cursor = edge.node;
  }
  return compact([copy(from), ...path]);
}

export function streetRoute(from: Vec2, to: Vec2): Vec2[] { return findStreetRoute(from, to, WORLD); }

export function routeDistance(route: Vec2[]): number {
  return route.slice(1).reduce((sum, p, i) => sum + distance(p, route[i]), 0);
}
