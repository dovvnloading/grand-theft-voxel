import { M03_ENCOUNTER } from '../m03-content';
import { actorLineOfSight, clearFootSegment, findFootRoute } from './foot-navigation';
import type { FootState, GameEvent, GameEventType, GameInput, GameState, NpcSnapshot, NpcState, Vec2, VehicleState, WorldDefinition } from './types';
export type ActorEmit = (type: GameEventType, key: string, extra?: Partial<GameEvent>) => void;
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (p: Vec2): Vec2 => ({ x: p.x, z: p.z });
const playerPosition = (s: GameState) => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
const workerFor = (s: GameState) => s.peds.find(ped => ped.role === 'worker');
export function createFootState(): FootState {
  return { aimX: 0, aimZ: -1, attackCooldown: 0, attackTimer: 0, dodgeCooldown: 0, dodgeTimer: 0,
    dodgeX: 0, dodgeZ: -1, attackHeld: false, commandHeld: false, sneaking: false };
}
function createActor(id: string, role: NpcState['role'], p: Vec2, heading: number): NpcState {
  return { id, role, ...point(p), heading, health: role === 'guard' ? 60 : 100,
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
  return s.peds.map(({ previous, moving, path, pathIndex, repathTimer, ...snapshot }) => ({ ...snapshot, lastKnown: point(snapshot.lastKnown) }));
}
export function restoreActors(s: GameState, snapshots: readonly NpcSnapshot[]): void {
  s.peds = snapshots.map(snapshot => ({ ...structuredClone(snapshot), previous: { x: snapshot.x, z: snapshot.z, heading: snapshot.heading },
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
  return s.vehicles.every(car => car === except || distance(p, car) > 2.4);
}
export function companionExitVehicle(s: GameState, car: VehicleState, world: WorldDefinition, emit?: ActorEmit): boolean {
  const worker = workerFor(s); if (!worker || worker.mode !== 'riding' || worker.vehicleId !== car.id) return true;
  const rx = Math.cos(car.heading), rz = Math.sin(car.heading), fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
  const candidates = [
    { x: car.x + rx * 2.8, z: car.z + rz * 2.8 }, { x: car.x - rx * 2.8, z: car.z - rz * 2.8 },
    { x: car.x + fx * 4, z: car.z + fz * 4 }, { x: car.x - fx * 4, z: car.z - fz * 4 },
  ];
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
export function damageGuard(s: GameState, guard: NpcState, amount: number, emit: ActorEmit, ranged = false): void {
  if (guard.health <= 0 || (!ranged && guard.damageCooldown > 0)) return;
  guard.health = Math.max(0, guard.health - amount); guard.damageCooldown = .2; guard.awareness = 1;
  guard.lastKnown = point(s.player); guard.actionTimer = 0; guard.path = []; guard.repathTimer = 0;
  markConfrontation(s, emit);
  if (guard.health === 0) {
    guard.mode = ranged ? 'downed' : 'retreat'; guard.stunTimer = ranged ? 0 : .5; guard.moving = false;
    emit('combat', ranged ? 'guard_downed' : 'guard_retreat', { x: guard.x, z: guard.z });
  }
  else { guard.mode = 'stunned'; guard.stunTimer = .4; emit('combat', 'guard_hit', { value: amount, x: guard.x, z: guard.z }); }
}
export function stepFootActions(s: GameState, input: GameInput, dt: number, world: WorldDefinition, emit: ActorEmit): void {
  const foot = s.foot;
  for (const key of ['attackCooldown', 'attackTimer', 'dodgeCooldown', 'dodgeTimer'] as const) foot[key] = Math.max(0, foot[key] - dt);
  foot.sneaking = !s.player.vehicleId && !!input.sneak;
  const aimLength = Math.hypot(input.aimX ?? 0, input.aimZ ?? 0), moveLength = Math.hypot(input.moveX, input.moveZ);
  if (aimLength > .12) { foot.aimX = input.aimX! / aimLength; foot.aimZ = input.aimZ! / aimLength; }
  else if (!s.player.vehicleId && moveLength > .1) { foot.aimX = input.moveX / moveLength; foot.aimZ = input.moveZ / moveLength; }
  else { foot.aimX = Math.sin(s.player.heading); foot.aimZ = -Math.cos(s.player.heading); }
  if (!s.player.vehicleId && input.dodge && foot.dodgeCooldown === 0) {
    foot.dodgeX = moveLength > .1 ? input.moveX / moveLength : foot.aimX;
    foot.dodgeZ = moveLength > .1 ? input.moveZ / moveLength : foot.aimZ;
    foot.dodgeTimer = .24; foot.dodgeCooldown = .95; s.player.damageCooldown = Math.max(s.player.damageCooldown, .24);
    emit('combat', 'player_dodge', { x: s.player.x, z: s.player.z });
  }
  if (s.arsenal.equipped === 'unarmed' && !s.player.vehicleId && input.attack && foot.attackCooldown === 0 && foot.dodgeTimer === 0) {
    foot.attackCooldown = .58; foot.attackTimer = .22; s.player.heading = Math.atan2(foot.aimX, -foot.aimZ);
    emit('combat', 'player_strike', { x: s.player.x, z: s.player.z });
    const target = s.peds.filter(ped => ped.role === 'guard' && ped.health > 0 && distance(s.player, ped) < 2.45
      && ((ped.x - s.player.x) * foot.aimX + (ped.z - s.player.z) * foot.aimZ) / Math.max(.1, distance(s.player, ped)) > .25
      && clearFootSegment(s.player, ped, world, 0)).sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
    if (target) damageGuard(s, target, 22, emit);
  }
  if (input.command && !foot.commandHeld && s.campaign.workerRecruited) {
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

function walkTo(ped: NpcState, target: Vec2, speed: number, dt: number, s: GameState, world: WorldDefinition, stop = .35): void {
  if (distance(ped, target) <= stop) { ped.moving = false; return; }
  if (clearFootSegment(ped, target, world)) { ped.path = [point(target)]; ped.pathIndex = 0; }
  else if (ped.repathTimer <= 0 || !ped.path.length || distance(ped.path.at(-1)!, target) > 3) {
    ped.path = findFootRoute(ped, target, world).slice(1); ped.pathIndex = 0; ped.repathTimer = .65;
  }
  let waypoint = ped.path[ped.pathIndex];
  while (waypoint && distance(ped, waypoint) < .3 && ped.pathIndex < ped.path.length - 1) waypoint = ped.path[++ped.pathIndex];
  if (!waypoint) { ped.moving = false; return; }
  const dx = waypoint.x - ped.x, dz = waypoint.z - ped.z, length = Math.hypot(dx, dz), old = point(ped);
  const amount = Math.min(speed * dt, length);
  if (length > .001) { ped.heading = Math.atan2(dx, -dz); movePoint(ped, dx / length * amount, dz / length * amount, world); }
  for (const car of s.vehicles) {
    const dxCar = ped.x - car.x, dzCar = ped.z - car.z, gap = Math.hypot(dxCar, dzCar);
    if (gap < 1.8) movePoint(ped, (gap > .01 ? dxCar / gap : Math.cos(car.heading)) * (1.8 - gap), (gap > .01 ? dzCar / gap : Math.sin(car.heading)) * (1.8 - gap), world);
  }
  for (const other of s.peds) if (other !== ped && other.mode !== 'riding') {
    const gap = distance(ped, other); if (gap > .01 && gap < .95) movePoint(ped, (ped.x - other.x) / gap * (.95 - gap), (ped.z - other.z) / gap * (.95 - gap), world);
  }
  ped.moving = distance(old, ped) > .002;
  if (!ped.moving) ped.repathTimer = 0;
}
function markConfrontation(s: GameState, emit: ActorEmit): void {
  if (s.campaign.stage === 'm03_return' || s.campaign.m03Complete) return;
  if (s.campaign.m03Approach !== 'confront') emit('mission', 'm03_alarm');
  s.campaign.m03Approach = 'confront';
}
function inEncounterRange(p: Vec2): boolean {
  const b = M03_ENCOUNTER.bounds; return p.x > b.minX - 18 && p.x < b.maxX + 18 && p.z > b.minZ - 18 && p.z < b.maxZ + 18;
}
function visibleTo(guard: NpcState, target: Vec2, world: WorldDefinition): boolean {
  const range = distance(guard, target); if (range > M03_ENCOUNTER.guardSightRange) return false;
  const facing = ((target.x - guard.x) * Math.sin(guard.heading) - (target.z - guard.z) * Math.cos(guard.heading)) / Math.max(.1, range);
  return (range < 2.5 || facing > Math.cos(M03_ENCOUNTER.guardHalfAngle)) && actorLineOfSight(guard, target, world);
}
export function hurtWorker(s: GameState, worker: NpcState, amount: number, emit: ActorEmit): void {
  if (worker.damageCooldown > 0 || worker.mode === 'safe' || worker.mode === 'riding' || worker.health <= 0) return;
  worker.health = Math.max(0, worker.health - amount); worker.damageCooldown = .9; worker.stunTimer = .45;
  emit('companion', 'worker_hit', { value: amount, x: worker.x, z: worker.z });
  if (worker.health === 0) worker.mode = 'downed';
}
function updateGuard(guard: NpcState, s: GameState, dt: number, world: WorldDefinition, emit: ActorEmit): void {
  if (guard.mode === 'downed') { guard.moving = false; return; }
  if (s.campaign.stage === 'm03_return' || s.campaign.m03Complete) { guard.mode = 'retreat'; guard.actionTimer = 0; }
  if (guard.mode === 'retreat') {
    if (guard.stunTimer === 0) walkTo(guard, M03_ENCOUNTER.guardRetreat, 3.5, dt, s, world, 1.3);
    return;
  }
  if (guard.mode === 'stunned') { if (guard.stunTimer === 0) guard.mode = 'chase'; else return; }
  const player = playerPosition(s), worker = workerFor(s);
  const candidates: Vec2[] = [player];
  if (s.campaign.workerRecruited && worker && worker.health > 0 && !['riding', 'safe'].includes(worker.mode)) candidates.push(worker);
  const seen = candidates.filter(target => inEncounterRange(target) && visibleTo(guard, target, world)).sort((a, b) => distance(guard, a) - distance(guard, b))[0];
  const heard = !s.player.vehicleId && s.player.sprinting && distance(guard, player) < 7;
  if (seen || heard) {
    guard.lastKnown = point(seen ?? player); guard.searchTimer = 3.5;
    const sneakingTarget = s.foot.sneaking && (seen === player || seen === worker && worker?.mode === 'following');
    // A cautious pair gets over two seconds to react to the visible suspicion meter.
    guard.awareness = Math.min(1, guard.awareness + dt * (heard ? 1.5 : sneakingTarget ? .45 : 1.25));
    if (guard.awareness >= 1 && !['chase', 'windup'].includes(guard.mode)) { guard.mode = 'chase'; markConfrontation(s, emit); emit('combat', 'guard_alert', { x: guard.x, z: guard.z }); }
    else if (guard.mode === 'patrol' && guard.awareness > .08) guard.mode = 'suspicious';
  } else {
    guard.awareness = Math.max(0, guard.awareness - dt * .5);
    if (guard.searchTimer === 0 && guard.mode !== 'windup') guard.mode = 'patrol';
  }
  if (guard.mode === 'windup') {
    if (guard.actionTimer > 0) return;
    const attackable = candidates.filter(target => distance(guard, target) < 2.3 && clearFootSegment(guard, target, world, 0)
      && ((target.x - guard.x) * Math.sin(guard.heading) - (target.z - guard.z) * Math.cos(guard.heading)) / Math.max(.1, distance(guard, target)) > .2)
      .sort((a, b) => distance(guard, a) - distance(guard, b))[0];
    if (attackable === player && !s.player.vehicleId && s.foot.dodgeTimer === 0 && s.player.damageCooldown === 0) {
      s.player.health = Math.max(0, s.player.health - 14); s.player.damageCooldown = .75;
      const gap = Math.max(.1, distance(s.player, guard)); movePoint(s.player, (s.player.x - guard.x) / gap, (s.player.z - guard.z) / gap, world);
      emit('combat', 'player_hit', { value: 14, x: s.player.x, z: s.player.z });
    } else if (worker && attackable === worker) hurtWorker(s, worker, 18, emit);
    guard.mode = 'chase'; guard.attackCooldown = .9; return;
  }
  if (guard.mode === 'chase') {
    const target = seen ?? guard.lastKnown;
    if (seen && distance(guard, seen) < 1.9 && guard.attackCooldown === 0 && clearFootSegment(guard, seen, world, 0)) {
      guard.mode = 'windup'; guard.actionTimer = .6; guard.heading = Math.atan2(seen.x - guard.x, -(seen.z - guard.z)); return;
    }
    walkTo(guard, target, 4.8, dt, s, world, 1.6); return;
  }
  if (guard.mode === 'suspicious') { guard.heading = Math.atan2(guard.lastKnown.x - guard.x, -(guard.lastKnown.z - guard.z)); return; }
  const index = guard.id.endsWith('2') ? 1 : 0, route = M03_ENCOUNTER.guardPatrols[index];
  if (distance(guard, route[guard.patrolIndex]) < .6) guard.patrolIndex = (guard.patrolIndex + 1) % route.length;
  walkTo(guard, route[guard.patrolIndex], 1.8, dt, s, world);
}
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
    const side = { x: car.x + Math.cos(car.heading) * 2.8, z: car.z + Math.sin(car.heading) * 2.8 };
    const otherSide = { x: car.x - Math.cos(car.heading) * 2.8, z: car.z - Math.sin(car.heading) * 2.8 };
    const door = [side, otherSide].filter(p => clearFootSegment(p, p, world) && clearOfCars(p, s, car)).sort((a, b) => distance(worker, a) - distance(worker, b))[0];
    if (!door) return;
    if (car.speed < 1.5 && car.health > 0 && distance(worker, door) < 1.4 && clearFootSegment(worker, car, world, .1)) {
      worker.mode = 'riding'; worker.vehicleId = car.id; worker.x = car.x; worker.z = car.z; worker.heading = car.heading; worker.path = [];
      emit('companion', 'worker_boarded'); emit('mission', 'm03_worker_boarded'); return;
    }
    walkTo(worker, door, 5.6, dt, s, world, .6); return;
  }
  const gap = distance(worker, s.player);
  if (gap > 2.2) walkTo(worker, s.player, s.foot.sneaking ? 3 : gap > 9 ? 6 : 5, dt, s, world, 2);
}
export function stepActors(s: GameState, dt: number, world: WorldDefinition, emit: ActorEmit): void {
  for (const actor of s.peds) {
    actor.previous = { x: actor.x, z: actor.z, heading: actor.heading }; actor.moving = false;
    for (const key of ['attackCooldown', 'actionTimer', 'stunTimer', 'searchTimer', 'damageCooldown', 'repathTimer'] as const) actor[key] = Math.max(0, actor[key] - dt);
    if (actor.mode !== 'riding' && actor.mode !== 'safe' && actor.health > 0) for (const car of s.vehicles) {
      if (car.speed > 5 && distance(actor, car) < 1.8 && actor.damageCooldown === 0) {
        if (actor.role === 'guard') { damageGuard(s, actor, Math.min(50, car.speed * 2), emit); markConfrontation(s, emit); actor.damageCooldown = .9; }
        else hurtWorker(s, actor, Math.min(45, car.speed * 1.5), emit);
      }
    }
    if (actor.role === 'guard') updateGuard(actor, s, dt, world, emit);
    else updateWorker(actor, s, dt, world, emit);
    if (!s.player.vehicleId && actor.mode !== 'riding' && actor.mode !== 'downed') {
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
