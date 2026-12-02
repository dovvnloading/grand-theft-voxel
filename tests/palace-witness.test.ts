import assert from 'node:assert/strict';
import test from 'node:test';
import { CLUBGOER, DOORMAN, stepPalace } from '../game/core/palace-witness.ts';
import { createGame } from '../game/core/simulation.ts';
import { WORLD } from '../game/world.ts';

test('a witness who missed the first draw cannot accuse the second person', () => {
  const state = createGame(WORLD);
  const witness = state.crowd.find(p => p.id === CLUBGOER)!;
  const bouncer = state.crowd.find(p => p.id === DOORMAN)!;
  Object.assign(state.player, { x: bouncer.x - 1, z: bouncer.z, vehicleId: null });
  state.palace = { phase: 'watching', since: state.time, brandishUntil: 0 };
  state.combat.equipped = 'sidearm';
  witness.x = bouncer.x + 30;
  const tick = (wasArmed: boolean) => stepPalace(state, 1/60, WORLD, wasArmed,
    () => assert.fail('unexpected witness event'), () => false, () => assert.fail('unexpected report'));
  tick(false);
  assert.equal(state.palace.first, 'player');
  witness.x = bouncer.x + 3;
  state.combat.equipped = 'unarmed';
  bouncer.encounter = { ...bouncer.encounter!, pose: 'draw' };
  tick(true);
  assert.equal(state.palace.phase, 'watching');
  assert.equal(state.palace.observed, undefined);
});
