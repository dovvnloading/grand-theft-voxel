import { CITY_DISTRICTS, districtAt, type CityDistrictId } from '../city-content';
import { STREET_DETAIL_DIMENSIONS, type StreetDetail } from '../city-dressing';
import { railwayAt } from '../rail-network';
import { sidewalkFixtures } from '../sidewalk-fixtures';
import { drivewayAt } from '../street-plan';
import { addressSeed } from '../urban-plan';
import { WORLD, type Collider } from '../world';
import type { BuildingSolid } from './building-life';
import type { Lot } from './building-parts';
import type { CityBox } from './district-architecture';
import { Finish, type FinishId } from './city-surfaces';
import { SIDEWALK_TOP } from './street-network';

const iron = 0x3a4b4c, cream = 0xc9c1a9, brass = 0xad9366;
const palettes: Record<CityDistrictId, readonly [number, number, number]> = {
  breakwater: [0x728d83, 0xa98960, 0x526b65],
  'low-ward': [0x967662, 0xb6aa89, 0x687d71],
  switchyard: [0x778986, 0xb69a61, 0x655f50],
  'municipal-core': [0xa2aa99, 0xb9b296, 0x617d78],
  'crown-hill': [0xb3b39c, 0xc3b186, 0x748875],
  blackglass: [0x7b747e, 0xb98d94, 0x5b8181],
};
type Bounds = Pick<Collider, 'x' | 'z' | 'width' | 'depth'>;
const overlaps = (a: Bounds, b: Bounds, gap = 0) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap
  && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap;

// Numbers share the hardware's geometry: no label texture, canvas, material,
// light or independently updating object is allocated for each street detail.
const digits = [0b1111110, 0b0110000, 0b1101101, 0b1111001, 0b0110011,
  0b1011011, 0b1011111, 0b1110000, 0b1111111, 0b1111011];
type Mark = (x: number, y: number, width: number, height: number) => void;
function serialMark(mark: Mark, number: number, x = 0, y = 0, size = .16): void {
  const segments = [[0, .5, .54, .10], [.3, .26, .10, .43], [.3, -.26, .10, .43],
    [0, -.5, .54, .10], [-.3, -.26, .10, .43], [-.3, .26, .10, .43], [0, 0, .54, .10]];
  for (let n = 0; n < 2; n++) {
    const digit = Math.floor(number / (n ? 1 : 10)) % 10;
    for (let i = 0; i < segments.length; i++) if (digits[digit] & 1 << (6 - i)) {
      const [dx, dy, w, h] = segments[i];
      mark(x + (n - .5) * size * .85 + dx * size, y + dy * size, w * size, h * size);
    }
  }
}

type WallPart = (u: number, out: number, width: number, depth: number, low: number, high: number,
  color: number, finish?: FinishId) => void;

/** Ground-floor service groups fit below the first window sill. Their thickest
 * part projects only 9 cm from the support, inside the existing facade trim. */
function lowerWall(p: WallPart, district: CityDistrictId, seed: number): void {
  const [stone, accent, paint] = palettes[district];
  const family = (seed >>> 9) % 3, hand = seed & 1 ? 1 : -1;
  const industrial = district === 'breakwater' || district === 'switchyard';
  const refined = district === 'municipal-core' || district === 'crown-hill';
  const panel = (u: number, width: number, bottom: number, top: number, c: number) => {
    p(u, .022, width + .10, .045, bottom - .045, top + .045, iron);
    p(u, .054, width, .025, bottom, top, c, Finish.zinc);
    for (const side of [-1, 1]) for (const y of [bottom + .055, top - .055]) {
      p(u + side * (width / 2 - .07), .074, .035, .016, y - .018, y + .018, cream);
    }
  };
  if (family === 1) {
    // An older infill and a separate live service have different proportions.
    // Broad masonry/metal shapes carry the composition; fittings are accents.
    const hatch = -.48 * hand, service = .67 * hand;
    p(hatch, .013, 1.12, .028, .23, .77, stone, refined ? Finish.limestone : Finish.brick);
    p(hatch, .034, .87, .025, .34, .64, iron);
    if (industrial) {
      for (let i = 0; i < 3; i++) p(hatch, .057, .81, .024, .365 + i * .085, .402 + i * .085, paint, Finish.zinc);
      p(hatch, .071, .17, .016, .48, .55, brass);
    } else if (district === 'blackglass') {
      p(hatch, .052, .69, .018, .36, .61, paint);
      p(hatch - .14, .067, .23, .012, .38, .59, accent);
      p(hatch + .15, .067, .24, .012, .48, .54, cream);
    } else {
      for (const u of [-.28, 0, .28]) p(hatch + u, .055, .045, .021, .35, .63, refined ? brass : paint);
      p(hatch, .063, .86, .018, .48, .515, refined ? paint : 0xa38d6e);
    }
    panel(service, .49, .37, .74, refined ? paint : accent);
    p(service, .078, .19, .012, .49, .58, cream);
    p(service, .085, .08, .009, .515, .55, iron);
    p(service, .032, .065, .047, .19, .34, industrial ? brass : paint);
    p(service, .037, .26, .04, .24, .285, iron);
    p(hatch - .34 * hand, .030, .29, .019, .235, .29, accent);
    return;
  }
  if (family === 2) {
    // Patched courses and a compact inspection door give the wall a readable
    // service history without relying on sub-pixel serial numbers.
    const access = .43 * hand, pipe = -.71 * hand;
    p(access, .014, 1.30, .031, .23, .79, stone, refined ? Finish.limestone : Finish.brick);
    panel(access, .83, .33, .72, paint);
    p(access + .25 * hand, .077, .068, .018, .46, .58, brass);
    if (district === 'blackglass') {
      p(access - .16, .075, .34, .014, .38, .66, accent);
      p(access - .16, .085, .25, .008, .56, .60, cream);
      p(access - .16, .085, .18, .008, .44, .47, cream);
    } else if (district === 'low-ward') {
      p(access - .12, .074, .40, .012, .39, .59, iron);
      for (const u of [-.23, -.12, -.01]) p(access + u, .083, .035, .013, .40, .58, accent);
    } else {
      p(access - .12, .074, .34, .012, .46, .59, refined ? brass : cream);
      p(access - .12, .083, .16, .010, .505, .54, iron);
    }
    p(pipe, .020, .24, .05, .20, .78, industrial ? stone : accent);
    p(pipe, .055, .08, .052, .21, .75, refined ? brass : iron);
    for (const y of [.28, .66]) p(pipe, .066, .23, .035, y, y + .055, refined ? paint : stone);
    p(pipe + hand * .16, .055, .38, .052, .20, .28, refined ? brass : iron);
    p(pipe + hand * .31, .025, .25, .042, .18, .32, stone);
    return;
  }
  if (district === 'breakwater') {
    // Salt-blistered dock inspection hatch and its old low-water gauge.
    panel(-.32, 1.23, .28, .73, stone);
    for (let i = 0; i < 3; i++) p(-.32, .071, .88, .015, .36 + i * .105, .39 + i * .105, iron);
    p(-.69, .078, .20, .012, .27, .305, accent);
    p(.69, .025, .27, .062, .22, .79, paint);
    for (let i = 0; i < 6; i++) p(.69 + (i % 2 ? .045 : 0), .063, i % 2 ? .12 : .22, .014,
      .27 + i * .086, .29 + i * .086, cream);
    p(-.83, .069, .09, .017, .31, .47, 0x9f7955);
    p(.19, .069, .08, .017, .29, .38, 0x9f7955);
  } else if (district === 'low-ward') {
    // A cellar vent was repaired with different brick and a small house plate.
    p(-.33, .014, 1.28, .035, .23, .75, stone, Finish.brick);
    p(-.33, .037, 1.08, .022, .31, .66, iron);
    for (let i = 0; i < 5; i++) p(-.75 + i * .21, .058, .045, .022, .32, .65, paint);
    p(-.33, .071, 1.07, .018, .46, .50, 0xa38d6e);
    panel(.66, .48, .47, .72, accent);
    serialMark((u, y, w, h) => p(u, .078, w, .012, y - h / 2, y + h / 2, iron), seed % 100, .66, .595, .15);
    p(.62, .015, .63, .045, .25, .34, 0x968975);
    for (let i = 0; i < 3; i++) p(.44 + i * .16, .044, .10, .018, .255, .29, cream);
  } else if (district === 'switchyard') {
    // Paired access doors, their hinges, and a bonded earth strap to the slab.
    panel(-.29, 1.25, .28, .76, stone);
    p(-.29, .072, .024, .015, .29, .75, iron);
    for (const u of [-.67, .09]) {
      p(u, .081, .10, .018, .45, .57, brass);
      p(u - .12, .072, .17, .012, .62, .66, cream);
    }
    p(.70, .040, .09, .045, .18, .76, 0x8e9a75);
    for (const y of [.23, .69]) p(.70, .038, .23, .084, y, y + .06, iron);
    p(.70, .044, .32, .04, .46, .61, accent);
    p(.70, .071, .07, .015, .49, .59, iron);
    p(-.29, .070, .42, .014, .34, .37, accent);
  } else if (district === 'municipal-core') {
    // Public works' numbered panel and a surveyed masonry repair.
    p(0, .013, 2.08, .025, .23, .79, stone, Finish.limestone);
    panel(-.42, .84, .32, .70, paint);
    p(-.42, .072, .53, .012, .46, .65, brass);
    serialMark((u, y, w, h) => p(u, .082, w, .008, y - h / 2, y + h / 2, iron), seed % 100, -.42, .55, .13);
    p(.57, .030, .69, .026, .27, .74, accent, Finish.limestone);
    p(.57, .050, .025, .014, .35, .64, paint);
    p(.57, .050, .30, .014, .485, .51, paint);
    for (const y of [.31, .69]) p(.57, .050, .50, .014, y, y + .016, cream);
  } else if (district === 'crown-hill') {
    // Tidy irrigation access, brass valve labels and carefully pointed stone.
    p(0, .011, 1.99, .024, .22, .77, stone, Finish.limestone);
    panel(-.37, 1.02, .30, .70, paint);
    for (const u of [-.64, -.12]) {
      p(u, .071, .29, .018, .41, .61, brass);
      p(u, .084, .14, .012, .455, .565, iron);
      p(u, .089, .19, .008, .49, .52, accent);
    }
    p(.67, .038, .43, .05, .43, .68, brass);
    serialMark((u, y, w, h) => p(u, .069, w, .012, y - h / 2, y + h / 2, iron), seed % 100, .67, .555, .15);
    p(.67, .029, .59, .025, .27, .32, cream);
  } else {
    // Venue bills overlap an old delivery hatch; their corners stay attached.
    panel(-.40, 1.08, .27, .75, paint);
    p(-.48, .073, .46, .014, .36, .69, accent);
    p(-.15, .075, .39, .016, .31, .63, cream);
    for (let i = 0; i < 3; i++) p(-.15, .087, .26 - i * .035, .008, .37 + i * .069, .39 + i * .069, iron);
    p(-.48, .084, .27, .008, .58, .62, cream);
    p(.61, .025, .58, .06, .25, .74, stone);
    for (let i = 0; i < 4; i++) p(.42 + i * .125, .060, .075, .015, .28, .46 + i % 2 * .08, accent);
    p(.61, .060, .45, .012, .62, .67, brass);
  }
}

const lowerWallFinishes = new Set<FinishId>([Finish.brick, Finish.limestone, Finish.steel,
  Finish.weatherboard, Finish.civicStone, Finish.sash, Finish.deco]);
function solidBounds(solid: BuildingSolid): Bounds {
  const yaw = solid[10] ?? 0, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return { x: solid[0], z: solid[1], width: c * solid[2] + s * solid[3], depth: s * solid[2] + c * solid[3] };
}

/** Survey actual generated masonry. Panels stop below the .85 m window sill;
 * a threshold, stair, column or projecting door frame rejects the site. */
export function dressStreetFrontage(lot: Lot, district: CityDistrictId, generated: readonly BuildingSolid[], cameraFace = 0,
  paint?: (x: number, z: number, yaw: number) => void): number {
  const solids = generated.slice();
  const sites: { x: number; z: number; yaw: number; face: number; score: number; seed: number }[] = [];
  for (const solid of solids) {
    if (solid[8] || solid[10] || solid[4] > .20 || solid[5] < .86
      || !lowerWallFinishes.has(solid[7] ?? Finish.paint) || Math.min(solid[2], solid[3]) < 2.1) continue;
    for (const face of [cameraFace]) {
      const yaw = face * Math.PI / 2, sn = Math.sin(yaw), cs = Math.cos(yaw);
      const span = face % 2 ? solid[3] : solid[2], depth = face % 2 ? solid[2] : solid[3];
      if (span < 3.4) continue;
      for (const fraction of [-.37, -.18, .18, .37, 0]) {
        const along = fraction * (span - 2.3);
        const x = solid[0] + cs * along + sn * depth / 2, z = solid[1] - sn * along + cs * depth / 2;
        const clear = { x: x + sn * .10, z: z + cs * .10,
          width: Math.abs(cs) * 2.32 + Math.abs(sn) * .18,
          depth: Math.abs(sn) * 2.32 + Math.abs(cs) * .18 };
        if (solids.some(other => other !== solid && other[4] < .82 && other[5] > .16
          && overlaps(clear, solidBounds(other), .035))) continue;
        const seed = addressSeed(`${lot.seed}/${face}/${x.toFixed(3)}/${z.toFixed(3)}`);
        const outward = (face === 0 ? z : face === 1 ? x : face === 2 ? -z : -x)
          / (face % 2 ? lot.w / 2 : lot.d / 2);
        sites.push({ x, z, yaw, face, seed, score: outward + seed / 0x100000000 * .25 });
      }
    }
  }
  sites.sort((a, b) => b.score - a.score);
  const used: { x: number; z: number }[] = [];
  for (const site of sites) {
    const cs = Math.cos(site.yaw), sn = Math.sin(site.yaw);
    // Both groups must be readable from the fixed +z camera, with separate
    // projected silhouettes. Unseen side/back faces do not need duplicate art.
    if (used.some(other => Math.abs((site.x - other.x) * cs - (site.z - other.z) * sn) < 2.65)) continue;
    used.push(site);
    const p: WallPart = (u, out, w, d, low, high, color, finish = Finish.paint) =>
      lot.part(site.x + cs * u + sn * out, site.z - sn * u + cs * out, w, d, low, high,
        color, finish, undefined, 0, site.yaw);
    if (paint && used.length === 1) paint(site.x + sn * .008, site.z + cs * .008, site.yaw);
    else lowerWall(p, district, site.seed);
    if (used.length === 2) break;
  }
  return used.length;
}

/** Belongings and repairs use each object's existing local frame. Nothing is
 * left on its approach or outside the collider used by walkers and vehicles. */
export function dressFurnitureGrain(box: CityBox, item: StreetDetail): void {
  const { x, z, yaw, seed, districtId, detailKind } = item, [, d] = STREET_DETAIL_DIMENSIONS[detailKind];
  const cs = Math.cos(yaw), sn = Math.sin(yaw), [stone, accent, paint] = palettes[districtId];
  const occupation = (seed >>> 7) % 4;
  const p = (u: number, v: number, width: number, depth: number, low: number, high: number, color: number,
    finish: FinishId = Finish.paint) => box(color, x + cs * u + sn * v, (low + high) / 2,
    z - sn * u + cs * v, width, high - low, depth, 0, yaw, finish);
  if (detailKind === 'cafe-table' || detailKind === 'parasol-table') {
    // One occupied setting, a cleared place or a folded menu. Leaving some
    // table area free makes each cluster feel used rather than identically set.
    if (occupation < 2) {
      p(.26, .28, .29, .24, .85, .874, cream);
      p(.26, .28, .21, .17, .874, .883, stone);
      if (occupation === 0) p(.25, .28, .16, .12, .883, .919, 0xa18361);
      p(.48, .04, .025, .27, .85, .871, brass);
      p(.48, -.075, .072, .075, .862, .875, brass);
    } else {
      p(.22, .28, .43, .27, .85, .864, occupation === 2 ? accent : cream);
      p(.22, .28, .015, .25, .864, .869, iron);
      for (const u of [.10, .32]) p(u, .28, .13, .022, .864, .869, paint);
    }
    if (occupation !== 3) {
      p(-.15, -.32, .22, .27, .85, .865, accent);
      p(-.15, -.32, .17, .22, .865, .877, cream);
      for (let i = 0; i < 2; i++) p(-.15, -.38 + i * .08, .12 - i * .018, .018, .877, .882, iron);
    }
  } else if (detailKind === 'bench') {
    for (const u of [-1.02, 1.02]) for (const v of [-.25, .25]) p(u, v, .065, .065, .578, .590, brass);
    if (occupation === 0) {
      p(-.72, -.10, .44, .29, .58, .600, districtId === 'crown-hill' ? paint : accent);
      p(-.72, -.02, .43, .045, .600, .615, cream);
      for (const u of [-.90, -.76, -.62]) p(u, .057, .025, .065, .59, .605, cream);
    } else if (occupation === 1) {
      p(-.72, -.06, .39, .30, .58, .616, paint);
      p(-.72, -.06, .35, .27, .616, .641, cream);
      p(-.72, -.06, .39, .30, .641, .654, accent);
      p(-.86, -.06, .035, .30, .616, .654, paint);
    } else if (occupation === 2) {
      p(-.61, -.10, .68, .12, .578, .586, stone, Finish.weatherboard);
      for (const u of [-.87, -.35]) p(u, -.10, .055, .055, .586, .594, iron);
    }
    if (seed % 2 === 0) {
      p(.97, -.385, .34, .025, .81, .93, brass);
      p(.97, -.401, .23, .012, .85, .872, iron);
    }
  } else if (detailKind === 'planter') {
    // Maker's plate and patched rim stay on the vessel, below its leaves.
    // The vessel tapers inward; this mount reaches its sloped wall instead of
    // assuming the full-width rim continues down behind the flat nameplate.
    p(.82, d / 2 - .065, .55, .11, .39, .58, iron);
    p(.82, d / 2 - .017, .51, .028, .39, .58, accent);
    p(.82, d / 2 - .001, .35, .009, .47, .49, iron);
    for (const u of [.61, 1.03]) p(u, d / 2 - .001, .03, .009, .43, .46, cream);
    p(-.84, d / 2 - .055, .28, .09, .71, .738, stone, Finish.limestone);
    p(-.84, d / 2 - .052, .025, .095, .738, .744, iron);
  } else if (detailKind === 'bicycle') {
    // The carrier meets the seat stay and rear axle; every load rests on it.
    p(-.63, .02, .045, .11, .43, .79, iron);
    p(-.40, .02, .13, .12, .76, .80, iron);
    p(-.66, .02, .47, .29, .77, .81, iron);
    for (const u of [-.85, -.48]) p(u, .02, .035, .26, .81, .83, brass);
    if (occupation === 0 || occupation === 1) {
      p(-.66, .02, .31, .21, .81, .94, occupation ? stone : accent);
      p(-.66, .02, .045, .22, .94, .955, cream);
    } else if (occupation === 2) {
      p(-.66, .02, .33, .23, .81, .855, paint);
      for (const u of [-.81, -.51]) p(u, .02, .035, .23, .855, .98, accent);
      for (const v of [-.08, .12]) p(-.66, v, .33, .035, .855, .98, accent);
      p(-.66, .02, .23, .14, .855, .94, cream);
    } else {
      p(-.66, .22, .35, .16, .51, .80, paint);
      p(-.66, .20, .35, .20, .78, .82, accent);
      for (const u of [-.76, -.56]) p(u, .14, .035, .075, .73, .81, brass);
    }
    p(.58, -.20, .12, .12, 1.09, 1.135, brass);
    p(-.94, .02, .045, .11, .55, .65, 0xad6150);
    p(.88, .02, .035, .13, .55, .65, cream);
  } else if (detailKind === 'noticeboard') {
    // Tear-off tabs sit below the existing poster atlas rather than over it.
    p(-.12, .149, .90, .018, .845, .93, cream);
    for (let i = 0; i < 6; i++) p(-.49 + i * .145, .15, .105, .022, .75 + i % 3 * .018, .845, accent);
    for (const u of [-.82, .82]) p(u, .099, .055, .02, 1.12, 1.175, brass);
    p(.60, .159, .25, .012, .94, .99, stone);
  } else if (detailKind === 'market-crates') {
    for (const u of [-.84, .80]) {
      p(u, .603, .39, .018, .22, .38, cream);
      p(u, .615, .25, .008, .30, .325, paint);
      p(u - .12, .615, .035, .008, .25, .28, iron);
    }
    // Repair plates sit on the slats instead of crossing the modeled fruit.
    p(occupation & 1 ? -.84 : .80, .609, .13, .025, .17, .32, paint);
    p(1.12, -.40, .21, .37, .621, .634, accent);
  } else if (detailKind === 'cable-spool') {
    for (const u of [-.49, .49]) for (const v of [-.35, .35]) p(u, v, .067, .067, 1.089, 1.099, iron);
    p(-.24, -.26, .43, .23, 1.089, 1.096, cream);
    p(-.24, -.26, .27, .025, 1.096, 1.10, paint);
    p(.47, .06, .031, .52, 1.089, 1.099, 0x695d4d);
    p(.49, .25, .11, .022, 1.089, 1.10, 0x695d4d);
  } else if (detailKind === 'work-stock') {
    p(.40, .36, .47, .35, 1.043, 1.077, iron);
    p(.40, .36, .39, .28, 1.077, 1.086, stone);
    for (let i = 0; i < 3; i++) {
      p(.28 + i * .12, .35, .045, .21, 1.086, 1.104, brass);
      p(.28 + i * .12, .44, .077, .055, 1.097, 1.114, iron);
    }
    p(-1.39, -.48, .23, .17, 1.043, 1.17, paint);
    p(-1.39, -.48, .12, .07, 1.17, 1.22, cream);
    p(.92, -.51, .44, .15, 1.043, 1.067, accent);
  } else if (detailKind === 'refuse-pickup') {
    p(.67, .10, .48, .51, .426, .444, cream);
    for (let i = 0; i < 3; i++) p(.67, -.05 + i * .10, .34 - i * .045, .027, .444, .451, paint);
    p(.85, .26, .15, .12, .444, .461, stone);
    p(-.65, .26, .20, .21, .70, .73, accent);
  } else {
    p(-.25, -.015, .21, .36, 1.087, 1.098, stone);
    for (let i = 0; i < 3; i++) p(-.31 + i * .065, -.015, .022, .26, 1.098, 1.11, iron);
    p(.21, .397, .21, .015, .32, .48, accent);
    p(.21, .409, .13, .008, .37, .395, cream);
  }
}

export interface StreetGrainSummary {
  sites: number;
  pieces: number;
  byDistrict: Record<CityDistrictId, { sites: number; pieces: number }>;
}

/** The whole street network receives small working surfaces, including edge
 * parcels, mission blocks and landmarks excluded from procedural furniture.
 * Pavement additions are flush (under 9 mm) and use the existing city batches. */
export function buildStreetGrain(box: CityBox,
  namedExteriorParts: ReadonlyMap<string, readonly Parameters<CityBox>[]> = new Map()): StreetGrainSummary {
  const summary: StreetGrainSummary = { sites: 0, pieces: 0,
    byDistrict: Object.fromEntries(CITY_DISTRICTS.map(d => [d.id, { sites: 0, pieces: 0 }])) as StreetGrainSummary['byDistrict'] };
  const fixtures = sidewalkFixtures(WORLD.roads).bases;
  function atSite(district: CityDistrictId, build: (part: CityBox) => void): void {
    const count = summary.byDistrict[district]; count.sites++; summary.sites++;
    build((...args) => { count.pieces++; summary.pieces++; box(...args); });
  }
  const clear = (x: number, z: number, width: number, depth: number) => {
    const site = { x, z, width, depth }, radius = Math.hypot(width, depth) / 2 + .2;
    return !railwayAt(x, z, radius) && !drivewayAt(x, z, radius)
      && !fixtures.some(item => overlaps(site, item, .2))
      && !WORLD.obstacles.some(item => overlaps(site, item, .3));
  };
  for (const axis of ['x', 'z'] as const) {
    const roads = axis === 'x' ? WORLD.roads.horizontal : WORLD.roads.vertical;
    const junctions = axis === 'x' ? WORLD.roads.vertical : WORLD.roads.horizontal;
    const edges = axis === 'x' ? [WORLD.bounds.minX, ...junctions, WORLD.bounds.maxX]
      : [WORLD.bounds.minZ, ...junctions, WORLD.bounds.maxZ];
    for (const road of roads) for (let bay = 0; bay < edges.length - 1; bay++) for (const side of [-1, 1]) {
      const from = edges[bay], to = edges[bay + 1];
      if (to - from < 35) continue;
      const placed: number[] = [], stations = to - from >= 70 ? [.31, .69] : [.5];
      for (let station = 0; station < stations.length; station++) {
        const seed = addressSeed(`street-grain/${axis}/${road}/${bay}/${side}/${station}`);
        const across = road + side * (9.5 + ((seed >>> 5) % 3) * .1);
        const shift = seed % 7 - 3, desired = from + (to - from) * stations[station];
        const along = [desired + shift, desired, desired + 7, desired - 7].find(value => {
          if (value - from < 19 || to - value < 19) return false;
          if (placed.some(other => Math.abs(other - value) < 18)) return false;
          return clear(axis === 'x' ? value : across, axis === 'x' ? across : value,
            axis === 'x' ? 2.65 : 1.18, axis === 'x' ? 1.18 : 2.65);
        });
        if (along === undefined) continue;
        const x = axis === 'x' ? along : across, z = axis === 'x' ? across : along;
        const district = districtAt(x, z)?.id;
        if (!district) continue;
        placed.push(along);
        atSite(district, b => {
          const [stone, accent, paint] = palettes[district], yaw = axis === 'x' ? 0 : Math.PI / 2;
          const cs = Math.cos(yaw), sn = Math.sin(yaw);
          const p = (u: number, v: number, w: number, d: number, layer: number, color: number, finish: FinishId = Finish.paint) =>
            b(color, x + cs * u + sn * v, SIDEWALK_TOP + .001 + layer * .0012, z - sn * u + cs * v,
              w, .0018, d, 0, yaw, finish);
          const family = (seed >>> 12) % 4, industrial = district === 'breakwater' || district === 'switchyard';
          if (family === 1) {
            // An offset pair of reinstated slabs: broad repair shapes, a narrow
            // saw cut and one old fixing. Neither a label nor a litter scatter.
            p(-.43, -.08, 1.46, .87, 0, iron);
            p(-.43, -.08, 1.38, .79, 1, stone, Finish.terrace);
            p(.71, .11, .77, .79, 0, paint);
            p(.71, .11, .69, .71, 1, accent, Finish.terrace);
            p(-.54, -.08, .038, .78, 2, paint);
            p(.70, .08, .20, .32, 2, iron);
            p(.70, .08, .12, .23, 3, stone, Finish.steel);
            if (industrial) {
              p(-.42, -.08, .76, .25, 2, paint, Finish.steel);
              p(-.42, -.08, .56, .09, 3, iron);
            } else if (district === 'blackglass') {
              for (const u of [-.80, -.51, -.22]) p(u, .26, .21, .12, 2, u === -.51 ? accent : paint, Finish.terrace);
            } else p(-.90, -.23, .23, .30, 2, paint, Finish.setts);
            return;
          }
          if (family === 2) {
            // A utility strip has a long, narrow silhouette and two differently
            // sized lids; civic and garden districts keep a clean stone surround.
            p(-.13, -.10, 2.15, .60, 0, iron);
            p(-.13, -.10, 2.06, .51, 1, stone, Finish.terrace);
            p(-.61, -.10, .82, .37, 2, paint, Finish.steel);
            p(.33, -.10, .62, .37, 2, industrial ? accent : paint, Finish.steel);
            for (const u of [-.85, -.36, .14, .51]) p(u, -.10, .07, .16, 3, iron);
            p(.88, .24, .47, .49, 0, paint);
            p(.88, .24, .40, .42, 1, accent, Finish.setts);
            if (district === 'low-ward' || district === 'breakwater') p(.85, .24, .035, .41, 2, stone);
            return;
          }
          if (family === 3) {
            // A mended paving course is wider than its short transverse seam.
            // Unequal lengths keep adjacent street sections from looking tiled.
            p(-.26, 0, 1.83, .97, 0, paint);
            p(-.44, -.22, 1.43, .42, 1, stone, Finish.terrace);
            p(-.20, .22, 1.91, .42, 1, stone, Finish.terrace);
            p(.83, -.17, .57, .52, 0, iron);
            p(.83, -.17, .49, .44, 1, accent, Finish.setts);
            p(-.43, -.22, .035, .40, 2, paint);
            p(.16, .22, .035, .40, 2, paint);
            if (industrial) {
              p(-.80, .21, .36, .24, 2, iron);
              p(-.80, .21, .23, .12, 3, accent, Finish.steel);
            } else if (district === 'municipal-core' || district === 'crown-hill') {
              p(.84, -.17, .18, .045, 2, brass);
              p(.84, -.17, .045, .18, 2, brass);
            } else p(.84, -.17, .20, .055, 2, paint);
            return;
          }
          // A saw-cut seam, reinstated slab and a shorter old repair beside it.
          p(0, 0, 2.42, 1.05, 0, iron);
          p(-.015, -.008, 2.33, .96, 1, stone, Finish.terrace);
          p(.87, -.01, .045, .94, 2, paint);
          p(1.05, .10, .26, .72, 2, accent, Finish.terrace);
          if (district === 'breakwater' || district === 'switchyard') {
            p(-.34, 0, 1.26, .78, 2, paint, Finish.steel);
            p(-.34, 0, 1.11, .63, 3, iron);
            for (let i = 0; i < 4; i++) p(-.75 + i * .27, 0, .09, .54, 4, stone, Finish.steel);
            for (const u of [-.83, .15]) for (const v of [-.30, .30]) p(u, v, .045, .045, 5, cream);
            p(.51, -.12, .25, .32, 3, accent);
            p(.51, -.12, .055, .24, 4, iron);
            if (district === 'breakwater') {
              p(.39, .32, .48, .028, 4, 0xa18a6c);
              p(.52, .38, .39, .025, 4, 0x877657);
            } else for (const u of [.36, .48, .60]) p(u, .29, .055, .15, 4, accent);
          } else if (district === 'low-ward') {
            for (let i = 0; i < 3; i++) p(-.78 + i * .48, .03, .43, .73, 2, i === seed % 3 ? accent : paint, Finish.setts);
            p(-.60, -.10, .42, .35, 3, iron);
            p(-.60, -.10, .33, .26, 4, stone, Finish.steel);
            p(-.60, -.10, .14, .038, 5, iron);
            for (let i = 0; i < 3; i++) p(.40 + i * .105, .31, .044, .16 - i * .025, 4, cream);
            p(.46, -.24, .22, .17, 3, 0xb7aa86);
            p(.46, -.24, .12, .022, 4, iron);
          } else if (district === 'municipal-core') {
            p(-.39, 0, 1.05, .72, 2, paint, Finish.steel);
            p(-.39, 0, .89, .56, 3, stone, Finish.steel);
            for (const u of [-.69, -.09]) p(u, .02, .09, .20, 4, iron);
            p(-.39, 0, .27, .22, 4, brass);
            serialMark((u, v, w, d) => p(u, v, w, d, 5, iron), seed % 100, -.39, 0, .14);
            p(.53, .02, .34, .04, 4, brass);
            p(.53, .02, .04, .34, 4, brass);
          } else if (district === 'crown-hill') {
            p(-.43, 0, .74, .48, 2, paint, Finish.steel);
            p(-.43, 0, .48, .74, 2, paint, Finish.steel);
            p(-.43, 0, .60, .34, 3, stone, Finish.steel);
            p(-.43, 0, .34, .60, 3, stone, Finish.steel);
            p(-.43, 0, .22, .06, 4, iron);
            p(.43, -.04, .34, .25, 3, brass);
            serialMark((u, v, w, d) => p(u, v, w, d, 4, iron), seed % 100, .43, -.04, .13);
            p(.47, .28, .54, .035, 3, cream);
          } else {
            for (let i = 0; i < 5; i++) for (const side of [-1, 1]) p(-.87 + i * .31, side * .22,
              .27, .21, 2, (i + Number(side > 0)) % 2 ? paint : accent, Finish.terrace);
            p(-.27, 0, 1.42, .065, 3, brass);
            p(.53, .12, .25, .37, 3, cream);
            p(.53, .12, .17, .055, 4, paint);
            p(.42, -.23, .31, .14, 3, accent);
            for (let i = 0; i < 3; i++) p(.31 + i * .09, -.23, .035, .08, 4, iron);
          }
        });
      }
    }
  }
  // Named buildings have a continuous authored skirt even when upper floors
  // step back. Read its +z face in the fixed gameplay camera; actual production
  // trim, columns, doors and steps decide where each small assembly can fit.
  for (const site of WORLD.obstacles) {
    const district = districtAt(site.x, site.z)?.id;
    if (!district) continue;
    if (site.sign && site.width >= 6 && site.depth >= 6) {
      const generated = namedExteriorParts.get(site.id);
      if (!generated?.length) continue; // Never infer a clear front from collision alone.
      const front = site.z + site.depth / 2, scale = site.width < 18 ? .82 : 1;
      const half = 1.16 * scale, inset = half + .20;
      const trim = generated.filter(part => {
        const yaw = part[8] ?? 0, halfZ = Math.abs(Math.sin(yaw)) * part[4] / 2 + Math.abs(Math.cos(yaw)) * part[6] / 2;
        return part[2] - part[5] / 2 < .83 && part[2] + part[5] / 2 > .18
          && part[3] + halfZ > front + .04 && part[3] - halfZ < front + .23;
      }).map(part => {
        const yaw = part[8] ?? 0, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
        return { x: part[1], z: part[3], width: c * part[4] + s * part[6], depth: s * part[4] + c * part[6] };
      });
      const used: number[] = [];
      for (const side of [-1, 1]) {
        const candidates: number[] = [];
        for (let offset = -site.width / 2 + inset; offset <= site.width / 2 - inset; offset += .55) {
          if (offset * side >= 0) candidates.push(offset);
        }
        candidates.sort((a, b) => Math.abs(a - side * site.width * .30) - Math.abs(b - side * site.width * .30));
        const offset = candidates.find(value => {
          const footprint = { x: site.x + value, z: front + .127, width: half * 2, depth: .18 };
          return used.every(other => Math.abs(other - value) > half * 2 + .35)
            && !trim.some(other => overlaps(footprint, other, .035))
            && !WORLD.obstacles.some(other => other !== site && overlaps(footprint, other, .08));
        });
        if (offset === undefined) continue;
        used.push(offset);
        const x = site.x + offset, z = front + .027;
        atSite(district, b => {
          const p: WallPart = (u, out, w, d, low, high, color, finish = Finish.paint) =>
            b(color, x + u * scale, (low + high) / 2, z + out, w * scale, high - low, d, 0, 0, finish);
          lowerWall(p, district, addressSeed(`${site.id}/front/${side}`));
        });
      }
    } else if (site.kind === 'container') {
      atSite(district, b => {
        const seed = addressSeed(site.id), width = Math.min(1.20, site.width * .25);
        const x = site.x + site.width * .24, z = site.z + site.depth / 2 + .025;
        b(iron, x, .77, z, width + .12, .63, .045);
        b(cream, x, .78, z + .029, width, .50, .018);
        serialMark((u, y, w, h) => b(iron, x + u, y, z + .043, w, h, .01), seed % 100, 0, .79, .27);
        for (const u of [-1, 1]) b(palettes[district][1], x + u * width * .39, .56, z + .042, .075, .045, .01);
        b(0x907454, x - width * .34, .41, z + .015, .09, .18, .025);
      });
    }
  }
  return summary;
}
