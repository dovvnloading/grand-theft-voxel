import { CITY_LANDMARKS, districtAt, type CityDistrictId } from '../city-content';
import type { CivilianRole } from '../civilian-cast';
import type { StreetDetail } from '../city-dressing';
import { clearFootSegment } from './foot-navigation';
import type { Vec2, WorldDefinition } from './types';

export interface CrowdRoute { a: Vec2; b: Vec2; length: number }
export type StreetActivity = 'talk' | 'queue' | 'browse' | 'play' | 'listen' | 'sit';
export interface StreetPost extends Vec2 { activity: StreetActivity; heading: number; role?: CivilianRole }
export interface WalkPlan { legs: CrowdRoute[]; slots: number; closed: boolean }

const spacing: Record<CityDistrictId, number> = {
  breakwater: 24, 'low-ward': 17, switchyard: 28, 'municipal-core': 20, 'crown-hill': 34, blackglass: 16,
};

function segment(a: Vec2, b: Vec2): CrowdRoute {
  return { a, b, length: Math.hypot(b.x - a.x, b.z - a.z) };
}

/** Opposing streams have their own lanes. A blocked frontage breaks a circuit
 * into walkable runs, so nobody turns a corner through a building. */
export function sidewalkPlans(world: WorldDefinition): WalkPlan[] {
  const { vertical: xs, horizontal: zs, width } = world.roads;
  const plans: WalkPlan[] = [];
  function add(legs: CrowdRoute[], closed: boolean, interval: number) {
    const length = legs.reduce((total, leg) => total + leg.length, 0);
    if (length >= 6) plans.push({ legs, slots: Math.max(1, Math.round(length / interval)), closed });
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
      const legs = corners.map((a, i) => segment(a, corners[(i + 1) % 4]));
      const passable = legs.map(leg => clearFootSegment(leg.a, leg.b, world, .65));
      const breakAt = passable.indexOf(false);
      if (breakAt < 0) { add(legs, true, interval); continue; }
      let run: CrowdRoute[] = [];
      for (let offset = 1; offset <= 4; offset++) {
        const i = (breakAt + offset) % 4;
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
        if (cross[i] - cross[i - 1] >= 32 && clearFootSegment(a, b, world, .65)) add([segment(a, b)], false, 16);
      }
    }
  }
  outer(zs, xs, true); outer(xs, zs, false);
  return plans;
}

type Gathering = 'break' | 'line' | 'audience' | 'stalls';
type GatheringScript = readonly [Gathering, number, number, readonly CivilianRole[]];
/** Local offsets from public landmark forecourts leave their central mission approach open. */
const gatherings: Record<string, GatheringScript> = {
  'rook-venn': ['break', -9, -10, ['mechanic', 'rigger', 'courier', 'stevedore']],
  'mercer-diner': ['break', 12, -3, ['server', 'regular', 'stevedore', 'cook', 'postie', 'shopper']],
  'ferry-terminal': ['line', -10, -5, ['ferryman', 'clerk', 'student', 'courier', 'regular', 'shopper', 'nurse', 'stevedore']],
  'ship-repair': ['break', -8, -4, ['welder', 'rigger', 'mechanic', 'stevedore', 'courier', 'welder']],
  'low-ward-clinic': ['line', -9, -9, ['nurse', 'pensioner', 'clerk', 'regular', 'shopper']],
  'long-night-memorial': ['stalls', -9, -11, ['regular', 'pensioner', 'reporter', 'shopper']],
  'canal-market': ['stalls', -13, -8, ['fishmonger', 'shopper', 'regular', 'cook', 'courier', 'server', 'pensioner', 'shopper']],
  'sutter-court': ['break', -8, -7, ['student', 'postie', 'regular', 'pensioner', 'shopper', 'runner']],
  'union-garage': ['break', 10, -5, ['mechanic', 'welder', 'rigger', 'mechanic', 'courier', 'postie']],
  'freight-exchange': ['line', -9, -4, ['clerk', 'courier', 'stevedore', 'rigger', 'postie', 'courier']],
  scrapworks: ['break', -9, -4, ['welder', 'mechanic', 'rigger', 'courier']],
  'civic-hall': ['line', 10, -8, ['clerk', 'attorney', 'reporter', 'postie', 'clerk', 'regular', 'shopper']],
  'dispatch-archive': ['line', -10, -8, ['clerk', 'courier', 'reporter', 'postie', 'attorney']],
  'vesper-radio': ['break', 9, -5, ['reporter', 'musician', 'stagehand', 'collector']],
  'crown-headquarters': ['break', 10, -6, ['attorney', 'clerk', 'courier', 'reporter']],
  'highwater-gardens': ['break', 9, -8, ['gardener', 'pensioner', 'runner', 'regular', 'shopper']],
  'title-office': ['line', -10, -7, ['attorney', 'clerk', 'reporter', 'courier', 'regular']],
  'blackglass-palace': ['line', 11, -9, ['stagehand', 'dancer', 'collector', 'musician', 'dancer', 'student', 'reporter', 'regular', 'dancer']],
  'blue-hour-arcade': ['audience', 10, -6, ['musician', 'collector', 'student', 'dancer', 'stagehand', 'regular', 'musician']],
  'lantern-court': ['stalls', 12, -8, ['cook', 'server', 'shopper', 'dancer', 'collector', 'student', 'regular', 'shopper']],
};

export function streetPosts(world: WorldDefinition): StreetPost[] {
  const posts: StreetPost[] = [];
  const cast = (x: number, z: number, heading: number, activity: StreetActivity, role?: CivilianRole) => {
    const post = { x, z, heading, activity, role };
    if (clearFootSegment(post, post, world, .66)) posts.push(post);
  };
  for (const site of CITY_LANDMARKS) {
    // Custom/test worlds can share city coordinates without sharing a venue.
    const buildingId = site.id === 'mercer-diner' ? 'mercer' : site.site === 'existing' ? site.id : 'city-' + site.id;
    if (!world.obstacles.some(o => o.id === buildingId)) continue;
    const script = gatherings[site.id];
    if (!script) continue;
    const [scene, dx, dz, roles] = script, x = site.position.x + dx, z = site.position.z + dz;
    roles.forEach((role, i) => {
      if (scene === 'line') {
        cast(x + .28 * Math.sin(i * 4.1), z + i * 1.5, i === 0 ? Math.PI : .13 * Math.sin(i), 'queue', role);
      } else if (scene === 'break') {
        // Triangles of co-workers, turned toward their own conversation.
        const angle = (i % 3) * Math.PI * 2 / 3 + .35;
        cast(x + Math.floor(i / 3) * 4.3 + Math.sin(angle) * 1.15, z - Math.cos(angle) * 1.15, angle + Math.PI, 'talk', role);
      } else if (scene === 'audience') {
        if (!i) cast(x, z, Math.PI, 'play', role);
        else {
          const angle = (i / roles.length - .5) * 2.5, radius = 3.4 + (i % 2) * .8;
          cast(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius, -angle, 'listen', role);
        }
      } else {
        cast(x + (i % 2) * 1.75, z + Math.floor(i / 2) * 2.35, dx < 0 ? -1.4 : 1.4, 'browse', role);
      }
    });
  }
  for (const box of world.obstacles) {
    const item = box as Partial<StreetDetail>;
    if (item.detailKind !== 'bench' || item.yaw === undefined || item.seed === undefined || item.seed % 3 === 0) continue;
    const yaw = item.yaw, along = item.seed % 2 ? .62 : -.62;
    // Simulation feet are at the clear front of the bench. The sitting pose
    // extends back onto its slats and stands here immediately on disturbance.
    cast(box.x + Math.cos(yaw) * along + Math.sin(yaw) * 1.12,
      box.z - Math.sin(yaw) * along + Math.cos(yaw) * 1.12, Math.PI - yaw, 'sit');
  }
  return posts;
}
