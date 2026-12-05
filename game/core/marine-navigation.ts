import { MARINE_BOUNDS, MARINE_OBSTACLES, MARINAS, type Marina } from '../marine-world';
import { rectangleContact, type Rectangle } from './vehicle-footprint';
import type { Vec2 } from './types';

const finite = (point: Vec2): boolean => Number.isFinite(point.x) && Number.isFinite(point.z);
const distance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const clamp = (value: number, low: number, high: number): number => Math.max(low, Math.min(high, value));
const margin = (clearance: number): number => Number.isFinite(clearance) ? clamp(clearance, 0, 30) : 2;

/** True only for navigable harbor water, including pier and freighter clearance. */
export function marineWaterAt(point: Vec2, clearance = 0): boolean {
  if (!finite(point)) return false;
  const pad = margin(clearance), bounds = MARINE_BOUNDS;
  if (point.x < bounds.minX + pad || point.x > bounds.maxX - pad
    || point.z < bounds.minZ + pad || point.z > bounds.maxZ - pad) return false;
  return MARINE_OBSTACLES.every(box => Math.abs(point.x - box.x) >= box.width / 2 + pad
    || Math.abs(point.z - box.z) >= box.depth / 2 + pad);
}

/** Rotated hull clearance prevents a long bow or stern from passing through the quay. */
export function marineHullFits(hull: Rectangle, clearance = 0): boolean {
  if (!finite(hull) || !Number.isFinite(hull.heading + hull.width + hull.length) || hull.width <= 0 || hull.length <= 0) return false;
  const pad = margin(clearance), width = hull.width + pad * 2, length = hull.length + pad * 2;
  const xExtent = Math.abs(Math.cos(hull.heading)) * width / 2 + Math.abs(Math.sin(hull.heading)) * length / 2;
  const zExtent = Math.abs(Math.sin(hull.heading)) * width / 2 + Math.abs(Math.cos(hull.heading)) * length / 2;
  const bounds = MARINE_BOUNDS;
  if (hull.x - xExtent < bounds.minX || hull.x + xExtent > bounds.maxX
    || hull.z - zExtent < bounds.minZ || hull.z + zExtent > bounds.maxZ) return false;
  return MARINE_OBSTACLES.every(box => !rectangleContact({ ...hull, width, length },
    { x: box.x, z: box.z, width: box.width, length: box.depth, heading: 0 }));
}

/** A swept circle corridor, used for route planning rather than hull contact resolution. */
export function clearMarineSegment(from: Vec2, to: Vec2, clearance = 2): boolean {
  const pad = margin(clearance);
  if (!marineWaterAt(from, pad) || !marineWaterAt(to, pad)) return false;
  for (const box of MARINE_OBSTACLES) {
    let enter = 0, leave = 1, intersects = true;
    for (const [origin, delta, low, high] of [
      [from.x, to.x - from.x, box.x - box.width / 2 - pad, box.x + box.width / 2 + pad],
      [from.z, to.z - from.z, box.z - box.depth / 2 - pad, box.z + box.depth / 2 + pad],
    ]) {
      if (Math.abs(delta) < 1e-8) {
        if (origin <= low || origin >= high) { intersects = false; break; }
      } else {
        const a = (low - origin) / delta, b = (high - origin) / delta;
        enter = Math.max(enter, Math.min(a, b)); leave = Math.min(leave, Math.max(a, b));
        if (enter >= leave) { intersects = false; break; }
      }
    }
    if (intersects && leave > 0 && enter < 1) return false;
  }
  return true;
}

/** Project a police target or recovered save into water without crossing the land surface. */
export function nearestMarineWater(point: Vec2, clearance = 2): Vec2 {
  const pad = margin(clearance), bounds = MARINE_BOUNDS;
  const source = finite(point) ? point : { x: 80, z: 250 };
  const clamped = {
    x: clamp(source.x, bounds.minX + pad + .02, bounds.maxX - pad - .02),
    z: clamp(source.z, bounds.minZ + pad + .02, bounds.maxZ - pad - .02),
  };
  if (marineWaterAt(clamped, pad)) return clamped;
  const candidates: Vec2[] = [];
  for (const box of MARINE_OBSTACLES) {
    const left = box.x - box.width / 2 - pad - .04, right = box.x + box.width / 2 + pad + .04;
    const top = box.z - box.depth / 2 - pad - .04, bottom = box.z + box.depth / 2 + pad + .04;
    candidates.push({ x: left, z: clamped.z }, { x: right, z: clamped.z },
      { x: clamped.x, z: top }, { x: clamped.x, z: bottom },
      { x: left, z: top }, { x: right, z: top }, { x: left, z: bottom }, { x: right, z: bottom });
  }
  // The open channel remains valid even when a damaged save starts inside several obstacles.
  candidates.push({ x: clamped.x, z: 250 }, { x: 80, z: 250 });
  candidates.sort((a, b) => distance(source, a) - distance(source, b));
  return candidates.find(candidate => marineWaterAt(candidate, pad)) ?? { x: 80, z: 250 };
}

interface MarineGraph { points: Vec2[]; links: { to: number; cost: number }[][] }
const graphs = new Map<number, MarineGraph>();
function graphFor(clearance: number): MarineGraph {
  // Quarter-metre buckets bound cache growth while rounding up preserves clearance.
  const pad = Math.ceil(margin(clearance) * 4) / 4;
  const cached = graphs.get(pad);
  if (cached) return cached;
  const points: Vec2[] = [];
  for (const box of MARINE_OBSTACLES) {
    for (const sideX of [-1, 1]) for (const sideZ of [-1, 1]) {
      const point = { x: box.x + sideX * (box.width / 2 + pad + .15), z: box.z + sideZ * (box.depth / 2 + pad + .15) };
      if (marineWaterAt(point, pad)) points.push(point);
    }
  }
  const links: MarineGraph['links'] = points.map(() => []);
  for (let a = 0; a < points.length; a++) for (let b = a + 1; b < points.length; b++) {
    if (!clearMarineSegment(points[a], points[b], pad)) continue;
    const cost = distance(points[a], points[b]);
    links[a].push({ to: b, cost }); links[b].push({ to: a, cost });
  }
  const graph = { points, links }; graphs.set(pad, graph); return graph;
}

/** Visibility-graph routing around physical wharves; no direct steering through land. */
export function findMarineRoute(from: Vec2, to: Vec2, clearance = 2): Vec2[] {
  const pad = Math.ceil(margin(clearance) * 4) / 4;
  const start = nearestMarineWater(from, pad), end = nearestMarineWater(to, pad);
  if (distance(start, end) < .05) return [start];
  if (clearMarineSegment(start, end, pad)) return [start, end];
  const graph = graphFor(pad), size = graph.points.length;
  const points = [...graph.points, start, end], startId = size, endId = size + 1;
  const links = graph.links.map(list => [...list]); links.push([], []);
  for (let index = 0; index < size; index++) for (const endpoint of [startId, endId]) {
    if (!clearMarineSegment(points[index], points[endpoint], pad)) continue;
    const cost = distance(points[index], points[endpoint]);
    links[index].push({ to: endpoint, cost }); links[endpoint].push({ to: index, cost });
  }
  const costs = new Array<number>(points.length).fill(Infinity), previous = new Array<number>(points.length).fill(-1);
  const visited = new Set<number>(); costs[startId] = 0;
  while (visited.size < points.length) {
    let node = -1, best = Infinity;
    for (let index = 0; index < points.length; index++) {
      if (!visited.has(index) && costs[index] < best) { node = index; best = costs[index]; }
    }
    if (node < 0 || node === endId) break;
    visited.add(node);
    for (const link of links[node]) {
      const next = costs[node] + link.cost;
      if (next >= costs[link.to]) continue;
      costs[link.to] = next; previous[link.to] = node;
    }
  }
  if (!Number.isFinite(costs[endId])) return [start];
  const path: Vec2[] = [];
  for (let index = endId; index >= 0; index = previous[index]) path.push({ ...points[index] });
  return path.reverse();
}

export function nearestMarina(point: Vec2): Marina {
  return MARINAS.reduce((best, dock) => distance(point, dock.berth) < distance(point, best.berth) ? dock : best, MARINAS[0]);
}

/** Access prompts use mainland points; a boat's mooring prompt uses the water-side berth. */
export function marineDockAt(point: Vec2, radius = 8, side: 'access' | 'berth' = 'berth'): Marina | undefined {
  let result: Marina | undefined, nearest = Math.max(0, radius);
  for (const dock of MARINAS) {
    const gap = distance(point, dock[side]);
    if (gap <= nearest) { nearest = gap; result = dock; }
  }
  return result;
}
