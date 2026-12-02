import type { Part } from './building-parts';
import { concrete, gold, iron, ivory, wood, zinc, type Surface } from './building-kit';
import { Finish } from './city-surfaces';
import { member } from './structural-members';

const centers = [-.29, -.075, .14];

/** Cantilevered loading canopy, numbered by one, two and three enamel bars above the shutters. */
export function freightDoors(p: Part, width: number, depth: number): void {
  const face = depth / 2 + .12, eave = 5.32, canopy = 3.17, inner = face + .11;
  for (const [i, fraction] of centers.entries()) {
    const x = width * fraction, bay = 6.4;
    p(x, face, bay + .28, .24, .2, 4.85, ...iron);
    p(x, face + .14, bay - .28, .10, .33, 4.53, 0x6e807d, Finish.paint);
    for (let j = 1; j < 10; j++) p(x, face + .20, bay - .42, .07, .35 + j * .40, .41 + j * .40, ...iron);
    for (const s of [-1, 1]) {
      p(x + s * bay * .49, face + .21, .29, .35, .28, 4.79, ...iron);
      p(x + s * bay * .42, face + .31, .47, .42, .26, .90, ...wood);
    }
    p(x, face + .33, bay - .40, .60, .20, .39, ...concrete);
    p(x, face + .13, 1.49, .24, 4.54, 4.97, ...iron);
    for (let j = 0; j <= i; j++) p(x + (j - i / 2) * .33, face + .26, .18, .12, 4.60, 4.92, ...ivory);
  }
  const left = width * centers[0] - 3.85, right = width * centers[2] + 3.85, middle = (left + right) / 2;
  member(p, [middle, eave + .32, inner], [middle, eave, inner + canopy], right - left, .22, zinc);
  p(middle, inner + canopy, right - left + .10, .18, eave - .18, eave + .15, ...gold);
  for (const x of [left + .35, width * -.185, width * .03, right - .35]) {
    p(x, face, .46, .28, 3.53, eave + .38, ...iron);
    member(p, [x, 3.62, inner], [x, eave - .10, inner + canopy - .20], .24, .21, iron);
  }
}

/** Tyre paths terminate at the dock buffers. The cross-hatched margins mark forklift clearance. */
export function freightApron(p: Part, width: number): void {
  const oldPaint: Surface = [0xb6a070, Finish.roadPaint], rubber: Surface = [0x4e5150, Finish.grime];
  for (const [i, fraction] of centers.entries()) {
    const x = width * fraction, short = i === 0 ? 13.4 : i === 1 ? 18.2 : 15.8;
    for (const side of [-1, 1]) {
      const edge = x + side * 3.63;
      p(edge, short / 2, .18, short, .156, .173, ...oldPaint);
      for (let j = 0; j < 3; j++) {
        const back = 1.55 + j * 3.40;
        member(p, [x + side * 1.13, .151, back], [x + side * 1.16 + i * .10, .151, back + 2.15], .26, .012, rubber);
      }
    }
    p(x, short, 7.41, .19, .156, .173, ...oldPaint);
  }
  for (let i = 0; i < 6; i++) member(p, [12.0, .169, 1.8 + i * 1.52], [14.35, .169, 3.32 + i * 1.52], .19, .018, oldPaint);
}
