import { frontDoorX, type Lot, type Region } from '../regions/atlas';
import type { CityBatch } from './city';
import type { CityBox } from './district-architecture';
import { facadeBays, Finish, type FinishId } from './city-surfaces';
import { member, partsAt } from './structural-members';
import type { Part } from './building-parts';

type Plate = (text: string, x: number, y: number, z: number, width: number,
  ink?: string, ground?: string, front?: number, pitch?: number) => void;

interface Building {
  lot: Lot;
  b: CityBox;
  part: Part;
  w: number;
  d: number;
  h: number;
  f: number;
  face: number;
  door: number;
  seed: number;
  accent: number;
  trim: number;
}

const iron = 0x485b56;
const zinc = 0x84918a;
const soot = 0x4c514b;
const timber = 0x8b7357;
const glass = 0x78928a;

/** Dress the existing, collidable shells. Large roof pieces stay above their
 * parcels; the receiving doors and street-side working aprons stay open. */
export function dressInlandArchitecture(batch: CityBatch, lot: Lot, region: Region, plate: Plate): void {
  if (region.id !== 'northbank' && region.id !== 'upper') return;
  const { x, z, width: w, depth: d, height: h, front: f, variant: seed } = lot;
  const b: CityBox = (color, u, y, v, width, height, depth, glow, yaw, finish, profile) =>
    batch.box(color, x + u, y, z + v, width, height, depth, glow, yaw, finish, profile);
  const k: Building = {
    lot, b, part: partsAt(b, 0, 0), w, d, h, f, face: f * d / 2,
    door: frontDoorX(lot) - x, seed,
    accent: region.districts.find(district => district.name === lot.district)?.accent ?? 0x718578,
    trim: region.id === 'northbank' ? [0xb6a58b, 0xbcb198, 0xa99e89][seed % 3] : 0xc0b59a,
  };
  const industrial = ['mill', 'depot', 'pump', 'barn'].includes(lot.form);
  const residential = ['terrace', 'court', 'cottage'].includes(lot.form);
  if (region.id === 'northbank') {
    masonry(k, industrial);
    if (lot.form === 'mill') millRoof(k);
    else if (lot.form === 'depot') depot(k);
    else if (residential) homes(k, false);
    else if (lot.form === 'shop' && lot.id !== 'north-canteen') shopfront(k);
  } else {
    if (residential) homes(k, true);
    else if (lot.form === 'barn') barn(k);
    else if (lot.form === 'depot' || lot.form === 'pump') depot(k);
    else if (lot.form === 'shop') shopfront(k);
    else civicEdges(k);
  }
  rainwater(k, industrial);
  inlandLandmark(k, plate);
}

function perimeter(k: Building, y: number, height: number, projection: number, color: number, finish: FinishId): void {
  const { b, w, d } = k;
  for (const side of [-1, 1]) {
    b(color, 0, y, side * (d / 2 + projection * .3), w + projection, height, projection, 0, 0, finish);
    b(color, side * (w / 2 + projection * .3), y, 0, projection, height, d + projection, 0, 0, finish);
  }
}

function masonry(k: Building, industrial: boolean): void {
  const { b, w, d, h, f, face, door, lot, trim } = k;
  const civic = lot.form === 'hospital' || lot.form === 'hall';
  const mortar = civic ? 0xc3bba5 : trim;
  perimeter(k, h - .30, .19, .24, 0x6e6a5b, Finish.brick);
  perimeter(k, h - .04, .29, .36, mortar, Finish.limestone);
  perimeter(k, h + .27, .14, .58, 0x8f8e7c, Finish.limestone);
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    b(civic ? 0xb0aa95 : 0x967c64, side * (w / 2 - .13), h / 2,
      end * (d / 2 - .13), .49, h - .25, .49, 0, 0, civic ? Finish.civicStone : Finish.brick);
    b(mortar, side * (w / 2 - .13), .58, end * (d / 2 - .13), .63, .77, .63, 0, 0, Finish.limestone);
  }
  // The plinth terminates at the real entrance and at the industrial shutter.
  const openings = [[door - 1.15, door + 1.15]];
  if (industrial) {
    const bay = w * .27, half = Math.min(5, w * .34) / 2 + .22;
    openings.push([bay - half, bay + half]);
  }
  let cursor = -w / 2 + .36;
  for (const [left, right] of openings.sort((a, b) => a[0] - b[0])) {
    const end = Math.min(w / 2 - .36, left);
    if (end > cursor) b(0x777b6c, (cursor + end) / 2, .51, face + f * .05, end - cursor, .55, .17, 0, 0, Finish.limestone);
    cursor = Math.max(cursor, right);
  }
  if (cursor < w / 2 - .36) b(0x777b6c, (cursor + w / 2 - .36) / 2, .51, face + f * .05,
    w / 2 - .36 - cursor, .55, .17, 0, 0, Finish.limestone);
  b(0x737565, 0, .51, -face - f * .035, w - .65, .55, .15, 0, 0, Finish.limestone);

  const finish = civic ? Finish.civicStone : industrial && lot.form !== 'mill' ? Finish.steel : Finish.brick;
  const { count, pitch } = facadeBays(w, finish);
  const floor = civic ? 3.85 : finish === Finish.steel ? 4.15 : 3.2;
  const sillOffset = finish === Finish.steel ? 1.75 : .85;
  const paneHeight = civic ? 2.1 : finish === Finish.steel ? 1.35 : 1.62;
  const paneWidth = Math.min(pitch * .68, civic ? 2.16 : finish === Finish.steel ? 3.16 : 1.72);
  const stride = count > 10 ? 2 : 1;
  // Match the existing facade shader's bays rather than painting a second grid.
  for (let row = 1; row * floor + sillOffset + paneHeight < h - .2; row++) {
    const sill = row * floor + sillOffset;
    for (let i = 0; i < count; i += stride) {
      const u = -w / 2 + .4 + (i + .5) * pitch;
      b(mortar, u, sill - .06, face + f * .15, paneWidth + .28, .18, .38, 0, 0, Finish.limestone);
      if (lot.form !== 'depot') b(industrial ? 0xa78a6b : mortar, u, sill + paneHeight + .11,
        face + f * .09, paneWidth + .25, .20, .25, 0, 0, industrial ? Finish.brick : Finish.limestone);
      if (row === 1 && i % 2 === 0) b(0x9c9882, u, sill - .06, -face - f * .12, paneWidth + .22, .17, .31, 0, 0, Finish.limestone);
    }
  }
  if (industrial) {
    for (let i = 1; i < count; i += 2) {
      const u = -w / 2 + .4 + i * pitch;
      b(0x9b7a5e, u, (h + 4.5) / 2, face + f * .06, .38, Math.max(.2, h - 4.5), .29, 0, 0, Finish.brick);
    }
    for (let u = -w / 2 + 1.1; u < w / 2 - .7; u += 2.8)
      b(mortar, u, h - .55, face + f * .14, .59, .26, .32, 0, 0, Finish.brick);
  }
}

function millRoof(k: Building): void {
  const { b, part, w, d, h, f, face, trim, seed } = k;
  const spans = Math.max(2, Math.floor(w / 7)), sw = w / spans;
  // The original glazed monitors become framed north-light sawteeth. Their
  // short zinc pitches give the works a different silhouette from housing.
  for (let i = 0; i < spans; i++) {
    const u = -w / 2 + (i + .5) * sw, rw = sw * .74, rd = d * .67;
    b(seed % 2 ? 0x657b73 : 0x7d8274, u, h + 2.03, 0, rw + .18, 1.20, rd + .13,
      0, 0, Finish.zinc, [.025, 1, .36, 0]);
    b(zinc, u + rw * .36, h + 2.65, 0, .18, .16, rd + .23, 0, 0, Finish.zinc);
    for (const side of [-1, 1]) {
      b(iron, u + side * rw / 2, h + .84, 0, .14, 1.20, rd + .06, 0, 0, Finish.steel);
      b(iron, u, h + .28, side * rd / 2, rw + .12, .16, .15, 0, 0, Finish.steel);
      member(part, [u - rw / 2, h + 1.45, side * (rd / 2 + .04)],
        [u + rw * .36, h + 2.66, side * (rd / 2 + .04)], .12, .14, [zinc, Finish.zinc]);
    }
    for (let v = -rd / 2 + 2; v < rd / 2; v += 4.8)
      b(iron, u + rw / 2 + .02, h + .85, v, .13, 1.18, .15, 0, 0, Finish.steel);
  }
  const bay = w * .27, width = Math.min(5, w * .34);
  b(iron, bay, 4.45, face + f * .45, width + .9, .26, 1.10, 0, 0, Finish.steel);
  for (const side of [-1, 1]) {
    const u = bay + side * (width / 2 + .19);
    b(trim, u, 2.22, face + f * .16, .26, 4.26, .44, 0, 0, Finish.limestone);
    b(0xc3aa6c, u, .65, face + f * .40, .28, 1.05, .18);
    b(soot, u, .72, face + f * .51, .29, .18, .05);
  }
  for (const side of [-1, 1]) {
    const u = side * w * .39;
    b(iron, u, Math.min(h - 1.15, 6.0), face + f * .18, .75, .12, .08, 0, 0, Finish.castIron);
    b(iron, u, Math.min(h - 1.15, 6.0), face + f * .18, .12, .75, .08, 0, 0, Finish.castIron);
  }
}

function depot(k: Building): void {
  const { b, part, w, d, h, f, face, accent, lot } = k;
  perimeter(k, h + .44, .17, .42, zinc, Finish.zinc);
  const bay = w * .27, width = Math.min(5, w * .34);
  b(iron, bay, 4.41, face + f * .16, width + .65, .24, .45, 0, 0, Finish.steel);
  for (const side of [-1, 1]) {
    const u = bay + side * (width / 2 + .17);
    b(accent, u, 2.2, face + f * .13, .20, 4.18, .34, 0, 0, Finish.steel);
    member(part, [u, 4.33, face + f * .17], [u, 4.68, face + f * .75], .11, .12, [iron, Finish.steel]);
  }
  b(0x9c9d8e, bay, 4.73, face + f * .42, width + .95, .16, .91, 0, 0, Finish.zinc);
  const cabinet = -w * .39;
  b(0x758174, cabinet, 1.63, face + f * .21, .79, 1.12, .36, 0, 0, Finish.steel);
  b(0xb8b093, cabinet, 1.91, face + f * .40, .43, .24, .025);
  b(iron, cabinet, 2.88, face + f * .14, .09, 1.42, .10, 0, 0, Finish.steel);
  for (let i = 0; i < 5; i++) b(iron, -w / 2 - .07, h * .57 - .55 + i * .24, -f * d * .20, .16, .10, 2.3, 0, 0, Finish.steel);
  if (lot.form === 'pump') {
    // Rebuilt pressure vessels and inspection valves belong on the pump house.
    for (const side of [-1, 1]) {
      const u = side * w * .21, v = -f * d * .22;
      b(0x768c7a, u, h + 1.33, v, 2.5, 1.78, 2.4, 0, 0, Finish.steel, [.82, .82, 0, 0]);
      for (const y of [.62, 1.16, 1.91]) b(iron, u, h + y, v, 2.61, .14, 2.51, 0, 0, Finish.steel);
      b(zinc, u, h + 2.41, v, .46, .62, .46, 0, 0, Finish.zinc);
      b(0x8d6c4d, u, h + 2.72, v, 1.12, .09, .16, 0, 0, Finish.steel);
    }
    b(iron, 0, h + .71, -f * d * .22, w * .42, .34, .35, 0, 0, Finish.steel);
  }
}

function homes(k: Building, rural: boolean): void {
  const { b, part, lot, w, d, h, f, face, seed, door, trim } = k;
  const wood = lot.form === 'cottage', roof = rural ? [0x6c7d71, 0x806b56, 0x705f54][seed % 3] : 0x716a5c;
  const bays = Math.max(2, Math.floor(w / 6));
  for (const side of [-1, 1]) {
    b(trim, side * (w / 2 - .04), h / 2, face + f * .10, .22, h - .18, .23, 0, 0, wood ? Finish.weatherboard : Finish.limestone);
    b(iron, side * (w / 2 + .50), h + .14, 0, .21, .21, d + 1.08, 0, 0, Finish.zinc);
  }
  b(roof, 0, h + 1.66, 0, Math.max(.8, w * .32), .16, d + .96, 0, 0, Finish.zinc);
  for (let i = 0; i < bays; i++) {
    const u = -w / 2 + (i + .5) * w / bays, post = u - w / bays * .32;
    // Brackets meet the already-built porch posts and canopy, above the path.
    for (const side of [-1, 1]) member(part,
      [post, 2.03, face + f * 1.70], [post + side * .47, 2.48, face + f * 1.70],
      .10, .12, [rural ? timber : trim, Finish.weatherboard]);
    b(rural ? 0x8c967b : 0x918b72, u, 2.47, face + f * 1.91, w / bays - 1.08, .24, .12, 0, 0, Finish.weatherboard);
  }
  if (rural) {
    const u = seed % 2 ? -w * .31 : w * .31;
    if (Math.abs(u - door) > 1.4) {
      b(0xa79b7e, u, 1.03, face + f * .28, 1.63, .30, .48, 0, 0, Finish.weatherboard);
      b(0x576e51, u, 1.28, face + f * .27, 1.38, .31, .34, 0, 0, Finish.foliage);
      if (seed % 3 === 0) b(0xb3905d, u + .40, 1.44, face + f * .25, .29, .19, .23, 0, 0, Finish.flower);
    }
    for (let i = 0; i < 3; i++) b([0xa39a80, 0x969d89, 0xada18b][seed % 3],
      w / 2 + .018, .68 + i * .26, -f * d * .23, .07, .20, d * .28, 0, 0, Finish.weatherboard);
  }
  if (lot.form === 'court') {
    const width = Math.max(3, w * .25), depth = d * .44;
    for (const side of [-1, 1]) b(0xb4a589, side * (width / 2 - .12), h + 2.12,
      f * depth / 2 + f * .07, .24, 2.16, .20, 0, 0, Finish.limestone);
    b(0x8b8b79, 0, h + 3.42, 0, width + .37, .23, depth + .34, 0, 0, Finish.zinc);
  } else if (!rural || seed % 3 === 0) {
    const count = w > 25 ? 2 : 1;
    for (let i = 0; i < count; i++) {
      const u = (i - (count - 1) / 2) * w * .27, v = f * d * .26;
      b(rural ? 0xb2ab8c : 0xa58e73, u, h + 2.04, v, 1.9, 1.1, 2.5, 0, 0, wood ? Finish.weatherboard : Finish.brick);
      b(roof, u, h + 2.83, v, 2.17, .57, 2.77, 0, 0, Finish.slate, [.04, 1, 0, 0]);
      b(trim, u, h + 2.11, v + f * 1.28, 1.44, .94, .14);
      b(glass, u, h + 2.13, v + f * 1.37, 1.13, .68, .07, 0, 0, Finish.skylight);
      b(iron, u, h + 2.13, v + f * 1.42, .09, .72, .05);
    }
  }
  if (!rural && lot.form === 'terrace' && h > 7 && seed % 3 === 0) {
    const u = w * .28, v = face + f * .43, y = 4.02;
    b(0x697568, u, y, v, 2.65, .16, .86, 0, 0, Finish.steel);
    b(iron, u, y + .91, v + f * .38, 2.64, .09, .09, 0, 0, Finish.castIron);
    for (let i = -2; i <= 2; i++) b(iron, u + i * .58, y + .46, v + f * .38, .07, .85, .08, 0, 0, Finish.castIron);
    for (const side of [-1, 1]) b(iron, u + side * 1.28, y + .91, v, .08, .09, .85, 0, 0, Finish.castIron);
  }
  if (seed % 4 === 1) {
    const u = w * .10, v = -f * d * .31;
    b(iron, u, h + 2.72, v, .07, 2.18, .07, 0, 0, Finish.steel);
    b(zinc, u, h + 3.61, v, 1.74, .055, .08, 0, 0, Finish.steel);
    for (let i = -1; i <= 1; i++) b(zinc, u + i * .57, h + 3.61, v, .055, .055, .63, 0, 0, Finish.steel);
  }
}

function barn(k: Building): void {
  const { b, part, w, d, h, f, face, seed, trim } = k;
  const roof = seed % 2 ? 0x748477 : 0x7e7261, rise = Math.min(3.7, w * .24);
  b(roof, 0, h + .48 + rise / 2, 0, w + .60, rise, d + .63, 0, 0, Finish.zinc, [.035, 1, 0, 0]);
  b(zinc, 0, h + .52 + rise, 0, .30, .16, d + .85, 0, 0, Finish.zinc);
  for (const side of [-1, 1]) {
    b(0xafab8d, side * (w / 2 - .04), h / 2, face + f * .13, .23, h - .1, .25, 0, 0, Finish.weatherboard);
    b(iron, side * (w / 2 + .31), h + .43, 0, .20, .19, d + .74, 0, 0, Finish.zinc);
    member(part, [-w / 2, h + .55, side * (d / 2 + .33)], [0, h + .49 + rise, side * (d / 2 + .33)],
      .12, .15, [trim, Finish.weatherboard]);
    member(part, [0, h + .49 + rise, side * (d / 2 + .33)], [w / 2, h + .55, side * (d / 2 + .33)],
      .12, .15, [trim, Finish.weatherboard]);
  }
  const bay = w * .27, width = Math.min(5, w * .34) - .24;
  b(seed % 2 ? 0x6b7c60 : 0x925f49, bay, 2.15, face + f * .40, width, 3.75, .13, 0, 0, Finish.weatherboard);
  b(iron, bay, 4.21, face + f * .46, width + .71, .18, .19, 0, 0, Finish.steel);
  for (const side of [-1, 1]) {
    const u = bay + side * width * .25;
    b(timber, u, .41, face + f * .50, width / 2 - .08, .18, .08, 0, 0, Finish.weatherboard);
    b(timber, u, 3.89, face + f * .50, width / 2 - .08, .18, .08, 0, 0, Finish.weatherboard);
    member(part, [bay + side * .08, .48, face + f * .51], [bay + side * (width / 2 - .08), 3.82, face + f * .51],
      .13, .13, [timber, Finish.weatherboard]);
  }
  const top = h + .50 + rise, v = -f * d * .13;
  b(0xa29b7f, 0, top + .40, v, 1.76, 1.50, 1.80, 0, 0, Finish.weatherboard);
  for (const side of [-1, 1]) for (let i = 0; i < 3; i++)
    b(iron, 0, top + .30 + i * .25, v + side * .92, 1.27, .11, .08, 0, 0, Finish.steel);
  b(roof, 0, top + 1.46, v, 2.14, .62, 2.20, 0, 0, Finish.zinc, [.15, .15, 0, 0]);
  b(iron, 0, top + 2.07, v, .08, .73, .08, 0, 0, Finish.steel);
  b(iron, .02, top + 2.27, v, 1.10, .09, .11, 0, 0, Finish.steel);
  b(0xa18e68, -.39, top + 2.34, v, .34, .29, .07);
}

function shopfront(k: Building): void {
  const { b, w, h, f, face, door, accent, trim, lot } = k;
  for (const side of [-1, 1]) {
    const u = side * w * .31, width = Math.min(4.5, w * .24);
    if (Math.abs(u - door) < width / 2 + 1.08) continue;
    b(trim, u, 1.55, face + f * .16, width + .23, 2.18, .23, 0, 0, Finish.weatherboard);
    b(0x4e6c65, u, 1.64, face + f * .31, width, 1.74, .10, 0, 0, Finish.skylight);
    b(accent, u, .67, face + f * .39, width + .15, .30, .10, 0, 0, Finish.weatherboard);
    b(trim, u, 1.64, face + f * .38, .11, 1.81, .08);
    b(trim, u, 2.19, face + f * .38, width, .10, .08);
    for (let i = 0; i < 3; i++) b([0x9c8a61, 0x8b6c51, 0x859272][i], u - width * .30 + i * width * .30,
      1.05, face + f * .375, width * .18, .25 + (i % 2) * .16, .045);
  }
  if (lot.id !== 'north-canteen') {
    b(accent, 0, Math.min(h - .35, 3.65), face + f * .13, w - .9, .41, .25, 0, 0, Finish.weatherboard);
    perimeter(k, h + .42, .18, .36, zinc, Finish.zinc);
  }
}

function civicEdges(k: Building): void {
  const { b, w, d, h, trim } = k;
  perimeter(k, h - .12, .31, .33, trim, Finish.limestone);
  for (const side of [-1, 1]) for (const end of [-1, 1])
    b(trim, side * (w / 2 - .07), h / 2, end * (d / 2 - .07), .34, h - .12, .34, 0, 0, Finish.limestone);
}

function rainwater(k: Building, industrial: boolean): void {
  const { b, w, h, f, face, door, lot } = k;
  const metal = industrial ? 0x737b70 : 0x666f5f;
  for (const side of [-1, 1]) {
    const u = side * (w / 2 - .53);
    b(metal, u, h / 2, face + f * .18, .13, h - .16, .16, 0, 0, Finish.zinc);
    for (const y of [.72, h - .72]) b(iron, u, y, face + f * .23, .23, .11, .18, 0, 0, Finish.steel);
    b(metal, u, .20, face + f * .34, .15, .14, .45, 0, 0, Finish.zinc);
  }
  b(0xc2b595, door + .98, 1.75, face + f * .20, .31, .46, .09);
  b(iron, door, 2.83, face + f * .31, .63, .13, .38, 0, 0, Finish.steel);
  if (lot.form !== 'hospital') b(0xe1be7b, door, 2.75, face + f * .34, .38, .09, .22, .45);
}

function inlandLandmark(k: Building, plate: Plate): void {
  const { b, part, lot, w, d, h, f, face, trim } = k;
  const label: Plate = (text, u, y, v, width, ink, ground, front, pitch) =>
    plate(text, lot.x + u, y, lot.z + v, width, ink, ground, front ?? f, pitch);
  switch (lot.id) {
    case 'north-clock': {
      const u = -w * .28;
      for (const y of [2.15, 5.1, 9.75]) {
        b(0xc0ad88, u, h + y, 0, 6.26, .27, 6.26, 0, 0, Finish.limestone);
      }
      for (const side of [-1, 1]) for (const end of [-1, 1])
        b(0x9c8061, u + side * 2.76, h + 4.95, end * 2.76, .38, 9.48, .38, 0, 0, Finish.brick);
      b(0xbab18d, u + 3.10, h + 7, 0, .16, 3.05, 3.05);
      b(0x3e4d43, u + 3.20, h + 7.46, 0, .07, 1.18, .15);
      b(0x3e4d43, u + 3.21, h + 7, .40, .07, .16, 1.0);
      for (const side of [-1, 1]) for (let i = 0; i < 4; i++)
        b(iron, u + side * 3.08, h + 2.82 + i * .35, 0, .12, .17, 2.4, 0, 0, Finish.steel);
      label('EST. 1893', u, h + 4.08, -3.10, 3.7, '#d0c299', '#675c48', -1, .22);
      break;
    }
    case 'north-weavers': {
      const u = w * .28, v = -f * (d / 2 - 2.2), base = h + .50;
      for (const side of [-1, 1]) for (const end of [-1, 1]) {
        b(iron, u + side * 1.85, base + 1.37, v + end * 1.55, .28, 2.74, .28, 0, 0, Finish.steel);
        member(part, [u + side * 1.85, base + .2, v + end * 1.55],
          [u - side * 1.85, base + 2.4, v + end * 1.55], .13, .14, [iron, Finish.steel]);
      }
      b(0x858e79, u, base + 3.65, v, 4.5, 2.85, 3.9, 0, 0, Finish.steel, [.88, .88, 0, 0]);
      for (const y of [2.45, 3.45, 4.74]) b(iron, u, base + y, v, 4.58, .16, 3.98, 0, 0, Finish.steel);
      b(zinc, u, base + 5.27, v, 4.7, .45, 4.1, 0, 0, Finish.zinc, [.57, .57, 0, 0]);
      label('W.S. / 04', u, base + 3.66, v + f * 2.03, 3.1, '#d6ccac', '#667261', f, .30);
      break;
    }
    case 'north-market': {
      const u = -w * .13, v = -f * d * .15, width = w * .52, depth = d * .53;
      b(0x527664, u, h + 1.13, v, width, 1.24, depth, 0, 0, Finish.skylight);
      b(0x647969, u, h + 2.31, v, width + .57, 1.16, depth + .57, 0, 0, Finish.copper, [1, .04, 0, 0]);
      b(0x8a9a80, u, h + 2.94, v, width + .73, .16, .27, 0, 0, Finish.zinc);
      for (let dx = -width / 2 + .35; dx <= width / 2; dx += 2.3) for (const side of [-1, 1])
        b(iron, u + dx, h + 1.14, v + side * (depth / 2 + .03), .12, 1.26, .13, 0, 0, Finish.steel);
      for (const side of [-1, 1]) b(trim, side * (w / 2 - .87), h * .48, face + f * .12, .67, h - .8, .38, 0, 0, Finish.brick);
      break;
    }
    case 'north-hospital': {
      const width = w * .69, depth = d * .69;
      for (const side of [-1, 1]) {
        b(trim, 0, h + 5.22, side * (depth / 2 + .08), width + .31, .27, .27, 0, 0, Finish.limestone);
        b(trim, side * (width / 2 + .08), h + 5.22, 0, .27, .27, depth + .31, 0, 0, Finish.limestone);
      }
      const u = w * .22, v = -f * d * .17;
      b(0x8f9b88, u, h + 6.75, v, 4.7, 2.08, 3.9, 0, 0, Finish.steel);
      b(0x788a79, u, h + 8.06, v, 5.18, .56, 4.37, 0, 0, Finish.copper, [.7, .7, 0, 0]);
      for (let i = 0; i < 4; i++) b(iron, u, h + 6.22 + i * .29, v + f * 2, 3.8, .12, .14, 0, 0, Finish.steel);
      label('ST AGNES • 1924', 0, h - 1.18, face + f * .19, 12.9, '#bdaf91', '#777563', f, .18);
      break;
    }
    case 'clay-depot': {
      const u = w * .20, v = -f * d * .20;
      b(0x638074, u, h + 1.04, v, 6.7, 1.08, 3.4, 0, 0, Finish.skylight);
      b(0x839184, u, h + 1.85, v, 7.18, .57, 3.88, 0, 0, Finish.zinc, [.07, 1, 0, 0]);
      for (let i = -2; i <= 2; i++) b(iron, u + i * 1.34, h + 1.03, v + f * 1.73, .12, 1.10, .12, 0, 0, Finish.steel);
      label('BAY 2', w * .27, 4.96, face + f * .18, 2.9, '#ddceb0', '#59695d', f, .23);
      break;
    }
    case 'clay-fire': {
      const u = -w * .31, v = -f * d * .23, base = h + .46;
      b(0xa18365, u, base + 2.65, v, 3.25, 5.3, 3.4, 0, 0, Finish.brick);
      b(trim, u, base + 5.36, v, 3.57, .25, 3.72, 0, 0, Finish.limestone);
      for (const side of [-1, 1]) for (let i = 0; i < 3; i++)
        b(iron, u, base + 3.59 + i * .35, v + side * 1.74, 2.18, .16, .12, 0, 0, Finish.steel);
      b(0x5e7968, u, base + 6.02, v, 3.91, 1.06, 4.06, 0, 0, Finish.copper, [.13, .13, 0, 0]);
      label('VOLUNTEERS', w * .24, 5.83, face + f * .22, 7.5, '#dcc8a2', '#78614a', f, .23);
      break;
    }
    case 'winter-school': {
      const v = 0, base = h + 2.52;
      b(trim, 0, base + .20, v, 2.67, .40, 2.54, 0, 0, Finish.weatherboard);
      for (const side of [-1, 1]) for (const end of [-1, 1])
        b(trim, side * 1.0, base + 1.05, v + end * .94, .18, 1.45, .18, 0, 0, Finish.weatherboard);
      b(0x9c8960, 0, base + .99, v, .67, .72, .67, 0, 0, Finish.steel, [.66, .66, 0, 0]);
      b(0x7d765c, 0, base + 1.42, v, .12, .34, .12, 0, 0, Finish.steel);
      b(0x5b7669, 0, base + 1.97, v, 2.82, .73, 2.69, 0, 0, Finish.copper, [.04, .04, 0, 0]);
      b(0x9f9b7f, 0, base + 2.60, v, .10, .56, .10, 0, 0, Finish.steel);
      break;
    }
    case 'ridge-oil': {
      const u = -w * .24, v = -f * d * .15;
      for (const side of [-1, 1]) b(iron, u + side * 2.23, h + 1.38, v, .16, 1.74, .16, 0, 0, Finish.steel);
      b(0x7b6f50, u, h + 2.20, v, 5.65, 1.36, .21, 0, 0, Finish.weatherboard);
      label('RIDGE MOTOR OILS', u, h + 2.20, v + f * .16, 5.29, '#ddc791', '#605f43', f, .26);
      break;
    }
  }
}
