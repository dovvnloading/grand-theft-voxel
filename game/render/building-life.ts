import type { CityDistrictId } from '../city-content';
import { accessGallery, type Lot, type Part } from './building-parts';
import { Finish, type FinishId } from './city-surfaces';

export type BuildingSolid = Parameters<Part>;

type Bounds = { x: number; z: number; width: number; depth: number };
type Roof = Bounds & { y: number };
type Wall = { x: number; z: number; y: number; angle: number; width: number; bottom: number; top: number };
const iron = 0x384951, cream = 0xd4c5a5, wornMetal = 0x849390, wood = 0x917256;
const masonry = new Set<FinishId>([Finish.brick, Finish.limestone, Finish.steel, Finish.weatherboard,
  Finish.civicStone, Finish.sash, Finish.deco]);
const flatFinishes = new Set<FinishId>([Finish.roof, Finish.terrace, Finish.zinc]);

function footprint(solid: BuildingSolid): Bounds {
  const yaw = solid[10] ?? 0, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
  return { x: solid[0], z: solid[1], width: c * solid[2] + s * solid[3], depth: s * solid[2] + c * solid[3] };
}

function overlaps(a: Bounds, b: Bounds, gap = 0): boolean {
  return Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap
    && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap;
}

/** Pick a real uncovered horizontal slab, including the wings added by an address's layout.
 * Conservative bounds also reject tapered roofs above a proposed utility cluster. */
function roofSite(solids: readonly BuildingSolid[], lot: Lot, terrace: boolean): Roof | undefined {
  const sites: Roof[] = [];
  const sizes = terrace ? [[5.5, 4.1], [4.65, 3.45], [3.3, 2.1]] : [[3.3, 2.1]];
  for (const slab of solids) {
    if (slab[8] || slab[10] || !flatFinishes.has(slab[7] ?? Finish.paint)
      || slab[5] - slab[4] > .55 || slab[5] < 2.7 || slab[2] < 3.7 || slab[3] < 2.5) continue;
    for (const [width, depth] of sizes) {
      if (width + .40 > slab[2] || depth + .40 > slab[3]) continue;
      const large = width > 3.3, across = large ? [-.5, .5, 0] : [-.31, .31, 0], along = large ? [-.5, .5, 0] : [-.29, .29, 0];
      for (const u of across) for (const v of along) {
        const margin = large ? .40 : 0;
        const site = { x: slab[0] + u * (slab[2] - width - margin), z: slab[1] + v * (slab[3] - depth - margin), width, depth, y: slab[5] };
        if (Math.abs(site.x) + width / 2 > lot.w / 2 - .20 || Math.abs(site.z) + depth / 2 > lot.d / 2 - .20) continue;
        if (solids.some(other => other !== slab && other[5] > site.y + .055 && overlaps(site, footprint(other), .14))) continue;
        sites.push(site);
      }
    }
  }
  // A usable terrace takes precedence over a tiny patch high on the skyline.
  sites.sort((a, b) => b.width * b.depth - a.width * a.depth || b.y - a.y || a.z - b.z || a.x - b.x);
  const sameSize = sites.filter(site => site.width === sites[0]?.width && site.depth === sites[0]?.depth);
  return sameSize.length ? sameSize[(lot.seed >>> 7) % Math.min(sameSize.length, 4)] : undefined;
}

/** An exposed wall is a support, not an inferred rectangle at the parcel boundary.
 * The outward volume must be clear, and all projecting fixtures start above head height. */
function wallSite(solids: readonly BuildingSolid[], lot: Lot, escape = false): Wall | undefined {
  const sites: (Wall & { score: number })[] = [];
  for (const solid of solids) {
    if (solid[8] || solid[10] || !masonry.has(solid[7] ?? Finish.paint)
      || solid[5] - solid[4] < 2.8 || solid[5] < 5.35 || Math.min(solid[2], solid[3]) < 2.4) continue;
    const steel = solid[7] === Finish.steel, stone = solid[7] === Finish.civicStone || solid[7] === Finish.limestone;
    const storey = steel ? 4.15 : stone ? 3.85 : 3.2;
    const y = Math.floor((solid[5] - 2.70) / storey) * storey;
    if (y < 2.7 || y < solid[4] + .02) continue;
    for (const turn of [0, 1, 3, 2]) {
      if (escape && turn === 0) continue;
      const angle = turn * Math.PI / 2, sn = Math.sin(angle), cs = Math.cos(angle);
      const span = turn % 2 ? solid[3] : solid[2], depth = turn % 2 ? solid[2] : solid[3];
      if (span < 3.5) continue;
      const width = Math.min(3.9, span - .65);
      const bays = Math.max(1, Math.floor((span - .80) / (steel ? 4.8 : stone ? 3.35 : 3.1)));
      const pitch = (span - .80) / bays;
      for (let i = 0; i < bays; i++) {
        const along = (i + .5 - bays / 2) * pitch;
        if (Math.abs(along) + width / 2 > span / 2 - .15) continue;
        const x = solid[0] + cs * along + sn * depth / 2, z = solid[1] - sn * along + cs * depth / 2;
        if (escape && (turn % 2 ? Math.abs(x) < lot.w / 2 - .15 : Math.abs(z) < lot.d / 2 - .15)) continue;
        const clear = { x: x + sn * .66, z: z + cs * .66,
          width: Math.abs(cs) * width + Math.abs(sn) * 1.2, depth: Math.abs(sn) * width + Math.abs(cs) * 1.2 };
        if (solids.some(other => other !== solid && other[5] > (escape ? 2 : y + .08) && other[4] < y + 2.60 && overlaps(clear, footprint(other), .025))) continue;
        const favorite = (lot.seed & 3) === 0 ? 1 : 0;
        const score = escape ? (turn === 2 ? 3 : 0) + y - solid[4] :
          (turn === favorite ? 8 : turn === 3 ? 4 : turn === 0 ? 6 : 0) + y * .1;
        sites.push({ x, z, y, width, angle, bottom: solid[4], top: solid[5], score });
      }
    }
  }
  sites.sort((a, b) => b.score - a.score || a.x - b.x || a.z - b.z);
  return sites.length ? sites[(lot.seed >>> 3) % Math.min(sites.length, 2)] : undefined;
}

/** Small, address-specific signs of occupation. Every piece shares the city batch and finish atlas.
 * Features attach to the solids that were actually built; no clutter is guessed onto pitched roofs. */
export function dressBuildingLife(lot: Lot, district: CityDistrictId, generated: readonly BuildingSolid[]): void {
  const industrial = district === 'breakwater' || district === 'switchyard';
  const domestic = district === 'low-ward' || district === 'crown-hill';
  if (lot.form === 'walk-ups') {
    const site = wallSite(generated, lot, true);
    if (site) accessGallery(lot.part, site.x, site.z, site.angle, site.width, 0, site.bottom, site.top);
  }
  const solids = generated.slice(), roof = roofSite(solids, lot, domestic && lot.seed % 4 !== 0), wall = wallSite(solids, lot);
  const refined = district === 'crown-hill' || district === 'municipal-core';
  const accent = refined ? 0x668477 : district === 'blackglass' ? 0xb3828e : 0xa67755;

  if (wall) {
    const sn = Math.sin(wall.angle), cs = Math.cos(wall.angle), y = wall.y;
    const p = (u: number, out: number, width: number, depth: number, low: number, high: number,
      color: number, finish: FinishId = Finish.paint, glow = 0) =>
      lot.part(wall.x + cs * u + sn * out, wall.z - sn * u + cs * out,
        width, depth, y + low, y + high, color, finish, undefined, glow, wall.angle);

    if (domestic) {
      // Occupy one complete bay. French doors meet the balcony floor;
      // shuttered windows keep their masonry sill.
      const span = Math.min(2.25, wall.width * .60), shutter = district === 'crown-hill';
      const sill = shutter ? .66 : .28;
      p(0, .065, span + .24, .17, sill - .10, 2.57, iron);
      p(0, .16, span, .08, sill, 2.46, 0x9eac9f, Finish.paint, .10);
      p(-span * .31, .22, span * .27, .05, .68, 2.15, (lot.seed & 8) ? 0xc3ab8c : 0x8e9694);
      p(span * .36, .22, span * .18, .05, .68, 2.15, cream);
      p(0, .235, .09, .05, sill, 2.46, cream);
      p(0, .235, span + .10, .05, 1.48, 1.57, cream);
      if (shutter) p(0, .21, span + .40, .43, .49, .64, cream);
      else p(.13, .24, .11, .10, 1.09, 1.25, 0xa18b62);
      if (shutter) {
        for (const side of [-1, 1]) {
          p(side * (span / 2 + .33), .13, .49, .12, .66, 2.18, accent, Finish.weatherboard);
          p(side * (span / 2 + .33), .21, .43, .05, 1.35, 1.44, iron);
        }
      } else {
        p(0, .51, span + .50, 1.06, .16, .29, iron);
        p(0, 1.04, span + .48, .08, .97, 1.06, iron);
        for (const side of [-1, 1]) p(side * (span / 2 + .21), .54, .08, 1.09, .29, 1.06, iron);
        for (const u of [-.70, 0, .70]) p(u, 1.04, .07, .07, .29, 1.02, iron);
      }
      p(.27, shutter ? .39 : 1.02, 1.34, .47, .37, .70, 0x986a50);
      p(.27, shutter ? .39 : 1.02, 1.20, .35, .70, .74, 0x454b3a);
      for (let i = 0; i < 3; i++) {
        p(-.15 + i * .42, shutter ? .39 : 1.02, .46, .42, .73, .98 + (i % 2) * .13, 0x697f55, Finish.foliage);
      }
      if (refined || (lot.seed & 4)) p(.26, shutter ? .39 : 1.02, .76, .27, .97, 1.08, 0xc8a180, Finish.flower);
    } else if (industrial) {
      // Salt-worn extractor, louvered intake, conduit and a contrasting service label.
      const color = district === 'breakwater' ? 0x8a9c91 : 0x997c5f;
      p(-.35, .30, 1.60, .66, .54, 1.73, color, Finish.zinc);
      p(-.35, .36, 1.83, .79, 1.73, 1.89, iron);
      p(-.35, .65, 1.27, .05, .70, 1.53, 0x273b42);
      for (let i = 0; i < 4; i++) p(-.35, .70, 1.23, .07, .78 + i * .18, .84 + i * .18, wornMetal);
      p(.96, .20, .15, .16, .05, 2.33, wornMetal);
      p(.31, .20, 1.45, .16, 2.21, 2.35, wornMetal);
      p(1.04, .17, .60, .20, .55, 1.16, iron);
      p(1.04, .285, .40, .04, .78, 1.05, 0xc8ab65);
      for (const level of [.26, 1.94]) p(.96, .13, .32, .30, level, level + .09, iron);
    } else if (district === 'blackglass') {
      // Layered cinema/club billboards sit below a little rain hood, with tired warm lamps.
      for (const side of [-1, 1]) {
        const x = side * .82;
        p(x, .13, 1.37, .27, .27, 2.12, 0xb49169);
        p(x, .285, 1.17, .05, .42, 1.98, side < 0 ? 0x42696d : 0x845563);
        p(x - .20, .32, .31, .04, .71, 1.73, side < 0 ? 0xbaa878 : 0xd2b998);
        p(x + .15, .325, .47, .04, 1.33, 1.42, cream);
        p(x + .15, .325, .47, .04, .59, .67, cream);
      }
      p(0, .34, 3.36, .92, 2.15, 2.31, iron);
      for (const x of [-1.18, 0, 1.18]) p(x, .76, .18, .16, 2.10, 2.19, 0xe4bc82, Finish.paint, .45);
    } else {
      // Civic banners have a brass rail, a stepped municipal seal and sewn lower hems.
      for (const side of [-1, 1]) {
        const x = side * .94, cloth = side > 0 && (lot.seed & 8) ? 0x9b8360 : 0x587e7c;
        p(x, .15, 1.02, .11, .30, 2.27, cloth);
        p(x, .15, 1.17, .32, 2.18, 2.29, 0xb59c6c);
        p(x, .22, .74, .04, .39, .46, cream);
        p(x, .22, .43, .05, 1.12, 1.63, cream);
        p(x, .255, .21, .04, 1.22, 1.52, cloth);
      }
      p(0, .17, .45, .34, .68, 1.08, iron);
      p(0, .35, .29, .08, .76, .99, 0xe3bd85, Finish.paint, .10);
    }
  }

  if (!roof) return;
  const terrace = domestic && roof.width >= 4.65;
  if (terrace) {
    const { x, z, width, depth, y } = roof, crown = district === 'crown-hill';
    const deck: Part = (dx, dz, w, d, low, high, color, finish = Finish.paint) =>
      lot.part(x + dx, z + dz, w, d, y + low, y + high, color, finish);
    if (crown) {
      deck(0, 0, width, depth, 0, .07, 0xb0a28b, Finish.terrace);
      for (const side of [-1, 1]) deck(side * (width / 2 - .12), 0, .16, depth - .12, .07, .082, 0x7c8b80, Finish.setts);
    } else {
      // Five broad timber strips read as a little occupied roof, even from overhead.
      const pitch = width / 5;
      for (let i = 0; i < 5; i++) deck((i - 2) * pitch, 0, pitch - .025, depth, 0, .07,
        i % 2 ? 0x88735e : 0x9c8367, Finish.weatherboard);
      for (const side of [-1, 1]) deck(0, side * (depth / 2 - .055), width, .11, .07, .10, 0x635c50);
    }
    const borderZ = -depth / 2 + .32, span = width - .38;
    deck(0, borderZ, span, .56, .07, .34, crown ? 0xbfb49a : 0x8c6650);
    deck(0, borderZ, span - .20, .39, .34, .38, 0x485443);
    for (const side of [-1, 1]) deck(side * span * .25, borderZ, span * .44, .44,
      .38, crown ? .73 : .62, crown ? 0x708667 : 0x79896a, Finish.foliage);
  }
  const base = roof.y + (terrace ? .07 : 0);
  const p = (x: number, z: number, width: number, depth: number, low: number, high: number,
    color: number, finish: FinishId = Finish.paint) =>
    lot.part(roof.x + x, roof.z + z, width, depth, base + low, base + high, color, finish);

  if (district === 'low-ward' && (lot.seed & 1)) {
    // A small roof drying rack gives a home a very different silhouette from a warehouse.
    for (const side of [-1, 1]) {
      p(side * 1.28, 0, .22, .31, 0, .14, iron);
      p(side * 1.28, 0, .08, .08, .12, 1.65, wornMetal);
    }
    p(0, 0, 2.64, .045, 1.59, 1.64, iron);
    for (let i = 0; i < 3; i++) {
      const x = (i - 1) * .71, cloth = [0xd1c4ab, 0x65898b, 0xb89279][(i + (lot.seed >>> 3)) % 3];
      p(x, .035, .57, .10, .66 + i % 2 * .15, 1.58, cloth);
      p(x + .20, .10, .09, .04, .77 + i % 2 * .15, 1.57, cream);
      p(x, .045, .11, .16, 1.56, 1.68, wood);
    }
  } else if (refined) {
    // The garden sits on a surveyed terrace, so even small house variants support it.
    p(-.68, 0, 1.36, .75, 0, .35, refined ? cream : wood);
    p(-.68, 0, 1.18, .57, .35, .40, 0x505741);
    for (const x of [-1.06, -.63, -.22]) p(x, 0, .51, .52, .40, .80, 0x728866, Finish.foliage);
    p(.93, -.05, .80, .80, 0, .50, 0xa6896a);
    p(.93, -.05, .88, .88, .48, .61, 0xc3b093);
    p(.93, -.05, .70, .70, .61, 1.19, 0x637c59, Finish.foliage);
    p(.93, -.05, .46, .46, 1.18, 1.44, 0x9b9c78, Finish.flower);
  } else {
    // Condenser, ductwork and mounting sleepers are one maintainable installation.
    for (const z of [-.47, .47]) p(-.45, z, 2.05, .18, 0, .16, iron);
    p(-.45, 0, 1.77, 1.12, .16, .89, wornMetal, Finish.zinc);
    p(-.45, 0, 1.91, 1.23, .89, 1.00, 0xb0b1a0);
    for (const x of [-.91, -.02]) {
      p(x, 0, .57, .80, 1.00, 1.05, iron);
      p(x, 0, .43, .09, 1.05, 1.09, 0x909e99);
    }
    p(.73, -.16, .57, .52, .26, .70, wornMetal, Finish.zinc);
    p(1.07, -.16, .23, .52, 0, .71, wornMetal, Finish.zinc);
    // Aerial stays off the skyline except on a subset of industrial addresses.
    if (industrial && (lot.seed & 3) === 0) {
      p(1.24, .63, .11, .11, 0, 2.4, iron);
      p(1.24, .63, .72, .06, 2.05, 2.12, wornMetal);
      p(1.24, .63, 1.00, .06, 1.76, 1.83, wornMetal);
    }
  }
}
