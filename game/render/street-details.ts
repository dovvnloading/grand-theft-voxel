import { CITY_DISTRICTS, type CityDistrictId } from '../city-content';
import { WORLD, type WorldDefinition } from '../world';
import { streetDrains } from '../street-plan';
import { addressSeed } from '../urban-plan';
import { Finish, type FinishId } from './city-surfaces';
import type { CityBox } from './district-architecture';

type StreetWorld = Pick<WorldDefinition, 'bounds' | 'roads'>;
type Exclusion = (x: number, z: number, margin: number) => boolean;
type StreetLabel = (text: string, x: number, y: number, z: number, width: number, height: number,
  color: string, background: string, flat?: boolean) => void;

export interface StreetUtility {
  x: number;
  z: number;
  /** The long edge follows the gutter; covers keep the same local orientation. */
  sideways: boolean;
}

export interface DistrictBlade {
  x: number;
  z: number;
  district: CityDistrictId;
}

/** Existing lamp columns carry the signs. Nothing new occupies the walking strip. */
const DISTRICT_BLADES: readonly DistrictBlade[] = [
  { x: -311.5, z: -111, district: 'breakwater' },
  { x: 168.5, z: 22, district: 'breakwater' },
  { x: -311.4, z: -217, district: 'low-ward' },
  { x: 8.6, z: -377, district: 'low-ward' },
  { x: 248.6, z: -217, district: 'switchyard' },
  { x: 488.6, z: -377, district: 'switchyard' },
  { x: -311.4, z: -457, district: 'municipal-core' },
  { x: 8.6, z: -537, district: 'municipal-core' },
  { x: -311.4, z: -617, district: 'crown-hill' },
  { x: 8.6, z: -697, district: 'crown-hill' },
  { x: 248.6, z: -457, district: 'blackglass' },
  { x: 488.6, z: -697, district: 'blackglass' },
];

/** Utilities follow the street plan, not the building RNG or world population. */
export function streetDetailPlan(world: StreetWorld = WORLD, excluded: Exclusion = () => false): {
  drains: StreetUtility[]; covers: StreetUtility[]; blades: DistrictBlade[];
} {
  // Drain placement lives in the street plan so tyre audio shares it.
  const drains: StreetUtility[] = streetDrains(world, excluded).map(drain => ({ ...drain })), covers: StreetUtility[] = [];
  const { vertical, horizontal } = world.roads;
  const inside = (x: number, z: number, radius: number) => x - radius > world.bounds.minX
    && x + radius < world.bounds.maxX && z - radius > world.bounds.minZ && z + radius < world.bounds.maxZ;

  function coversAlong(lanes: number[], junctions: number[], sideways: boolean): void {
    for (let lane = 0; lane < lanes.length; lane++) for (let bay = 0; bay < junctions.length - 1; bay++) {
      if ((lane + bay + Number(sideways)) % 3 !== 0 || junctions[bay + 1] - junctions[bay] < 50) continue;
      const shift = (lane + bay) % 2 ? 7 : -7;
      const along = (junctions[bay] + junctions[bay + 1]) / 2 + shift;
      const across = lanes[lane] + ((lane + bay) % 2 ? 2.55 : -2.55);
      const x = sideways ? along : across, z = sideways ? across : along;
      if (inside(x, z, 1.25) && !excluded(x, z, 1.25)) covers.push({ x, z, sideways });
    }
  }
  coversAlong(vertical, horizontal, false);
  coversAlong(horizontal, vertical, true);
  const blades = DISTRICT_BLADES.filter(blade => inside(blade.x, blade.z, 4.5)
    && !excluded(blade.x + 1.8, blade.z, 2.8));
  return { drains, covers, blades };
}

/** Shallow, batched details give the streets working infrastructure without raising obstacles. */
export function buildStreetDetails(box: CityBox, label: StreetLabel, excluded: Exclusion = () => false): void {
  const plan = streetDetailPlan(WORLD, excluded);
  for (const item of plan.drains) {
    const at = (dx: number, dz: number, w: number, d: number, y: number, h: number, color: number,
      finish: FinishId = Finish.castIron) => {
      box(color, item.x + (item.sideways ? dz : dx), y, item.z + (item.sideways ? -dx : dz),
        item.sideways ? d : w, h, item.sideways ? w : d, 0, 0, finish);
    };
    // A recessed black well remains visible between the cast bars; a narrow
    // masonry collar meets the asphalt. Mortar, iron and the dark well have
    // different material response; the well stays below the casting's rim.
    at(0, 0, 1.02, 2.02, .057, .014, 0x7c8173, Finish.curb);
    // A solid frame box would bury the lowered well. Four perimeter strips
    // leave a real opening between the bars while retaining the same footprint.
    for (const side of [-1, 1]) {
      at(side * .385, 0, .09, 1.82, .069, .024, 0x56605a);
      at(0, side * .8575, .68, .105, .069, .024, 0x56605a);
    }
    at(0, 0, .68, 1.61, .069, .010, 0x172321, Finish.paint);
    for (let rib = 0; rib < 6; rib++) at(0, -.66 + rib * .264, .70, .105, .080, .012, 0x67716a);
    at(0, 0, .075, 1.55, .080, .012, 0x59675e);
    // Captive corner fasteners and worn end rails sit inside the existing
    // one-metre receiver. Their broad frame matters before the tiny hardware.
    for (const end of [-1, 1]) {
      at(0, end * .84, .69, .045, .083, .006, 0x7c8070);
      for (const side of [-1, 1]) at(side * .37, end * .74, .075, .085, .084, .008, 0x8b8c79);
    }
  }

  for (const item of plan.covers) {
    // The repaired rectangle is irregular at one edge, but the cover is a
    // crisp eight-sided iron casting, sized like a real access hatch.
    box(0x3a4140, item.x, .057, item.z, 2.24, .016, 2.24, 0, 0, Finish.tarPatch);
    box(0x484d44, item.x + 1.02, .059, item.z + .11, .15, .016, 1.73, 0, 0, Finish.tarPatch);
    function octagon(size: number, y: number, height: number, color: number): void {
      box(color, item.x, y, item.z, size, height, size * .46, 0, 0, Finish.castIron);
      for (const side of [-1, 1]) box(color, item.x, y, item.z + side * size * .365,
        size, height, size * .27, 0, 0, Finish.castIron, [.46, 1, 0, 0, side > 0 ? 'front' : 'back']);
    }
    octagon(1.38, .068, .02, 0x6b7670);
    octagon(1.16, .076, .014, 0x334847);
    for (const side of [-1, 1]) {
      box(0x758177, item.x + side * .31, .083, item.z, .055, .008, .75, 0, 0, Finish.castIron);
      box(0x53665e, item.x, .083, item.z + side * .27, .88, .008, .045, 0, 0, Finish.castIron);
      box(0x142d2d, item.x + side * .42, .084, item.z, .09, .008, .18);
    }
    // A few retained survey ticks suggest a completed service job. Most covers
    // keep a quiet collar, and the marks never spill beyond the existing cut.
    if (addressSeed(`cover/${item.x}/${item.z}`) % 5 === 0) for (const side of [-1, 1]) {
      box(0xbaa875, item.x + side * .86, .068, item.z + .83, .23, .006, .045, 0, 0, Finish.roadPaint);
      box(0xbaa875, item.x + side * .95, .068, item.z + .75, .045, .006, .20, 0, 0, Finish.roadPaint);
    }
  }

  for (const blade of plan.blades) {
    const district = CITY_DISTRICTS.find(item => item.id === blade.district)!;
    const width = blade.district === 'municipal-core' ? 4.75 : 4.10;
    const center = blade.x + width / 2 - .38;
    const enamel = blade.district === 'blackglass' ? 0x3d3a4b : blade.district === 'switchyard' ? 0x4c483a : 0x294c49;
    const background = '#' + enamel.toString(16).padStart(6, '0');
    // Both clamps touch the existing lamp shaft. The plate, bracket and its
    // lettering share a face; nothing hangs unsupported above the pavement.
    for (const y of [3.52, 4.03]) box(0x839087, blade.x, y, blade.z, .31, .14, .31, 0, 0, Finish.steel);
    box(0x526b65, center, 3.54, blade.z, width, .14, .16, 0, 0, Finish.steel);
    box(0xa7ae96, center, 3.95, blade.z + .03, width, .79, .18, 0, 0, Finish.steel);
    box(enamel, center, 3.95, blade.z + .13, width - .13, .64, .04);
    box(district.color, center, 4.265, blade.z + .16, width - .19, .045, .045);
    label(district.name.toUpperCase(), center, 3.94, blade.z + .157,
      width - .30, .57, '#e4dfc5', background, false);
  }
}
