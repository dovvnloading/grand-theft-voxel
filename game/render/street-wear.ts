import { districtAt } from '../city-content';
import { STREET_DRAINS, drivewayAt } from '../street-plan';
import { railwayAt } from '../rail-network';
import { addressSeed } from '../urban-plan';
import type { Collider } from '../world';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';
import type { CityBox } from './district-architecture';
import { ROAD_TOP } from './street-network';

/** A battered commercial skip occupies its existing collision footprint.
 * The lid slides back on one half. Sacks sit inside the bin behind the rim. */
export function buildRefuseSkip(box: CityBox, o: Collider): void {
  const { width: w, depth: d, height: h } = o, seed = addressSeed(o.id);
  const skin = o.color ?? 0x59695d, iron = 0x374640, rim = 0x888675;
  const p = (x: number, y: number, z: number, width: number, height: number, depth: number,
    color: number, profile?: RoofProfile, angle = 0) =>
    box(color, o.x + x, y, o.z + z, width, height, depth, 0, angle, Finish.paint, profile);
  const rimY = h - .12;
  p(0, .32, 0, w - .22, .28, d - .20, iron);
  for (const side of [-1, 1]) {
    p(side * (w - .16) / 2, (h + .22) / 2, 0, .16, h - .22, d, skin);
    p(0, (h + .22) / 2, side * (d - .14) / 2, w - .28, h - .22, .14, skin);
    p(0, rimY, side * (d - .16) / 2, w, .16, .17, rim);
    p(side * (w - .16) / 2, rimY, 0, .16, .16, d - .32, rim);
    for (const end of [-1, 1]) p(side * w * .35, .17, end * d * .33, .28, .31, .37, iron);
    p(side * w * .32, h * .51, d / 2, .22, h * .67, .075, iron);
  }
  // Paint chipped down to primer around the fork pocket.
  p(-w * .20, h * .55, d / 2 + .02, .83, .32, .08, 0x8c6c53);
  p(-w * .20, h * .57, d / 2 + .066, .66, .19, .04, iron);
  p(w * .23, h * .64, d / 2 + .036, .51, .26, .04, 0xbfb9a0);
  const open = (seed % 5) !== 0;
  p(0, h - .37, 0, w - .30, .14, d - .24, 0x222d2c);
  const lidWidth = open ? w * .50 : w - .04, lidX = open ? -w * .235 : 0;
  p(lidX, h + .015, 0, lidWidth, .14, d - .06, 0x45524d);
  for (let i = 0; i < 4; i++) p(lidX + (i - 1.5) * lidWidth * .22, h + .10, .04, .11, .06, d * .84, 0x5e675b);
  if (!open) return;
  // Tapered shoulders, a twisted neck and a flattened crease read as a tied bag.
  for (let i = 0; i < 2; i++) {
    const x = w * (i ? .32 : .15), z = (i ? .17 : -.17) * d, size = Math.min(d * .43, w * .27), base = h - .30;
    const bag = i ? 0x414b49 : 0x343b41, spin = i ? .21 : -.16;
    p(x, base + size * .20, z, size, size * .40, size * .79, bag, [.86, .93, -.035, 0], spin);
    p(x - size * .025, base + size * .52, z, size * .86, size * .24, size * .74, bag, [.18, .20, .12, -.06], spin);
    p(x + size * .055, base + size * .68, z - size * .045, size * .22, size * .10, size * .20, 0x596058, undefined, spin);
  }
  if (seed & 2) {
    // One grease-darkened delivery carton laid over the closed half.
    p(lidX, h + .16, -d * .13, lidWidth * .65, .065, d * .41, 0xa38863, undefined, .10);
    p(lidX, h + .198, -d * .13, .12, .018, d * .36, 0xc2ae82, undefined, .10);
  }
}

/** Each accumulation starts at an actual gutter inlet. Local z is along the
 * kerb. Flat paper can sit in runoff without adding a traffic obstacle. */
export function dressGutters(box: CityBox): void {
  for (const drain of STREET_DRAINS) {
    const { x, z, sideways } = drain, seed = addressSeed('runoff/' + x + '/' + z);
    const district = districtAt(x, z)?.id;
    const tidy = district === 'crown-hill' || district === 'municipal-core';
    if (seed % (tidy ? 5 : 3) === 0 || (tidy && seed % 2 === 0)) continue;
    const yaw = sideways ? Math.PI / 2 : 0;
    const direction = (seed & 8) ? 1 : -1;
    const p = (u: number, v: number, w: number, d: number, bottom: number, height: number, color: number, angle = 0,
      finish: FinishId = Finish.paint, profile?: RoofProfile) => {
      const px = x + (sideways ? v : u), pz = z + (sideways ? -u : v);
      if (railwayAt(px, pz, Math.max(w, d) * .51) || drivewayAt(px, pz, Math.max(w, d) * .51)) return;
      box(color, px, bottom + height / 2, pz, w, height, d, 0, yaw + angle, finish, profile);
    };
    const bed = ROAD_TOP + .003, s = direction;
    // Two overlapping plough deposits catch against the kerb, clear of the iron inlet.
    const verge = Math.sign(sideways ? z - Math.round(z / 80) * 80 : x - Math.round(x / 80) * 80) * (sideways ? -1 : 1);
    const length = 3.2 + (seed % 29) * .11;
    p(verge * .47, s * (1.5 + length * .5), .91, length, bed, .22 + (seed % 5) * .06,
      0xb7c1c0, s * .016, Finish.snowbank, [.31, .64, verge * .23, -.06]);
    p(verge * .53, s * (1.5 + length), .69, length * .70, bed, .26,
      0xc3ccca, -s * .027, Finish.snowbank, [.25, .49, verge * .21, .08]);
    p(0, s * 1.23, .63, 3.62, bed, .010, 0x414441, 0, Finish.grime);
    // A damp newspaper caught against the grate, a folded corner and its ink.
    if (!tidy && seed % 4 !== 0) {
      const angle = s * .22, v = s * (1.43 + ((seed >>> 12) % 5) * .10);
      p(-.01, v, .45, .72, bed + .013, .018, 0xb9b59f, angle);
      p(.035, v - .07, .32, .075, bed + .032, .007, 0x656e68, angle);
      p(-.075, v + .12, .12, .20, bed + .032, .007, 0x84897b, angle);
      p(.11, v + .14, .16, .22, bed + .032, .047, 0xc9c4ad, angle, Finish.paint, [0, 1, -.5, 0]);
    }
    // Washed-up matchbook, leaf husks, or a flattened drinks carton.
    p(-.14, s * 1.87, .15, .28, bed + .02, .028, tidy ? 0x84774d : 0xa28b6d, -s * .46);
    if (district === 'blackglass' || district === 'low-ward') {
      p(.10, s * 2.35, .24, .37, bed + .013, .10, 0x96775a, s * .34, Finish.paint, [.67, .80, 0, 0]);
      p(.10, s * 2.35, .13, .20, bed + .115, .012, 0xc6b992, s * .34);
    } else if (!tidy) {
      p(.07, s * 2.14, .21, .45, bed + .02, .09, 0x64796c, s * .35, Finish.paint, [.76, .88, 0, 0]);
    }
  }
}

/** Workshop leaks are concentrated under parked engines, with a pair of
 * rubbed tyre paths approaching the bay. All are shallow surface marks. */
export function serviceBayWear(box: CityBox, x: number, z: number, surface: number, length: number): void {
  box(0x343b37, x + .26, surface + .007, z, 2.35, .012, 3.55, 0, .10, Finish.grime);
  box(0x303936, x - .24, surface + .016, z - .45, 1.24, .012, 2.15, 0, -.19, Finish.grime);
  for (const side of [-1, 1]) {
    box(0x434844, x + side * 1.04, surface + .009, z + length * .37, .30, .012, length, 0, -.035, Finish.grime);
  }
}
