import { BLUE_HOUR_BUSKER, CITY_LANDMARKS, ferryBoardingWindow } from '../city-content';
import type { CivilianRole } from '../civilian-cast';
import type { StreetDetail } from '../city-dressing';
import dialogue from '../pedestrian-dialogue.json';
import { clearFootSegment } from './foot-navigation';
import type { Vec2, WorldDefinition } from './types';

export type StreetActivity = 'talk' | 'queue' | 'pay' | 'serve' | 'browse' | 'sell' | 'play' | 'listen' | 'dance'
  | 'photograph' | 'applaud' | 'eat' | 'sit' | 'pass';
export interface StreetMark extends Vec2 { activity: StreetActivity; heading: number; dwell: number }
export interface StreetPost extends Vec2 {
  activity: StreetActivity; heading: number; role?: CivilianRole; speakerId?: string;
  circuit?: readonly StreetMark[]; start?: number; groupSeat?: number; groupSize?: number;
}

type Gathering = 'break' | 'line' | 'audience' | 'stalls';
type CastSlot = CivilianRole | readonly [CivilianRole, string];
type GatheringScript = readonly [Gathering, number, number, readonly CastSlot[]];
const voices = new Map(dialogue.map(line => [line.key, line.pedestrian]));

/** A recorded role belongs to this counter, workplace or social group, for every city seed. */
const gatherings: Record<string, GatheringScript> = {
  'rook-venn': ['break', -9, -10, ['mechanic', 'rigger', 'courier', ['stevedore', 'knuckles']]],
  'mercer-diner': ['break', 12, -3, ['server', 'regular', ['stevedore', 'sandwich'], 'cook', 'postie', 'shopper']],
  'ferry-terminal': ['line', 0, 0, ['ferryman', ['clerk', 'ferry'], 'student', 'courier', ['regular', 'bet'], 'shopper', 'nurse', 'stevedore']],
  'ship-repair': ['break', -8, -4, [['welder', 'boots'], 'rigger', 'mechanic', 'stevedore', 'courier', 'welder']],
  'low-ward-clinic': ['line', -9, -9, ['nurse', ['pensioner', 'dentist'], 'clerk', ['regular', 'bingo'], 'shopper']],
  'long-night-memorial': ['stalls', -9, -11, ['regular', 'pensioner', 'reporter', 'shopper']],
  'canal-market': ['stalls', 0, 0, [['fishmonger', 'melons'], 'cook', 'fishmonger', 'server', 'cook', 'fishmonger',
    ['shopper', 'groceries'], ['regular', 'coleslaw'], 'nurse', 'student', 'courier', 'cook',
    'postie', 'gardener', 'shopper', 'regular', 'student', 'shopper']],
  'sutter-court': ['break', -8, -7, ['student', 'postie', ['regular', 'rent'], ['pensioner', 'eggs'], ['shopper', 'laundry'], 'runner']],
  'union-garage': ['break', 10, -5, [['mechanic', 'starter'], ['welder', 'battery'], 'rigger', ['mechanic', 'muffler'], 'courier', 'postie']],
  'freight-exchange': ['line', -9, -4, ['clerk', ['courier', 'keys'], ['stevedore', 'carpet'], 'rigger', 'postie', ['courier', 'sock']]],
  scrapworks: ['break', -9, -4, [['welder', 'magnet'], ['mechanic', 'dog'], 'rigger', 'courier']],
  'civic-hall': ['line', 10, -8, [['clerk', 'mayor'], ['attorney', 'court'], ['reporter', 'witness'], 'postie', 'clerk', ['regular', 'elevator'], 'shopper']],
  'dispatch-archive': ['line', -10, -8, [['clerk', 'fax'], ['courier', 'bus'], ['reporter', 'quarter'], 'postie', 'attorney']],
  'vesper-radio': ['break', 9, -5, [['reporter', 'ticket'], 'musician', 'stagehand', 'collector']],
  'crown-headquarters': ['break', 10, -6, [['attorney', 'portrait'], ['clerk', 'sommelier'], 'courier', 'reporter']],
  'highwater-gardens': ['break', 9, -8, [['gardener', 'sprinkler'], ['pensioner', 'poodle'], 'runner', ['regular', 'affair'], ['shopper', 'pet-sitter']]],
  'title-office': ['line', -10, -7, ['attorney', ['clerk', 'will'], 'reporter', 'courier', ['regular', 'cake']]],
  'blackglass-palace': ['line', 4, -9, ['stagehand', 'dancer', ['collector', 'vampire'], 'musician', 'dancer', 'student', 'reporter', ['regular', 'cab']]],
  'blue-hour-arcade': ['audience', 0, 0, ['musician', 'collector', 'student', 'dancer', ['stagehand', 'band'], 'regular', 'musician']],
  'lantern-court': ['stalls', 0, 0, ['cook', 'server', 'cook', 'server', 'cook', 'server',
    'shopper', ['dancer', 'earring'], 'collector', 'student', ['regular', 'wallet'], 'shopper',
    'musician', 'dancer', 'collector', ['regular', 'toilet'], 'courier', 'student']],
};

function mark(x: number, z: number, heading: number, activity: StreetActivity, dwell = 0): StreetMark {
  return { x, z, heading, activity, dwell };
}
function clearCircuit(points: StreetMark[], world: WorldDefinition): StreetMark[] | undefined {
  return points.every((a, i) => clearFootSegment(a, points[(i + 1) % points.length], world, .66)) ? points : undefined;
}

/** Customers leave the service window by the side aisle. Each place in line is a separate mark. */
function serviceLine(x: number, z: number, customers: number, world: WorldDefinition) {
  const places = Array.from({ length: customers }, (_, i) =>
    mark(x + .18 * Math.sin(i * 4.1), z + 1.85 + i * 1.65, .08 * Math.sin(i), i ? 'queue' : 'pay', i ? .45 : 6.8));
  for (const side of [1, -1]) {
    const path = [places[0], mark(x + side * 3.3, z + 1.9, 0, 'pass'),
      mark(x + side * 3.8, places.at(-1)!.z + 2.6, 0, 'pass'), ...places.slice(1).reverse()];
    if (clearCircuit(path, world)) return path;
  }
}

/** Two independent shopping routes per counter use the aisle, turn toward the goods, then linger. */
function stallVisits(x: number, z: number, side: number, row: number, cohort: number, world: WorldDefinition) {
  const dz = [-17, 1, 19], toRow = (row + (cohort ? 2 : 1)) % 3;
  const near = x + side * (14.35 - cohort * .7), lane = x + side * (cohort ? 8.1 : 11.7);
  const beside = cohort ? 1.45 : -1.65, face = side * Math.PI / 2;
  return clearCircuit([
    mark(near, z + dz[row] + beside, face, 'browse', 6.2 + (row + cohort) * 1.3),
    mark(lane, z + dz[row] + beside, 0, 'pass'),
    mark(lane, z + dz[toRow] + beside + 1.05, 0, 'pass'),
    mark(near, z + dz[toRow] + beside + 1.05, face, 'browse', 5.4 + row * 1.7),
    mark(lane + side * 1.05, z + dz[toRow] + beside + 1.05, 0, 'pass'),
    mark(lane + side * 1.05, z + dz[row] + beside, 0, 'pass'),
  ], world);
}

export function streetPosts(world: WorldDefinition): StreetPost[] {
  const posts: StreetPost[] = [];
  const cast = (p: StreetPost, slot?: CastSlot) => {
    if (!clearFootSegment(p, p, world, .66)) return;
    const [role, key] = typeof slot === 'string' ? [slot] : slot ?? [];
    posts.push({ ...p, role, speakerId: key ? voices.get(key) : undefined });
  };
  for (const site of CITY_LANDMARKS) {
    const id = site.id === 'mercer-diner' ? 'mercer' : site.site === 'existing' ? site.id : 'city-' + site.id;
    const building = world.obstacles.find(o => o.id === id);
    if (!building) continue;
    const script = gatherings[site.id];
    if (!script) continue;
    const [scene, dx, dz, slots] = script;
    let x = site.position.x + dx, z = site.position.z + dz;
    if (site.site === 'terminal') {
      const sill = ferryBoardingWindow(building);
      x = sill.x; z = sill.z + 1.42;
    } else if (scene === 'audience') {
      x = site.block.x + BLUE_HOUR_BUSKER.x; z = site.block.z + BLUE_HOUR_BUSKER.z;
    }
    const line = scene === 'line' ? serviceLine(x, z, slots.length - 1, world) : undefined;
    slots.forEach((slot, i) => {
      if (scene === 'line') {
        if (!i) { cast(mark(x, z, Math.PI, 'serve'), slot); return; }
        const start = i === 1 ? 0 : slots.length + 2 - i;
        const place = line?.[start] ?? mark(x, z + 1.85 + (i - 1) * 1.65, 0, 'queue');
        cast({ ...place, circuit: line, start }, slot);
      } else if (scene === 'break') {
        const first = Math.floor(i / 3) * 3, size = Math.min(3, slots.length - first);
        const angle = (i - first) * Math.PI * 2 / size + .35;
        cast({ ...mark(x + first / 3 * 4.3 + Math.sin(angle) * 1.25, z - Math.cos(angle) * 1.25, angle + Math.PI, 'talk'),
          groupSeat: i - first, groupSize: size }, slot);
      } else if (scene === 'audience') {
        if (!i) { cast(mark(x, z, Math.PI, 'play'), slot); return; }
        const angle = (i / slots.length - .5) * 2.5, radius = 3.7 + (i % 2) * 1.2;
        cast(mark(x + Math.sin(angle) * radius, z + Math.cos(angle) * radius, -angle, 'listen'), slot);
      } else if (site.site === 'market' || site.site === 'night-market') {
        const side = i % 2 ? 1 : -1, row = Math.floor(i / 2) % 3;
        if (i < 6) {
          cast(mark(site.block.x + side * 15.95, site.block.z - 17 + row * 18, -side * Math.PI / 2, 'sell'), slot);
        } else {
          const circuit = stallVisits(site.block.x, site.block.z, side, row, Math.floor(i / 6) - 1, world);
          if (circuit) cast({ ...circuit[0], circuit, start: 0 }, slot);
        }
      } else {
        const angle = (i - (slots.length - 1) / 2) * .26;
        cast(mark(x + Math.sin(angle) * 6, z + Math.cos(angle) * 6, -.15 + angle, 'browse'), slot);
      }
    });
    if (site.id === 'blackglass-palace') {
      // These two marks frame the witness's unobstructed run to the Palace telephone.
      cast(mark(294, -575, Math.PI, 'serve'), ['stagehand', 'cover']);
      cast(mark(299, -575, -Math.PI / 2, 'listen'), ['dancer', 'bracelet']);
    }
  }
  if (world.obstacles.some(o => o.id === 'dock-office')) {
    cast(mark(-102, 89.6, 1.1, 'talk'), ['stevedore', 'thermos']);
    cast(mark(-100.4, 88.8, -2.0, 'talk'), ['rigger', 'seagull']);
    cast(mark(-93, 95, 1.4, 'listen'), ['regular', 'urn']);
  }
  for (const box of world.obstacles) {
    const item = box as Partial<StreetDetail>;
    if (item.detailKind !== 'bench' || item.yaw === undefined || item.seed === undefined || item.seed % 3 === 0) continue;
    const yaw = item.yaw, along = item.seed % 2 ? .62 : -.62;
    cast(mark(box.x + Math.cos(yaw) * along + Math.sin(yaw) * 1.12,
      box.z - Math.sin(yaw) * along + Math.cos(yaw) * 1.12, Math.PI - yaw, 'sit'));
  }
  return posts;
}
