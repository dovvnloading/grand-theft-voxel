import assert from 'node:assert/strict';
import test from 'node:test';
import { HARBOR_PHONE } from '../game/content';
import { CITY_CONTRACTS, cityContactPoint } from '../game/city-activities';
import { nightAvailable, stepNightDirector } from '../game/core/night-director';
import { restoreSave, serializeSave } from '../game/core/save';
import { activeVehicle, captureCheckpoint, createGame, EMPTY_INPUT, interact, interactionPrompt, resetCheckpoint } from '../game/core/simulation';
import { NIGHT_JOBS, nightSite } from '../game/night-work';
import { WORLD } from '../game/world';

const quiet = { capture() {}, emit() {}, reward() { return false; } };
function atFirstContact() {
  const s = createGame(WORLD);
  activeVehicle(s)!.driver = null;
  s.vehicles = s.vehicles.filter(car => car.id === 'starter' || car.id === 'crown');
  s.player.vehicleId = null;
  Object.assign(s.player, nightSite(NIGHT_JOBS[0]));
  for (let i = 0; i < 90 && !s.night.offer; i++) stepNightDirector(s, EMPTY_INPUT, 1, WORLD, quiet);
  assert.equal(s.night.offer?.id, NIGHT_JOBS[0].id);
  return s;
}

test('a street encounter requires a nearby contact, yields to story work, and reopens at the contact on recovery', () => {
  const s = atFirstContact();
  assert.match(interactionPrompt(s, WORLD)!, /Step in/);
  s.wanted.phase = 'pursuit';
  assert.equal(nightAvailable(s), false);
  interact(s, WORLD);
  assert.equal(s.night.active, null);
  s.wanted.phase = 'clear';
  s.mission.stage = 'delivery';
  assert.equal(nightAvailable(s), false);
  s.mission.stage = 'offer';
  interact(s, WORLD);
  assert.ok(s.night.active);
  assert.equal(s.night.offer, null);
  const contact = { x: s.player.x, z: s.player.z };
  Object.assign(s.player, HARBOR_PHONE);
  interact(s, WORLD);
  assert.equal(s.mission.stage, 'offer');
  Object.assign(s.player, cityContactPoint(CITY_CONTRACTS[0]));
  interact(s, WORLD);
  assert.equal(s.city.active, null);
  captureCheckpoint(s, WORLD);
  const loaded = restoreSave(serializeSave(s), WORLD);
  resetCheckpoint(s, WORLD);
  for (const restored of [loaded, s]) {
    assert.deepEqual({ x: restored.player.x, z: restored.player.z }, contact);
    assert.equal(restored.night.active, null);
    assert.equal(restored.night.offer?.id, NIGHT_JOBS[0].id);
    assert.ok(restored.peds.every(actor => !actor.role.startsWith('incident-')));
  }
});

test('legacy saves gain an empty director and each recorded outcome requires exactly one payment', () => {
  const raw = JSON.parse(serializeSave(createGame(WORLD)));
  delete raw.checkpoint.night;
  const migrated = restoreSave(JSON.stringify(raw), WORLD);
  assert.deepEqual(migrated.night.completed, {});
  captureCheckpoint(migrated, WORLD);
  const data = JSON.parse(serializeSave(migrated));
  const id = NIGHT_JOBS[0].id;
  data.checkpoint.rewardLedger.push(`night_pay_${id}`);
  assert.throws(() => restoreSave(JSON.stringify(data), WORLD), /matching result/);
  data.checkpoint.night.completed[id] = { ...NIGHT_JOBS[0].pay };
  const saved = restoreSave(JSON.stringify(data), WORLD);
  Object.assign(saved.player, nightSite(NIGHT_JOBS[0]));
  for (let i = 0; i < 90; i++) stepNightDirector(saved, EMPTY_INPUT, 1, WORLD, quiet);
  assert.equal(saved.night.offer, null);
  data.checkpoint.night.offer = { id };
  assert.throws(() => restoreSave(JSON.stringify(data), WORLD), /contact is unavailable/);
  data.checkpoint.night.offer = null;
  data.checkpoint.rewardLedger.pop();
  assert.throws(() => restoreSave(JSON.stringify(data), WORLD), /matching payment/);
});

test('different shift seeds can reveal different stories on the same drive', () => {
  const jobs = NIGHT_JOBS.map(job => ({ job, p: nightSite(job) }));
  const pair = jobs.flatMap((a, i) => jobs.slice(i + 1).map(b => [a, b]))
    .sort(([a, b], [c, d]) => Math.hypot(a.p.x - b.p.x, a.p.z - b.p.z) - Math.hypot(c.p.x - d.p.x, c.p.z - d.p.z))[0];
  const [a, b] = pair, here = { x: (a.p.x + b.p.x) / 2, z: (a.p.z + b.p.z) / 2 };
  const ids = new Set<string>();
  for (let seed = 1; seed < 20 && ids.size < 2; seed++) {
    const s = createGame(WORLD, 1998, seed);
    Object.assign(s.player, here);
    for (let i = 0; i < 90 && !s.night.offer; i++) stepNightDirector(s, EMPTY_INPUT, 1, WORLD, quiet);
    if (s.night.offer) ids.add(s.night.offer.id);
  }
  assert.equal(ids.size, 2);
});
