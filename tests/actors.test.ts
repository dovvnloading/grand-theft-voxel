import test from 'node:test';
import assert from 'node:assert/strict';
import { createM03ChapterState } from '../game/core/chapter';
import { actorLineOfSight, clearFootSegment, findFootRoute } from '../game/core/foot-navigation';
import { activeVehicle, EMPTY_INPUT, FIXED_STEP, interactionPrompt, resetCheckpoint, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
import { M03_ENCOUNTER } from '../game/m03-content';
import { vehicleSpec } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const worker = (s: GameState) => s.peds.find(ped => ped.role === 'worker')!;
const step = (s: GameState, input: Partial<GameInput> = {}) => stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD);
const press = (s: GameState, input: Partial<GameInput>) => { step(s, input); step(s); };
const advance = (s: GameState, seconds: number, input: Partial<GameInput> = {}) => {
  for (let i = 0; i < Math.ceil(seconds / FIXED_STEP); i++) step(s, input);
};
function walk(s: GameState, destination: Vec2, sneak = false) {
  const route = findFootRoute(s.player, destination, WORLD);
  assert.ok(route.length > 0, `a real foot route must exist to ${destination.x}, ${destination.z}`);
  for (const point of route.slice(1)) {
    let reached = false;
    for (let i = 0; i < 3600; i++) {
      const gap = distance(s.player, point);
      if (gap < .4) { reached = true; break; }
      step(s, { moveX: (point.x - s.player.x) / gap, moveZ: (point.z - s.player.z) / gap, sprint: !sneak, sneak });
      assert.equal(s.recoveryTimer, 0, 'walking route must not rely on recovery');
    }
    assert.ok(reached, `player must physically reach ${point.x}, ${point.z}; now ${s.player.x}, ${s.player.z}`);
  }
}
function drive(s: GameState, points: Vec2[], limit = 11) {
  for (const [index, point] of points.entries()) {
    let reached = false;
    for (let i = 0; i < 3600; i++) {
      const car = activeVehicle(s); assert.ok(car, 'driver must retain a real vehicle');
      const dx = point.x - car.x, dz = point.z - car.z, gap = Math.hypot(dx, dz), last = index === points.length - 1;
      if (gap < (last ? 3 : 6)) { reached = true; break; }
      const heading = Math.atan2(dx, -dz), turn = Math.atan2(Math.sin(heading - car.heading), Math.cos(heading - car.heading));
      const speed = Math.min(limit, last ? Math.max(3, gap) : limit) * (Math.abs(turn) > 1 ? .4 : Math.abs(turn) > .5 ? .65 : 1);
      const spec = vehicleSpec(car), fx = Math.sin(car.heading), fz = -Math.cos(car.heading);
      // Read the live sidewalk traffic while turning out of the pickup. An
      // otherwise quiet extraction must not rely on driving through a resident.
      const yielding = [...s.crowd, ...s.peds].some(person => {
        if (person.health <= 0 || ['downed', 'dead', 'riding', 'safe'].includes(person.mode)) return false;
        const x = person.x - car.x, z = person.z - car.z, ahead = x * fx + z * fz;
        return ahead > 0 && ahead < spec.length / 2 + 2 + car.speed * 1.6
          && Math.abs(x * -fz + z * fx) < spec.width / 2 + .8;
      });
      step(s, { throttle: !yielding && car.speed < speed ? .7 : 0, brake: yielding ? 1 : car.speed > speed + .5 ? .7 : 0, steer: Math.max(-1, Math.min(1, turn * 2)) });
      assert.equal(s.recoveryTimer, 0, 'drive must not rely on recovery');
    }
    assert.ok(reached, `car must physically reach ${point.x}, ${point.z}`);
  }
  for (let i = 0; i < 240 && activeVehicle(s)!.speed > .05; i++) step(s, { brake: 1 });
}

test('quiet M03 is completable using inputs, a physical follower, passenger boarding and an on-foot handoff', () => {
  const s = createM03ChapterState(WORLD), startingCash = s.player.cash;
  press(s, { interact: true }); assert.equal(s.campaign.stage, 'm03_reach_worker');
  walk(s, { x: 24, z: 47 }); press(s, { interact: true }); assert.equal(s.player.vehicleId, 'starter');
  drive(s, [{ x: 80, z: 45 }, { x: 80, z: 80 }, { x: 214.5, z: 83 }]);
  press(s, { interact: true }); assert.equal(s.player.vehicleId, null);
  for (const [x, z] of [[214.5, 72], [214.5, 65], [230.5, 65], [230.5, 45], [218, 45], [218, 31]]) walk(s, { x, z }, true);
  assert.equal(s.campaign.m03Approach, null, 'cover and the east corridor must avoid an alarm');
  press(s, { interact: true }); assert.equal(s.campaign.stage, 'm03_escort'); assert.equal(worker(s).mode, 'following');

  for (const [x, z] of [[218, 45], [230.5, 45], [230.5, 65]]) walk(s, { x, z }, true);
  assert.equal(s.campaign.m03Approach, null, 'the companion reaches the east side of cover unseen');
  advance(s, 2, { sneak: true });
  // Observe the real patrol from cover, then cross the exposed south opening while it is north.
  for (let i = 0; i < 2400 && s.peds.find(ped => ped.id === 'm03-guard-2')!.z > 32; i++) step(s, { sneak: true });
  for (const [x, z] of [[214.5, 65], [214.5, 74]]) walk(s, { x, z }, true);
  advance(s, 3, { sneak: true });
  assert.equal(s.campaign.stage, 'm03_return', JSON.stringify({ player: s.player, peds: s.peds, campaign: s.campaign })); assert.equal(s.campaign.m03Approach, 'quiet');
  assert.equal(worker(s).health, 100); assert.equal(s.events.some(event => event.key === 'm03_alarm'), false);
  assert.ok(worker(s).z > M03_ENCOUNTER.bounds.maxZ, 'the companion has crossed the actual fence opening');

  press(s, { command: true }); assert.equal(worker(s).mode, 'waiting');
  const waitPosition = { x: worker(s).x, z: worker(s).z };
  walk(s, { x: 218, z: 76 }, true); advance(s, .5, { sneak: true });
  assert.ok(distance(worker(s), waitPosition) < .01, 'wait command leaves Kian physically in place');
  press(s, { command: true }); assert.equal(worker(s).mode, 'following');

  const car = s.vehicles.find(vehicle => vehicle.id === 'starter')!;
  walk(s, { x: car.x + Math.cos(car.heading) * 2.8, z: car.z + Math.sin(car.heading) * 2.8 });
  press(s, { interact: true }); assert.equal(s.player.vehicleId, 'starter');
  for (let i = 0; i < 900 && worker(s).mode !== 'riding'; i++) step(s, { brake: 1 });
  assert.equal(worker(s).mode, 'riding'); assert.equal(worker(s).vehicleId, 'starter');
  assert.equal(s.checkpoint.peds?.find(ped => ped.role === 'worker')?.vehicleId, 'starter');
  drive(s, [{ x: 214.5, z: 80 }, { x: 80, z: 80 }, { x: 80, z: 45 }, { x: 35, z: 45 }]);
  press(s, { interact: true }); assert.equal(s.player.vehicleId, null); assert.equal(worker(s).mode, 'following');
  walk(s, { x: 34, z: 46 }); advance(s, 2);
  assert.match(interactionPrompt(s, WORLD) ?? '', /Bring Kian to Inez/);
  press(s, { interact: true }); assert.equal(s.campaign.stage, 'complete');
  assert.equal(worker(s).mode, 'safe'); assert.equal(s.campaign.yardProtected, true);
  assert.equal(s.player.cash, startingCash + 400); assert.equal(s.campaign.breakwaterTrust, 7);
  assert.equal(s.rewardLedger.filter(id => id === 'm03_pay').length, 1); assert.equal(s.mission.failures, 0);
  const restored = restoreSave(serializeSave(s), WORLD); resetCheckpoint(restored, WORLD);
  assert.equal(restored.player.vehicleId, null); assert.equal(worker(restored).mode, 'safe');
  press(restored, { interact: true }); assert.equal(restored.player.cash, startingCash + 400);
});

test('cover blocks guard sight while low fences block feet, and foot routing uses the actual exit', () => {
  assert.equal(actorLineOfSight({ x: 201, z: 58 }, { x: 230, z: 58 }, WORLD), false, 'container is opaque');
  assert.equal(actorLineOfSight({ x: 208, z: 66 }, { x: 208, z: 72 }, WORLD), true, 'low fence is visible through');
  assert.equal(clearFootSegment({ x: 208, z: 66 }, { x: 208, z: 72 }, WORLD), false, 'low fence still blocks bodies');
  const route = findFootRoute({ x: 218, z: 45 }, { x: 214.5, z: 74 }, WORLD);
  assert.ok(route.length > 2);
  for (let i = 1; i < route.length; i++) assert.ok(clearFootSegment(route[i - 1], route[i], WORLD));
  assert.ok(route.some(point => point.x > 213 && point.x < 216 && point.z > 69), 'route traverses the narrow opening');
});

test('guards detect, wind up, take aimed strikes and retreat; a downed worker restores the physical checkpoint', () => {
  const s = createM03ChapterState(WORLD);
  press(s, { interact: true });
  walk(s, { x: 160, z: 30 });
  const entry = { x: 176, z: 31 };
  // Approach on real feet until the patrol engages, then use the public attack and dodge controls.
  for (let i = 0; i < 1200 && s.campaign.m03Approach !== 'confront'; i++) {
    const gap = distance(s.player, entry);
    step(s, { moveX: gap > 2 ? (entry.x - s.player.x) / gap : 0, moveZ: gap > 2 ? (entry.z - s.player.z) / gap : 0 });
  }
  assert.equal(s.campaign.m03Approach, 'confront');
  let sawWindup = false, dodged = false;
  for (let i = 0; i < 2400 && s.peds.some(ped => ped.role === 'guard' && ped.health > 0); i++) {
    const target = s.peds.filter(ped => ped.role === 'guard' && ped.health > 0).sort((a, b) => distance(s.player, a) - distance(s.player, b))[0];
    const dx = target.x - s.player.x, dz = target.z - s.player.z, gap = Math.max(.01, Math.hypot(dx, dz));
    sawWindup ||= target.mode === 'windup';
    const dodge = target.mode === 'windup' && target.actionTimer < .18 && s.foot.dodgeCooldown === 0;
    dodged ||= dodge;
    step(s, { aimX: dx / gap, aimZ: dz / gap, attack: dodged && !dodge,
      moveX: dodge ? -dz / gap : gap > 1.8 ? dx / gap : 0, moveZ: dodge ? dx / gap : gap > 1.8 ? dz / gap : 0, dodge });
    assert.equal(s.recoveryTimer, 0, 'an aimed confrontation should remain survivable');
  }
  assert.equal(sawWindup, true); assert.equal(dodged, true);
  assert.ok(s.peds.filter(ped => ped.role === 'guard').every(guard => guard.mode === 'retreat'));
  assert.equal(s.events.filter(event => event.key === 'm03_alarm').length, 1);
  assert.ok(s.events.some(event => event.key === 'guard_hit'));
  walk(s, { x: M03_ENCOUNTER.worker.x, z: M03_ENCOUNTER.worker.z + 2 }); press(s, { interact: true }); assert.equal(s.campaign.stage, 'm03_escort');
  const savedWorker = structuredClone(worker(s)), savedPlayer = { ...s.player }, savedCash = s.player.cash;
  // A failure fixture exercises recovery of the real recruited actor checkpoint.
  worker(s).health = 0; step(s); assert.equal(s.recoveryReason, 'worker_downed');
  advance(s, 2);
  assert.equal(s.campaign.stage, 'm03_escort'); assert.equal(worker(s).health, savedWorker.health);
  assert.ok(distance(worker(s), savedWorker) < 1); assert.ok(distance(s.player, savedPlayer) < 1);
  assert.equal(s.player.vehicleId, null); assert.equal(s.player.cash, savedCash); assert.equal(s.mission.failures, 1);
});
