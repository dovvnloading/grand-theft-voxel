import { policeUnitProfile } from '../police-fleet';
import { nearbyTrafficApproaches, TRAFFIC_STOP_DWELL, TRAFFIC_STOP_SPEED, trafficRoadPosition, trafficSignal, trafficSignalOutage, trafficSpeedLimit,
  type TrafficApproach } from '../traffic-controls';
import { vehicleSpec } from '../vehicle-catalog';
import type { SuspectObservation } from '../police-identification';
import { createActor, type ActorEmit } from './actors';
import { cityCanStart } from './city-life';
import { clearFootSegment } from './foot-navigation';
import { crewExitPositions, ensurePoliceCrew, holdCrewVehicle, nextCrewMember } from './police-crew';
import { officerCanSee, patrolCanSee } from './police-pursuit';
import { snapshotSuspect } from './police-identification';
import { streetLineOfSight } from './street-senses';
import { crossesVehicle, distanceToVehicle, pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import type { GameInput, GameState, NpcState, Vec2, VehicleState, WorldDefinition } from './types';

export type TrafficViolation = 'red-light' | 'stop-sign' | 'speeding' | 'wrong-way';
export type TrafficStopAction = 'pay' | 'refuse' | 'surrender';
export interface TrafficCitation {
  id: string; kind: TrafficViolation; label: string; fine: number; at: number; position: Vec2;
}
export interface TrafficStop {
  phase: 'pull-over' | 'contact' | 'citation' | 'custody';
  vehicleId: string; patrolId: string; officerId?: string;
  violations: TrafficCitation[]; fine: number;
  startedAt: number; deadline: number; stoppedFor: number; contactFor: number; lostFor: number;
  position: Vec2; lastSeen: Vec2; lastSeenAt: number;
  /** Frozen reports survive a hidden vehicle change and the criminal handoff. */
  originalSuspect?: SuspectObservation; suspect?: SuspectObservation;
  reason?: 'unpaid' | 'refused'; warning?: boolean;
  /** Live directions explain a blocked doorway or an unsafe stopping place. */
  instruction: string;
}
export interface TrafficLawState {
  stop?: TrafficStop;
  cooldownUntil: number;
  nextPatrolAt: number;
  patrolSerial: number;
  /** Patrol circuits are transient; a criminal chase can temporarily replace them. */
  patrolRoutes: Record<string, Vec2[]>;
  receipt?: { outcome: 'paid' | 'arrested' | 'escalated' | 'cancelled'; fine: number; at: number };
}
export interface TrafficLawHooks {
  emit: ActorEmit;
  escalate(tier: number, reportedAt: Vec2, visible: boolean, evidence?: TrafficStopEvidence): void;
  arrest(officer: NpcState): boolean;
}
export interface TrafficStopEvidence {
  original: SuspectObservation;
  latest: SuspectObservation;
}

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const position = (s: GameState): Vec2 => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const PULL_OVER_GRACE = 35;
const STATIONARY_HOLD = 1.6;
const CONTACT_HOLD = 1.8;
const CUSTODY_GRACE = 10;

export function createTrafficLaw(): TrafficLawState {
  return { cooldownUntil: 0, nextPatrolAt: 0, patrolSerial: 0, patrolRoutes: {} };
}
export function trafficLawState(s: GameState): TrafficLawState { return s.trafficLaw ??= createTrafficLaw(); }

/** Authored seizures, races, interiors and chapter choreography keep their own director. */
export function trafficLawEnabled(s: GameState): boolean {
  return s.recoveryTimer <= 0 && s.player.health > 0 && !s.safehouse.inside && !s.venue && !s.yard &&
    !s.player.swimming && !s.rail?.ride && !s.lottery.vacation.trip && !s.county.ride &&
    (s.city.freeRoam || !s.regional?.storm && !s.regional?.finale && !s.regional?.act) &&
    (!s.highWater || s.highWater.beat === 'done') && cityCanStart(s, true, true, true);
}

interface ApproachMemory { stoppedFor: number; stopped: boolean; seenAt: number; crossedAt?: number }
interface ObservationMemory {
  vehicleId?: string; frameTime: number; approaches: Map<string, ApproachMemory>;
  speedingFor: number; wrongWayFor: number; speedWitness?: string; wrongWayWitness?: string;
  previousSpeed: number; pushedUntil: number;
}
const observations = new WeakMap<TrafficLawState, ObservationMemory>();
function observationFor(law: TrafficLawState): ObservationMemory {
  let memory = observations.get(law);
  if (!memory) { memory = { frameTime: 0, approaches: new Map(), speedingFor: 0, wrongWayFor: 0, previousSpeed: 0, pushedUntil: 0 }; observations.set(law, memory); }
  return memory;
}

/** Positive before the bar, zero when the leading bodywork reaches it. */
function lineGap(car: VehicleState, approach: TrafficApproach, previous = false): number {
  const pose = previous ? car.previous : car, spec = vehicleSpec(car);
  const dot = Math.sin(pose.heading) * approach.forward.x - Math.cos(pose.heading) * approach.forward.z;
  const side = Math.cos(pose.heading) * approach.forward.x + Math.sin(pose.heading) * approach.forward.z;
  const extent = Math.abs(dot) * spec.length / 2 + Math.abs(side) * spec.width / 2;
  return (approach.stopLine.x - pose.x) * approach.forward.x +
    (approach.stopLine.z - pose.z) * approach.forward.z - extent;
}

function routineUnit(car: VehicleState): boolean {
  const agency = policeUnitProfile(car.modelId).agency;
  return car.role === 'police' && !car.flight && !car.marine && car.health > 0 && !car.damage?.burning &&
    !car.policeCrew?.detached && (agency === 'city' || agency === 'county');
}

/** There are no invisible traffic cameras: a real officer must see the offence. */
function witness(s: GameState, at: Vec2, w: WorldDefinition): VehicleState | undefined {
  const units = s.vehicles.filter(car => routineUnit(car) && patrolCanSee(s, car, at, w));
  for (const officer of s.peds) {
    if (!officerCanSee(s, officer, at, w)) continue;
    const car = s.vehicles.find(car => car.id === officer.pursuit?.carId);
    if (car && routineUnit(car) && !units.includes(car)) units.push(car);
  }
  return units.sort((a, b) => distance(a, at) - distance(b, at) || a.id.localeCompare(b.id))[0];
}

function recordViolation(s: GameState, car: VehicleState, kind: TrafficViolation, label: string, fine: number,
  source: string, at: number, w: WorldDefinition, hooks: TrafficLawHooks): void {
  const law = trafficLawState(s);
  if (s.wanted.phase !== 'clear' || s.time < law.cooldownUntil) return;
  const stop = law.stop;
  if (stop && (stop.phase !== 'pull-over' || stop.violations.length >= 4 ||
    stop.violations.some(item => item.id === source || (kind === 'speeding' || kind === 'wrong-way') && item.kind === kind))) return;
  const patrol = witness(s, car, w); if (!patrol) return;
  const citation: TrafficCitation = { id: source, kind, label, fine, at, position: point(car) };
  if (stop) { stop.violations.push(citation); stop.fine += fine; return; }
  const assigned = s.peds.find(actor => actor.pursuit?.carId === patrol.id && actor.health > 0 &&
    !['downed', 'retreat', 'safe', 'riding'].includes(actor.mode));
  const suspect = snapshotSuspect(s);
  law.stop = { phase: 'pull-over', vehicleId: car.id, patrolId: patrol.id, officerId: assigned?.id,
    violations: [citation], fine, startedAt: s.time, deadline: s.time + PULL_OVER_GRACE,
    stoppedFor: 0, contactFor: 0, lostFor: 0, position: point(car), lastSeen: point(car), lastSeenAt: s.time,
    originalSuspect: suspect, suspect,
    instruction: 'Signal from patrol: pull to the right, clear the junction, and stop. Stay near your vehicle.' };
  patrol.siren = true; patrol.aiTimer = 0; patrol.stuckTimer = patrol.reverseTimer = 0;
  hooks.emit('pursuit', 'traffic_stop', { ref: patrol.id, value: fine,
    text: `${label} witnessed by patrol. Pull over safely. This is a traffic stop; comply to receive a fine.` });
}

function observeDriving(s: GameState, car: VehicleState, input: GameInput, dt: number, w: WorldDefinition, hooks: TrafficLawHooks): void {
  const law = trafficLawState(s), memory = observationFor(law);
  if (memory.vehicleId !== car.id || s.time - memory.frameTime > .2 || distance(car, car.previous) > Math.max(8, car.speed * dt * 3)) {
    memory.vehicleId = car.id; memory.approaches.clear(); memory.speedingFor = memory.wrongWayFor = 0;
    memory.previousSpeed = car.speed; memory.pushedUntil = 0; memory.frameTime = s.time; return;
  }
  memory.frameTime = s.time;
  const pushedFromRest = car.damageCooldown > 0 && Math.abs(input.throttle) <= .1 &&
    (memory.previousSpeed < 1.2 || s.time < memory.pushedUntil);
  memory.previousSpeed = car.speed;
  if (pushedFromRest) memory.pushedUntil = s.time + .35;
  // A stopped driver being shoved over a line is not a voluntary violation.
  // This narrow grace ends as soon as the player accelerates; moving impacts
  // and deliberate ramming still use ordinary collision/crime attribution.
  if (Math.abs(input.throttle) <= .1 && s.time < memory.pushedUntil) {
    memory.speedingFor = memory.wrongWayFor = 0; return;
  }
  for (const approach of nearbyTrafficApproaches(car, w, 65)) {
    const side = (car.x - approach.junction.x) * approach.right.x + (car.z - approach.junction.z) * approach.right.z;
    const facing = Math.sin(car.heading) * approach.forward.x - Math.cos(car.heading) * approach.forward.z;
    if (facing < .45 || Math.abs(side) > approach.laneWidth + .4) continue;
    const gap = lineGap(car, approach), before = lineGap(car, approach, true);
    if (gap < -6 || gap > 18) continue;
    let seen = memory.approaches.get(approach.id);
    if (!seen) { seen = { stoppedFor: 0, stopped: false, seenAt: s.time }; memory.approaches.set(approach.id, seen); }
    seen.seenAt = s.time;
    if (gap > 6) { seen.stoppedFor = 0; seen.stopped = false; seen.crossedAt = undefined; }
    if (gap >= -.12 && gap <= 3 && car.speed <= TRAFFIC_STOP_SPEED) {
      seen.stoppedFor += dt;
      if (seen.stoppedFor >= TRAFFIC_STOP_DWELL) seen.stopped = true;
    } else if (!seen.stopped) seen.stoppedFor = 0;
    const forwardTravel = (car.x - car.previous.x) * approach.forward.x + (car.z - car.previous.z) * approach.forward.z;
    if (seen.crossedAt !== undefined || before < 0 || gap >= 0 || forwardTravel <= .005) continue;
    seen.crossedAt = s.time;
    const crossedAt = s.time - dt + dt * Math.max(0, Math.min(1, before / Math.max(.0001, before - gap)));
    const outage = trafficSignalOutage(s, approach.junction.id);
    if (approach.junction.kind === 'signal' && (outage === 'testing'
      || !outage && trafficSignal(approach.junction, approach.axis, crossedAt) === 'red'))
      recordViolation(s, car, 'red-light', 'Red light violation', 180, `red:${approach.id}:${s.tick}`, crossedAt, w, hooks);
    else if ((approach.junction.kind === 'stop' || outage === 'failed') && !seen.stopped)
      recordViolation(s, car, 'stop-sign', outage ? 'Failure to stop at a signal outage' : 'Failure to stop at a stop sign',
        120, `stop:${approach.id}:${s.tick}`, crossedAt, w, hooks);
  }
  for (const [id, seen] of memory.approaches) if (s.time - seen.seenAt > 6) memory.approaches.delete(id);
  const limit = trafficSpeedLimit(car, w), patrol = car.speed > limit + 3 ? witness(s, car, w) : undefined;
  if (patrol && (memory.speedWitness === undefined || memory.speedWitness === patrol.id)) memory.speedingFor += dt;
  else memory.speedingFor = 0;
  memory.speedWitness = patrol?.id;
  if (memory.speedingFor >= 2.5) {
    const over = Math.round((car.speed - limit) * 3.6);
    recordViolation(s, car, 'speeding', `Speeding · ${Math.round(car.speed * 3.6)} in a ${Math.round(limit * 3.6)} km/h zone`,
      Math.min(350, 90 + Math.ceil(over / 10) * 35), `speed:${car.id}:${Math.floor(s.time / 15)}`, s.time, w, hooks);
    memory.speedingFor = 0;
  }
  const road = trafficRoadPosition(car, w);
  const nearJunction = nearbyTrafficApproaches(car, w, 36).some(a => distance(car, a.junction) < a.junction.stopDistance + 9);
  const along = road ? car.vx * road.direction.x + car.vz * road.direction.z : 0;
  const wrongWay = road && car.speed > 4 && Math.abs(along) > car.speed * .8 && Math.abs(road.lateral) > 1.2 &&
    along * road.lateral < 0 && !nearJunction;
  const wrongWitness = wrongWay ? witness(s, car, w) : undefined;
  // Junction geometry briefly changes the nearest road. It neither proves a
  // wrong-way turn nor erases a sustained run against traffic across blocks.
  if (nearJunction) memory.wrongWayFor = Math.max(0, memory.wrongWayFor - dt * .2);
  else {
    if (wrongWitness && (memory.wrongWayWitness === undefined || memory.wrongWayWitness === wrongWitness.id)) memory.wrongWayFor += dt;
    else memory.wrongWayFor = 0;
    memory.wrongWayWitness = wrongWitness?.id;
  }
  if (memory.wrongWayFor >= 2.5) {
    recordViolation(s, car, 'wrong-way', 'Driving against traffic', 150, `wrong:${car.id}:${Math.floor(s.time / 15)}`, s.time, w, hooks);
    memory.wrongWayFor = 0;
  }
}

function clearStop(s: GameState, outcome: NonNullable<TrafficLawState['receipt']>['outcome']): void {
  const law = trafficLawState(s), stop = law.stop; if (!stop) return;
  law.receipt = { outcome, fine: stop.fine, at: s.time };
  law.stop = undefined; law.cooldownUntil = s.time + 5;
  const patrol = s.vehicles.find(car => car.id === stop.patrolId);
  if (patrol && s.wanted.phase === 'clear' && outcome !== 'escalated') {
    patrol.siren = false; patrol.aiTimer = 0;
    if (patrol.policeCrew && patrol.policeCrew.mode !== 'aboard') patrol.policeCrew.mode = 'regrouping';
  }
}

function escalateStop(s: GameState, reason: string, hooks: TrafficLawHooks, visible: boolean): void {
  const stop = trafficLawState(s).stop; if (!stop) return;
  const known = point(stop.lastSeen);
  const evidence = stop.originalSuspect ? { original: stop.originalSuspect,
    latest: stop.suspect ?? stop.originalSuspect } : undefined;
  clearStop(s, 'escalated');
  hooks.escalate(2, known, visible, evidence);
  hooks.emit('pursuit', 'traffic_escalated', { text: `${reason} Failure to yield is now a criminal pursuit.`, value: 2 });
}

function safeStop(car: VehicleState, w: WorldDefinition): boolean {
  if (nearbyTrafficApproaches(car, w, 30).some(a => Math.abs(car.x - a.junction.x) < a.junction.stopDistance + 2 &&
    Math.abs(car.z - a.junction.z) < a.junction.stopDistance + 2)) return false;
  const road = trafficRoadPosition(car, w);
  if (!road) return true;
  const along = Math.sin(car.heading) * road.direction.x - Math.cos(car.heading) * road.direction.z;
  const right = road.lateral * (along >= 0 ? 1 : -1);
  // A lay-by or car park is acceptable too. The normal driving lane is not a pull-over bay.
  return right >= road.width * .28;
}

function clearOfficerDoor(s: GameState, car: VehicleState, p: Vec2, w: WorldDefinition): boolean {
  return clearFootSegment(p, p, w, .65) && clearFootSegment(car, p, w, .15) &&
    !s.vehicles.some(other => pointVehicleContact(p, .65, other) || other !== car && crossesVehicle(car, p, other, .5)) &&
    !s.peds.some(ped => ped.health > 0 && !['riding', 'safe'].includes(ped.mode) && distance(ped, p) < 1.2) &&
    !s.crowd.some(ped => ped.health > 0 && distance(ped, p) < 1.2);
}

function deployTrafficOfficer(s: GameState, patrol: VehicleState, w: WorldDefinition, hooks: TrafficLawHooks): NpcState | undefined {
  const stop = trafficLawState(s).stop!;
  const crew = ensurePoliceCrew(patrol), member = nextCrewMember(patrol);
  if (!crew || !member || patrol.speed > .8 || crew.detached) return;
  const existing = s.peds.find(officer => officer.id === member.officerId);
  if (existing) return existing.health > 0 && existing.mode !== 'downed' ? existing : undefined;
  const door = crewExitPositions(patrol, member).filter(p => clearOfficerDoor(s, patrol, p, w))
    .sort((a, b) => distance(a, position(s)) - distance(b, position(s)))[0];
  if (!door) return;
  const officer = createActor(member.officerId, 'officer', door, Math.atan2(s.player.x - door.x, door.z - s.player.z));
  officer.health = member.health; officer.mode = 'patrol';
  officer.pursuit = { carId: patrol.id, modelId: patrol.modelId, agency: crew.agency, crewSeat: member.seat,
    action: 'chase', timeClose: 0, timeStopped: 0, holdTarget: null, recoil: 0, sightProgress: 0 };
  s.peds.push(officer); member.state = 'deployed'; crew.mode = 'deployed'; stop.officerId = officer.id;
  holdCrewVehicle(patrol); patrol.siren = true;
  hooks.emit('vehicle', 'police_dismount', { x: door.x, z: door.z, ref: patrol.id });
  return officer;
}

/** Contact and custody use a real, reachable doorway, including its full exit clearance. */
export function trafficOfficerDoor(s: GameState, stop: TrafficStop, w: WorldDefinition): Vec2 | undefined {
  const officer = s.peds.find(actor => actor.id === stop.officerId);
  const car = s.vehicles.find(candidate => candidate.id === s.player.vehicleId);
  if (!officer || !car || car.id !== stop.vehicleId || car.speed > .65) return;
  return vehicleExitPositions(car).filter(door => distance(officer, door) <= 1.15 &&
    clearFootSegment(door, door, w, .65) && clearFootSegment(car, door, w, .15) &&
    clearFootSegment(officer, door, w, .18) && streetLineOfSight(s, officer, door, w) &&
    !s.vehicles.some(other => pointVehicleContact(door, .65, other) ||
      other !== car && crossesVehicle(car, door, other, .5) || crossesVehicle(officer, door, other, .2)))
    .sort((a, b) => distance(officer, a) - distance(officer, b))[0];
}

export function trafficOfficerContact(s: GameState, stop: TrafficStop, w: WorldDefinition): boolean {
  const officer = s.peds.find(actor => actor.id === stop.officerId);
  if (!officer || officer.health <= 0 || officer.mode === 'downed' || officer.stunTimer > 0) return false;
  const car = s.vehicles.find(candidate => candidate.id === s.player.vehicleId);
  if (car && (car.id !== stop.vehicleId || car.speed > .65)) return false;
  if (car) return !!trafficOfficerDoor(s, stop, w);
  return distance(officer, s.player) < 2.6 && clearFootSegment(officer, s.player, w, .18) &&
    streetLineOfSight(s, officer, s.player, w) && !s.vehicles.some(other => crossesVehicle(officer, s.player, other, .2));
}

/** A civil citation never enters the wanted/arrest machinery until the player refuses or flees. */
export function performTrafficAction(s: GameState, action: TrafficStopAction, w: WorldDefinition, hooks: TrafficLawHooks): boolean {
  const law = trafficLawState(s), stop = law.stop;
  if (!stop || s.recoveryTimer > 0 || s.player.health <= 0 || s.wanted.phase !== 'clear' ||
    !trafficOfficerContact(s, stop, w)) return false;
  if (action === 'surrender') {
    if (stop.phase !== 'custody') return false;
    const officer = s.peds.find(actor => actor.id === stop.officerId)!;
    if (!hooks.arrest(officer)) {
      stop.instruction = 'Your exit is blocked. Leave a clear doorway for the officer; custody is still pending.';
      return false;
    }
    clearStop(s, 'arrested'); return true;
  }
  if (stop.phase !== 'citation') return false;
  if (action === 'pay' && s.player.cash >= stop.fine) {
    const fine = stop.fine;
    s.player.cash -= fine;
    // This debit is committed independently of the scene's recovery position.
    if (s.checkpoint) { s.checkpoint.cash = s.player.cash; s.checkpoint.rewardLedger = [...s.rewardLedger]; }
    clearStop(s, 'paid');
    hooks.emit('pursuit', 'traffic_paid', { value: fine, text: `$${fine} fine paid. You are free to go. Drive carefully.` });
    return true;
  }
  stop.phase = 'custody'; stop.reason = action === 'pay' ? 'unpaid' : 'refused'; stop.deadline = s.time + CUSTODY_GRACE;
  stop.instruction = 'You are being detained. Surrender peacefully or flee and face a criminal pursuit.';
  hooks.emit('pursuit', 'traffic_custody', { value: stop.fine,
    text: `${stop.reason === 'unpaid' ? 'You cannot cover the fine.' : 'You refused the citation.'} The officer is placing you in custody. Surrender or face pursuit if you flee.` });
  return true;
}

export function trafficInteractionPrompt(s: GameState): string | undefined {
  const stop = s.trafficLaw?.stop; if (!stop) return;
  if (stop.phase === 'citation') return s.player.cash >= stop.fine ? `Pay traffic fine · $${stop.fine}` : `Cannot pay $${stop.fine} · speak to officer`;
  if (stop.phase === 'custody') return 'Surrender to the officer';
  const original = s.vehicles.find(car => car.id === stop.vehicleId);
  return s.player.vehicleId ? 'Exit vehicle · remain nearby' : original && distanceToVehicle(s.player, original) < 3.8
    ? 'Re-enter your vehicle · remain at the stop' : 'Remain by your vehicle';
}

export function stepTrafficLaw(s: GameState, input: GameInput, dt: number, w: WorldDefinition, hooks: TrafficLawHooks): void {
  const law = trafficLawState(s);
  if (s.recoveryTimer > 0 || s.player.health <= 0 || s.wanted.phase !== 'clear') {
    if (law.stop) clearStop(s, s.wanted.phase !== 'clear' ? 'escalated' : 'cancelled');
    observations.delete(law); return;
  }
  if (!trafficLawEnabled(s) && !law.stop) {
    observations.delete(law); return;
  }
  if (law.stop && (s.safehouse.inside || s.venue || s.yard || s.player.swimming || s.rail?.ride || s.lottery.vacation.trip || s.county.ride)) {
    escalateStop(s, 'You left the traffic stop.', hooks, false); observations.delete(law); return;
  }
  const ride = s.vehicles.find(car => car.id === s.player.vehicleId);
  if (law.stop && (ride?.flight || ride?.marine)) { escalateStop(s, 'You left the traffic stop.', hooks, false); return; }
  if (trafficLawEnabled(s) && ride && !ride.flight && !ride.marine && ride.health > 0) observeDriving(s, ride, input, dt, w, hooks);
  else observations.delete(law);
  const stop = law.stop; if (!stop) return;
  const patrol = s.vehicles.find(car => car.id === stop.patrolId);
  const officer = s.peds.find(actor => actor.id === stop.officerId);
  if (!patrol || patrol.health <= 0 && (!officer || officer.health <= 0) || officer && (officer.health <= 0 || officer.mode === 'downed' || officer.mode === 'retreat')) {
    clearStop(s, 'cancelled'); hooks.emit('pursuit', 'traffic_lost', { text: 'The traffic unit is no longer available. The stop has ended.' }); return;
  }
  const at = position(s);
  // Raw sight of an unrelated car cannot retroactively reveal an unseen swap.
  // Watched transfers explicitly update stop.suspect at the entry/exit boundary.
  const knownSubject = !ride || ride.id === stop.vehicleId || stop.suspect?.subject.kind === 'vehicle' &&
    stop.suspect.subject.vehicleId === ride.id;
  const visible = knownSubject && (patrolCanSee(s, patrol, at, w) || !!officer && officerCanSee(s, officer, at, w));
  if (visible) {
    stop.lastSeen = point(at); stop.lastSeenAt = s.time; stop.lostFor = 0;
    // Old fixtures without evidence preserve their original behavior; a later
    // handoff must never invent an original report from the live hidden car.
    if (stop.originalSuspect) stop.suspect = snapshotSuspect(s);
  }
  else stop.lostFor += dt;
  patrol.siren = true;
  const stopped = ride ? ride.speed < .65 : !s.player.moving && !input.attack;
  const original = s.vehicles.find(car => car.id === stop.vehicleId);
  const staysNearby = !!original && distance(at, original) < 7 || !ride && stop.phase !== 'pull-over' && distance(at, stop.position) < 7;
  const pushed = ride && Math.abs(input.throttle) <= .1 && s.time < observationFor(law).pushedUntil;
  if (pushed && stop.phase !== 'pull-over') stop.position = point(at);
  if (ride && ride.id !== stop.vehicleId || !ride && !staysNearby || stop.phase !== 'pull-over' &&
    !pushed && (ride && ride.speed > 3 || distance(at, stop.position) > 9 && (ride ? Math.abs(input.throttle) > .12 : s.player.moving))) {
    escalateStop(s, 'You left the traffic stop.', hooks, visible); return;
  }
  if (stop.phase === 'pull-over') {
    const safe = original && safeStop(original, w);
    stop.stoppedFor = stopped && safe && distance(patrol, at) < 42 ? stop.stoppedFor + dt : 0;
    stop.instruction = stopped && !safe ? 'Clear the junction and move to the right-hand curb or a safe lay-by.'
      : stop.stoppedFor > 0 ? 'Stay stopped. The officer is approaching.' : 'Pull to the right, clear the junction, and stop. Stay near your vehicle.';
    if (stop.stoppedFor >= STATIONARY_HOLD && patrol.speed < .8) {
      const deployed = officer ?? deployTrafficOfficer(s, patrol, w, hooks);
      if (deployed) { stop.officerId = deployed.id; stop.phase = 'contact'; stop.position = point(at); stop.contactFor = 0; }
      else stop.instruction = 'Give the patrol and your driver’s door room. The officer needs a clear approach.';
    }
    // A blocked patrol, a turn outside its field of view or a stationary driver
    // cannot turn lawful compliance into a failure-to-yield charge.
    if (s.time > stop.deadline && !stopped && (ride?.speed ?? 0) > 3) {
      escalateStop(s, 'You ignored the signal to pull over.', hooks, visible); return;
    }
    if (!stop.warning && s.time > stop.deadline - 10) {
      stop.warning = true;
      hooks.emit('pursuit', 'traffic_warning', { text: 'Patrol warning: pull over now. Continuing to drive away will become failure to yield.' });
    }
    return;
  }
  const contact = trafficOfficerContact(s, stop, w);
  if (stop.phase === 'contact') {
    stop.contactFor = contact && stopped ? stop.contactFor + dt : 0;
    stop.instruction = contact ? 'The officer is writing your citation. Remain still.' : 'Stay stopped and leave room beside the driver’s door.';
    if (stop.contactFor >= CONTACT_HOLD) {
      stop.phase = 'citation'; stop.instruction = 'Pay the fine to leave. Refusal or inability to pay leads to custody.';
      hooks.emit('pursuit', 'traffic_citation', { value: stop.fine, text: `${stop.violations.map(item => item.label).join('; ')}. Total fine: $${stop.fine}. Pay to leave or refuse and face custody.` });
    }
  } else if (stop.phase === 'custody') {
    stop.instruction = contact ? 'You are being detained. Surrender peacefully or flee and face a criminal pursuit.'
      : 'Stay nearby and leave a clear doorway. The officer must reach you before taking you into custody.';
    if (contact && stopped && s.time >= stop.deadline) performTrafficAction(s, 'surrender', w, hooks);
  }
}
