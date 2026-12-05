import { WEAPONS } from '../weapon-catalog';
import { resolveVehicleModel } from '../vehicle-catalog';
import { MARR_MODEL } from '../m05-content';
import { policeAgencyMayRespond, policeUnitProfile, type PoliceAgency } from '../police-fleet';
import { createActor, walkTo, type ActorEmit } from './actors';
import { incomingFireHeights, playerCombatTarget } from './cover';
import { applyPlayerDamage, hasCombatStatus, rayActor, traceShot } from './combat';
import { hearOpponent, partnerPosition, searchWaypoint, seeOpponent } from './enemy-attention';
import { clearFootSegment } from './foot-navigation';
import { streetLineOfSight } from './street-senses';
import { policeIdentifies } from './police-identification';
import { seekerLineOfSight } from './weapon-targeting';
import { activeFootResponders, assignCrewDriver, crewExitPositions, crewMayPursue, crewMemberFor, ensurePoliceCrew,
  holdCrewVehicle, MAX_FOOT_RESPONDERS, nextCrewMember } from './police-crew';
import type { Equipment } from '../arsenal';
import type { GameState, NpcState, Vec2, VehicleState, WorldDefinition } from './types';
import { crossesVehicle, distanceToVehicle, pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';

export { ensurePoliceCrew } from './police-crew';

export const ARREST_RANGE = 2.15;
export const ARREST_HOLD = 3.2;
const SURRENDER_HOLD = 1.35;
const PATROL_STOP_SPEED = 1.15;
const FIRE_RANGE = 30;
const AIM_TIME = .72;
const TACKLE_WINDUP = .58;
export const TACKLE_TIME = .23;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const headingTo = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, from.z - to.z);

/** An officer's assignment stays live when their patrol car is empty or wrecked. */
export interface FootPursuit {
  carId?: string;
  modelId?: string;
  agency?: PoliceAgency;
  crewSeat?: number;
  plainclothes?: boolean;
  action: 'chase' | 'search' | 'aim' | 'tackle-windup' | 'tackle' | 'restrain' | 'return';
  timeClose: number;
  timeStopped: number;
  holdTarget: string | null;
  recoil: number;
  /** Acquisition progress before an officer commits to a new approach. */
  sightProgress?: number;
}

export function footPursuit(carId?: string): FootPursuit {
  return { carId, action: 'chase', timeClose: 0, timeStopped: 0, holdTarget: null, recoil: 0, sightProgress: 0 };
}

export function isStreetFirearm(id: Equipment): boolean {
  return id === 'kingfisher' || id === 'switchback' || id === 'coachlight' || id === 'roman-candle';
}

export function isCatalogFirearm(id: GameState['combat']['equipped']): boolean {
  return id !== 'unarmed' && WEAPONS[id].effect !== 'stun' && (WEAPONS[id].mode === 'hitscan' || WEAPONS[id].mode === 'projectile');
}

export function policeMayFire(s: GameState): boolean {
  const firing = !s.player.vehicleId && (s.foot.attackHeld || s.combat.attackHeld) &&
    (isStreetFirearm(s.arsenal.equipped) || isCatalogFirearm(s.combat.equipped));
  // An ordinary two-star stop remains an arrest. A weapon in hand is not,
  // by itself, permission for every responding officer to open fire.
  return s.wanted.tier >= 3 || !!s.wanted.firedOnPeople || firing;
}

/** A shot at a person counts even if it narrowly misses. Sound by itself is a dispatch report. */
export function firedOnPeople(s: GameState, from: Vec2, to: Vec2, world: WorldDefinition): boolean {
  const dx = to.x - from.x, dz = to.z - from.z, lengthSq = dx * dx + dz * dz;
  const fromY = (from as Vec2 & { y?: number }).y ?? 1.25;
  const toY = (to as Vec2 & { y?: number }).y ?? 1.25, dy = toY - fromY;
  if (lengthSq < .01 && Math.abs(dy) < .1) return false;
  const atBodyHeight = (y: number, bottom: number, top: number) => y >= bottom - .15 && y <= top + .15;
  const inLine = (p: Vec2, radius: number, bottom = 0, top = 2.1, airborne = false) => {
    // Near-vertical seeker segments have no useful horizontal projection.
    const along = lengthSq < .01 ? ((bottom + top) / 2 - fromY) / dy
      : ((p.x - from.x) * dx + (p.z - from.z) * dz) / lengthSq;
    if (along <= 0) return false;
    const t = Math.min(1, along);
    const nearest = { x: from.x + dx * t, z: from.z + dz * t, y: fromY + dy * t };
    if (!atBodyHeight(nearest.y, bottom, top) || distance(nearest, p) >= radius) return false;
    if (airborne) {
      const body = { x: p.x, z: p.z, y: Math.max(bottom, Math.min(top, nearest.y)) };
      return seekerLineOfSight(nearest, body, world);
    }
    return clearFootSegment(nearest, p, world, 0) && streetLineOfSight(s, nearest, p, world);
  };
  return s.crowd.some(ped => ped.health > 0 && inLine(ped, 1.15)) || s.peds.some(actor => actor.health > 0 &&
    (actor.role === 'officer' || actor.role === 'worker' || actor.role === 'incident-local') &&
    actor.mode !== 'riding' && actor.mode !== 'safe' && actor.mode !== 'downed' && inLine(actor, 1.15)) ||
    s.vehicles.some(car => {
      if (car.health <= 0 || car.driver !== 'traffic' && car.driver !== 'police') return false;
      const bottom = car.flight?.altitude ?? 0;
      // Ordinary ground shots retain their existing near-miss behavior even
      // beside cars with bodywork below the default 1.25 m muzzle height.
      const top = bottom + Math.max(1.25, resolveVehicleModel(car).visual.height);
      return inLine(car, 1.7, bottom, top, !!car.flight) ||
        atBodyHeight(toY, bottom, top) && distanceToVehicle(to, car.flight ? { ...car, flight: undefined } : car) < .15;
    });
}

export function availableOfficer(s: GameState, officer: NpcState): boolean {
  return !!officer.pursuit && officer.health > 0 &&
    !['retreat', 'downed', 'riding', 'safe'].includes(officer.mode) && officer.stunTimer <= 0 &&
    !hasCombatStatus(s, officer.id, 'stun');
}

function withinPoliceView(observer: Vec2 & { heading: number }, target: Vec2, range: number, halfAngle: number): boolean {
  const gap = distance(observer, target);
  if (gap >= range) return false;
  // Peripheral awareness is reliable at conversational distance; farther away,
  // officers must actually be looking toward the suspect.
  if (gap < 5) return true;
  const facing = (target.x - observer.x) * Math.sin(observer.heading) - (target.z - observer.z) * Math.cos(observer.heading);
  return facing > Math.cos(halfAngle) * gap;
}

export function officerCanSee(s: GameState, officer: NpcState, target: Vec2, w: WorldDefinition): boolean {
  if (!availableOfficer(s, officer) || (s.vehicles.find(ride => ride.id === s.player.vehicleId)?.flight?.altitude ?? 0) > 1.8) return false;
  const tracking = officer.attention?.cue === 'sight' && s.time - officer.attention.observedAt < 1.2;
  const range = s.wanted.tier <= 1 ? 36 : s.wanted.tier === 2 ? 40 : 46;
  return withinPoliceView(officer, target, range, tracking ? 2.05 : 1.55) && streetLineOfSight(s, officer, target, w);
}

export function patrolCanSee(s: GameState, car: VehicleState, target: Vec2, w: WorldDefinition): boolean {
  if (car.flight || (s.vehicles.find(ride => ride.id === s.player.vehicleId)?.flight?.altitude ?? 0) > 5) return false;
  const range = s.wanted.tier <= 1 ? 38 : s.wanted.tier === 2 ? 42 : 46;
  return car.role === 'police' && car.driver === 'police' && car.health > 0 && !car.damage?.burning &&
    (!car.policeCrew || !car.policeCrew.detached && car.policeCrew.members.some(member =>
      member.station === 'driver' && member.state === 'aboard' && member.health > 0)) &&
    !hasCombatStatus(s, car.id, 'stun') && withinPoliceView(car, target, range, s.wanted.phase === 'pursuit' ? 2.05 : 1.7) &&
    streetLineOfSight(s, car, target, w);
}

function clearExit(s: GameState, car: VehicleState, p: Vec2, w: WorldDefinition): boolean {
  return clearFootSegment(car, p, w, .18) && clearFootSegment(p, p, w, .65) &&
    !s.vehicles.some(other => pointVehicleContact(p, .65, other) || other !== car && crossesVehicle(car, p, other, .65));
}

function exitHasRoom(s: GameState, p: Vec2): boolean {
  return !s.peds.some(ped => ped.health > 0 && !['riding', 'safe'].includes(ped.mode) && distance(ped, p) < 1.3) &&
    !s.crowd.some(ped => ped.health > 0 && distance(ped, p) < 1.3) &&
    (s.player.vehicleId !== null || distance(s.player, p) > 1.3);
}

function crewExitForPursuit(s: GameState, car: VehicleState, target: Vec2, w: WorldDefinition): Vec2 | undefined {
  const member = nextCrewMember(car);
  const positions = member && (car.policeCrew?.members.length ?? 0) > 1 ? crewExitPositions(car, member) : vehicleExitPositions(car);
  return positions.filter(p => clearExit(s, car, p, w) && distance(p, target) > ARREST_RANGE && exitHasRoom(s, p))
    .sort((a, b) => Number(clearFootSegment(b, target, w, .3)) - Number(clearFootSegment(a, target, w, .3)) ||
      distance(a, target) - distance(b, target))[0];
}

/** Brake only when the officer has a safe place to get out. Foot routing handles the next leg. */
export function patrolExitForPursuit(s: GameState, car: VehicleState, target: Vec2, w: WorldDefinition): Vec2 | undefined {
  if (car.flight || car.marine || activeFootResponders(s) >= MAX_FOOT_RESPONDERS) return;
  if (s.wanted.phase !== 'pursuit' && s.wanted.phase !== 'search' || car.driver !== 'police' ||
    car.health <= 0 || car.damage?.burning || hasCombatStatus(s, car.id, 'stun')) return;
  const crew = ensurePoliceCrew(car);
  if (crew && (crew.detached || crew.mode !== 'aboard' || !crewMayPursue(s, crew) ||
    s.time < crew.nextDeployAt || !nextCrewMember(car))) return;
  const ride = s.vehicles.find(candidate => candidate.id === s.player.vehicleId);
  const identified = policeIdentifies(s, car.id);
  if (identified && (ride?.flight?.altitude ?? 0) > 1.8) return;
  const report = s.wanted.lastKnown;
  const closeToReport = distance(car, report) < 17;
  // A crowded pavement or stopped queue can block the final car approach.
  // Once safely stopped, let the officer cover that short distance on foot.
  const approachRange = car.speed <= .8 ? 32 : 18;
  const seesTarget = identified && distance(car, target) < approachRange && patrolCanSee(s, car, target, w);
  if (seesTarget && ride && ride.speed >= PATROL_STOP_SPEED || !seesTarget && !closeToReport) return;
  const destination = seesTarget ? target : report;
  return crewExitForPursuit(s, car, destination, w);
}

export function deployFootOfficer(s: GameState, car: VehicleState, door: Vec2, emit: ActorEmit): void {
  if (car.role !== 'police' || car.driver === 'player' || car.id === s.player.vehicleId || car.flight || car.marine) return;
  const crew = ensurePoliceCrew(car), member = nextCrewMember(car);
  if (!crew || !member || crew.detached || crew.mode === 'regrouping' || !crewMayPursue(s, crew) ||
    s.time < crew.nextDeployAt || (crew.members.length > 1 && car.speed > .8) || car.health <= 0 || car.damage?.burning ||
    activeFootResponders(s) >= MAX_FOOT_RESPONDERS || !exitHasRoom(s, door)) return;
  // Repeated callers cannot recreate a casualty or deploy an already assigned person.
  const existing = s.peds.find(actor => actor.id === member.officerId);
  if (existing) {
    member.health = existing.health; member.state = existing.health > 0 ? 'deployed' : 'dead';
    crew.mode = nextCrewMember(car) ? 'deploying' : 'deployed';
    crew.nextDeployAt = s.time + policeUnitProfile(car.modelId).deployInterval;
    holdCrewVehicle(car);
    return;
  }
  const officer = createActor(member.officerId, 'officer', door, headingTo(door, s.wanted.lastKnown));
  officer.health = member.health;
  officer.pursuit = footPursuit(car.id);
  officer.pursuit.modelId = car.modelId; officer.pursuit.agency = crew.agency; officer.pursuit.crewSeat = member.seat;
  officer.pursuit.plainclothes = car.modelId === MARR_MODEL;
  officer.mode = 'chase';
  hearOpponent(officer, s.wanted.lastKnown, s.time, 'call');
  if (crew.members.length > 1) officer.searchTimer = 10;
  s.peds.push(officer);
  member.state = 'deployed';
  crew.mode = nextCrewMember(car) ? 'deploying' : 'deployed';
  crew.nextDeployAt = s.time + policeUnitProfile(car.modelId).deployInterval;
  holdCrewVehicle(car);
  emit('vehicle', 'police_dismount', { x: door.x, z: door.z, ref: car.id });
}

/** Continue a fixed roster after its driver dismounts; reconcile before any new release. */
export function updatePoliceCrews(s: GameState, _dt: number, w: WorldDefinition, emit: ActorEmit): void {
  if (s.recoveryTimer > 0 || s.player.health <= 0) return;
  for (const car of s.vehicles) {
    const crew = car.policeCrew;
    if (!crew) continue;
    for (const member of crew.members) {
      if (member.state === 'deployed' || member.state === 'returning') {
        const officer = s.peds.find(actor => actor.id === member.officerId);
        if (!officer) { member.state = 'missing'; member.health = 0; }
        else if (officer.health <= 0 || officer.mode === 'downed' || officer.mode === 'retreat') {
          member.state = 'dead'; member.health = 0;
        } else {
          member.health = officer.health;
          member.state = officer.pursuit?.action === 'return' ? 'returning' : 'deployed';
        }
      } else if (member.state === 'aboard' && (car.health <= 0 || car.damage?.exploded)) {
        member.state = 'dead'; member.health = 0;
      }
    }
    // An ownership change cannot carry a hidden responder pool into another scene.
    if (car.role !== 'police' || car.driver === 'player' || car.id === s.player.vehicleId) {
      crew.detached = true;
      for (const member of crew.members) if (member.state === 'aboard') { member.state = 'missing'; member.health = 0; }
      continue;
    }
    if (crew.detached) continue;
    const outside = crew.members.some(member => member.state === 'deployed' || member.state === 'returning');
    if (!crewMayPursue(s, crew) && s.trafficLaw?.stop?.patrolId !== car.id) {
      car.siren = false;
      if (crew.mode !== 'aboard') crew.mode = 'regrouping';
    }
    if (car.health <= 0) { holdCrewVehicle(car); continue; }
    if (crew.mode === 'aboard') continue;
    holdCrewVehicle(car);
    if (car.damage?.burning) continue;
    if (crew.mode === 'regrouping') {
      if (!outside) {
        crew.mode = 'aboard'; crew.nextDeployAt = s.time + 2;
        if (assignCrewDriver(car)) {
          car.driver = 'police'; car.aiTimer = 0;
          car.siren = crewMayPursue(s, crew);
        }
      }
      continue;
    }
    if (!nextCrewMember(car)) { crew.mode = 'deployed'; continue; }
    if (!crewMayPursue(s, crew) || s.wanted.phase === 'alert' || s.time < crew.nextDeployAt ||
      activeFootResponders(s) >= MAX_FOOT_RESPONDERS || hasCombatStatus(s, car.id, 'stun')) continue;
    const door = crewExitForPursuit(s, car, s.wanted.lastKnown, w);
    if (door) deployFootOfficer(s, car, door, emit);
    else crew.nextDeployAt = s.time + .2;
  }
}

function reachable(s: GameState, a: Vec2, b: Vec2, w: WorldDefinition): boolean {
  return clearFootSegment(a, b, w, .18) && streetLineOfSight(s, a, b, w) &&
    !s.vehicles.some(car => crossesVehicle(a, b, car, .2));
}

function approachDoor(s: GameState, officer: NpcState, car: VehicleState, w: WorldDefinition): Vec2 | undefined {
  return vehicleExitPositions(car).filter(p => clearExit(s, car, p, w))
    .map(point => ({ point, direct: reachable(s, officer, point, w), distance: distance(officer, point) }))
    .sort((a, b) => Number(b.direct) - Number(a.direct) || a.distance - b.distance)[0]?.point;
}

function resetHold(foot: FootPursuit): void {
  foot.timeClose = 0; foot.timeStopped = 0; foot.holdTarget = null;
}

/** The windup commits a direction. Only a clear forward collision lands the tackle. */
export function advanceTackle(s: GameState, officer: NpcState, dt: number, w: WorldDefinition): boolean {
  const target = s.player;
  const dx = Math.sin(officer.heading), dz = -Math.cos(officer.heading);
  const ahead = { x: officer.x + dx * 9 * dt, z: officer.z + dz * 9 * dt };
  if (clearFootSegment(officer, ahead, w) && reachable(s, officer, ahead, w) && distance(ahead, target) > 1) {
    officer.x = ahead.x; officer.z = ahead.z; officer.moving = true;
  }
  const forward = (target.x - officer.x) * dx + (target.z - officer.z) * dz;
  const gap = distance(officer, target);
  return !s.player.vehicleId && s.foot.dodgeTimer === 0 && forward > 0 && forward >= gap * .55 &&
    gap < 1.45 && reachable(s, officer, target, w);
}

export function subduePlayer(s: GameState, officer: NpcState, tackled: boolean, emit: ActorEmit): void {
  if (s.recoveryTimer > 0 || s.player.health <= 0) return;
  const taken = s.campaign.courtesy === 'escape' || s.campaign.courtesy === 'seized';
  officer.pursuit ??= footPursuit();
  officer.pursuit.action = 'restrain';
  officer.mode = 'chase'; officer.moving = false;
  officer.heading = headingTo(officer, s.player);
  s.wanted.arrestingOfficerId = officer.id;
  s.player.moving = false; s.player.sprinting = false; s.foot.dodgeTimer = 0;
  s.recoveryTimer = taken ? 1.6 : 1.4;
  s.recoveryReason = taken ? 'taken' : 'arrested';
  if (tackled) emit('combat', 'police_tackle_land', { x: s.player.x, z: s.player.z, ref: officer.id });
  emit('recovery', taken ? 'm05_taken' : 'arrested', {
    ref: officer.id, text: taken ? 'Taken. Marr’s men got the cuffs on. Back to the last checkpoint.' : 'Busted. Returning to your last checkpoint.',
  });
}

function fireAtPlayer(s: GameState, officer: NpcState, w: WorldDefinition, emit: ActorEmit): void {
  const dx = Math.sin(officer.heading), dz = -Math.cos(officer.heading);
  const heights = incomingFireHeights(s, officer, FIRE_RANGE);
  const trace = traceShot(s, officer, dx, dz, heights.range, w, officer.id, heights.height, heights.endHeight);
  const hit = rayActor(officer, dx, dz, playerCombatTarget(s), Math.max(0, trace.distance - .001));
  // Crossing bystanders, animals or another officer cancel the shot.
  if (!hit && (trace.kind === 'civilian' || trace.kind === 'npc' || trace.kind === 'animal')) return;
  const length = hit?.distance ?? trace.distance;
  const x = officer.x + dx * length, z = officer.z + dz * length;
  const muzzle = Math.min(.65, length);
  officer.pursuit!.recoil = .16;
  emit('combat', 'police_shot', { x, z, ref: officer.id,
    shot: { weapon: 'service-pistol', fromX: officer.x + dx * muzzle, fromZ: officer.z + dz * muzzle, toX: x, toZ: z,
      fromY: heights.height + (heights.endHeight - heights.height) * muzzle / heights.range,
      toY: heights.height + (heights.endHeight - heights.height) * length / heights.range,
      hitKind: hit ? 'flesh' : trace.kind === 'world' ? 'concrete' : trace.kind === 'vehicle' ? 'metal' : 'none' } });
  if (!hit) return;
  const damage = applyPlayerDamage(s, 15);
  emit('combat', 'damage_impact', { x, z, value: damage, impact: {
    source: 'firearm', targetKind: 'player', targetId: 'player', instigatorId: officer.id,
    directionX: dx, directionZ: dz, damage, fatal: s.player.health <= 0, strength: .46,
  } });
}

function returnToCar(s: GameState, officer: NpcState, car: VehicleState | undefined, dt: number, w: WorldDefinition): boolean {
  officer.pursuit!.action = 'return'; officer.mode = 'patrol';
  if (!car || car.health <= 0 || car.damage?.burning || car.role !== 'police' || car.driver !== null ||
    car.id === s.player.vehicleId || car.speed >= PATROL_STOP_SPEED) return false;
  const crew = car.policeCrew, member = crewMemberFor(car, officer);
  if (crew && (crew.detached || !member || member.state === 'dead' || member.state === 'missing')) return false;
  if (crew && member) { crew.mode = 'regrouping'; member.state = 'returning'; holdCrewVehicle(car); }
  const door = member && crew!.members.length > 1 ? crewExitPositions(car, member)
    .filter(p => clearExit(s, car, p, w))
    .sort((a, b) => Number(reachable(s, officer, b, w)) - Number(reachable(s, officer, a, w)) ||
      distance(officer, a) - distance(officer, b))[0] : approachDoor(s, officer, car, w);
  if (!door) return false;
  if (distance(officer, door) <= .65 && reachable(s, officer, door, w)) {
    if (member) { member.state = 'aboard'; member.health = officer.health; }
    else {
      car.driver = 'police'; car.aiTimer = 0; car.stuckTimer = 0; car.reverseTimer = 0;
      car.siren = s.wanted.phase !== 'clear' && s.wanted.phase !== 'cooldown';
    }
    return true;
  }
  walkTo(officer, door, 4.1, dt, s, w, .5);
  return false;
}

/** A small contact team acts while the rest of the squad contains nearby approaches. */
function hasEngagementSlot(s: GameState, officer: NpcState, target: Vec2, ranged: boolean): boolean {
  const committed = (actor: NpcState) => actor.pursuit!.action === 'aim' || actor.pursuit!.action === 'tackle' ||
    actor.pursuit!.action === 'tackle-windup' || actor.pursuit!.timeClose > 0;
  const candidates = s.peds.filter(actor => availableOfficer(s, actor) && actor.pursuit!.action !== 'return' &&
    (actor === officer || (actor.pursuit!.sightProgress ?? 0) >= 1 && actor.attention?.cue === 'sight' &&
      s.time - actor.attention.observedAt < .5) && distance(actor, target) < (ranged ? FIRE_RANGE : 45) &&
    (!ranged || distance(actor, target) >= 3.5))
    .sort((a, b) => Number(committed(b)) - Number(committed(a)) || distance(a, target) - distance(b, target) || a.id.localeCompare(b.id));
  const capacity = ranged ? 3 : 1, perUnit = new Map<string, number>();
  let chosen = 0;
  for (const candidate of candidates) {
    const unit = candidate.pursuit!.carId ?? candidate.id, assigned = perUnit.get(unit) ?? 0;
    if (ranged && assigned >= 2) continue;
    if (candidate === officer) return true;
    perUnit.set(unit, assigned + 1);
    if (++chosen >= capacity) return false;
  }
  return false;
}

function containmentPosition(s: GameState, officer: NpcState, target: Vec2, ranged: boolean, w: WorldDefinition): Vec2 {
  const partners = s.peds.filter(actor => availableOfficer(s, actor) && actor.pursuit!.action !== 'return' &&
    distance(actor, target) < 46).sort((a, b) => a.id.localeCompare(b.id));
  const slot = Math.max(0, partners.indexOf(officer));
  const ring = Math.floor(slot / 8), radius = (ranged ? 11 : 4.2) + ring * 3.2;
  const yaw = slot * Math.PI * 2 / Math.min(8, Math.max(1, partners.length)) + ring * .4;
  let routed: Vec2 | undefined;
  for (const turn of [0, .35, -.35, .7, -.7]) {
    const point = { x: target.x + Math.sin(yaw + turn) * radius, z: target.z - Math.cos(yaw + turn) * radius };
    if (!clearFootSegment(point, point, w, .65) || s.vehicles.some(car => pointVehicleContact(point, .65, car)) ||
      s.peds.some(other => other !== officer && other.health > 0 && distance(other, point) < 1.3)) continue;
    if (reachable(s, officer, point, w)) return point;
    routed ??= point;
  }
  // Rear passengers must be allowed to route around their own truck rather than
  // standing at the tailgate because no direct segment reaches the perimeter.
  return routed ?? officer;
}

function squadSearchWaypoint(officer: NpcState, s: GameState, w: WorldDefinition, dt: number): Vec2 | undefined {
  const seat = officer.pursuit?.crewSeat ?? 0, mind = officer.attention;
  if (seat > 0 && mind && !mind.waypoint && officer.searchTimer > 0) {
    const radius = 3.5 + (seat % 3) * 2;
    const yaw = mind.bearing + seat * 2.4 + mind.stop * .8;
    const point = { x: officer.lastKnown.x + Math.sin(yaw) * radius, z: officer.lastKnown.z - Math.cos(yaw) * radius };
    if (clearFootSegment(officer.lastKnown, point, w) && clearFootSegment(point, point, w, .65) &&
      !s.vehicles.some(car => pointVehicleContact(point, .65, car))) mind.waypoint = point;
  }
  return searchWaypoint(officer, s, w, dt);
}

export function stepFootOfficer(s: GameState, officer: NpcState, playerCar: VehicleState | undefined, stopped: boolean, dt: number,
  w: WorldDefinition, emit: ActorEmit, takeFromCar: (door: Vec2) => boolean): boolean {
  const foot = officer.pursuit!;
  foot.recoil = Math.max(0, foot.recoil - dt);
  if (!availableOfficer(s, officer)) {
    if (officer.health > 0) { foot.action = 'chase'; officer.actionTimer = 0; }
    resetHold(foot); foot.sightProgress = 0;
    return false;
  }
  const car = s.vehicles.find(candidate => candidate.id === foot.carId);
  const target = playerCar ?? s.player;
  // Road citations have their own outcome. The ordinary arrest timer, tackle
  // and firearm branches must never run while an officer is writing a ticket.
  const trafficStop = s.trafficLaw?.stop;
  if (trafficStop?.officerId === officer.id && s.wanted.phase === 'clear') {
    resetHold(foot); foot.sightProgress = 0; foot.action = 'chase';
    officer.mode = 'patrol'; officer.actionTimer = 0;
    const contact = playerCar && playerCar.speed < .8 ? approachDoor(s, officer, playerCar, w)
      : !playerCar ? target : undefined;
    if (contact && distance(officer, contact) > (playerCar ? .8 : 1.65))
      walkTo(officer, contact, 2.8, dt, s, w, playerCar ? .65 : 1.5);
    officer.heading = headingTo(officer, target);
    return false;
  }
  const identified = policeIdentifies(s, officer.id);
  if (identified && (playerCar?.flight?.altitude ?? 0) > 1.8) {
    resetHold(foot); foot.sightProgress = 0;
    return returnToCar(s, officer, car, dt, w);
  }
  const active = s.wanted.phase === 'pursuit' || s.wanted.phase === 'search' || s.wanted.phase === 'alert';
  const agencyEligible = policeAgencyMayRespond(foot.agency ?? 'city', s.wanted.tier);
  if (!active || !agencyEligible || car?.policeCrew?.mode === 'regrouping' ||
    identified && playerCar && playerCar.speed > 8 && car && distance(officer, car) < 23 && distance(officer, target) > 12) {
    resetHold(foot); foot.sightProgress = 0;
    return returnToCar(s, officer, car, dt, w);
  }
  const gap = distance(officer, target), visible = identified && officerCanSee(s, officer, target, w);
  const acquisition = gap < 5 ? .28 : s.wanted.tier <= 2 ? .7 : .45;
  foot.sightProgress = visible ? Math.min(1, (foot.sightProgress ?? 0) + dt / acquisition) : Math.max(0, (foot.sightProgress ?? 0) - dt * 2);
  const acquired = visible && foot.sightProgress >= 1;
  const door = playerCar && visible && playerCar.speed < PATROL_STOP_SPEED
    ? approachDoor(s, officer, playerCar, w) : undefined;
  if (visible) seeOpponent(officer, target, 'player', s, w, false);
  const dodging = s.foot.dodgeTimer > 0;
  const canFire = !playerCar && acquired && gap >= 3.5 && gap < FIRE_RANGE && policeMayFire(s);
  const coordinated = (foot.crewSeat !== undefined && policeUnitProfile(foot.modelId).crewSize > 1) || s.wanted.tier >= 3;
  if (acquired && coordinated && !hasEngagementSlot(s, officer, target, canFire)) {
    resetHold(foot); foot.action = 'chase'; officer.mode = 'chase'; officer.actionTimer = 0;
    walkTo(officer, containmentPosition(s, officer, target, canFire, w), 5.2, dt, s, w, .7);
    officer.heading = headingTo(officer, target);
    return false;
  }
  if (foot.action === 'aim') {
    if (canFire && s.wanted.phase === 'pursuit') {
      if (officer.actionTimer > .24) officer.heading = headingTo(officer, target);
      if (officer.actionTimer > 0) return false;
      if (!dodging) fireAtPlayer(s, officer, w, emit);
      officer.attackCooldown = 1.3;
    }
    foot.action = 'chase';
  }
  if (foot.action === 'tackle-windup' || foot.action === 'tackle') {
    if (!playerCar && acquired && !canFire && s.wanted.phase === 'pursuit') {
      if (foot.action === 'tackle-windup' && officer.actionTimer > 0) return false;
      if (foot.action === 'tackle-windup') { foot.action = 'tackle'; officer.actionTimer = TACKLE_TIME; }
      if (officer.actionTimer > 0) {
        if (advanceTackle(s, officer, dt, w)) subduePlayer(s, officer, true, emit);
        return false;
      }
    }
    foot.action = 'chase'; officer.attackCooldown = 1.35;
  }
  if (!acquired) {
    resetHold(foot);
    foot.action = 'search'; officer.mode = 'suspicious';
    if (visible) { officer.heading = headingTo(officer, target); return false; }
    const goal = squadSearchWaypoint(officer, s, w, dt);
    if (goal) walkTo(officer, goal, 3.8, dt, s, w, .55);
    return false;
  }
  officer.mode = 'chase';
  // One officer makes contact while a partner contains the approach. This also
  // stops two arrest timers from advancing as officers crowd the same doorway.
  const support = !canFire && s.wanted.tier <= 2 ? partnerPosition(officer, target, 'player', s, w) : undefined;
  if (support) {
    resetHold(foot); foot.action = 'chase';
    walkTo(officer, support, 5.2, dt, s, w, .7);
    officer.heading = headingTo(officer, target);
    return false;
  }
  // A car can be surrounded by geometry. Without a usable exit the officer can only track it.
  const contact = playerCar ? door : target;
  const close = !!contact && distance(officer, contact) <= (playerCar ? 1.05 : ARREST_RANGE) && reachable(s, officer, contact, w);
  if (s.wanted.phase === 'pursuit' && close && !dodging && (!playerCar || stopped) && !canFire) {
    const holdTarget = playerCar?.id ?? 'player';
    if (foot.holdTarget !== holdTarget) resetHold(foot);
    foot.holdTarget = holdTarget;
    foot.timeClose += dt;
    foot.timeStopped = stopped ? foot.timeStopped + dt : 0;
    const progress = Math.max(foot.timeClose / ARREST_HOLD, foot.timeStopped / SURRENDER_HOLD);
    if (progress > s.wanted.captureTimer / ARREST_HOLD) {
      s.wanted.captureTimer = progress * ARREST_HOLD;
      s.wanted.arrestingOfficerId = officer.id;
    }
    if (progress >= 1 && (!door || takeFromCar(door))) {
      subduePlayer(s, officer, false, emit);
      return false;
    }
  } else resetHold(foot);
  if (canFire && officer.attackCooldown <= 0 && s.wanted.phase === 'pursuit') {
    officer.heading = headingTo(officer, target);
    officer.mode = 'windup'; officer.actionTimer = AIM_TIME; foot.action = 'aim';
    return false;
  }
  if (!playerCar && !stopped && !s.player.sprinting && !dodging && !canFire && !close && gap > ARREST_RANGE && gap < 3.1 &&
    officer.attackCooldown <= 0 && s.wanted.phase === 'pursuit' && reachable(s, officer, target, w)) {
    officer.heading = headingTo(officer, target);
    officer.mode = 'windup'; officer.actionTimer = TACKLE_WINDUP; foot.action = 'tackle-windup';
    return false;
  }
  foot.action = 'chase';
  const pace = s.wanted.tier <= 1 ? 6.2 : s.wanted.tier === 2 ? 6.8 : 7.4;
  if (door) walkTo(officer, door, Math.min(pace, 6.2), dt, s, w, .65);
  else if (!playerCar && (!canFire || gap > 16)) walkTo(officer, target, pace, dt, s, w, 1.4);
  if (!officer.moving) officer.heading = headingTo(officer, contact ?? target);
  return false;
}
