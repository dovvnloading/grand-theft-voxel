import { CITY_LANDMARKS, HARBOR_STREET_FURNITURE, HARBOR_STREET_TREES, districtAt, type CityDistrictId } from '../city-content';
import { CAMPAIGN_LOCATIONS } from '../campaign-content';
import { clearIndexedRouteSegment, worldCollisionIndex } from '../navigation';
import { clearFootSegment } from './foot-navigation';
import { entersRoad } from './pedestrian-flow';
import { sidewalkDetour } from './sidewalk-detour';
import type { Vec2, WorldDefinition } from './types';

export interface CrowdRoute { a: Vec2; b: Vec2; length: number; heading?: number }
export interface WalkPlan { legs: CrowdRoute[]; slots: number; closed: boolean }

const spacing: Record<CityDistrictId, number> = {
  breakwater: 19, 'low-ward': 13, switchyard: 24, 'municipal-core': 16, 'crown-hill': 31, blackglass: 12,
};

function segment(a: Vec2, b: Vec2): CrowdRoute {
  return { a, b, length: Math.hypot(b.x - a.x, b.z - a.z), heading: Math.atan2(b.x - a.x, a.z - b.z) };
}

/** Opposing streams have their own lanes. A blocked frontage breaks a circuit
 * into walkable runs, so nobody turns a corner through a building. */
export function sidewalkPlans(world: WorldDefinition): WalkPlan[] {
  const { vertical: xs, horizontal: zs, width } = world.roads;
  const plans: WalkPlan[] = [];
  const harbor = world.obstacles.some(o => o.id === 'north-depot');
  const pickup = CAMPAIGN_LOCATIONS.freightPickup;
  const exclusions = harbor ? [
    // Leave the freight van's marked eastbound rollout and its loading apron clear.
    { left: pickup.x - 6, right: CAMPAIGN_LOCATIONS.partner.x, top: pickup.z - 3, bottom: pickup.z + 3 },
    // The Mercer staff pickup is also the M03 departure from the diner court.
    { left: CAMPAIGN_LOCATIONS.partnerDropoff.x, right: 83,
      top: CAMPAIGN_LOCATIONS.partnerDropoff.z - 5, bottom: CAMPAIGN_LOCATIONS.partnerDropoff.z + 5 },
    ...HARBOR_STREET_FURNITURE.map(([x, z]) => ({ left: x - 4.2, right: x + 2.2, top: z - 1.1, bottom: z + 1.1 })),
    ...HARBOR_STREET_TREES.map(([x, z]) => ({ left: x - 1, right: x + 1, top: z - 1, bottom: z + 1 })),
  ] : [];
  const buildings = worldCollisionIndex(world);
  const offAprons = (a: Vec2, b: Vec2) => !exclusions.some(r => Math.max(a.x, b.x) >= r.left
    && Math.min(a.x, b.x) <= r.right && Math.max(a.z, b.z) >= r.top && Math.min(a.z, b.z) <= r.bottom);
  // Keep the original population slots and seed ordering when a lamp needs a bypass.
  const walkable = ({a,b}: CrowdRoute) => offAprons(a,b) && clearIndexedRouteSegment(a,b,world,buildings,.65);
  const pavement = (a: Vec2, b: Vec2) => offAprons(a,b) && !entersRoad(a,b.x,b.z,world) && clearFootSegment(a,b,world,.65);

  function clearCorner(p: Vec2) {
    if (clearFootSegment(p,p,world,.65)) return p;
    for (const shift of [.35,.7,1.05,1.4]) {
      for (const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]) {
        const q = {x:p.x+dx*shift,z:p.z+dz*shift};
        if (!entersRoad(p,q.x,q.z,world) && pavement(q,q)) return q;
      }
    }
  }
  function add(legs: CrowdRoute[], closed: boolean, interval: number) {
    const length = legs.reduce((total, leg) => total + leg.length, 0);
    if (length < 6) return;
    const slots = Math.max(1, Math.round(length / interval));
    if (legs.every(({a,b}) => clearFootSegment(a,b,world,.65))) {
      plans.push({legs, slots, closed});
      return;
    }
    const runs: CrowdRoute[][] = [[]];
    const corners = [clearCorner(legs[0].a), ...legs.map(leg => clearCorner(leg.b))];
    for (let i=0; i<legs.length; i++) {
      const a=corners[i], b=corners[i+1];
      const path = a && b && (pavement(a,b) ? [b] : sidewalkDetour(a,b,pavement,legs[i].length+4));
      if (!a || !path) { runs.push([]); continue; }
      let from=a;
      for (const to of path) {
        if (from.x!==to.x || from.z!==to.z) runs[runs.length-1].push(segment(from,to));
        from=to;
      }
    }
    const circuitIntact = closed && runs.length === 1;
    if (closed && runs.length>1) runs[0]=[...runs.pop()!,...runs[0]];
    // If the entire width is blocked, turn at the last reachable part of the block.
    const corrected = runs.reduce((best, run) => {
      const size = run.reduce((n,leg) => n+leg.length,0);
      return size>best.size ? {legs:run,size} : best;
    }, {legs:[] as CrowdRoute[],size:0});
    if (corrected.size>=6) plans.push({legs:corrected.legs, slots, closed:circuitIntact});
  }
  for (let ix = 1; ix < xs.length; ix++) for (let iz = 1; iz < zs.length; iz++) {
    const x = (xs[ix - 1] + xs[ix]) / 2, z = (zs[iz - 1] + zs[iz]) / 2;
    const district = districtAt(x, z);
    const interval = district ? spacing[district.id] : 25;
    for (const inner of [false, true]) {
      const inset = width / 2 + (inner ? 4.35 : 2.98);
      const left = xs[ix - 1] + inset, right = xs[ix] - inset, top = zs[iz - 1] + inset, bottom = zs[iz] - inset;
      if (right - left < 6 || bottom - top < 6) continue;
      const corners = [{ x: left, z: top }, { x: right, z: top }, { x: right, z: bottom }, { x: left, z: bottom }];
      if (inner) corners.reverse();
      const legs: CrowdRoute[] = [];
      for (const [i, a] of corners.entries()) {
        const b = corners[(i + 1) % 4], leg = segment(a, b);
        if (walkable(leg)) { legs.push(leg); continue; }
        // Preserve both sides of a blocked entrance. One tree cannot empty a whole street.
        const pieces = Math.ceil(leg.length / 8);
        let from = a;
        for (let j = 1; j <= pieces; j++) {
          const to = { x: a.x + (b.x - a.x) * j / pieces, z: a.z + (b.z - a.z) * j / pieces };
          legs.push(segment(from, to)); from = to;
        }
      }
      const passable = legs.map(walkable);
      const breakAt = passable.indexOf(false);
      if (breakAt < 0) { add(legs, true, interval); continue; }
      let run: CrowdRoute[] = [];
      for (let offset = 1; offset <= legs.length; offset++) {
        const i = (breakAt + offset) % legs.length;
        if (passable[i]) run.push(legs[i]);
        else { add(run, false, interval); run = []; }
      }
    }
  }
  // The outside footway on each perimeter street has no enclosing block.
  function outer(roads: number[], cross: number[], horizontal: boolean) {
    if (!roads.length) return;
    for (const side of [-1, 1]) {
      const across = roads[side < 0 ? 0 : roads.length - 1] + side * (width / 2 + 3.1);
      const point = (along: number) => horizontal ? { x: along, z: across } : { x: across, z: along };
      for (let i = 1; i < cross.length; i++) {
        const a = point(cross[i - 1] + 13), b = point(cross[i] - 13);
        if (cross[i] - cross[i - 1] >= 32 && walkable(segment(a, b))) add([segment(a, b)], false, 14);
      }
    }
  }
  outer(zs, xs, true); outer(xs, zs, false);
  // Foot traffic also cuts through public destinations. Market aisles allow
  // people to browse a stall while others pass between the two rows.
  for (const site of CITY_LANDMARKS) {
    if (!world.obstacles.some(o => o.id === 'city-' + site.id)) continue;
    const circuit = (offsets: number[][], interval: number) => {
      const points = offsets.map(([x, z]) => ({ x: site.block.x + x, z: site.block.z + z }));
      const legs = points.map((a, i) => segment(a, points[(i + 1) % points.length]));
      if (legs.every(walkable)) add(legs, true, interval);
    };
    switch (site.site) {
      case 'market': case 'night-market':
        circuit([[-12, -14], [-5, -13], [-3, 4], [-8, 22], [-13, 19]], 5.2);
        circuit([[13, 20], [11, -14], [5, -12], [3, 9], [6, 21]], 5.9);
        break;
      case 'arcade':
        circuit([[-16, 10], [-9, 4], [9, 4], [17, 11], [8, 16], [-14, 15]], 8);
        break;
      case 'theater':
        circuit([[-18, 20], [-5, 16], [3, 19], [6, 25], [-16, 25]], 8);
        break;
      case 'terminal':
        circuit([[1, 6], [14, 7], [17, 23], [4, 24]], 9);
        break;
    }
  }
  return plans;
}
