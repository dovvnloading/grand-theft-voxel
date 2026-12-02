import { concrete, copper, iron, tar, zinc, type Surface } from './building-kit';
import type { Part } from './building-parts';
import { Finish } from './city-surfaces';
import { facetedCap, octagonalBand } from './roof-sections';
import { member } from './structural-members';

/** Four battered legs and braced bays over the transmitter room's roof anchors. */
export function broadcastRoof(part: Part, w: number, d: number, h: number): void {
  const x = -w * .19, z = -d * .10, deck = h + .2;
  const oxide: Surface = [0xb5654c, Finish.paint], porcelain: Surface = [0xd6cead, Finish.paint];
  const radii = [3.15, 2.26, 1.48, .87, .43], bays = [0, 4.0, 8.0, 11.8, 15.4];
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    part(x + sx * radii[0], z + sz * radii[0], .90, .90, deck, deck + .38, ...concrete);
    part(x + sx * radii[0], z + sz * radii[0], .59, .59, deck + .38, deck + .51, ...iron);
  }
  const base = deck + .51;
  for (let i = 0; i < bays.length - 1; i++) {
    const a = radii[i], b = radii[i + 1], low = base + bays[i], high = base + bays[i + 1];
    const paint = i % 2 ? porcelain : oxide, leg = .30 - i * .041;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      member(part, [x + sx * a, low, z + sz * a], [x + sx * b, high, z + sz * b], leg, leg, paint);
      member(part, [x + sx * a, low, z + sz * a], [x - sx * b, high, z + sz * b], .12, .13, paint);
      member(part, [x + sx * a, low, z + sz * a], [x + sx * b, high, z - sz * b], .12, .13, paint);
    }
    for (const side of [-1, 1]) {
      part(x, z + side * b, 2 * b + .18, .16, high - .10, high + .08, ...paint);
      part(x + side * b, z, .16, 2 * b + .18, high - .10, high + .08, ...paint);
    }
  }
  const shoulder = base + bays[4];
  part(x, z, .99, .99, shoulder - .08, shoulder + .30, ...iron);
  part(x, z, .19, .19, shoulder + .30, shoulder + 3.0, ...zinc);
  for (const y of [.85, 1.56]) part(x, z, 1.62, .15, shoulder + y, shoulder + y + .15, ...porcelain);
  part(x, z, .34, .34, shoulder + 3.0, shoulder + 3.31, 0xd18b6c, Finish.paint, undefined, 1.5);

  const hut = w * .16, hz = z - .35, width = w * .25, depth = Math.min(6.3, d * .34);
  part(hut, hz, width, depth, deck, deck + 2.6, ...concrete);
  part(hut, hz, width + .32, depth + .30, deck + 2.6, deck + 2.92, ...zinc);
  part(hut - width * .22, hz + depth / 2 + .025, 1.06, .10, deck + .07, deck + 2.05, ...iron);
  for (let i = 0; i < 5; i++) part(hut + width * .19, hz + depth / 2 + .06, width * .25, .13, deck + .80 + i * .22, deck + .91 + i * .22, ...iron);
  const left = hut - width / 2, right = x + radii[0];
  part((left + right) / 2, z, Math.abs(left - right) + .16, .52, deck + .05, deck + .37, ...iron);
}

/** A proscenium theatre has a tall rear fly loft, a long auditorium and a lower public entrance. */
export function palaceRoof(part: Part, w: number, d: number, h: number): void {
  const base = h + .20, skin: Surface = [0x815965, Finish.paint], enamel: Surface = [0x524452, Finish.paint];
  const pink: Surface = [0xe8998f, Finish.paint], brass: Surface = [0xd8ac76, Finish.paint];
  const width = w * .57, back = -d * .40, stageDepth = d * .23, front = d * .23;
  const proscenium = back + stageDepth, run = front - proscenium, cz = (front + proscenium) / 2;
  const eave = base + 1.23, apex = eave + width * .18;
  part(0, cz, width, run, base, eave, ...skin);
  const tiers = [1, .89, .60, .035], rise = [0, .54, .85, 1];
  for (let i = 0; i < 3; i++) {
    const low = eave + (apex - eave) * rise[i], high = eave + (apex - eave) * rise[i + 1];
    const shape = [tiers[i + 1] / tiers[i], 1, 0, 0] as const;
    part(0, cz, width * tiers[i], run, low, high, 0x756976, Finish.zinc, shape);
    for (const bay of [-.42, -.15, .15, .42]) part(0, cz + bay * run, (width + .17) * tiers[i], .18, low + .045, high + .045, ...brass, shape);
  }
  const loft = base + 9.2, sz = back + stageDepth / 2, sw = width * 1.12;
  part(0, sz, sw, stageDepth, base, loft, ...skin);
  part(0, sz, sw + .42, stageDepth + .36, loft - .32, loft + .07, ...brass);
  part(0, sz, sw - .18, stageDepth - .18, loft + .07, loft + .19, ...tar);
  for (const side of [-1, 1]) {
    // Stepped pilasters return around the stage walls. The lit ends are visible from the street.
    for (let i = 0; i < 3; i++) {
      const x = side * (sw / 2 - .65 - i * .91), top = loft + .8 + i * .72;
      part(x, sz, .84, stageDepth + .44, base, top, ...enamel);
      part(x, sz + stageDepth / 2 + .24, .34, .13, loft - 2.35, top, ...pink, undefined, .8);
      part(x, sz, .91, stageDepth + .46, top, top + .14, ...brass);
    }
    for (const offset of [-.31, 0, .31]) {
      const x = side * width * .32;
      part(x, sz + offset * stageDepth, width * .19, .42, loft + .19, loft + .45, ...iron);
    }
  }
  // Folded fan decoration on the full-height stage front. All rays terminate at the cornice.
  const face = proscenium + .08, origin = apex - .24;
  for (let i = -3; i <= 3; i++) member(part, [i * .28, origin, face], [i * sw * .088, loft - .72 - Math.abs(i) * .14, face], .28, .18, brass);
  octagonalBand(part, 0, sz, 2.7, loft + .19, loft + .9, iron);
  facetedCap(part, 0, sz, 2.97, loft + .9, loft + 1.23, copper);
}
