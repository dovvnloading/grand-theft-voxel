import type { CityDistrictId } from '../city-content';
import type { Collider } from '../world';
import type { CityBox } from './district-architecture';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';
import { facetedCap, fitRoofBays, sawtoothRoof } from './roof-sections';
import { addressSeed, districtBuildings, type BuildingForm } from '../urban-plan';
import { glazedEntrance, type Part, type Lot, type EntranceLight } from './building-parts';
import { BuildingKit } from './building-kit';
import { buildingDesigns } from './building-designs';
import { buildNarrowRange, hasNarrowSection } from './narrow-buildings';
import { buildArrangement } from './building-arrangements';
import { dressBuildingLife, type BuildingSolid } from './building-life';
import { neighborhoodPaint } from './city-graffiti';
import type { GraffitiMark } from './graffiti-atlas';
import { dressStreetFrontage } from './street-grain';

const gable: RoofProfile = [0, 1, 0, 0];
const crossGable: RoofProfile = [1, 0, 0, 0];
const hip: RoofProfile = [.05, .62, 0, 0];
const pyramid: RoofProfile = [.025, .025, 0, 0];
const mansard: RoofProfile = [.65, .72, 0, 0];
const frontCut: RoofProfile = [.46, 1, 0, 0, 'front'];
const backCut: RoofProfile = [.46, 1, 0, 0, 'back'];

const iron = 0x354650, lead = 0x526270, sandstone = 0xc2b293, bronze = 0xaa8254;
const zinc = [0x668582, 0x7a8384, 0x597481, 0x8c7e70];
const clay = [0x995a43, 0x885044, 0x76514b, 0xa46e52];
const slates = [0x485873, 0x56676d, 0x665968, 0x405767];
const bricks = [0x925e50, 0x966c53, 0x765850, 0xa07860];

function frontageDistance(center: number, half: number, streets: readonly number[]): number {
  const street = streets.reduce((best, road) => Math.abs(road - center) < Math.abs(best - center) ? road : best);
  return Math.sign(street - center) * Math.max(.01, Math.abs(street - center) - half);
}

/** Three closed solids make an eight-sided drum, including the two sloping ends in plan. */
function octagon(part: Part, x: number, z: number, w: number, d: number, from: number, to: number, c: number, finish: FinishId): void {
  part(x, z, w, d * .46, from, to, c, finish);
  part(x, z + d * .365, w, d * .27, from, to, c, finish, frontCut);
  part(x, z - d * .365, w, d * .27, from, to, c, finish, backCut);
}

function chimney(part: Part, x: number, z: number, base: number, top: number, width: number, color: number): void {
  part(x, z, width, width * 1.22, base, top, color);
  part(x, z, width * 1.25, width * 1.46, top - .28, top + .09, sandstone);
  part(x, z, width * .72, width * .87, top + .09, top + .44, 0x675148);
  part(x, z, width * .45, width * .58, top + .44, top + .455, 0x203034);
}

function wharf(lot: Lot): void {
  const { w, d, h, wall, seed, side, part } = lot;
  const family = seed % 3, metal = zinc[(seed >>> 5) % 4];
  const mainW = w * (family === 1 ? .68 : .61), wingW = w - mainW, mainX = -side * wingW / 2, wingX = side * mainW / 2;
  const floor = h * .38, eave = h * .77, ridge = h + 1.2;
  part(0, 0, w, d, 0, floor, wall, Finish.weatherboard);
  part(0, 0, w - .15, d - .15, floor, floor + .08, 0x63635a, Finish.roof);
  part(mainX, -d * .04, mainW, d * .92, floor, eave, wall, Finish.weatherboard);
  part(mainX, -d * .04, mainW + .3, d * .92 + .28, eave - .26, eave, 0xdec7a3);
  if (family === 0) {
    // A tall gambrel provided headroom for lofts full of sails.
    part(mainX, -d * .04, mainW + .44, d * .92 + .44, eave, eave + (ridge - eave) * .67, metal, Finish.zinc, [.68, 1, 0, 0]);
    part(mainX, -d * .04, mainW * .68 + .29, d * .92 + .44, eave + (ridge - eave) * .67, ridge, metal, Finish.zinc, gable);
  } else {
    part(mainX, -d * .04, mainW + .44, d * .92 + .44, eave, ridge, family === 1 ? clay[(seed >>> 7) % 4] : metal,
      family === 1 ? Finish.tile : Finish.zinc, [.015, 1, side * .18, 0]);
  }
  const wingTop = h * .55;
  part(wingX, d * .09, wingW, d * .72, floor, wingTop, 0x647a76, Finish.weatherboard);
  part(wingX, d * .09, wingW + .25, d * .72 + .3, wingTop, wingTop + Math.min(2.5, wingW * .27), metal, Finish.zinc, [.02, 1, -side * .49, 0]);
  const front = d * .42;
  if (lot.kind === 'office' || lot.kind === 'rowhouse') {
    const tw = Math.min(mainW * .43, 6.4), tx = mainX + side * mainW * .19;
    part(tx, front - d * .10, tw, d * .19, floor, h + .3, 0xa5b5a7, Finish.sash);
    part(tx, front - d * .10, tw + .38, d * .19 + .35, h + .3, h + 2.38, metal, Finish.zinc, pyramid);
    part(mainX, front + .21, mainW * .85, .98, floor + .2, floor + .51, 0xc9bd99);
    glazedEntrance(part, mainX, d / 2, Math.min(3.1, mainW * .67), Math.min(3.05, floor), 0xab9a7b);
  } else {
    const opening = Math.min(mainW * .57, 10), yTop = Math.min(eave - .5, 5.7);
    part(mainX, d / 2 + .06, opening, .17, .28, yTop, 0x324b50);
    for (const s of [-1, 1]) part(mainX + s * opening * .25, d / 2 + .17, opening * .47, .09, .34, yTop - .28, 0x827c66, Finish.zinc);
    part(mainX, (front + d / 2) * .5 + .27, opening + 1, d / 2 - front + 1.1, yTop, yTop + .33, 0x648381, Finish.zinc);
    part(mainX, d / 2 + .83, opening * .37, .16, yTop - .10, yTop + .04, 0xe0bc88, Finish.paint, undefined, .45);
    lot.light?.(mainX, d / 2 + 1.8, 0xe9be89, 12, .17, yTop);
    part(mainX, front + .26, mainW * .25, .17, eave - .7, eave + 1.25, 0xb9a37c);
    part(mainX, front + .45, .35, 2.4, eave + .92, eave + 1.22, iron);
  }
  part(wingX, d * .45 + .16, wingW * .78, .54, wingTop - .42, wingTop - .18, 0xe1c48a);
}

function walkups(lot: Lot): void {
  const { w, d, h, seed, side, part } = lot;
  const units = Math.max(1, Math.min(5, Math.round(w / 9))), pitch = w / units, base = h * .30;
  part(0, 0, w, d, 0, base, bricks[(seed >>> 4) % 4], Finish.brick);
  part(0, 0, w - .13, d - .13, base, base + .09, 0x6b625c, Finish.roof);
  for (let i = 0; i < units; i++) {
    const n = (seed >>> (i * 4)) & 15, x = -w / 2 + (i + .5) * pitch, setback = (n % 3) * .56;
    const deep = d * (.54 + (n % 3) * .055), front = d / 2 - setback, z = front - deep / 2;
    const wallTop = h * (.70 + ((n + i) % 4) * .048), roofTop = wallTop + Math.min(3.3, pitch * .35);
    const brick = bricks[(n + i) % 4], covering = n % 3 === 0 ? slates[n % 4] : clay[(n + 1) % 4];
    part(x, z, pitch - .16, deep, base, wallTop, brick, Finish.brick);
    part(x, z, pitch - .08, deep + .35, wallTop - .28, wallTop, 0xb49b83);
    part(x, z, pitch - .04, deep + .37, wallTop, roofTop, covering, n % 3 === 0 ? Finish.slate : Finish.tile, n % 3 === 2 ? crossGable : gable);
    const rearW = pitch * (n % 2 ? .56 : .72), rearD = d - deep - setback, rx = x + side * (pitch - rearW) * .38;
    const rearTop = Math.min(wallTop - 1.2, h * .61 + (n % 2) * 1.2);
    part(rx, -d / 2 + rearD / 2, rearW, rearD, base, rearTop, bricks[(n + 1) % 4], Finish.brick);
    part(rx, -d / 2 + rearD / 2, rearW + .15, rearD + .15, rearTop, rearTop + .35, lead, Finish.roof);
    chimney(part, x + pitch * .33, z - deep * .2, wallTop - .18, roofTop + .8, .8, brick);
    const bayW = Math.min(3.5, pitch * .43), bayX = x - pitch * .17;
    part(bayX, front + .06, bayW, 1.0, base - .1, wallTop - 1.15, 0xb5a18a, Finish.sash, frontCut);
    part(bayX, front + .12, bayW + .2, 1.12, wallTop - 1.15, wallTop - .75, covering, Finish.slate, frontCut);
    const awningW = pitch * .74, cloth = [0xb17056, 0x59827b, 0x657b92, 0xad925d][n % 4];
    glazedEntrance(part, x - pitch * .11, d / 2, Math.min(2.2, pitch * .37), 2.72, 0x876b54);
    if (i === 0 && seed % 3 === 0) lot.light?.(x - pitch * .11, d / 2 + 1.65, 0xd69f70, 9, .11, 2.72);
    for (let strip = 0; strip < 5; strip++) part(x + (strip - 2) * awningW / 5, d / 2 + .28, awningW / 5, 1.08, 2.85, 3.22, strip % 2 ? 0xd3c4a3 : cloth);
  }
}

function works(lot: Lot): void {
  const { w, d, h, seed, side, wall, part } = lot, family = seed % 3;
  const mainW = w * (family === 2 ? .61 : .74), annexW = w - mainW, x = -side * annexW / 2, ax = side * mainW / 2;
  const plinth = h * .34, eave = h * .69, roofTop = h + .85;
  part(0, 0, w, d, 0, plinth, wall, Finish.steel);
  part(0, 0, w - .16, d - .16, plinth, plinth + .07, 0x5d6363, Finish.roof);
  part(x, -d * .025, mainW, d * .95, plinth, eave, wall, Finish.steel);
  if (family !== 2) {
    sawtoothRoof(part, x, -d * .025, mainW + .15, d * .95 + .18, eave, roofTop - eave,
      lot.north ?? 'back', [zinc[(seed >>> 6) % 4], Finish.zinc]);
  } else {
    part(x, -d * .025, mainW + .25, d * .95 + .18, eave, eave + (roofTop - eave) * .72, 0x758385, Finish.zinc, [.65, 1, 0, 0]);
    part(x, -d * .025, mainW * .65 + .15, d * .95 + .18, eave + (roofTop - eave) * .72, roofTop, 0x91a4a4, Finish.zinc, [.30, 1, 0, 0]);
    part(x, -d * .025, mainW * .24, d * .67, roofTop, roofTop + 1.09, 0x78a2a5, Finish.skylight);
    part(x, -d * .025, mainW * .29, d * .69, roofTop + 1.09, roofTop + 1.38, iron);
  }
  const annexTop = h * .49, az = d * .14;
  part(ax, az, annexW, d * .58, plinth, annexTop, 0x887763, Finish.steel);
  part(ax, az, annexW + .17, d * .58 + .16, annexTop, annexTop + .30, lead, Finish.zinc);
  const stack = Math.min(annexW * .37, 2.65), sz = az - d * .18;
  octagon(part, ax, sz, stack, stack, annexTop, h + 2.2, 0x895b42, Finish.paint);
  for (const y of [h - .98, h + .78]) octagon(part, ax, sz, stack + .16, stack + .16, y, y + .34, 0xd4b28a, Finish.paint);
  octagon(part, ax, sz, stack + .38, stack + .38, h + 2.2, h + 2.52, iron, Finish.paint);
  const bays = Math.max(1, Math.floor(mainW / 7)), door = Math.min(mainW / bays * .69, 6);
  const zFront = d * .45;
  for (let i = 0; i < bays; i++) {
    const bx = x - mainW / 2 + (i + .5) * mainW / bays;
    part(bx, d / 2 + .08, door, .19, .15, Math.min(eave - .48, 4.8), 0x526773, Finish.zinc);
    part(bx - door * .52, d / 2 + .16, .35, .37, .18, Math.min(eave - .24, 5), 0xcc9551);
  }
  part(x, (zFront + d / 2) * .5 + .3, mainW + .35, d / 2 - zFront + 1.12, eave - .92, eave - .57, 0xc89856);
  part(x, d / 2 + .84, mainW * .28, .15, eave - .96, eave - .81, 0xe3c095, Finish.paint, undefined, .45);
  lot.light?.(x, d / 2 + 1.8, 0xe3c095, 15, .20, eave - .92);
}

function civic(lot: Lot): void {
  const { w, d, h, wall, seed, side, part } = lot, family = seed % 3;
  const base = h * .31, tint = [0xb1aba0, 0xa8b0a8, 0xb7ac98, 0x9daaa9][(seed >>> 7) % 4];
  part(0, 0, w, d, 0, base, wall, Finish.civicStone);
  part(0, 0, w + .20, d + .20, base - .39, base, 0xbeb7a6);
  part(0, 0, w - .37, d - .37, base, base + .08, 0x9c9d91, Finish.terrace);
  if (family === 0 || (w > 25 && family === 1)) {
    // A real U in plan. The planted or glazed light court rests on the lower plinth.
    const wing = w * (family === 0 ? .24 : .29), rear = d * .31, back = -d / 2 + rear / 2;
    part(0, back, w, rear, base, h * .85, tint, Finish.civicStone);
    part(0, back, w + .22, rear + .20, h * .85, h * .85 + .38, lead, Finish.zinc);
    for (const s of [-1, 1]) {
      const wx = s * (w - wing) / 2, len = d * (s === side ? .68 : .49), z = -d / 2 + rear + len / 2, top = h * (s === side ? .95 : .72);
      part(wx, z, wing, len, base, top, tint, Finish.civicStone);
      part(wx, z, wing + .19, len + .23, top, top + .31, 0x829595, Finish.zinc);
    }
    const courtW = w - 2 * wing;
    part(0, d * .025, courtW * .69, d * .23, base + .04, base + 1.52, 0x73969b, Finish.skylight, [.56, .64, 0, 0]);
    for (const s of [-1, 1]) part(s * courtW * .38, d * .12, .32, d * .30, base + .05, base + .48, 0x7a8a78);
  } else {
    const sx = side * w * .12;
    part(sx, -d * .12, w * .71, d * .76, base, h * .72, tint, Finish.civicStone);
    part(sx, -d * .12, w * .72, d * .77, h * .72, h * .72 + .32, 0xc8c2b3);
    const tw = w * .44, tz = -d * .19;
    part(sx, tz, tw, d * .51, h * .72, h, 0x91a29e, Finish.civicStone);
    part(sx, tz, tw + .26, d * .51 + .24, h, h + .43, lead, Finish.zinc);
    part(-side * w * .30, d * .16, w * .22, d * .45, base, h * .65, 0x698b8d, Finish.skylight);
  }
  const fw = Math.min(w * .70, 19), front = d / 2, porch = Math.min(base + .65, 5.55);
  for (const s of [-1, 1]) {
    const px = s * w * .30, pz = d * .38;
    part(px, pz, w * .19, 1.50, base + .08, base + .48, 0xb8b4a5);
    part(px, pz, w * .175, 1.31, base + .48, base + .85, 0x5e7868, Finish.lawn);
  }
  glazedEntrance(part, 0, front, fw * .57, Math.min(4.1, porch - .25), 0x716c56);
  for (let i = 0; i < 4; i++) part((i / 3 - .5) * fw * .85, front + .35, .69, .68, .18, porch, sandstone);
  part(0, front + .42, fw, 2.05, porch, porch + .48, tint);
  part(0, front + .44, fw * .85, 2.02, porch + .48, porch + 1.66, 0xc8beaa, Finish.civicStone, gable);
  lot.light?.(0, front + 2, 0xe0bf90, 12, .17, porch);
}

function villas(lot: Lot): void {
  const { w, d, h, seed, side, part } = lot, family = seed % 3;
  const stone = [0xc6baa4, 0xb4b7ab, 0xcbb799, 0xb8aaa6][(seed >>> 6) % 4], slate = slates[(seed >>> 3) % 4];
  const base = h * .33, bw = w * .66, bx = -side * w * .15, bd = d * .77, bz = -d * .09;
  const rw = bw + .45, rd = bd + .45, profile = family === 0 ? mansard : hip;
  const runX = rw * (1 - profile[0]) / 2, runZ = rd * (1 - profile[1]) / 2;
  const top = h + 1.4, upperRise = family === 0 ? Math.min(1.35, rw * .10, rd * .09) : 0;
  const breakY = top - upperRise, eave = Math.max(h * .73, breakY - Math.min(runX, runZ) * (family === 0 ? 1.78 : 1.03));
  part(0, 0, w, d, 0, base, stone, Finish.sash);
  part(0, 0, w - .18, d - .18, base, base + .09, 0xaaa18e, Finish.terrace);
  part(bx, bz, bw, bd, base, eave, stone, Finish.sash);
  part(bx, bz, bw + .35, bd + .35, eave - .36, eave, 0xe3d3b2);
  part(bx, bz, rw, rd, eave, breakY, slate, Finish.slate, profile);
  if (family === 0) part(bx, bz, rw * profile[0], rd * profile[1], breakY, top, slate, Finish.slate, [.04, .60, 0, 0]);
  const ridgeLength = family === 0 ? rd * profile[1] * .60 : rd * profile[1];
  part(bx, bz, .19, ridgeLength, top - .07, top + .07, lead);
  const wx = side * w * .29, wz = d * .18, ww = w * .39, wd = d * .50;
  const low = Math.max(h * .55, h * .81 - (wd + .28) * .46);
  part(wx, wz, ww, wd, base, low, family === 2 ? 0x849b91 : stone, family === 2 ? Finish.skylight : Finish.sash);
  part(wx, wz, ww + .28, wd + .28, low, h * .81, family === 2 ? 0x83a5a2 : slate, family === 2 ? Finish.skylight : Finish.slate, crossGable);
  const front = bz + bd * .5, doorX = bx - side * bw * .12;
  part(doorX, front + .57, bw * .39, 1.93, base - .18, eave - .95, stone, Finish.sash, frontCut);
  part(doorX, front + .62, bw * .42, 2.11, eave - .95, eave + .72, slate, Finish.slate, pyramid);
  // A dormer's front sash clears the slate, and its ridge dies into the main
  // pitch. Reserve the whole cheek width before selecting the number of bays.
  const setback = Math.min(.48, runZ * .17), face = bz + rd / 2 - setback;
  const lowerRise = breakY - eave, sill = eave + lowerRise * setback / runZ + .12;
  const head = sill + 1.23, dormerPeak = head + .71;
  const dw = Math.min(2.12, rw * .32);
  const clearance = rw / 2 - runX * (dormerPeak - eave) / lowerRise - (dw + .30) / 2;
  if (dormerPeak < breakY - .08 && clearance > .05) {
    const count = Math.min(3, 1 + Math.floor(clearance * 2 / (dw + 1.35)));
    const deep = runZ * (dormerPeak - eave) / lowerRise - setback + .18;
    for (let i = 0; i < count; i++) {
      const x = bx + (count === 1 ? 0 : (2 * i / (count - 1) - 1) * clearance * .84);
      part(x, face - deep / 2, dw, deep, eave, head, stone, Finish.paint);
      part(x, face - deep / 2 + .065, dw + .28, deep + .13, head, dormerPeak, slate, Finish.slate, gable);
      part(x, face + .043, dw * .67, .12, sill, head - .12, 0x546f77, Finish.glass);
      part(x, face + .10, .085, .09, sill, head - .12, 0xd9ccae);
      part(x, face + .11, dw * .73, .10, sill + .50, sill + .58, 0xd9ccae);
      part(x, face + .08, dw * .85, .32, sill - .10, sill + .03, sandstone);
    }
  }
  if (family === 1) {
    const tx = bx - side * bw * .31, tz = bz - bd * .31, tw = Math.min(bw * .46, 6.6);
    octagon(part, tx, tz, tw, tw, eave - .55, top + .27, stone, Finish.sash);
    octagon(part, tx, tz, tw + .25, tw + .25, top + .27, top + .54, bronze, Finish.paint);
    facetedCap(part, tx, tz, tw + .32, top + .54, top + 2.1, [0x66877d, Finish.copper]);
  } else chimney(part, bx - side * bw * .25, bz - bd * .24, eave - .1, top + 1.05, 1.03, 0x90705f);
  const portW = Math.min(w * .45, 8.3), porch = h * .34;
  glazedEntrance(part, doorX, d / 2, Math.min(2.8, portW * .60), Math.min(3.35, porch - .30), 0x8e806c);
  for (const s of [-1, 1]) part(doorX + s * portW * .39, d / 2 + .28, .45, .52, .12, porch, 0xddcdb1);
  part(doorX, d / 2 + .14, portW, 1.85, porch, porch + .32, stone);
}

function nightDistrict(lot: Lot): void {
  const { w, d, h, seed, side, part } = lot;
  const family = lot.form === 'rotunda-hotel' ? 1 : lot.form === 'fan-cinema' ? 2 : 0;
  const wall = [0x54485b, 0x60505b, 0x495664, 0x574e55][(seed >>> 4) % 4];
  const band = [0xb48a6a, 0x8e9ca4, 0x9d8b77, 0x738c94][(seed >>> 7) % 4];
  const neon = [0xe8968f, 0x8cc8cc, 0xc399c5, 0xeab772][(seed >>> 9) % 4];
  const podium = h * (family === 1 ? .53 : .40);
  part(0, 0, w, d, 0, podium, wall, Finish.deco);
  part(0, 0, w + .2, d + .2, podium - .28, podium + .07, band);
  part(0, 0, w - .37, d - .37, podium + .07, podium + .15, 0x675a63, Finish.terrace);
  const tx = side * w * .135, tz = -d * .13, tw = w * (family === 2 ? .52 : .67), td = d * (family === 1 ? .60 : .68);
  if (family === 1) {
    octagon(part, tx, tz, tw, td, podium + .07, h * .82, wall, Finish.deco);
    octagon(part, tx, tz, tw + .31, td + .31, h * .82, h * .82 + .31, band, Finish.paint);
    octagon(part, tx, tz, tw * .74, td * .67, h * .82 + .31, h + .25, wall, Finish.deco);
    octagon(part, tx, tz, tw * .77, td * .70, h + .25, h + .55, band, Finish.paint);
    octagon(part, tx, tz, tw * .73, td * .66, h + .55, h + .60, 0x57565d, Finish.roof);
    part(tx, tz, tw * .43, td * .43, h + .55, h + 2.65, 0x729099, Finish.skylight, pyramid, 0, Math.PI / 4);
    part(tx, tz, .30, .30, h + 2.53, h + 3.25, bronze);
  } else if (family === 2) {
    // A cinema's tall street blade and its fan-shaped projection house sit at opposite ends of the roof.
    const houseX = side * w * .19, houseZ = -d * .19, top = h * .82;
    part(houseX, houseZ, w * .55, d * .51, podium + .15, top, wall, Finish.deco, backCut);
    part(houseX, houseZ, w * .56, d * .52, top, top + .25, band, Finish.paint, backCut);
    part(houseX, houseZ, w * .46, d * .39, top + .25, h * .94, wall, Finish.deco, backCut);
    // This rectangle sits entirely on the tapered upper roof of the projection house.
    const fanWidth = w * .25, fanDepth = d * .29, fanZ = houseZ + d * .025;
    const fins = [-2, -1, 0, 1, 2].map(i => ({
      x: i * fanWidth * .18, z: Math.abs(i) * d * .013,
      width: Math.min(1.14, w * .044), depth: d * (.30 - .021 * Math.abs(i)),
      yaw: i * .29, peak: h + 1.78 - Math.abs(i) * .44,
    }));
    for (const fin of fitRoofBays(fins, fanWidth, fanDepth)) {
      const x = houseX + fin.x, z = fanZ + fin.z;
      part(x, z, fin.width, fin.depth, h * .94 - .10, fin.peak, band, Finish.paint, undefined, 0, fin.yaw);
      part(x, z, fin.width * .44, fin.depth, fin.peak, fin.peak + .12, neon, Finish.paint, undefined, .45, fin.yaw);
    }
    const bladeX = -side * w * .29, bladeZ = d * .16, depth = d * .40;
    part(bladeX, bladeZ, w * .19, depth, podium + .15, h * .79, wall, Finish.deco, frontCut);
    for (let i = 0; i < 3; i++) {
      const z = bladeZ + depth * (.15 + i * .12), peak = h + 2.2 - i * .73;
      part(bladeX, z, w * (.12 - i * .020), depth * .15, h * .78, peak, band);
      part(bladeX, z, w * (.091 - i * .016), depth * .10, peak, peak + .10, neon, Finish.paint, undefined, .45);
    }
  } else {
    part(tx, tz, tw, td, podium + .07, h * .77, wall, Finish.deco);
    part(tx, tz, tw + .18, td + .18, h * .77, h * .77 + .28, band);
    const tallX = tx + side * tw * .10, tallZ = tz - td * .08;
    part(tallX, tallZ, tw * .72, td * .67, h * .77 + .28, h * .96, wall, Finish.deco);
    part(tallX, tallZ, tw * .73, td * .68, h * .96, h * .96 + .23, band);
    for (let i = 0; i < 3; i++) {
      const width = tw * (.53 - i * .115), peak = h + .54 + i * .80;
      part(tallX, tallZ, width, td * (.42 - i * .075), i === 0 ? h * .96 + .23 : peak - .81, peak, wall, Finish.deco);
      part(tallX, tallZ + td * (.42 - i * .075) * .5, width, .15, peak - .18, peak, neon, Finish.paint, undefined, i === 2 ? .45 : .10);
    }
    const bayX = -side * w * .31;
    part(bayX, d * .08, w * .28, d * .60, podium + .07, h * .62, 0x60717b, Finish.deco, frontCut);
  }
  const front = d / 2, mx = -side * w * .12, canopy = Math.min(w * .62, 15), y = Math.min(5.6, podium);
  glazedEntrance(part, mx, front, canopy * .64, Math.min(y - .52, 3.6), band);
  part(mx, front + .09, canopy, 2.72, y - .4, y, band, Finish.paint, frontCut);
  part(mx, front + .11, canopy * .96, 2.74, y, y + .14, neon, Finish.paint, frontCut, .45);
  part(mx, front + .04, canopy * .88, 2.41, y + .14, y + .23, 0x586370, Finish.zinc, frontCut);
  lot.light?.(mx, front + 2.15, neon, 14, .20, y);
  for (let i = 0; i < 3; i++) {
    const x = mx + side * (canopy * .35 + i * .48);
    part(x, front - .08, .37, .65, 1.1, podium + 2.15 - i * .62, band);
  }
}

const originalDesigns = {
  'boat-loft': wharf, 'walk-ups': walkups, 'rail-works': works, 'civic-court': civic, villa: villas,
  'deco-hotel': nightDistrict, 'rotunda-hotel': nightDistrict, 'fan-cinema': nightDistrict,
} satisfies Record<Exclude<BuildingForm, keyof typeof buildingDesigns>, (lot: Lot) => void>;

const builders: Partial<Record<BuildingForm, (lot: Lot) => void>> = originalDesigns;
const programs: Partial<Record<BuildingForm, (kit: BuildingKit) => void>> = buildingDesigns;

export function buildNeighborhoodBuilding(box: CityBox, building: Collider, district: CityDistrictId,
  roads: { vertical: readonly number[]; horizontal: readonly number[] }, illuminate?: EntranceLight, wideCanopy = false,
  addPaint?: (mark: GraffitiMark) => void): number {
  const dx = frontageDistance(building.x, building.width / 2, roads.vertical);
  const dz = frontageDistance(building.z, building.depth / 2, roads.horizontal);
  const seed = addressSeed(building.id);
  const eastWest = Math.abs(dx) < Math.abs(dz) || (Math.abs(dx) === Math.abs(dz) && (seed & 1) === 1);
  const turn = eastWest ? (dx > 0 ? 1 : 3) : (dz > 0 ? 0 : 2);
  const cs = [1, 0, -1, 0][turn], sn = [0, 1, 0, -1][turn], angle = turn * Math.PI / 2;
  const w = eastWest ? building.depth : building.width, d = eastWest ? building.width : building.depth;
  const solids: BuildingSolid[] = [];
  const part: Part = (x, z, width, depth, bottom, top, color, finish = Finish.paint, profile, glow = 0, yaw = 0) => {
    solids.push([x, z, width, depth, bottom, top, color, finish, profile, glow, yaw]);
    box(color, building.x + cs * x + sn * z, (bottom + top) / 2, building.z - sn * x + cs * z, width, top - bottom, depth, glow, angle + yaw, finish, profile);
  };
  const light: EntranceLight | undefined = illuminate && ((x, z, color, size, strength, height) =>
    illuminate(building.x + cs * x + sn * z, building.z - sn * x + cs * z, color, size, strength, height));
  const form = building.buildingForm ?? districtBuildings[district][seed % districtBuildings[district].length];
  const north = (['back', 'right', 'front', 'left'] as const)[turn];
  const lot: Lot = { form, w, d, h: building.height, wall: building.color ?? 0x716f62, seed, side: (seed & 8) ? 1 : -1, north, part, light, wideCanopy, kind: building.kind };
  const program = programs[form];
  const layout = building.buildingLayout ?? 'street-house';
  if (Math.min(w, d) < 14 && Math.max(w, d) > Math.min(w, d) * 1.8 && hasNarrowSection(form)) {
    buildNarrowRange(lot, form, district, layout);
  } else buildArrangement(lot, district, layout,
    program ? inner => program(new BuildingKit(inner, district)) : builders[form]!);
  dressBuildingLife(lot, district, solids);
  // The north-up gameplay camera looks from +z. Prefer that real exposed
  // support after undoing the address's local rotation, rather than selecting
  // an edge-on or rear-facing wall just because it is the local front.
  const art = !wideCanopy && addPaint ? neighborhoodPaint(district, seed) : undefined;
  return dressStreetFrontage(lot, district, solids, (4 - turn) % 4, art && addPaint ? (x, z, yaw) =>
    addPaint({ art, x: building.x + cs * x + sn * z, z: building.z - sn * x + cs * z, y: .50,
      yaw: yaw + angle, width: 2.14, height: .64, tilt: seed & 2 ? -.045 : .03,
      opacity: .58 + (seed % 7) * .033 }) : undefined);
}
