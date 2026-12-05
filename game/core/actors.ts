import { PedestrianFlow, steerStep, turnBody } from './pedestrian-flow';
import { sidewalkDetour } from './sidewalk-detour';
import { M03_ENCOUNTER } from '../m03-content';
import { isCrownWatch, watchOnDuty } from '../retaliation-rate';
import { clearFootSegment, findFootRoute } from './foot-navigation';
import { resolveVehicleModel } from '../vehicle-catalog';
import { crossesVehicle, pointVehicleContact, vehicleExitPositions } from './vehicle-footprint';
import { damageCivilian, panicCrowd } from './crowd';
import { sweptVehiclePedestrianContact } from './pedestrian-impact';
import { captureHarvesterVictim, harvesterImpact, touchesHarvesterHeader } from './farm-machinery';
import { applyPlayerDamage, hasCombatStatus } from './combat';
import { animalBody, animalTargets, clearAnimalContact, clearBodyContact, emitAnimalDamage } from './animal-targeting';
import { hearOpponent, partnerPosition, searchWaypoint, seeOpponent, seesOpponent } from './enemy-attention';
import { hearsAt, streetLineOfSight } from './street-senses';
import { remember, recognizedOpponent, identifiesLead } from './street-memory';
import { blocksNightPunch, canCounterPunch } from './night-combat';
import type { DamageSource, FootState, GameEvent, GameEventType, GameInput, GameState, NpcSnapshot, NpcState, Vec2, VehicleState, WorldDefinition } from './types';
export type ActorEmit = (type: GameEventType, key: string, extra?: Partial<GameEvent>) => void;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const playerPosition = (s: GameState) => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
const workerFor = (s: GameState) => s.peds.find(ped => ped.role === 'worker');
export function createFootState(): FootState {
  return { aimX: 0, aimZ: -1, attackCooldown: 0, attackTimer: 0, dodgeCooldown: 0, dodgeTimer: 0,
    dodgeX: 0, dodgeZ: -1, attackHeld: false, commandHeld: false, sneaking: false };
}
export function createActor(id: string, role: NpcState['role'], p: Vec2, heading: number): NpcState {
  return { id, role, ...point(p), heading, health: role === 'worker' ? 100 : 60,
    mode: role === 'guard' ? 'patrol' : 'waiting', awareness: 0, attackCooldown: 0, actionTimer: 0,
    stunTimer: 0, searchTimer: 0, damageCooldown: 0, patrolIndex: 0, lastKnown: point(p), vehicleId: null,
    previous: { ...point(p), heading }, moving: false, path: [], pathIndex: 0, repathTimer: 0 };
}
export function spawnM03Actors(s: GameState): void {
  for (const [index, route] of M03_ENCOUNTER.guardPatrols.entries()) {
    const id = `m03-guard-${index + 1}`;
    if (!s.peds.some(ped => ped.id === id)) s.peds.push(createActor(id, 'guard', route[0], Math.atan2(route[1].x - route[0].x, -(route[1].z - route[0].z))));
  }
  if (!workerFor(s)) s.peds.push(createActor('m03-worker', 'worker', M03_ENCOUNTER.worker, Math.PI));
}
export function actorSnapshots(s: GameState): NpcSnapshot[] {
  // Marr's men belong to a checkpoint only while the trap is set or sprung.
  const officers = s.campaign.courtesy === 'paged' || s.campaign.courtesy === 'seized';
  const active = s.peds.filter(actor => isCrownWatch(actor.id) && watchOnDuty(s.retaliation?.stage) ||
    !actor.role.startsWith('incident-') && (actor.role !== 'officer' || officers && !actor.pursuit?.carId))
    .map(({ previous, moving, path, pathIndex, repathTimer, reaction, attention, pursuit, ...snapshot }) => ({ ...snapshot, lastKnown: point(snapshot.lastKnown) }));
  // M11 works a later shift at the same yard. Keep the extraction record for old saves.
  if (s.protagonists?.companionRetired && !active.some(actor => actor.id === 'm03-worker')) {
    const worker = s.checkpoint.peds?.find(actor => actor.id === 'm03-worker');
    if (worker) active.push(structuredClone(worker));
  }
  if (!s.retaliation || active.some(actor => actor.id.startsWith('m03-guard'))) return active;
  return active.concat(s.checkpoint.peds?.filter(actor => actor.id.startsWith('m03-') && !active.some(saved => saved.id === actor.id)) ?? []);
}
export function restoreActors(s: GameState, snapshots: readonly NpcSnapshot[]): void {
  const shift = snapshots.filter(actor => !(s.retaliation && actor.id.startsWith('m03-'))
    && !(s.protagonists?.companionRetired && actor.id === 'm03-worker'));
  s.peds = shift.map(snapshot => ({ ...structuredClone(snapshot), previous: { x: snapshot.x, z: snapshot.z, heading: snapshot.heading },
    moving: false, path: [], pathIndex: 0, repathTimer: 0 }));
}
export function recruitWorker(s: GameState): boolean {
  const worker = workerFor(s); if (!worker || worker.health <= 0 || worker.mode === 'riding' || worker.mode === 'safe') return false;
  worker.mode = 'following'; worker.vehicleId = null; worker.path = []; worker.repathTimer = 0; return true;
}
function movePoint(p: Vec2, dx: number, dz: number, w: WorldDefinition): void {
  const next = { x: p.x + dx, z: p.z + dz };
  if (clearFootSegment(p, next, w)) { p.x = next.x; p.z = next.z; return; }
  const x = { x: next.x, z: p.z }; if (clearFootSegment(p, x, w)) p.x = x.x;
  const z = { x: p.x, z: next.z }; if (clearFootSegment(p, z, w)) p.z = z.z;
}
function clearOfCars(p: Vec2, s: GameState, except?: VehicleState): boolean {
  return s.vehicles.every(car => car === except || !pointVehicleContact(p, .6, car));
}
export function companionExitVehicle(s: GameState, car: VehicleState, world: WorldDefinition, emit?: ActorEmit): boolean {
  const worker = workerFor(s); if (!worker || worker.mode !== 'riding' || worker.vehicleId !== car.id) return true;
  if (car.flight && (!car.flight.grounded || car.flight.altitude > .35)) return false;
  const candidates = vehicleExitPositions(car, 2.8, 4);
  // The companion prefers the passenger side, opposite Mara's first exit.
  [candidates[0], candidates[1]] = [candidates[1], candidates[0]];
  const safe = candidates.find(p => clearFootSegment(car, p, world) && clearOfCars(p, s, car) && distance(p, s.player) > 1.2);
  if (!safe) return false;
  Object.assign(worker, safe, { heading: car.heading, mode: 'following', vehicleId: null, moving: false, path: [], repathTimer: 0 });
  worker.previous = { ...safe, heading: car.heading }; emit?.('companion', 'worker_exited'); return true;
}
export function releaseWorker(s: GameState, world: WorldDefinition): boolean {
  const worker = workerFor(s); if (!worker || worker.health <= 0) return false;
  if (worker.mode === 'riding') {
    const car = s.vehicles.find(v => v.id === worker.vehicleId); if (!car || car.speed > 2.5 || !companionExitVehicle(s, car, world)) return false;
  }
  worker.mode = 'safe'; worker.vehicleId = null; worker.moving = false; worker.path = []; return true;
}
/** All authored actor injuries share one event; presentation never applies damage. */
export function damageNpc(s: GameState, actor: NpcState, amount: number, source: DamageSource,
  dx: number, dz: number, strength: number, emit: ActorEmit, world?: WorldDefinition, instigator = 'player'): boolean {
  if (!Number.isFinite(amount) || amount <= 0 || actor.health <= 0 || actor.mode === 'safe' || actor.mode === 'riding'
    || source !== 'firearm' && actor.damageCooldown > 0) return false;
  if (actor.role === 'incident-hostile' && source === 'melee' && blocksNightPunch(s, actor, dx, dz)) {
    emit('combat', 'night_guard', {x: actor.x, z: actor.z, ref: actor.id});
    return false;
  }
  const counter = actor.role === 'incident-hostile' && source === 'melee' && canCounterPunch(s, actor, dx, dz);
  const targetWasConscious = actor.mode !== 'downed' && actor.mode !== 'stunned'
    && actor.stunTimer <= 0 && !hasCombatStatus(s, actor.id, 'stun');
  const damage = Math.min(actor.health, amount), length = Math.hypot(dx, dz) || 1;
  dx /= length; dz /= length;
  actor.health = Math.max(0, actor.health - damage); actor.moving = false;
  // A dispatched officer's identity expires with the patrol car. Only returning people can remember the player.
  if (world && actor.role !== 'worker' && actor.role !== 'incident-local' && !actor.pursuit?.carId &&
    !actor.id.startsWith('incident-crime-') && !actor.id.startsWith('incident-rampage-') && actor.health > 0 &&
    (instigator === 'player' || instigator === s.player.vehicleId) && identifiesLead(s,actor,world,21)) remember(s,actor.id,'hurt');
  actor.damageCooldown = source === 'vehicle' ? .9 : source === 'firearm' ? .08 : source === 'fire' ? .06 : .2;
  actor.actionTimer = 0; actor.path = []; actor.repathTimer = 0;
  const intensity = Math.max(0, Math.min(1, strength));
  const impulse = intensity * (source === 'vehicle' ? 18 : 6);
  actor.reaction = { vx: dx * impulse, vz: dz * impulse, time: source === 'vehicle' ? .7 : .28 };
  const fatal = actor.health === 0 && source !== 'melee';
  if (actor.role !== 'worker' && actor.role !== 'incident-local' && source !== 'fire') {
    const clue = { x: actor.x - dx * 2, z: actor.z - dz * 2 };
    hearOpponent(actor, world && !clearFootSegment(actor, clue, world) ? actor : clue, s.time, 'sound');
  }
  if (actor.role === 'guard') {
    actor.awareness = 1; markConfrontation(s, emit);
    if (actor.health === 0) {
      actor.mode = fatal ? 'downed' : 'retreat'; actor.stunTimer = .5;
      emit('combat', fatal ? 'guard_downed' : 'guard_retreat', { x: actor.x, z: actor.z });
    } else { actor.mode = 'stunned'; actor.stunTimer = source === 'vehicle' ? .9 : .4; emit('combat', 'guard_hit', { value: damage, x: actor.x, z: actor.z }); }
  } else if (actor.role === 'officer') {
    // Marr's men fall back when beaten, like Crown's guards; only lethal force puts one down.
    actor.awareness = 1;
    if (actor.health === 0) {
      actor.mode = fatal ? 'downed' : 'retreat'; actor.stunTimer = .5;
      emit('combat', fatal ? 'officer_downed' : 'officer_retreat', { x: actor.x, z: actor.z });
    } else { actor.mode = 'stunned'; actor.stunTimer = source === 'vehicle' ? .9 : .45; emit('combat', 'officer_hit', { value: damage, x: actor.x, z: actor.z }); }
  } else if (actor.role === 'incident-hostile' || actor.role === 'incident-local') {
    if (counter && actor.health > 0) {
      // The first punch lands, but a rested bruiser plants his feet to answer it.
      actor.reaction = undefined; actor.stunTimer = 0; actor.mode = 'windup';
      actor.heading = Math.atan2(-dx, dz); actor.actionTimer = .48;
    } else {
      actor.stunTimer = source === 'vehicle' ? .9 : .42;
      actor.mode = actor.health > 0 ? 'stunned' : 'downed';
    }
  } else {
    actor.stunTimer = .45;
    if (actor.health === 0) actor.mode = 'downed';
    emit('companion', 'worker_hit', { value: damage, x: actor.x, z: actor.z });
  }
  emit('combat', 'damage_impact', { x: actor.x, z: actor.z, value: damage,
    impact: { source, targetId: actor.id, targetKind: 'npc', instigatorId:instigator, targetWasConscious,
      directionX: dx, directionZ: dz, damage, fatal, strength: intensity } });
  panicCrowd(s, actor, source === 'firearm' ? 38 : 18, world, 'impact');
  return true;
}

/** Arsenal hits use the same injury path as firearms: reactions, crowd panic and impact events. */
export function damageGuard(s: GameState, guard: NpcState, amount: number, emit: ActorEmit, ranged = false, world?: WorldDefinition): void {
  damageNpc(s, guard, amount, ranged ? 'firearm' : 'melee', guard.x - s.player.x, guard.z - s.player.z, ranged ? .6 : .3, emit, world);
}

export function alertActorsToNoise(s: GameState, position: Vec2, radius: number, emit: ActorEmit, world: WorldDefinition): void {
  let heard = false;
  // A shot near Marr's waiting men springs his trap; the encounter turns awareness into a seizure.
  for (const actor of s.peds) {
    if (actor.health <= 0 || actor.mode === 'retreat' || !hearsAt(actor, position, radius, world)) continue;
    if (actor.role === 'officer' && actor.mode === 'waiting') actor.awareness = 1;
    if (actor.role !== 'guard' && actor.role !== 'incident-hostile' && actor.role !== 'officer') continue;
    hearOpponent(actor, position, s.time, 'sound');
    if (actor.role === 'guard') {
      actor.awareness = 1;
      if (actor.mode !== 'stunned' && actor.mode !== 'windup') actor.mode = 'chase';
      heard = true;
    }
  }
  if (heard) markConfrontation(s, emit);
}
export function stepFootActions(s: GameState, input: GameInput, dt: number, world: WorldDefinition, emit: ActorEmit): void {
  const foot = s.foot;
  for (const key of ['attackCooldown', 'attackTimer', 'dodgeCooldown', 'dodgeTimer'] as const) foot[key] = Math.max(0, foot[key] - dt);
  foot.sneaking = !s.player.vehicleId && !!input.sneak;
  const aimLength = Math.hypot(input.aimX ?? 0, input.aimZ ?? 0), moveLength = Math.hypot(input.moveX, input.moveZ);
  if (aimLength > .12) { foot.aimX = input.aimX! / aimLength; foot.aimZ = input.aimZ! / aimLength; }
  else if (!s.player.vehicleId && moveLength > .1) { foot.aimX = input.moveX / moveLength; foot.aimZ = input.moveZ / moveLength; }
  else { foot.aimX = Math.sin(s.player.heading); foot.aimZ = -Math.cos(s.player.heading); }
  if (!s.player.vehicleId && !hasCombatStatus(s, 'player', 'stun') && input.dodge && foot.dodgeCooldown === 0) {
    foot.dodgeX = moveLength > .1 ? input.moveX / moveLength : foot.aimX;
    foot.dodgeZ = moveLength > .1 ? input.moveZ / moveLength : foot.aimZ;
    foot.dodgeTimer = .24; foot.dodgeCooldown = .95; s.player.damageCooldown = Math.max(s.player.damageCooldown, .24);
    emit('combat', 'player_dodge', { x: s.player.x, z: s.player.z });
  }
  // Switching and firing share a frame; do not throw an unintended punch first.
  const changingWeapon = input.weaponCycle || input.weaponSlot !== undefined;
  if (!s.player.vehicleId && s.combat.equipped === 'unarmed' && s.arsenal.equipped === 'unarmed' && !changingWeapon && !hasCombatStatus(s, 'player', 'stun') && input.attack && foot.attackCooldown === 0 && foot.dodgeTimer === 0) {
    foot.attackCooldown = .58; foot.attackTimer = .22; s.player.heading = Math.atan2(foot.aimX, -foot.aimZ);
    foot.strikeX = foot.aimX; foot.strikeZ = foot.aimZ;
    emit('combat', 'player_strike', { x: s.player.x, z: s.player.z });
    // A strike must reach the body: walls and any solid vehicle between block it, as for animals (#89).
    const target = s.peds.filter(ped => ped.health > 0 && !['safe', 'riding'].includes(ped.mode) && distance(s.player, ped) < 2.45
      && ((ped.x - s.player.x) * foot.aimX + (ped.z - s.player.z) * foot.aimZ) / Math.max(.1, distance(s.player, ped)) > .25
      && clearFootSegment(s.player, ped, world, 0) && clearBodyContact(s, world, s.player, ped, 1.05, 1.05)).sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
    const civilian = s.crowd.filter(ped => ped.health > 0 && distance(s.player, ped) < 2.45
      && ((ped.x - s.player.x) * foot.aimX + (ped.z - s.player.z) * foot.aimZ) / Math.max(.1, distance(s.player, ped)) > .25
      && clearFootSegment(s.player, ped, world, 0) && clearBodyContact(s, world, s.player, ped, 1.05, 1.05)).sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
    const animal = animalTargets(s).filter(candidate => candidate.health > 0 && animalBody(candidate).bottom < 1.8
      && distance(s.player, candidate) < 2.45
      && ((candidate.x - s.player.x) * foot.aimX + (candidate.z - s.player.z) * foot.aimZ) / Math.max(.1, distance(s.player, candidate)) > .25
      && clearAnimalContact(s, world, s.player, candidate)).sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
    if (animal && (!target || distance(s.player, animal) < distance(s.player, target))
      && (!civilian || distance(s.player, animal) < distance(s.player, civilian)))
      emitAnimalDamage(s, animal.id, 22, 'melee', emit, 'player', { x: foot.aimX, z: foot.aimZ });
    else if (civilian && (!target || distance(s.player, civilian) < distance(s.player, target)))
      damageCivilian(s, civilian, 22, 'melee', foot.aimX, foot.aimZ, .35, emit, 'player', world);
    else if (target) damageNpc(s, target, 22, 'melee', foot.aimX, foot.aimZ, .35, emit, world);
  }
  if (input.command && !foot.commandHeld && s.campaign.workerRecruited && (!s.partner || s.partner.phase === 'idle')) {
    const worker = workerFor(s);
    if (worker && worker.health > 0 && ['following', 'waiting'].includes(worker.mode)) {
      if (distance(worker, playerPosition(s)) > 45) emit('companion', 'worker_too_far', { text: 'Get closer so Kian can hear you.' });
      else {
        worker.mode = worker.mode === 'following' ? 'waiting' : 'following'; worker.path = []; worker.repathTimer = 0;
        emit('companion', worker.mode === 'following' ? 'worker_following' : 'worker_waiting', { text: worker.mode === 'following' ? 'Kian is following.' : 'Kian is waiting here.' });
      }
    }
  }
  foot.attackHeld = !!input.attack; foot.commandHeld = !!input.command;
}

export function walkTo(ped: NpcState, target: Vec2, speed: number, dt: number, s: GameState, world: WorldDefinition, stop = .35): void {
  if (distance(ped, target) <= stop) { ped.moving = false; return; }
  const cars = s.vehicles.filter(car => Math.abs(car.x-ped.x)<22 && Math.abs(car.z-ped.z)<22);
  const direct = clearFootSegment(ped,target,world);
  const directWalk = direct && !cars.some(car => crossesVehicle(ped,target,car,.6));
  const destination = ped.path.at(-1);
  if (directWalk) {
    if (ped.path.length !== 1 || !destination || destination.x !== target.x || destination.z !== target.z) {
      ped.path = [point(target)];
    }
    ped.pathIndex = 0;
  } else if ((destination && distance(destination,target)>3) || (ped.repathTimer<=0 &&
      (!destination || distance(ped,destination)<=stop || !clearFootSegment(ped,ped.path[ped.pathIndex] ?? target,world)))) {
    ped.path = direct ? [point(target)] : findFootRoute(ped,target,world).slice(1);
    ped.pathIndex=0;
    ped.repathTimer=.65;
  }
  let waypoint = ped.path[ped.pathIndex];
  while (waypoint && distance(ped, waypoint) < .3 && ped.pathIndex < ped.path.length - 1) waypoint = ped.path[++ped.pathIndex];
  if (!waypoint) { ped.moving = false; return; }
  // Keep the intermediate corners until there is a clear walk past the car.
  // Only plan a bypass when a parked vehicle obstructs the next few metres.
  if (!directWalk && cars.length && ped.repathTimer<=0) {
    const gap = distance(ped,waypoint);
    const at = (along:number) => {
      const t = Math.min(1,along/Math.max(.001,gap));
      return {x:ped.x+(waypoint.x-ped.x)*t,z:ped.z+(waypoint.z-ped.z)*t};
    };
    const near = at(3);
    if (cars.some(car => Math.hypot(car.vx,car.vz)<.25 && crossesVehicle(ped,near,car,.6))) {
      const clear = (a:Vec2,b:Vec2) => clearFootSegment(a,b,world) && !cars.some(car=>crossesVehicle(a,b,car,.6));
      for (const ahead of [7,11,16]) {
        const end = at(ahead), bypass = sidewalkDetour(ped,end,clear);
        if (bypass) {
          const consumed = ahead>=gap ? 1 : 0;
          ped.path.splice(ped.pathIndex,consumed,...bypass);
          waypoint=ped.path[ped.pathIndex];
          break;
        }
        if (ahead>=gap) break;
      }
      ped.repathTimer=.7;
    }
  }
  const dx = waypoint.x - ped.x, dz = waypoint.z - ped.z, length = Math.hypot(dx, dz), old = point(ped);
  const amount = Math.min(speed * dt, length);
  if (length > .001) {
    const bodies = PedestrianFlow.current(s)?.around(ped) ?? [];
    const strideX = dx / length * amount;
    const strideZ = dz / length * amount;
    const step = steerStep(ped,strideX,strideZ,speed,bodies,(x,z) => {
      if (!clearFootSegment(ped,{x,z},world)) return false;
      const probeScale=Math.min(1,length)/Math.max(.001,Math.hypot(x-ped.x,z-ped.z));
      const ahead={x:ped.x+(x-ped.x)*probeScale,z:ped.z+(z-ped.z)*probeScale};
      return cars.every(car=>!pointVehicleContact({x,z},.6,car) && !pointVehicleContact(ahead,.6,car));
    },Math.min(1,length/speed),1.08,true);
    if (step) {
      ped.heading = turnBody(ped.heading, Math.atan2(step.x,-step.z), dt, 4.8);
      movePoint(ped,step.x,step.z,world);
    }
  }
  for (const car of s.vehicles) {
    const contact = pointVehicleContact(ped, .6, car);
    if (contact) movePoint(ped, contact.nx * contact.depth, contact.nz * contact.depth, world);
  }
  for (const other of s.peds) if (other !== ped && other.mode !== 'riding') {
    const gap = distance(ped, other); if (gap > .01 && gap < .95) movePoint(ped, (ped.x - other.x) / gap * (.95 - gap), (ped.z - other.z) / gap * (.95 - gap), world);
  }
  ped.moving = distance(old, ped) > .002;
}
function markConfrontation(s: GameState, emit: ActorEmit): void {
  if (!['m03_reach_worker', 'm03_escort'].includes(s.campaign.stage)) return;
  if (s.campaign.m03Approach !== 'confront') emit('mission', 'm03_alarm');
  s.campaign.m03Approach = 'confront';
}
function inEncounterRange(p: Vec2): boolean {
  const b = M03_ENCOUNTER.bounds; return p.x > b.minX - 18 && p.x < b.maxX + 18 && p.z > b.minZ - 18 && p.z < b.maxZ + 18;
}
function hurtWorker(s: GameState, worker: NpcState, guard: NpcState, amount: number, emit: ActorEmit, world: WorldDefinition): void {
  damageNpc(s, worker, amount, 'melee', worker.x - guard.x, worker.z - guard.z, .25, emit, world, guard.id);
  worker.damageCooldown = Math.max(worker.damageCooldown, .9);
}
function updateGuard(guard: NpcState, s: GameState, dt: number, world: WorldDefinition, emit: ActorEmit): void {
  if (guard.mode === 'downed') return;
  if (s.campaign.stage === 'm03_return' || s.campaign.m03Complete) { guard.mode = 'retreat'; guard.actionTimer = 0; }
  if (guard.mode === 'retreat') {
    if (guard.stunTimer === 0) walkTo(guard, M03_ENCOUNTER.guardRetreat, 3.5, dt, s, world, 1.3);
    return;
  }
  if (guard.mode === 'stunned') { if (guard.stunTimer === 0) guard.mode = 'chase'; else return; }
  const player = playerPosition(s), worker = workerFor(s);
  const candidates: Vec2[] = 'flight' in player && (player.flight?.altitude ?? 0) > 1.8 ? [] : [player];
  if (s.campaign.workerRecruited && worker && worker.health > 0 && !['riding', 'safe'].includes(worker.mode)) candidates.push(worker);
  const seen = candidates.filter(target => inEncounterRange(target) && seesOpponent(guard, target, s, world, M03_ENCOUNTER.guardSightRange, M03_ENCOUNTER.guardHalfAngle)).sort((a, b) => distance(guard, a) - distance(guard, b))[0];
  const subject = seen === worker && worker ? worker.id : 'player';
  const heard = !s.player.vehicleId && s.player.sprinting && hearsAt(guard, player, 7, world);
  if (seen || heard) {
    if (seen) {
      seeOpponent(guard, seen, subject, s, world, guard.awareness >= .99);
      if (guard.awareness < .99 && guard.mode !== 'chase') guard.searchTimer = 3.5;
    }
    else hearOpponent(guard, player, s.time, 'sound');
    const sneakingTarget = s.foot.sneaking && (seen === player || seen === worker && worker?.mode === 'following');
    // A cautious pair gets over two seconds to react to the visible suspicion meter.
    const recognized = seen === player && recognizedOpponent(s,guard);
    guard.awareness = Math.min(1, guard.awareness + dt * (recognized ? 3.2 : heard ? 1.5 : sneakingTarget ? .45 : 1.25));
    if (guard.awareness >= 1 && !['chase', 'windup'].includes(guard.mode)) { guard.mode = 'chase'; markConfrontation(s, emit); emit('combat', 'guard_alert', { x: guard.x, z: guard.z }); }
    else if (guard.mode === 'patrol' && guard.awareness > .08) guard.mode = 'suspicious';
  } else {
    guard.awareness = Math.max(0, guard.awareness - dt * .5);
    if (guard.searchTimer === 0 && guard.mode !== 'windup') { guard.mode = 'patrol'; guard.attention = undefined; }
  }
  if (guard.mode === 'windup') {
    if (guard.actionTimer > 0) return;
    const attackable = candidates.filter(target => distance(guard, target) < 2.3 && clearFootSegment(guard, target, world, 0) && streetLineOfSight(s, guard, target, world)
      && ((target.x - guard.x) * Math.sin(guard.heading) - (target.z - guard.z) * Math.cos(guard.heading)) / Math.max(.1, distance(guard, target)) > .2)
      .sort((a, b) => distance(guard, a) - distance(guard, b))[0];
    if (attackable === player && !s.player.vehicleId && s.foot.dodgeTimer === 0 && s.player.damageCooldown === 0) {
      const damage = applyPlayerDamage(s, 14); s.player.damageCooldown = .75;
      const gap = Math.max(.1, distance(s.player, guard)); movePoint(s.player, (s.player.x - guard.x) / gap, (s.player.z - guard.z) / gap, world);
      emit('combat', 'player_hit', { value: 14, x: s.player.x, z: s.player.z });
      emit('combat', 'damage_impact', { x: s.player.x, z: s.player.z, impact: { source: 'melee', targetId: 'player', targetKind: 'player',
        directionX: (s.player.x - guard.x) / gap, directionZ: (s.player.z - guard.z) / gap, damage, fatal: s.player.health === 0, strength: .25 } });
    } else if (worker && attackable === worker) hurtWorker(s, worker, guard, 18, emit, world);
    guard.mode = 'chase'; guard.attackCooldown = .9; return;
  }
  if (!seen && guard.searchTimer > 0 && (guard.mode === 'chase' || guard.attention?.action !== 'track' || guard.awareness >= .95)) {
    // A loud report keeps the existing combat alarm active as the guard pursues its location.
    if (guard.attention?.cue !== 'sound') guard.mode = 'suspicious';
    const goal = searchWaypoint(guard, s, world, dt);
    if (goal) walkTo(guard, goal, 3.1, dt, s, world, .45);
    return;
  }
  if (guard.mode === 'chase' && seen) {
    const spacing = partnerPosition(guard, seen, subject, s, world);
    if (spacing) { walkTo(guard, spacing, 3.7, dt, s, world); guard.heading = Math.atan2(seen.x - guard.x, guard.z - seen.z); return; }
    if (distance(guard, seen) < 1.9 && guard.attackCooldown === 0 && clearFootSegment(guard, seen, world, 0)) {
      guard.mode = 'windup'; guard.actionTimer = .6; guard.heading = Math.atan2(seen.x - guard.x, -(seen.z - guard.z)); return;
    }
    walkTo(guard, seen, 4.8, dt, s, world, 1.6); return;
  }
  if (guard.mode === 'suspicious') { guard.heading = Math.atan2(guard.lastKnown.x - guard.x, -(guard.lastKnown.z - guard.z)); return; }
  if (guard.mode === 'patrol' && seen) {
    // Give a first glimpse time to register before turning toward the next patrol point.
    guard.heading = Math.atan2(seen.x - guard.x, guard.z - seen.z); return;
  }
  const index = guard.id.endsWith('2') ? 1 : 0, route = M03_ENCOUNTER.guardPatrols[index];
  if (distance(guard, route[guard.patrolIndex]) < .6) guard.patrolIndex = (guard.patrolIndex + 1) % route.length;
  walkTo(guard, route[guard.patrolIndex], 1.8, dt, s, world);
}
const passengerSeatWarnings = new WeakMap<NpcState, string>();
function updateWorker(worker: NpcState, s: GameState, dt: number, world: WorldDefinition, emit: ActorEmit): void {
  if (worker.mode === 'riding') {
    const car = s.vehicles.find(vehicle => vehicle.id === worker.vehicleId);
    if (!car) { worker.mode = 'downed'; worker.health = 0; return; }
    worker.x = car.x; worker.z = car.z; worker.heading = car.heading;
    if (car.health <= 0 && !companionExitVehicle(s, car, world, emit)) { worker.mode = 'downed'; worker.health = 0; }
    return;
  }
  if (worker.mode !== 'following' || worker.stunTimer > 0) return;
  const car = s.vehicles.find(v => v.id === s.player.vehicleId);
  if (car) {
    if (car.flight && (!car.flight.grounded || car.flight.altitude > .35)) { worker.moving = false; worker.path = []; return; }
    if (resolveVehicleModel(car).seats < 2) {
      if (passengerSeatWarnings.get(worker) !== car.id) {
        passengerSeatWarnings.set(worker, car.id);
        emit('companion', 'worker_needs_seat', { text: 'Kian needs a passenger seat. Bring a vehicle with room for both of you.' });
      }
      worker.moving = false; worker.path = []; return;
    }
    passengerSeatWarnings.delete(worker);
    const door = vehicleExitPositions(car, 2.8, 4).slice(0, 2)
      .filter(p => clearFootSegment(p, p, world) && clearOfCars(p, s, car)).sort((a, b) => distance(worker, a) - distance(worker, b))[0];
    if (!door) return;
    if (car.speed < 1.5 && car.health > 0 && distance(worker, door) < 1.4 && clearFootSegment(worker, car, world, .1)) {
      worker.mode = 'riding'; worker.vehicleId = car.id; worker.x = car.x; worker.z = car.z; worker.heading = car.heading; worker.path = [];
      emit('companion', 'worker_boarded'); emit('mission', 'm03_worker_boarded'); return;
    }
    walkTo(worker, door, 5.6, dt, s, world, .6); return;
  }
  passengerSeatWarnings.delete(worker);
  const gap = distance(worker, s.player);
  if (gap > 2.2) walkTo(worker, s.player, s.foot.sneaking ? 3 : gap > 9 ? 6 : 5, dt, s, world, 2);
}
export function stepActors(s: GameState, dt: number, world: WorldDefinition, emit: ActorEmit): void {
  for (const actor of s.peds) {
    actor.previous = { x: actor.x, z: actor.z, heading: actor.heading }; actor.moving = false;
    for (const key of ['attackCooldown', 'actionTimer', 'stunTimer', 'searchTimer', 'damageCooldown', 'repathTimer'] as const) actor[key] = Math.max(0, actor[key] - dt);
    if (actor.reaction) {
      const reaction = actor.reaction;
      movePoint(actor, reaction.vx * dt, reaction.vz * dt, world);
      reaction.vx *= Math.exp(-7 * dt); reaction.vz *= Math.exp(-7 * dt); reaction.time -= dt;
      if (reaction.time <= 0) actor.reaction = undefined;
    }
    if (actor.mode !== 'riding' && actor.mode !== 'safe' && actor.health > 0) for (const car of s.vehicles) {
      if (actor.damageCooldown > 0) break;
      const hit = sweptVehiclePedestrianContact(actor, .5, car, { x: 0, z: 0 }, dt);
      if (touchesHarvesterHeader(car, hit, .5)) {
        const caught = damageNpc(s, actor, actor.health, 'vehicle', -Math.sin(car.heading), Math.cos(car.heading), 1,
          (type, key, extra) => emit(type, key, harvesterImpact(extra)), world, car.id);
        if (caught) {
          actor.reaction = { vx: -Math.sin(car.heading) * 1.2, vz: Math.cos(car.heading) * 1.2, time: .45 };
          captureHarvesterVictim(actor, car, s.time);
        }
        continue;
      }
      if (!hit || hit.closingSpeed <= 3) continue;
      damageNpc(s, actor, Math.min(120, (hit.closingSpeed - 2) * 5), 'vehicle', hit.nx, hit.nz, Math.min(1, hit.closingSpeed / 22), emit, world,car.id);
    }
    if (!hasCombatStatus(s, actor.id, 'stun')) {
      // Pursuit and story officers act after this shared collision and timer step.
      if (actor.role === 'guard') updateGuard(actor, s, dt, world, emit);
      else if (actor.role === 'worker') updateWorker(actor, s, dt, world, emit);
    }
    if (!s.player.vehicleId && actor.mode !== 'riding' && actor.mode !== 'downed'
      && actor.id !== s.noScript?.active?.hostage?.actorId) {
      const gap = distance(s.player, actor);
      if (gap < 1.05) {
        const dx = gap > .01 ? (s.player.x - actor.x) / gap : Math.cos(actor.heading);
        const dz = gap > .01 ? (s.player.z - actor.z) / gap : Math.sin(actor.heading);
        movePoint(s.player, dx * (1.05 - gap), dz * (1.05 - gap), world);
      }
    }
  }
  const worker = workerFor(s);
  if (worker && worker.health <= 0 && s.recoveryTimer === 0 && !s.campaign.m03Complete) {
    worker.mode = 'downed'; s.recoveryTimer = 1.8; s.recoveryReason = 'worker_downed';
    emit('companion', 'worker_down', { text: 'Kian is down. Returning both of you to the last safe checkpoint.' }); emit('mission', 'm03_worker_downed');
  }
}
