import type { CityDistrictId } from '../city-content';
import { accessGallery, glazedEntrance, type Lot } from './building-parts';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';
import { facetedCap, fitRoofBays, octagonalBand, sawtoothRoof } from './roof-sections';

export type Surface = readonly [number, FinishId];
export const gable: RoofProfile = [0, 1, 0, 0], cross: RoofProfile = [1, 0, 0, 0];
export const hip: RoofProfile = [.055, .52, 0, 0], pyramid: RoofProfile = [.02, .02, 0, 0];
export const shed: RoofProfile = [0, 1, .5, 0], frontCut: RoofProfile = [.42, 1, 0, 0, 'front'];
export const iron: Surface = [0x384a52, Finish.paint], ivory: Surface = [0xd5c7aa, Finish.paint];
export const glass: Surface = [0x7aa5aa, Finish.skylight], copper: Surface = [0x6f7871, Finish.copper];
export const brick: Surface = [0x986047, Finish.brick], wood: Surface = [0x967250, Finish.paint];
export const concrete: Surface = [0x8c938d, Finish.paint], tile: Surface = [0x9f5c41, Finish.tile];
export const slate: Surface = [0x50647b, Finish.slate], zinc: Surface = [0x849592, Finish.zinc];
export const tar: Surface = [0x535e66, Finish.roof], grass: Surface = [0x657e59, Finish.lawn];
export const water: Surface = [0x397e82, Finish.copper], gold: Surface = [0xb5a998, Finish.paint];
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

interface SplayedHall {
  x: number; z: number; width: number; depth: number; yaw: number;
  eave: number; ridge: number; roofing: Surface;
}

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

  constructor(readonly lot: Pick<Lot, 'seed' | 'w' | 'd' | 'h' | 'side' | 'part' | 'north' | 'light' | 'wideCanopy'>, district: CityDistrictId) {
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

  footprint(x: number, z: number, w: number, d: number) {
    const left = bayPosition(x - w / 2, this.splitX), right = bayPosition(x + w / 2, this.splitX);
    const back = bayPosition(z - d / 2, this.splitZ), front = bayPosition(z + d / 2, this.splitZ);
    return {
      x: (left + right) * this.lot.w * this.lot.side / 2, z: (back + front) * this.lot.d / 2,
      width: (right - left) * this.lot.w, depth: (front - back) * this.lot.d,
    };
  }

  solid(x: number, z: number, w: number, d: number, bottom: number, top: number,
    material: Surface = this.wall, profile?: RoofProfile, yaw = 0, glow = 0): void {
    const r = this.footprint(x, z, w, d);
    const shape: RoofProfile | undefined = profile && this.lot.side < 0 && profile[2] !== 0
      ? [profile[0], profile[1], -profile[2], profile[3], profile[4]] : profile;
    this.lot.part(r.x, r.z, r.width, r.depth, bottom * this.lot.h, top * this.lot.h,
      material[0], material[1], shape, glow, yaw * this.lot.side);
  }

  hall(x: number, z: number, w: number, d: number, eave: number, ridge: number,
    profile: RoofProfile = gable, roofing = this.roof, wall = this.wall, start = this.base, pitch?: number): void {
    const r = this.footprint(x, z, w, d), h = this.lot.h;
    // Adjacent gables get a bay each, including the gutters and pipe collars.
    const bay = pitch === undefined ? undefined : this.footprint(x, z, pitch, d);
    const width = bay ? Math.min(r.width + .30, bay.width - 2 * Math.abs(r.x - bay.x) - .28) : r.width + .30;
    const wallWidth = Math.min(r.width, width - .22), depth = r.depth + .30;
    const shape: RoofProfile = [profile[0], profile[1], profile[2] * this.lot.side, profile[3]];
    // Set pitch after the lot has its final width. A narrow wing can gain wall
    // height to keep its intended ridge without growing a spike in the skyline.
    const runs = [(1-shape[0])/2-shape[2], (1-shape[0])/2+shape[2],
      (1-shape[1])/2-shape[3], (1-shape[1])/2+shape[3]]
      .map((fraction, i) => fraction > .018 ? fraction * (i < 2 ? width : depth) : Infinity);
    const maxPitch = Math.max(shape[0],shape[1]) === 1 && Math.min(shape[0],shape[1]) > .2 ? 1.55
      : roofing[1] === Finish.zinc || roofing[1] === Finish.skylight ? .68 : 1.02;
    const peak = ridge*h, edge = Math.max(eave*h, peak-Math.min(...runs)*maxPitch);
    const part = this.lot.part;
    part(r.x,r.z,wallWidth,r.depth,start*h,edge,...wall);
    part(r.x,r.z,width-.08,depth-.08,edge-.17,edge,...(roofing[1]===Finish.zinc ? iron : ivory));
    part(r.x,r.z,width,depth,edge,peak,...roofing,shape);

    // Cap only actual ridge lines. Hips terminate short of the gable ends.
    const cx = r.x+width*shape[2], cz = r.z+depth*shape[3];
    if (shape[0] < .08 && shape[1]*depth > 1) {
      part(cx,cz,.23,shape[1]*depth,peak-.09,peak+.065,...roofing);
    } else if (shape[1] < .08 && shape[0]*width > 1) {
      part(cx,cz,shape[0]*width,.23,peak-.09,peak+.065,...roofing);
    }

    if (Math.min(wallWidth,r.depth) < 3.8) return;
    const across = shape[0] === 1 && shape[1] < 1;
    const offset = across ? shape[3] : shape[2];
    const lowSide = offset > 0 ? -1 : 1;
    for (const side of [-1,1]) {
      if (Math.abs(offset) > .42 && side !== lowSide) continue;
      const gx = r.x + (across ? 0 : side*width/2), gz = r.z + (across ? side*depth/2 : 0);
      part(gx,gz,across?width:.17,across?.17:depth,edge-.14,edge+.02,...iron);
      if (side === lowSide && edge-start*h>1.5) {
        const px = gx+(across?wallWidth*.37:0), pz = gz+(across?0:-r.depth*.37);
        part(px,pz,.13,.13,start*h,edge,...iron);
        for (const y of [start*h+.26,edge-.28]) part(px,pz,.22,.22,y,y+.10,...zinc);
      }
    }
  }

  splayedHalls(halls: readonly SplayedHall[], profile: RoofProfile, wall = this.wall): void {
    const { w, d, h, side, part } = this.lot;
    const plans = halls.map(hall => ({ ...hall, ...this.footprint(hall.x, hall.z, hall.width, hall.depth), yaw: hall.yaw * side }));
    for (const { x, z, width, depth, yaw, eave, ridge, roofing } of fitRoofBays(plans, w, d)) {
      const inset = Math.min(.24, width * .08, depth * .08);
      part(x, z, width - inset, depth - inset, this.base * h, eave * h, ...wall, undefined, 0, yaw);
      part(x, z, width, depth, eave * h, ridge * h, ...roofing, profile, 0, yaw);
    }
  }

  northlightHall(x: number, z: number, w: number, d: number, eave: number, peak: number, wall = this.wall): void {
    const r = this.footprint(x, z, w, d), edge = this.lot.h * eave;
    this.lot.part(r.x, r.z, r.width, r.depth, this.base * this.lot.h, edge, ...wall);
    this.lot.part(r.x, r.z, r.width + .16, r.depth + .16, edge - .16, edge, ...iron);
    sawtoothRoof(this.lot.part, r.x, r.z, r.width + .22, r.depth + .22, edge, (peak - eave) * this.lot.h,
      this.lot.north ?? 'back', zinc);
  }

  sideGallery(edge: number, z: number, length: number, side: number, wallTop: number, timber = false): void {
    const r = this.footprint(edge, z, 0, length), { h, part } = this.lot;
    accessGallery(part, r.x, r.z, side * this.lot.side * Math.PI / 2, Math.min(r.depth - .26, 8.8),
      h * this.base + .06, h * this.base, h * wallTop, timber);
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
    const r = this.footprint(x,z,w,d);
    octagonalBand(this.lot.part,r.x,r.z,r.width,bottom*this.lot.h,top*this.lot.h,surface,r.depth);
  }

  lantern(x: number, z: number, w: number, d: number, bottom: number, top: number, finish = copper): void {
    const r = this.footprint(x, z, w, d), { part, h } = this.lot;
    const diameter = Math.min(r.width, r.depth), low = bottom * h, peak = top * h;
    const eave = low + (peak - low) * .41, rim = Math.min(.17, (eave - low) * .18);
    octagonalBand(part, r.x, r.z, diameter, low, eave, glass);
    octagonalBand(part, r.x, r.z, diameter + .13, low, low + rim, iron);
    // Mullions meet the eight corners of the glazed drum.
    const radius = diameter / 2, halfEdge = radius * (Math.SQRT2 - 1);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      part(r.x + sx * radius, r.z + sz * halfEdge, .10, .10, low, eave, ...iron);
      part(r.x + sx * halfEdge, r.z + sz * radius, .10, .10, low, eave, ...iron);
    }
    octagonalBand(part, r.x, r.z, diameter + .19, eave - rim, eave, iron);
    facetedCap(part, r.x, r.z, diameter + .23, eave, peak, finish, true);
    const capWidth = (diameter + .23) * .21;
    octagonalBand(part, r.x, r.z, capWidth, peak, peak + rim, finish);
    part(r.x, r.z, Math.min(.31, capWidth * .60), Math.min(.31, capWidth * .60),
      peak + rim, peak + rim + Math.min(.74, diameter * .15), ...gold);
  }

  vault(x: number, z: number, w: number, d: number, eave: number, ridge: number, skin = this.roof, start = this.base): void {
    this.solid(x, z, w, d, start, eave);
    // Fit the spring line once. Warping every tier independently shifts the
    // crown off the lower courses when the vault crosses the parcel split.
    const { x: cx, z: cz, width: span, depth: run } = this.footprint(x, z, w, d);
    const widths = [1, .92, .68, .37, .025], levels = [0, .43, .77, .94, 1];
    for (let i = 0; i < 4; i++) {
      const low = (eave + (ridge-eave)*levels[i])*this.lot.h, high = (eave + (ridge-eave)*levels[i+1])*this.lot.h;
      const shape: RoofProfile = [widths[i+1]/widths[i],1,0,0];
      this.lot.part(cx,cz,span*widths[i],run,low,high,...skin,shape);
      for (const at of [-.36,0,.36]) this.lot.part(cx,cz+at*run,(span+.12)*widths[i],.14,low+.035,high+.035,...iron,shape);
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
    const span = Math.min(lot.w - 1, Math.max(lot.wideCanopy ? 9 : 0, Math.min(width * lot.w, kind === 'loading' ? 12 : 9)));
    const edge = (lot.w - span - .55) / 2, px = Math.max(-edge, Math.min(edge, target));
    const y = Math.min(lot.h * .43, kind === 'loading' ? 4.85 : 3.48);
    const front = lot.d / 2, awning = lot.wideCanopy ? 2.55 : kind === 'porch' ? 1.9 : 1.38;
    // Extend the street wall only above the podium that already forms its lower face.
    const podium = lot.h * this.base;
    if (y + .12 > podium) lot.part(0, front - .61, lot.w - .16, 1.22, podium, y + .12, ...this.wall);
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
        const panes = Math.ceil(available*.89 / 1.75);
        for (let i=1; i<panes; i++) lot.part(cx+(i/panes-.5)*available*.89, front+.16, .10, .09, .63, y-.32, ivory[0]);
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
    lot.light?.(px, front + 1.8, kind === 'stage' ? this.neon[0] : 0xe0b88c, 11, .16, y);
  }
}
