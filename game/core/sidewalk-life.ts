import { countyDuty } from './county-residents';
import { districtAt, type CityDistrictId } from '../city-content';
import type { StreetDetail } from '../city-dressing';
import { HARBOR_PHONE } from '../content';
import { worldCollisionIndex } from '../navigation';
import { noticeFleeingNeighbor } from './crowd-alarm';
import { clearFootSegment } from './foot-navigation';
import { CLUBGOER, DOORMAN } from './palace-witness';
import { encounterCast } from './street-encounters';
import { sceneHolds } from './samaritan';
import { hearsAt, streetLineOfSight } from './street-senses';
import type { CrowdPedestrian } from './crowd';
import type { GameState, Vec2, WorldDefinition } from './types';

type Pose = 'walk' | 'talk' | 'listen' | 'read' | 'work' | 'rest' | 'kneel' | 'beckon';
export interface SidewalkActivity {
  kind: 'company' | 'stroll' | 'frontage' | 'attend';
  at: Vec2;
  look: Vec2;
  started: number;
  until: number;
  pose: Pose;
  settled: Pose;
  subject?: string;
  generation?: number;
}
interface Neighborhood {
  crowd: CrowdPedestrian[];
  people: Map<string, CrowdPedestrian>;
  neighbors: [CrowdPedestrian, CrowdPedestrian][];
  time: number;
  next: number;
  hornHeld: boolean;
  hornAfter: number;
}
const neighborhoods = new WeakMap<GameState, Neighborhood>();
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const stillStanding = (p: CrowdPedestrian) => p.health > 0 && (p.mode === 'walk' || p.mode === 'idle');
const occupied = (p: CrowdPedestrian) => !!(p.encounter?.covered || p.encounter?.fighting || p.encounter?.touches);
const belongsToPalace = (p: CrowdPedestrian) => p.id === CLUBGOER || p.id === DOORMAN;

/** Keep the original cast on their marks. Some unnamed residents now share a walk to work with a regular. */
export function placeNeighborhoodRegulars(crowd: CrowdPedestrian[], w: WorldDefinition) {
  if (!worldCollisionIndex(w).byId.has('rook-venn')) return;
  const district = new Map(crowd.map(p => [p, districtAt(p.x, p.z)?.id]));
  const singles = crowd.filter(p => !p.post);
  const move = (p: CrowdPedestrian, route: CrowdPedestrian['route'], along: number, direction: 1 | -1) => {
    const t = along / route.length;
    p.x = route.a.x + (route.b.x - route.a.x) * t; p.z = route.a.z + (route.b.z - route.a.z) * t;
    p.itinerary = { legs: [route], slots: 1, closed: false }; p.leg = 0;
    p.route = route; p.progress = along; p.direction = direction;
    p.heading = Math.atan2((route.b.x - route.a.x) * direction, (route.a.z - route.b.z) * direction);
    p.previous = { x: p.x, z: p.z, heading: p.heading }; p.panicFrom = { x: p.x, z: p.z };
  };
  const pair = (a: CrowdPedestrian, b: CrowdPedestrian) => { a.friend = b.id; b.friend = a.id; };
  const parallelWalk = (route: CrowdPedestrian['route']) => {
    for (const side of [-1, 1]) {
      const dx = (route.a.z - route.b.z) / route.length * side * 1.15, dz = (route.b.x - route.a.x) / route.length * side * 1.15;
      const a = {x:route.a.x + dx, z:route.a.z + dz}, b = {x:route.b.x + dx, z:route.b.z + dz};
      if (clearFootSegment(a, b, w, .65)) return {a, b, length:route.length};
    }
  };
  const harbor = singles.filter(p => district.get(p) === 'breakwater').sort((a, b) => gap(a, HARBOR_PHONE) - gap(b, HARBOR_PHONE));
  const a = { x: HARBOR_PHONE.x, z: HARBOR_PHONE.z + 3.8 }, b = { x: a.x, z: a.z + 8.5 };
  if (harbor.length >= 2 && clearFootSegment(a, b, w, .65)) {
    const route = { a, b, length: 8.5 };
    const adjacent = parallelWalk(route);
    if (adjacent) { move(harbor[0], route, 2, 1); move(harbor[1], adjacent, 5.2, -1); pair(harbor[0], harbor[1]); }
  }
  // Give the recorded regulars ties to people already working or waiting at their venue.
  const stationed = crowd.filter(p => p.post && !belongsToPalace(p));
  for (const host of stationed) {
    if (!encounterCast.has(host.id) || host.friend) continue;
    let nearest: CrowdPedestrian | undefined, best = 8;
    for (const other of stationed) {
      if (other === host || other.friend) continue;
      const distance = gap(host, other);
      if (distance < best) { nearest = other; best = distance; }
    }
    if (nearest) pair(host, nearest);
  }
  // A walking pair shares a clear strip in each district. Work shifts and the original
  // harbor conversation keep their own marks, even when the city seed changes.
  const pairedDistricts = new Set<CityDistrictId>();
  if (harbor[0]?.friend) pairedDistricts.add('breakwater');
  for (const host of singles) {
    const home = district.get(host);
    if (!home || pairedDistricts.has(home) || host.friend || host.route.length < 16) continue;
    const adjacent = parallelWalk(host.route);
    if (!adjacent) continue;
    const guest = singles.find(p => p !== host && !p.friend && district.get(p) === home && gap(host, p) < 18);
    if (!guest) continue;
    const along = host.progress < host.route.length / 2 ? host.progress + 3.4 : host.progress - 3.4;
    move(guest, adjacent, along, along > host.progress ? -1 : 1);
    pair(host, guest); pairedDistricts.add(home);
  }
}

function startCompany(a: CrowdPedestrian, b: CrowdPedestrian, time: number, reunion = false) {
  const d = Math.max(.01, gap(a, b)), dx = (b.x - a.x) / d, dz = (b.z - a.z) / d;
  const middle = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 };
  const until = time + (reunion ? 3.5 + d * .48 : 7.2) + Math.abs(Math.sin(a.phase + b.phase)) * 2.8;
  for (const [p, other, side] of [[a, b, -1], [b, a, 1]] as const) {
    p.activity = { kind: 'company', at: {x: middle.x + dx * side * .93, z: middle.z + dz * side * .93},
      look: {x: other.x, z: other.z}, started: time, until, subject: other.id, generation: other.generation, pose: 'walk', settled: 'listen' };
    p.routineAfter = until + 19 + p.phase * 2;
    if (reunion) p.missingFriend = false;
  }
}

function walkTogether(a: CrowdPedestrian, b: CrowdPedestrian, time: number, w: WorldDefinition) {
  if (gap(a.route.a, b.route.a) > 1.5 || gap(a.route.b, b.route.b) > 1.5 || b.activity?.kind !== 'company' || !stillStanding(b) || occupied(b)) return false;
  const route = a.route, dx = (route.b.x - route.a.x) / route.length, dz = (route.b.z - route.a.z) / route.length;
  const progress = ((a.x + b.x) / 2 - route.a.x) * dx + ((a.z + b.z) / 2 - route.a.z) * dz;
  const direction = progress < route.length / 2 ? 1 : -1;
  const along = Math.min(route.length - .3, Math.max(.3, progress + direction * 8));
  const spots = [a, b].map(p => ({p, at: {x: p.route.a.x + dx * along, z: p.route.a.z + dz * along}}));
  if (spots.some(({p, at}) => !clearFootSegment(p, at, w))) return false;
  const pace = Math.max(.15, Math.min(a.walkSpeed, b.walkSpeed));
  const until = time + Math.max(...spots.map(({p, at}) => gap(p, at))) / pace + 1.2;
  for (const {p, at} of spots) {
    p.direction = direction;
    Object.assign(p.activity!, {kind: 'stroll', at, started: time, until, pose: 'walk'});
    p.routineAfter = until + 15 + p.phase * 2;
  }
  return true;
}

const frontagePoses: Partial<Record<StreetDetail['detailKind'], Pose>> = {
  noticeboard: 'read', 'market-crates': 'work', 'cable-spool': 'work', 'work-stock': 'work', bicycle: 'work',
  bench: 'rest', 'cafe-table': 'rest', 'parasol-table': 'rest',
};
function visitFrontage(p: CrowdPedestrian, s: GameState, w: WorldDefinition, time: number, local: CrowdPedestrian[]) {
  const furniture = worldCollisionIndex(w).query(p.x - 15, p.z - 15, p.x + 15, p.z + 15)
    .filter((box): box is StreetDetail => 'detailKind' in box && !!frontagePoses[box.detailKind as StreetDetail['detailKind']])
    .sort((a, b) => gap(p, a) - gap(p, b));
  for (const f of furniture) {
    if (local.some(other => other.activity?.subject === f.id)) continue;
    const dx = p.x - f.x, dz = p.z - f.z;
    const alongX = Math.abs(dx) / f.width > Math.abs(dz) / f.depth;
    const at = alongX ? { x: f.x + Math.sign(dx) * (f.width / 2 + .83), z: f.z } :
      { x: f.x, z: f.z + Math.sign(dz) * (f.depth / 2 + .83) };
    if (!clearFootSegment(p, at, w) || !streetLineOfSight(s, p, at, w) || crossesRoad(p, at, w)) continue;
    const until = time + gap(p, at) / p.walkSpeed + 4.4 + p.phase * .45;
    p.activity = { kind: 'frontage', subject: f.id, at, look: {x:f.x, z:f.z}, pose: 'walk',
      settled: frontagePoses[f.detailKind]!, started: time, until };
    p.routineAfter = until + 28 + p.phase;
    return;
  }
  p.routineAfter = time + 4 + p.phase;
}
function crossesRoad(a: Vec2, b: Vec2, w: WorldDefinition): boolean {
  return w.roads.vertical.some(x => (a.x - x) * (b.x - x) < 0) ||
    w.roads.horizontal.some(z => (a.z - z) * (b.z - z) < 0);
}

/** Social decisions run twice a second in earshot of the player. All movement and interruptions still run at the physics rate. */
export function thinkNeighborhood(s: GameState, w: WorldDefinition, dt: number, horn: boolean): Neighborhood {
  let block = neighborhoods.get(s);
  if (!block || block.crowd !== s.crowd || block.people.size !== s.crowd.length) {
    block = { crowd: s.crowd, people: new Map(s.crowd.map(p => [p.id, p])), neighbors: [], time: s.time, next: 0, hornHeld:false, hornAfter:0 };
    neighborhoods.set(s, block);
  }
  block.time += dt;
  if (horn && !block.hornHeld && block.time >= block.hornAfter) {
    const car = s.vehicles.find(v => v.id === s.player.vehicleId);
    if (car && car.speed < 4) {
      const listeners = s.crowd.filter(p => stillStanding(p) && !occupied(p) && !belongsToPalace(p) && hearsAt(p, car, 19, w))
        .sort((a,b) => gap(a,car) - gap(b,car));
      let waved = false;
      for (const p of listeners) {
        const wave: boolean = !waved && streetLineOfSight(s, p, car, w);
        p.glance = { at:{x:car.x,z:car.z}, until:block.time + (wave ? 1.6 : .85), wave };
        if (wave) waved = true;
      }
      block.hornAfter = block.time + 4;
    }
  }
  block.hornHeld = horn;
  if (block.time < block.next) return block;
  const now = block.time;
  block.next = now + .48;
  const radius = 92, cellSize = 13, width = Math.ceil(radius * 2 / cellSize) + 2;
  const local = s.crowd.filter(p => Math.abs(p.x - s.player.x) < radius && Math.abs(p.z - s.player.z) < radius);
  const cell = (p: CrowdPedestrian) => Math.floor((p.x - s.player.x + radius) / cellSize)
    + width * Math.floor((p.z - s.player.z + radius) / cellSize);
  const cells = new Map<number, CrowdPedestrian[]>();
  for (const p of local) {
    const key = cell(p), list = cells.get(key);
    if (list) list.push(p); else cells.set(key, [p]);
  }
  block.neighbors.length = 0;
  for (const p of local) {
    const neighbors: CrowdPedestrian[] = [], key = cell(p);
    for (let row = -1; row <= 1; row++) for (let col = -1; col <= 1; col++) {
      const bucket = cells.get(key + row * width + col);
      if (!bucket) continue;
      for (const other of bucket) {
        if (other === p) continue;
        const distance = (other.x - p.x) ** 2 + (other.z - p.z) ** 2;
        if (distance < cellSize ** 2) neighbors.push(other);
        if (distance < 36 && other.id > p.id) block.neighbors.push([p, other]);
      }
    }
    if (!stillStanding(p) || occupied(p) || belongsToPalace(p) || sceneHolds(s,p)) continue;
    const witness = neighbors.find(other => other.mode === 'panic' && other.alarm?.evidence !== 'neighbor' && other.alarm && other.alarm.age > .45 && other.alarm.age < 2.8);
    if (witness) noticeFleeingNeighbor(p, witness, s, w);
    if (p.mode === 'panic') continue;
    // Venue staff and customers keep their place. They can still witness danger and react to Mara.
    if (p.post) {
      const friend = p.friend && block.people.get(p.friend);
      if (p.missingFriend && p.mode === 'idle' && friend && friend.post && friend.mode === 'idle'
        && gap(p, friend) < 9 && !occupied(friend) && streetLineOfSight(s, p, friend, w)) {
        p.glance = { at: {x: friend.x, z: friend.z}, until: now + 1.6, wave: true };
        friend.glance = { at: {x: p.x, z: p.z}, until: now + 1.6, wave: false };
        p.missingFriend = friend.missingFriend = false;
      }
      continue;
    }
    const patient = neighbors.find(other => (other.mode === 'dead' || other.mode === 'downed' || other.health < 65 && other.mode !== 'panic') &&
      other.id + '/' + other.generation !== p.checkedOn && streetLineOfSight(s, p, other, w));
    if (patient && p.activity?.kind !== 'attend' && !local.some(other => other.activity?.kind === 'attend' && other.activity.subject === patient.id)) {
      const d = Math.max(.01, gap(p, patient));
      const at = {x: patient.x + (p.x - patient.x) / d * 1.15, z: patient.z + (p.z - patient.z) / d * 1.15};
      if (clearFootSegment(p, at, w) && !crossesRoad(p, at, w)) {
        p.activity = { kind: 'attend', subject: patient.id, generation: patient.generation, at, look: {x:patient.x, z:patient.z},
          pose: 'walk', settled: 'kneel', started: now, until: now + 6 + d / 2.4 };
        p.routineAfter = p.activity.until + 10;
        continue;
      }
    }
    const friend = p.friend && block.people.get(p.friend);
    if (p.missingFriend && !p.activity && friend && !friend.post && !friend.activity && stillStanding(friend) && !occupied(friend) &&
      gap(p, friend) < 14 && !crossesRoad(p, friend, w) && clearFootSegment(p, friend, w) && streetLineOfSight(s, p, friend, w)) {
      startCompany(p, friend, now, true); continue;
    }
    if (p.activity || now < (p.routineAfter ?? 0)) continue;
    if (p.id.startsWith('county-') && countyDuty(p, s, w, now)) continue;
    const company = neighbors.filter(other => !other.post && !sceneHolds(s,other) && (!other.friend || other.friend === p.id) && (!p.friend || p.friend === other.id) && stillStanding(other) && !occupied(other) &&
      !other.activity && now >= (other.routineAfter ?? 0) && gap(p, other) < (other.id === p.friend ? 8 : 3.8) &&
      !crossesRoad(p, other, w) && clearFootSegment(p, other, w) && streetLineOfSight(s, p, other, w))
      .sort((a, b) => Number(b.id === p.friend) - Number(a.id === p.friend) || gap(p, a) - gap(p, b))[0];
    if (company) startCompany(p, company, now);
    else visitFrontage(p, s, w, now, local);
  }
  return block;
}

/** Resolve close bodies together after their steps so the first pedestrian in the list has no priority. */
export function giveElbowRoom(block: Neighborhood, dt: number, move: (p: CrowdPedestrian, dx: number, dz: number) => boolean) {
  // A newly visited block can contain bodies already touching. Limit the
  // total correction per resident, even when surrounded on several sides.
  let spent: Map<CrowdPedestrian,number> | undefined;
  const separate=(p:CrowdPedestrian,x:number,z:number,amount:number)=>{
    if (p.post) return;
    const used=spent?.get(p) ?? 0;
    const step=Math.min(amount,Math.max(0,dt*2.4-used));
    if (step<=0) return;
    const heading=p.heading, moving=p.moving;
    if (move(p,x*step,z*step)) {
      spent ??= new Map();
      spent.set(p,used+step);
    }
    p.heading=heading; p.moving=moving;
  };
  for (const [a, b] of block.neighbors) {
    const d = gap(a, b);
    if (d >= .94 || (a.post && b.post) || !stillStanding(a) || !stillStanding(b) || belongsToPalace(a) || belongsToPalace(b)) continue;
    const correction=(.94-d)/(a.post || b.post ? 1 : 2);
    const angle=a.phase*3+b.phase*7;
    const dx=d>.001 ? (a.x-b.x)/d : Math.cos(angle), dz=d>.001 ? (a.z-b.z)/d : Math.sin(angle);
    separate(a,dx,dz,correction);
    separate(b,-dx,-dz,correction);
  }
}

export function pursueActivity(p: CrowdPedestrian, block: Neighborhood, w: WorldDefinition, dt: number, walk: (dx: number, dz: number) => boolean): boolean {
  const task = p.activity;
  if (!task) return false;
  const other = task.kind === 'frontage' ? undefined : block.people.get(task.subject!);
  if (task.kind === 'company' && block.time >= task.until && other && p.friend === other.id && other.activity?.subject === p.id)
    walkTogether(p, other, block.time, w);
  if (block.time >= task.until || (task.kind !== 'frontage' && other?.generation !== task.generation) ||
    ((task.kind === 'company' || task.kind === 'stroll') && (other?.activity?.subject !== p.id || !stillStanding(other) || occupied(other))) ||
    (task.kind === 'attend' && (!other || gap(other, task.look) > 3 || other.mode === 'panic'))) {
    p.activity = undefined; p.mode = 'walk'; return false;
  }
  const d = gap(p, task.at);
  if (d > .16) {
    const pace = task.kind === 'stroll' && other ? Math.min(p.walkSpeed, other.walkSpeed) : p.walkSpeed;
    const step = Math.min(d, (task.kind === 'attend' ? 2.4 : pace) * dt);
    if (!walk((task.at.x - p.x) / d * step, (task.at.z - p.z) / d * step)) { p.activity = undefined; return false; }
    p.mode = 'walk'; task.pose = 'walk'; return true;
  }
  const look = other ?? task.look;
  p.mode = 'idle'; p.idleTimer = .2; p.heading = Math.atan2(look.x - p.x, p.z - look.z);
  task.pose = task.settled;
  if (other && task.kind === 'company') {
    const turn = Math.floor((block.time - task.started) / 1.65) % 2;
    task.pose = (p.id < other.id) === (turn === 0) ? 'talk' : 'listen';
  }
  if (other && task.kind === 'attend') {
    p.checkedOn = other.id + '/' + other.generation;
    task.pose = task.until - block.time < 2 ? 'beckon' : 'kneel';
  }
  return true;
}
