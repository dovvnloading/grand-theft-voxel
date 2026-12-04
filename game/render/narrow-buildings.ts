import type { CityDistrictId } from '../city-content';
import type { BuildingLayout } from '../urban-plan';
import type { Lot } from './building-parts';
import { BuildingKit, brick, iron, slate, tar, zinc, type Surface } from './building-kit';
import { Finish, type RoofProfile } from './city-surfaces';
import { sawtoothRoof } from './roof-sections';

// The section follows the building's use. Presses need north light; a sail
// loft needs a full attic; a bathhouse exhausts steam through its monitor.
const sections = {
  'print-shop': 'northlight', washhouse: 'monitor', 'market-arcade': 'barrel',
  'boat-loft': 'gambrel', 'boarding-house': 'gambrel', 'court-tenement': 'parapet',
} as const;
export function hasNarrowSection(form: Lot['form']): form is keyof typeof sections {
  return Object.hasOwn(sections, form);
}

/** Build one street range and its lower return in metres. The two share an end
 * wall. Even the narrowest press room has a usable roof span and service wing. */
export function buildNarrowRange(lot: Lot, form: keyof typeof sections, district: CityDistrictId, layout: BuildingLayout): void {
  const kit = new BuildingKit(lot, district), { w, d, h, seed } = lot;
  const industrial = district === 'switchyard' || district === 'breakwater';
  const section = sections[form];
  const sideways = w > d, length = Math.max(w, d), span = Math.min(w, d);
  // u crosses the ridge, v follows it towards the public end of a deep parcel.
  const direction = sideways ? lot.side : 1, yaw = sideways ? direction * Math.PI / 2 : 0;
  const part = (u: number, v: number, width: number, depth: number, low: number, high: number, material: Surface, profile?: RoofProfile) =>
    lot.part(sideways ? direction * v : u, sideways ? -direction * u : v, width, depth, low, high, ...material, profile, 0, yaw);
  const base = h * kit.base;
  const share = .38 + ((seed >>> 9) % 44) / 100;
  const mainLength = length * share, endLength = length - mainLength;
  const mainV = (length - mainLength) / 2, endV = -mainLength / 2;
  const wall = industrial && section !== 'gambrel' ? brick : kit.wall;
  const width = span * (.74 + ((seed >>> 20) % 25) / 100), roof = industrial || section === 'northlight' ? zinc : kit.roof;
  const ridgeRise = Math.min(width * (section === 'gambrel' ? .42 : .30), 3.8);
  const eave = Math.max(base + 2.7, h - (section === 'parapet' ? .45 : ridgeRise));
  part(0, mainV, width, mainLength, base, eave, wall);
  const roofWidth = width + .28, roofLength = mainLength + .24;
  const cap: Surface = [0x8c8371, Finish.paint];
  part(0, mainV, roofWidth, roofLength, eave - .18, eave, cap);
  if (section === 'northlight') {
    sawtoothRoof(lot.part, sideways ? direction * mainV : 0, sideways ? 0 : mainV,
      sideways ? roofLength : roofWidth, sideways ? roofWidth : roofLength, eave, 2.6, lot.north ?? 'back', roof);
  } else if (section === 'parapet') {
    part(0, mainV, width, mainLength, eave, eave + .12, tar);
    for (const s of [-1, 1]) {
      part(s * (width - .22) / 2, mainV, .22, mainLength, eave + .12, eave + .54, wall);
      part(s * (width - .22) / 2, mainV, .32, mainLength + .14, eave + .54, eave + .64, cap);
      part(0, mainV + s * (mainLength - .22) / 2, width - .44, .22, eave + .12, eave + .54, wall);
      part(0, mainV + s * (mainLength - .22) / 2, width - .32, .31, eave + .54, eave + .64, cap);
    }
    // A brick stair head at the party wall gives access to the membrane.
    const stairWidth = Math.min(3.25, width * .38), stairLength = Math.min(4.9, mainLength * .45);
    const u = lot.side * (width / 2 - stairWidth / 2 - .46), v = mainV - (mainLength - stairLength) / 2 + .44;
    part(u, v, stairWidth, stairLength, eave + .12, eave + 2.54, wall);
    part(u, v, stairWidth + .22, stairLength + .20, eave + 2.54, eave + 2.91, zinc, [0, 1, -.5, 0]);
    part(u, v + stairLength / 2, 1.08, .15, eave + .13, eave + 2.26, iron);
    // This is a membrane repair; the street reinstatement finish uses aggregate.
    part(-u, mainV + mainLength * .19, width * .26, mainLength * .23, eave + .12, eave + .15, [0x42494a, Finish.roof]);
  } else {
    const tiers = section === 'barrel' ? [[1, .90, 0, .42], [.90, .63, .42, .80], [.63, .25, .80, .97], [.25, .015, .97, 1]]
      : section === 'gambrel' ? [[1, .64, 0, .72], [.64, 0, .72, 1]] : [[1, section === 'monitor' ? .29 : 0, 0, 1]];
    for (const [bottom, top, low, high] of tiers) {
      part(0, mainV, roofWidth * bottom, roofLength, eave + ridgeRise * low, eave + ridgeRise * high,
        section === 'barrel' ? zinc : roof, [top / bottom, 1, 0, 0]);
    }
    const ridge = eave + ridgeRise;
    if (section === 'monitor') {
      const monitor = roofWidth * .28, run = mainLength * .72;
      part(0, mainV, monitor, run, ridge, ridge + 1.05, [0x68888a, Finish.skylight]);
      for (let v = -run / 2 + .22; v < run / 2; v += 2.15) part(0, mainV + v, monitor + .08, .11, ridge, ridge + 1.05, iron);
      part(0, mainV, monitor + .30, run + .25, ridge + 1.05, ridge + 1.50, zinc, [0, 1, 0, 0]);
    } else part(0, mainV, .24, roofLength, eave + ridgeRise - .12, eave + ridgeRise + .06, roof);
  }
  // The lean-to falls away from the high wall. Flashing runs along the seam.
  const annexWidth = width * (.56 + ((seed >>> 18) % 34) / 100), annexU = lot.side * (width - annexWidth) / 2;
  const endStoreys = layout === 'rear-hall' || layout === 'stair-tower' ? 2 : 1;
  const high = Math.min(eave - .45, base + 2.35 + 2.9 * (endStoreys - 1));
  const low = high - Math.min(.95, (high - base) * .28);
  part(annexU, endV, annexWidth, endLength, base, low, wall);
  part(annexU, endV, annexWidth + .20, endLength, low, high, zinc, [1, 0, 0, .5]);
  part(annexU, endV + endLength / 2, annexWidth + .22, .23, high - .08, high + .19, iron);
  if (section === 'gambrel' || section === 'monitor') {
    // Build from the wall plate so the flue penetrates the pitch at any width.
    const stackTop = eave + ridgeRise * .76 + .90, u = width * .28 * lot.side, v = mainV + mainLength * .20;
    part(u, v, .82, 1.12, eave - .12, stackTop, brick);
    part(u, v, 1.03, 1.34, stackTop, stackTop + .19, cap);
    for (const s of [-1, 1]) {
      part(u, v + s * .27, .34, .40, stackTop + .19, stackTop + .58, [0x985d42, Finish.tile]);
      part(u, v + s * .27, .20, .25, stackTop + .58, stackTop + .60, iron);
    }
  }
  if (lot.form === 'boat-loft') {
    // A full-height loft door and hoist hood open above the lower sail store.
    const hoist = Math.min(4.5, width * .64), v = mainV - mainLength / 2 + .16;
    part(0, v, hoist, Math.min(4, mainLength * .44), eave - .30, eave + ridgeRise + 1.22, kit.wall);
    part(0, v, hoist + .26, Math.min(4, mainLength * .44) + .40, eave + ridgeRise + 1.22, eave + ridgeRise + 2.27, zinc, [0, 1, 0, 0]);
    const face = v - Math.min(4, mainLength * .44) / 2;
    part(0, face, hoist * .71, .19, eave + .15, eave + ridgeRise + .84, [0x6e6250, Finish.weatherboard]);
    part(0, face - .58, .24, 1.36, eave + ridgeRise + .84, eave + ridgeRise + 1.09, iron);
  }
  kit.entry(sideways ? mainV / length : 0, .55, industrial ? 'loading' : 'shop', industrial ? iron : slate);
}
