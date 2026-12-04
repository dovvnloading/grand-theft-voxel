import { PLACES as MERCER } from '../people-like-us';
import {
  BEATS,
  BEAT_ORDER,
  HIGH_WATER,
  SITES,
  freshHighWater,
  poolId,
  sedanId,
  type Beat,
  type Site,
} from '../high-water';
import { COUNTY_EDGE } from '../bellwether';
import { resolveVehicleModel } from '../vehicle-catalog';
import { findStreetRoute } from '../navigation';
import { createActor, walkTo } from './actors';
import { crownProps, crownObjective } from './crown-access';
import { fight, setFightingStyle } from './night-combat';
import { streetLineOfSight } from './street-senses';
import { clearFootSegment } from './foot-navigation';
import { distanceToVehicle, vehicleExitPositions, pointVehicleContact } from './vehicle-footprint';
import type { NightPropView, NightView } from './night-work';
import type { GameState, NpcState, Objective, Vec2, VehicleState, WorldDefinition, GameEvent } from './types';

interface Hooks {
  exit(): boolean;
  event: (type: GameEvent['type'], key: string, extra?: Partial<GameEvent>) => void;
  save(): void;
  signal(key: string, text?: string): void;
  pursuit(tier: number): void;
  spawn(id: string, at: Vec2, heading: number): VehicleState;
}
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const carBy = (s: GameState, id?: string | null) => s.vehicles.find((v) => v.id === id);
const enabled = (s: GameState) =>
  s.retaliation?.stage === 'done' &&
  !s.rare.active && !s.city.freeRoam &&
  !s.safehouse.inside &&
  !s.night.active &&
  !s.city.active &&
  !s.sideJob.active &&
  !s.county.ride &&
  !s.county.work;
export function currentBeat(s: GameState): Beat | null {
  if (!enabled(s) || s.highWater?.beat === 'done' || crownObjective(s)) return null;
  return s.highWater?.beat ?? 'ride';
}
const boarding = new WeakMap<
  GameState,
  { beat: Beat; car: VehicleState; actor: NpcState; door: Vec2; at: Vec2; best: number; idle: number }
>();
export const isBoardingHigh = (s: GameState) => boarding.has(s);
const passengerNames = { ride: 'Kofi Mercer', ada: 'Ada Kline', matriarch: 'Inez' } as const;
const choices = (b: Beat): Site[] =>
  b === 'response' ? ['speak', 'leave'] : b === 'inspection' ? ['badge', 'exit'] : [BEATS[b].site];
function destination(s: GameState, b: Beat, site: Site): Vec2 {
  if (b === 'ride' && site === 'diner' && s.story.mercer === 'moved') return MERCER.counter;
  if (b === 'pursuit') return carBy(s, sedanId) ?? SITES.getaway;
  if (b === 'case') return s.highWater?.kitAt ?? SITES.getaway;
  return SITES[site];
}
const quietArrival = (s: GameState, b: Beat) =>
  s.wanted.phase !== 'clear' && (b === 'dinner' || b === 'hall' || b === 'witness');
const needsRide = (b: Beat) =>
  ['shutters', 'hall', 'depart', 'cordon', 'clear', 'reva', 'commute', 'waterfront', 'wages'].includes(b);
export function highObjective(s: GameState): Objective | null {
  if (
    s.highWater?.beat === 'done' && !s.regional &&
    enabled(s) &&
    !s.crownAccess?.ticket &&
    !s.trackHome &&
    !s.city.trackedContractId &&
    s.player.x <= COUNTY_EDGE
  ) {
    return {
      mission: 'M16',
      title: 'Paid in Full · Complete',
      detail:
        'Mara holds the Red Book and June’s carbon. Crown Title has driving work. Reva has a relief car at Union Garage.',
      label: 'HIGH WATER',
      target: null,
      progress: 1,
    };
  }
  const b = currentBeat(s);
  if (!b || (b === 'ride' && (s.trackHome || s.city.trackedContractId))) return null;
  const def = BEATS[b],
    ride = carBy(s, s.highWater?.ride);
  const nearestSite = choices(b).reduce((a, c) => (gap(s.player, SITES[c]) < gap(s.player, SITES[a]) ? c : a));
  const target = destination(s, b, nearestSite);
  if (boarding.has(s))
    return {
      mission: def.mission,
      title: 'Hold for your passenger',
      detail: 'Keep the car stopped until the door closes.',
      target: boarding.get(s)!.actor,
      label: 'PASSENGER BOARDING',
      progress: 0,
    };
  const siblings = BEAT_ORDER.filter((k) => BEATS[k].mission === def.mission);
  const base = { mission: def.mission, progress: siblings.indexOf(b) / siblings.length };
  if (quietArrival(s, b))
    return {
      ...base,
      title: 'Lose the police',
      detail:
        b === 'hall'
          ? 'Keep the pursuit away from the public exhibition.'
          : b === 'dinner'
            ? 'Arrive at Crown Hill without a tail.'
            : 'Keep the police away from June.',
      target: null,
      label: 'POLICE SEARCH',
    };
  if (needsRide(b) && ride && s.player.vehicleId !== ride.id)
    return { ...base, title: 'Get back in ' + ride.name, detail: def.detail, target: ride, label: ride.name };
  return {
    ...base,
    title: def.title,
    detail: def.detail,
    target: b === 'clear' ? null : b === 'ride' && s.player.vehicleId && s.story.mercer !== 'moved'
      ? {x:43,z:51} : b==='shutters' ? {x:target.x,z:-160} : target,
    label: b === 'clear' ? 'POLICE SEARCH' : b === 'case' ? 'Broadcast kit' : SITES[nearestSite].label,
  };
}
function usable(s: GameState, b: Beat): Site | undefined {
  if (quietArrival(s, b)) return;
  const mode = BEATS[b].mode,
    car = carBy(s, s.player.vehicleId);
  if (mode === 'foot' || mode === 'recover') {
    if (car) return;
    return choices(b)
      .filter((k) => gap(s.player, destination(s, b, k)) <= 3.8)
      .sort((a, c) => gap(s.player, destination(s, b, a)) - gap(s.player, destination(s, b, c)))[0];
  }
  if (!car || car.health <= 0 || Math.abs(car.speed) > 2.8 || (mode !== 'pickup' && mode !== 'park')) return;
  if (needsRide(b) && car.id !== s.highWater?.ride) return;
  if (mode === 'pickup' && resolveVehicleModel(car).seats < 2) return;
  if (gap(car, destination(s,b,BEATS[b].site)) < 12) return BEATS[b].site;
}
export function highPrompt(s: GameState) {
  if (boarding.has(s)) return 'Hold for your passenger';
  const b = currentBeat(s);
  if (!b) return null;
  const site = usable(s, b);
  if (!site) return null;
  if (b === 'inspection' || b === 'response') return SITES[site].label;
  return BEATS[b].title;
}
const lines: Partial<Record<Beat, string>> = {
  ride: 'hw_kofi',
  hall: 'hw_exhibit',
  model: 'hw_bay',
  parcel: 'hw_block',
  host: 'hw_coat',
  meal: 'hw_pension',
  bonds: 'hw_bonds',
  offer: 'hw_contract',
  radio: 'hw_badge',
  inspection: 'hw_theft',
  clear: 'hw_junelead',
  witness: 'hw_carbon',
  phone: 'hw_caller',
  commute: 'hw_receipt',
  admission: 'hw_contracts',
};
function advance(s: GameState, b: Beat, h: Hooks) {
  const q = s.highWater!,
    mission = BEATS[b].mission,
    next = BEAT_ORDER[BEAT_ORDER.indexOf(b) + 1];
  q.beat = next ?? 'done';
  if (['ride', 'dinner', 'radio', 'witness', 'matriarch'].includes(b)) h.signal('hw_start', mission);
  if (lines[b]) h.signal(lines[b]!);
  if (b === 'ada') {
    if (q.officerDown) h.signal('hw_press');
    else if (!q.lostOfficers?.length) h.signal('hw_restraint');
    h.pursuit(q.officerDown ? 3 : Math.max(2,s.wanted.tier));
  }
  if (!next || BEATS[next].mission !== mission) {
    q.ride = null;
    s.stats.completedJobs++;
    h.signal('hw_complete', mission);
  }
  h.save();
}
function flee(s: GameState, at: Vec2) {
  for (const side of [-1, 1]) {
    const id = 'm14-deputy-' + side;
    if (!s.highWater?.lostOfficers?.includes(id) && !s.peds.some((p) => p.id === id))
      s.peds.push(
        createActor(id, 'incident-hostile', { x: at.x + side * 2.5, z: at.z + 1 }, (side * Math.PI) / 2)
      );
  }
}
function startChase(s: GameState, w: WorldDefinition, h: Hooks) {
  const car = h.spawn(sedanId, SITES.getaway, Math.PI / 2);
  car.name = 'Blue Room sedan';
  car.color = 0x373c44;
  car.driver = 'traffic';
  car.role = 'mission';
  car.route = findStreetRoute(car, { x: 320, z: -560 }, w);
  car.routeIndex = 0;
}
function spawnInspector(s: GameState) {
  if (s.highWater?.lostOfficers?.includes('m14-deputy-inspector')) return;
  const guard = createActor(
    'm14-deputy-inspector',
    'incident-hostile',
    { x: SITES.badge.x + 1.6, z: SITES.badge.z },
    Math.PI
  );
  guard.mode = 'chase';
  guard.attackCooldown = 1.2;
  setFightingStyle(guard, 'quick');
  s.peds.push(guard);
}
export function resumeHigh(s: GameState, w: WorldDefinition, h: Hooks) {
  boarding.delete(s);
  held.delete(s);
  bumperHits.delete(s);
  const b = currentBeat(s);
  if (b === 'pursuit') {
    startChase(s, w, h);
    if (s.highWater?.intervened) spawnInspector(s);
  }
  if (b === 'case' && s.highWater?.kitAt) flee(s, s.highWater.kitAt);
  if (b === 'cordon' || b === 'clear') h.pursuit(s.highWater?.officerDown ? 3 : 2);
}
export function useHigh(s: GameState, w: WorldDefinition, h: Hooks): boolean {
  if (boarding.has(s)) return true;
  const b = currentBeat(s);
  if (!b) return false;
  const site = usable(s, b);
  if (!site) return false;
  const q = (s.highWater ??= freshHighWater());
  if (b === 'ride' || b === 'ada' || b === 'matriarch') {
    const car = carBy(s, s.player.vehicleId)!;
    const origin = b === 'ada' ? { x: 37, z: -493.8 } : destination(s,b,site);
    const doors = vehicleExitPositions(car, 1.65, 3)
      .filter(
        (p) =>
          clearFootSegment(p, p, w, 0.6) &&
          s.vehicles.every((v) => v === car || !pointVehicleContact(p, 0.7, v))
      )
      .sort((a, c) => gap(a, origin) - gap(c, origin));
    if (!doors.length) {
      h.signal('hw_notice', 'Pull up where the passenger can reach a door.');
      return true;
    }
    const actor = createActor('hw-rider-' + b, 'incident-local', origin, car.heading);
    s.peds.push(actor);
    boarding.set(s, {
      beat: b,
      car,
      actor,
      door: doors[0],
      at: { x: car.x, z: car.z },
      best: gap(actor, doors[0]),
      idle: 0,
    });
    return true;
  }
  if (b === 'dinner') q.ride = s.player.vehicleId;
  if (b === 'hall' || b === 'wages' || b === 'reva') {
    if (!h.exit()) return true;
    q.ride = null;
  }
  if (b === 'hall') {
    q.maraAtShow = { x: s.player.x, z: s.player.z };
    const stand = { x: SITES.bay.x - 1.5, z: SITES.bay.z - 2.7 };
    if (
      clearFootSegment(stand, stand, w, 0.75) &&
      s.vehicles.every((v) => !pointVehicleContact(stand, 0.75, v))
    )
      Object.assign(s.player, stand);
  }
  if (b === 'model' && q.maraAtShow) {
    if (
      clearFootSegment(q.maraAtShow, q.maraAtShow, w, 0.7) &&
      s.vehicles.every((v) => !pointVehicleContact(q.maraAtShow!, 0.7, v))
    )
      Object.assign(s.player, q.maraAtShow);
    delete q.maraAtShow;
  }
  if (b === 'inspection') {
    q.intervened = site === 'badge';
    startChase(s, w, h);
    if (q.intervened) spawnInspector(s);
    held.delete(s);
    bumperHits.delete(s);
  }
  if (b === 'keep') delete q.presentCar;
  if (b === 'case') h.signal('hw_case_close');
  if (b === 'hall' || b === 'wages' || b === 'reva')
    h.event('vehicle', 'story_passenger_door', { x: s.player.x, z: s.player.z });
  if (b === 'file') {
    Object.assign(s.player, { x: SITES.receiver.x - 3, z: SITES.receiver.z + 2, heading: Math.PI / 2 });
    const car = h.spawn(poolId, SITES.motor, Math.PI / 2);
    car.name = 'Dispatch pool car';
    car.color = 0x9e916d;
    q.ride = poolId;
    h.signal('hw_memory');
  }
  if (b === 'commute') {
    const car = carBy(s, poolId);
    if (car) car.driver = null;
    s.player.vehicleId = null;
    Object.assign(s.player, { x: SITES.june.x + 2, z: SITES.june.z + 2 });
    s.vehicles = s.vehicles.filter((v) => v.id !== poolId);
    q.ride = null;
  }
  if (b === 'response') {
    q.answer = site === 'speak' ? 'challenged' : 'walked';
    if (q.answer === 'challenged') h.signal('hw_answer');
  }
  advance(s, b, h);
  return true;
}
export function highActor(id: string) {
  if (id.startsWith('m14-deputy-'))
    return { name: 'Blue Room officer', color: 0x424f59, behavior: 'quick' as const };
  const who = id.slice('hw-rider-'.length) as keyof typeof passengerNames;
  if (id.startsWith('hw-rider-') && Object.hasOwn(passengerNames, who))
    return { name: passengerNames[who], color: 0x788475, behavior: 'local' as const };
}
const held = new WeakMap<GameState, number>();
const bumperHits = new WeakMap<GameState, number>();
export function inspectSedanHit(s: GameState, a: VehicleState, b: VehicleState, closing: number) {
  if (s.highWater?.beat !== 'pursuit' || closing < 2.5) return;
  if ((a.id === sedanId && b.id === s.player.vehicleId) || (b.id === sedanId && a.id === s.player.vehicleId))
    bumperHits.set(s, (bumperHits.get(s) ?? 0) + closing);
}
export function stepHigh(s: GameState, w: WorldDefinition, h: Hooks, dt: number) {
  const b = currentBeat(s);
  if (!b || s.recoveryTimer > 0) return;
  const q = s.highWater;
  if (!q) return;
  const pickup = boarding.get(s);
  if (pickup) {
    const { actor, car, door } = pickup;
    let cancel =
      s.player.vehicleId !== car.id ||
      car.speed > 2.8 ||
      car.health <= 0 ||
      actor.health <= 0 ||
      gap(car, pickup.at) > 1.1;
    if (!cancel) {
      walkTo(actor, door, 3.1, dt, s, w, 0.45);
      const left = gap(actor, door);
      if (left > 1.45) {
        if (left < pickup.best - 0.15) {
          pickup.best = left;
          pickup.idle = 0;
        } else pickup.idle += dt;
        if (pickup.idle < 5) return;
        cancel = true;
        h.signal('hw_notice', 'The passenger door is blocked. Pull forward to a clear stretch of curb.');
      }
    }
    s.peds = s.peds.filter((p) => p !== actor);
    boarding.delete(s);
    if (!cancel) {
      q.ride = car.id;
      h.event('vehicle', 'story_passenger_door', { x: car.x, z: car.z });
      advance(s, b, h);
    }
    return;
  }
  const car = carBy(s, s.player.vehicleId),
    ride = carBy(s, q.ride);
  if (q.ride && (!ride || ride.health <= 0)) {
    s.recoveryReason = 'high_water_ride';
    s.recoveryTimer = 1.5;
    h.signal('hw_retry', 'Your transport is disabled. Returning to the last checkpoint.');
    return;
  }
  if (b === 'pursuit') {
    const target = carBy(s, sedanId);
    if (!target) {
      startChase(s, w, h);
      return;
    }
    const contact = !!car && gap(car, target) < 8;
    const forward =
      (car ? car.x - target.x : 0) * Math.sin(target.heading) -
      (car ? car.z - target.z : 0) * Math.cos(target.heading);
    const boxed = !!car && contact && forward > 0.4 && distanceToVehicle(target, car) < 5.3;
    const t = boxed && Math.abs(target.speed) < 1.8 ? (held.get(s) ?? 0) + dt : 0;
    held.set(s, t);
    if (target.health <= 0 || (bumperHits.get(s) ?? 0) >= 10 || t >= 2.3) {
      target.driver = null;
      target.vx = target.vz = target.speed = 0;
      q.kitAt = { x: target.x - Math.sin(target.heading) * 4, z: target.z + Math.cos(target.heading) * 4 };
      flee(s, target);
      held.delete(s);
      advance(s, b, h);
      return;
    }
    const last = target.route.at(-1);
    if (!last || gap(target, last) < 11) {
      target.route = findStreetRoute(target, target.x > 200 ? SITES.getaway : { x: 320, z: -560 }, w);
      target.routeIndex = 0;
    }
  }
  for (const p of s.peds) {
    if (!p.id.startsWith('m14-deputy-') || p.health <= 0 || p.stunTimer > 0) continue;
    if (p.id.endsWith('inspector') && b === 'pursuit' && !car && gap(p, SITES.badge) < 17) {
      fight(s, p, [], dt, w, h.event);
      continue;
    }
    const dx = p.x - s.player.x,
      dz = p.z - s.player.z,
      d = Math.max(1, Math.hypot(dx, dz));
    if (d < 30) walkTo(p, { x: p.x + (dx / d) * 5, z: p.z + (dz / d) * 5 }, 3.2, dt, s, w);
  }
  if (!car || car.id !== q.ride) return;
  if (BEATS[b].mode === 'drive' && gap(car, destination(s,b,BEATS[b].site)) < 14) {
    const cordonTier=q.officerDown ? 3 : 2;
    if (b === 'cordon' && (s.wanted.phase === 'clear' || s.wanted.tier < cordonTier)) h.pursuit(cordonTier);
    advance(s, b, h);
  } else if (b === 'depart' && gap(car, SITES.valet) > 20) advance(s, b, h);
  else if (b === 'clear' && s.wanted.phase === 'clear') advance(s, b, h);
}
export function highImpact(s: GameState, hit: NonNullable<GameEvent['impact']>, w: WorldDefinition) {
  const q = s.highWater;
  if (
    !q ||
    q.beat === 'done' ||
    BEATS[q.beat].mission !== 'M14' ||
    !hit.fatal ||
    !hit.targetId.startsWith('m14-deputy-') ||
    !(hit.instigatorId === 'player' || hit.instigatorId === s.player.vehicleId)
  )
    return false;
  const lost = (q.lostOfficers ??= []);
  if (lost.includes(hit.targetId)) return false;
  lost.push(hit.targetId);
  if (q.officerDown) return false;
  const victim = s.peds.find((p) => p.id === hit.targetId);
  if (
    !victim ||
    ![...s.peds, ...s.crowd].some(
      (p) => p.id !== victim.id && p.health > 0 && gap(victim, p) < 35 && streetLineOfSight(s, p, victim, w)
    )
  )
    return false;
  return true;
}
export function highView(s: GameState): NightView | null {
  const b = currentBeat(s),
    access = crownProps(s);
  if (!b)
    return access.length
      ? {
          id: 'crown-services',
          title: 'Crown motor pool',
          phase: 'access',
          accent: 0xb3ae82,
          progress: 1,
          props: access,
        }
      : null;
  const { mission } = BEATS[b];
  const clustered: Partial<Record<Beat, Site[]>> = {
    model: ['bay', 'block'],
    parcel: ['bay', 'block'],
    host: ['coat', 'table', 'bond'],
    meal: ['coat', 'table', 'bond'],
    bonds: ['table', 'bond', 'contract'],
    offer: ['table', 'bond', 'contract'],
    file: ['june', 'carbon'],
    keep: ['june', 'carbon'],
    phone: ['receiver', 'receipt'],
    signature: ['receiver', 'receipt'],
    admission: ['ledger', 'speak'],
    response: ['ledger', 'speak', 'leave'],
  };
  const sites = clustered[b] ?? choices(b);
  const props: NightPropView[] = sites
    .filter(
      (k) =>
        (!boarding.has(s) || k !== BEATS[b].site || k === 'booth') &&
        BEATS[b].mode !== 'chase' &&
        (BEATS[b].mode !== 'drive' || k === 'barrier' || k === 'market')
    )
    .map((k) => {
      const at = destination(s,b,k);
      return {
        id: 'hw-' + k,
        kind: b === 'case' ? 'broadcastcase' : SITES[k].kind,
        x: at.x,
        z: at.z,
        label: b === 'case' ? 'Source tapes' : SITES[k].label,
        status: choices(b).includes(k) ? 'target' : 'idle',
      };
    });
  const person = (key: string, label: string, x: number, z: number) =>
    props.push({ id: 'hw-person-' + key, kind: 'contact', x, z, label, status: 'idle' });
  if (b === 'model' || b === 'parcel') {
    person('kofi', 'Kofi Mercer', -202, -485.5);
    const wait = b === 'model' ? s.highWater?.maraAtShow : undefined;
    person('partner', b === 'model' ? 'Mara' : 'Kian', wait?.x ?? -204, wait?.z ?? -493);
  }
  if (['host', 'meal', 'bonds', 'offer'].includes(b)) {
    person('cress', 'Saul Cress', -207.8, -650.7);
    person('crane', 'Victor Crane', -198, -651.9);
    person('cross', 'Evelyn Cross', -190.2, -652.2);
  }
  if (b === 'radio' || b === 'inspection' || (b === 'ada' && !boarding.has(s)))
    person('ada', 'Ada Kline', 37, -493.8);
  if (b === 'radio' || b === 'inspection') person('static', 'Static', 41, -492.8);
  if (b === 'admission') person('inez', 'Inez', 351, -330);
  if (b === 'phone' || b === 'signature') {
    props.push({
      id: 'hw-office',
      kind: 'dispatchroom',
      label: 'Night dispatch · 1989',
      x: -356.5,
      z: -412,
      status: 'idle',
    });
  }
  if (b === 'clear')
    props.push({
      id: 'hw-barrier',
      kind: 'gate',
      x: SITES.barrier.x,
      z: SITES.barrier.z,
      label: 'Blue Room barrier',
      status: 'idle',
    });
  if (b === 'shutters' || b === 'hall')
    props.push({ id: 'hw-closure', kind: 'gate', x: -80, z: -158, label: 'Street closed', status: 'idle' });
  props.push(...access);
  return {
    id: 'hw-' + mission,
    title: HIGH_WATER[mission],
    phase: b,
    accent: mission === 'M15' ? 0xd8ab62 : 0xb3ae82,
    progress: highObjective(s)?.progress ?? 0,
    props,
  };
}
