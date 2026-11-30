import { WORLD, type WorldPoint } from './world';

const distance = (a: WorldPoint, b: WorldPoint) => Math.hypot(a.x - b.x, a.z - b.z);
const same = (a: WorldPoint, b: WorldPoint) => distance(a, b) < .01;

/** A small Dijkstra route over the authored street graph, also used by the map. */
export function streetRoute(from: WorldPoint, to: WorldPoint): WorldPoint[] {
  const roads = WORLD.roads;
  const anchor = (p: WorldPoint): WorldPoint => {
    if (p.x > -70 && p.x < -11 && p.z > 29 && p.z < 68) return { x: -80, z: p.z };
    if (p.x > 11 && p.x < 72 && p.z > -58 && p.z < -38) return { x: 80, z: p.z };
    let best = { x: roads.vertical[0], z: p.z };
    for (const x of roads.vertical) if (Math.abs(x - p.x) < distance(p, best)) best = { x, z: p.z };
    for (const z of roads.horizontal) if (Math.abs(z - p.z) < distance(p, best)) best = { x: p.x, z };
    return best;
  };
  const start = anchor(from), end = anchor(to);
  const nodes = [start, end, ...roads.vertical.flatMap(x => roads.horizontal.map(z => ({ x, z })))];
  const costs = nodes.map(() => Infinity), prev = nodes.map(() => -1), visited = new Set<number>();
  costs[0] = 0;
  while (visited.size < nodes.length) {
    let current = -1;
    for (let i = 0; i < nodes.length; i++) if (!visited.has(i) && (current < 0 || costs[i] < costs[current])) current = i;
    if (current < 0 || !Number.isFinite(costs[current]) || current === 1) break;
    visited.add(current);
    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[current], b = nodes[i];
      const connected = (Math.abs(a.x - b.x) < .01 && roads.vertical.includes(a.x)) || (Math.abs(a.z - b.z) < .01 && roads.horizontal.includes(a.z)) || same(a, b);
      if (!connected || visited.has(i)) continue;
      const next = costs[current] + distance(a, b);
      if (next < costs[i]) { costs[i] = next; prev[i] = current; }
    }
  }
  const path: WorldPoint[] = [to];
  let cursor = 1, guard = 0;
  while (cursor !== -1 && guard++ < 30) { path.unshift(nodes[cursor]); cursor = prev[cursor]; }
  path.unshift(from);
  return path.filter((p, i) => !i || !same(p, path[i - 1]));
}

export function routeDistance(route: WorldPoint[]): number {
  return route.slice(1).reduce((sum, p, i) => sum + distance(p, route[i]), 0);
}
