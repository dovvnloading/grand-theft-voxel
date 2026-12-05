import { WEAPONS } from '../weapon-catalog';
import { resolveVehicleModel } from '../vehicle-catalog';
import { MARR_MODEL } from '../m05-content';
import { NO_SCRIPT, noScriptActorDefinition } from '../no-script';
import { policeAgencyMayRespond, policeUnitProfile, type PoliceAgency } from '../police-fleet';
import { createActor, damageNpc, walkTo, type ActorEmit } from './actors';
import { clearCoverSight, incomingFireHeights, playerCombatTarget } from './cover';
import { applyPlayerDamage, hasCombatStatus, rayActor, smokeBlocksSight, traceShot } from './combat';
import { clearCombatTactics, stepCombatTactics } from './combat-tactics';
import { hearOpponent, partnerPosition, searchWaypoint, seeOpponent } from './enemy-attention';
import { clearFootSegment } from './foot-navigation';
import { streetLineOfSight } from './street-senses';
import { impactStreetProp } from './street-damage';
import { policeIdentifies } from './police-identification';
import { partnerActor } from './partner';
import { policeHuntOrder, policeHuntRouteFailed, recordPoliceHuntBehavior, reportPoliceHuntProgress } from './police-hunt';
import { behaviorAction, behaviorCondition, behaviorSelector, behaviorSequence, tickBehaviorTree,
  type BehaviorStatus } from './police-behavior';
import type { PoliceHuntOrder } from '../police-hunt';
import type { PoliceSightObservation, SuspectObservation } from '../police-identification';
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
  action: 'chase' | 'search' | 'cover' | 'aim' | 'tackle-windup' | 'tackle' | 'restrain' | 'contain' | 'surrender' | 'return';
  timeClose: number;
  timeStopped: number;
  holdTarget: string | null;
  recoil: number;
  /** Acquisition progress before an officer commits to a new approach. */
  sightProgress?: number;
  /** Local sight memory; a concealed transfer cannot change this officer's tactics. */
  observedVehicleId?: string | null;
  huntOrderKey?: string;
  huntScanTime?: number;
  huntTarget?: Vec2;
  huntApproach?: Vec2;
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

export function officerCanSee(s: GameState, officer: NpcState, target: Vec2, w: WorldDefinition,
  targetAltitude = s.vehicles.find(ride => ride.id === s.player.vehicleId)?.flight?.altitude ?? 0): boolean {
  if (!availableOfficer(s, officer) || targetAltitude > 1.8) return false;
  const tracking = officer.attention?.cue === 'sight' && s.time - officer.attention.observedAt < 1.2;
  const range = s.wanted.tier <= 1 ? 36 : s.wanted.tier === 2 ? 40 : 46;
  return withinPoliceView(officer, target, range, tracking ? 2.05 : 1.55) && streetLineOfSight(s, officer, target, w);
}

export function patrolCanSee(s: GameState, car: VehicleState, target: Vec2, w: WorldDefinition,
  targetAltitude = s.vehicles.find(ride => ride.id === s.player.vehicleId)?.flight?.altitude ?? 0): boolean {
  if (car.flight || targetAltitude > 5) return false;
  const range = s.wanted.tier <= 1 ? 38 : s.wanted.tier === 2 ? 42 : 46;
  return car.role === 'police' && car.driver === 'police' && car.health > 0 && !car.damage?.burning &&
    (!car.policeCrew || !car.policeCrew.detached && car.policeCrew.members.some(member =>
      member.station === 'driver' && member.state === 'aboard' && member.health > 0)) &&
    !hasCombatStatus(s, car.id, 'stun') && withinPoliceView(car, target, range, s.wanted.phase === 'pursuit' ? 2.05 : 1.7) &&
    streetLineOfSight(s, car, target, w);
}

export interface NoScriptPartnerPoliceContact {
  actor: NpcState;
  suspect: SuspectObservation;
  observers: PoliceSightObservation[];
}

/** Only a participating, exposed person is an additional suspect. Seeing a
 * passenger's car is not seeing its occupant, and the other lead's aircraft
 * altitude cannot conceal this person's feet from a street observer. */
export function noScriptPartnerPoliceContact(s: GameState, w: WorldDefinition): NoScriptPartnerPoliceContact | undefined {
  const incident = s.noScript?.active, partner = s.partner, lead = partner?.lead, actor = partnerActor(s);
  if (!incident || s.wanted.phase === 'clear' || partner?.phase !== 'together' || !lead ||
    partner.leader !== s.protagonists.active || !incident.participants.includes(lead) ||
    !(incident.carriers[lead] > 0 || s.protagonists.switchedAt >= incident.startedAt) ||
    !actor || actor.health <= 0 || actor.vehicleId || ['riding', 'safe', 'downed'].includes(actor.mode)) return;
  const observers: PoliceSightObservation[] = [];
  for (const car of s.vehicles) {
    if (car.flight || car.marine || car.policeCrew?.detached ||
      !policeAgencyMayRespond(policeUnitProfile(car.modelId).agency, s.wanted.tier) ||
      !patrolCanSee(s, car, actor, w, 0)) continue;
    observers.push({ id: car.id, kind: 'ground', x: car.x, z: car.z, visible: true });
  }
  for (const officer of s.peds) {
    if (!officer.pursuit?.carId || officer.pursuit.action === 'return' ||
      !policeAgencyMayRespond(officer.pursuit.agency ?? 'city', s.wanted.tier) ||
      !officerCanSee(s, officer, actor, w, 0)) continue;
    observers.push({ id: officer.id, kind: 'foot', x: officer.x, z: officer.z, visible: true });
  }
  return { actor, observers, suspect: { subject: { kind: 'person', protagonist: lead },
    at: { x: actor.x, z: actor.z }, observedAt: s.time } };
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
  const report = s.wanted.lastKnown;
  const closeToReport = distance(car, report) < 17;
  // A crowded pavement or stopped queue can block the final car approach.
  // Once safely stopped, let the officer cover that short distance on foot.
  const approachRange = car.speed <= .8 ? 32 : 18;
  const seesTarget = identified && distance(car, target) < approachRange && patrolCanSee(s, car, target, w);
  if (seesTarget && (ride?.flight?.altitude ?? 0) > 1.8) return;
  const order = policeHuntOrder(s, car.id);
  const closeToAssignment = order ? distance(car, order.target) < 17 : closeToReport;
  if (seesTarget && ride && ride.speed >= PATROL_STOP_SPEED || !seesTarget &&
    (!closeToAssignment || order && !order.permitDismount)) return;
  const destination = seesTarget ? target : order?.target ?? report;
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
  const companion = !hit && trace.kind === 'npc' && trace.target === partnerActor(s) ? trace.target : undefined;
  // The partner can take the first physical hit. Uninvolved people and animals
  // retain their protection, and nobody behind that contact takes this shot.
  if (!hit && !companion && (trace.kind === 'civilian' || trace.kind === 'npc' || trace.kind === 'animal')) return;
  const length = hit?.distance ?? trace.distance;
  const x = officer.x + dx * length, z = officer.z + dz * length;
  const muzzle = Math.min(.65, length);
  officer.pursuit!.recoil = .16;
  emit('combat', 'police_shot', { x, z, ref: officer.id,
    shot: { weapon: 'service-pistol', instigatorId: officer.id, originX: officer.x, originZ: officer.z,
      fromX: officer.x + dx * muzzle, fromZ: officer.z + dz * muzzle, toX: x, toZ: z,
      fromY: heights.height + (heights.endHeight - heights.height) * muzzle / heights.range,
      toY: heights.height + (heights.endHeight - heights.height) * length / heights.range,
      hitKind: hit || companion ? 'flesh' : trace.kind === 'world' ? 'concrete' : trace.kind === 'vehicle' ? 'metal' : 'none' } });
  if (companion) {
    damageNpc(s, companion, 15, 'firearm', dx, dz, .46, emit, w, officer.id);
    return;
  }
  if (!hit) {
    if (trace.kind === 'world') impactStreetProp(s, w, trace.id, {
      source: 'firearm', damage: 15, dx, dz, strength: .46, instigatorId: officer.id,
    }, emit);
    return;
  }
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

interface OfficerDecision {
  s: GameState; officer: NpcState; foot: FootPursuit; car?: VehicleState; playerCar?: VehicleState;
  target: Vec2; door?: Vec2; contact?: Vec2; order?: PoliceHuntOrder;
  stopped: boolean; visible: boolean; acquired: boolean; canFire: boolean;
  coordinated: boolean; dodging: boolean; close: boolean; gap: number;
  dt: number; w: WorldDefinition; emit: ActorEmit; takeFromCar(door: Vec2): boolean;
  remove: boolean;
}

function holdApproach(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, target, canFire, dt, w } = c;
  clearCombatTactics(officer); resetHold(foot);
  foot.action = 'chase'; officer.mode = 'chase'; officer.actionTimer = 0;
  walkTo(officer, containmentPosition(s, officer, target, canFire, w), 5.2, dt, s, w, .7);
  officer.heading = headingTo(officer, target);
  return 'running';
}

function noScriptOfficerLine(c: OfficerDecision, key: string, text: string): void {
  const incident = c.s.noScript?.active;
  if (!incident || c.s.time < incident.nextDialogueAt) return;
  // One shared radio channel, not one repeating bark for every arriving officer.
  incident.nextDialogueAt = c.s.time + Math.max(8, NO_SCRIPT.dialogueGap);
  c.emit('pursuit', key, { speaker: 'Police', text, ref: c.officer.id, x: c.officer.x, z: c.officer.z });
}

/** A witnessed hostage changes this officer's response, never dispatch evidence.
 * Losing contact or renewed violence returns control to the ordinary tree. */
function containNoScriptHostage(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, target, dt, w } = c;
  const incident = s.noScript?.active, hostage = incident?.hostage;
  if (!incident || !hostage || !c.acquired || c.playerCar || s.recoveryTimer > 0 ||
    s.player.health <= 0 || incident.lastViolenceAt >= hostage.since) return 'failure';
  const definition = noScriptActorDefinition(hostage.actorId);
  const held = s.peds.find(actor => actor.id === hostage.actorId);
  if (!definition?.adult || !definition.hostageEligible || definition.venueId !== incident.venueId ||
    !held || held.health <= 0 || held.health < hostage.actorHealth || held.stunTimer > 0 ||
    ['downed', 'riding', 'safe'].includes(held.mode) || hasCombatStatus(s, held.id, 'stun') ||
    distance(held, target) > NO_SCRIPT.grabReach + .8 || !officerCanSee(s, officer, held, w)) return 'failure';
  clearCombatTactics(officer); resetHold(foot);
  foot.action = 'contain'; foot.recoil = 0;
  officer.mode = 'chase'; officer.actionTimer = 0; officer.moving = false;
  walkTo(officer, containmentPosition(s, officer, target, true, w), 4.1, dt, s, w, .7);
  officer.heading = headingTo(officer, target);
  noScriptOfficerLine(c, 'no_script_police_contain', 'Hold your position. Let them go. You can still surrender.');
  return 'running';
}

/** Hands up does not teleport an arresting officer or erase a high-tier pursuit. */
function acceptNoScriptSurrender(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, target, dt, w, emit } = c;
  const incident = s.noScript?.active;
  if (!incident || incident.surrenderSeconds < NO_SCRIPT.surrenderSeconds || !c.acquired ||
    c.playerCar || !c.stopped || c.dodging || s.recoveryTimer > 0 || s.player.health <= 0 ||
    s.foot.attackHeld || s.combat.attackHeld || s.combat.equipped !== 'unarmed' ||
    s.arsenal.equipped !== 'unarmed') return 'failure';
  clearCombatTactics(officer); resetHold(foot);
  foot.action = 'surrender'; foot.recoil = 0;
  officer.mode = 'chase'; officer.actionTimer = 0; officer.moving = false;
  noScriptOfficerLine(c, 'no_script_police_surrender', 'Keep your hands up. Stay where you are.');
  if (!hasEngagementSlot(s, officer, target, false)) {
    walkTo(officer, containmentPosition(s, officer, target, true, w), 3.4, dt, s, w, .7);
  } else if (c.gap <= ARREST_RANGE && reachable(s, officer, target, w)) {
    subduePlayer(s, officer, false, emit);
  } else walkTo(officer, target, 3.4, dt, s, w, 1.4);
  officer.heading = headingTo(officer, target);
  return 'running';
}

function continueOfficerAttack(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, target, canFire, acquired, playerCar, dodging, dt, w, emit } = c;
  if (foot.action === 'aim') {
    if (canFire && s.wanted.phase === 'pursuit') {
      if (officer.actionTimer > .24) officer.heading = headingTo(officer, target);
      if (officer.actionTimer > 0) return 'running';
      if (!dodging) fireAtPlayer(s, officer, w, emit);
      officer.attackCooldown = 1.3;
    }
    foot.action = 'chase';
  } else if (foot.action === 'tackle-windup' || foot.action === 'tackle') {
    if (!playerCar && acquired && !canFire && s.wanted.phase === 'pursuit') {
      if (foot.action === 'tackle-windup' && officer.actionTimer > 0) return 'running';
      if (foot.action === 'tackle-windup') { foot.action = 'tackle'; officer.actionTimer = TACKLE_TIME; }
      if (officer.actionTimer > 0) {
        if (advanceTackle(s, officer, dt, w)) subduePlayer(s, officer, true, emit);
        return 'running';
      }
    }
    foot.action = 'chase'; officer.attackCooldown = 1.35;
  }
  return 'failure';
}

function officerCover(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, visible, acquired, target, dt, w } = c;
  const armedContact = s.wanted.tier >= 3 || s.wanted.firedOnPeople || visible && policeMayFire(s);
  if (!s.wanted.hunt || foot.observedVehicleId !== null || !armedContact) {
    clearCombatTactics(officer); return 'failure';
  }
  // A short memory permits a real corner peek, never a shot at a hidden target.
  if (!stepCombatTactics(s, officer, 'player', acquired ? target : null, dt, w)) return 'failure';
  resetHold(foot); foot.action = 'cover'; officer.actionTimer = 0;
  return 'running';
}

function prepareOfficerSearch(c: OfficerDecision): void {
  resetHold(c.foot); c.foot.action = 'search'; c.officer.mode = 'suspicious'; c.officer.actionTimer = 0;
}

function officerSearchApproach(c: OfficerDecision): Vec2 | undefined {
  const { s, officer, foot, w, order } = c;
  if (!order) return;
  const clear = (p: Vec2) => p.x > w.bounds.minX + .7 && p.x < w.bounds.maxX - .7 &&
    p.z > w.bounds.minZ + .7 && p.z < w.bounds.maxZ - .7 && clearFootSegment(p, p, w, .65) &&
    !s.vehicles.some(car => pointVehicleContact(p, .65, car));
  if (foot.huntApproach && foot.huntTarget && distance(foot.huntTarget, order.target) < 1.5 && clear(foot.huntApproach))
    return foot.huntApproach;
  foot.huntTarget = { ...order.target }; foot.huntApproach = undefined;
  if (clear(order.target)) return foot.huntApproach = { ...order.target };
  // A report can be at the centre of an abandoned car or our parked patrol.
  // Inspect from a real door/curb position instead of walking into its bodywork.
  const candidates = s.vehicles.filter(car => pointVehicleContact(order.target, .7, car))
    .flatMap(car => vehicleExitPositions(car));
  for (const radius of [2.5, 4.5, 7]) for (let side = 0; side < 8; side++) {
    const angle = side * Math.PI / 4;
    candidates.push({ x: order.target.x + Math.sin(angle) * radius, z: order.target.z - Math.cos(angle) * radius });
  }
  foot.huntApproach = candidates.filter(p => distance(p, order.target) <= 8 && clear(p))
    .map(point => ({ point, direct: reachable(s, officer, point, w), distance: distance(officer, point) }))
    .sort((a, b) => Number(b.direct) - Number(a.direct) || a.distance - b.distance)[0]?.point;
  return foot.huntApproach;
}

function executeOfficerSearch(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, order, dt, w } = c;
  if (!order) return 'failure';
  prepareOfficerSearch(c);
  if (order.action === 'regroup') {
    clearCombatTactics(officer);
    c.remove = returnToCar(s, officer, c.car, dt, w);
    return c.remove ? 'success' : 'running';
  }
  const key = `${order.sectorId ?? order.action}:${order.role}`;
  if (foot.huntOrderKey !== key) {
    foot.huntOrderKey = key; foot.huntScanTime = 0; foot.huntApproach = undefined;
    officer.path = []; officer.pathIndex = 0; officer.repathTimer = 0;
    // A radio assignment is distinct from a personal sighting.
    hearOpponent(officer, order.lookAt ?? order.target, s.time, 'call');
  }
  officer.searchTimer = Math.max(officer.searchTimer, .5);
  const goal = officerSearchApproach(c);
  if (!goal) { policeHuntRouteFailed(s, officer.id); officer.moving = false; return 'running'; }
  const arrived = distance(officer, goal) < .8;
  if (arrived) {
    officer.moving = false;
    foot.huntScanTime = (foot.huntScanTime ?? 0) + dt;
    const base = order.lookAt && distance(officer, order.lookAt) > .5
      ? headingTo(officer, order.lookAt) : officer.attention?.bearing ?? officer.heading;
    const scan = order.action === 'scan' ? base : base + Math.sin(foot.huntScanTime * 2.2) * 1.45;
    const turn = Math.atan2(Math.sin(scan - officer.heading), Math.cos(scan - officer.heading));
    officer.heading += Math.max(-dt * 2.6, Math.min(dt * 2.6, turn));
    if (officer.attention) { officer.attention.action = 'scan'; officer.attention.waypoint = { ...goal }; }
    reportPoliceHuntProgress(s, officer.id, { at: officer, dt, arrived: true, scanning: true, target: goal });
  } else {
    foot.huntScanTime = 0;
    if (officer.attention) officer.attention.action = 'investigate';
    walkTo(officer, goal, Math.max(2.8, Math.min(6.2, order.speed)), dt, s, w, .65);
    const unreachable = officer.path.length === 0 && distance(officer, goal) > 1.5;
    reportPoliceHuntProgress(s, officer.id, { at: officer, dt, arrived: false, blocked: unreachable, target: goal });
    if (unreachable) policeHuntRouteFailed(s, officer.id);
  }
  return 'running';
}

function personalOfficerSearch(c: OfficerDecision): BehaviorStatus {
  prepareOfficerSearch(c);
  const goal = squadSearchWaypoint(c.officer, c.s, c.w, c.dt);
  if (goal) walkTo(c.officer, goal, 3.8, c.dt, c.s, c.w, .55);
  return 'running';
}

function supportOfficerContact(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, target, canFire, dt, w } = c;
  const support = !canFire && s.wanted.tier <= 2 ? partnerPosition(officer, target, 'player', s, w) : undefined;
  if (!support) return 'failure';
  resetHold(foot); foot.action = 'chase'; officer.mode = 'chase';
  walkTo(officer, support, 5.2, dt, s, w, .7); officer.heading = headingTo(officer, target);
  return 'running';
}

function restrainOfficerContact(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, playerCar, door, stopped, dt, emit } = c;
  if (s.wanted.phase !== 'pursuit' || !c.close || c.dodging || playerCar && !stopped || c.canFire) {
    resetHold(foot); return 'failure';
  }
  const holdTarget = playerCar?.id ?? 'player';
  if (foot.holdTarget !== holdTarget) resetHold(foot);
  foot.holdTarget = holdTarget; foot.timeClose += dt;
  foot.timeStopped = stopped ? foot.timeStopped + dt : 0;
  const progress = Math.max(foot.timeClose / ARREST_HOLD, foot.timeStopped / SURRENDER_HOLD);
  if (progress > s.wanted.captureTimer / ARREST_HOLD) {
    s.wanted.captureTimer = progress * ARREST_HOLD; s.wanted.arrestingOfficerId = officer.id;
  }
  foot.action = 'restrain'; officer.mode = 'chase'; officer.moving = false;
  // Keep physical contact with a walking subject. Stopping at the arrest
  // boundary would let every ordinary step break and restart the hold.
  if (!playerCar && !stopped) {
    const pace = s.wanted.tier <= 1 ? 6.2 : s.wanted.tier === 2 ? 6.8 : 7.4;
    walkTo(officer, c.target, pace, dt, s, c.w, 1.4);
  }
  if (!officer.moving) officer.heading = headingTo(officer, c.contact ?? c.target);
  if (progress >= 1 && (!door || c.takeFromCar(door))) subduePlayer(s, officer, false, emit);
  return 'running';
}

function aimOfficerContact(c: OfficerDecision): BehaviorStatus {
  if (!c.canFire || c.officer.attackCooldown > 0 || c.s.wanted.phase !== 'pursuit') return 'failure';
  c.officer.heading = headingTo(c.officer, c.target);
  c.officer.mode = 'windup'; c.officer.actionTimer = AIM_TIME; c.foot.action = 'aim';
  return 'running';
}

function tackleOfficerContact(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, target, w } = c;
  if (c.playerCar || c.stopped || s.player.sprinting || c.dodging || c.canFire || c.close ||
    c.gap <= ARREST_RANGE || c.gap >= 3.1 || officer.attackCooldown > 0 || s.wanted.phase !== 'pursuit' ||
    !reachable(s, officer, target, w)) return 'failure';
  officer.heading = headingTo(officer, target); officer.mode = 'windup';
  officer.actionTimer = TACKLE_WINDUP; foot.action = 'tackle-windup';
  return 'running';
}

function pursueOfficerContact(c: OfficerDecision): BehaviorStatus {
  const { s, officer, foot, target, door, dt, w } = c;
  foot.action = 'chase'; officer.mode = 'chase';
  const pace = s.wanted.tier <= 1 ? 6.2 : s.wanted.tier === 2 ? 6.8 : 7.4;
  if (door) walkTo(officer, door, Math.min(pace, 6.2), dt, s, w, .65);
  else if (!c.playerCar && (!c.canFire || c.gap > 16)) walkTo(officer, target, pace, dt, s, w, 1.4);
  if (!officer.moving) officer.heading = headingTo(officer, c.contact ?? target);
  return 'running';
}

const officerCondition = behaviorCondition<OfficerDecision>, officerAction = behaviorAction<OfficerDecision>;
const officerSequence = behaviorSequence<OfficerDecision>, officerSelector = behaviorSelector<OfficerDecision>;
/** Physical leaves preserve attack telegraphs; reacquisition preempts a stale
 * search, and losing sight interrupts arrest, tackle and gunfire. */
const OFFICER_BEHAVIOR = officerSelector('officer-response', [
  officerAction('contain-witnessed-hostage', containNoScriptHostage),
  officerAction('accept-visible-surrender', acceptNoScriptSurrender),
  officerSequence('coordinated-contact', [
    officerCondition('contact-team-full', c => c.acquired && c.coordinated && !hasEngagementSlot(c.s, c.officer, c.target, c.canFire)),
    officerAction('hold-separate-approach', holdApproach),
  ]),
  officerAction('finish-visible-attack', continueOfficerAttack),
  officerAction('use-physical-cover', officerCover),
  officerSequence('acquire-or-search', [
    officerCondition('no-acquired-contact', c => !c.acquired),
    officerSelector('inspect-evidence', [
      officerSequence('recognize-visible-subject', [
        officerCondition('subject-visible', c => c.visible),
        officerAction('watch-subject', c => { prepareOfficerSearch(c); c.officer.heading = headingTo(c.officer, c.target); return 'running'; }),
      ]),
      officerAction('execute-radio-assignment', executeOfficerSearch),
      officerAction('investigate-personal-memory', personalOfficerSearch),
    ]),
  ]),
  officerSelector('resolve-visible-contact', [
    officerAction('support-contact-officer', supportOfficerContact),
    officerAction('restrain-reachable-subject', restrainOfficerContact),
    officerAction('telegraph-aimed-shot', aimOfficerContact),
    officerAction('telegraph-physical-tackle', tackleOfficerContact),
    officerAction('approach-visible-subject', pursueOfficerContact),
  ]),
]);

export function stepFootOfficer(s: GameState, officer: NpcState, playerCar: VehicleState | undefined, stopped: boolean, dt: number,
  w: WorldDefinition, emit: ActorEmit, takeFromCar: (door: Vec2) => boolean): boolean {
  const foot = officer.pursuit!;
  foot.recoil = Math.max(0, foot.recoil - dt);
  if (!availableOfficer(s, officer)) {
    clearCombatTactics(officer);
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
    clearCombatTactics(officer);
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
  const visible = identified && officerCanSee(s, officer, target, w);
  // Ground-contact visibility deliberately excludes aircraft above arrest
  // height. A crew can still observe a takeoff through a height-aware sightline.
  // An unseen change into another aircraft must not recall a searching crew.
  const departureAltitude = playerCar?.flight?.altitude ?? 0;
  const sawDeparture = identified && playerCar && departureAltitude > 1.8 &&
    (!s.wanted.identity || withinPoliceView(officer, playerCar, 58, 2.05) &&
      Math.hypot(distance(officer, playerCar), departureAltitude - 1.25) < 70 &&
      !smokeBlocksSight(s, officer, playerCar) && clearCoverSight(s, officer, playerCar, w, 1.25, departureAltitude + 1.45));
  if (sawDeparture) {
    foot.observedVehicleId = playerCar.id;
    clearCombatTactics(officer);
    resetHold(foot); foot.sightProgress = 0;
    return returnToCar(s, officer, car, dt, w);
  }
  const active = s.wanted.phase === 'pursuit' || s.wanted.phase === 'search' || s.wanted.phase === 'alert';
  const agencyEligible = policeAgencyMayRespond(foot.agency ?? 'city', s.wanted.tier);
  if (!active || !agencyEligible || car?.policeCrew?.mode === 'regrouping' ||
    visible && playerCar && playerCar.speed > 8 && car && distance(officer, car) < 23 && distance(officer, target) > 12) {
    clearCombatTactics(officer);
    resetHold(foot); foot.sightProgress = 0;
    return returnToCar(s, officer, car, dt, w);
  }
  const gap = distance(officer, target);
  const acquisition = gap < 5 ? .28 : s.wanted.tier <= 2 ? .7 : .45;
  foot.sightProgress = visible ? Math.min(1, (foot.sightProgress ?? 0) + dt / acquisition) : Math.max(0, (foot.sightProgress ?? 0) - dt * 2);
  const acquired = visible && foot.sightProgress >= 1;
  // A robbery without a hostage can still end in a voluntary, observed surrender.
  if (acquired && s.noScript?.active) s.noScript.active.policeObservedAt = s.time;
  const door = playerCar && visible && playerCar.speed < PATROL_STOP_SPEED
    ? approachDoor(s, officer, playerCar, w) : undefined;
  if (visible) {
    foot.observedVehicleId = playerCar?.id ?? null;
    seeOpponent(officer, target, 'player', s, w, false);
  }
  const dodging = s.foot.dodgeTimer > 0;
  const canFire = !playerCar && acquired && gap >= 3.5 && gap < FIRE_RANGE && policeMayFire(s);
  const coordinated = (foot.crewSeat !== undefined && policeUnitProfile(foot.modelId).crewSize > 1) || s.wanted.tier >= 3;
  // The contact branch can only consume a target acquired through this
  // officer's senses. Radio assignments are handled by separate search leaves.
  const contact = playerCar ? door : target;
  const close = acquired && !!contact && distance(officer, contact) <= (playerCar ? 1.05 : ARREST_RANGE) &&
    reachable(s, officer, contact, w);
  const decision: OfficerDecision = { s, officer, foot, car, playerCar, target, door, contact,
    order: policeHuntOrder(s, officer.id), stopped, visible, acquired, canFire, coordinated,
    dodging, close, gap, dt, w, emit, takeFromCar, remove: false };
  const result = tickBehaviorTree(OFFICER_BEHAVIOR, decision);
  recordPoliceHuntBehavior(s, officer.id, result);
  return decision.remove;
}
