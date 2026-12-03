import { COUNTY, COUNTY_BUILDINGS, COUNTY_END, COUNTY_ROADS, EAST_BANK, countySurface, type CountyBuilding } from '../bellwether';
import { COUNTY_PARKING, COUNTY_WORK } from '../county-businesses';
import { deepWater, landNoise, streamDistance, tidalEdge } from '../county-land';
import { COUNTY_SITES, countyYard } from '../county-places';
import type { CountyBox } from './county-frontages';
import { RuralFinish as F } from './county-materials';

/** Lived-in Streets: work leaves different traces in every settlement.
 * Everything is baked into Bellwether's existing 96 m box batches. Ground
 * pieces are thin inlays; upright pieces attach to existing building solids. */
const C = {
  iron: 0x576460, zinc: 0x929e94, rust: 0x956f4f, wood: 0x968263,
  straw: 0xb4a374, paper: 0xc7bda0, chalk: 0xb7b79e, dirt: 0x807b60,
  dark: 0x586056, leaf: 0x82865a, cream: 0xc7c3a7, red: 0xa56c52,
};
const LAND_Y = -.085;
const protectedStops = [...Object.values(COUNTY), ...Object.values(COUNTY_SITES), ...Object.values(COUNTY_WORK)];

type Trace = 'household' | 'paper' | 'grain' | 'orchard' | 'sawdust' | 'fishing' | 'hay'
  | 'garden' | 'lime' | 'wool' | 'milk' | 'tide' | 'cable' | 'drain' | 'oil';
interface Place { name: string; x: number; z: number; trace: Trace; yaw: number }
export const COUNTY_STREET_GRAIN_PLACES: readonly Place[] = [
  { name: 'County 8 east bank', x: 738, z: -307.5, trace: 'drain', yaw: .10 },
  { name: 'Heron Acres', x: 782, z: -354.9, trace: 'household', yaw: -.06 },
  { name: 'Mill Row', x: 1064, z: -501.9, trace: 'household', yaw: .12 },
  { name: 'Latchford Square', x: 1528, z: -334, trace: 'paper', yaw: 0 },
  { name: 'Latchford Co-op', x: 1635, z: -332.5, trace: 'grain', yaw: -.10 },
  { name: 'Latchford Mill Street', x: 1567, z: -407.8, trace: 'paper', yaw: .05 },
  { name: 'Three Elms Farm', x: 1208, z: -132.8, trace: 'grain', yaw: -.24 },
  { name: 'Drove Lane', x: 1061.8, z: -155.3, trace: 'hay', yaw: -.26 },
  { name: 'North Drain', x: 1411, z: -527.5, trace: 'drain', yaw: -.12 },
  { name: 'East Drain', x: 1657, z: -506.5, trace: 'drain', yaw: -.35 },
  { name: 'Beck Oil forecourt', x: 909, z: -329, trace: 'oil', yaw: 0 },
  { name: 'Bellwether Tidal Flats', x: 744, z: -425, trace: 'tide', yaw: -.18 },
  { name: 'Wren Orchard', x: 906.7, z: -625.7, trace: 'orchard', yaw: -.15 },
  { name: 'Alder Fen', x: 1192, z: -664, trace: 'drain', yaw: -.24 },
  { name: 'Pinebreak Wood', x: 1589.5, z: -671, trace: 'sawdust', yaw: .05 },
  { name: 'Bracken Mere', x: 866.5, z: -44.7, trace: 'fishing', yaw: -.20 },
  { name: 'Lower Hay Meadows', x: 1187, z: 12.5, trace: 'hay', yaw: .08 },
  { name: 'East Allotments', x: 1568, z: -124.3, trace: 'garden', yaw: .10 },
  { name: 'Kiln Bank', x: 802, z: -695, trace: 'lime', yaw: -.22 },
  { name: 'East Head Fold', x: 1668.5, z: 74.2, trace: 'wool', yaw: .08 },
  { name: 'Rook Beck Dairy', x: 1363.4, z: -88.2, trace: 'milk', yaw: -.05 },
  { name: 'Salt Landing', x: 751.4, z: -586.5, trace: 'tide', yaw: -.18 },
  { name: 'Ridge Exchange', x: 1362.5, z: -728.7, trace: 'cable', yaw: .18 },
];

export interface CountyStreetGrainStats {
  pieces: number;
  roadStations: number;
  roads: number;
  frontages: number;
  places: readonly string[];
}

function outsideBuilding(x: number, z: number, margin = .16) {
  return COUNTY_BUILDINGS.every(b => Math.abs(b.x - x) > b.width / 2 + margin || Math.abs(b.z - z) > b.depth / 2 + margin);
}
function clearGround(x: number, z: number) {
  return x > tidalEdge(z) + 5.2 && x < COUNTY_END - 2 && z > -770 && z < 110
    && !deepWater({ x, z }) && outsideBuilding(x, z) && countySurface({ x, z }) === 'field';
}
function clearStory(x: number, z: number) {
  return clearGround(x, z)
    && protectedStops.every(p => Math.hypot(p.x - x, p.z - z) > 3.15)
    && COUNTY_PARKING.every(p => Math.hypot(p.x - x, p.z - z) > 4.1);
}

/** The local x-axis follows the edge; local z points across it. */
function localBox(box: CountyBox, x: number, z: number, yaw: number): CountyBox {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return (dx, y, dz, w, h, d, color, turn = 0, roll = 0, finish = 0) =>
    box(x + dx * c + dz * s, y, z - dx * s + dz * c, w, h, d, color, yaw + turn, roll, finish);
}

function pipeClip(box: CountyBox, x: number, y: number, z: number, side: number) {
  box(x, y, z, .16, .065, .22, C.zinc);
  box(x + side * .075, y, z, .025, .045, .06, C.dark);
}

function frontage(box: CountyBox, b: CountyBuilding, index: number) {
  const side = index % 2 ? 1 : -1;
  const wall = b.x + side * (b.width * (b.form === 'silo' ? .49 : .5) + .015);
  if (b.form === 'silo') {
    // Inspection tags and bolts on the existing cylinder, with no added footprint.
    // The backing reaches into the 16-sided shell across the entire tag width.
    box(wall, 1.55, b.z, .14, .47, .52, C.zinc);
    box(wall + side * .076, 1.58, b.z, .018, .29, .34, C.cream);
    for (const dz of [-.19, .19]) for (const y of [1.38, 1.72])
      box(wall + side * .082, y, b.z + dz, .03, .045, .045, C.iron);
    box(wall - side * .005, .61, b.z, .04, .55, .065, C.rust);
    return;
  }
  // Keep these fittings below the side windows and away from the main doorway.
  // Home variants with a left carport have a 6.8 m-deep raised pad. Keep
  // their full drain beyond its rear edge while the pipe stays on the wall.
  const leftCarport = b.form === 'home' && index % 3 === 0 && side < 0;
  const pz = b.z - (leftCarport ? Math.max(b.depth * .38, 3.8) : b.depth * .38);
  const h = Math.min(2.35, b.height * .54);
  const plinthWidth = b.form === 'hall' ? .30 : b.form === 'glass' ? 0 : .275;
  const plinthTop = b.form === 'hall' ? .44 : b.form === 'glass' ? .50 : .38;
  const elbowY = plinthTop + .12, pipeTop = h + .1;
  const dropX = b.x + side * (b.width / 2 + plinthWidth + .12);
  const drainX = dropX + side * .15, drainTop = LAND_Y + .024;
  box(wall, (pipeTop + elbowY) / 2, pz, .09, pipeTop - elbowY, .11, C.iron);
  pipeClip(box, wall, plinthTop + .36, pz, side);
  pipeClip(box, wall, h - .26, pz, side);
  // The elbow clears the existing footing. Its narrow drop reaches a grate
  // entirely beyond the plinth rather than disappearing inside the foundation.
  box((wall + dropX) / 2, elbowY, pz, Math.abs(dropX - wall) + .09, .09, .11, C.zinc);
  box(dropX, (elbowY + drainTop) / 2, pz, .09, elbowY - drainTop + .006, .11, C.iron);
  box(drainX, LAND_Y + .0115, pz, .45, .025, .55, C.dark);
  for (let n = 0; n < 3; n++)
    box(drainX + side * (-.14 + n * .14), LAND_Y + .028, pz, .033, .012, .44, C.zinc);
  const mz = b.z + b.depth * .29;
  box(wall + side * .025, .91, mz, .15, .49, .51, index % 3 ? C.zinc : C.iron, 0, 0, F.tin);
  box(wall + side * .11, .98, mz, .025, .20, .26, C.dark);
  box(wall + side * .125, .98, mz, .012, .10, .14, C.cream);
  box(wall, .43, mz + .19, .07, .49, .07, C.iron);
  box(wall + side * .11, .73, mz - .17, .03, .065, .055, C.rust);
  box(wall, 1.33, mz, .045, .16, .29, C.paper);
  for (let n = 0; n < 3; n++)
    box(wall + side * .027, 1.37 - n * .035, mz, .012, .015, .19 - n * .035, C.dark);
  for (let n = 0; n < 3; n++) {
    const z = b.z + (-.23 + n * .18) * b.depth;
    box(wall - side * .005, .34 + n % 2 * .13, z, .025, .35 + n * .12, .11 + n * .055, n === 1 ? C.dirt : C.rust);
  }
  if (b.form === 'home') {
    box(wall + side * .13, .57, b.z, .27, .075, .085, C.zinc);
    box(wall + side * .23, .61, b.z, .055, .055, .19, C.iron);
    box(wall, 1.67, mz, .045, .26, .40, C.iron);
    for (let n = 0; n < 2 + index % 2; n++)
      box(wall + side * .03, 1.67, mz - .10 + n * .09, .018, .13, .035, C.cream);
  } else {
    for (const dz of [-.19, .19]) {
      box(wall + side * .07, 1.48, b.z + dz, .18, .065, .065, C.iron);
      box(wall + side * .15, 1.53, b.z + dz, .045, .13, .065, C.iron);
    }
    box(wall, 1.39, b.z + .37, .045, .30, .22, C.paper);
    box(wall + side * .027, 1.45, b.z + .37, .012, .034, .14, C.rust);
  }
}

function roadGrain(box: CountyBox) {
  let stations = 0;
  const roads = new Set<string>();
  for (const [ri, road] of COUNTY_ROADS.entries()) {
    const roadY = road.name === 'County 8' ? .092 : road.name === 'Square' ? .087 : road.surface === 'gravel' ? .075 : .082;
    for (let si = 1; si < road.nodes.length; si++) {
      const a = road.nodes[si - 1], end = road.nodes[si];
      const dx = end.x - a.x, dz = end.z - a.z, len = Math.hypot(dx, dz);
      if (len < 4) continue;
      const nx = -dz / len, nz = dx / len, yaw = -Math.atan2(dz, dx);
      const count = Math.max(1, Math.floor(len / 29));
      for (let n = 0; n < count; n++) {
        const t = (n + .5) / count, x = a.x + dx * t, z = a.z + dz * t;
        if (x < EAST_BANK + 5 || x > COUNTY_END - 3) continue;
        const seed = ri * 109 + si * 13 + n;
        const side = seed % 2 ? 1 : -1;
        const along = localBox(box, x + nx * road.width * .34 * side, z + nz * road.width * .34 * side, yaw);
        // Thin asphalt stitches and embedded gravel sit on their own ribbon.
        for (let k = 0; k < 4; k++) {
          const v = landNoise(seed + 9, k + 3);
          along(-.80 + k * .51, roadY + .004, (v - .5) * .58,
            road.surface === 'paved' ? .72 : .18 + v * .16, .009,
            road.surface === 'paved' ? .065 : .12 + v * .11,
            road.surface === 'paved' ? 0x4c554e : k % 2 ? 0xb0a181 : 0x8d8068, (v - .5) * .8);
        }
        roads.add(road.name); stations++;
        for (const verge of [-1, 1]) {
          const offset = road.width / 2 + 1.65 + landNoise(seed, verge + 4) * .8;
          const vx = x + nx * offset * verge, vz = z + nz * offset * verge;
          if (!clearGround(vx, vz) || countyYard({ x: vx, z: vz }) || streamDistance(vx, vz) < 7) continue;
          const edge = localBox(box, vx, vz, yaw);
          for (let k = 0; k < 5; k++) {
            const u = landNoise(seed + 7, k + verge * 9), v = landNoise(k + 81, seed);
            edge((u - .5) * 2.3, LAND_Y + .008, (v - .5) * .65,
              .13 + u * .27, .018, .10 + v * .18,
              k % 3 === 0 ? C.leaf : k % 2 ? C.dirt : C.chalk, u * 2.1);
          }
          if (seed % 4 === 0) for (let k = 0; k < 3; k++)
            edge(-.62 + k * .42, LAND_Y + .004, -.40, .28, .010, .07, C.dirt, -.06);
        }
      }
    }
  }
  return { roadStations: stations, roads: roads.size };
}

function groundStory(box: CountyBox, place: Place, seed: number) {
  const emit: CountyBox = (x, y, z, w, h, d, color, yaw = 0, roll = 0, finish = 0) => {
    // Work approaches, duty stops and parked vehicles stay visually uncluttered.
    const rx = (Math.abs(Math.cos(yaw)) * w + Math.abs(Math.sin(yaw)) * d) / 2;
    const rz = (Math.abs(Math.sin(yaw)) * w + Math.abs(Math.cos(yaw)) * d) / 2;
    if (clearStory(x, z) && clearStory(x - rx, z - rz) && clearStory(x + rx, z - rz)
      && clearStory(x - rx, z + rz) && clearStory(x + rx, z + rz))
      box(x, y, z, w, h, d, color, yaw, roll, finish);
  };
  const b = localBox(emit, place.x, place.z, place.yaw);
  const flat = (x: number, z: number, w: number, d: number, color: number, yaw = 0) =>
    b(x, LAND_Y + .007, z, w, .016, d, color, yaw);
  const ink = (x: number, z: number, w: number, d: number, color: number, yaw = 0) =>
    b(x, LAND_Y + .017, z, w, .005, d, color, yaw);
  const chips = (count: number, colors: readonly number[], spread = 4.5, elongated = false) => {
    for (let n = 0; n < count; n++) {
      const u = landNoise(seed + 13, n), v = landNoise(n + 34, seed + 3);
      flat((u - .5) * spread, (v - .5) * spread * .60,
        .12 + u * (elongated ? .58 : .20), .055 + v * .15, colors[n % colors.length], u * 3.1);
    }
  };
  const loop = (x: number, z: number, radius: number, color: number) => {
    for (let n = 0; n < 11; n++) {
      const a = n * Math.PI * 2 / 11;
      flat(x + Math.cos(a) * radius, z + Math.sin(a) * radius, radius * .61, .042, color, -a - Math.PI / 2);
    }
  };
  const track = (color: number, spacing = 1.35) => {
    for (const side of [-1, 1]) for (let n = 0; n < 5; n++)
      flat(-1.9 + n * .72, side * spacing / 2 + Math.sin(n) * .07, .34, .15, color, side * .30);
  };
  // Broad, broken working stains read from normal gameplay height. Fragments
  // then explain the material at street level without becoming speed bumps.
  const stain = place.trace === 'lime' ? 0xa39e85 : place.trace === 'sawdust' ? 0x9f8e6d
    : place.trace === 'grain' || place.trace === 'hay' ? 0x9b906a
    : place.trace === 'milk' ? 0x929783 : place.trace === 'oil' ? 0x626556 : 0x7f8067;
  for (let n = 0; n < 3; n++)
    b(-.65 + n * .68, LAND_Y + .002, -.20 + n % 2 * .34,
      1.26 + n % 2 * .35, .006, .46 + n * .10, stain, -.13 + n * .11);
  switch (place.trace) {
    case 'household':
      chips(17, [C.leaf, C.straw, C.dirt], 5.3);
      for (let n = 0; n < 4; n++) flat(-.8 + n * .36, -.35, .23, .075, C.wood, .22 + n * .09);
      flat(.5, .4, .40, .27, C.paper, -.31); ink(.51, .4, .25, .05, C.red, -.31);
      track(C.dirt, .85); break;
    case 'paper':
      for (let n = 0; n < 7; n++) {
        const x = -1.8 + n * .60, z = Math.sin(n * 2.1) * .53, a = n * .29;
        flat(x, z, .24 + n % 3 * .09, .15, C.paper, a);
        ink(x, z, .15, .026, n % 2 ? C.iron : C.red, a);
      }
      chips(11, [C.dirt, C.leaf, C.wood]); track(C.dirt, .70); break;
    case 'grain':
      chips(32, [0xb4a069, 0xc0af7d, 0x9d8b5b], 5.3); loop(-1.1, .3, .42, C.wood);
      for (let n = 0; n < 3; n++) flat(.6 + n * .38, .6, .31, .06, C.paper, .24);
      track(C.dirt, 1.52); break;
    case 'orchard':
      chips(24, [0x9d6e43, 0xb18d4d, 0x8c7451, C.leaf], 4.7);
      for (let n = 0; n < 6; n++) {
        flat(-1.7 + n * .58, .8, .47, .055, C.wood, -.1 + n * .14);
        flat(-1.6 + n * .58, .86, .20, .10, C.leaf, .4 + n * .14);
      }
      loop(.5, -.4, .35, C.straw); break;
    case 'sawdust':
      chips(35, [0xb49b70, 0xa78d65, 0xc0aa80], 5.3);
      for (let n = 0; n < 6; n++) flat(-1.3 + n * .47, .65, .55 + n % 2 * .18, .14, C.wood, .1 + n * .17);
      track(C.dirt, 1.63); break;
    case 'fishing':
      loop(-.9, .15, .47, C.straw); loop(.9, -.25, .28, C.wood);
      chips(13, [C.leaf, C.chalk, 0x9d9781], 4.1);
      for (let n = 0; n < 3; n++) {
        flat(-.2 + n * .3, .65, .16, .10, C.zinc, .3);
        ink(-.18 + n * .3, .65, .035, .04, C.red, .3);
      }
      break;
    case 'hay':
      chips(31, [C.straw, 0xb1a16a, 0x9e8f57], 5.7, true);
      loop(-1.1, .2, .44, C.wood); track(C.dirt, 1.8); break;
    case 'garden':
      chips(19, [C.leaf, 0x806f53, 0x9b784e], 4.5);
      for (let n = 0; n < 4; n++) {
        flat(-.9 + n * .48, .65, .42, .08, C.cream, .13 + n * .07);
        ink(-.8 + n * .48, .65, .11, .045, C.iron, .13 + n * .07);
      }
      for (let n = 0; n < 5; n++) flat(.4 + n * .16, -.4, .12, .17, C.rust, n * .68);
      track(C.dirt, .74); break;
    case 'lime':
      chips(34, [0xbeb79c, 0xa7a18a, 0x948d75], 5.9);
      for (let n = 0; n < 7; n++) flat(-1.2 + n * .39, .60, .29, .18, n % 2 ? 0xa98268 : 0x92765e, n * .31);
      track(0x747661, 1.6); break;
    case 'wool':
      chips(18, [0xb7b69b, 0xc7c4a9, C.leaf], 4.9);
      for (let n = 0; n < 11; n++) {
        const x = -1.9 + n * .37, z = Math.sin(n * 1.4) * .5;
        flat(x, z, .16, .09, C.dirt, .18); flat(x + .18, z + .12, .16, .09, C.dirt, .18);
      }
      break;
    case 'milk':
      for (let n = 0; n < 8; n++) flat(-1.7 + n * .46, Math.sin(n * .7) * .42, .29, .055, C.chalk, n * .06);
      flat(.1, .15, 1.4, .45, C.dark);
      for (let n = 0; n < 8; n++) ink(-.49 + n * .17, .15, .06, .39, C.zinc);
      loop(-1.2, -.75, .39, C.iron); chips(9, [C.straw, C.wood, C.dirt], 4.9); break;
    case 'tide':
      chips(26, [C.chalk, 0xaaa78c, 0x8d8063], 5.7); loop(-.4, .4, .51, C.wood);
      for (let n = 0; n < 5; n++) flat(-1.7 + n * .67, -.65, .62, .075, n % 2 ? C.straw : C.wood, n * .08);
      break;
    case 'cable':
      loop(-1, .15, .55, C.iron); loop(.8, -.25, .37, 0x786b55);
      for (let n = 0; n < 6; n++) {
        flat(-.5 + n * .28, .75, .23, .07, C.zinc, n * .14);
        ink(-.48 + n * .28, .76, .07, .045, C.rust, n * .14);
      }
      chips(12, [C.dirt, C.wood, C.chalk], 4.9); break;
    case 'drain':
      flat(0, 0, 1.32, .55, C.dark);
      for (let n = 0; n < 8; n++) ink(-.56 + n * .16, 0, .055, .49, C.zinc);
      for (const x of [-.57, .57]) ink(x, .23, .065, .065, C.rust);
      chips(21, [C.leaf, C.wood, 0x989074], 5.5, true);
      for (let n = 0; n < 3; n++) flat(-1.6 + n * .58, .75, .37, .075, C.chalk, -.11);
      break;
    case 'oil':
      for (let n = 0; n < 9; n++) flat(-1.5 + n * .36, Math.sin(n * 1.13) * .44, .24 + n % 3 * .11, .13, 0x606255, n * .27);
      for (let n = 0; n < 5; n++) flat(-1 + n * .47, .7, .24, .07, C.zinc, .13 + n * .3);
      loop(.4, -.5, .32, C.iron); track(C.dark, 1.52); break;
  }
}

/** Call inside buildRural(), before the existing county batch flush. */
export function dressCountyStreetGrain(box: CountyBox): CountyStreetGrainStats {
  let pieces = 0;
  const draw: CountyBox = (...args) => { box(...args); pieces++; };
  const roads = roadGrain(draw);
  COUNTY_BUILDINGS.forEach((building, index) => frontage(draw, building, index));
  const places: string[] = [];
  COUNTY_STREET_GRAIN_PLACES.forEach((place, index) => {
    const before = pieces;
    groundStory(draw, place, index * 137 + 1989);
    if (pieces > before) places.push(place.name);
  });
  return { pieces, ...roads, frontages: COUNTY_BUILDINGS.length, places };
}

/** Bridge hardware is visible before the county opens. It hugs existing rails
 * and the footway's .23 m surface; both walking strips stay fully traversable. */
export function dressCountyBridgeGrain(box: CountyBox) {
  let pieces = 0;
  const b: CountyBox = (...args) => { box(...args); pieces++; };
  for (let x = 621; x < 721; x += 8) for (const side of [-1, 1]) {
    const railZ = -320 + side * 9.3;
    b(x, 1.05, railZ, .30, .22, .24, C.zinc);
    b(x - .08, 1.05, railZ - side * .13, .055, .055, .035, C.iron);
    b(x + .08, 1.05, railZ - side * .13, .055, .055, .035, C.iron);
    b(x, .27, railZ, .40, .075, .36, C.iron);
    if ((x - 621) % 24 !== 0) continue;
    const drainZ = -320 + side * 8.82;
    b(x + 2.6, .237, drainZ, .74, .014, .48, C.dark);
    for (let n = 0; n < 5; n++) b(x + 2.32 + n * .14, .249, drainZ, .055, .012, .42, C.zinc);
    for (let n = 0; n < 3; n++) b(x + .9 + n * .19, .239, drainZ + side * .20, .13, .018, .075, C.rust, n * .29);
  }
  for (const x of [637, 661, 685, 709]) for (const side of [-1, 1]) {
    b(x + .24, .236, -320 + side * 8.08, .045, .014, 1.52, C.dark);
    b(x + .50, .236, -320 + side * 8.08, .045, .014, .63, C.dark, .14);
  }
  return { pieces };
}
