import { railwayCrossingHeadTop, railwayCrossings, RAIL_CROSSING_PANEL_HALF_WIDTH } from '../rail-network';
import { drivewayAt, STREET_CURB_EDGE, STREET_PAVEMENT_EDGE, STREET_ROAD_EDGE } from '../street-plan';
import { blockLanes } from '../urban-plan';
import { CITY_BLOCKS, WORLD } from '../world';
import { CURB_TOP, ROAD_TOP, SIDEWALK_TOP } from './street-network';

const LANDING_TOP = .075, crossings = railwayCrossings(WORLD.roads);
const courts = CITY_BLOCKS.filter(block => !(block.x === -200 && block.z === 40)).map(block => ({
  ...block,
  lanes: block.width < 50 || block.depth < 50 ? [] : blockLanes(block).map(lane => ({ ...lane,
    top: (lane.depth === block.depth ? .078 : block.landmarkId ? .08 : .084) + .0175,
  })),
}));

/** The supporting street slabs used by civic props and service boots. These
 * are the same curb cuts, corner ramps and court lanes drawn by createCity;
 * pavement is above the simulation's two-dimensional ground plane. */
export function streetWorkGroundHeight(x: number, z: number): number {
  let dx = Infinity, dz = Infinity;
  for (const road of WORLD.roads.vertical) dx = Math.min(dx, Math.abs(x - road));
  for (const road of WORLD.roads.horizontal) dz = Math.min(dz, Math.abs(z - road));
  const edge = Math.min(dx, dz), junction = Math.max(dx, dz);
  for (const crossing of crossings) {
    const across = Math.abs(crossing.axis === 'x' ? x - crossing.x : z - crossing.z);
    const along = Math.abs(crossing.axis === 'x' ? z - crossing.z : x - crossing.x);
    if (across > STREET_PAVEMENT_EDGE || along > 4) continue;
    const head = railwayCrossingHeadTop(across <= STREET_ROAD_EDGE ? across
      : STREET_ROAD_EDGE + Math.floor((across - STREET_ROAD_EDGE) / .5) * .5 + .25, WORLD.roads.width);
    if (along <= RAIL_CROSSING_PANEL_HALF_WIDTH) return head;
    if (across >= STREET_ROAD_EDGE) return head + (SIDEWALK_TOP - head)
      * (along - RAIL_CROSSING_PANEL_HALF_WIDTH) / (4 - RAIL_CROSSING_PANEL_HALF_WIDTH);
  }
  if (edge < STREET_ROAD_EDGE) return ROAD_TOP;
  if (edge < STREET_PAVEMENT_EDGE) {
    if (drivewayAt(x, z)) return ROAD_TOP + (.102 - ROAD_TOP)
      * (edge - STREET_ROAD_EDGE) / (STREET_PAVEMENT_EDGE - STREET_ROAD_EDGE);
    if (edge < STREET_CURB_EDGE) return junction >= 8.4 && junction <= 12 ? LANDING_TOP : CURB_TOP;
    return junction < 12 ? LANDING_TOP : junction < 13.5
      ? LANDING_TOP + (SIDEWALK_TOP - LANDING_TOP) * (junction - 12) / 1.5 : SIDEWALK_TOP;
  }
  let top = z > WORLD.bounds.maxZ - 25 ? .025 : -.01;
  if (Math.abs(Math.abs(x) - 40) < 32 && Math.abs(Math.abs(z) - 40) < 32) top = .07;
  if (Math.abs(x + 43) < 29 && Math.abs(z - 43) < 26.5) top = .12;
  if (Math.abs(x - 49) < 22.5 && Math.abs(z + 46) < 11.5) top = Math.max(top, .115);
  for (const court of courts) {
    if (Math.abs(x - court.x) > (court.width + 3) / 2 || Math.abs(z - court.z) > (court.depth + 3) / 2) continue;
    top = Math.max(top, .07);
    for (const lane of court.lanes) if (Math.abs(x - lane.x) <= lane.width / 2 && Math.abs(z - lane.z) <= lane.depth / 2)
      top = Math.max(top, lane.top);
  }
  return top;
}
