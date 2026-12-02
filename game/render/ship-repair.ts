import { concrete, iron, ivory, wood, zinc, type BuildingKit, type Surface } from './building-kit';
import { Finish, type RoofProfile } from './city-surfaces';
import { member } from './structural-members';

const antifouling: Surface = [0x9b533f, Finish.paint], hull: Surface = [0x376963, Finish.paint];
const crane: Surface = [0xc68b4c, Finish.paint], wheelhouse: Surface = [0xbebba5, Finish.paint];

/** A harbour tug on keel blocks, with a travelling bridge over its open machinery hatch. */
export function repairBerth(k: BuildingKit): void {
  const { part, h } = k.lot, bed = k.footprint(.145, -.01, .53, .85);
  const { x, z, width, depth } = bed, floor = k.base * h + .06;
  const length = width * .87, beam = Math.min(depth * .51, length * .34);
  const top = floor + Math.min(2.9, beam * .46), keel = floor + .84;
  part(x, z, width, depth, floor - .04, floor + .08, ...concrete);
  // Coordinates run from transom to bow. All three strakes share the same stations.
  function strake(bottom: number, high: number, breadth: number, skin: Surface) {
    const stations = [[-.50, -.34, .72, 1], [-.34, .22, 1, 1], [.22, .50, 1, .13]];
    for (const [aft, fore, a, b] of stations) {
      const shape: RoofProfile | undefined = a === b ? undefined : [Math.min(a, b), 1, 0, 0, a < b ? 'back' : 'front'];
      part(x + length * (aft + fore) / 2, z, breadth, length * (fore - aft), bottom, high, ...skin, shape, 0, Math.PI / 2);
    }
  }
  for (const station of [-.35, -.08, .20, .37]) {
    const u = x + length * station;
    part(u, z, .79, beam * 1.32, floor + .08, floor + .37, ...wood);
    part(u, z, .65, beam * .62, floor + .37, keel + .08, ...wood);
    for (const s of [-1, 1]) member(part, [u, floor + .25, z + s * beam * .59], [u, keel + .57, z + s * beam * .34], .32, .28, wood);
  }
  strake(keel, top - .75, beam * .79, antifouling);
  strake(top - .75, top - .16, beam, hull);
  strake(top - .16, top, beam * 1.025, ivory);
  strake(top, top + .095, beam * .97, [0x8d816a, Finish.paint]);
  const deck = top + .095, cabinX = x + length * .065, cabin = length * .246;
  part(cabinX, z, cabin, beam * .69, deck, deck + .72, ...wheelhouse);
  part(cabinX, z, cabin * .97, beam * .68, deck + .72, deck + 1.66, 0x3c6066, Finish.skylight);
  for (const s of [-1, 1]) for (const u of [-.47, 0, .47]) {
    part(cabinX + cabin * u, z + s * beam * .337, .13, .13, deck + .66, deck + 1.70, ...ivory);
  }
  part(cabinX, z, cabin + .35, beam * .76, deck + 1.66, deck + 1.89, ...ivory);
  const cabinRoof = deck + 1.89;
  part(cabinX + cabin * .17, z, cabin * .31, beam * .35, cabinRoof, cabinRoof + .13, ...hull);
  part(cabinX + cabin * .17, z, cabin * .26, beam * .29, cabinRoof + .13, cabinRoof + .27, 0x587b81, Finish.skylight);
  part(cabinX + cabin * .17, z, .10, beam * .31, cabinRoof + .26, cabinRoof + .32, ...zinc);
  // A life ring on the cabin top and old tyre fenders along the rubbing strake.
  const ringX = cabinX - cabin * .24;
  for (let i = 0; i < 12; i++) {
    const a = i * Math.PI / 6, b = (i + 1) * Math.PI / 6, r = .56;
    member(part, [ringX + Math.cos(a) * r, cabinRoof + .10, z + Math.sin(a) * r],
      [ringX + Math.cos(b) * r, cabinRoof + .10, z + Math.sin(b) * r], .22, .19, i % 3 === 0 ? ivory : antifouling);
  }
  for (const s of [-1, 1]) for (const station of [-.26, -.02, .19]) {
    const px = x + length * station, edge = z + s * beam * .507;
    part(px, edge, .15, .15, top - .11, deck + .17, ...ivory);
    part(px, edge + s * .11, .80, .30, top - .65, top - .08, ...iron, [.78, .85, 0, 0]);
  }
  const bow = x + length * .31;
  for (const s of [-1, 1]) {
    for (const station of [.20, .31, .42]) {
      const rail = z + s * beam * (.79 - station * 1.87);
      part(x + length * station, rail, .11, .11, deck, deck + .70, ...ivory);
    }
    member(part, [x + length * .20, deck + .66, z + s * beam * .416], [x + length * .42, deck + .66, z + s * beam * .005], .12, .12, ivory);
  }
  part(bow, z, .42, .65, deck, deck + .23, ...iron);
  const exhaust = x - length * .13;
  part(exhaust, z, cabin * .37, beam * .41, deck, deck + 1.04, ...hull);
  part(exhaust, z, .71, .78, deck + 1.04, deck + 2.45, ...crane);
  part(exhaust, z, .76, .83, deck + 2.23, deck + 2.52, ...iron);
  part(x - length * .30, z, cabin * .89, beam * .56, deck, deck + .14, ...iron);
  for (const u of [-.35, -.25]) part(x + length * u, z, .31, beam * .43, deck + .14, deck + .28, ...zinc);
  member(part, [x - length * .30, deck + .15, z - beam * .27], [x - length * .30, deck + .86, z - beam * .39], cabin * .89, .12, hull);
  for (const s of [-1, 1]) {
    part(x - length * .30, z + s * beam * .28, cabin * .93, .13, deck, deck + .25, ...zinc);
    part(x + length * .32, z + s * beam * .20, .26, .26, deck, deck + .42, ...iron);
  }
  // Longitudinal runway girders bear on four footplates. The bridge rides both rails.
  const span = width * .90, track = depth * .82, rail = deck + 4.5;
  for (const s of [-1, 1]) {
    const rz = z + s * track / 2;
    for (const end of [-1, 1]) {
      const px = x + end * span / 2;
      part(px, rz, .98, 1.04, floor + .08, floor + .33, ...iron);
      part(px, rz, .42, .44, floor + .32, rail, ...crane);
      member(part, [px, rail - 1.80, rz], [px - end * 1.7, rail, rz], .21, .19, crane);
    }
    part(x, rz, span + .78, .55, rail - .14, rail + .52, ...crane);
    part(x, rz, span + .78, .20, rail + .52, rail + .64, ...iron);
  }
  const bridge = x - length * .29;
  for (const s of [-1, 1]) part(bridge, z + s * track / 2, 2.1, .69, rail + .64, rail + .98, ...iron);
  for (const s of [-1, 1]) part(bridge + s * .59, z, .39, track + .63, rail + .96, rail + 1.47, ...crane);
  part(bridge, z, 1.72, 1.23, rail + 1.28, rail + 1.67, ...iron);
  for (const s of [-1, 1]) part(bridge + s * .19, z, .09, .09, deck + .97, rail + 1.29, ...iron);
  part(bridge, z, .64, .52, deck + .74, deck + 1.04, ...crane);
}
