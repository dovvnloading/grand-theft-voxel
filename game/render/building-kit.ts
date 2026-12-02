import type { CityDistrictId } from '../city-content';
import { glazedEntrance, type Lot } from './building-parts';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';

export type Surface = readonly [number, FinishId];
export const gable: RoofProfile = [0, 1, 0, 0], cross: RoofProfile = [1, 0, 0, 0];
export const hip: RoofProfile = [.055, .52, 0, 0], pyramid: RoofProfile = [.02, .02, 0, 0];
export const shed: RoofProfile = [0, 1, .5, 0], frontCut: RoofProfile = [.42, 1, 0, 0, 'front'];
export const iron: Surface = [0x384a52, Finish.paint], ivory: Surface = [0xd5c7aa, Finish.paint];
export const glass: Surface = [0x7aa5aa, Finish.skylight], copper: Surface = [0x609587, Finish.copper];
export const brick: Surface = [0x986047, Finish.brick], wood: Surface = [0x967250, Finish.paint];
export const concrete: Surface = [0x8c938d, Finish.paint], tile: Surface = [0x9f5c41, Finish.tile];
export const slate: Surface = [0x50647b, Finish.slate], zinc: Surface = [0x849592, Finish.zinc];
export const tar: Surface = [0x535e66, Finish.roof], grass: Surface = [0x657e59, Finish.lawn];
export const water: Surface = [0x397e82, Finish.copper], gold: Surface = [0xc7995f, Finish.paint];
export const midnight: Surface = [0x414455, Finish.deco], whiteTile: Surface = [0xc5c7b3, Finish.terrace];
const districtWalls: Record<CityDistrictId, Surface[]> = {
  breakwater: [[0x839589, Finish.weatherboard], [0x99765c, Finish.brick], [0xa6a79a, Finish.weatherboard], [0x75858a, Finish.steel]],
  'low-ward': [[0x955e4c, Finish.brick], [0xa4785a, Finish.brick], [0x8a716a, Finish.sash], [0x947b61, Finish.sash]],
  switchyard: [[0x8c6d56, Finish.steel], [0x738781, Finish.steel], [0x92634b, Finish.brick], [0x718295, Finish.steel]],
  'municipal-core': [[0xb9b6a1, Finish.civicStone], [0xa3ada4, Finish.civicStone], [0xc2af94, Finish.limestone], [0x939fa1, Finish.civicStone]],
  'crown-hill': [[0xc9bd9f, Finish.sash], [0xb5c3b6, Finish.sash], [0xc8b4aa, Finish.limestone], [0xc1b59b, Finish.sash]],
  blackglass: [[0x6d5567, Finish.deco], [0x526172, Finish.deco], [0x78645c, Finish.deco], [0x655666, Finish.brick]],
};
const neonColors = [0xe4ac85, 0x83c7c1, 0xd696ad, 0xc3a6cf];

/** Stretch bays around an interior seam, keeping both boundary walls fixed. Neighboring pieces still join. */
function bayPosition(value: number, split: number): number {
  return value + split * Math.max(0, .5 - Math.abs(value));
}

/** Plans are authored in fractions of a parcel, with the public entrance on +Z. */
export class BuildingKit {
  readonly wall: Surface;
  readonly roof: Surface;
  readonly neon: Surface;
  readonly base: number;
  readonly variation: number;
  private readonly splitX: number;
  private readonly splitZ: number;

  constructor(readonly lot: Pick<Lot, 'seed' | 'w' | 'd' | 'h' | 'side' | 'part' | 'light' | 'letter'>, district: CityDistrictId) {
    const { seed, w, d, h, part } = lot;
    this.splitX = ((seed >>> 5 & 255) / 255 - .5) * .42;
    this.splitZ = ((seed >>> 17 & 255) / 255 - .5) * .40;
    this.variation = (seed >>> 12 & 127) / 127;
    this.wall = districtWalls[district][(seed >>> 3) & 3];
    const coverings: Surface[] = district === 'crown-hill' ? [slate, copper, [0x6b586a, Finish.slate], tile]
      : district === 'low-ward' ? [tile, slate, [0x80563f, Finish.tile], [0x636a69, Finish.slate]]
      : district === 'blackglass' ? [tar, [0x745367, Finish.zinc], zinc, slate] : [zinc, slate, copper, [0x997762, Finish.zinc]];
    this.roof = coverings[(seed >>> 8) & 3];
    this.neon = [neonColors[(seed >>> 13) & 3], Finish.paint];
    this.base = .19 + this.variation * .095;
    part(0, 0, w, d, 0, h * this.base, this.wall[0], this.wall[1]);
    part(0, 0, w - .14, d - .14, h * this.base, h * this.base + .06, 0x78756e, Finish.terrace);
  }

  solid(x: number, z: number, w: number, d: number, bottom: number, top: number,
    material: Surface = this.wall, profile?: RoofProfile, yaw = 0, glow = 0): void {
    const { lot, splitX, splitZ } = this;
    const left = bayPosition(x - w / 2, splitX), right = bayPosition(x + w / 2, splitX);
    const back = bayPosition(z - d / 2, splitZ), front = bayPosition(z + d / 2, splitZ);
    // Reflect both the shell and an asymmetric profile; a reversed saw must meet its glazing.
    const shape: RoofProfile | undefined = profile && lot.side < 0 && profile[2] !== 0
      ? [profile[0], profile[1], -profile[2], profile[3], profile[4]] : profile;
    lot.part((left + right) * lot.w * lot.side / 2, (back + front) * lot.d / 2,
      (right - left) * lot.w, (front - back) * lot.d, bottom * lot.h, top * lot.h,
      material[0], material[1], shape, glow, yaw * lot.side);
  }

  hall(x: number, z: number, w: number, d: number, eave: number, ridge: number,
    profile: RoofProfile = gable, roofing = this.roof, wall = this.wall, start = this.base): void {
    this.solid(x, z, w, d, start, eave, wall);
    this.solid(x, z, w + .008, d + .008, eave - .027, eave, ivory);
    this.solid(x, z, w + .014, d + .014, eave, ridge, roofing, profile);
    // Gutters and their downpipe meet the actual eave, even on a raised wing.
    // Their section stays in metres as a hall changes scale and orientation.
    const gx = .16 / this.lot.w, gz = .16 / this.lot.d, gy = .13 / this.lot.h;
    const across = profile[0] === 1 && profile[1] < 1;
    if (w * this.lot.w > 3.8 && d * this.lot.d > 3.8) {
      for (const side of [-1, 1]) {
        if (across) this.solid(x, z + side * (d / 2 + .005), w + .016, gz, eave - gy, eave + gy * .20, iron);
        else this.solid(x + side * (w / 2 + .005), z, gx, d + .016, eave - gy, eave + gy * .20, iron);
      }
      if ((eave - start) * this.lot.h > 1.5) {
        const px = across ? x + w * .41 : x + w / 2 + .005;
        const pz = across ? z - d / 2 - .005 : z - d * .41;
        this.solid(px, pz, gx * .72, gz * .72, start + .06 / this.lot.h, eave, iron);
        this.solid(px, pz, gx * 1.12, gz * 1.12, eave - gy * 1.8, eave - gy * .8, zinc);
      }
    }
  }

  deck(x: number, z: number, w: number, d: number, top: number, wall = this.wall, covering = tar, start = this.base): void {
    this.solid(x, z, w, d, start, top, wall);
    this.solid(x, z, w + .008, d + .008, top - .018, top + .014, concrete);
    this.solid(x, z, w - .012, d - .012, top + .014, top + .025, covering);
    // A narrow coping closes the exposed membrane edge; it does not add a
    // metre-tall parapet to every little annex when the whole lot is scaled.
    const rimX = Math.min(w * .08, .15 / this.lot.w), rimZ = Math.min(d * .08, .15 / this.lot.d);
    const cap = top + .025, rise = .13 / this.lot.h;
    for (const side of [-1, 1]) {
      this.solid(x + side * (w / 2 - rimX / 2), z, rimX, d, cap, cap + rise, zinc);
      this.solid(x, z + side * (d / 2 - rimZ / 2), w - rimX * 2, rimZ, cap, cap + rise, zinc);
    }
  }

  drum(x: number, z: number, w: number, d: number, bottom: number, top: number, surface: Surface): void {
    this.solid(x, z, w, d * .46, bottom, top, surface);
    for (const s of [-1, 1]) this.solid(x, z + s * d * .365, w, d * .27, bottom, top, surface,
      [.46, 1, 0, 0, s > 0 ? 'front' : 'back']);
  }

  lantern(x: number, z: number, w: number, d: number, bottom: number, top: number, finish = copper): void {
    const rise = top - bottom;
    this.drum(x, z, w, d, bottom, bottom + rise * .41, glass);
    for (let i = 0; i < 4; i++) {
      const span = [1.05, .94, .70, .36][i], y = bottom + rise * (.41 + i * .14);
      this.drum(x, z, w * span, d * span, y, y + rise * .147, finish);
    }
    this.solid(x, z, w * .09, d * .09, top - rise * .04, top + rise * .12, gold);
  }

  vault(x: number, z: number, w: number, d: number, eave: number, ridge: number, skin = this.roof, start = this.base): void {
    this.solid(x, z, w, d, start, eave);
    const widths = [1, .92, .68, .37, .025], levels = [0, .43, .77, .94, 1];
    for (let i = 0; i < 4; i++) {
      const low = eave + (ridge - eave) * levels[i], high = eave + (ridge - eave) * levels[i + 1];
      const shape: RoofProfile = [widths[i + 1] / widths[i], 1, 0, 0];
      this.solid(x, z, w * widths[i], d, low, high, skin, shape);
      for (const at of [-.36, 0, .36]) this.solid(x, z + at * d, w * widths[i] + .004, .011, low + .008, high + .008, iron, shape);
    }
  }

  stack(x: number, z: number, width: number, bottom: number, top: number): void {
    const depth = width * this.lot.w / this.lot.d;
    this.drum(x, z, width, depth, bottom, top, brick);
    this.drum(x, z, width * 1.08, depth * 1.08, top - .115, top - .073, ivory);
    this.drum(x, z, width * 1.16, depth * 1.16, top - .034, top + .012, iron);
    // A soot-dark flue reads as a recess in the cap instead of a sealed tower.
    this.drum(x, z, width * .72, depth * .72, top + .012, top + .016, [0x1d2d32, Finish.paint]);
  }

  entry(x: number, width: number, kind: 'shop' | 'porch' | 'stage' | 'loading', tint = this.roof): void {
    const { lot } = this, target = bayPosition(x, this.splitX) * lot.w * lot.side;
    const span = Math.min(lot.w - 1, Math.max(lot.letter ? 9 : 0, Math.min(width * lot.w, kind === 'loading' ? 12 : 9)));
    const edge = (lot.w - span - .55) / 2, px = Math.max(-edge, Math.min(edge, target));
    const y = Math.min(lot.h * .43, kind === 'loading' ? 4.85 : 3.48);
    const front = lot.d / 2, awning = lot.letter ? 2.55 : kind === 'porch' ? 1.9 : 1.38;
    // A shallow street wing carries the canopy and side bays even where the taller hall steps back.
    lot.part(0, front - .61, lot.w - .16, 1.22, 0, y + .12, this.wall[0], this.wall[1]);
    if (kind === 'loading') {
      const opening = span * .86, bays = opening > 6.5 ? 2 : 1, pitch = opening / bays;
      lot.part(px, front + .08, opening + .28, .22, .16, y + .05, iron[0]);
      for (let i = 0; i < bays; i++) {
        const bx = px - opening / 2 + (i + .5) * pitch;
        lot.part(bx, front + .20, pitch - .17, .12, .19, y - .14, 0x73827f, Finish.zinc);
        for (let sy = .52; sy < y - .22; sy += .38) lot.part(bx, front + .28, pitch - .19, .055, sy, sy + .055, iron[0]);
        lot.part(bx, front + .30, Math.min(1.25, pitch * .4), .07, .91, 1.01, 0xb5b5a0);
      }
      for (let i = 0; i <= bays; i++) lot.part(px - opening / 2 + i * pitch, front + .31, .14, .16, .17, y + .03, zinc[0]);
      lot.part(px, front + .27, opening + .34, .53, .135, .185, concrete[0], Finish.terrace);
      for (const side of [-1, 1]) {
        const bx = px + side * (opening / 2 + .25);
        lot.part(bx, front + .29, .30, .21, .17, 1.18, iron[0]);
        for (const sy of [.37, .78]) lot.part(bx, front + .405, .30, .035, sy, sy + .20, gold[0]);
      }
    } else glazedEntrance(lot.part, px, front, span * .80, y - .15, kind === 'stage' ? gold[0] : ivory[0]);
    for (const side of [-1, 1]) {
      const available = lot.w / 2 - side * px - span / 2 - .45;
      if (available < 1.2) continue;
      const cx = px + side * (span / 2 + available / 2 + .12);
      if (kind === 'shop') {
        lot.part(cx, front + .08, available * .89, .14, .63, y - .32, 0x37525a);
        lot.part(cx, front + .16, .16, .08, .63, y - .32, ivory[0]);
        lot.part(cx, front + .20, available * .94, .42, .48, .66, wood[0]);
      } else if (kind === 'stage') {
        const poster = Math.min(available * .80, 2.2);
        lot.part(cx, front + .13, poster, .22, .50, y - .30, gold[0]);
        lot.part(cx, front + .26, poster * .77, .08, .76, y - .56, side > 0 ? this.neon[0] : copper[0], Finish.paint, undefined, .10);
      } else if (kind === 'porch') {
        const sash = Math.min(available * .72, 2.1);
        lot.part(cx, front + .10, sash, .18, .85, y - .34, 0x466069);
        lot.part(cx, front + .20, sash + .20, .38, .74, .89, ivory[0]);
      } else if (kind === 'loading' && side === 1 && available > 1.6) {
        // A personnel door gives the industrial frontage a believable scale.
        lot.part(cx, front + .11, 1.22, .19, .17, 2.42, iron[0]);
        lot.part(cx, front + .23, 1.02, .11, .19, 2.30, zinc[0]);
        lot.part(cx + .32, front + .31, .07, .08, 1.07, 1.31, ivory[0]);
        lot.part(cx, front + .29, .66, .055, 1.64, 2.09, 0x354d55, Finish.skylight);
      }
    }
    lot.part(px, front + .27, span + .40, awning, y, y + .27, tint[0], tint[1], kind === 'stage' ? frontCut : undefined);
    if (kind === 'porch') {
      for (const s of [-1, 1]) lot.part(px + s * span * .42, front + .35, .43, .53, .08, y, ivory[0]);
      lot.part(px, front + .28, span + .23, awning, y + .27, y + .95, ivory[0], Finish.paint, gable);
    } else if (kind === 'stage') {
      lot.part(px, front + .31, span + .48, awning + .09, y + .27, y + .43, this.neon[0], Finish.paint, frontCut, .45);
    }
    if (lot.letter) {
      const level = y + (kind === 'stage' ? .44 : kind === 'porch' ? .96 : .28);
      lot.part(px, front + .22, span * .90, 1.76, level, level + .12, iron[0]);
      lot.letter(px, front + .22, span * .86, 1.61, level + .145, 0);
    }
    lot.light?.(px, front + 1.8, kind === 'stage' ? this.neon[0] : 0xe0b88c, 11, .16, y);
  }
}
