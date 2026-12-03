import type { CityLandmark } from '../city-content';
import { WORLD } from '../world';
import type { CityBox } from './district-architecture';
import { Finish, type FinishId } from './city-surfaces';

const iron = 0x43564f, stone = 0xa7a28c, brass = 0xaa946b, paper = 0xc7b99a;

/** Occupied details inside the authored public spaces. Receivers are the
 * existing monument plinths, benches, court floor, paths and planting beds;
 * the walking approaches receive only shallow maintenance traces. */
export function dressPublicSpaceGrain(box: CityBox, site: CityLandmark): number {
  const { x, z } = site.block;
  let pieces = 0;
  const p = (u: number, v: number, w: number, d: number, low: number, high: number,
    color: number, finish: FinishId = Finish.paint, yaw = 0) => {
    box(color, x + u, (low + high) / 2, z + v, w, high - low, d, 0, yaw, finish);
    pieces++;
  };

  if (site.site === 'memorial') {
    const monument = WORLD.obstacles.find(o => o.id === `city-${site.id}`);
    if (!monument) return 0;
    const mz = monument.z - z, halfWidth = monument.width / 2;
    // Two modest paper-wrapped tributes rest on the existing .50 m plinth,
    // outside the central shaft. The names and flood-height lines stay clear.
    for (const side of [-1, 1]) {
      const cx = side * (halfWidth - 1.45), cz = mz + monument.depth * .29;
      const turn = side * .19, c = Math.cos(turn), s = Math.sin(turn);
      const tribute = (u: number, v: number, w: number, d: number, low: number, high: number, color: number) =>
        p(cx + c * u + s * v, cz - s * u + c * v, w, d, low, high, color, Finish.paint, turn);
      tribute(0, 0, 1.20, .53, .501, .509, side < 0 ? paper : 0xabaf99);
      tribute(-.30, 0, .37, .57, .509, .519, 0xb6a781);
      for (let n = 0; n < 4; n++) {
        const v = -.17 + n * .105, tip = .32 + n % 2 * .12;
        tribute(-.02, v, .81, .035, .519, .542, 0x657856);
        tribute(.04 + n % 2 * .08, v + .035, .19, .085, .539, .557, 0x7e8e68);
        tribute(tip, v, .18, .15, .542, .590, n === 1 ? 0xb89c79 : side < 0 ? 0xa17e83 : 0xc7bb96);
        tribute(tip, v, .065, .055, .590, .600, 0xc5ab79);
      }
      tribute(-.22, 0, .055, .57, .520, .551, 0x89735b);
    }
    // The two six-metre seats are already built at y=.55–.75. Retain their
    // clear sitting surface while showing repairs at opposite ends.
    for (const side of [-1, 1]) {
      const bx = side * 14;
      p(bx + side * 1.42, 5, 1.46, .32, .750, .760, side < 0 ? 0x978365 : 0x80745a, Finish.weatherboard);
      for (const offset of [-2.2, 2.2]) for (const v of [-.38, .38])
        p(bx + offset, 5 + v, .065, .065, .750, .763, brass);
      for (let n = 0; n < 3; n++)
        p(bx - side * .80, 4.74 + n * .23, 1.30 - n * .18, .035, .750, .755, 0xb0a184);
    }
  } else if (site.site === 'park') {
    const fountain = WORLD.obstacles.find(o => o.id === `city-${site.id}`);
    if (!fountain) return 0;
    const diameter = Math.min(fountain.width, fountain.depth), fz = fountain.z - z;
    const face = fz + (diameter - .35) / 2;
    // Inspection cover is attached to the straight south face of the actual
    // octagonal basin course, below its rim and away from the water jets.
    p(0, face + .014, 1.02, .045, .39, .67, iron);
    p(0, face + .042, .86, .018, .43, .63, stone, Finish.zinc);
    for (const u of [-.35, .35]) for (const y of [.46, .60])
      p(u, face + .055, .045, .012, y - .022, y + .022, brass);
    p(0, face + .055, .22, .012, .515, .545, iron);
    for (const side of [-1, 1]) {
      p(side * diameter * .105, face + .008, .15, .018, .43, .71, 0x8b9c87);
      p(side * diameter * .105 + .08, face + .008, .065, .018, .48, .68, 0xc0b89c);
    }
    // Each bed's gravel top is .24 m. Low botanical plates and irrigation
    // covers sit inside its front margin, in front of the clipped hedge.
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const bx = sx * 13, bz = -10 + sz * 11;
      const cx = bx + sx * 3.65, cz = bz + 3.70;
      p(cx, cz, .81, .40, .240, .259, iron);
      p(cx, cz, .71, .30, .259, .265, paper);
      p(cx - sx * .20, cz, .15, .19, .265, .269, 0x657c61);
      for (let n = 0; n < 3; n++)
        p(cx + sx * .10, cz - .085 + n * .08, .25 - n * .035, .025, .265, .269, iron);
      p(bx - sx * 3.70, cz, .43, .36, .240, .255, 0x6c7f68, Finish.steel);
      p(bx - sx * 3.70, cz, .14, .045, .255, .261, iron);
    }
    // The east/west path has a .18 m top, while the north/south path is .17 m.
    // Repairs remain outside the basin and leave both cross-paths continuous.
    for (const side of [-1, 1]) {
      p(side * 17.2, -9.15, 2.35, .86, .180, .183, 0x8f8c76, Finish.terrace);
      p(side * 17.2, -9.15, 2.26, .77, .183, .186, 0xb4aa90, Finish.terrace);
      p(side * 17.2 + .55, -9.15, .035, .77, .186, .188, 0x8f8c76);
    }
  } else if (site.site === 'housing') {
    // Sutter's court top is .183 m. Sideline repairs lie beyond the painted
    // playing rectangle; broken shoe scuffs stay below its raised linework.
    for (const side of [-1, 1]) {
      const u = side * 11.84, v = side < 0 ? -5.7 : 7.2;
      p(u, v, .66, 2.40, .183, .187, 0x66584c, Finish.tarPatch);
      p(u, v, .53, 2.22, .187, .189, 0x8a6b53, Finish.asphalt);
      for (let n = 0; n < 5; n++) {
        p(-side * (3.4 + n * .20), 1 + side * (7.4 + n % 2 * .24), .28, .075,
          .183, .186, n % 2 ? 0x8b7057 : 0x6d5a4b, Finish.paint, side * (.15 + n * .06));
      }
    }
  } else if (site.site === 'civic') {
    // The civic forecourt slab tops out at .125 m. A maintenance patch and
    // benchmark sit beside the survey rose and outside its central approach.
    p(9.7, 24.2, 2.05, .91, .125, .129, 0x53645f, Finish.paving);
    p(9.7, 24.2, 1.94, .80, .129, .132, 0x909b89, Finish.paving);
    p(9.25, 24.2, .50, .48, .132, .137, brass);
    p(9.25, 24.2, .33, .035, .137, .140, iron);
    p(9.25, 24.2, .035, .31, .137, .140, iron);
    for (const u of [9.94, 10.19, 10.44]) p(u, 24.2, .12, .40, .132, .137, 0x697d72);
  }
  return pieces;
}
