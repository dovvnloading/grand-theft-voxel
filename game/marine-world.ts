import { regionalAccess } from './regions/world';
import { CITY_BOUNDS } from './city-content';
import type { Collider, Vec2, ViewBounds, WorldDefinition } from './core/types';

/** The harbor is its own travel surface. Road bounds and campaign gates stay on land. */
export const MARINE_WATER_LEVEL = -1.25;
export const MARINE_BOUNDS: Readonly<ViewBounds> = Object.freeze({
  minX: CITY_BOUNDS.minX + 20, maxX: CITY_BOUNDS.maxX - 20,
  minZ: CITY_BOUNDS.maxZ + 2.2, maxZ: 700,
});

/** These are the existing timber piers rendered by createCity. */
export const MARINE_PIERS: readonly number[] = Object.freeze([-360, -280, -83, 5, 93, 238, 360, 440, 540]);
export const MARINE_OBSTACLES: readonly Readonly<Collider>[] = Object.freeze([
  ...MARINE_PIERS.map((x, index) => Object.freeze({
    id: `marine-pier-${index}`, x, z: 131, width: 15.5, depth: 38.6, height: 4.8,
  })),
  // The freighter's stepped bow extends beyond its main rectangular hull.
  Object.freeze({ id: 'marine-freighter', x: -37.2, z: 169, width: 64.8, depth: 16.3, height: 13 }),
]);

export type MarinaKind = 'fishing' | 'leisure' | 'personal' | 'work' | 'rescue' | 'police';
export interface Marina {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly kind: MarinaKind;
  readonly modelId: string;
  /** Safe mainland access; the intervening pier is a boarding transition. */
  readonly access: Readonly<Vec2>;
  /** Berth beside the pier, never through it. */
  readonly berth: Readonly<Vec2>;
  readonly heading: number;
  readonly color: number;
}

const marina = (id: string, name: string, description: string, kind: MarinaKind,
  modelId: string, pierX: number, side: number, color: number): Marina => Object.freeze({
  id, name, description, kind, modelId,
  access: Object.freeze({ x: pierX, z: 108.5 }),
  berth: Object.freeze({ x: pierX + side * 12.3, z: 125 }),
  heading: Math.PI, color,
});

/** Legible access points put the whole fleet within reach from the existing quay. */
export const MARINAS: readonly Marina[] = Object.freeze([
  marina('south-ferry', 'South Ferry Landing', 'Day boats and water taxis beside the ferry terminal.', 'leisure', 'skipper-cruiser', -360, -1, 0xdfc39b),
  marina('netters-steps', 'Netters’ Steps', 'Working skiffs, bait buckets, and a tide board worn smooth.', 'fishing', 'pelican-skiff', -280, 1, 0x639c91),
  marina('breakwater-slip', 'Breakwater Slip', 'A public slip within walking distance of Rook & Venn.', 'personal', 'needle-jetski', -83, -1, 0xe9b660),
  marina('blue-hour-marina', 'Blue Hour Marina', 'Fast pleasure craft and a clear run out into the bay.', 'leisure', 'mako-runabout', 93, 1, 0x83b7cc),
  marina('lifeboat-station', 'East Quay Lifeboat Station', 'A rescue launch beside the working channel.', 'rescue', 'beacon-rescue', 238, -1, 0xe4aa64),
  marina('brine-service', 'Brine Service Dock', 'Pilots and workboats keep the east harbor moving.', 'work', 'breakwater-tug', 440, -1, 0xbfa071),
  marina('harbor-patrol', 'Harbor Patrol', 'Marine officers patrol the same water as everyone else.', 'police', 'vesper-police-boat', 540, 1, 0x93abb8),
]);

export interface MarineRoute {
  readonly id: string;
  readonly name: string;
  readonly points: readonly Readonly<Vec2>[];
  readonly speedFactor: number;
}
const route = (id: string, name: string, speedFactor: number, coordinates: readonly (readonly [number, number])[]): MarineRoute => Object.freeze({
  id, name, speedFactor, points: Object.freeze(coordinates.map(([x, z]) => Object.freeze({ x, z }))),
});

/** Separate circuits keep fast leisure traffic out of the low-speed working channel. */
export const MARINE_ROUTES: readonly MarineRoute[] = Object.freeze([
  route('inner-harbor', 'Inner harbor passage', .42, [[-398, 211], [-300, 193], [-140, 196], [48, 207], [219, 192], [395, 201], [559, 220], [481, 263], [289, 254], [87, 267], [-127, 257], [-326, 266]]),
  route('netters', 'West fishing ground', .36, [[-385, 293], [-306, 309], [-218, 347], [-148, 385], [-181, 430], [-295, 413], [-384, 372]]),
  route('breakwater-run', 'Breakwater run', .74, [[-347, 474], [-210, 517], [12, 532], [244, 510], [465, 446], [527, 367], [420, 321], [219, 347], [-23, 351], [-263, 385]]),
  route('outer-bay', 'Outer bay circuit', .68, [[-366, 585], [-211, 641], [34, 653], [292, 630], [516, 564], [547, 487], [376, 534], [128, 579], [-125, 568]]),
  route('pilot-channel', 'East pilot channel', .44, [[209, 220], [353, 223], [509, 258], [550, 320], [472, 371], [333, 343], [184, 294]]),
]);

export interface MarineBuoy extends Vec2 { readonly id: string; readonly kind: 'port' | 'starboard' | 'limit'; readonly phase: number }
export const MARINE_BUOYS: readonly MarineBuoy[] = Object.freeze([
  ...[-380, -200, 20, 240, 450, 565].flatMap((x, index) => [
    { id: `channel-port-${index}`, x, z: 181 + (index % 2) * 8, kind: 'port' as const, phase: index * .6 },
    { id: `channel-starboard-${index}`, x, z: 282 + (index % 2) * 8, kind: 'starboard' as const, phase: index * .6 + .3 },
  ]),
  ...[-400, -240, -80, 80, 240, 400, 570].map((x, index) => ({ id: `bay-limit-${index}`, x, z: 682, kind: 'limit' as const, phase: index * .4 })),
].map(item => Object.freeze(item)));

/** Authored test worlds and Saltwind Cay do not inherit the city harbor by accident. */
export function supportsMarineWorld(world: WorldDefinition): boolean {
  const bounds = (regionalAccess(world)?.base ?? world).bounds;
  return bounds.minX === CITY_BOUNDS.minX && bounds.minZ === CITY_BOUNDS.minZ
    && bounds.maxZ === CITY_BOUNDS.maxZ && bounds.maxX >= CITY_BOUNDS.maxX;
}

export function marinePlace(point: Vec2): string {
  if (point.z > 460) return 'Vesper Bay · Outer Water';
  if (point.z > 290) return 'Vesper Bay · Open Water';
  if (point.x > 300) return 'Breakwater · Pilot Channel';
  if (point.x < -160) return 'Breakwater · Netters’ Reach';
  return 'Breakwater · Inner Harbor';
}
