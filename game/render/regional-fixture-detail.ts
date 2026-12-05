import type { Fixture } from '../regions/streetscape';
import type { CityBatch } from './city';
import { Finish } from './city-surfaces';
import { member, partsAt } from './structural-members';

/** Hardware stays attached to existing physical fixtures. The regional world
 * continues to own their position, size and pedestrian clearance. */
export function dressRegionalFixtureDetail(batch: CityBatch, f: Fixture): void {
  const b = batch.box.bind(batch), { x, z, width: w, depth: d, height: h } = f;
  const part = partsAt(b, x, z);
  switch (f.kind) {
    case 'bench': {
      const alongX = w > d, length = Math.max(w, d), depth = Math.min(w, d);
      for (let i = -1; i <= 1; i++) b(0x5c6052,
        x + (alongX ? 0 : i * depth * .23), .677, z + (alongX ? i * depth * .23 : 0),
        alongX ? length * .93 : .025, .018, alongX ? .025 : length * .93, 0, 0, Finish.grime);
      for (const side of [-1, 1]) {
        const px = x + (alongX ? side * length * .40 : 0), pz = z + (alongX ? 0 : side * length * .40);
        b(0x53645a, px, .80, pz, alongX ? .12 : depth * .88, .12, alongX ? depth * .88 : .12, 0, 0, Finish.castIron);
        b(0x53645a, px, .64, pz, .12, .40, .12, 0, 0, Finish.castIron);
      }
      break;
    }
    case 'kiosk': {
      const face = z + d / 2;
      b(0xc4b696, x, h * .46, face + .10, w * .78, .12, .31, 0, 0, Finish.weatherboard);
      for (const side of [-1, 1]) b(0xb1ac8d, x + side * w * .35, h * .65, face + .09,
        .14, h * .43, .16, 0, 0, Finish.weatherboard);
      b(0x918e75, x, h * .86, face + .09, w * .77, .12, .16);
      for (let i = 0; i < 3; i++) {
        const px = x - w * .21 + i * w * .20;
        b([0xb5a37e, 0x7d8d7c, 0xa78a6c][i], px, h * .51, face + .125, w * .13, .17, .12);
        b(0xd6ccaf, px, h * .555, face + .20, w * .09, .05, .022);
      }
      for (let i = 0; i < 4; i++) b(0x7f8979, x - w * .35 + i * w * .23, h + .36, z,
        .065, .055, d + .39, 0, 0, Finish.zinc);
      b(0x4f5e52, x - w * .31, h + .58, z - d * .2, .65, .43, .58, 0, 0, Finish.steel);
      b(0x87917e, x - w * .31, h + .82, z - d * .2, .83, .09, .75, 0, 0, Finish.zinc);
      break;
    }
    case 'clock': {
      // Four dials make the Exchange clock legible from either street approach.
      for (const side of [-1, 1]) {
        b(0x809082, x, h - .2, z + side * .79, 2.18, 2.18, .14, 0, 0, Finish.copper);
        b(0xd5cbae, x, h - .2, z + side * .88, 1.84, 1.84, .06);
        b(0x394c44, x + .28, h - .2, z + side * .93, .67, .10, .035);
        b(0x394c44, x, h + .10, z + side * .94, .10, .73, .035);
        for (const offset of [-1, 1]) {
          b(0x6d7565, x + offset * .73, h - .2, z + side * .94, .16, .09, .03);
          b(0x6d7565, x, h - .2 + offset * .73, z + side * .94, .08, .16, .03);
        }
        b(0x809082, x + side * 1.10, h - .2, z, .14, 2.18, 1.53, 0, 0, Finish.copper);
        b(0xd5cbae, x + side * 1.19, h - .2, z, .05, 1.83, 1.24);
        b(0x394c44, x + side * 1.23, h + .05, z, .035, .68, .09);
        b(0x394c44, x + side * 1.24, h - .2, z + .18, .035, .10, .45);
      }
      b(0x526e61, x, h + 1.06, z, 2.48, .36, 1.94, 0, 0, Finish.copper, [.61, .65, 0, 0]);
      b(0x9b9f87, x, .20, z, 1.70, .40, 1.68, 0, 0, Finish.limestone);
      for (const y of [.53, 1.10, h - 1.38]) b(0x89937d, x, y, z, 1.02, .12, 1.02, 0, 0, Finish.copper);
      break;
    }
    case 'tram': {
      for (const side of [-1, 1]) {
        b(0xc0ac7b, x + side * w * .505, 1.84, z, .08, .11, d * .91, 0, 0, Finish.paint);
        b(0x445b52, x + side * w * .505, 2.91, z, .09, .16, d * .94, 0, 0, Finish.paint);
        for (const end of [-1, 1]) {
          b(0x293e3a, x + side * w * .509, 1.62, z + end * d * .35, .10, 2.04, .95, 0, 0, Finish.glass);
          b(0xb4aa88, x + side * w * .525, 1.37, z + end * d * .35, .08, 1.50, .075);
          b(0x33453d, x + side * w * .36, .39, z + end * d * .29, .43, .68, .86, 0, 0, Finish.castIron);
        }
      }
      for (const dz of [-d * .34, d * .34]) b(0x6a7f72, x, h + .27, z + dz, w * .65, .28, 1.05, 0, 0, Finish.zinc);
      for (const side of [-1, 1]) {
        member(part, [side * .53, h + .2, -1.1], [side * .72, h + 1.02, .1], .08, .11, [0x677b6b, Finish.steel]);
        member(part, [side * .72, h + 1.02, .1], [side * .53, h + 1.79, -.7], .08, .11, [0x677b6b, Finish.steel]);
      }
      b(0x839281, x, h + 1.82, z - .7, 1.82, .12, .26, 0, 0, Finish.steel);
      break;
    }
    case 'arch': {
      for (const end of [-1, 1]) {
        const pz = z + end * d * .45;
        b(0xa79073, x, .37, pz, w + .12, .74, 2.18, 0, 0, Finish.limestone);
        for (const side of [-1, 1]) {
          b(0x8a725c, x + side * w * .44, h * .39, pz, .42, h * .76, 2.04, 0, 0, Finish.brick);
          b(0xb6a184, x + side * w * .48, h * .76, pz, .56, .30, 2.21, 0, 0, Finish.limestone);
        }
      }
      for (const side of [-1, 1]) {
        b(0x4c5d52, x + side * w * .51, h - .25, z, .17, .11, d * .89, 0, 0, Finish.steel);
        for (let i = -2; i <= 2; i++) b(0xa89071, x + side * w * .515, h - .67, z + i * d * .16,
          .20, .74, .38, 0, 0, Finish.brick);
      }
      break;
    }
    case 'shelter':
    case 'canopy': {
      // Keep the original open sides and all four pedestrian approaches.
      for (const side of [-1, 1]) {
        b(0xaab19b, x, h + .08, z + side * (d / 2 + .025), w + .08, .12, .14, 0, 0, Finish.zinc);
        for (const end of [-1, 1]) {
          const px = x + side * (w / 2 - .3), pz = z + end * (d / 2 - .3);
          b(0x989b83, px, .085, pz, .40, .16, .40, 0, 0, Finish.steel);
          b(0x575f53, px, h - .31, pz, .41, .18, .41, 0, 0, Finish.steel);
        }
      }
      break;
    }
  }
}
