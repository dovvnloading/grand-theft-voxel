import { WORLD } from '../world';
import { districtAt, type CityDistrictId } from '../city-content';
import { addressSeed } from '../urban-plan';
import { RAILWAYS, RAIL_CROSSING_PANEL_HALF_WIDTH, RAIL_CROSSING_SHOULDER_STEP, RAIL_CROSSING_PANEL_HEAD_GAP,
  railwayAt as onRailway, railwayCrossings, railwayCrossingHeadTop } from '../rail-network';
import { STREET_CURB_EDGE, STREET_DRAINS, STREET_ENTRANCES, STREET_PAVEMENT_EDGE, STREET_ROAD_EDGE,
  streetSpans, type StreetAxis, type StreetSpan } from '../street-plan';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';
import type { CityBox } from './district-architecture';

export const ROAD_TOP = .053;
export const SIDEWALK_TOP = .18;
export const CURB_TOP = .20;
const LANDING_TOP = .075;
// At the closest junction, this ends exactly where the zebra's pavement ramp
// reaches its normal height: 17.5 m from the junction minus 4 m = 13.5 m.
const RAIL_APPROACH_END = 4;
type RailwayMask = (x: number, z: number, margin?: number) => boolean;

// Kept within a narrow value range: a repaired stone should read as a different
// casting, not a checkerboard. The finish supplies mineral grain and edge wear.
const CURB_STONE: Record<CityDistrictId, readonly number[]> = {
  'breakwater': [0x858d82, 0x8b9186, 0x838b81, 0x929589],
  'low-ward': [0x8d8e80, 0x898c7f, 0x929285, 0x858a7f],
  'switchyard': [0x818a84, 0x878e85, 0x7e8882, 0x8d9287],
  'municipal-core': [0x969b8e, 0x93998d, 0x9c9f91, 0x92988b],
  'crown-hill': [0x9b9d8b, 0xa0a18f, 0x969b88, 0x9d9f8e],
  'blackglass': [0x858c88, 0x8b908a, 0x828a85, 0x92958c],
};

// The walking field, its stretcher-course edging and the drainage concrete
// have different mineral values. Broad construction bands survive the normal
// camera; fine aggregate is supplied by their shared material finishes.
const STREET_MINERALS: Record<CityDistrictId, readonly [number, number, number]> = {
  breakwater: [0x939489, 0x676e66, 0x778076],
  'low-ward': [0x9c9587, 0x796e5f, 0x85877a],
  switchyard: [0x8a908a, 0x606d69, 0x737e76],
  'municipal-core': [0xaaa99a, 0x747f78, 0x919689],
  'crown-hill': [0xb2ad96, 0x888674, 0x999d8a],
  blackglass: [0x8b9393, 0x536168, 0x77827e],
};

function streetMinerals(axis: StreetAxis, across: number, along: number): readonly [number, number, number] {
  return STREET_MINERALS[districtAt(axis === 'x' ? along : across, axis === 'z' ? along : across)?.id ?? 'breakwater'];
}

function curbStone(axis: StreetAxis, across: number, along: number): number {
  const x = axis === 'x' ? along : across, z = axis === 'z' ? along : across;
  const palette = CURB_STONE[districtAt(x, z)?.id ?? 'breakwater'];
  return palette[addressSeed(`kerb/${axis}/${across}/${Math.floor(along / 3)}`) % palette.length];
}

/** One owner for each piece of asphalt and every corner. Cutouts are shared
 * by kerbs, gutters and pavement instead of painting a driveway over a wall. */
export function buildStreetNetwork(box: CityBox, railwayAt: RailwayMask = onRailway): void {
  const { bounds, roads } = WORLD;
  const crossings = railwayCrossings(roads);
  const curbWidth = STREET_CURB_EDGE - STREET_ROAD_EDGE;
  const walkWidth = STREET_PAVEMENT_EDGE - STREET_CURB_EDGE;
  const railPoints = RAILWAYS.flatMap(path => [...path.points]);
  const railBounds = {
    minX: Math.min(...railPoints.map(p => p.x)) - 7, maxX: Math.max(...railPoints.map(p => p.x)) + 7,
    minZ: Math.min(...railPoints.map(p => p.z)) - 7, maxZ: Math.max(...railPoints.map(p => p.z)) + 7,
  };
  const railCache = new Map<string, StreetSpan[]>();

  function alongBox(axis: StreetAxis, across: number, from: number, to: number, width: number,
    bottom: number, top: number, color: number, finish: FinishId = Finish.paint, profile?: RoofProfile): void {
    if (to - from < .00001) return;
    const center = (from + to) / 2;
    box(color, axis === 'x' ? center : across, (bottom + top) / 2, axis === 'z' ? center : across,
      axis === 'x' ? to - from : width, top - bottom, axis === 'z' ? to - from : width, 0, 0, finish, profile);
  }

  function railwayCuts(axis: StreetAxis, across: number, halfWidth: number): StreetSpan[] {
    const key = `${axis}:${across}:${halfWidth}`;
    const cached = railCache.get(key); if (cached) return cached;
    const cuts: StreetSpan[] = [];
    const minAcross = axis === 'x' ? railBounds.minZ : railBounds.minX;
    const maxAcross = axis === 'x' ? railBounds.maxZ : railBounds.maxX;
    if (across >= minAcross && across <= maxAcross) {
      const from = axis === 'x' ? railBounds.minX : railBounds.minZ;
      const to = axis === 'x' ? railBounds.maxX : railBounds.maxZ;
      let start: number | undefined;
      for (let along = from; along <= to + .5; along += .5) {
        const masked = along <= to && railwayAt(axis === 'x' ? along : across, axis === 'z' ? along : across, halfWidth + .36);
        if (masked && start === undefined) start = along - .25;
        if (!masked && start !== undefined) { cuts.push([start, along + .25]); start = undefined; }
      }
    }
    railCache.set(key, cuts); return cuts;
  }

  // Vertical carriageways own each junction. Horizontal slabs meet their edges
  // exactly; neither a height step nor coplanar duplicate asphalt remains.
  for (const road of roads.vertical) alongBox('z', road, bounds.minZ, bounds.maxZ, roads.width, ROAD_TOP - .06, ROAD_TOP, 0x33424c, Finish.asphalt);
  const junctionRoadCuts = roads.vertical.map(road => [road - STREET_ROAD_EDGE, road + STREET_ROAD_EDGE] as const);
  for (const road of roads.horizontal) for (const [from, to] of streetSpans(bounds.minX, bounds.maxX, junctionRoadCuts)) {
    alongBox('x', road, from, to, roads.width, ROAD_TOP - .06, ROAD_TOP, 0x33424c, Finish.asphalt);
  }

  for (const axis of ['z', 'x'] as const) {
    const lanes = axis === 'z' ? roads.vertical : roads.horizontal;
    const junctions = axis === 'z' ? roads.horizontal : roads.vertical;
    const start = axis === 'z' ? bounds.minZ : bounds.minX, end = axis === 'z' ? bounds.maxZ : bounds.maxX;
    for (const road of lanes) for (const side of [-1, 1] as const) {
      const entries = STREET_ENTRANCES.filter(entry => entry.axis === axis && entry.road === road && entry.side === side);
      const railCrossings = crossings.filter(crossing => axis === 'z'
        ? crossing.axis === 'x' && crossing.x === road : crossing.axis === 'z' && crossing.z === road);
      const railApproachCuts = railCrossings.map(crossing => {
        const along = axis === 'z' ? crossing.z : crossing.x;
        return [along - RAIL_APPROACH_END, along + RAIL_APPROACH_END] as const;
      });
      const entryCuts = entries.map(entry => [entry.along - entry.width / 2, entry.along + entry.width / 2] as const);
      const crossingCuts = junctions.flatMap(junction => [-1, 1].map(direction =>
        [junction + direction * 10.2 - 1.8, junction + direction * 10.2 + 1.8] as const));
      const curbAcross = road + side * (STREET_ROAD_EDGE + curbWidth / 2);
      const walkAcross = road + side * (STREET_CURB_EDGE + walkWidth / 2);
      const gutterAcross = road + side * (STREET_ROAD_EDGE - .38);
      // A restrained battered street face gives each stone a lit upper edge
      // without adding a second strip or overhanging the gutter. The back
      // remains exactly at the pavement edge; only the street face recedes.
      // These fractions also meet exactly after the signed-byte packing used
      // by CityBatch: 112/127 / 2 + 15/254 = .5.
      const curbProfile: RoofProfile = axis === 'z' ? [.88, 1, side * .06, 0] : [1, .88, 0, side * .06];
      const curbJunction = axis === 'z' ? STREET_CURB_EDGE : STREET_ROAD_EDGE;
      const curbCuts = [...junctions.map(j => [j - curbJunction, j + curbJunction] as const), ...crossingCuts, ...entryCuts,
        ...railwayCuts(axis, curbAcross, 0), ...railApproachCuts];
      const gutterCuts = [...junctions.map(j => [j - STREET_CURB_EDGE, j + STREET_CURB_EDGE] as const), ...entryCuts,
        ...railwayCuts(axis, gutterAcross, .32),
        ...STREET_DRAINS.filter(drain => drain.sideways === (axis === 'x')
          && Math.abs((axis === 'x' ? drain.z : drain.x) - gutterAcross) < .25)
          .map(drain => { const along = axis === 'x' ? drain.x : drain.z; return [along - 1.025, along + 1.025] as const; })];

      for (const [from, to] of streetSpans(start, end, gutterCuts)) {
        // Each pour is a shallow V channel. Its center reaches the asphalt
        // receiver; both edges rise 9 mm. Real inlet collars interrupt the pour
        // instead of sitting on top of an uninterrupted decorative stripe.
        const count = Math.max(1, Math.ceil((to - from) / 5.8));
        for (let pour = 0; pour < count; pour++) {
          const a = from + (to - from) * pour / count, b = from + (to - from) * (pour + 1) / count;
          const mineral = streetMinerals(axis, gutterAcross, (a + b) / 2)[2];
          for (const edge of [-1, 1]) {
            const profile: RoofProfile = axis === 'z' ? [0, 1, edge * .5, 0] : [1, 0, 0, edge * .5];
            alongBox(axis, gutterAcross + edge * .155, a + .012, b - .012, .31,
              ROAD_TOP, ROAD_TOP + .009, mineral, Finish.curb, profile);
          }
        }
      }
      for (const [from, to] of streetSpans(start, end, curbCuts)) {
        const count = Math.max(1, Math.ceil((to - from) / 3));
        for (let i = 0; i < count; i++) {
          const a = from + (to - from) * i / count, b = from + (to - from) * (i + 1) / count;
          alongBox(axis, curbAcross, a + .013, b - .013, curbWidth, ROAD_TOP, CURB_TOP,
            curbStone(axis, curbAcross, (a + b) / 2), Finish.curb, curbProfile);
        }
      }

      // Vertical pavement owns the 3-by-3 m corner. Horizontal strips stop at
      // its outside edge, so intersecting sidewalk slabs never flicker.
      const walkJunction = axis === 'z' ? STREET_CURB_EDGE : STREET_PAVEMENT_EDGE;
      const walkCuts = [...junctions.map(j => [j - walkJunction, j + walkJunction] as const), ...entryCuts,
        ...railwayCuts(axis, walkAcross, 0), ...railApproachCuts];
      for (const [from, to] of streetSpans(start, end, walkCuts)) {
        const transitionPoints = [...junctions.flatMap(j => [-13.5, -12, 12, 13.5].map(offset => j + offset)),
          ...railCrossings.flatMap(crossing => [-6.5, 6.5].map(offset => (axis === 'z' ? crossing.z : crossing.x) + offset))];
        const breaks = [from, ...transitionPoints
          .filter(value => value > from && value < to), to].sort((a, b) => a - b);
        for (let i = 1; i < breaks.length; i++) {
          const a = breaks[i - 1], b = breaks[i], middle = (a + b) / 2;
          const nearest = junctions.reduce((best, value) => Math.abs(middle - value) < Math.abs(middle - best) ? value : best, junctions[0]);
          const distance = Math.abs(middle - nearest), direction = Math.sign(middle - nearest);
          const [stone, edging] = streetMinerals(axis, walkAcross, middle);
          if (distance < 12) alongBox(axis, walkAcross, a, b, walkWidth, 0, LANDING_TOP, stone, Finish.sidewalk);
          else if (distance < 13.5) {
            alongBox(axis, walkAcross, a, b, walkWidth, 0, LANDING_TOP, stone, Finish.sidewalk);
            const ramp: RoofProfile = axis === 'x' ? [0, 1, direction * .5, 0] : [1, 0, 0, direction * .5];
            alongBox(axis, walkAcross, a, b, walkWidth, LANDING_TOP, SIDEWALK_TOP, stone, Finish.sidewalk, ramp);
          } else if (railCrossings.some(crossing => Math.abs(middle - (axis === 'z' ? crossing.z : crossing.x)) < 6.5)) {
            // A full-width concrete threshold receives each rail approach;
            // decorative edging ends before this continuous walking surface.
            alongBox(axis, walkAcross, a, b, walkWidth, 0, SIDEWALK_TOP, stone, Finish.sidewalk);
          } else {
            // Actual inset edging, not coplanar decals: all three pieces meet
            // at .18 m and own disjoint footprints. The clear walking field is
            // 2.22 m wide; ramps and corner landings retain their full surface.
            const kerbBand = .32, frontageBand = .46;
            const inner = road + side * (STREET_CURB_EDGE + kerbBand / 2);
            const outer = road + side * (STREET_PAVEMENT_EDGE - frontageBand / 2);
            const field = road + side * (STREET_CURB_EDGE + kerbBand + (walkWidth - kerbBand - frontageBand) / 2);
            alongBox(axis, inner, a, b, kerbBand, 0, SIDEWALK_TOP, edging, Finish.setts);
            alongBox(axis, field, a, b, walkWidth - kerbBand - frontageBand, 0, SIDEWALK_TOP, stone, Finish.sidewalk);
            alongBox(axis, outer, a, b, frontageBand, 0, SIDEWALK_TOP, edging, Finish.setts);
          }
        }
      }

      // Rail panels rise in half-metre bands across the road shoulder. Each
      // footway band meets its panel at the same height, then rises along the
      // walking direction to the uncut pavement. No raised sidewalk covers the
      // flangeways, and no empty ballast strip interrupts the pedestrian route.
      for (const crossing of railCrossings) {
        const along = axis === 'z' ? crossing.z : crossing.x;
        for (let near = STREET_ROAD_EDGE; near < STREET_PAVEMENT_EDGE; near += RAIL_CROSSING_SHOULDER_STEP) {
          const far = Math.min(STREET_PAVEMENT_EDGE, near + RAIL_CROSSING_SHOULDER_STEP);
          const across = road + side * (near + far) / 2;
          const panelTop = railwayCrossingHeadTop((near + far) / 2, roads.width) - RAIL_CROSSING_PANEL_HEAD_GAP;
          for (const direction of [-1, 1]) {
            const from = along + (direction < 0 ? -RAIL_APPROACH_END : RAIL_CROSSING_PANEL_HALF_WIDTH);
            const to = along + (direction < 0 ? -RAIL_CROSSING_PANEL_HALF_WIDTH : RAIL_APPROACH_END);
            const ramp: RoofProfile = axis === 'x' ? [0, 1, direction * .5, 0] : [1, 0, 0, direction * .5];
            alongBox(axis, across, from, to, far - near, 0, panelTop, 0x849084, Finish.sidewalk);
            alongBox(axis, across, from, to, far - near, panelTop, SIDEWALK_TOP, 0x849084, Finish.sidewalk, ramp);
          }
        }
      }

      for (const junction of junctions) for (const direction of [-1, 1]) {
        const along = junction + direction * 10.2;
        const x = axis === 'z' ? curbAcross : along, z = axis === 'x' ? curbAcross : along;
        if (railwayAt(x, z, 1.9) || entries.some(entry => Math.abs(entry.along - along) < entry.width / 2 + 1.8)) continue;
        alongBox(axis, curbAcross, along - 1.8, along + 1.8, curbWidth, ROAD_TOP, LANDING_TOP,
          curbStone(axis, curbAcross, along), Finish.curb);
        const tactile = road + side * (STREET_CURB_EDGE + .55);
        // Three fitted tiles replace the old broad ribs. Their ordered tactile
        // heads are shaded at a physical 15 cm pitch; tile centers share that
        // lattice, including when the landing turns ninety degrees. The dark
        // 16 mm joints reveal the existing landing rather than a floating base.
        const tactileSeed = addressSeed(`tactile/${axis}/${road}/${side}/${along}`);
        const tactileColors = [0x9f8e6e, 0xa39273, 0x9c8b6c] as const;
        for (let tile = -1; tile <= 1; tile++) {
          const center = along + tile * .9;
          alongBox(axis, tactile, center - .442, center + .442, .68, LANDING_TOP, LANDING_TOP + .014,
            tactileColors[(tactileSeed + tile + 1) % tactileColors.length], Finish.tactile);
        }
      }

      for (const entry of entries) {
        const across = road + side * (STREET_ROAD_EDGE + STREET_PAVEMENT_EDGE) / 2;
        const x = axis === 'z' ? across : entry.along, z = axis === 'x' ? across : entry.along;
        if (railwayAt(x, z, entry.width / 2 + .6)) continue;
        const finish = entry.pedestrian ? Finish.terrace : Finish.setts;
        const color = entry.pedestrian ? 0x98927e : 0x66726a;
        const ramp: RoofProfile = axis === 'z' ? [0, 1, side * .5, 0] : [1, 0, 0, side * .5];
        alongBox(axis, across, entry.along - entry.width / 2, entry.along + entry.width / 2,
          STREET_PAVEMENT_EDGE - STREET_ROAD_EDGE, 0, ROAD_TOP, color, finish);
        alongBox(axis, across, entry.along - entry.width / 2, entry.along + entry.width / 2,
          STREET_PAVEMENT_EDGE - STREET_ROAD_EDGE, ROAD_TOP, .102, color, finish, ramp);
      }
    }
  }
}
