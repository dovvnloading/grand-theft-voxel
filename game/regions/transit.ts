import { COUNTY_ROADS } from '../bellwether';
import type { Vec2 } from '../core/types';
import { at, upper, type RegionId } from './atlas';
import { GATEWAYS } from './world';

interface BusService {
  id: string;
  model: string;
  region: RegionId;
  speed: number;
  lane: number;
  points: Vec2[];
  stops: { curb: Vec2; seconds: number }[];
  firstApproach: { landmark: Vec2; leadIn: number };
}
const same = (a: Vec2, b: Vec2) => a.x === b.x && a.z === b.z;
const roads = [...COUNTY_ROADS, ...upper.roads, ...GATEWAYS.map(g => g.road)];
function stretch(name: string, from: Vec2, to: Vec2): Vec2[] {
  const nodes = roads.find(road => road.name === name)!.nodes;
  const first = nodes.findIndex(p => same(p, from)), last = nodes.findIndex(p => same(p, to));
  if (first < 0 || last < 0) throw Error('Bus route lost a junction on ' + name);
  return first <= last ? nodes.slice(first, last + 1) : nodes.slice(last, first + 1).reverse();
}
function join(...sections: Vec2[][]) {
  const points = sections.flat().filter((p, i, all) => i === 0 || !same(p, all[i - 1]));
  if (same(points[0], points[points.length - 1])) points.pop();
  return points;
}
export const WORKS_CURB = at(377, -980);
const company = at(1379, -1060), school = at(1495, -1632), crossing = at(1394, -772);
const exchange = at(1384, -727), northBank = at(1394, -848), fork = at(1440, -984);
const ridgeWest = at(1200, -1180), pasture = at(1290, -1510);
// On the outward trip the county bus serves the inhabited row and the school gates.
// It returns along the east ridge, then runs a loop south of the creek to change banks again.
const schoolRun = join(
  stretch('Cut Creek Bridge', exchange, northBank),
  stretch('Cut Creek Road', northBank, at(1440, -1060)),
  stretch('Company Row', at(1440, -1060), ridgeWest),
  stretch('Ridge Road', ridgeWest, pasture),
  stretch('School Bus Road', pasture, at(1514, -1644)),
  stretch('School gate turnout', at(1514, -1644), at(1496, -1606)),
  stretch('School Bus Road', at(1496, -1606), at(1390, -1460)),
  stretch('Ridge Road', at(1390, -1460), fork),
  stretch('Cut Creek Road', fork, northBank),
  stretch('Cut Creek Bridge', northBank, at(1394, -727)),
  stretch('Ridge Lane', at(1422, -726), at(1560, -625)),
  stretch('Foresters Lane', at(1560, -625), at(1470, -532)),
  stretch('Mill Road', at(1470, -532), at(1186, -481)),
  stretch('Fen track', at(1186, -481), at(1208, -661)),
  stretch('Ridge Lane', at(1208, -661), exchange),
);
export const UPPER_HAUL_LOOP = join(
  stretch('Clay Haul Road', at(1320, -1180), at(1060, -1370)),
  stretch('Ridge Road', at(1060, -1370), at(1320, -1180)),
);
export const BUS_SERVICES: readonly BusService[] = [
  { id: 'north-works', model: 'intercity-coach', region: 'northbank', speed: 8, lane: 2.45,
    points: [at(286,-980), WORKS_CURB, at(400,-980), at(552,-980), at(552,-1194), at(286,-1194)],
    stops: [{ curb: WORKS_CURB, seconds: 8 }], firstApproach: { landmark: WORKS_CURB, leadIn: 18 } },
  { id: 'upper-school', model: 'bellwether-school-bus', region: 'upper', speed: 7.2, lane: 1.43,
    points: schoolRun, stops: [{ curb: company, seconds: 5 }, { curb: school, seconds: 8 }],
    firstApproach: { landmark: crossing, leadIn: 6 } },
];
