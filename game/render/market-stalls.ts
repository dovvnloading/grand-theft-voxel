import type { Collider } from '../world';
import { CITY_LANDMARKS, districtAt } from '../city-content';
import { addressSeed } from '../urban-plan';
import { gold, iron, ivory, wood, zinc, type Surface } from './building-kit';
import type { Part } from './building-parts';
import { Finish } from './city-surfaces';
import type { CityBox } from './district-architecture';
import { octagonalBand } from './roof-sections';
import { member, partsAt } from './structural-members';

const chain: Surface = [0x494743, Finish.paint], canvas: Surface = [0xd3bd96, Finish.paint];
const daytime = [0x597977, 0x9a6949, 0x526f87], evening = [0x764a63, 0x594b6b, 0x874e5a];
const markets = CITY_LANDMARKS.filter(site => site.site === 'market' || site.site === 'night-market');

export function marketStall(box: CityBox, o: Collider): void {
  const { x, z, width: w, depth: d, height: h } = o, p = partsAt(box, x, z);
  const court = markets.find(site => Math.abs(x - site.block.x) < 30 && Math.abs(z - site.block.z) < 28);
  const side = court ? Math.sign(court.block.x - x) : x % 80 >= 40 ? -1 : 1;
  const night = districtAt(x, z)?.id === 'blackglass', seed = addressSeed(o.id);
  const variant = court ? Math.round((z - court.block.z + 17) / 18) + (side < 0 ? 1 : 0) : seed;
  const fabric: Surface = [(night ? evening : daytime)[variant % 3], Finish.paint];
  // The low shopfront faces the aisle. The opposite half shelters stock, with some counters partly uncovered.
  const front = side * w * .47, back = -side * w * .47, ridge = -side * w * .05;
  const edge = night ? h + .02 : h - .22, peak = edge + (night ? .83 : 1.02);
  const open = variant % 3 !== 0;
  const lip = side * w * (open ? (variant % 3 === 1 ? .12 : .28) : .47);
  for (const px of [front, back]) for (const sz of [-1, 1]) {
    const end = sz * d * .40;
    p(px, end, .22, .22, .10, edge, night ? iron[0] : wood[0], Finish.paint);
    p(px, end, .33, .33, .08, .30, ...iron);
  }
  for (const a of [front, back]) p(a, 0, .19, d * .88, edge - .17, edge, ...wood);
  for (const s of [-1, 1]) {
    const end = s * d * .40;
    member(p, [back, edge, end], [ridge, peak, end], .18, .16, wood);
    member(p, [ridge, peak, end], [front, edge, end], .18, .16, wood);
  }
  p(ridge, 0, .17, d + .16, peak - .10, peak + .035, ...wood);
  const bays = night ? 3 : 5, pitch = d / bays, frontHeight = edge + (peak - edge) * (front - lip) / (front - ridge);
  for (let i = 0; i < bays; i++) {
    const v = -d / 2 + (i + .5) * pitch;
    const cover: Surface = night || i % 2 === 0 ? fabric : canvas;
    member(p, [back, edge + .07, v], [ridge, peak + .07, v], pitch + .018, .105, cover);
    member(p, [ridge, peak + .07, v], [lip, frontHeight + .07, v], pitch + .018, .105, cover);
    p(lip, v, .12, pitch, frontHeight - .26, frontHeight + .075, ...(night ? gold : cover));
  }
  for (const sz of [-1, 1]) p(side * w * .28, sz * d * .29, .45, .51, .12, 1.18, ...wood);
  p(side * w * .28, 0, w * .38, d * .79, 1.16, 1.34, ...(night ? zinc : wood));
  if (night) {
    // A greasy range hood has a duct through the back sheet and a weather cap.
    const flue = -side * w * .27, fy = peak + .69;
    p(flue, -d * .18, 1.72, 1.25, .10, 1.25, ...iron);
    p(flue, -d * .18, 2.05, 1.50, 2.21, 2.62, ...zinc, [.45, .54, 0, 0]);
    p(flue, -d * .18, .47, .48, 2.61, fy, ...zinc);
    p(flue, -d * .18, .77, .77, fy, fy + .15, ...iron);
    const stove = side * w * .30;
    p(stove, 0, w * .21, d * .60, 1.34, 1.46, ...iron);
    for (const v of [-d * .20, 0]) {
      octagonalBand(p, stove, v, .94, 1.46, 1.81, zinc);
      octagonalBand(p, stove, v, 1.02, 1.80, 1.88, ivory);
      p(stove, v, .24, .19, 1.88, 1.98, ...iron);
    }
    p(stove, d * .21, w * .18, d * .14, 1.46, 1.52, ...wood);
    for (const sz of [-.31, 0, .31]) {
      p(front, sz * d, .11, .11, edge - .72, edge, ...iron);
      octagonalBand(p, front, sz * d, .62, edge - 1.02, edge - .59, [sz === 0 ? 0xedb379 : 0xad5d50, Finish.paint]);
    }
  } else {
    for (let i = 0; i < 3; i++) {
      const v = (i - 1) * d * .225;
      p(side * w * .28, v, w * .28, d * .20, 1.34, 1.62, ...wood);
      p(side * w * .28, v, w * .25, d * .175, 1.62, 1.65, variant % 2 ? 0xb19b68 : 0xb7c9bc, Finish.paint);
      for (const j of [-1, 0, 1]) p(side * w * .28 + j * .47, v, .30, d * .13, 1.65, 1.82,
        variant % 2 ? (i % 2 ? 0xb48449 : 0x8e7451) : 0x778e90, Finish.paint, undefined, 0, .19);
    }
    if (open) p(lip, 0, .31, d + .12, frontHeight - .08, frontHeight + .17, ...canvas);
    // A replacement panel is stitched onto one sheet. Its seam follows the pitch of the cloth.
    if (variant % 3 === 2) {
      const x0 = back + (ridge - back) * .24, x1 = back + (ridge - back) * .55;
      member(p, [x0, edge + (peak - edge) * .24 + .137, -d * .24], [x1, edge + (peak - edge) * .55 + .137, -d * .24], 1.22, .043, [0xb69f77, Finish.paint]);
    }
  }
  // Packed fish boxes and empty bottle crates collect at the sheltered back corner.
  const store = -side * w * .30, corner = d * .31;
  p(store, corner, w * .23, d * .24, .10, .23, ...wood);
  const crate: Surface = night ? [0x667c63, Finish.paint] : [0xb5bba5, Finish.paint];
  for (let i = 0; i < 2; i++) {
    const y = .23 + i * .43;
    p(store, corner, w * .20, d * .21, y, y + .39, ...crate);
    p(store, corner, w * .21, d * .22, y + .38, y + .43, ...(night ? iron : ivory));
    p(store, corner + d * .108, w * .085, .07, y + .17, y + .26, ...iron);
  }
  // Produce cartons break down into flat stacks; loose wrappers catch at the legs facing the aisle.
  const foot = side * w * .458, end = d * .36;
  for (let i = 0; i < 3; i++) p(foot - side * .48, end - .39, .99, .76, .11 + i * .07, .17 + i * .07,
    i % 2 ? 0x9e8460 : 0xab916c, Finish.paint, undefined, 0, .09 * i);
  p(foot - side * .49, end - .40, .19, .80, .31, .33, 0x6e634f, Finish.paint, undefined, 0, .18);
  for (const [dx, dz, angle] of [[.29, -.63, .27], [-.12, -1.0, -.38], [.41, -1.52, .40]]) {
    p(foot + side * dx, end + dz, .37, .29, .116, .137, night ? 0xc7c0a3 : 0xb4b5a5, Finish.paint, undefined, 0, angle);
  }
  if (court) {
    p(front, -d * .40, .19, .20, edge, 5.12, ...iron);
    p(front, -d * .40, .30, .30, 5.05, 5.22, ...gold);
  }
}

/** Each span terminates on the inside corner post of a pair of facing stalls. */
export function marketLights(p: Part, night: boolean): void {
  const extent = 22 - 10 * .47;
  for (const row of [-17, 1, 19]) {
    const z = row - 9 * .40, at = (t: number) => 5.15 - .84 * 4 * t * (1 - t);
    for (let i = 0; i < 8; i++) {
      const t = i / 8, next = (i + 1) / 8, x = -extent + 2 * extent * t, end = -extent + 2 * extent * next;
      member(p, [x, at(t), z], [end, at(next), z], .085, .09, chain);
      if (!i) continue;
      const y = at(t);
      p(x, z, .08, .08, y - .27, y + .015, ...iron);
      if (night) {
        octagonalBand(p, x, z, .56, y - .68, y - .27, [i % 2 ? 0xcb725f : 0xd7ac76, Finish.paint]);
        p(x, z, .34, .34, y - .77, y - .66, ...iron);
      } else p(x, z, .35, .35, y - .43, y - .25, ...ivory);
      p(x, z, .19, .19, y - (night ? .81 : .55), y - (night ? .76 : .42), 0xf4c789, Finish.paint, undefined, 1.3);
    }
  }
}
