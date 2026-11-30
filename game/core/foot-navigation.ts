import { M03_ENCOUNTER } from '../m03-content';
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
export function clearFootSegment(a: Vec2, b: Vec2, world: WorldDefinition, radius = FOOT_RADIUS - .02): boolean {
  const bounds = world.bounds;
  for (const p of [a, b]) if (p.x < bounds.minX + radius || p.x > bounds.maxX - radius || p.z < bounds.minZ + radius || p.z > bounds.maxZ - radius) return false;
  return !world.obstacles.some(box => hitsBox(a, b, box, radius));
}
export function actorLineOfSight(a: Vec2, b: Vec2, world: WorldDefinition): boolean {
  return !world.obstacles.some(box => box.height >= 1.6 && hitsBox(a, b, box, 0));
}
interface Graph { signature: string; nodes: Vec2[]; edges: { to: number; cost: number }[][] }
const graphs = new WeakMap<WorldDefinition, Graph>();
function graphFor(world: WorldDefinition): Graph {
  const signature = [world.bounds.minX, world.bounds.maxX, world.bounds.minZ, world.bounds.maxZ,
    ...world.obstacles.flatMap(box => [box.x, box.z, box.width, box.depth])].join(',');
  const existing = graphs.get(world); if (existing?.signature === signature) return existing;
  const candidates: Vec2[] = M03_ENCOUNTER.footNodes.map(p => ({ ...p }));
  for (const box of world.obstacles) for (const x of [-1, 1]) for (const z of [-1, 1]) candidates.push({
    x: box.x + x * (box.width / 2 + FOOT_RADIUS + .08), z: box.z + z * (box.depth / 2 + FOOT_RADIUS + .08),
  });
  const nodes = candidates.filter((p, index) => clearFootSegment(p, p, world) && candidates.findIndex(other => distance(p, other) < .05) === index);
  const edges: Graph['edges'] = nodes.map(() => []);
  for (let i = 0; i < nodes.length; i++) for (let j = i + 1; j < nodes.length; j++) if (clearFootSegment(nodes[i], nodes[j], world)) {
    const cost = distance(nodes[i], nodes[j]); edges[i].push({ to: j, cost }); edges[j].push({ to: i, cost });
  }
  const graph = { signature, nodes, edges }; graphs.set(world, graph); return graph;
}
/** Pedestrian visibility routing; an obstructed destination never becomes a through-wall line. */
export function findFootRoute(from: Vec2, to: Vec2, world: WorldDefinition): Vec2[] {
  if (!clearFootSegment(from, from, world) || !clearFootSegment(to, to, world)) return [];
  if (clearFootSegment(from, to, world)) return [{ ...from }, { ...to }];
  const graph = graphFor(world), nodes = [...graph.nodes, { ...from }, { ...to }];
  const start = nodes.length - 2, finish = nodes.length - 1;
  const costs = nodes.map(() => Infinity), previous = nodes.map(() => -1), visited = new Set<number>();
  const startLinks = graph.nodes.flatMap((point, i) => clearFootSegment(from, point, world) ? [{ to: i, cost: distance(from, point) }] : []);
  const finishLinks = graph.nodes.map(point => clearFootSegment(point, to, world));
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
