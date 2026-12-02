/** Shared rail geography. The render pass and the parcel/kerb plan use the same
 * right of way, so rails cannot stop at a street or disappear into a building. */
export interface RailPoint { readonly x: number; readonly z: number }
export interface RailPath { readonly id: string; readonly points: readonly RailPoint[] }
export interface RailCrossing extends RailPoint { readonly id: string; readonly axis: 'x' | 'z' }
export interface RailTerminal extends RailPoint { readonly id: string; readonly axis: 'x' | 'z'; readonly inward: 1 | -1 }

export const RAIL_GAUGE = 2.6;
export const RAIL_CLEARANCE_HALF = 3;
export const RAIL_HEAD_TOP = .176;
export const RAIL_ROAD_HEAD_TOP = .080;
export const RAIL_CROSSING_PANEL_HALF_WIDTH = 2.65;
export const RAIL_CROSSING_SHOULDER_LENGTH = 5;
export const RAIL_CROSSING_SHOULDER_STEP = .5;
export const RAIL_CROSSING_PANEL_HEAD_GAP = .012;

/** Sample at each shoulder section's midpoint; footway ramps use the same
 * elevation as the embedded panel they meet. */
export function railwayCrossingHeadTop(along: number, roadWidth: number): number {
  return RAIL_ROAD_HEAD_TOP + (RAIL_HEAD_TOP - RAIL_ROAD_HEAD_TOP)
    * Math.max(0, Math.min(1, (Math.abs(along) - roadWidth / 2) / RAIL_CROSSING_SHOULDER_LENGTH));
}

export const RAIL_SIDING_Z = [-337.5, -257.5, -177.5] as const;
const SIDING_START = 174, TURN_START = 576, TURN_RADIUS = 24, SPINE_X = 600;
const SPINE_START = -382, SPINE_END = -174;

export const RAILWAYS: readonly RailPath[] = Object.freeze([
  ...RAIL_SIDING_Z.map((z, index) => Object.freeze({
    id: `siding-${index + 1}`,
    points: Object.freeze([
      Object.freeze({ x: SIDING_START, z }),
      Object.freeze({ x: TURN_START, z }),
      ...Array.from({ length: 24 }, (_, step) => {
        const angle = (step + 1) / 24 * Math.PI / 2;
        return Object.freeze({ x: TURN_START + Math.sin(angle) * TURN_RADIUS,
          z: z - TURN_RADIUS + Math.cos(angle) * TURN_RADIUS });
      }),
    ]),
  })),
  Object.freeze({ id: 'east-spine', points: Object.freeze([
    Object.freeze({ x: SPINE_X, z: SPINE_START }), Object.freeze({ x: SPINE_X, z: SPINE_END }),
  ]) }),
]);

export const RAILWAY_TERMINALS: readonly RailTerminal[] = Object.freeze([
  ...RAIL_SIDING_Z.map((z, index) => Object.freeze({ id: `railway-buffer-${index + 1}`, x: SIDING_START, z, axis: 'x' as const, inward: 1 as const })),
  Object.freeze({ id: 'railway-buffer-north', x: SPINE_X, z: SPINE_START, axis: 'z' as const, inward: 1 as const }),
  Object.freeze({ id: 'railway-buffer-south', x: SPINE_X, z: SPINE_END, axis: 'z' as const, inward: -1 as const }),
]);

function segmentDistance(x: number, z: number, a: RailPoint, b: RailPoint): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
  return Math.hypot(x - a.x - t * dx, z - a.z - t * dz);
}

export function railwayDistance(x: number, z: number): number {
  let nearest = Infinity;
  for (const path of RAILWAYS) for (let i = 1; i < path.points.length; i++) {
    nearest = Math.min(nearest, segmentDistance(x, z, path.points[i - 1], path.points[i]));
  }
  return nearest;
}

/** Padding can include half the length of a kerb or paint segment being placed. */
export function railwayAt(x: number, z: number, padding = 0): boolean {
  return railwayDistance(x, z) <= RAIL_CLEARANCE_HALF + padding;
}

export function railwayCrossings(roads: { vertical: readonly number[]; horizontal: readonly number[]; width: number }): RailCrossing[] {
  return [
    ...RAIL_SIDING_Z.flatMap((z, line) => roads.vertical
      .filter(x => x - roads.width / 2 > SIDING_START && x + roads.width / 2 < TURN_START)
      .map(x => ({ id: `crossing-${line + 1}-${x}`, x, z, axis: 'x' as const }))),
    ...roads.horizontal.filter(z => z - roads.width / 2 > SPINE_START && z + roads.width / 2 < SPINE_END)
      .map(z => ({ id: `crossing-spine-${z}`, x: SPINE_X, z, axis: 'z' as const })),
  ];
}

/** Keep occupied parcels and their canopies back from the railway. The eastern
 * edge parcels also leave room for the connecting spine and curved turnouts. */
export function railwayLotLimits(x: number, z: number): { maxX?: number; maxZ: number } | undefined {
  if (x < 170 || x > 610 || !RAIL_SIDING_Z.some(track => Math.abs(track - z - 22.5) < .001)) return;
  return x > 560 ? { maxX: 593, maxZ: z + 9.5 } : { maxZ: z + 17 };
}
