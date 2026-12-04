import { districtAt, type CityDistrictId } from '../city-content';
import { railwayAt } from '../rail-network';
import { drivewayAt, STREET_ENTRANCES, STREET_ROAD_EDGE, type StreetAxis } from '../street-plan';
import { addressSeed } from '../urban-plan';
import { WORLD } from '../world';
import { Finish, type FinishId } from './city-surfaces';
import type { CityBox } from './district-architecture';
import { streetDetailPlan, type StreetUtility } from './street-details';
import { ROAD_TOP } from './street-network';

interface Footprint { x: number; z: number; width: number; depth: number }
interface RoadRepair {
  axis: StreetAxis;
  road: number;
  along: number;
  /** Signed distance from the road centre. */
  across: number;
  width: number;
  length: number;
}

export interface StreetMaintenanceSummary {
  resurfacingBays: number;
  utilityCuts: number;
  loadingRepairs: number;
  pieces: number;
}

// Reinstatement mixes stay close to the existing carriageway values. A repair
// reads first through its connected outline and different aggregate response;
// it is not a bright district-colour decal across the traffic lane.
const mixes: Record<CityDistrictId, readonly [number, number]> = {
  breakwater: [0x354044, 0x43504e],
  'low-ward': [0x394143, 0x4c514e],
  switchyard: [0x343e40, 0x464c48],
  'municipal-core': [0x3a4649, 0x4c5554],
  'crown-hill': [0x3b4748, 0x515954],
  blackglass: [0x343d44, 0x474b53],
};
// The gutter begins .69 m inside the road edge. Leave another 3 cm between
// its concrete surface and the outermost asphalt reinstatement.
const REPAIR_EDGE = STREET_ROAD_EDGE - .72;

const footprint = (site: RoadRepair): Footprint => ({
  x: site.axis === 'x' ? site.along : site.road + site.across,
  z: site.axis === 'z' ? site.along : site.road + site.across,
  width: site.axis === 'x' ? site.length : site.width,
  depth: site.axis === 'z' ? site.length : site.width,
});
const overlaps = (a: Footprint, b: Footprint, gap = 0) =>
  Math.abs(a.x - b.x) < (a.width + b.width) / 2 + gap
  && Math.abs(a.z - b.z) < (a.depth + b.depth) / 2 + gap;

/** Maintenance has a reason to be here: a buried service or the loaded edge
 * of a working entrance. Nothing is placed in an unrelated random road bay.
 * These millimetre-thin inlays share the existing non-shadow city batches. */
export function buildStreetMaintenance(box: CityBox): StreetMaintenanceSummary {
  const summary: StreetMaintenanceSummary = { resurfacingBays: 0, utilityCuts: 0, loadingRepairs: 0, pieces: 0 };
  const utilities = streetDetailPlan(WORLD, (x, z, margin) => railwayAt(x, z, margin) || drivewayAt(x, z, margin));
  const reserved = new Map<StreetUtility, Footprint>([
    ...utilities.covers.map(item => [item, { x: item.x, z: item.z, width: 2.45, depth: 2.45 }] as const),
    ...utilities.drains.map(item => [item, { x: item.x, z: item.z,
      width: item.sideways ? 2.24 : 1.24, depth: item.sideways ? 1.24 : 2.24 }] as const),
  ]);
  const occupied: Footprint[] = [];

  function clear(site: RoadRepair, connectedCover?: StreetUtility): boolean {
    const area = footprint(site), { bounds, roads } = WORLD;
    if (area.x - area.width / 2 < bounds.minX + .2 || area.x + area.width / 2 > bounds.maxX - .2
      || area.z - area.depth / 2 < bounds.minZ + .2 || area.z + area.depth / 2 > bounds.maxZ - .2) return false;
    // Keep both centre-line paint and the physical gutter clear. Crossings and
    // stop lines extend beyond the junction itself, so reserve their full run.
    if (Math.abs(site.across) - site.width / 2 < .7
      || Math.abs(site.across) + site.width / 2 > REPAIR_EDGE + .000001) return false;
    const crossings = site.axis === 'x' ? roads.vertical : roads.horizontal;
    if (crossings.some(crossing => Math.abs(site.along - crossing) < 16.4 + site.length / 2)) return false;
    if (railwayAt(area.x, area.z, Math.hypot(area.width, area.depth) / 2 + .12)) return false;
    for (const sx of [-1, 0, 1]) for (const sz of [-1, 0, 1]) {
      if (drivewayAt(area.x + sx * area.width / 2, area.z + sz * area.depth / 2, .12)) return false;
    }
    for (const [utility, bounds] of reserved) if (utility !== connectedCover && overlaps(area, bounds, .16)) return false;
    return !occupied.some(other => overlaps(area, other, .35));
  }

  function part(site: RoadRepair, along: number, across: number, length: number, width: number,
    low: number, high: number, color: number, finish: FinishId): void {
    const area = footprint({ ...site, along: site.along + along, across: site.across + across, width, length });
    box(color, area.x, (low + high) / 2, area.z, area.width, high - low, area.depth, 0, 0, finish);
    summary.pieces++;
  }

  function repair(site: RoadRepair, color: number): void {
    // The dark cut remains exposed by 4 cm around compacted fill. Different
    // heights avoid coplanar surfaces; even the highest layer is below paint.
    part(site, 0, 0, site.length, site.width, ROAD_TOP + .001, ROAD_TOP + .006, 0x2d383b, Finish.tarPatch);
    part(site, 0, 0, site.length - .08, site.width - .08,
      ROAD_TOP + .006, ROAD_TOP + .009, color, Finish.tarPatch);
  }

  // A loaded road ages in lane-sized work areas, not just isolated tiny scars.
  // These selective reinstatements are anchored to working entrances and fit
  // wholly between crossings. Covers, inlets and the drainage channel retain
  // their own space. The broad silhouette remains readable while driving.
  for (const entrance of STREET_ENTRANCES) {
    if (entrance.pedestrian) continue;
    const seed = addressSeed(`resurfaced-loading-bay/${entrance.id}`);
    const across = entrance.road + entrance.side * 4.08;
    const district = districtAt(entrance.axis === 'x' ? entrance.along : across,
      entrance.axis === 'z' ? entrance.along : across)?.id;
    if (!district) continue;
    const working = district === 'breakwater' || district === 'switchyard';
    if (seed % (working ? 5 : district === 'crown-hill' ? 17 : 11) !== 0) continue;
    const site: RoadRepair = { axis: entrance.axis, road: entrance.road,
      along: entrance.along + ((seed >>> 7) % 3 - 1) * 2.1,
      across: entrance.side * 4.08, width: 3.62,
      length: 12.5 + ((seed >>> 10) % 6) * 1.5 };
    if (!clear(site)) continue;
    repair(site, mixes[district][0]);
    // The older end of the same intervention has a different mix, joined by
    // a narrow saw cut. All of it remains inside the original bounded repair.
    const end = seed & 32 ? 1 : -1, oldLength = 1.3 + ((seed >>> 15) % 3) * .55;
    const joint = end * (site.length / 2 - oldLength - .10);
    part(site, end * (site.length / 2 - oldLength / 2 - .08), 0,
      oldLength, site.width - .16, ROAD_TOP + .009, ROAD_TOP + .011, mixes[district][1], Finish.asphalt);
    part(site, joint, 0, .055, site.width - .12,
      ROAD_TOP + .011, ROAD_TOP + .012, 0x293335, Finish.tarPatch);
    occupied.push(footprint(site)); summary.resurfacingBays++;
  }

  for (const cover of utilities.covers) {
    const district = districtAt(cover.x, cover.z)?.id;
    if (!district) continue;
    const seed = addressSeed(`buried-service/${cover.x}/${cover.z}`);
    const kept = district === 'crown-hill' || district === 'municipal-core';
    if (seed % (kept ? 4 : 2) !== 0) continue;
    const axis: StreetAxis = cover.sideways ? 'x' : 'z';
    const across = axis === 'x' ? cover.z : cover.x;
    const roads = axis === 'x' ? WORLD.roads.horizontal : WORLD.roads.vertical;
    const road = roads.reduce((nearest, candidate) => Math.abs(candidate - across) < Math.abs(nearest - across) ? candidate : nearest);
    const side = Math.sign(across - road);
    // Join the existing access-cover reinstatement to its service run, ending
    // before the drainage channel. A cover is retained when a run cannot fit.
    const inside = Math.abs(across - road) + 1.10, outside = REPAIR_EDGE;
    if (outside - inside < .8) continue;
    const site: RoadRepair = { axis, road, along: axis === 'x' ? cover.x : cover.z,
      across: side * (inside + outside) / 2, width: outside - inside,
      length: .78 + ((seed >>> 8) % 4) * .10 };
    if (!clear(site, cover)) continue;
    repair(site, mixes[district][0]);
    // A short second cut records an older branch of this same service. It
    // stays inside the main reinstatement instead of spawning another motif.
    if (!kept && (seed & 16)) part(site, site.length * .19, side * site.width * .14,
      .035, site.width * .52, ROAD_TOP + .009, ROAD_TOP + .011, 0x303a3a, Finish.tarPatch);
    occupied.push(footprint(site)); summary.utilityCuts++;
  }

  for (const entrance of STREET_ENTRANCES) {
    if (entrance.pedestrian) continue;
    const seed = addressSeed(`loaded-road-edge/${entrance.id}`);
    const across = entrance.road + entrance.side * (STREET_ROAD_EDGE - 2);
    const district = districtAt(entrance.axis === 'x' ? entrance.along : across,
      entrance.axis === 'z' ? entrance.along : across)?.id;
    if (!district) continue;
    const working = district === 'breakwater' || district === 'switchyard';
    // Heavy entrances get occasional resurfacing. The civic and garden
    // streets are mostly intact, rather than uniformly dilapidated.
    const spacing = working ? 3 : district === 'crown-hill' ? 9 : 5;
    if (seed % spacing !== 0) continue;
    const site: RoadRepair = { axis: entrance.axis, road: entrance.road,
      along: entrance.along + ((seed >>> 6) % 3 - 1) * Math.min(.75, entrance.width * .12),
      across: entrance.side * (STREET_ROAD_EDGE - 2), width: 2.15 + ((seed >>> 10) % 3) * .12,
      length: Math.min(entrance.width * .65, 3.4 + ((seed >>> 13) % 5) * .45) };
    if (!clear(site)) continue;
    repair(site, mixes[district][seed & 1]);
    // A shorter older strip of repair at one saw-cut end has a different
    // mix. The joint is deliberate and remains contained by the same patch.
    const end = seed & 32 ? 1 : -1;
    part(site, end * (site.length / 2 - .33), 0, .48, site.width - .16,
      ROAD_TOP + .009, ROAD_TOP + .011, mixes[district][1], Finish.asphalt);
    if (working) {
      // Truck tyres scrub across the road towards the actual loading mouth.
      // These are low-contrast surface rubs, never a freestanding obstacle.
      for (const track of [-.62, .62]) part(site, track, entrance.side * .05, .22, site.width * .88,
        ROAD_TOP + .011, ROAD_TOP + .014, 0x3e4542, Finish.grime);
    }
    occupied.push(footprint(site)); summary.loadingRepairs++;
  }
  return summary;
}
