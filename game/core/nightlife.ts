import type { Weather } from '../climate';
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
interface Slot { index: number; post: StreetPost; role: CivilianRole; exit: StreetPost; doorExit: boolean; departure?: Vec2[] }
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
  const roles: readonly CivilianRole[] = place.kind === 'food' ? ['server', 'cook', 'regular', 'nurse', 'shopper', 'stevedore', 'student']
    : place.kind === 'dance' ? ['stagehand', 'dancer', 'student', 'dancer', 'collector', 'regular']
    : place.kind === 'music' ? ['musician', 'dancer', 'collector', 'student', 'regular', 'musician']
    : place.kind === 'arcade' ? ['collector', 'student', 'collector', 'regular', 'musician']
    : place.kind === 'social' ? ['regular', 'stevedore', 'musician', 'mechanic', 'nurse']
    : ['shopper', 'dancer', 'student', 'regular', 'pensioner', 'collector'];
  return roles[i % roles.length];
}

function buildLayout(place: NightlifeSpot, world: WorldDefinition): Slot[] {
  const promenade = place.id === 'strand-promenade', pier = place.id === 'strand-pier', pavilion = place.id === 'strand-pavilion';
  const boardwalk = promenade || pier || pavilion;
  if (boardwalk ? !world.obstacles.some(item => item.id === 'boardwalk-wheel-enclosure')
    : !world.obstacles.some(item => item.id === place.buildingId)) return [];
  const venue = venueById(place.venueId);
  const entrance = venue && venueEntrance(venue, world), doorway = venue && venueDoor(venue, world);
  const market = place.id === 'canal-supper' || place.id === 'lantern-late';
  const anchor = market || !entrance ? place : entrance;
  const capacity = Math.ceil(place.crowd * 1.4), result: Slot[] = [], candidates: Vec2[] = [];
  if (promenade) {
    for (let i = 0; i < capacity; i++) candidates.push({ x: i % 2 ? 1808.4 : 1801.8, z: 615 + Math.floor(i / 2) * 15.4 });
  } else if (pier) {
    for (let i = 0; i < capacity; i++) candidates.push({ x: 1846 + i % 6 * 7, z: 754.5 + Math.floor(i / 6) * 3.5 });
  } else if (pavilion) {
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
    if (!safe(point, world) || result.some(item => gap(point, item.post) < 2)) continue;
    const i = result.length, role = roleFor(place, i);
    const isHost = i === 0 && (place.kind === 'food' || place.kind === 'music' || place.kind === 'dance');
    const activity: StreetActivity = isHost ? place.kind === 'music' ? 'play' : 'serve'
      : place.kind === 'dance' || pavilion ? i % 3 === 1 ? 'dance' : 'talk'
      : place.kind === 'food' ? i % 4 === 2 ? 'pay' : i % 4 === 3 ? 'queue' : 'talk'
      : place.kind === 'music' ? 'listen' : place.kind === 'arcade' ? i % 2 ? 'browse' : 'talk' : 'talk';
    const heading = pavilion || pier ? Math.PI / 2 : (i % 2 ? 1 : -1) * Math.PI / 2;
    let route: StreetMark[] | undefined;
    const home = mark(point.x, point.z, heading, activity, 5.5 + i % 6 * 1.9);
    if (!isHost) {
      const walk = promenade ? 9.5 : market ? 3.1 : 1.3, side = i % 2 ? -1 : 1;
      route = circuit([home, mark(point.x, point.z + walk, heading, 'pass'),
        mark(point.x + side * (promenade ? 2.2 : 1.1), point.z + walk, heading + Math.PI, 'talk', 4.8 + i % 4),
        mark(point.x + side * (promenade ? 2.2 : 1.1), point.z, heading, 'pass')], world);
      if (!route) route = circuit([home, mark(point.x + side * 1.5, point.z, heading + Math.PI, activity, 6.2 + i % 5)], world);
    }
    const post: StreetPost = { ...home, role, circuit: route, start: 0, groupSeat: i % 3, groupSize: 3 };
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
  const key = live?.id ?? '', person = resident.person;
  if (resident.program === key && !resident.departing) return;
  const arrival = resident.program === undefined ? person.returnPath : undefined;
  restorePost(resident); person.returnPath = arrival; resident.program = key; resident.departing = false;
  if (!live || !person.post) return;
  const points = person.post.circuit ?? [person.post];
  for (const point of points) {
    if (point.activity === 'pass') continue;
    if (live.kind === 'cinema' || live.kind === 'fireworks') {
      // The screen and fireworks are east of the audience. Face the actual
      // display, using the same +X / -Z heading convention as pedestrian travel.
      const show = live.kind === 'cinema' ? { x: 1821, z: 908 } : { x: 1907, z: 762 };
      point.activity = 'listen'; point.heading = Math.atan2(show.x - point.x, point.z - show.z);
      if ('dwell' in point) point.dwell = 14 + resident.slot.index % 7;
    } else if (live.kind === 'dance' || live.kind === 'live-music') {
      point.activity = resident.slot.index === 0 ? 'play' : resident.slot.index % 3 ? 'dance' : 'listen';
    } else if (live.kind === 'records') point.activity = resident.slot.index % 3 ? 'browse' : 'talk';
    else if (live.kind === 'night-market') point.activity = resident.slot.index % 4 ? 'browse' : 'sell';
    else point.activity = resident.slot.index < 2 ? 'serve' : 'talk';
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
    const desired = Math.min(slots.length, Math.round((place.crowd * place.energy + (place.event?.intensity ?? 0) * place.crowd * .35) * shelter));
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
