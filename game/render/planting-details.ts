import type { Part } from './building-parts';
import { Finish } from './city-surfaces';
import { member } from './structural-members';

const tau = Math.PI * 2;
const noise = (seed: number, n: number) => {
  const v = Math.sin(seed * .017 + n * 127.1) * 43758.5453;
  return v - Math.floor(v);
};

/** Planting is built inside the authored bed. Small pieces join the normal
 * city instance batches, without a texture, separate material or draw call. */
export function mulchBed(p: Part, x: number, z: number, w: number, d: number, y: number, seed: number): void {
  p(x, z, w, d, y - .045, y, 0x49473a, Finish.paint);
  const count = Math.min(22, Math.max(7, Math.ceil(w * d * 1.2)));
  for (let i = 0; i < count; i++) {
    const u = x + (noise(seed, i * 3) - .5) * Math.max(0, w - .36);
    const v = z + (noise(seed, i * 3 + 1) - .5) * Math.max(0, d - .30);
    const a = noise(seed, i * 3 + 2) * tau;
    p(u, v, .10 + .10 * noise(seed, i + 80), .055, y, y + .018,
      i % 3 === 0 ? 0x84745b : i % 3 === 1 ? 0x635440 : 0x75654d, Finish.paint,
      [.72, .80, 0, 0], 0, a);
  }
}

/** A compact woody plant: the winter scaffold ends inside the foliage rather
 * than below an unsupported green lid. Radius includes every terminal leaf. */
export function plantedShrub(p: Part, x: number, z: number, y: number, radius: number, height: number,
  seed: number, evergreen = false): void {
  const finish = evergreen ? Finish.needles : Finish.foliage;
  const wood = [0x6b604b, Finish.paint] as const;
  const turn = noise(seed, 1) * tau, stem = Math.min(.10, radius * .13);
  const fork = y + height * .30;
  p(x, z, stem * 1.4, stem * 1.2, y - .018, fork, ...wood, [.64, .67, 0, 0]);
  for (let i = 0; i < 5; i++) {
    const a = turn + i * 2.39996, cs = Math.cos(a), sn = Math.sin(a);
    const reach = radius * (.37 + .12 * noise(seed, i + 5));
    const px = x + cs * reach, pz = z + sn * reach;
    const py = y + height * (.55 + .16 * noise(seed, i + 11));
    member(p, [x, fork, z], [px, py, pz], stem, stem, wood);
    const lobe = radius * (.56 + .09 * noise(seed, i + 17));
    p(px, pz, lobe, lobe * .91, py - height * .13, py + height * .19,
      i % 2 ? 0x82966b : 0x607b57, finish, [.56, .65, cs * .12, sn * .12], 0, a);
    for (const side of [-1, 1]) {
      const tx = px + (cs * .14 - sn * side * .19) * radius;
      const tz = pz + (sn * .14 + cs * side * .19) * radius;
      const ty = py + height * .13;
      member(p, [px, py, pz], [tx, ty, tz], stem * .47, stem * .47, wood);
      p(tx, tz, radius * .32, radius * .25, ty - height * .03, ty + height * .10,
        0x9ca879, finish, [.15, .40, cs * .13, sn * .13], 0, a + side * .4);
    }
  }
  // The upright growing tip breaks the clipped radial outline.
  member(p, [x, fork, z], [x - radius * .09, y + height * .84, z + radius * .04],
    stem * .65, stem * .65, wood);
  p(x - radius * .09, z + radius * .04, radius * .56, radius * .51,
    y + height * .64, y + height, 0x96a677, finish, [.35, .42, .08, -.06], 0, turn + .6);
}

/** Bowed strap leaves with a common rooted crown. Dry tips stay readable in
 * winter; their modest height does not turn a low trough into a sight blocker. */
export function sedgeTuft(p: Part, x: number, z: number, y: number, radius: number, height: number, seed: number): void {
  const turn = noise(seed, 2) * tau;
  const leafWidth = Math.min(.075, radius * .15), gauge = Math.min(.035, height * .07);
  for (let i = 0; i < 7; i++) {
    const a = turn + i * 2.39996, cs = Math.cos(a), sn = Math.sin(a);
    const length = radius * (.60 + .26 * noise(seed, i + 20));
    const rise = height * (.55 + .40 * noise(seed, i + 40));
    const bend = [x + cs * length * .36, y + rise, z + sn * length * .36] as const;
    const tip = [x + cs * length, y + rise * .55, z + sn * length] as const;
    member(p, [x, y, z], bend, leafWidth, gauge,
      [i % 3 ? 0x7b875d : 0x667651, Finish.paint]);
    member(p, bend, tip, leafWidth * .57, gauge * .68,
      [i % 3 ? 0x9b9b6c : 0xb5a376, Finish.paint]);
  }
}

/** A few flower heads, not a colored slab. Each rests on a branching stem;
 * different stalk heights keep the crown legible from the gameplay camera. */
export function perennialFlowers(p: Part, x: number, z: number, y: number, radius: number, height: number,
  seed: number, color: number): void {
  for (let i = 0; i < 3; i++) {
    const a = noise(seed, 4) * tau + i * 2.39996;
    const cs = Math.cos(a), sn = Math.sin(a), reach = radius * .39;
    const px = x + cs * reach, pz = z + sn * reach;
    const top = y + height * (.70 + .25 * noise(seed, i + 70));
    member(p, [x, y, z], [px, top, pz], Math.min(.045, radius * .11), .027, [0x65724f, Finish.paint]);
    for (const side of [-1, 1]) p(px - sn * radius * .13 * side, pz + cs * radius * .13 * side,
      radius * .18, radius * .39, y + (top - y) * .48, y + (top - y) * .55,
      0x7d8a60, Finish.foliage, [.18, .53, 0, 0], 0, a + side * .7);
    const flower = radius * .38;
    p(px, pz, flower, flower, top - .035, top + .018, color, Finish.flower, [.58, .62, 0, 0], 0, a);
    p(px, pz, flower * .75, flower * .75, top + .010, top + .045, color, Finish.flower,
      [.57, .62, 0, 0], 0, a + Math.PI / 4);
    p(px, pz, flower * .20, flower * .20, top + .043, top + .055, 0xbaa36c, Finish.paint);
  }
}
