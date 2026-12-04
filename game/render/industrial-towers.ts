import { concrete, gold, iron, ivory, zinc, type BuildingKit, type Surface } from './building-kit';
import { Finish } from './city-surfaces';
import type { Part } from './building-parts';
import { facetedCap, octagonalBand } from './roof-sections';
import { member } from './structural-members';

/** The paired bins are filled from an enclosed conveyor connected to the headhouse. */
export function siloBank(k: BuildingKit): void {
  const { part, h } = k.lot, bank = k.footprint(-.13, -.06, .63, .73);
  const count = bank.width > 14 ? 3 : 2, pitch = bank.width / count;
  // Reserve room for the cap overhang between bins in both directions.
  const space = Math.min(pitch, bank.depth * .488);
  const diameter = Math.min(pitch * .92, bank.depth * .45, space - .24), eave = .84 * h, ridge = eave + diameter * .21;
  const house = k.footprint(.31, -.06, .25, .72), ends: number[] = [];
  for (let i = 0; i < count; i++) {
    const x = bank.x + (i + .5 - count / 2) * pitch;
    ends.push(x);
    for (const side of [-1, 1]) {
      const z = bank.z + side * bank.depth * .244;
      octagonalBand(part, x, z, diameter, k.base * h, eave, concrete);
      octagonalBand(part, x, z, diameter + .13, eave - .31, eave, gold);
      facetedCap(part, x, z, diameter + .17, eave, ridge, zinc);
      part(x, z, .39, .41, ridge - .02, ridge + .35, ...iron);
    }
    part(x, bank.z, .48, bank.depth * .5 + .37, ridge + .34, ridge + .62, ...iron);
  }
  const far = ends.reduce((a, b) => Math.abs(a - house.x) > Math.abs(b - house.x) ? a : b);
  const middle = (house.x + far) / 2, length = Math.abs(house.x - far) + .60;
  part(middle, bank.z, length, .92, ridge + .61, ridge + 1.25, ...iron);
  part(middle, bank.z, length + .16, 1.14, ridge + 1.25, ridge + 1.62, ...zinc, [1, 0, 0, 0]);
}

export function elevatedTank(k: BuildingKit): void {
  const { part, h } = k.lot, r = k.footprint(.13, -.19, .53, .49);
  const diameter = Math.min(r.width, r.depth), seat = h * .76, eave = h * 1.10;
  const foot = h * k.base, spread = diameter * .32, crown = diameter * .25;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = r.x + sx * spread, z = r.z + sz * spread;
    part(x, z, .65, .65, foot, foot + .27, ...concrete);
    member(part, [x, foot + .24, z], [r.x + sx * crown, seat, r.z + sz * crown], .32, .31, iron);
    member(part, [x, foot + .65, z], [r.x - sx * crown, seat - .38, r.z + sz * crown], .12, .13, zinc);
    member(part, [x, foot + .65, z], [r.x + sx * crown, seat - .38, r.z - sz * crown], .12, .13, zinc);
  }
  part(r.x, r.z, .44, .44, foot, seat + .08, ...iron);
  octagonalBand(part, r.x, r.z, diameter * .83, seat - .25, seat + .12, iron);
  octagonalBand(part, r.x, r.z, diameter, seat + .11, eave, k.roof);
  for (const y of [seat + .13, (seat + eave) / 2, eave - .17]) octagonalBand(part, r.x, r.z, diameter + .08, y, y + .16, ivory);
  facetedCap(part, r.x, r.z, diameter + .25, eave, eave + diameter * .22, zinc);
  const edge = r.z + diameter / 2 + .10;
  for (const sx of [-.29, .29]) part(r.x + sx, edge, .09, .10, seat, eave + .16, ...iron);
  for (let y = seat + .27; y < eave; y += .44) part(r.x, edge, .64, .11, y, y + .075, ...zinc);
}

export function serviceTank(part: Part, w: number, d: number, h: number, color: number): void {
  const diameter = Math.min(w, d), skin: Surface = [color, Finish.paint];
  part(0, 0, w + .22, d + .22, .05, .36, ...concrete);
  octagonalBand(part, 0, 0, diameter, .36, h - .28, skin);
  for (const y of [.66, h * .48, h - .45]) octagonalBand(part, 0, 0, diameter + .10, y, y + .16, iron);
  facetedCap(part, 0, 0, diameter + .12, h - .28, h + .48, zinc);
  octagonalBand(part, 0, 0, .8, h + .47, h + .68, iron);
  for (const s of [-1, 1]) part(s * .33, diameter / 2 + .10, .10, .13, .32, h + .06, ...iron);
  for (let y = .61; y < h; y += .5) part(0, diameter / 2 + .13, .75, .12, y, y + .08, ...ivory);
}
