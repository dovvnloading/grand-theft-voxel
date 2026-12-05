import type { Weather } from '../climate';
import { ferryBoardingWindow } from '../city-content';
import { dressCivilian, type CivilianRole } from '../civilian-cast';
import { NIGHTLIFE_SPOTS, nightlifeFrame, severeNightlifeWeather, type NightlifeSpot, type NightlifeSpotFrame } from '../nightlife-events';
import { venueById, venueDoor, venueEntrance } from '../venues';
import { CROWD_LIMIT, crowdRandom, type CrowdPedestrian } from './crowd';
import type { StreetActivity, StreetMark, StreetPost } from './crowd-venues';
import { clearFootSegment } from './foot-navigation';
import { entersRoad } from './pedestrian-flow';
import { pointVehicleContact } from './vehicle-footprint';
import { venueNightlifeEnabled, venueNightlifeReason } from './venues';
import type { GameState, Vec2, ViewBounds, WorldDefinition } from './types';

export const NIGHTLIFE_CROWD_LIMIT = 176;
const STREAM_RADIUS = 230, RELEASE_RADIUS = 285;
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const wardrobe = [0xb687a1, 0x7e91b9, 0xc58f80, 0xaaa0c1, 0xd3c8b9, 0x886c83, 0x7c889f];
interface Slot {
  index: number; post: StreetPost; role: CivilianRole; exit: StreetPost; doorExit: boolean; departure?: Vec2[];
  company?: number; social?: Vec2;
}
interface NightResident { person: CrowdPedestrian; slot: Slot; spot: string; departing: boolean; program?: string }
interface NightDirector {
  people: Map<string, NightResident>; next: number; at: Vec2; crowd?: CrowdPedestrian[];
  seen: Set<string>; weather?: Weather; enabled: boolean; lastTime: number; source: GameState['street'];
}
const directors = new WeakMap<GameState, NightDirector>();
const layouts = new WeakMap<WorldDefinition, Map<string, Slot[]>>();
// Existing saves already accept five-digit resident identities. Reserve this
// stable range without renumbering the original seeded population.
const identityBase = new Map(NIGHTLIFE_SPOTS.map((place, index) => [place.id, 50_000 + index * 64]));
const identity = (place: NightlifeSpot, index: number) => `resident-${identityBase.get(place.id)! + index}`;
function director(state: GameState): NightDirector {
  let memory = directors.get(state);
  if (!memory || memory.source !== state.street) {
    memory = { people: new Map(), next: -1, at: { x: Infinity, z: Infinity }, seen: new Set(),
      enabled: memory?.enabled ?? true, weather: memory?.weather, lastTime: state.time, source: state.street };
    directors.set(state, memory);
  }
  return memory;
}
/** Host supplies resolved weather and authored story-lighting overrides. */
export function setNightlifeWeather(state: GameState, weather?: Weather, enabled = true): void {
  const memory = director(state);
  if (memory.weather !== weather || memory.enabled !== enabled) memory.next = -1;
  memory.weather = weather; memory.enabled = enabled;
}
export const nightlifeWeather = (state: GameState): Weather | undefined => directors.get(state)?.weather;
function mark(x: number, z: number, heading: number, activity: StreetActivity, dwell = 0): StreetMark {
  return { x, z, heading, activity, dwell };
}
function safe(point: Vec2, world: WorldDefinition): boolean {
  return point.x > world.bounds.minX + 1 && point.x < world.bounds.maxX - 1
    && point.z > world.bounds.minZ + 1 && point.z < world.bounds.maxZ - 1
    && clearFootSegment(point, point, world, .64)
    && !world.roads.vertical.some(x => Math.abs(point.x - x) < world.roads.width / 2 + .75)
    && !world.roads.horizontal.some(z => Math.abs(point.z - z) < world.roads.width / 2 + .75);
}
function clear(a: Vec2, b: Vec2, world: WorldDefinition): boolean {
  return safe(a, world) && safe(b, world) && !entersRoad(a, b.x, b.z, world) && clearFootSegment(a, b, world, .64);
}
function circuit(points: StreetMark[], world: WorldDefinition): StreetMark[] | undefined {
  return points.every((a, i) => clear(a, points[(i + 1) % points.length], world)) ? points : undefined;
}
function roleFor(place: NightlifeSpot, i: number): CivilianRole {
  const roles: readonly CivilianRole[] = place.id === 'harbor-hotel-late' ? ['clerk', 'regular', 'courier', 'pensioner', 'student', 'shopper', 'nurse']
    : place.id === 'sutter-night-wash' ? ['shopper', 'nurse', 'postie', 'student', 'regular', 'pensioner']
    : place.id === 'radio-night-window' ? ['reporter', 'collector', 'stagehand', 'student', 'regular', 'musician']
    : place.id === 'ferry-last-light' ? ['ferryman', 'clerk', 'courier', 'shopper', 'nurse', 'stevedore', 'student']
    : place.id === 'union-after-hours' ? ['musician', 'regular', 'stevedore', 'mechanic', 'nurse']
    : place.kind === 'food' ? ['server', 'cook', 'regular', 'nurse', 'shopper', 'stevedore', 'student']
    : place.kind === 'dance' ? ['stagehand', 'dancer', 'student', 'dancer', 'collector', 'regular']
    : place.kind === 'music' ? ['musician', 'dancer', 'collector', 'student', 'regular', 'musician']
    : place.kind === 'arcade' ? ['collector', 'student', 'collector', 'regular', 'musician']
    : place.kind === 'social' ? ['regular', 'stevedore', 'musician', 'mechanic', 'nurse']
    : ['shopper', 'dancer', 'student', 'regular', 'pensioner', 'reporter', 'collector'];
  return roles[i % roles.length];
}

function buildLayout(place: NightlifeSpot, world: WorldDefinition): Slot[] {
  const promenade = place.id === 'strand-promenade', pier = place.id === 'strand-pier', pavilion = place.id === 'strand-pavilion';
  const boardwalk = promenade || pier || pavilion;
  const building = !boardwalk && world.obstacles.find(item => item.id === place.buildingId);
  if (boardwalk ? !world.obstacles.some(item => item.id === 'boardwalk-wheel-enclosure')
    : !building) return [];
  const venue = venueById(place.venueId);
  const entrance = venue && venueEntrance(venue, world), doorway = venue && venueDoor(venue, world);
  const market = place.id === 'canal-supper' || place.id === 'lantern-late';
  const radio = place.id === 'radio-night-window', hotel = place.id === 'harbor-hotel-late';
  const washhouse = place.id === 'sutter-night-wash', ferry = place.id === 'ferry-last-light';
  const ticket = ferry && building ? ferryBoardingWindow(building) : undefined;
  const anchor = market || !entrance ? place : entrance;
  const capacity = Math.ceil(place.crowd * 1.4), result: Slot[] = [], candidates: Vec2[] = [];
  if (promenade) {
    // Friends gather near different shopfronts even while the evening is young.
    const fronts = [628, 678, 838, 808, 866, 654, 722, 760, 896, 614, 698, 785, 850];
    for (let i = 0; i < capacity; i++) {
      const angle = i % 3 * Math.PI * 2 / 3 + .3;
      candidates.push({ x: 1805.3 + Math.sin(angle) * 1.55, z: fronts[Math.floor(i / 3)] - Math.cos(angle) * 1.55 });
    }
  } else if (pier) {
    for (let i = 0; i < capacity; i++) candidates.push({ x: 1846 + i % 6 * 7, z: 754.5 + Math.floor(i / 6) * 3.5 });
  } else if (pavilion) {
    candidates.push({ x: 1819.6, z: 908 });
    for (let i = 0; i < capacity; i++) candidates.push({ x: 1802.5 + i % 5 * 3.4, z: 897 + Math.floor(i / 5) * 3.8 });
  } else if (market) {
    for (let row = 0; row < 7; row++) for (const side of [-1, 1]) for (const lane of [5.4, 10.6])
      candidates.push({ x: anchor.x + side * lane, z: anchor.z - 3 - row * 4.7 });
  } else {
    // Narrow pavements contribute fewer residents instead of queues in traffic.
    for (const forward of [0, 2.5, 5, 7.5, 10]) for (let across = 0; across < 12; across++) {
      const side = across % 2 ? 1 : -1, reach = 3.25 + Math.floor(across / 2) * 2.8;
      candidates.push({ x: anchor.x + side * reach, z: anchor.z + forward });
    }
  }
  for (const point of candidates) {
    if (result.length >= capacity) break;
    // Leave the authored ferry clerk's service line and side aisle to its own cast.
    if (ticket && point.x < ticket.x + 4.8 && point.z < ticket.z + 18) continue;
    if (!safe(point, world) || result.some(item => gap(point, item.post) < 2)) continue;
    const i = result.length, role = roleFor(place, i);
    const isHost = i === 0 && (place.kind === 'food' || place.kind === 'music' || place.kind === 'dance' || hotel || ferry || place.id === 'union-after-hours');
    const activity: StreetActivity = radio ? i % 3 === 1 ? 'browse' : 'listen'
      : hotel ? i % 4 === 1 ? 'queue' : i % 4 === 2 ? 'eat' : 'talk'
      : washhouse ? i % 3 === 1 ? 'browse' : 'talk'
      : ferry ? i % 4 === 2 ? 'eat' : 'talk'
      : isHost ? place.kind === 'music' || place.id === 'union-after-hours' ? 'play' : 'serve'
      : place.kind === 'dance' || pavilion ? i % 3 === 1 ? 'dance' : 'talk'
      : place.kind === 'food' ? i % 5 === 1 ? 'eat' : i % 5 === 2 ? 'pay' : i % 5 === 3 ? 'queue' : 'talk'
      : place.kind === 'music' ? 'listen' : place.kind === 'arcade' ? i % 2 ? 'browse' : 'talk' : 'talk';
    const heading = pavilion && isHost ? -Math.PI / 2 : pavilion || pier ? Math.PI / 2 : (i % 2 ? 1 : -1) * Math.PI / 2;
    let route: StreetMark[] | undefined;
    const home = mark(point.x, point.z, heading, activity, (activity === 'eat' || activity === 'listen' ? 10 : 5.5) + i % 6 * 1.9);
    if (!isHost) {
      const walk = promenade ? 4.6 + i % 3 * 1.3 : market ? 3.1 : 1.3 + i % 3, side = i % 2 ? -1 : 1;
      route = circuit([home, mark(point.x, point.z + walk, heading, 'pass'),
        mark(point.x + side * (promenade ? 2.2 : 1.1), point.z + walk, heading + Math.PI,
          washhouse || radio || place.kind === 'arcade' ? 'browse' : place.kind === 'food' && i % 2 ? 'eat' : 'talk', 4.8 + i % 4),
        mark(point.x + side * (promenade ? 2.2 : 1.1), point.z, heading, 'pass')], world);
      if (!route) route = circuit([home, mark(point.x + side * 1.5, point.z, heading + Math.PI, activity, 6.2 + i % 5)], world);
    }
    const post: StreetPost = { ...home, role, circuit: route, start: 0, groupSeat: 0, groupSize: 1 };
    let exit: StreetPost = { ...home, activity: 'pass', circuit: undefined }, doorExit = false;
    let departure: Vec2[] | undefined;
    if (doorway) {
      const door = { x: doorway.x, z: doorway.z + .72 };
      if (safe(door, world)) { exit = { ...door, heading: 0, activity: 'pass' }; doorExit = true; }
    } else {
      const crossing = pier ? 762 : pavilion ? 908 : point.z;
      const lane = { x: 1805.6, z: crossing }, end = { x: 1805.6, z: point.z > 774 ? 602 : 936 };
      const path = [point, { x: point.x, z: crossing }, lane, end];
      if (path.every((at, index) => index === 0 || clear(path[index - 1], at, world))) {
        exit = { ...end, heading: 0, activity: 'pass' }; departure = path.slice(1);
      } else for (const dz of [65, -65, 38, -38]) {
        const end = { x: point.x, z: point.z + dz };
        if (clear(point, end, world)) { exit = { ...end, heading: dz > 0 ? Math.PI : 0, activity: 'pass' }; break; }
      }
    }
    result.push({ index: i, post, role, exit, doorExit, departure });
  }
  const ungrouped = new Set(result.filter(slot => slot.index !== 0 || promenade || pier || washhouse));
  for (const slot of result) {
    if (!ungrouped.delete(slot)) continue;
    const nearby = [...ungrouped].filter(other => gap(slot.post, other.post) < 6.8 && clear(slot.post, other.post, world))
      .sort((a, b) => gap(slot.post, a.post) - gap(slot.post, b.post)).slice(0, 2);
    const friends = [slot, ...nearby]; nearby.forEach(other => ungrouped.delete(other));
    if (friends.length < 2) continue;
    const center = { x: friends.reduce((sum, friend) => sum + friend.post.x, 0) / friends.length,
      z: friends.reduce((sum, friend) => sum + friend.post.z, 0) / friends.length };
    friends.forEach((friend, seat) => {
      const companion = friends[(seat + 1) % friends.length];
      friend.social = gap(center, friend.post) < .8 ? { x: companion.post.x, z: companion.post.z } : center;
      friend.company = companion.index;
      friend.post.groupSeat = seat; friend.post.groupSize = friends.length;
      for (const point of [friend.post, ...(friend.post.circuit ?? [])]) {
        if (point.activity !== 'talk' && point.activity !== 'eat') continue;
        point.heading = Math.atan2(friend.social.x - point.x, point.z - friend.social.z);
      }
    });
  }
  return result;
}
function layout(place: NightlifeSpot, world: WorldDefinition): Slot[] {
  let cache = layouts.get(world);
  if (!cache) { cache = new Map(); layouts.set(world, cache); }
  let slots = cache.get(place.id);
  if (!slots) { slots = buildLayout(place, world); cache.set(place.id, slots); }
  return slots;
}

function spawn(place: NightlifeSpot, slot: Slot, state: GameState, point: Vec2, incoming?: Vec2[]): NightResident {
  const seed = slot.index * 15485863 + Math.floor(place.x * 31 + place.z * 17);
  const random = crowdRandom(seed), look = dressCivilian(random, undefined, slot.role), id = identity(place, slot.index);
  const post = { ...slot.post, circuit: slot.post.circuit?.map(point => ({ ...point })) };
  const heading = post.heading, route = { a: { x: post.x, z: post.z }, b: { x: post.x, z: post.z }, length: 0 };
  const person: CrowdPedestrian = {
    id, ...point, ...look, cloth: wardrobe[slot.index % wardrobe.length], heading, health: 100,
    mode: gap(point, post) < .1 ? 'idle' : 'walk', previous: { ...point, heading },
    vx: 0, vz: 0, knockdownTimer: 0, bodyTimer: 0, downTime: 0, route,
    progress: 0, direction: 1, walkSpeed: .94 + random() * .46,
    panicTimer: 0, panicFrom: { ...point }, idleTimer: 0, damageCooldown: 0, phase: random() * Math.PI * 2,
    itinerary: { legs: [route], slots: 1, closed: false }, leg: 0, post,
    moving: false, generation: state.street.history.lives[id] ?? 0, seated: 0,
    stopIndex: 0, dwell: 2 + random() * 9, engaged: false,
    friend: slot.company === undefined ? undefined : identity(place, slot.company),
    returnPath: incoming ?? (slot.departure && gap(point, slot.exit) < .1
      ? [...slot.departure.slice(0, -1).reverse(), { x: post.x, z: post.z }] : undefined),
  };
  return { person, slot, spot: place.id, departing: false };
}
function inView(point: Vec2, state: GameState, view?: ViewBounds): boolean {
  return gap(point, state.player) < 35 || !!view && point.x > view.minX - 15 && point.x < view.maxX + 15
    && point.z > view.minZ - 15 && point.z < view.maxZ + 15;
}
function occupied(point: Vec2, state: GameState): boolean {
  return gap(point, state.player) < 1.8 || state.crowd.some(person => gap(person, point) < 1.15)
    || state.vehicles.some(car => gap(car, point) < 15 && pointVehicleContact(point, .7, car));
}
/** Join from the first unseen piece of the validated deck route. Starting every
 * newcomer at its far end would leave the pavilion empty during a short set. */
function promenadeArrival(slot: Slot, state: GameState, world: WorldDefinition, view?: ViewBounds): { at: Vec2; path: Vec2[] } | undefined {
  const home = { x: slot.post.x, z: slot.post.z };
  const route = slot.departure ? [home, ...slot.departure]
    : clear(home, slot.exit, world) ? [home, slot.exit] : [];
  for (let segment = 1; segment < route.length; segment++) {
    const a = route[segment - 1], b = route[segment], length = gap(a, b);
    const steps = Math.max(1, Math.ceil(length / 5));
    for (let sample = 1; sample <= steps; sample++) {
      const t = sample / steps, at = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
      if (inView(at, state, view) || occupied(at, state)) continue;
      return { at, path: route.slice(0, segment).reverse().map(point => ({ x: point.x, z: point.z })) };
    }
  }
}
function held(person: CrowdPedestrian, state: GameState): boolean {
  return person.health <= 0 || person.health < 100 || person.mode === 'panic' || person.mode === 'downed'
    || !!person.encounter || !!person.receivingAid || state.disturbance.call?.witness === person.id
    || state.street.scene?.offender === person || state.street.scene?.victim === person || state.street.aid?.helper === person;
}
function closedForNight(place: NightlifeSpot, state: GameState): boolean {
  const venue = venueById(place.venueId);
  return !!venue && !!venueNightlifeReason(state, venue);
}
function remove(crowd: CrowdPedestrian[], person: CrowdPedestrian): boolean {
  const index = crowd.indexOf(person);
  if (index < 0) return false;
  crowd.splice(index, 1); return true;
}
function restorePost(resident: NightResident): void {
  resident.person.post = { ...resident.slot.post, circuit: resident.slot.post.circuit?.map(point => ({ ...point })) };
  resident.person.stopIndex = 0; resident.person.returnPath = undefined; resident.person.leaving = undefined;
}
function program(resident: NightResident, place: NightlifeSpotFrame): void {
  const live = place.event && place.event.intensity > .05 ? place.event : undefined;
  const moment = place.moment && place.moment.strength > .12 ? place.moment : undefined;
  const key = `${live?.id ?? ''}:${live?.stage ?? ''}:${moment?.id ?? ''}:${place.phase}`, person = resident.person;
  if (resident.program === key && !resident.departing) return;
  // New scenes change the next stop's activity, preserving arrivals and circuit progress.
  if (resident.departing || !person.post) restorePost(resident);
  resident.program = key; resident.departing = false;
  if (!person.post) return;
  const points = person.post.circuit ?? [person.post];
  const originals = resident.slot.post.circuit ?? [resident.slot.post], index = resident.slot.index;
  const waiting = live && (live.stage === 'doors' || live.stage === 'interval' || live.stage === 'closing');
  const performer = index === 0 && resident.slot.post.activity === 'play';
  const focus = live?.kind === 'fireworks' ? { x: 1907, z: 762 }
    : place.id === 'strand-pavilion' ? { x: 1821, z: 908 } : resident.slot.exit;
  for (let stop = 0; stop < points.length; stop++) {
    const point = points[stop], original = originals[stop];
    if (!original) continue;
    point.activity = original.activity; point.heading = original.heading;
    if ('dwell' in point && 'dwell' in original) point.dwell = original.dwell;
    if (original.activity === 'pass') continue;
    if (live) {
      if (waiting) point.activity = live.stage === 'doors' && index % 3 === 1 ? 'queue'
        : (place.kind === 'food' || live.kind === 'supper') && index % 3 === 1 ? 'eat' : 'talk';
      else if (live.kind === 'cinema' || live.kind === 'fireworks') {
        point.activity = 'listen';
        if ('dwell' in point) point.dwell = 18 + index % 7;
      } else if (live.kind === 'dance' || live.kind === 'live-music') {
        const lively = place.kind === 'dance' || place.id === 'strand-pavilion';
        point.activity = performer || index === 0 && live.kind === 'dance' ? 'play'
          : lively ? index % 3 ? 'dance' : 'listen' : index % 5 === 1 ? 'dance' : 'listen';
      } else if (live.kind === 'records') point.activity = index % 4 === 1 ? 'browse' : index % 4 === 2 ? 'talk' : 'listen';
      else if (live.kind === 'night-market') point.activity = index === 0 ? 'serve' : index % 4 === 1 ? 'eat' : index % 4 === 2 ? 'queue' : 'browse';
      else point.activity = index === 0 && place.kind === 'food' ? 'serve' : index % 3 === 2 ? 'talk' : 'eat';
    }
    // Part of a group joins; others keep their own routine. A working musician
    // does not stop to photograph or applaud their own set.
    if (moment && !(performer && live && !waiting)) {
      const seat = person.post.groupSeat ?? index % 3;
      const joins = moment.kind === 'photograph' ? seat === 0 && index % 2 === 0
        : moment.kind === 'applause' ? index % 4 !== 3 : moment.kind === 'queue' ? index % 3 === 1
          : moment.kind === 'dance' ? index % 3 !== 0 : index % 3 !== 2;
      if (joins) point.activity = moment.activity;
      if ('dwell' in point && joins) point.dwell = moment.kind === 'departures' ? 2.5 + index % 3
        : moment.kind === 'photograph' ? 6 + index % 4 : moment.kind === 'supper' ? 13 + index % 6 : point.dwell;
    }
    const audience = point.activity === 'listen' || point.activity === 'applaud';
    if (audience && ((live && !waiting) || place.id === 'strand-pavilion'))
      point.heading = Math.atan2(focus.x - point.x, point.z - focus.z);
    else if (point.activity === 'photograph') {
      const subject = place.kind === 'boardwalk' && live?.kind !== 'fireworks' ? { x: 1866, z: 746 } : focus;
      point.heading = Math.atan2(subject.x - point.x, point.z - subject.z);
    } else if ((point.activity === 'talk' || point.activity === 'eat' || point.activity === 'dance') && resident.slot.social) {
      const center = resident.slot.social; point.heading = Math.atan2(center.x - point.x, point.z - center.z);
    } else if (point.activity === 'queue' || point.activity === 'pay') {
      const service = place.id === 'strand-promenade' ? { x: 1813.9, z: point.z }
        : place.id === 'strand-pavilion' || live?.kind === 'fireworks' ? focus : resident.slot.exit;
      point.heading = Math.atan2(service.x - point.x, point.z - service.z);
    }
  }
  const current = points[person.stopIndex] ?? person.post;
  if (person.mode === 'idle' && gap(person, current) < .08) {
    if (moment?.kind === 'departures' || waiting && live?.stage === 'interval') person.dwell = Math.min(person.dwell, 2.5 + index % 4);
    else if (current.activity === 'applaud' || current.activity === 'photograph' || live && current.activity === 'listen')
      person.dwell = Math.max(person.dwell, 5 + index % 5);
  }
}

/** Rosters change at most every two seconds, after county streaming and before
 * the ordinary feet, traffic, panic, witness and damage logic. */
export function stepNightlifeCrowd(state: GameState, world: WorldDefinition, view?: ViewBounds): void {
  const memory = director(state), changedCrowd = memory.crowd !== state.crowd;
  const starting = memory.crowd === undefined;
  const jumped = state.time < memory.lastTime || state.time - memory.lastTime > 30;
  memory.lastTime = state.time;
  if (!changedCrowd && !jumped && state.time < memory.next && gap(state.player, memory.at) < 30) return;
  memory.next = state.time + 2; memory.at = { x: state.player.x, z: state.player.z };
  if (changedCrowd && memory.crowd) {
    // County arrays retain city identities. Remove supplementary references
    // from the old array before attaching them to the current local cast.
    for (const resident of memory.people.values()) remove(memory.crowd, resident.person);
  }
  memory.crowd = state.crowd;
  const present = new Set(state.crowd);
  let activeCount = state.crowd.reduce((total, person) => total + Number(memory.people.has(person.id)), 0), changed = false;
  const attach = (person: CrowdPedestrian) => {
    if (present.has(person) || activeCount >= NIGHTLIFE_CROWD_LIMIT || state.crowd.length >= CROWD_LIMIT) return;
    state.crowd.push(person); present.add(person); activeCount++; changed = true;
  };
  const detach = (person: CrowdPedestrian) => {
    if (!remove(state.crowd, person)) return;
    present.delete(person); activeCount--; changed = true;
  };
  const enabled = memory.enabled && venueNightlifeEnabled(state) && !state.venue && !state.safehouse.inside && state.recoveryTimer <= 0;
  const frame = nightlifeFrame(state.time, memory.weather), wanted = new Set<string>();
  let count = 0;
  for (const place of frame.spots) {
    if (!enabled || closedForNight(place, state) || place.energy <= .015 || gap(place, state.player) > STREAM_RADIUS) continue;
    const slots = layout(place, world);
    // Indoor rooms can stay busy through a storm while their pavement queues
    // retreat to the doorway. Boardwalk energy already includes its weather limit.
    const shelter = !place.outdoors && severeNightlifeWeather(memory.weather) ? .16 : 1;
    // An interval empties the dance floor a little, not the whole audience.
    const attendance = place.event?.stage === 'interval' ? .85 : place.event?.intensity ?? 0;
    const energy = Math.min(1, place.energy + Math.max(0, attendance - (place.event?.intensity ?? 0)) * .3);
    const desired = Math.min(slots.length, Math.round((place.crowd * energy + attendance * place.crowd * .35) * shelter));
    const firstVisit = !memory.seen.has(place.id); memory.seen.add(place.id);
    let arrivals = 0;
    for (const slot of slots.slice(0, desired)) {
      if (count >= NIGHTLIFE_CROWD_LIMIT) break;
      const id = identity(place, slot.index);
      wanted.add(id); count++;
      let resident = memory.people.get(id);
      if (!resident) {
        // Existing residents keep reacting to danger; a new audience never
        // materializes in the middle of a pursuit or an authored night job.
        if (state.wanted.phase !== 'clear' || state.night.active || state.recoveryTimer > 0) continue;
        if (activeCount >= NIGHTLIFE_CROWD_LIMIT || state.crowd.length >= CROWD_LIMIT || (!firstVisit && arrivals >= 2)) continue;
        let origin: Vec2 = slot.post, incoming: Vec2[] | undefined;
        if ((!firstVisit || !starting) && inView(origin, state, view)) {
          // Arrivals emerge from real doors, or join from a distant part of the
          // promenade. Never place somebody in the middle of a visible show.
          if (slot.doorExit) origin = slot.exit;
          else {
            const arrival = promenadeArrival(slot, state, world, view);
            if (!arrival) continue;
            origin = arrival.at; incoming = arrival.path;
          }
        }
        if (occupied(origin, state)) continue;
        resident = spawn(place, slot, state, origin, incoming); memory.people.set(id, resident); arrivals++;
      }
      if (!held(resident.person, state)) program(resident, place);
      attach(resident.person);
    }
  }
  for (const [id, resident] of memory.people) {
    const person = resident.person;
    if (wanted.has(id)) continue;
    const visible = inView(person, state, view);
    if (held(person, state)) {
      // Closing time never erases an injury, witness call or ongoing encounter.
      if (gap(person, state.player) < RELEASE_RADIUS) attach(person);
      if (!visible && gap(person, state.player) > RELEASE_RADIUS) detach(person);
      continue;
    }
    if (!visible && (!enabled || gap(person, state.player) > RELEASE_RADIUS || resident.departing)) {
      detach(person); memory.people.delete(id); continue;
    }
    if (!resident.departing) {
      person.post = { ...resident.slot.exit }; person.stopIndex = 0; person.leaving = undefined;
      person.activity = undefined; person.returnPath = undefined; person.idleTimer = 0;
      const path = resident.slot.departure;
      if (path && clearFootSegment(person, path[0], world, .48)) person.returnPath = path.map(point => ({ ...point }));
      resident.departing = true;
    }
    if (resident.slot.doorExit && gap(person, resident.slot.exit) < .2) {
      detach(person); memory.people.delete(id);
    } else if (gap(person, state.player) < RELEASE_RADIUS) attach(person);
  }
  // A departure and arrival can keep the array length unchanged; the street
  // recognition cache must still see the new identity occupying that place.
  if (changed) state.street.residents = undefined;
}
