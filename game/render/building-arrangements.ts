import type { CityDistrictId } from '../city-content';
import type { BuildingLayout } from '../urban-plan';
import type { Lot, Part } from './building-parts';
import { brick, concrete, copper, cross, frontCut, gable, glass, grass, hip, iron, ivory, shed, slate, tar, tile,
  whiteTile, wood, zinc, type Surface } from './building-kit';
import { Finish, type RoofProfile } from './city-surfaces';
import { facetedCap } from './roof-sections';

type Extension = Exclude<BuildingLayout, 'street-house'>;
// Fraction of the street frontage and depth occupied by the original building.
const mainHouse: Record<Extension, readonly [number, number]> = {
  'side-hall': [.64, 1], 'mews-court': [1, .64], 'corner-pavilion': [.68, .73], 'side-gallery': [.65, .94],
  'rear-hall': [1, .65], 'stair-tower': [.70, .89], 'roof-garden': [.90, .66], 'twin-gables': [.63, .89],
};

/** The original building and the addition meet on a shared foundation.
 * Tile the exposed strips so two different walls never occupy the same plane. */
function infillBase(lot: Lot, dx: number, dz: number, w: number, d: number, height: number,
  wall: Surface, roofColor: number): Part {
  const footing = .16;
  lot.part(0, 0, lot.w, lot.d, 0, footing, wall[0], Finish.paint);
  const strip = (x: number, z: number, width: number, depth: number) => {
    if (width < .10 || depth < .10) return;
    lot.part(x, z, width, depth, footing, height, ...wall);
    lot.part(x, z, width - .08, depth - .08, height, height + .06, roofColor, Finish.terrace);
  };
  const side = lot.w - w, rear = lot.d - d;
  strip(-Math.sign(dx) * (lot.w-side)/2, dz, side, d);
  strip(0, -d/2, lot.w, rear);
  return (x, z, width, depth, bottom, top, ...appearance) =>
    lot.part(x + dx, z + dz, width, depth, bottom === 0 ? footing : bottom, top, ...appearance);
}

/** Model the way an address grew around its original business or house. All entrances still face the public street. */
export function buildArrangement(lot: Lot, district: CityDistrictId, layout: BuildingLayout, build: (lot: Lot) => void): void {
  if (layout === 'street-house') { build(lot); return; }
  const industrial = district === 'breakwater' || district === 'switchyard';
  const civic = district === 'municipal-core', night = district === 'blackglass';
  const finish = industrial ? Finish.steel : civic ? Finish.civicStone : night ? Finish.deco : district === 'crown-hill' ? Finish.limestone : Finish.brick;
  const wall: Surface = [lot.wall, finish];
  const roofing = industrial ? zinc : civic ? copper : night ? tar : (lot.seed & 16) ? tile : slate;
  const roofline = industrial ? shed : civic ? [.46, .82, 0, 0] as const : night ? [.70, .77, 0, 0] as const : hip;
  const variation = ((lot.seed >>> 14 & 127) / 127 - .5) * .10;
  const fractions = mainHouse[layout];
  // A slim address can accept an annex at its end. Dividing its short
  // dimension again used to squeeze full workshops and towers into 2 m strips.
  const slim = Math.min(lot.w,lot.d)<14 && Math.max(lot.w,lot.d)>1.8*Math.min(lot.w,lot.d);
  if (slim) {
    const wide = lot.w>lot.d, length = Math.max(lot.w,lot.d);
    const annex = layout === 'corner-pavilion' ? length*.36 : layout === 'side-gallery' ? length*.16
      : Math.min(length*.35, 4.2 + ((lot.seed>>>6)%7));
    const w = lot.w-(wide?annex:0), d = lot.d-(wide?0:annex);
    const dx = wide?-lot.side*annex/2:0, dz=wide?0:annex/2;
    const base = Math.min(2.9, lot.h*.26);
    const part = infillBase(lot, dx, dz, w, d, base, wall, 0x898577);
    build({ ...lot,w,d,part,light:lot.light && ((x,z,...spec)=>lot.light!(x+dx,z+dz,...spec)),
      letter:lot.letter && ((x,z,...spec)=>lot.letter!(x+dx,z+dz,...spec)) });
    const width=wide?annex:lot.w*.82, depth=wide?lot.d*.81:annex;
    const x=wide?lot.side*w/2:0, z=wide?-.075*lot.d:-d/2;
    const eave=base+Math.min(3.2,lot.h*.28);
    lot.part(x,z,width,depth,base,eave,wall[0],wall[1]);
    const profile: RoofProfile=wide?[0,1,-lot.side*.5,0]:[1,0,0,.5];
    lot.part(x,z,width+.16,depth+.16,eave,eave+Math.min(1.75,annex*.24),roofing[0],roofing[1],profile);
    return;
  }
  const w = lot.w * (fractions[0] === 1 ? 1 : fractions[0] + variation);
  const d = lot.d * (fractions[1] === 1 ? 1 : fractions[1] - variation * .7);
  const dx = -(lot.w - w) * lot.side / 2, dz = (lot.d - d) / 2;
  const podium = .12 + (lot.seed >>> 9 & 7) * .007;
  const part = infillBase(lot, dx, dz, w, d, podium*lot.h, wall, civic || night ? 0x96928a : 0x898577);
  build({ ...lot, w, d, part,
    light: lot.light && ((x, z, ...spec) => lot.light!(x + dx, z + dz, ...spec)),
    letter: lot.letter && ((x, z, ...spec) => lot.letter!(x + dx, z + dz, ...spec)) });

  const gap = 1 - w / lot.w, rear = 1 - d / lot.d, sideX = .5 - gap / 2, backZ = -.5 + rear / 2;
  function solid(x: number, z: number, width: number, depth: number, low: number, high: number, skin: Surface, profile?: RoofProfile): void {
    lot.part(x * lot.w * lot.side, z * lot.d, width * lot.w, depth * lot.d, low * lot.h, high * lot.h, skin[0], skin[1], profile && lot.side < 0 && profile[2] ? [profile[0], profile[1], -profile[2], profile[3], profile[4]] : profile);
  }
  function wing(x: number, z: number, width: number, depth: number, eave: number, ridge: number, profile: RoofProfile = roofline, skin = roofing): void {
    solid(x, z, width, depth, podium, eave, wall);
    solid(x, z, width + .008, depth + .008, eave - .025, eave, industrial ? iron : ivory);
    const run = Math.min(profile[0] < .99 ? width * lot.w : Infinity, profile[1] < .99 ? depth * lot.d : Infinity);
    const rise = Math.min((ridge-eave)*lot.h, run*(profile === shed ? .28 : .47));
    solid(x, z, width + .012, depth + .012, eave, eave + rise/lot.h, skin, profile);
  }
  function rotunda(x: number, z: number, width: number, depth: number, low: number, high: number, skin: Surface): void {
    solid(x, z, width, depth * .46, low, high, skin);
    for (const s of [-1, 1]) solid(x, z + s * depth * .365, width, depth * .27, low, high, skin, [.47, 1, 0, 0, s > 0 ? 'front' : 'back']);
  }
  switch (layout) {
    case 'side-hall': {
      // A parallel packing room or side parlour shares the original side wall.
      wing(.5-gap*.54, -.06, gap*.92, .80, .56, .79, industrial ? gable : roofline);
      solid(sideX, .39, gap*.72, .11, podium, .36, wall);
      solid(sideX, .39, gap*.75, .12, .36, .39, roofing);
      break;
    }
    case 'mews-court': {
      wing(-.30, backZ - .01, .32, rear * .83, .47, .70, gable);
      wing(.30, backZ + rear * .12, .28, rear * .67, .36, .53, cross);
      solid(0, backZ, .27, rear * .66, podium + .008, podium + .027, industrial ? concrete : grass);
      solid(-.13, backZ - rear * .36, .42, .021, podium, .23, civic ? ivory : brick);
      break;
    }
    case 'corner-pavilion': {
      const x = .25, z = -.28;
      const radius = Math.min(.35, .34 * lot.d / lot.w), depth = radius * lot.w / lot.d;
      rotunda(x, z, radius, depth, podium, .74, civic ? ivory : wall);
      rotunda(x, z, radius * 1.065, depth * 1.065, .72, .77, industrial ? iron : ivory);
      rotunda(x, z, radius * .84, depth * .84, .77, .86, industrial ? zinc : glass);
      facetedCap(lot.part, x * lot.w * lot.side, z * lot.d, radius * lot.w * .89,
        .86 * lot.h, .86 * lot.h + Math.min(.16 * lot.h, radius * lot.w * .58), industrial ? zinc : copper);
      wing(sideX, .23, gap * .57, .30, .35, .48, shed);
      break;
    }
    case 'side-gallery': {
      const columns = Math.max(3, Math.min(6, Math.round(lot.d / 5)));
      const outer = .5-gap*.13, inner = .5-gap*.98;
      for (const line of [inner, outer]) {
        for (let i = 0; i < columns; i++) {
          solid(line, -.31 + i*.65/(columns-1), .28/lot.w, .28/lot.d, podium, .40, industrial ? iron : ivory);
        }
        solid(line, .015, .33/lot.w, .70, .40, .42, wood);
      }
      solid((inner+outer)/2, .015, outer-inner+.024, .71, .42, .47, industrial ? zinc : roofing, [0,1,-.5,0]);
      solid(sideX, -.39, gap*.94, .16, podium, .55, wall);
      solid(sideX, -.39, gap*.96, .17, .55, .58, roofing);
      break;
    }
    case 'rear-hall': {
      wing(.02, backZ - rear * .08, .88, rear * .70, .78, 1.04, cross);
      solid(-.12, backZ + rear * .32, .48, rear * .12, podium, .47, civic || night ? glass : wall);
      if (industrial) solid(.29, backZ, .07, rear * .30, .78, 1.04, brick);
      break;
    }
    case 'stair-tower': {
      const breadth = gap * .83;
      wing(sideX, .24, breadth, .27, .92, 1.14, civic || night ? [.70, .70, 0, 0] : hip, night ? glass : roofing);
      solid(sideX, .24, breadth * 1.04, .28, .78, .82, industrial ? iron : ivory);
      // Short enclosed access range, with slit lights at the half-landings.
      wing(sideX, -.095, breadth*.80, .41, .40, .49, shed);
      for (let y = podium*lot.h+1.35; y < .90*lot.h-.65; y += 2.9) {
        solid(sideX, .375, Math.min(breadth*.5, 1.45/lot.w), .14/lot.d, y/lot.h,(y+.61)/lot.h,glass);
      }
      break;
    }
    case 'roof-garden': {
      solid(-.10, backZ, .72, rear * .83, podium, .41, wall);
      solid(-.10, backZ, .73, rear * .85, .41, .438, whiteTile);
      solid(-.23, backZ, .39, rear * .69, .438, .53, industrial ? concrete : grass);
      wing(.23, backZ - rear * .10, .32, rear * .53, .57, .72, shed, civic || night ? glass : roofing);
      for (const x of [-.35, -.22, -.09]) solid(x, backZ, .045, rear * .53, .52, .565, industrial ? zinc : whiteTile);
      break;
    }
    case 'twin-gables': {
      wing(sideX - gap * .035, -.25, gap * .87, .45, .56, .82, gable);
      wing(sideX + gap * .045, .195, gap * .68, .44, .41, .62, gable);
      break;
    }
  }
}
