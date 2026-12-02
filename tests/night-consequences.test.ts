import assert from 'node:assert/strict';
import test from 'node:test';
import { NIGHT_JOBS, nightPoint, nightSite } from '../game/night-work';
import { nightBroadcast } from '../game/core/night-work';
import {
  activeVehicle,
  createGame,
  EMPTY_INPUT,
  FIXED_STEP,
  interact,
  objectiveFor,
  stepGame,
} from '../game/core/simulation';
import { WORLD } from '../game/world';

function encounter(id: string) {
  const job = NIGHT_JOBS.find((entry) => entry.id === id)!;
  const state = createGame(WORLD);
  activeVehicle(state)!.driver = null;
  Object.assign(state.player, nightSite(job), { vehicleId: null });
  state.night.offer = { id };
  interact(state, WORLD);
  const use = (key: string) => {
    const prop = job.props.find((item) => item.id === key)!;
    Object.assign(state.player, nightPoint(job, prop));
    interact(state, WORLD);
  };
  const tick = (input = EMPTY_INPUT) => stepGame(state, input, FIXED_STEP, WORLD);
  return { s: state, job, use, tick };
}
test('the clinic loses cold time once per wrong lid and drops the case at Mara’s feet on a sprint', () => {
  const { s, use, tick } = encounter('red-tag');
  use('blue');
  use('blue');
  assert.equal(s.night.active!.elapsed, 8);
  use('red');
  for (const p of s.peds) if (p.role === 'incident-hostile') p.health = 0;
  tick();
  use('red');
  assert.ok(s.night.active!.carrying);
  tick({ ...EMPTY_INPUT, sprint: true, moveX: 1 });
  assert.equal(s.night.active!.carrying, false);
  assert.deepEqual(objectiveFor(s, WORLD).target, s.night.active!.cargoAt);
  s.night.active!.elapsed = 55;
  tick();
  assert.equal(s.night.active, null);
  assert.ok(s.events.some((e) => e.key === 'night_failed' && e.text?.includes('spoiled')));
  assert.equal(s.player.cash, 250);
});
test('a false hotel drawer calls a real detective only once, and an unchallenged porter escapes', () => {
  const { s, use, tick } = encounter('night-audit');
  use('four');
  use('four');
  assert.equal(s.peds.filter((p) => p.id.endsWith('-detective')).length, 1);
  use('twelve');
  // Isolate the runner's route after checking the alarm.
  s.peds.find((p) => p.id.endsWith('-detective'))!.health = 0;
  for (let i = 0; i < 1800 && s.night.active; i++) tick();
  assert.equal(s.night.active, null);
  assert.ok(s.events.some((e) => e.key === 'night_failed' && e.text?.includes('corner')));
  assert.equal(s.player.cash, 250);
});
test('drawing during a bout voids the purse', () => {
  const { s, use, tick } = encounter('house-rule');
  use('bell');
  tick({ ...EMPTY_INPUT, weaponSlot: 1 });
  assert.equal(s.night.active, null);
  assert.equal(s.player.cash, 250);
  assert.ok(s.events.some((e) => e.key === 'night_failed' && e.text?.includes('House rule')));
});
test('the broadcast waits for June and resumes its own clock when the microphone clears', () => {
  const { s, job, use, tick } = encounter('dead-air');
  const run = s.night.active!;
  run.stageTime = 0.9;
  use('dial');
  run.stageTime = 2.9;
  use('dial');
  use('mic');
  tick();
  assert.equal(nightBroadcast(s)?.time, 0);
  const mic = nightPoint(job, job.props.find((prop) => prop.id === 'mic')!);
  const june = s.peds.find((p) => p.id.endsWith('-contact'))!;
  const crew = s.peds.filter((p) => p.role === 'incident-hostile');
  Object.assign(june, { x: mic.x, z: mic.z - 1.2 });
  for (const enemy of crew) Object.assign(enemy, { x: mic.x + 12, z: mic.z });
  tick();
  assert.equal(nightBroadcast(s)?.live, true);
  const onTape = nightBroadcast(s)!.time;
  Object.assign(crew[0], { x: mic.x + 2, z: mic.z });
  tick();
  tick();
  assert.equal(nightBroadcast(s)?.live, false);
  assert.equal(nightBroadcast(s)?.time, onTape);
  crew[0].health = 0;
  tick();
  assert.equal(nightBroadcast(s)?.live, true);
  assert.equal(nightBroadcast(s)?.time, onTape + FIXED_STEP);
});
test('each tape handoff records the chosen price and outcome', () => {
  for (const [key, amount] of [
    ['clerk', 210],
    ['buyer', 335],
  ] as const) {
    const { s, use } = encounter('night-audit');
    use('twelve');
    const runner = s.peds.find((p) => p.id.endsWith('-porter'))!;
    Object.assign(s.player, { x: runner.x, z: runner.z });
    interact(s, WORLD);
    use(key);
    assert.equal(s.night.completed['night-audit'].payout, amount);
    assert.equal(s.player.cash, 250 + amount);
    assert.equal(s.rewardLedger.filter((id) => id === 'night_pay_night-audit').length, 1);
  }
});
