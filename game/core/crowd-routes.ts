import { CITY_LANDMARKS, HARBOR_STREET_FURNITURE, HARBOR_STREET_TREES, districtAt, type CityDistrictId } from '../city-content';
import { CAMPAIGN_LOCATIONS } from '../campaign-content';
import type { CivilianRole } from '../civilian-cast';
import type { StreetDetail } from '../city-dressing';
import { clearFootSegment } from './foot-navigation';
import type { Vec2, WorldDefinition } from './types';

export interface CrowdRoute { a: Vec2; b: Vec2; length: number }
export type StreetActivity = 'talk' | 'queue' | 'browse' | 'play' | 'listen' | 'sit';
export interface StreetPost extends Vec2 { activity: StreetActivity; heading: number; role?: CivilianRole }
export interface WalkPlan { legs: CrowdRoute[]; slots: number; closed: boolean }

const spacing: Record<CityDistrictId, number> = {
  breakwater: 19, 'low-ward': 13, switchyard: 24, 'municipal-core': 16, 'crown-hill': 31, blackglass: 12,
};

function segment(a: Vec2, b: Vec2): CrowdRoute {
  return { a, b, length: Math.hypot(b.x - a.x, b.z - a.z) };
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
  const walkable = ({ a, b }: CrowdRoute) => !exclusions.some(r => Math.max(a.x, b.x) >= r.left
    && Math.min(a.x, b.x) <= r.right && Math.max(a.z, b.z) >= r.top && Math.min(a.z, b.z) <= r.bottom)
    && clearFootSegment(a, b, world, .65);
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
  'canal-market': ['stalls', -13, -8, ['fishmonger', 'shopper', 'regular', 'cook', 'courier', 'server', 'pensioner', 'shopper',
    'nurse', 'student', 'courier', 'cook', 'postie', 'gardener', 'shopper', 'regular', 'student', 'fishmonger']],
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
  'lantern-court': ['stalls', 12, -8, ['cook', 'server', 'shopper', 'dancer', 'collector', 'student', 'regular', 'shopper',
    'musician', 'dancer', 'collector', 'regular', 'courier', 'server', 'stagehand', 'clerk', 'shopper', 'student']],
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
      } else if (site.site === 'market' || site.site === 'night-market') {
        // Stalls face the centre aisle on both sides. A seller and two customers
        // share an awning, then the next cluster picks up at a different stall.
        const aisle = i % 2 ? 1 : -1, row = Math.floor(i / 2) % 3;
        const position = Math.floor(i / 6), along = [-2.7, .4, 2.8][position];
        cast(site.block.x + aisle * (15.7 - .42 * position), site.block.z - 17 + row * 18 + along + Math.sin(i * 2.7) * .4,
          aisle * (1.4 + .22 * Math.cos(i)), 'browse', role);
      } else {
        const angle = (i - (roles.length - 1) / 2) * .26;
        cast(x + Math.sin(angle) * 6, z + Math.cos(angle) * 6, -.15 + angle, 'browse', role);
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
