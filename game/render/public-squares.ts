import type { Part } from './building-parts';
import { concrete, copper, iron, ivory, type Surface } from './building-kit';
import { Finish } from './city-surfaces';
import { facetedCap, octagonalBand } from './roof-sections';
import { member } from './structural-members';
import { mulchBed, perennialFlowers, plantedShrub, sedgeTuft } from './planting-details';

const enamel: Surface = [0xc6bd92, Finish.roadPaint], patina: Surface = [0x667069, Finish.copper];

function arc(p: Part, x: number, z: number, y: number, r: number, start: number, end: number, segments: number, width: number, skin: Surface) {
  for (let i = 0; i < segments; i++) {
    const a = start + (end - start) * i / segments, b = start + (end - start) * (i + 1) / segments;
    member(p, [x + r * Math.cos(a), y, z + r * Math.sin(a)], [x + r * Math.cos(b), y, z + r * Math.sin(b)], width, .026, skin);
  }
}

export function basketballCourt(p: Part): void {
  const floor = .183, paint = floor + .029, peak = 3.24, cz = 1;
  p(0, cz, 25, 29, .121, floor, 0x805e4c, Finish.asphalt);
  p(5.1, cz + 8.8, 5.5, 3.62, floor, floor + .006, 0x76564a, Finish.tarPatch);
  for (const sx of [-1, 1]) p(sx * 10.95, cz, .18, 26.2, paint - .013, paint + .013, ...enamel);
  p(0, cz, 22, .19, paint - .013, paint + .013, ...enamel);
  arc(p, 0, cz, paint, 2.22, 0, Math.PI * 2, 24, .17, enamel);
  for (const s of [-1, 1]) {
    const end = cz + s * 13, foul = end - s * 5.2, pole = end + s * .80, board = end - s * .74, hoop = board - s * .60;
    p(0, end, 22.06, .18, paint - .013, paint + .013, ...enamel);
    p(0, (end + foul) / 2, 4.5, 5.2, floor, floor + .012, 0x536d69, Finish.asphalt);
    for (const side of [-1, 1]) p(side * 2.30, (end + foul) / 2, .16, 5.20, paint - .013, paint + .013, ...enamel);
    p(0, foul, 4.72, .18, paint - .013, paint + .013, ...enamel);
    arc(p, 0, foul, paint, 2.31, 0, -s * Math.PI, 14, .16, enamel);
    arc(p, 0, hoop, paint, 6.72, 0, -s * Math.PI, 24, .18, enamel);
    for (const side of [-1, 1]) p(side * 6.72, (end + hoop) / 2, .17, Math.abs(end - hoop), paint - .013, paint + .013, ...enamel);
    p(0, pole, .77, .73, floor, floor + .19, ...concrete);
    p(0, pole, .27, .28, floor + .16, 3.46, ...iron);
    member(p, [0, 2.35, pole], [0, 3.55, board], .17, .16, iron);
    member(p, [0, 3.45, pole], [0, 3.55, board], .18, .18, iron);
    p(0, board, 2.15, .18, 3.12, 4.45, 0xaeb5a1, Finish.paint);
    const face = board - s * .11;
    for (const edge of [-1, 1]) p(edge * .39, face, .07, .055, 3.40, 3.96, ...ivory);
    for (const y of [3.39, 3.91]) p(0, face, .86, .055, y, y + .065, ...ivory);
    p(0, (face + hoop) / 2, .25, Math.abs(hoop - face), peak - .06, peak + .05, ...iron);
    arc(p, 0, hoop, peak, .34, 0, Math.PI * 2, 12, .09, [0xc18057, Finish.paint]);
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4, b = a + Math.PI / 8;
      member(p, [.34 * Math.cos(a), peak, hoop + .34 * Math.sin(a)], [.20 * Math.cos(b), peak - .43, hoop + .20 * Math.sin(b)], .055, .055, ivory);
    }
  }
  // A washing line returns to two brackets inside each tenement's side footprint.
  for (const s of [-1, 1]) {
    const lineX = 13.65 * s, reach = 15.6 * s, at = (t: number) => 6.35 - .60 * 4 * t * (1 - t);
    for (const z of [-14, 13]) {
      p(reach, z, .20, .24, .15, 6.45, ...iron);
      member(p, [reach, 6.35, z], [lineX, 6.35, z], .14, .15, iron);
      member(p, [reach, 5.22, z], [lineX, 6.34, z], .12, .13, iron);
    }
    for (let i = 0; i < 10; i++) {
      const z = -14 + i * 2.7, y = at(i / 10);
      member(p, [lineX, y, z], [lineX, at((i + 1) / 10), z + 2.7], .07, .065, iron);
      if ((i + (s > 0 ? 2 : 0)) % 4 === 0) continue;
      const length = i % 3 === 0 ? 1.30 : .80, cloth: Surface = [(i + (s > 0 ? 1 : 0)) % 3 === 0 ? 0xaa8b72 : i % 2 ? 0xafb5a3 : 0x71878a, Finish.paint];
      p(lineX, z + .98, .10, 1.55, y - length, y - .04, ...cloth);
      for (const offset of [.3, 1.62]) p(lineX, z + offset, .14, .10, y - .14, y + .05, ...ivory);
    }
  }
}

export function gardenFountain(p: Part, diameter: number): void {
  const limestone: Surface = [0xb9b29a, Finish.paint], water: Surface = [0x559492, Finish.paint];
  octagonalBand(p, 0, 0, diameter, .14, .34, limestone);
  octagonalBand(p, 0, 0, diameter - .35, .34, .75, limestone);
  octagonalBand(p, 0, 0, diameter - .22, .75, .89, ivory);
  octagonalBand(p, 0, 0, diameter - 1.03, .889, .915, water);
  octagonalBand(p, 0, 0, 2.9, .91, 1.27, limestone);
  octagonalBand(p, 0, 0, 1.47, 1.27, 2.52, patina);
  octagonalBand(p, 0, 0, 2.24, 2.20, 2.52, patina);
  octagonalBand(p, 0, 0, 3.46, 2.51, 2.73, patina);
  octagonalBand(p, 0, 0, 4.26, 2.73, 2.91, copper);
  octagonalBand(p, 0, 0, 3.86, 2.91, 2.94, water);
  octagonalBand(p, 0, 0, .83, 2.93, 3.91, patina);
  octagonalBand(p, 0, 0, 1.72, 3.86, 4.04, patina);
  octagonalBand(p, 0, 0, 2.47, 4.04, 4.22, copper);
  facetedCap(p, 0, 0, .57, 4.22, 4.80, [0xbba16c, Finish.paint], true);
  const flow: Surface = [0xa2c8bd, Finish.paint];
  // Bronze spouts discharge in continuous parabolas, from the bowl to the water below.
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, dx = Math.cos(a), dz = Math.sin(a);
    const pos = (j: number): [number, number, number] => {
      const t = j / 6, r = 2.07 + 1.86 * t;
      return [dx * r, 2.81 + 1.24 * t - 3.13 * t * t, dz * r];
    };
    for (let j = 0; j < 6; j++) member(p, pos(j), pos(j + 1), .13, .13, flow);
    arc(p, dx * 3.93, dz * 3.93, .934, .42, 0, 2 * Math.PI, 8, .08, flow);
    if (i % 2 === 0) member(p, [dx * 1.15, 4.16, dz * 1.15], [dx * 1.60, 2.94, dz * 1.60], .12, .12, flow);
  }
}

/** Four clipped planting quarters are set out from the fountain's two intersecting walks. */
export function parterre(p: Part, sx: number, sz: number): void {
  const x = sx * 13, z = -10 + sz * 11;
  const gravel: Surface = [0xb2a286, Finish.paving], hedge: Surface = [0x506c50, Finish.needles];
  const seed = (sx + 2) * 79 + (sz + 2) * 173;
  p(x, z, 13, 8, .14, .24, ...gravel);
  for (const s of [-1, 1]) {
    p(x, z + s * 3.24, 11.9, .47, .24, .54, ...hedge, [.91, .83, 0, 0]);
    p(x + s * 5.72, z, .47, 6.43, .24, .54, ...hedge, [.83, .91, 0, 0]);
    // Retain the formal layout, but let clipped shoots break its perfect ruler
    // edges. The quieter dark core keeps the hedge dense in every season.
    for (let n = 0; n < 13; n++) p(x - 5.34 + n * .89, z + s * 3.24, .63, .45,
      .45, .58 + n % 3 * .023, 0x71865f, Finish.needles, [.58, .61, 0, 0]);
    for (let n = 0; n < 7; n++) p(x + s * 5.72, z - 2.62 + n * .87, .45, .62,
      .45, .58 + (n + 1) % 3 * .023, 0x71865f, Finish.needles, [.61, .58, 0, 0]);
    for (const t of [-1, 1]) {
      member(p, [x + s * 4.95, .44, z + t * .18], [x + s * .25, .44, z + t * 2.59], .42, .34, hedge);
      // Individual flower stalks occupy the old colored strip. Mulch between
      // them exposes the planted rhythm and gives each plant a clear origin.
      for (let n = 0; n < 2; n++) {
        const u = x + s * (3.36 - n * 1.52), v = z + t * (.53 + n * .75);
        mulchBed(p, u, v, .76, .67, .247, seed + n * 31 + s * 11 + t);
        perennialFlowers(p, u, v, .25, .44, .46 + (n + sx + 1) % 2 * .13,
          seed + n * 59 + s * 19 + t, sx === sz ? 0xbda790 : 0xaa8d9e);
      }
    }
  }
  octagonalBand(p, x, z, 2.0, .24, .48, concrete);
  mulchBed(p, x, z, 1.19, 1.19, .49, seed);
  plantedShrub(p, x, z, .49, .71, .78, seed, true);
  for (const s of [-1, 1]) sedgeTuft(p, x + s * 4.58, z + sz * 2.20, .24, .34, .42, seed + s * 43);
}

/** The harbour survey rose is laid in stone directly below the civic portico. */
export function surveyRose(p: Part): void {
  const z = 15, y = .185;
  const brass: Surface = [0xb79d70, Finish.paint], stone: Surface = [0x92a09a, Finish.paint];
  octagonalBand(p, 0, z, 10.7, .130, .154, [0x6c7b78, Finish.paving]);
  arc(p, 0, z, y, 4.91, 0, Math.PI * 2, 40, .15, brass);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, r = i % 2 ? 2.92 : 4.65, c = Math.cos(a), s = Math.sin(a);
    // A tapered plan piece has a broad heel by the hub and a narrow point at the ring.
    p(c * r / 2, z + s * r / 2, i % 2 ? .74 : 1.16, r, .153, .176, ...(i % 2 ? stone : brass), [.035, 1, 0, 0, 'front'], 0, Math.atan2(c, s));
  }
  octagonalBand(p, 0, z, 1.64, .175, .196, [0x536c69, Finish.paint]);
}
