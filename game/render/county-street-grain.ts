import { COUNTY, COUNTY_BUILDINGS, COUNTY_END, COUNTY_OBSTACLES, COUNTY_ROADS, EAST_BANK, countySurface, type CountyBuilding } from '../bellwether';
import { COUNTY_PARKING, COUNTY_WORK } from '../county-businesses';
import { deepWater, landNoise, streamDistance, tidalEdge } from '../county-land';
import { COUNTY_SITES, countyYard } from '../county-places';
import type { CountyBox } from './county-frontages';
import { RuralFinish as F } from './county-materials';

/** Lived-in Streets: work leaves different traces in every settlement.
 * Ground inlays use Bellwether's 288 m non-shadow detail cells; upright
 * fittings retain the 96 m structural batches and real supporting solids. */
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
  { name: 'Latchford Co-op', x: 1635, z: -336.2, trace: 'grain', yaw: -.10 },
  { name: 'Latchford Mill Street', x: 1567, z: -407.8, trace: 'paper', yaw: .05 },
  { name: 'Three Elms Farm', x: 1211.5, z: -132.0, trace: 'grain', yaw: -.24 },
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
  { name: 'Salt Landing', x: 754.6, z: -590.0, trace: 'tide', yaw: -.18 },
  { name: 'Ridge Exchange', x: 1362.5, z: -728.7, trace: 'cable', yaw: .18 },
];

export interface CountyStreetGrainStats {
  pieces: number;
  roadStations: number;
  roads: number;
  frontages: number;
  places: readonly string[];
  placePieces: Readonly<Record<string, number>>;
}

// Built on first rural use, not during city startup. Existing trees, work
// equipment and fences matter as well as the building parcel footprints.
let obstacleCells: Map<string, typeof COUNTY_OBSTACLES> | undefined;
function outsideObstacle(x: number, z: number) {
  if (!obstacleCells) {
    obstacleCells = new Map();
    for (const obstacle of COUNTY_OBSTACLES) {
      if (obstacle.id.startsWith('tidal-channel-') || obstacle.id.startsWith('deep-pool-')) continue;
      for (let cx = Math.floor((obstacle.x - obstacle.width / 2 - .18) / 32); cx <= Math.floor((obstacle.x + obstacle.width / 2 + .18) / 32); cx++)
        for (let cz = Math.floor((obstacle.z - obstacle.depth / 2 - .18) / 32); cz <= Math.floor((obstacle.z + obstacle.depth / 2 + .18) / 32); cz++) {
          const key = cx + '/' + cz, cell = obstacleCells.get(key);
          if (cell) cell.push(obstacle); else obstacleCells.set(key, [obstacle]);
        }
    }
  }
  return (obstacleCells.get(Math.floor(x / 32) + '/' + Math.floor(z / 32)) ?? [])
    .every(b => Math.abs(b.x - x) > b.width / 2 + .18 || Math.abs(b.z - z) > b.depth / 2 + .18);
}
function clearGround(x: number, z: number) {
  return x > tidalEdge(z) + 5.2 && x < COUNTY_END - 2 && z > -770 && z < 110
    && !deepWater({ x, z }) && outsideObstacle(x, z) && countySurface({ x, z }) === 'field';
}
function clearStory(x: number, z: number) {
  return protectedStops.every(p => Math.hypot(p.x - x, p.z - z) > 3.15)
    && COUNTY_PARKING.every(p => Math.hypot(p.x - x, p.z - z) > 4.1) && clearGround(x, z);
}

function fitsGround(x: number, z: number, w: number, d: number, yaw: number, clear: (x: number, z: number) => boolean, riverClearance = 3.4) {
  // The enclosing radius proves the whole piece clears the painted channel;
  // one nearest-channel lookup replaces repeated water tests at every corner.
  if (streamDistance(x, z) < riverClearance + Math.hypot(w, d) / 2) return false;
  // Include rotated corners and edge midpoints: a safe cluster center alone
  // does not stop a piece crossing a road, wet bank or narrow fence.
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const u of [-.5, 0, .5]) for (const v of [-.5, 0, .5])
    if (!clear(x + u * w * c + v * d * s, z - u * w * s + v * d * c)) return false;
  // Sampled corners can straddle a thin fence or trunk. Test the rotated piece
  // against nearby obstacle rectangles on all four separating axes as well.
  const ac = Math.abs(c), as = Math.abs(s), rx = (ac * w + as * d) / 2, rz = (as * w + ac * d) / 2;
  for (let cx = Math.floor((x - rx) / 32); cx <= Math.floor((x + rx) / 32); cx++)
    for (let cz = Math.floor((z - rz) / 32); cz <= Math.floor((z + rz) / 32); cz++)
      for (const obstacle of obstacleCells?.get(cx + '/' + cz) ?? []) {
        const dx = obstacle.x - x, dz = obstacle.z - z, ow = obstacle.width / 2 + .18, od = obstacle.depth / 2 + .18;
        if (Math.abs(dx) <= rx + ow && Math.abs(dz) <= rz + od
          && Math.abs(dx * c - dz * s) <= w / 2 + ow * ac + od * as
          && Math.abs(dx * s + dz * c) <= d / 2 + ow * as + od * ac) return false;
      }
  return true;
}

/** The local x-axis follows the edge; local z points across it. */
function localBox(box: CountyBox, x: number, z: number, yaw: number): CountyBox {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return (dx, y, dz, w, h, d, color, turn = 0, roll = 0, finish = 0) =>
    box(x + dx * c + dz * s, y, z - dx * s + dz * c, w, h, d, color, yaw + turn, roll, finish);
}

function pipeClip(box: CountyBox, x: number, y: number, z: number) {
  box(x, y, z, .22, .065, .16, C.zinc);
  for (const side of [-1, 1]) box(x + side * .075, y, z + .075, .035, .045, .025, C.dark);
}

function frontage(box: CountyBox, b: CountyBuilding, index: number) {
  // The production camera looks from +z. Put readable service faces on real
  // front/back receivers rather than the edge-on ±x walls used by the first
  // pass. Doors, windows, loading bays and the grange porch retain priority.
  const side = index % 2 ? 1 : -1;
  const face = b.z + b.depth / 2;
  if (b.form === 'silo') {
    // Stay below the first strengthening ring and clear of the +x ladder.
    // The thick backing reaches the faceted cylinder across the whole plate.
    const x = b.x - .30, z = b.z + b.width * .49 - .10;
    box(x, 1.05, z, .80, .55, .30, C.zinc);
    box(x, 1.08, z + .158, .57, .33, .025, C.cream);
    box(x, 1.17, z + .174, .43, .045, .012, C.iron);
    for (const dx of [-.32, .32]) for (const y of [.85, 1.25])
      box(x + dx, y, z + .16, .045, .045, .03, C.iron);
    box(x - .20, .57, z + .025, .075, .37, .07, C.rust);
    return;
  }
  if (b.form === 'glass') {
    // The glasshouse has no solid wall for a domestic meter. This irrigation
    // manifold is fixed to the existing corner frame and concrete sill.
    const x = b.x + side * (b.width / 2 - .015), z = face + .065;
    box(x, .83, z, .16, .66, .16, C.iron);
    box(x, .99, z + .075, .32, .25, .16, C.zinc);
    box(x, .99, z + .166, .21, .15, .026, 0x728e88);
    box(x - side * .22, .57, z, .52, .09, .085, C.zinc);
    box(x - side * .42, .69, z, .08, .25, .085, C.zinc);
    box(x - side * .42, .83, z, .22, .055, .15, C.rust);
    box(x, .38, z - .025, .08, .37, .08, C.iron);
    for (const y of [.65, 1.13]) pipeClip(box, x, y, z);
    return;
  }

  const plinthDepth = .25, plinthTop = b.form === 'hall' ? .44 : .38;
  const px = b.x + side * (b.width / 2 - .18), wallZ = face + (b.form === 'hall' ? .065 : .015);
  const elbowY = plinthTop + .12;
  const pipeTop = b.form === 'home' ? b.height * .75 + .35
    : b.form === 'hall' ? 5.12 : b.form === 'barn' ? b.height * .67 : b.height + .13;
  const dropZ = face + plinthDepth + .12, drainZ = dropZ + .15, drainTop = LAND_Y + .024;
  // Complete the water path. Roof form determines the gutter or scupper;
  // no tube stops unconnected halfway up the elevation.
  if (b.form === 'home') {
    const gutterZ = face + .58;
    box(b.x, pipeTop + .07, gutterZ, b.width + .82, .13, .16, C.zinc);
    box(px, pipeTop - .04, (wallZ + gutterZ) / 2, .14, .14, gutterZ - wallZ + .13, C.zinc);
    box(px, pipeTop + .02, gutterZ, .23, .24, .25, C.iron);
  } else if (b.form === 'hall' || b.form === 'barn') {
    const roofX = b.x + side * (b.width / 2 + (b.form === 'hall' ? .52 : b.width * .03));
    const gutterZ = face + .32;
    if (b.form === 'barn') box(roofX, pipeTop + .04, b.z, .18, .16, b.depth + .72, C.zinc);
    box((px + roofX) / 2, pipeTop - .03, gutterZ, Math.abs(roofX - px) + .16, .16, .16, C.zinc);
    box(px, pipeTop - .03, (wallZ + gutterZ) / 2, .16, .16, gutterZ - wallZ + .13, C.zinc);
    box(roofX, pipeTop + .05, gutterZ, .22, .26, .25, C.iron);
  } else {
    const scupperZ = face + .30;
    box(px, pipeTop - .03, (wallZ + scupperZ) / 2, .17, .16, scupperZ - wallZ + .16, C.zinc);
    box(px, pipeTop + .05, scupperZ, .32, .26, .22, C.iron);
  }
  box(px, (pipeTop + elbowY) / 2, wallZ, .09, pipeTop - elbowY, .11, C.iron);
  for (let y = plinthTop + .36; y < pipeTop - .2; y += 1.28) pipeClip(box, px, y, wallZ);
  box(px, elbowY, (wallZ + dropZ) / 2, .09, .09, dropZ - wallZ + .11, C.zinc);
  box(px, (elbowY + drainTop) / 2, dropZ, .09, elbowY - drainTop + .006, .11, C.iron);
  // Admit the whole grate before its bars: culling a base must not leave its
  // small raised markings floating. A rejected grate leaves a soil outlet.
  if (fitsGround(px, drainZ, .55, .45, 0, clearGround)) {
    box(px, LAND_Y + .0115, drainZ, .55, .025, .45, C.dark);
    for (let n = 0; n < 3; n++) box(px - .18 + n * .18, LAND_Y + .028, drainZ, .04, .012, .34, C.zinc);
  }

  const hall = b.form === 'hall', barn = b.form === 'barn', store = b.form === 'store';
  // A front-facing home porch hides the left lower wall from the high camera.
  // Shops use their actual forward awning post, not the wall under the canopy.
  const panelSide = b.form === 'home' && b.z < -320 ? 1 : side;
  const mx = b.x + panelSide * b.width * (hall || store ? .43 : barn ? .36 : .29);
  const my = hall ? 1.75 : barn ? 1.03 : store ? 1.78 : .72;
  const width = hall ? .83 : barn ? 1.12 : store ? .48 : b.form === 'home' ? .77 : .94;
  const height = hall ? .58 : barn ? .69 : store ? .64 : .49;
  const mz = face + (store ? 1.51 : hall || barn ? .07 : .025), depth = store ? .10 : hall || barn ? .20 : .13;
  const front = mz + depth / 2;
  box(mx, my, mz, width, height, depth, hall ? C.wood : index % 3 ? C.zinc : C.iron, 0, 0, hall ? F.board : F.tin);
  if (store) {
    box(mx, my + .17, front + .012, width - .10, .19, .026, C.cream);
    for (let n = 0; n < 3; n++) box(mx, my - .01 - n * .07, front + .014, width - .17 - n * .035, .026, .028, C.dark);
    box(mx, 2.85, face + 1.67, 1.20, .23, .07, C.iron);
    box(mx, 2.85, face + 1.712, .95, .075, .018, C.cream);
  } else if (hall) {
    box(mx, my + .17, front + .01, width - .12, .12, .025, C.iron);
    for (let n = 0; n < 3; n++) {
      box(mx - .24 + n * .24, my - .07, front + .01, .18, .25, .025, n === 1 ? C.paper : C.cream);
      box(mx - .24 + n * .24, my - .03, front + .028, .12, .025, .012, C.dark);
    }
  } else if (barn || b.form === 'shed') {
    for (let n = 0; n < 4; n++) box(mx, my - height * .28 + n * height * .18, front + .015, width - .19, .035, .035, C.dark);
    for (const end of [-1, 1]) box(mx + end * (width / 2 - .06), my, front + .02, .045, height - .14, .045, C.iron);
    box(mx + width * .30, my, front + .05, .06, .16, .06, C.rust);
  } else {
    box(mx, my + .06, front + .012, width * .56, .17, .026, C.dark);
    box(mx - .06, my + .06, front + .03, width * .29, .085, .014, C.cream);
    box(mx + width * .30, my - .13, front + .026, .07, .065, .03, C.rust);
    box(mx - width * .27, .45, face + .012, .065, .21, .075, C.iron);
    if (b.form === 'home') {
      const tapX = b.x - side * b.width * .29;
      box(tapX, .66, face + .11, .085, .075, .25, C.zinc);
      box(tapX, .71, face + .21, .20, .055, .06, C.iron);
    }
  }
  // Water marks meet the exposed footing below the downpipe. The old wall
  // streaks were mostly buried inside the larger foundation block.
  box(px - side * .13, plinthTop * .56, face + plinthDepth + .003, .22, plinthTop * .69, .018, C.dirt);
}

function roadGrain(box: CountyBox) {
  let stations = 0;
  const roads = new Set<string>();
  const clearVerge = (x: number, z: number) => !countyYard({ x, z }) && clearGround(x, z);
  for (const [ri, road] of COUNTY_ROADS.entries()) {
    const roadY = road.name === 'County 8' ? .092 : road.name === 'Square' ? .087 : road.surface === 'gravel' ? .075 : .082;
    for (let si = 1; si < road.nodes.length; si++) {
      const a = road.nodes[si - 1], end = road.nodes[si];
      const dx = end.x - a.x, dz = end.z - a.z, len = Math.hypot(dx, dz);
      if (len < 4) continue;
      const nx = -dz / len, nz = dx / len, yaw = -Math.atan2(dz, dx);
      const count = Math.max(1, Math.floor(len / 29));
      for (let n = 0; n < count; n++) {
        const seed = ri * 109 + si * 13 + n;
        const t = (n + .35 + landNoise(seed, 31) * .3) / count, x = a.x + dx * t, z = a.z + dz * t;
        if (x < EAST_BANK + 5 || x > COUNTY_END - 3) continue;
        const side = seed % 2 ? 1 : -1;
        const along = localBox(box, x + nx * road.width * .31 * side, z + nz * road.width * .31 * side, yaw);
        // Four repair histories replace the identical four-bar stamp. Their
        // narrow transverse extent stays on the real ribbon, clear of paint.
        if (road.surface === 'paved') {
          const line = (ax: number, az: number, bx: number, bz: number, width = .055) =>
            along((ax + bx) / 2, roadY + .004, (az + bz) / 2, Math.hypot(bx - ax, bz - az), .009, width, 0x4c554e, -Math.atan2(bz - az, bx - ax));
          switch (seed % 4) {
            case 0:
              line(-1.35, .16, -.43, -.10); line(-.43, -.10, .42, .09); line(.42, .09, 1.26, -.17);
              line(-.43, -.10, -.62, -.34, .04); break;
            case 1:
              along(0, roadY + .002, 0, 2.1, .005, .66, 0x4e5750);
              along(-.025, roadY + .006, .015, 1.91, .006, .51, 0x62685b);
              line(-1.06, -.36, 1.06, -.36, .04); line(-1.06, .36, 1.06, .36, .04);
              line(-1.06, -.36, -1.06, .36, .04); line(1.06, -.36, 1.06, .36, .04); break;
            case 2:
              along(-.33, roadY + .002, -.05, 1.16, .005, .45, 0x50594f, .04);
              along(.46, roadY + .004, .09, .76, .009, .39, 0x565f53, -.11);
              line(-.87, -.29, -.43, -.31, .035); break;
            case 3:
              line(-1.12, -.13, -.05, -.13, .085); line(.11, -.13, .96, -.13, .075);
              line(-.05, -.13, .05, .27, .045);
              along(.63, roadY + .004, .19, .42, .009, .11, 0x717465, -.10); break;
          }
        } else {
          for (let k = 0; k < 5; k++) {
            const v = landNoise(seed + 9, k + 3);
            along(-.93 + k * .46, roadY + .004, (v - .5) * .54,
              .16 + v * .23, .009, .11 + v * .08, k % 2 ? 0xae9f7d : 0x8d8068, (v - .5) * .8);
          }
          if (seed % 3 === 0) along(.18, roadY + .002, -.19, 1.15, .005, .13, 0x918366, .035);
        }
        roads.add(road.name); stations++;
        for (const verge of [-1, 1]) {
          const offset = road.width / 2 + 1.65 + landNoise(seed, verge + 4) * .8;
          const vx = x + nx * offset * verge, vz = z + nz * offset * verge;
          if (!clearVerge(vx, vz) || streamDistance(vx, vz) < 7) continue;
          const emit: CountyBox = (px, y, pz, w, h, d, color, turn = 0, roll = 0, finish = 0) => {
            if (fitsGround(px, pz, w, d, turn, clearVerge, 7)) box(px, y, pz, w, h, d, color, turn, roll, finish);
          };
          const edge = localBox(emit, vx, vz, yaw);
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
  const c = Math.cos(place.yaw), s = Math.sin(place.yaw);
  const b = (dx: number, y: number, dz: number, w: number, h: number, d: number,
    color: number, turn = 0, roll = 0, finish = 0) => {
    const x = place.x + dx * c + dz * s, z = place.z - dx * s + dz * c, yaw = place.yaw + turn;
    if (!fitsGround(x, z, w, d, yaw, clearStory)) return false;
    box(x, y, z, w, h, d, color, yaw, roll, finish);
    return true;
  };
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
  // Give the broad shape a cause. Spilled dry stock fans out, drainage runs
  // toward a receiver, wrack follows an edge, and domestic wear stays quieter.
  // The first pass stamped the same three rectangles into every location.
  const patch = (x: number, z: number, w: number, d: number, color: number, yaw = 0) =>
    b(x, LAND_Y + .002, z, w, .006, d, color, yaw);
  if (place.trace === 'grain' || place.trace === 'sawdust' || place.trace === 'lime') {
    const color = place.trace === 'lime' ? 0xa39e85 : place.trace === 'sawdust' ? 0x9f8e6d : 0x9b906a;
    for (let n = 0; n < 4; n++) patch(-1.15 + n * .61, -.28 + n * .12, .83, .30 + n * .18, color, -.09 + n * .08);
  } else if (place.trace === 'drain' || place.trace === 'milk' || place.trace === 'oil') {
    const color = place.trace === 'milk' ? 0x929783 : place.trace === 'oil' ? 0x626556 : 0x747b68;
    for (let n = 0; n < 3; n++) patch(-.61 + n * .48, -.58 + n * .38, .56 + n * .19, .78, color, -.16 + n * .09);
  } else if (place.trace === 'tide' || place.trace === 'fishing') {
    for (let n = 0; n < 4; n++) patch(-1.46 + n * .91, -.41 + Math.sin(n * .7) * .21, .85, .18 + n % 2 * .10, 0x82836a, -.11 + n * .05);
  } else if (place.trace === 'orchard') {
    patch(-.75, -.36, 1.32, .16, 0x8a8060); patch(-.75, .40, 1.32, .14, 0x8a8060);
    patch(-1.35, .02, .14, .61, 0x8a8060); patch(-.10, .12, .14, .43, 0x8a8060);
  } else {
    patch(-.64, -.24, 1.12, .34, place.trace === 'hay' ? 0x9b906a : 0x7f8067, -.10);
    patch(.67, .30, .97, .43, place.trace === 'hay' ? 0x9b906a : 0x7f8067, .12);
  }
  switch (place.trace) {
    case 'household':
      chips(17, [C.leaf, C.straw, C.dirt], 5.3);
      for (let n = 0; n < 4; n++) flat(-.8 + n * .36, -.35, .23, .075, C.wood, .22 + n * .09);
      if (flat(.5, .4, .40, .27, C.paper, -.31)) ink(.51, .4, .25, .05, C.red, -.31);
      track(C.dirt, .85); break;
    case 'paper':
      for (let n = 0; n < 7; n++) {
        const x = -1.8 + n * .60, z = Math.sin(n * 2.1) * .53, a = n * .29;
        if (flat(x, z, .24 + n % 3 * .09, .15, C.paper, a))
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
        if (flat(-.2 + n * .3, .65, .16, .10, C.zinc, .3))
          ink(-.2 + n * .3, .65, .035, .04, C.red, .3);
      }
      break;
    case 'hay':
      chips(31, [C.straw, 0xb1a16a, 0x9e8f57], 5.7, true);
      loop(-1.1, .2, .44, C.wood); track(C.dirt, 1.8); break;
    case 'garden':
      chips(19, [C.leaf, 0x806f53, 0x9b784e], 4.5);
      for (let n = 0; n < 4; n++) {
        const x = -.9 + n * .48, angle = .13 + n * .07;
        if (flat(x, .65, .42, .08, C.cream, angle))
          ink(x + .08 * Math.cos(angle), .65 - .08 * Math.sin(angle), .11, .045, C.iron, angle);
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
      if (flat(.1, .15, 1.4, .45, C.dark))
        for (let n = 0; n < 8; n++) ink(-.46 + n * .16, .15, .06, .39, C.zinc);
      loop(-1.2, -.75, .39, C.iron); chips(9, [C.straw, C.wood, C.dirt], 4.9); break;
    case 'tide':
      chips(26, [C.chalk, 0xaaa78c, 0x8d8063], 5.7); loop(-.4, .4, .51, C.wood);
      for (let n = 0; n < 5; n++) flat(-1.7 + n * .67, -.65, .62, .075, n % 2 ? C.straw : C.wood, n * .08);
      break;
    case 'cable':
      loop(-1, .15, .55, C.iron); loop(.8, -.25, .37, 0x786b55);
      for (let n = 0; n < 6; n++) {
        if (flat(-.5 + n * .28, .75, .23, .07, C.zinc, n * .14))
          ink(-.5 + n * .28, .75, .07, .035, C.rust, n * .14);
      }
      chips(12, [C.dirt, C.wood, C.chalk], 4.9); break;
    case 'drain':
      if (flat(0, 0, 1.32, .55, C.dark)) {
        for (let n = 0; n < 8; n++) ink(-.56 + n * .16, 0, .055, .49, C.zinc);
        for (const x of [-.57, .57]) ink(x, .23, .065, .065, C.rust);
      }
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
  let frontages = 0;
  COUNTY_BUILDINGS.forEach((building, index) => {
    const before = pieces;
    frontage(draw, building, index);
    if (pieces > before) frontages++;
  });
  const places: string[] = [], placePieces: Record<string, number> = {};
  COUNTY_STREET_GRAIN_PLACES.forEach((place, index) => {
    const before = pieces;
    groundStory(draw, place, index * 137 + 1989);
    placePieces[place.name] = pieces - before;
    if (pieces > before) places.push(place.name);
  });
  return { pieces, ...roads, frontages, places, placePieces };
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
    b(x, .266, railZ, .40, .075, .36, C.iron);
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
