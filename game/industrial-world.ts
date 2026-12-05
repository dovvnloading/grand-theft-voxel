import type { Collider, WorldPoint } from './world';

/** Work positions sit on the open apron, outside the original story yards and rail clearances. */
export const INDUSTRIAL_POINTS = {
  brineBoard: { x: 428, z: 67 },
  brineConsole: { x: 426, z: 66 },
  brineMaintenance: { x: 451, z: 65 },
  brineManifest: { x: 446, z: 65 },
  brineBody: { x: 456, z: 50 },
  freightManifest: { x: 350, z: -344 },
  freightHandoff: { x: 367, z: -345 },
  freightEscape: { x: 350, z: -329 },
  scrapLedger: { x: 520, z: -187 },
  scrapGate: { x: 520, z: -171 },
  unionHandoff: { x: 200, z: -251 },
} as const satisfies Record<string, WorldPoint>;

export const INDUSTRIAL_SITES = {
  brine: { id: 'brine', name: 'Brine Working Apron', district: 'breakwater', position: INDUSTRIAL_POINTS.brineBoard, board: INDUSTRIAL_POINTS.brineBoard },
  freight: { id: 'freight', name: 'Bonded Freight Receiving', district: 'switchyard', position: INDUSTRIAL_POINTS.freightManifest, board: INDUSTRIAL_POINTS.freightManifest },
  scrapworks: { id: 'scrapworks', name: 'Quinn Reclamation Yard', district: 'switchyard', position: INDUSTRIAL_POINTS.scrapGate, board: INDUSTRIAL_POINTS.scrapGate },
  union: { id: 'union', name: 'Union Service Lane', district: 'switchyard', position: INDUSTRIAL_POINTS.unionHandoff, board: INDUSTRIAL_POINTS.unionHandoff },
} as const;

/** Crane height is the hook's height above the yard; the load bottom is separately simulated. */
export const INDUSTRIAL_CRANE = {
  id: 'brine-gantry', siteId: 'brine', console: INDUSTRIAL_POINTS.brineConsole,
  bounds: { minX: 427, maxX: 453, minZ: 44, maxZ: 60 },
  pickup: { x: 431, z: 48 }, drop: { x: 449, z: 56 },
  minHeight: .35, maxHeight: 8, railHeight: 10.4,
  columns: [{ x: 424, z: 42 }, { x: 456, z: 42 }, { x: 424, z: 62 }, { x: 456, z: 62 }],
} as const;

/** Every new ground-level solid is paired with its rendered footprint. Overhead rails are open below. */
export const INDUSTRIAL_OBSTACLES: readonly Collider[] = [
  ...INDUSTRIAL_CRANE.columns.map((at, index) => ({
    id: `industrial-gantry-foot-${index}`, ...at, width: 1.8, depth: 1.8, height: INDUSTRIAL_CRANE.railHeight,
    kind: 'street-detail' as const,
  })),
  { id: 'industrial-console', x: 426, z: 64.3, width: 1.2, depth: .7, height: 1.56, kind: 'street-detail' },
  { id: 'industrial-brine-board', x: 428, z: 64.9, width: 2.4, depth: .3, height: 2.2, kind: 'street-detail' },
  { id: 'industrial-brine-manifest-desk', x: 446, z: 62.7, width: 2.8, depth: 1.2, height: 1.15, kind: 'street-detail' },
  { id: 'industrial-brine-sling-rack', x: 451, z: 62.7, width: 2.8, depth: .8, height: 2.55, kind: 'street-detail' },
  { id: 'industrial-brine-gas-cage', x: 416, z: 66, width: 5.3, depth: 3.6, height: 2.65, kind: 'street-detail' },
  { id: 'industrial-brine-weld-bench', x: 451, z: 40.2, width: 3.4, depth: 2, height: 1.15, kind: 'street-detail' },
  { id: 'industrial-freight-dispatch', x: 375.5, z: -347.5, width: 4, depth: 3.8, height: 3.2, kind: 'street-detail' },
  { id: 'industrial-freight-clock', x: 350, z: -347, width: 1.1, depth: .5, height: 2, kind: 'street-detail' },
  { id: 'industrial-scrap-press', x: 520, z: -199, width: 8, depth: 4.2, height: 4.6, kind: 'street-detail' },
  { id: 'industrial-scrap-desk', x: 520, z: -190.3, width: 3, depth: 1.2, height: 1.15, kind: 'street-detail' },
];
