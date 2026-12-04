import type { Collider, Vec2, ViewBounds } from './core/types';

/** One physical plan drives the holiday scene, local map, footing and save recovery. */
export const ISLAND_NAME = 'Saltwind Cay';
export const ISLAND_ENTRY = Object.freeze({ x: 0, z: 35.5 });
export const ISLAND_BOUNDS: Readonly<ViewBounds> = Object.freeze({ minX: -55, maxX: 55, minZ: -38, maxZ: 49 });
export const VACATION_POSTCARDS = ['lighthouse', 'tide-pools', 'sunset'] as const;
export type VacationPostcard = typeof VACATION_POSTCARDS[number];

/** A gently irregular shore, with a southern landing and broad west beach. */
export const ISLAND_COAST: readonly Readonly<Vec2>[] = Object.freeze(Array.from({ length: 64 }, (_, index) => {
  const angle = index / 64 * Math.PI * 2;
  const coast = 1 + .035 * Math.sin(angle * 3 + .6) + .018 * Math.cos(angle * 7);
  return Object.freeze({ x: Math.cos(angle) * 51 * coast, z: Math.sin(angle) * 34 * coast });
}));

export const ISLAND_PALMS = Object.freeze([
  { x: -8, z: 24, height: 6.6, turn: .2 }, { x: 14, z: 27, height: 7.1, turn: 2.2 },
  { x: -13, z: 17, height: 6.1, turn: 1.1 }, { x: 23, z: 16, height: 6.9, turn: .9 },
  { x: 8, z: 11, height: 7.4, turn: 2.7 }, { x: -5, z: 3, height: 6.7, turn: .4 },
  { x: -13, z: -13, height: 7.6, turn: 1.8 }, { x: -29, z: 16, height: 6.3, turn: 2.5 },
  { x: -40, z: 6, height: 6.7, turn: 1.3 }, { x: 10, z: -18, height: 7.2, turn: 2.1 },
  { x: 36, z: -4, height: 6.3, turn: .6 }, { x: -2, z: -22, height: 7.9, turn: 1.5 },
]);

const solid = (id: string, x: number, z: number, width: number, depth: number, height: number): Readonly<Collider> =>
  Object.freeze({ id: `saltwind-${id}`, x, z, width, depth, height });
export const ISLAND_SOLIDS: readonly Readonly<Collider>[] = Object.freeze([
  solid('bungalow', -22, 1, 13, 10, 4.8),
  solid('guest-bungalow', -29, -11.5, 10, 8, 4.3),
  solid('bungalow-service-unit', -15.22, -1.7, .48, 1.3, 2.4),
  solid('guest-service-unit', -23.72, -13.66, .48, 1.3, 2.4),
  solid('cafe-back', 14, 2.5, 11, 1, 3.5),
  solid('cafe-west', 8.7, 5.6, .4, 5.6, 3.5),
  solid('cafe-east', 19.3, 5.6, .4, 5.6, 3.5),
  solid('cafe-counter', 14, 6.8, 9.4, 1.4, 1.15),
  solid('lighthouse', 22, -16, 6.8, 6.8, 15.2),
  solid('lighthouse-store', 29, -17, 6.2, 6.2, 3.4),
  solid('tide-rock-a', -43, -12, 4.1, 4.4, 1.5),
  solid('tide-rock-b', -35, -22, 5, 3, 1.2),
  solid('tide-rock-c', -44, -5, 3.4, 2.8, .8),
  solid('west-seat', -20, 18.7, 3.4, 1.05, .8),
  solid('east-seat', 29, 19.2, 3.4, 1.05, .8),
  solid('cafe-table-a', 11, 13.5, 2, 1.8, 1),
  solid('cafe-table-b', 17.8, 13.5, 2, 1.8, 1),
  solid('jetty-desk', 3.5, 30.7, 2.5, 1.5, 1.3),
  solid('jetty-west-rail', -3.04, 37, .09, 18, 1.2),
  solid('jetty-east-rail', 3.04, 32.5, .09, 9, 1.2),
  solid('porch-west-rail', -25.95, 9.1, 5.3, .09, 1.2),
  solid('porch-east-rail', -18.05, 9.1, 5.3, .09, 1.2),
  solid('porch-chair-west', -26.3, 7.7, .85, 1.15, 1.1),
  solid('porch-chair-east', -17.7, 7.7, .85, 1.15, 1.1),
  solid('sunset-north-rail', 34, 6.15, 11.5, .09, 1.2),
  ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], index) =>
    solid(`sunset-post-${index}`, 34 + x * 5.1, 10 + z * 3.2, .28, .28, 3.3)),
  ...ISLAND_PALMS.map((palm, index) => solid(`palm-${index}`, palm.x, palm.z, .55, .55, palm.height)),
]);

export interface IslandAttraction extends Vec2 {
  id: 'launch' | 'bungalow' | 'cafe' | VacationPostcard;
  kind: 'return' | 'rest' | 'refresh' | 'postcard';
  name: string;
  prompt: string;
  text: string;
  postcard?: VacationPostcard;
}
export const ISLAND_ATTRACTIONS: readonly Readonly<IslandAttraction>[] = Object.freeze([
  Object.freeze({ id: 'launch', kind: 'return', name: 'Return launch', x: 0, z: 43.3,
    prompt: 'Return to Vesper Bay · crossing included',
    text: 'The launch is ready whenever you are. Your return crossing is included.' }),
  Object.freeze({ id: 'bungalow', kind: 'rest', name: 'Bungalow No. 2', x: -22, z: 8.8,
    prompt: 'Rest on the bungalow porch and save',
    text: 'A cool room, clean linen and a clock nobody has bothered to wind. Rested and saved.' }),
  Object.freeze({ id: 'cafe', kind: 'refresh', name: 'The Low Tide Café', x: 14, z: 9,
    prompt: 'Enjoy the welcome cooler · included',
    text: 'Lime, crushed ice and something from the little herb bed. The first one is on the island.' }),
  Object.freeze({ id: 'lighthouse', kind: 'postcard', postcard: 'lighthouse', name: 'Old Salt Light', x: 22, z: -10.3,
    prompt: 'Read the lighthouse plaque · collect postcard',
    text: 'OLD SALT LIGHT / 1911. The keeper lit this lantern through three storms after the power line failed. Someone still leaves fresh flowers at the door.' }),
  Object.freeze({ id: 'tide-pools', kind: 'postcard', postcard: 'tide-pools', name: 'Glasswater pools', x: -38.5, z: -14.5,
    prompt: 'Watch the tide pools · collect postcard',
    text: 'GLASSWATER POOLS. Tiny striped fish wait in yesterday’s ocean. The guide asks you to leave every shell where you found it; the postcard is yours to keep.' }),
  Object.freeze({ id: 'sunset', kind: 'postcard', postcard: 'sunset', name: 'The Long View', x: 34, z: 10,
    prompt: 'Take in the sea view · collect postcard',
    text: 'THE LONG VIEW. A guest carved “back Monday” under the rail. The last four letters have been rubbed smooth by a hundred other people’s hands.' }),
]);

function onLand(point: Vec2): boolean {
  let inside = false;
  for (let i = 0, j = ISLAND_COAST.length - 1; i < ISLAND_COAST.length; j = i++) {
    const a = ISLAND_COAST[i], b = ISLAND_COAST[j];
    if ((a.z > point.z) !== (b.z > point.z)
      && point.x < (b.x - a.x) * (point.z - a.z) / (b.z - a.z) + a.x) inside = !inside;
  }
  // The jetty connects to the sand without a gap and stays dry to its return point.
  return inside || Math.abs(point.x) <= 3.1 && point.z >= 25 && point.z <= 47;
}

/** The sea is a real boundary, and rendered trunks, walls and counters are solid. */
export function islandCanStand(point: Vec2, radius = .32): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.z) || !Number.isFinite(radius) || radius < 0) return false;
  for (const [x, z] of [[0, 0], [radius, 0], [-radius, 0], [0, radius], [0, -radius],
    [radius * .71, radius * .71], [-radius * .71, radius * .71], [radius * .71, -radius * .71], [-radius * .71, -radius * .71]]) {
    if (!onLand({ x: point.x + x, z: point.z + z })) return false;
  }
  return !ISLAND_SOLIDS.some(box => Math.abs(point.x - box.x) < box.width / 2 + radius
    && Math.abs(point.z - box.z) < box.depth / 2 + radius);
}

/** A scene revision or damaged legacy footing must never strand a holiday save. */
export function restoreIslandFooting(trip: { x: number; z: number }): void {
  if (!islandCanStand(trip)) Object.assign(trip, ISLAND_ENTRY);
}

export function islandAttractionAt(point: Vec2): Readonly<IslandAttraction> | undefined {
  let closest: Readonly<IslandAttraction> | undefined, best = 2.2;
  for (const attraction of ISLAND_ATTRACTIONS) {
    const distance = Math.hypot(point.x - attraction.x, point.z - attraction.z);
    if (distance >= best) continue;
    const steps = Math.max(1, Math.ceil(distance / .2));
    let clear = true;
    for (let step = 0; step <= steps; step++) {
      const t = step / steps;
      if (!islandCanStand({ x: point.x + (attraction.x - point.x) * t, z: point.z + (attraction.z - point.z) * t }, .035)) { clear = false; break; }
    }
    if (clear) { closest = attraction; best = distance; }
  }
  return closest;
}
