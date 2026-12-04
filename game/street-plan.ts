import { addressSeed } from './urban-plan';
import { railwayAt } from './rail-network';
import { CITY_BLOCKS, WORLD } from './world';

export type StreetAxis = 'x' | 'z';
export type StreetSpan = readonly [number, number];
export interface StreetEntrance {
  readonly id: string;
  /** Travel direction of the road. `road` is its perpendicular coordinate. */
  readonly axis: StreetAxis;
  readonly road: number;
  readonly side: -1 | 1;
  readonly along: number;
  readonly width: number;
  readonly pedestrian?: boolean;
}

export const STREET_ROAD_EDGE = WORLD.roads.width / 2;
export const STREET_CURB_EDGE = STREET_ROAD_EDGE + .5;
export const STREET_PAVEMENT_EDGE = STREET_ROAD_EDGE + 3.5;

/** Subtract clipped, merged cuts without leaving zero-length or overlapping slabs. */
export function streetSpans(start: number, end: number, cuts: readonly StreetSpan[]): StreetSpan[] {
  if (!(end > start)) return [];
  const sorted = cuts.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b) && b > a && b > start && a < end)
    .map(([a, b]) => [Math.max(start, a), Math.min(end, b)] as const).sort((a, b) => a[0] - b[0]);
  const result: StreetSpan[] = [];
  let cursor = start;
  for (const [a, b] of sorted) {
    if (a > cursor + .00001) result.push([cursor, a]);
    cursor = Math.max(cursor, b);
  }
  if (cursor < end - .00001) result.push([cursor, end]);
  return result;
}

const authored: readonly StreetEntrance[] = [
  { id: 'rook-venn-gate', axis: 'z', road: -80, side: 1, along: 44, width: 15 },
  { id: 'bell-auto-bay', axis: 'x', road: 80, side: -1, along: -110, width: 13 },
  { id: 'mercer-court', axis: 'z', road: 0, side: 1, along: 45, width: 10 },
  { id: 'motel-parking', axis: 'z', road: 80, side: -1, along: -48, width: 10 },
  { id: 'freight-depot', axis: 'x', road: -80, side: -1, along: -43, width: 12 },
  { id: 'east-receiving', axis: 'z', road: 80, side: 1, along: 65, width: 11 },
  { id: 'crown-yard-gate', axis: 'z', road: 160, side: 1, along: 31, width: 11 },
  { id: 'worker-shelter-exit', axis: 'x', road: 80, side: -1, along: 214.5, width: 3.2, pedestrian: true },
  { id: 'weighbridge-entry', axis: 'z', road: -160, side: -1, along: 63.5, width: 12 },
  { id: 'quay-relay-apron', axis: 'z', road: 240, side: 1, along: -54, width: 11.2 },
];

function entranceClear(entrance: StreetEntrance): boolean {
  // Check the apron and the first four metres of the alley. An opening that
  // immediately meets a wall or a container should keep its continuous kerb.
  const inner = STREET_PAVEMENT_EDGE + 4, outer = STREET_ROAD_EDGE;
  const across = entrance.road + entrance.side * (inner + outer) / 2;
  const x = entrance.axis === 'z' ? across : entrance.along;
  const z = entrance.axis === 'x' ? across : entrance.along;
  const w = entrance.axis === 'z' ? inner - outer : entrance.width + .3;
  const d = entrance.axis === 'x' ? inner - outer : entrance.width + .3;
  // Generated furniture already follows the lanes. Authored fixtures such as
  // helipad windsocks also use street-detail, but still obstruct an apron.
  return !WORLD.obstacles.some(o => (o.kind !== 'street-detail' || !('detailKind' in o)) && Math.abs(o.x - x) < (o.width + w) / 2
    && Math.abs(o.z - z) < (o.depth + d) / 2);
}

function neighborhoodEntrances(): StreetEntrance[] {
  const result: StreetEntrance[] = [];
  for (const block of CITY_BLOCKS) {
    if (block.width < 50 || block.depth < 50 || block.x === -200 && block.z === 40) continue;
    const seed = addressSeed(block.id);
    const park = block.districtId === 'crown-hill' && !block.landmarkId && seed % 4 !== 0;
    const at = ((seed >>> 4) % 17) - 8, turn = seed % 4;
    const add = (axis: StreetAxis, edge: -1 | 1, along: number, width: number, suffix: string) => {
      const road = (axis === 'x' ? block.z : block.x) + edge * 40;
      const roads = axis === 'x' ? WORLD.roads.horizontal : WORLD.roads.vertical;
      if (!roads.includes(road)) return;
      const item: StreetEntrance = { id: `${block.id}-${suffix}`, axis, road, side: edge === 1 ? -1 : 1,
        along, width, pedestrian: park || width <= 3.2 };
      if (entranceClear(item)) result.push(item);
    };
    if (block.landmarkId) {
      for (const edge of [-1, 1] as const) {
        add('x', edge, block.x, 8, `court-x-${edge}`);
        add('z', edge, block.z, 7, `court-z-${edge}`);
      }
    } else {
      // These are the exact alleys drawn in createCity, including the one-ended
      // spur in turn 3. No independent decorative driveway RNG is introduced.
      if (turn !== 2) for (const edge of [-1, 1] as const) add('x', edge, block.x + at, park ? 2.4 : 4.8, `lane-x-${edge}`);
      if (turn === 1 || turn === 2) for (const edge of [-1, 1] as const) add('z', edge, block.z - at, park ? 2.2 : 4.8, `lane-z-${edge}`);
      if (turn === 3) add('z', 1, block.z - 8, 3.2, 'spur-east');
    }
  }
  return result;
}

export const STREET_ENTRANCES: readonly StreetEntrance[] = Object.freeze([
  ...authored, ...neighborhoodEntrances(),
].map(entrance => Object.freeze(entrance)));

/** Shared by kerbs, pavement, lamps and small utilities so a gap remains a gap. */
export function drivewayAt(x: number, z: number, margin = 0): boolean {
  return STREET_ENTRANCES.some(entrance => {
    const along = entrance.axis === 'x' ? x : z;
    const across = ((entrance.axis === 'z' ? x : z) - entrance.road) * entrance.side;
    return Math.abs(along - entrance.along) < entrance.width / 2 + margin
      && across >= STREET_ROAD_EDGE - margin && across <= STREET_PAVEMENT_EDGE + margin;
  });
}

/** A gutter casting. The long edge follows the gutter. */
export interface StreetDrain { readonly x: number; readonly z: number; readonly sideways: boolean }
type StreetWorld = Pick<typeof WORLD, 'bounds' | 'roads'>;
type StreetExclusion = (x: number, z: number, margin: number) => boolean;

/** Opposed gutter inlets beyond each junction's crossing and stop line. Their
 * 1.8 m length never leaves a grate in the pedestrian landing. */
export function streetDrains(world: StreetWorld = WORLD, excluded: StreetExclusion = () => false): StreetDrain[] {
  const drains: StreetDrain[] = [];
  const { vertical, horizontal, width } = world.roads;
  const edge = width / 2 - .54;
  for (let ix = 0; ix < vertical.length; ix++) for (let iz = 0; iz < horizontal.length; iz++) {
    const x = vertical[ix], z = horizontal[iz], sideways = (ix + iz) % 2 === 1;
    for (const side of [-1, 1]) {
      const px = x + side * (sideways ? 19.5 : edge);
      const pz = z + side * (sideways ? -edge : 19.5);
      const inside = px - 1.2 > world.bounds.minX && px + 1.2 < world.bounds.maxX
        && pz - 1.2 > world.bounds.minZ && pz + 1.2 < world.bounds.maxZ;
      if (inside && !excluded(px, pz, 1.2)) drains.push({ x: px, z: pz, sideways });
    }
  }
  return drains;
}

/** The drains the city actually draws: none in a driveway opening or the rail corridor.
 * Tyre audio uses this same list, so a clunk always has a grate under it. */
export const STREET_DRAINS: readonly StreetDrain[] = Object.freeze(
  streetDrains(WORLD, (x, z, margin) => railwayAt(x, z, margin) || drivewayAt(x, z, margin)).map(drain => Object.freeze(drain)));
