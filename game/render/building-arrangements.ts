import type { CityDistrictId } from '../city-content';
import type { BuildingLayout } from '../urban-plan';
import type { Lot, Part } from './building-parts';
import { brick, concrete, copper, cross, frontCut, gable, glass, grass, hip, iron, ivory, shed, slate, tar, tile,
  whiteTile, wood, zinc, type Surface } from './building-kit';
import { Finish, type RoofProfile } from './city-surfaces';

type Extension = Exclude<BuildingLayout, 'street-house'>;
// Fraction of the street frontage and depth occupied by the original building.
const mainHouse: Record<Extension, readonly [number, number]> = {
  'side-hall': [.64, 1], 'mews-court': [1, .64], 'corner-pavilion': [.68, .73], 'side-gallery': [.65, .94],
  'rear-hall': [1, .65], 'stair-tower': [.70, .89], 'roof-garden': [.90, .66], 'twin-gables': [.63, .89],
};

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
  const w = lot.w * (fractions[0] === 1 ? 1 : fractions[0] + variation);
  const d = lot.d * (fractions[1] === 1 ? 1 : fractions[1] - variation * .7);
  const dx = -(lot.w - w) * lot.side / 2, dz = (lot.d - d) / 2;
  const podium = .12 + (lot.seed >>> 9 & 7) * .007;
  lot.part(0, 0, lot.w, lot.d, 0, podium * lot.h, wall[0], wall[1]);
  lot.part(0, 0, lot.w - .10, lot.d - .10, podium * lot.h, podium * lot.h + .06, civic || night ? 0x96928a : 0x898577, Finish.terrace);

  const part: Part = (x, z, ...spec) => lot.part(x + dx, z + dz, ...spec);
  build({ ...lot, w, d, part,
    light: lot.light && ((x, z, ...spec) => lot.light!(x + dx, z + dz, ...spec)),
    letter: lot.letter && ((x, z, ...spec) => lot.letter!(x + dx, z + dz, ...spec)) });

  const gap = 1 - w / lot.w, rear = 1 - d / lot.d, sideX = .5 - gap / 2, backZ = -.5 + rear / 2;
  function solid(x: number, z: number, width: number, depth: number, low: number, high: number, skin: Surface, profile?: RoofProfile): void {
    lot.part(x * lot.w * lot.side, z * lot.d, width * lot.w, depth * lot.d, low * lot.h, high * lot.h, skin[0], skin[1], profile);
  }
  function wing(x: number, z: number, width: number, depth: number, eave: number, ridge: number, profile: RoofProfile = roofline, skin = roofing): void {
    solid(x, z, width, depth, podium, eave, wall);
    solid(x, z, width + .008, depth + .008, eave - .025, eave, industrial ? iron : ivory);
    solid(x, z, width + .012, depth + .012, eave, ridge, skin, profile);
  }
  function rotunda(x: number, z: number, width: number, depth: number, low: number, high: number, skin: Surface): void {
    solid(x, z, width, depth * .46, low, high, skin);
    for (const s of [-1, 1]) solid(x, z + s * depth * .365, width, depth * .27, low, high, skin, [.47, 1, 0, 0, s > 0 ? 'front' : 'back']);
  }
  switch (layout) {
    case 'side-hall': {
      wing(sideX - .012, -.12, gap * .93, .70, .56, .79, industrial ? gable : roofline);
      solid(sideX, -.12, gap * .24, .56, .78, .84, industrial ? glass : roofing);
      solid(sideX, .30, gap * .73, .17, podium, .37, wall, frontCut);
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
      solid(x, z, radius * .71, depth * .71, .86, 1.02, industrial ? zinc : copper, [.02, .02, 0, 0]);
      wing(sideX, .23, gap * .57, .30, .35, .48, shed);
      break;
    }
    case 'side-gallery': {
      const columns = Math.max(3, Math.min(6, Math.round(lot.d / 5)));
      for (let i = 0; i < columns; i++) {
        const z = -.32 + i * .64 / (columns - 1);
        solid(.5 - gap * .22, z, Math.max(.018, .26 / lot.w), .028, podium, .39, industrial ? iron : ivory);
      }
      solid(.5 - gap * .50, 0, gap * .72, .74, .39, .46, industrial ? zinc : civic || night ? glass : wood, shed);
      solid(sideX, -.39, gap * .85, .15, podium, .61, wall);
      solid(sideX, -.39, gap * .88, .16, .61, .65, roofing);
      break;
    }
    case 'rear-hall': {
      wing(.02, backZ - rear * .08, .88, rear * .70, .78, 1.04, cross);
      solid(-.12, backZ + rear * .32, .48, rear * .12, podium, .47, civic || night ? glass : wall);
      if (industrial) solid(.29, backZ, .07, rear * .38, .93, 1.13, brick);
      break;
    }
    case 'stair-tower': {
      const breadth = gap * .83;
      wing(sideX, .24, breadth, .27, .92, 1.14, civic || night ? [.70, .70, 0, 0] : hip, night ? glass : roofing);
      solid(sideX, .24, breadth * 1.04, .28, .78, .82, industrial ? iron : ivory);
      for (let i = 0; i < 3; i++) {
        const z = -.29 + i * .13, height = .28 + i * .10;
        solid(sideX, z, breadth * .72, .13, podium, height, wall);
        solid(sideX, z, breadth * .73, .13, height, height + .026, whiteTile);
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
      wing(sideX - gap * .035, -.28, gap * .87, .32, .56, .82, gable);
      wing(sideX + gap * .045, .18, gap * .68, .35, .41, .62, cross);
      solid(sideX - gap * .21, -.045, gap * .35, .19, .32, .41, industrial ? iron : wood);
      break;
    }
  }
}
