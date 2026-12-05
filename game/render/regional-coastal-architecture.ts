import type { Lot, Region } from '../regions/atlas';
import { frontDoorX } from '../regions/atlas';
import { strandShop } from '../regions/coast-and-charter';
import type { CityBatch } from './city';
import type { Part } from './building-parts';
import { facadeBays, Finish, type FinishId } from './city-surfaces';
import { facetedCap, octagonalBand } from './roof-sections';
import { member, partsAt } from './structural-members';

type Plate = (text: string, x: number, y: number, z: number, width: number,
  ink?: string, ground?: string, front?: number, pitch?: number) => void;
type Point = readonly [x: number, y: number, z: number];
interface Site {
  lot: Lot;
  part: Part;
  worldPart: Part;
  beam(a: Point, b: Point, width: number, gauge: number, color: number, finish?: FinishId): void;
}

const saltTrim = [0xc6bfaa, 0xb7c3b8, 0xd0c6ad, 0xb9c2bb];
const seaPaint = [0x7a9693, 0x8b9690, 0xac8c7f, 0x8798a2];
const civicTrim = [0xc2b89e, 0xb3b9a8, 0xc3b7a5];
const iron = 0x53645f;
const glass = 0x597b7d;

function site(batch: CityBatch, lot: Lot): Site {
  const worldPart = partsAt(batch.box.bind(batch), lot.x, lot.z);
  const part: Part = (u, v, w, d, bottom, top, color, finish, profile, glow, yaw = 0) => {
    // Most pieces are symmetric. Mirror the few shed profiles with the public
    // face, while structural members use real world endpoints below.
    const shape = profile && lot.front < 0
      ? [profile[0], profile[1], profile[2], -profile[3],
        profile[4] === 'front' ? 'back' : profile[4] === 'back' ? 'front' : profile[4]] as const
      : profile;
    worldPart(u, v * lot.front, w, d, bottom, top, color, finish, shape, glow, yaw * lot.front);
  };
  return {
    lot, part, worldPart,
    beam: (a, b, width, gauge, color, finish = Finish.paint) => member(worldPart,
      [a[0], a[1], a[2] * lot.front], [b[0], b[1], b[2] * lot.front],
      width, gauge, [color, finish]),
  };
}

/** Thin returns wrap a real wall; no extra ground footprint or entrance posts. */
function band(s: Site, width: number, depth: number, y: number, height: number,
  color: number, finish: FinishId = Finish.limestone, projection = .18, u = 0, v = 0) {
  const p = s.part;
  for (const side of [-1, 1]) {
    p(u, v + side * depth / 2, width + projection, projection, y, y + height, color, finish);
    p(u + side * width / 2, v, projection, depth + projection, y, y + height, color, finish);
  }
}

function cornice(s: Site, color: number, substantial = false) {
  const { width: w, depth: d, height: h } = s.lot;
  band(s, w + .15, d + .15, h - .34, .20, color, Finish.limestone, .30);
  band(s, w + .76, d + .76, h + .28, substantial ? .26 : .19, color, Finish.limestone, .31);
  if (substantial) band(s, w + .36, d + .36, h + .02, .15, 0x797c6e, Finish.civicStone, .33);
}

function corners(s: Site, trim: number, timber: boolean) {
  const { width: w, depth: d, height: h } = s.lot, p = s.part;
  for (const side of [-1, 1]) for (const end of [-1, 1]) {
    p(side * (w / 2 - .12), end * (d / 2 + .04), timber ? .29 : .58, .20,
      .28, h + .02, trim, timber ? Finish.weatherboard : Finish.limestone);
  }
  // Rainwater goods end against the plinth rather than protruding into the walk.
  for (const side of [-1, 1]) {
    p(side * (w / 2 - .53), -d / 2 - .11, .11, .12, .36, h + .20, iron, Finish.zinc);
    p(side * (w / 2 - .53), -d / 2 - .13, .22, .18, h - .04, h + .23, 0x71827b, Finish.zinc);
    p(side * (w / 2 - .53), -d / 2 - .13, .23, .20, .29, .43, 0x6c7064, Finish.castIron);
  }
}

/** Sills use the same bays and floor datums as the wall shader. Glazing stays
 * on the original wall, including the Exchange's animated office windows. */
function sills(s: Site, finish: FinishId, trim: number, shutters = false) {
  const { width: w, depth: d, height: h, variant: n } = s.lot, p = s.part;
  const civic = finish === Finish.civicStone || finish === Finish.limestone;
  const steel = finish === Finish.steel;
  const { count, pitch } = facadeBays(w, finish);
  const floorH = civic ? 3.85 : steel ? 4.15 : 3.2;
  const pane = Math.min(pitch * .34, civic ? 1.08 : steel ? 1.58 : .86);
  const windowHeight = civic ? 2.1 : steel ? 1.35 : 1.62;
  for (let floor = 1; floor * floorH + (steel ? 1.75 : .85) + windowHeight < h - .10; floor++) {
    const sill = floor * floorH + (steel ? 1.75 : .85);
    for (let i = 0; i < count; i++) {
      const u = -w / 2 + .40 + (i + .5) * pitch;
      p(u, d / 2 + .14, pane * 2 + .24, .42, sill - .13, sill + .04, trim, Finish.limestone);
      // One strong lintel course is enough at the driving camera. Upper floors
      // retain their finer shader frames instead of accumulating heavy borders.
      if (floor === 1) p(u, d / 2 + .085, pane * 2 + .21, .26,
        sill + windowHeight, sill + windowHeight + .15, trim, Finish.paint);
      if ((i + n) % 2 === 0) p(u, -d / 2 - .08, pane * 2 + .17, .29,
        sill - .11, sill + .025, trim, Finish.limestone);
      if (shutters && floor === 1 && (i + n) % 3 === 0) for (const side of [-1, 1]) {
        p(u + side * (pane + .30), d / 2 + .11, .39, .16,
          sill + .04, sill + windowHeight - .04, seaPaint[(n + i) % seaPaint.length], Finish.weatherboard);
      }
    }
  }
}

function shopfront(s: Site, trim: number, coast: boolean) {
  const { width: w, depth: d, height: h, variant: n } = s.lot, p = s.part;
  const door = frontDoorX(s.lot) - s.lot.x, bays = Math.max(2, Math.floor(w / 5.1)), pitch = (w - 1.4) / bays;
  // The regional street pass supplies the nameplate immediately above this.
  const head = Math.min(2.24, h - 1.4);
  for (let i = 0; i < bays; i++) {
    const u = ((i + .5) / bays - .5) * (w - 1.4), width = Math.min(3.6, pitch - .65);
    if (Math.abs(u - door) < width / 2 + 1.08) continue;
    p(u, d / 2 + .17, width, .16, .73, head, 0x3f514e, Finish.paint);
    p(u, d / 2 + .27, width - .22, .09, .92, head - .14,
      (n + i) % 4 === 0 ? 0xa69f80 : glass, Finish.glass, undefined, (n + i) % 4 === 0 ? .1 : 0);
    p(u, d / 2 + .34, .11, .07, .91, head - .10, trim);
    p(u, d / 2 + .29, width + .18, .39, .66, .80, trim, coast ? Finish.weatherboard : Finish.limestone);
    if ((n + i) % 3 === 0) p(u, d / 2 + .34, width - .20, .07, head - .50, head - .20,
      coast ? 0xa9a28e : 0x8c9182, Finish.paint);
  }
  p(door, d / 2 + .34, 1.75, .11, 2.57, 2.73, trim);
  p(door + .44, d / 2 + .39, .07, .10, 1.06, 1.40, 0xc3ae7f, Finish.steel);
}

function roofPlant(s: Site, u: number, v: number, bottom: number, size: number, coastal: boolean) {
  const p = s.part, body = coastal ? 0x899a93 : 0x8c958a;
  p(u, v, size + .35, size * .76 + .32, bottom, bottom + .17, 0x4d5e58, Finish.roof);
  p(u, v, size, size * .76, bottom + .17, bottom + 1.0, body, Finish.zinc);
  p(u, v, size + .15, size * .76 + .14, bottom + .96, bottom + 1.12, 0xb0b4a0, Finish.zinc);
  for (let i = 0; i < 4; i++) p(u, v + size * .385 + .03, size * .81, .07,
    bottom + .30 + i * .16, bottom + .36 + i * .16, 0x556761, Finish.steel);
  p(u - size * .30, v, .26, .30, bottom + 1.10, bottom + 1.54, body, Finish.zinc);
}

/** A framed vault made from joined roof planes. Glazing bars sit on their
 * slope rather than floating in a horizontal grid above the building. */
function roofVault(s: Site, u: number, v: number, width: number, depth: number,
  bottom: number, rise: number, color: number, glazed: boolean) {
  const p = s.part;
  const profile = [[-.5, 0], [-.37, .56], [-.18, .91], [.18, .91], [.37, .56], [.5, 0]];
  for (let i = 1; i < profile.length; i++) {
    const [ax, ay] = profile[i - 1], [bx, by] = profile[i];
    s.beam([u + ax * width, bottom + ay * rise, v], [u + bx * width, bottom + by * rise, v],
      depth, .24, glazed && i > 1 && i < profile.length - 1 ? glass : color,
      glazed && i > 1 && i < profile.length - 1 ? Finish.skylight : Finish.zinc);
  }
  // Trapezoidal end lights close each roof against the slab. Splitting a bay
  // at its lower spring line avoids a solid rectangular wall behind the arch.
  for (const side of [-1, 1]) {
    const face = v + side * (depth / 2 - .04);
    p(u, face, width, .20, bottom - .20, bottom + .04, 0x8fa196, Finish.zinc);
    for (let i = 1; i < profile.length; i++) {
      const [ax, ay] = profile[i - 1], [bx, by] = profile[i];
      const low = Math.min(ay, by) * rise, high = Math.max(ay, by) * rise;
      const mid = u + (ax + bx) * width / 2, span = (bx - ax) * width;
      if (low > .01) p(mid, face, span + .008, .14, bottom, bottom + low,
        glazed ? glass : color, glazed ? Finish.glass : Finish.zinc);
      if (high - low > .01) p(mid, face, span + .008, .14, bottom + low, bottom + high,
        glazed ? glass : color, glazed ? Finish.glass : Finish.zinc, [0, 1, ay < by ? .5 : -.5, 0]);
      if (i < profile.length - 1) p(u + bx * width, face + side * .12, .11, .13,
        bottom, bottom + by * rise + .04, 0x9aab9f, Finish.steel);
    }
  }
  const ribs = Math.max(3, Math.ceil(depth / 4.5));
  for (let i = 0; i <= ribs; i++) {
    const z = v + (i / ribs - .5) * (depth + .08);
    for (let j = 1; j < profile.length; j++) {
      const [ax, ay] = profile[j - 1], [bx, by] = profile[j];
      s.beam([u + ax * width, bottom + ay * rise + .12, z], [u + bx * width, bottom + by * rise + .12, z],
        .16, .19, 0x9aab9f, Finish.steel);
    }
  }
  for (const side of [-1, 1]) p(u + side * width / 2, v, .29, depth + .42,
    bottom - .13, bottom + .13, iron, Finish.zinc);
}

function coastHouse(s: Site) {
  const { width: w, depth: d, height: h, variant: n, form } = s.lot, p = s.part;
  const onPoint = s.lot.district === 'Gull Head', onStrand = s.lot.district === 'Palace Strand';
  const trim = onStrand ? [0xd0bbaa, 0xbfc5b5, 0xcbbbac, 0xb6c3bd][n % 4] : saltTrim[n % 4];
  const roofs = onPoint ? [0x687c82, 0x6b7b77, 0x75818a, 0x79857d]
    : onStrand ? [0x8a7b73, 0x6d8e88, 0x7d8591, 0x998a73] : [0x657e7d, 0x7b8071, 0x6d808b, 0x8c7e70];
  const roof = roofs[n % 4];
  const rise = 1.65 + (n % 3) * .25, eave = h + .47;
  p(0, 0, w + .88, d + .83, eave, eave + rise, roof, Finish.zinc, [1, 0, 0, 0]);
  p(0, 0, w + .96, .23, eave + rise - .04, eave + rise + .15, 0xa2aaa0, Finish.zinc);
  for (const side of [-1, 1]) {
    p(0, side * (d / 2 + .39), w + .94, .19, h + .30, h + .55, trim, Finish.weatherboard);
    for (const end of [-1, 1]) s.beam(
      [end * (w / 2 + .43), eave + .08, side * (d / 2 + .44)],
      [end * (w / 2 + .43), eave + rise + .08, 0], .16, .18, trim);
  }
  corners(s, trim, form === 'cottage');
  sills(s, form === 'cottage' ? Finish.weatherboard : Finish.brick, trim, true);
  // Dormers occupy the pitch; their sills disappear into the metal roof.
  if (n % 4 === 1 && w > 12 && d > 10) {
    const u = w * .22, v = d * .22, bottom = eave + rise * .37;
    p(u, v, 2.65, 2.85, bottom, eave + rise + .43, seaPaint[n % 4], Finish.weatherboard);
    p(u, v, 2.94, 3.02, eave + rise + .43, eave + rise + 1.17, roof, Finish.zinc, [0, 1, 0, 0]);
    p(u, v + 1.46, 1.68, .12, eave + rise - .43, eave + rise + .24, glass, Finish.glass);
    p(u, v + 1.53, .10, .08, eave + rise - .43, eave + rise + .24, trim);
    p(u, v + 1.47, 1.92, .30, eave + rise - .52, eave + rise - .38, trim);
  }
  if (form === 'court') {
    // The existing stair headhouse remains the high point of a rental court.
    p(0, 0, Math.max(3, w * .25) + .35, d * .44 + .35, h + 3.32, h + 4.10,
      roof, Finish.zinc, [1, .18, 0, 0]);
  }
  // A meter and restrained paint repairs give the windward wall a human scale.
  p(-w / 2 - .08, -d * .23, .20, .60, 1.20, 1.91, 0x828d83, Finish.steel);
  p(-w / 2 - .11, -d * .23, .08, .11, .30, 1.20, 0x666e65, Finish.steel);
  p(w * .26, -d / 2 - .025, Math.min(4.8, w * .23), .06, .24, .78, 0x85877a, Finish.weatherboard);
}

function coastIndustrial(s: Site) {
  const { width: w, depth: d, height: h, variant: n, form } = s.lot, p = s.part;
  const trim = saltTrim[n % 4];
  corners(s, 0x9aada4, false);
  sills(s, form === 'mill' ? Finish.brick : Finish.steel, trim);
  band(s, w + .16, d + .16, .24, .45, 0x6b7a70, Finish.civicStone, .16);
  for (const end of [-1, 1]) p(0, end * (d / 2 + .39), w + .72, .21,
    h + .28, h + .52, 0x8ca6a0, Finish.zinc);
  const bay = w * .27, wide = Math.min(5, w * .34);
  for (const side of [-1, 1]) {
    p(bay + side * (wide / 2 + .12), d / 2 + .24, .17, .26, .30, 4.34, 0x4d625e, Finish.steel);
    p(bay + side * (wide / 2 + .09), d / 2 + .29, .22, .16, .52, .82, 0xb39e6f, Finish.paint);
  }
  p(bay, d / 2 + .25, wide + .45, .31, 4.19, 4.42, 0xa3b1a7, Finish.zinc);
  if (form !== 'ice' && n % 3 === 0) roofPlant(s, w * .27, -d * .28, h + .47, 2.2, true);
}

function coastalLandmark(s: Site, plate: Plate) {
  const l = s.lot, { width: w, depth: d, height: h } = l, p = s.part;
  if (l.id === 'salt-ice') {
    // Condensers sit on the back service strip; the eastern chute and the
    // receiving canopy keep their existing animation and clearance.
    for (let i = 0; i < 3; i++) roofPlant(s, -2 + i * 4.7, -d * .40, h + .47, 3.2, true);
    p(2.6, -d * .40, 17.6, .44, h + 1.67, h + 2.04, 0x9dafa4, Finish.zinc);
    for (const u of [-5.8, 10.7]) p(u, -d * .40, .44, .44, h + .50, h + 1.95, 0x78948d, Finish.zinc);
    for (const u of [-w * .44, w * .44]) for (let i = 0; i < 4; i++) {
      p(u, -d / 2 - .13, 2.0, .19, 3.2 + i * 1.4, 3.6 + i * 1.4, 0x859c94, Finish.zinc);
    }
    plate('COLD STORE  •  24 HOUR PLANT', l.x, 7.2, l.z - l.front * (d / 2 + .23),
      16.5, '#dbe1cc', '#4c6968', -l.front, .25);
  } else if (l.id === 'salt-rescue') {
    const u = w * .16, v = -d * .23, bw = 8.1, bd = 6.1, low = h + .47;
    p(u, v, bw, bd, low, low + 2.85, 0xb8b79f, Finish.weatherboard);
    for (const side of [-1, 1]) {
      p(u, v + side * (bd / 2 + .05), bw - .75, .14, low + .94, low + 2.36, glass, Finish.glass);
      p(u + side * (bw / 2 + .05), v, .14, bd - .65, low + .94, low + 2.36, glass, Finish.glass);
      for (const dx of [-2.2, 0, 2.2]) p(u + dx, v + side * (bd / 2 + .14), .12, .08,
        low + .91, low + 2.40, 0xd0c7ab);
    }
    p(u, v, bw + .74, bd + .74, low + 2.84, low + 4.03, 0x67867d, Finish.copper, [.74, .67, 0, 0]);
    p(u, v, bw + 1.28, bd + 1.28, low - .01, low + .19, 0x8f9a86, Finish.weatherboard);
    // The ring is a hollow assembly on the wall, not a painted disk.
    const ringX = w * .32, ringY = 2.46, ringZ = d / 2 + .32;
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = (i + 1) * Math.PI / 4;
      s.beam([ringX + .63 * Math.cos(a), ringY + .63 * Math.sin(a), ringZ],
        [ringX + .63 * Math.cos(b), ringY + .63 * Math.sin(b), ringZ], .19, .20,
        i % 2 ? 0xc87854 : 0xd9d0ac);
    }
    p(u, v + bd / 2 + .33, 7.0, .16, low + 2.83, low + 3.13, 0x4b6b61);
    plate('COAST WATCH', l.x + u, low + 3.00, l.z + l.front * (v + bd / 2 + .45),
      6.8, '#ede4c3', '#4b6b61', l.front, .35);
  } else if (l.id === 'salt-school') {
    const u = -w * .24, v = -d * .18, low = h + .48;
    p(u, v, 3.65, 3.65, low, low + .26, 0x777c6a, Finish.limestone);
    for (const side of [-1, 1]) for (const end of [-1, 1]) p(u + side * 1.29, v + end * 1.29,
      .24, .24, low + .26, low + 2.49, 0xc4b797, Finish.weatherboard);
    p(u, v, 1.14, 1.15, low + 1.0, low + 1.83, 0x92774e, Finish.copper, [.43, .43, 0, 0]);
    p(u, v, .12, .12, low + .85, low + 2.21, iron, Finish.steel);
    p(u, v, 3.66, 3.66, low + 2.49, low + 3.76, 0x69867b, Finish.copper, [.06, .06, 0, 0]);
  } else if (l.id === 'salt-clinic') {
    const top = h + 5.72;
    p(0, 0, w * .35, d * .34, top, top + .65, 0x86a29b, Finish.skylight, [.80, .80, 0, 0]);
    p(-w * .29, 0, .36, d * .55, h + .49, h + .69, 0x7b978f, Finish.copper);
    p(w * .29, 0, .36, d * .55, h + .49, h + .69, 0x7b978f, Finish.copper);
    for (const side of [-1, 1]) p(side * w * .25, d / 2 + .13, 1.46, .24,
      2.75, 3.0, 0xa5b6a0, Finish.paint);
  } else if (l.id === 'salt-coop') {
    roofVault(s, 0, -1.0, w * .66, d * .52, h + .57, 2.2, 0x7f9992, true);
    for (const side of [-1, 1]) p(side * w * .36, 0, .26, d * .79, h + .48, h + .72, 0x9eaa93, Finish.zinc);
  } else if (l.id === 'salt-shed') {
    for (let i = 0; i < 4; i++) {
      const u = -w * .36 + i * w * .24;
      p(u, -d * .20, 1.56, 1.50, h + .49, h + 1.22, 0x738d83, Finish.zinc);
      p(u, -d * .20, 2.1, 1.96, h + 1.22, h + 1.49, 0xa4b0a0, Finish.zinc, [.75, .75, 0, 0]);
    }
  }
}

function coast(s: Site, plate: Plate) {
  const l = s.lot, { width: w, depth: d, height: h, variant: n } = l, p = s.part;
  const trim = saltTrim[n % 4];
  if (['terrace', 'court', 'cottage'].includes(l.form)) coastHouse(s);
  else if (['mill', 'depot', 'ice', 'barn', 'pump'].includes(l.form)) coastIndustrial(s);
  else {
    corners(s, trim, l.form === 'arcade');
    cornice(s, trim, l.form === 'hospital');
    if (!strandShop(l)) sills(s, ['hospital', 'rescue', 'hall', 'bank'].includes(l.form) ? Finish.civicStone : Finish.brick, trim);
    if (l.form === 'shop') shopfront(s, trim, true);
  }
  // A continuous, restrained salt line belongs to the building's base, and
  // stays behind the existing doors, porches and loading fixtures.
  for (const side of [-1, 1]) p(side * (w / 2 + .018), 0, .055, d - .60,
    .22, .73, 0x909789, Finish.civicStone);
  if (strandShop(l)) {
    // Keep the animated storm lids, tenant balconies and roof laundry intact.
    const corniceY = h + .49;
    for (const side of [-1, 1]) p(side * (w / 2 - .15), 0, .33, d - .6,
      corniceY, corniceY + .48, 0x81998d, Finish.weatherboard);
    if (l.id !== 'salt-arcade') roofPlant(s, -w * .27, -d * .28, h + .48, 1.8, true);
  }
  coastalLandmark(s, plate);
}

function civicPiers(s: Site, trim: number) {
  const { width: w, depth: d, height: h } = s.lot, p = s.part;
  const { count, pitch } = facadeBays(w, Finish.civicStone);
  for (let i = 0; i <= count; i += Math.max(1, Math.ceil(count / 7))) {
    const u = -w / 2 + .40 + i * pitch;
    p(u, d / 2 + .08, .31, .25, 3.58, h - .42, trim, Finish.limestone);
    p(u, d / 2 + .17, .58, .31, h - .75, h - .40, trim, Finish.limestone);
  }
  band(s, w + .10, d + .10, 3.23, .26, trim, Finish.limestone, .25);
  for (const side of [-1, 1]) p(side * (w / 2 - .27), -d / 2 - .07, .57, .27,
    .25, h - .22, trim, Finish.limestone);
}

function charterHomes(s: Site, trim: number) {
  const { width: w, depth: d, height: h, variant: n, form } = s.lot, p = s.part;
  cornice(s, trim, true);
  corners(s, trim, false);
  sills(s, Finish.brick, trim);
  const roof = n % 2 ? 0x697a76 : 0x6c747c;
  p(0, 0, w + .47, d + .44, h + .54, h + 2.05, roof, Finish.slate, [.68, .64, 0, 0]);
  p(0, 0, (w + .47) * .68, (d + .44) * .64, h + 2.04, h + 2.18, 0x6f8179, Finish.zinc);
  if (form === 'court') {
    p(0, 0, Math.max(3, w * .25) + .32, d * .44 + .32, h + 3.30, h + 3.52, trim, Finish.limestone);
    p(0, 0, Math.max(2.6, w * .25) - .18, d * .44 - .18, h + 3.52, h + 3.67, 0x596c65, Finish.roof);
  }
  // The metal rails sit at the upper windows; they do not imply walkable
  // balconies outside the unchanged physical parcels.
  if (h > 8 && n % 3 === 0) {
    const { count, pitch } = facadeBays(w, Finish.brick);
    for (let i = 1; i < count; i += 2) {
      const u = -w / 2 + .4 + (i + .5) * pitch, v = d / 2 + .31;
      p(u, v, 1.91, .08, 4.10, 4.23, iron, Finish.steel);
      p(u, v, 1.91, .08, 4.84, 4.96, iron, Finish.steel);
      for (const dx of [-.86, -.43, 0, .43, .86]) p(u + dx, v, .065, .08, 4.22, 4.85, iron, Finish.steel);
    }
  }
}

function charterLandmark(s: Site, plate: Plate) {
  const l = s.lot, { width: w, depth: d, height: h } = l, p = s.part;
  if (l.id === 'charter-venue') {
    roofVault(s, 0, -.65, w * .70, d * .57, h + .64, 5.8, 0x769087, true);
    for (const side of [-1, 1]) {
      p(side * w * .43, 0, 3.2, d * .82, h + .51, h + 1.28, 0xb2a98f, Finish.limestone);
      p(side * w * .43, 0, 3.4, d * .83, h + 1.28, h + 1.48, 0x79938b, Finish.copper);
      for (let i = 0; i < 3; i++) p(side * w * .43, (i - 1) * d * .24, 2.4, 2.4,
        h + 1.49, h + 2.3, 0xb3b59e, Finish.civicStone, [.72, .72, 0, 0]);
    }
    plate('EXHIBITION  •  1928', l.x, h - 2.5, l.z + l.front * (d / 2 + .29),
      20.5, '#e8dbb4', '#586f65', l.front, .20);
  } else if (l.id === 'charter-hotel') {
    const low = h + 5.72, crownW = w * .30, crownD = d * .33;
    p(0, 0, crownW, crownD, low, low + 4.1, 0xb9b49e, Finish.civicStone);
    band(s, crownW + .05, crownD + .05, low + 3.94, .32, 0xc7bd9c, Finish.limestone, .32);
    p(0, 0, crownW + .33, crownD + .33, low + 4.28, low + 4.65, 0x72938b, Finish.copper);
    for (const side of [-1, 1]) {
      p(side * (crownW / 2 - .59), 0, .63, crownD + .19, low + .08, low + 5.11,
        0xc8bc98, Finish.limestone);
      p(side * w * .25, 0, w * .10, d * .26, low, low + 1.72, 0xadb29d, Finish.civicStone);
      p(side * w * .25, 0, w * .10 + .24, d * .26 + .24, low + 1.72, low + 1.94, 0x6e8b82, Finish.copper);
      for (let i = -1; i <= 1; i++) p(i * crownW * .22, side * (crownD / 2 + .08),
        crownW * .14, .12, low + .90, low + 2.83, 0xb6b08c, Finish.glass, undefined, .1);
    }
    plate('MERIDIAN', l.x, low + 3.34, l.z + l.front * (crownD / 2 + .62),
      crownW * .83, '#f2ddb1', '#496b65', l.front, .25);
  } else if (l.id === 'charter-cross') {
    const low = h + 5.75;
    octagonalBand(s.worldPart, 0, 0, 9.1, low, low + .44, [0xbeb497, Finish.limestone]);
    octagonalBand(s.worldPart, 0, 0, 7.9, low + .44, low + 1.77, [0x839a90, Finish.glass]);
    facetedCap(s.worldPart, 0, 0, 8.6, low + 1.77, low + 3.61, [0x698c81, Finish.copper]);
    for (const side of [-1, 1]) p(side * w * .28, 0, .44, d * .61, h + 5.65, h + 5.95,
      0xc1b495, Finish.limestone);
  } else if (l.id === 'charter-pool') {
    // The existing central headhouse separates two glazed swimming halls.
    for (const side of [-1, 1]) roofVault(s, side * w * .32, 0, w * .30, d * .78,
      h + .59, 2.63, 0x7e9b94, true);
    p(0, 0, Math.max(3, w * .25) + .35, d * .44 + .35, h + 3.30, h + 3.55,
      0xbcb899, Finish.limestone);
    for (const side of [-1, 1]) p(side * (w / 2 + .035), 0, .10, d - .70,
      .26, 1.18, 0x809f97, Finish.tile);
    plate('PUBLIC BATHS  •  1936', l.x, 5.50, l.z - l.front * (d / 2 + .32),
      12.0, '#e5dcc0', '#4b6f65', -l.front, .27);
  } else if (l.id === 'charter-market') {
    roofVault(s, 0, -d * .12, w * .54, d * .50, h + .57, 2.9, 0x7b9788, true);
    for (const side of [-1, 1]) p(side * w * .43, 0, 1.35, d * .75,
      h + .48, h + .92, 0xb09d78, Finish.limestone);
  } else if (l.id === 'charter-freight' || l.id === 'charter-tram') {
    for (let i = 0; i < 3; i++) {
      const u = -w * .30 + i * w * .30;
      p(u, -d * .22, 3.3, 2.7, h + .50, h + 1.30, 0x7c9389, Finish.skylight, [.75, .75, 0, 0]);
      p(u, -d * .22, .14, 2.72, h + 1.21, h + 1.37, 0xb0b39b, Finish.steel);
    }
    for (const side of [-1, 1]) p(side * (w / 2 - .22), 0, .52, d + .31,
      h + .48, h + 1.14, 0xb5a78c, Finish.limestone);
  }
}

function charter(s: Site, plate: Plate) {
  const l = s.lot, { width: w, depth: d, height: h, variant: n } = l, p = s.part;
  const olderStreet = l.district === 'Founders Market' || l.district === 'Cedar Courts';
  const trim = olderStreet ? [0xb7a78e, 0xbcae93, 0xb1ad95][n % 3] : civicTrim[n % civicTrim.length];
  const home = ['court', 'terrace', 'cottage'].includes(l.form);
  if (home && l.id !== 'charter-pool') charterHomes(s, trim);
  else {
    corners(s, trim, false);
    cornice(s, trim, l.form === 'bank' || l.form === 'hall');
    if (l.id !== 'charter-cross') sills(s,
      l.form === 'bank' || l.form === 'hall' ? Finish.civicStone : l.form === 'depot' ? Finish.steel : Finish.brick, trim);
    if ((l.form === 'bank' || l.form === 'hall') && l.id !== 'charter-cross') civicPiers(s, trim);
    if (l.form === 'shop') {
      shopfront(s, trim, false);
      if (n % 3 === 0) roofPlant(s, -w * .29, -d * .25, h + .48, 2.1, false);
      // Recessed roof gardens read as private courts without invading alleys.
      if (n % 5 === 1) {
        p(w * .27, -d * .22, 2.8, 1.25, h + .48, h + .91, 0xaaa48a, Finish.limestone);
        p(w * .27, -d * .22, 2.44, .93, h + .91, h + 1.22, 0x6f7e54, Finish.foliage);
      }
    }
    if (l.form === 'bank') {
      band(s, w * .69 + .13, d * .69 + .13, h + 5.35, .36, trim, Finish.limestone, .26);
      if (l.id !== 'charter-cross' && l.id !== 'charter-hotel') {
        roofPlant(s, -w * .16, -d * .15, h + 5.72, 2.8, false);
        // A few larger office roofs have an enclosed lift overrun.
        if (n % 3 === 0) {
          p(w * .14, 0, w * .18, d * .33, h + 5.72, h + 8.0, 0xa2a791, Finish.civicStone);
          p(w * .14, 0, w * .18 + .28, d * .33 + .28, h + 8.0, h + 8.27, 0x6b827a, Finish.copper);
        }
      }
    }
  }
  charterLandmark(s, plate);
}

/** Regional wall, roof and service detail joins the existing street activity
 * in the same disposable, spatially streamed CityBatch. It adds no obstacles,
 * standalone meshes, update callbacks or scenery beyond the current parcel. */
export function dressCoastalArchitecture(batch: CityBatch, lot: Lot, region: Region, plate: Plate): void {
  if (region.id === 'saltmere') coast(site(batch, lot), plate);
  else if (region.id === 'charter') charter(site(batch, lot), plate);
}
