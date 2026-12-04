import { STREET_DETAIL_DIMENSIONS, type StreetDetail } from '../city-dressing';
import type { CityDistrictId } from '../city-content';
import { railwayAt } from '../rail-network';
import { drivewayAt } from '../street-plan';
import { addressSeed } from '../urban-plan';
import { CITY_BLOCKS, WORLD } from '../world';
import { Finish, type FinishId, type RoofProfile } from './city-surfaces';
import type { CityBox } from './district-architecture';

type Family = 'cafe' | 'planter' | 'bicycle' | 'market';
export interface StreetContextSummary { sites: number; pieces: number; byFamily: Record<Family, number> }
// The court slab is centered at .01 with height .12; the street sidewalk is higher.
const COURT_TOP = .07, iron = 0x38433f, paper = 0xbfb49a, twine = 0xc3b28c;
const cloth: Record<CityDistrictId, number> = {
  breakwater: 0x68756a, 'low-ward': 0x8b6252, switchyard: 0x687c78,
  'municipal-core': 0x778b7c, 'crown-hill': 0xaca389, blackglass: 0x806270,
};
type Part = (u: number, v: number, w: number, d: number, low: number, high: number,
  color: number, finish?: FinishId, angle?: number, profile?: RoofProfile) => void;

/** Four daily-use compositions attached to existing furniture. Raised pieces
 * stay inside its collider; shallow traces reject other solids and routes. */
export function buildStreetContext(box: CityBox, details: readonly StreetDetail[]): StreetContextSummary {
  const summary: StreetContextSummary = { sites: 0, pieces: 0, byFamily: { cafe: 0, planter: 0, bicycle: 0, market: 0 } };
  const blocks = new Map(CITY_BLOCKS.map(block => [block.id, block]));
  for (const item of details) {
    const family: Family | undefined = item.detailKind === 'cafe-table' || item.detailKind === 'parasol-table'
      ? 'cafe' : item.detailKind === 'planter' ? 'planter' : item.detailKind === 'bicycle' ? 'bicycle'
        : item.detailKind === 'market-crates' ? 'market' : undefined;
    if (!family) continue;
    const block = blocks.get(item.blockId);
    if (!block || block.landmarkId || block.width < 50 || block.depth < 50) continue;
    const seed = addressSeed(item.id + '/daily-use');
    if (seed % (family === 'bicycle' ? 5 : 4) === 0) continue;
    const garden = block.districtId === 'crown-hill' && addressSeed(block.id) % 4 !== 0;
    const [width, depth] = STREET_DETAIL_DIMENSIONS[item.detailKind];
    const cs = Math.cos(item.yaw), sn = Math.sin(item.yaw), start = summary.pieces;
    const p: Part = (u, v, w, d, low, high, color, finish = Finish.paint, angle = 0, profile) => {
      const c = Math.abs(Math.cos(angle)), s = Math.abs(Math.sin(angle));
      if (Math.abs(u) + (c * w + s * d) / 2 > width / 2 + .0001
        || Math.abs(v) + (s * w + c * d) / 2 > depth / 2 + .0001) return;
      box(color, item.x + cs * u + sn * v, (low + high) / 2, item.z - sn * u + cs * v,
        w, high - low, d, 0, item.yaw + angle, finish, profile);
      summary.pieces++;
    };
    const ground = (u: number, v: number, w: number, d: number, color: number,
      angle = 0, finish: FinishId = Finish.grime, layer = 0): void => {
      if (garden) return;
      const yaw = item.yaw + angle, c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw));
      const x = item.x + cs * u + sn * v, z = item.z - sn * u + cs * v;
      const bw = c * w + s * d, bd = s * w + c * d, radius = Math.hypot(bw, bd) / 2;
      if (drivewayAt(x, z, radius) || railwayAt(x, z, radius)
        || WORLD.obstacles.some(other => other.id !== item.id
          && Math.abs(x - other.x) < (bw + other.width) / 2 + .025
          && Math.abs(z - other.z) < (bd + other.depth) / 2 + .025)) return;
      box(color, x, COURT_TOP + .0015 + layer * .0015, z, w, .002, d, 0, yaw, finish);
      summary.pieces++;
    };
    if (family === 'cafe') {
      const hand = seed & 1 ? 1 : -1;
      // Paired traces lead back to chair feet; existing tabletop dressing stays intact.
      for (const side of [-1, 1]) for (const foot of [-1, 1]) {
        ground(side * .91, foot * .35, .38, .12 + ((seed >>> 5) % 3) * .035, 0x666258, side * .075);
        ground(side * .77, foot * .39, .16, .055, 0x8b8372, side * .075, Finish.grime, 1);
      }
      // A cardigan folds over the actual .995 m chair back; both faces meet the fold.
      if ((seed >>> 8) % 3 !== 0) {
        const color = cloth[item.districtId];
        p(hand * 1.14, .04, .11, .34, .994, 1.011, color);
        p(hand * 1.187, .04, .016, .34, .66, 1.003, color);
        p(hand * 1.091, .04, .017, .32, .80, 1.003, color);
        p(hand * 1.196, -.07, .004, .035, .69, .98, 0x69695f);
        p(hand * 1.196, .15, .004, .025, .73, .97, 0x69695f);
      }
      if (!garden && (seed >>> 10) % 3 === 0) {
        p(.10, .76, .25, .20, COURT_TOP + .001, COURT_TOP + .007, paper);
        p(.13, .78, .17, .16, COURT_TOP + .007, COURT_TOP + .023, 0xd0c5ab,
          Finish.paint, 0, [.38, .90, -.31, 0]);
      }
    } else if (family === 'planter') {
      // Drip line follows the exposed front edge of the actual soil bed.
      p(0, .32, 2.51, .045, .779, .815, iron);
      for (const u of [-.94, -.03, .89]) {
        p(u, .24, .035, .18, .779, .806, iron);
        p(u, .32, .085, .07, .802, .831, 0x6c7767);
      }
      const hand = seed & 1 ? 1 : -1;
      p(hand * 1.25, .33, .035, .035, .765, 1.063, 0x8d9278);
      p(hand * 1.25, .344, .21, .025, .976, 1.105, 0xbdb799);
      p(hand * 1.25, .361, .21, .008, 1.072, 1.105, cloth[item.districtId]);
      p(hand * 1.25, .361, .13, .008, 1.025, 1.038, 0x626e5b);
      p(hand * 1.27, .361, .09, .008, .998, 1.009, 0x626e5b);
      ground(hand * .94, .66, .80, .31, 0x6a6654, hand * .09);
      ground(hand * 1.14, .79, .34, .15, 0x807660, -hand * .20);
      if (!garden && seed % 3 === 0) {
        ground(hand * .73, .80, .18, .08, 0x8b815d, .52, Finish.paint, 1);
        ground(hand * 1.23, .69, .12, .07, 0x7e815b, -.34, Finish.paint, 1);
      }
    } else if (family === 'bicycle') {
      // The U-lock closes around the seat tube/top rail within the .65 m footprint.
      for (const side of [-1, 1]) p(-.34 + side * .14, .10, .035, .045, .57, .79, 0x777e74, Finish.castIron);
      p(-.34, .06, .31, .12, .765, .80, 0x777e74, Finish.castIron);
      p(-.34, .10, .34, .075, .55, .61, cloth[item.districtId]);
      p(-.23, .142, .035, .012, .567, .591, 0xbbb496, Finish.castIron);
      p(.61, 0, .078, .089, .63, .70, seed & 2 ? 0xa99876 : 0x6b8579);
      ground(-.63, 0, .34, .12, 0x535a53);
      ground(.63, 0, .29, .12, 0x535a53);
      if (item.districtId !== 'crown-hill' && seed % 3 === 1) ground(-.31, .11, .56, .16, 0x48544a, .04);
    } else {
      // Bound produce packing rests in the open notch between existing crates.
      const card = item.districtId === 'breakwater' ? 0xa18b69 : 0xb2a078;
      p(.015, .48, .62, .37, COURT_TOP + .001, COURT_TOP + .019, card);
      p(.025, .48, .57, .33, COURT_TOP + .019, COURT_TOP + .031, 0xbaab87);
      p(.025, .48, .038, .35, COURT_TOP + .031, COURT_TOP + .038, twine);
      p(.025, .48, .59, .029, COURT_TOP + .031, COURT_TOP + .038, twine);
      p(-.18, .46, .11, .27, COURT_TOP + .031, COURT_TOP + .056, card,
        Finish.paint, 0, [.20, 1, -.35, 0]);
      for (const u of [-1.13, .51]) ground(u, .55, .13, .51, 0x706a55, -.04);
      if (seed & 2) p(-.34, .69, .26, .045, COURT_TOP + .001, COURT_TOP + .014, 0x9a7d58,
        Finish.weatherboard, -.21);
    }
    if (summary.pieces > start) { summary.sites++; summary.byFamily[family]++; }
  }
  return summary;
}
