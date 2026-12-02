import assert from 'node:assert/strict';
import test from 'node:test';
import { createGame, EMPTY_INPUT } from '../game/core/simulation.ts';
import { aimedPedestrian, encounterCast, streetInteraction } from '../game/core/street-encounters.ts';
import { WORLD } from '../game/world.ts';
import type { GameEvent } from '../game/core/types.ts';

function setup(key: string) {
  const s = createGame(WORLD);
  const ped = s.crowd.find((p) => encounterCast.get(p.id)?.key === key)!;
  s.crowd = [ped];
  s.peds = [];
  s.vehicles = [];
  s.player.vehicleId = null;
  Object.assign(s.player, { x: ped.x - 1, z: ped.z });
  ped.heading = -Math.PI / 2;
  const events: Partial<GameEvent>[] = [];
  const tick = (aim = false, move = 0) => {
    s.time += 1 / 60;
    return streetInteraction(
      s,
      ped,
      aim ? ped : undefined,
      { x: move, z: 0 },
      1 / 60,
      WORLD,
      (type, key, extra) => events.push({ type, key, ...extra }),
      () => {},
    );
  };
  return { s, ped, events, tick };
}

test('separate player-initiated contacts precede a warned swing and damage', () => {
  const { s, ped, tick, events } = setup('cover');
  tick(false, 0.05);
  for (let i = 0; i < 70; i++) tick(false, 0.05);
  assert.deepEqual(
    events.map((e) => e.ref),
    ['bump'],
  );
  for (let i = 0; i < 2; i++) {
    s.player.x = ped.x - 1.8;
    tick();
    s.player.x = ped.x - 1;
    tick(false, 0.05);
  }
  assert.ok(ped.encounter?.fighting);
  assert.deepEqual(
    events.map((e) => e.ref),
    ['bump', 'warning'],
  );
  assert.equal(s.player.health, 100);
  for (let i = 0; i < 360; i++) tick();
  assert.ok(s.player.health < 100);
  assert.equal(events.at(-1)?.impact?.instigatorId, ped.id);
});

test('standing still and an unarmed cursor never provoke a pedestrian', () => {
  const { s, ped, tick, events } = setup('keys');
  tick();
  assert.deepEqual(events, []);
  const pointer = { ...EMPTY_INPUT, aimX: 1, aimZ: 0, deliberateAim: true };
  assert.equal(aimedPedestrian(s, pointer, WORLD), undefined);
  s.combat.equipped = 'sidearm';
  assert.equal(aimedPedestrian(s, { ...pointer, deliberateAim: false }, WORLD), undefined);
  assert.equal(aimedPedestrian(s, pointer, WORLD), ped);
  s.combat.hazards.push({
    kind: 'smoke',
    x: ped.x,
    z: ped.z,
    remaining: 2,
    radius: 3,
  } as (typeof s.combat.hazards)[number]);
  assert.equal(aimedPedestrian(s, pointer, WORLD), undefined);
});

test('fearful target raises hands, then escapes when released', () => {
  const { ped, tick, events } = setup('keys');
  for (let i = 0; i < 45; i++) tick(true);
  assert.equal(ped.encounter?.pose, 'surrender');
  assert.equal(events[0]?.ref, 'aim');
  tick();
  assert.equal(ped.mode, 'panic');
  assert.equal(events.at(-1)?.ref, 'release');
});

test('armed target cancels a draw on release and spends player armor on sustained aim', () => {
  for (const release of [true, false]) {
    const { s, ped, tick, events } = setup('boots');
    s.combat.armor = 30;
    for (let i = 0; i < 60; i++) tick(true);
    assert.equal(ped.encounter?.pose, 'draw');
    assert.equal(s.player.health, 100);
    for (let i = 0; i < 420; i++) tick(!release);
    assert.equal(
      events.some((e) => e.shot),
      !release,
    );
    assert.equal(s.combat.armor < 30, !release);
  }
});
