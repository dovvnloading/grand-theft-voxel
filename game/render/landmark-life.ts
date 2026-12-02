import type { Collider } from '../world';
import type { CityBox } from './district-architecture';
import { Finish, type FinishId } from './city-surfaces';

/** Close-range details for the six addresses that frame the opening shift.
 * Roof equipment uses the existing flat front wing or a verified fallback roof;
 * every projecting facade detail is above head height. No campaign ground is occupied. */
export function dressLandmarkLife(box: CityBox, o: Collider): void {
  const { width: w, depth: d, height: h } = o, front = d / 2;
  const iron = 0x33474b, zinc = 0x91a39c, cream = 0xd4c5a6, brass = 0xb48a55;
  function p(x: number, z: number, width: number, depth: number, bottom: number, top: number,
    color: number, finish: FinishId = Finish.paint, glow = 0): void {
    box(color, o.x + x, (bottom + top) / 2, o.z + z, width, top - bottom, depth, glow, 0, finish);
  }

  if (o.id === 'rook-venn') {
    // The fallback garage's loft ends before the street strip. A little recovery
    // jib sits on the east roof corner, clear of both the sign and the two bay doors.
    const x = w * .355, z = front - 2.65, roof = h + .20;
    p(x, z, 2.25, 2.25, roof, roof + .25, iron);
    p(x, z, .48, .48, roof + .25, roof + 3.28, 0xad8951);
    p(x, z + 1.20, .46, 5.05, roof + 3.10, roof + 3.39, 0xc2a266);
    p(x, z - 1.12, 1.35, .88, roof + 2.80, roof + 3.32, iron);
    p(x, z + .55, .29, 1.20, roof + 2.59, roof + 2.83, 0x93744d);
    p(x, z + 1.02, .29, .83, roof + 2.82, roof + 3.12, 0x93744d);
    p(x, z + 3.42, .07, .07, 3.35, roof + 3.14, iron);
    p(x, z + 3.42, .55, .35, 3.08, 3.42, 0xb7824f);
    p(x - .22, z + 3.42, .14, .35, 2.89, 3.20, iron);
    p(x + .22, z + 3.42, .14, .35, 2.89, 3.20, iron);
    p(x, z + 3.42, .54, .35, 2.81, 2.95, iron);
    // A weathered inspection band around the upper mast catches the work lights.
    p(x, z, .51, .51, roof + 2.17, roof + 2.36, cream);
  } else if (o.id === 'bell-auto') {
    // Bell's barrel roof is left untouched: the louvered compressor and hose
    // reel attach to the solid front wing beside its rolling doors.
    const x = w * .39;
    p(x, front + .19, 2.05, .42, 2.86, 4.25, 0x7faaa0, Finish.zinc);
    p(x, front + .43, 1.73, .08, 3.02, 4.10, iron);
    for (let i = 0; i < 4; i++) p(x, front + .49, 1.67, .08, 3.10 + i * .25, 3.18 + i * .25, zinc);
    p(x, front + .27, 2.31, .67, 4.25, 4.42, cream);
    p(x - 1.50, front + .18, .12, .15, 2.76, 5.75, brass);
    p(x - .77, front + .18, 1.58, .15, 5.61, 5.76, brass);
    // One capped extraction pipe on the free east end of the front roof strip.
    p(x, front - 4.3, .63, .63, h + .13, h + 1.54, 0x8ca29d, Finish.zinc);
    p(x, front - 4.3, 1.07, .94, h + 1.54, h + 1.73, iron);
  } else if (o.id === 'mercer') {
    // The diner skylight occupies the middle of the roof. The kitchen extractor
    // sits behind the east parapet, beside it, rather than on the glazing.
    const x = w * .411, z = -d * .28, roof = h + .20;
    p(x, z, 2.20, 3.0, roof, roof + .19, iron);
    p(x, z, 1.75, 2.62, roof + .19, roof + 1.12, zinc, Finish.zinc);
    p(x, z, 1.99, 2.84, roof + 1.12, roof + 1.29, 0xb9beb0);
    p(x, z - .75, .78, .76, roof + 1.29, roof + 2.42, zinc, Finish.zinc);
    p(x, z - .75, 1.13, 1.11, roof + 2.42, roof + 2.59, iron);
    for (const dz of [-.22, .22, .66]) p(x, z + dz, 1.60, .10, roof + 1.29, roof + 1.34, iron);
    // The outside stripes of the existing awning finish in uneven, faded hems.
    for (const side of [-1, 1]) for (let i = 0; i < 3; i++) {
      p(side * (w * .445 - i * .71), front + 2.53, .69, .15,
        4.35 + (i % 2) * .12, 4.79, i % 2 ? 0xcabb98 : 0x9c6652);
    }
  } else if (o.id === 'dock-office') {
    // A faded rescue ring on the west wall stays clear of Harbor Master's two
    // signs. Its segmented silhouette reads against the dark weatherboard.
    const x = -w / 2 - .09, z = front - 4.6, cy = 3.62;
    p(x, z, .16, 1.72, cy - .83, cy + .83, iron);
    for (const side of [-1, 1]) {
      p(x - .12, z + side * .59, .17, .32, cy - .54, cy + .54, 0xc68450);
      p(x - .12, z, .17, 1.22, cy + side * .59 - .16, cy + side * .59 + .16, 0xc68450);
      p(x - .22, z + side * .59, .04, .32, cy - .12, cy + .12, cream);
    }
    // The lookout already has a signal mast at its east side. Its west corner
    // supports a low anemometer, directly on the lookout cap at h + 2.86.
    const wx = -w * .22, wz = -d * .20, roof = h + 2.86;
    p(wx, wz, .17, .17, roof, roof + 1.63, zinc);
    p(wx, wz, 1.96, .11, roof + 1.39, roof + 1.51, cream);
    p(wx, wz, .11, 1.55, roof + 1.39, roof + 1.51, cream);
    for (const side of [-1, 1]) p(wx + side * .94, wz, .30, .34, roof + 1.40, roof + 1.63, iron);
  } else if (o.id === 'saint-electric') {
    // A bespoke stepped lightning blade fills the otherwise bare left facade.
    // It ends below the existing face sign, leaving that lettering unobscured.
    const x = -w * .34, z = front + .20;
    p(x, z, 2.78, .29, 4.14, 8.87, iron);
    p(x, z + .16, 2.49, .06, 4.34, 8.67, 0x765465);
    p(x + .33, z + .23, .43, .10, 7.30, 8.33, 0xe4baa3, Finish.paint, .45);
    p(x + .02, z + .23, .44, .10, 6.85, 7.44, 0xe4baa3, Finish.paint, .45);
    p(x, z + .23, 1.30, .10, 6.59, 6.94, 0xe4baa3, Finish.paint, .45);
    p(x - .03, z + .23, .43, .10, 5.84, 6.72, 0xe4baa3, Finish.paint, .45);
    p(x - .33, z + .23, .43, .10, 4.81, 5.97, 0xe4baa3, Finish.paint, .45);
    p(x, z + .24, 1.56, .10, 4.50, 4.58, 0xc2a081);
    p(x, z + .19, 3.06, .73, 8.87, 9.06, 0x9b8584, Finish.zinc);
  } else if (o.id === 'north-hotel') {
    // Two occupied rooms flank the central roof sign. These shallow balconies
    // hang from the hotel's full-height street wing, not its rear courtyard.
    for (const side of [-1, 1]) {
      const x = side * w * .34, y = h * .53;
      p(x, front + .45, 4.25, 1.08, y, y + .15, iron);
      p(x, front + .97, 4.24, .10, y + .93, y + 1.05, 0x837866);
      for (const end of [-1, 1]) p(x + end * 2.04, front + .49, .09, 1.05, y + .15, y + 1.03, iron);
      for (const at of [-.72, .72]) p(x + at, front + .97, .08, .08, y + .15, y + 1.01, iron);
      p(x + side * .65, front + 1.04, 1.22, .12, y + .45, y + 1.01, side < 0 ? 0xb9c0ab : 0x789497);
    }
  }
}
