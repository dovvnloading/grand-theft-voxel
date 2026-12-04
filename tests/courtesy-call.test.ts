import test from 'node:test';
import assert from 'node:assert/strict';
import { createM03ChapterState } from '../game/core/chapter';
import { courtesyGrabs } from '../game/core/mission05';
import { EMPTY_INPUT, FIXED_STEP, interact, interactionPrompt, objectiveFor, stepGame } from '../game/core/simulation';
import { restoreSave, serializeSave } from '../game/core/save';
import type { GameInput, GameState, Vec2 } from '../game/core/types';
import { DENNY_DESK } from '../game/content';
import { COURTESY_RULES, DENNY_HANDOFF_SECONDS, DENNY_SECONDS, M05_SITE, MARR_CAR, MARR_MODEL, OFFER_SECONDS, OFFICER_IDS } from '../game/m05-content';
import { ARCHIVE_OVERPASS, OVERPASS_PILLAR_PREFIX, besideOverpass } from '../game/archive-overpass';
import { distanceToVehicle } from '../game/core/vehicle-footprint';
import { WEAPONS } from '../game/weapon-catalog';
import { APRON, TEST_DONE } from '../game/siren-test';
import { WORLD } from '../game/world';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const officers = (s: GameState) => s.peds.filter(actor => actor.role === 'officer');
const marr = (s: GameState) => s.vehicles.find(car => car.id === MARR_CAR);

/** Every event key a state has emitted, kept past the simulation's rolling event buffer. */
const logs = new WeakMap<GameState, { last: number; keys: string[] }>();
function heard(s: GameState): string[] {
  const log = logs.get(s) ?? { last: -1, keys: [] }; logs.set(s, log);
  for (const event of s.events) if (event.id > log.last) { log.keys.push(event.key); log.last = event.id; }
  return log.keys;
}
const step = (s: GameState, input: Partial<GameInput> = {}) => { stepGame(s, { ...EMPTY_INPUT, ...input }, FIXED_STEP, WORLD); heard(s); };
const press = (s: GameState, input: Partial<GameInput>) => { step(s, input); step(s); };
const advance = (s: GameState, seconds: number, input: Partial<GameInput> = {}) => {
  for (let i = 0; i < Math.ceil(seconds / FIXED_STEP); i++) step(s, input);
};

/** Act I is done and Kian is home: the state the Siren Test starts from. */
function afterKian(): GameState {
  const s = createM03ChapterState(WORLD);
  interact(s, WORLD);
  Object.assign(s.player, { x: 218, z: 31 });
  interact(s, WORLD);
  s.campaign.m03Approach = 'quiet';
  s.campaign.stage = 'm03_return';
  Object.assign(s.peds.find(actor => actor.role === 'worker')!, { x: 35, z: 45 });
  Object.assign(s.player, { x: 34, z: 45 });
  interact(s, WORLD);
  assert.ok(s.campaign.m03Complete);
  heard(s);
  return s;
}
function afterSirenTest(): GameState {
  const s = afterKian();
  Object.assign(s.campaign, { testGate: TEST_DONE, testBest: 74.2, testTime: 74.2 });
  return s;
}
/** Mara is across town at Mercer when Marr's page lands. */
function paged(): GameState {
  const s = afterSirenTest();
  advance(s, .6);
  assert.equal(s.campaign.courtesy, 'paged');
  return s;
}
test('an uncollected spare key leaves Marr’s page visible until the player tracks home', () => {
  const s = paged();
  s.safehouse.stage = 'keys';
  assert.match(objectiveFor(s, WORLD).title, /Meet Marr/);
  s.trackHome = true;
  assert.match(objectiveFor(s, WORLD).title, /Tess’s keys/);
});

function atMarr(s: GameState): void {
  const car = marr(s)!;
  Object.assign(s.player, { x: car.x, z: car.z + 2.6, vehicleId: null });
}
function seized(): GameState {
  const s = paged(); atMarr(s);
  press(s, { interact: true });
  advance(s, OFFER_SECONDS + .2);
  assert.equal(s.campaign.courtesy, 'seized');
  return s;
}
/** Bring the car she arrived in alongside her and climb in through the ordinary prompt. */
function takeCar(s: GameState) {
  const ride = s.vehicles.find(car => car.id === s.checkpoint!.vehicle.id)!;
  Object.assign(ride, { x: s.player.x + 6, z: s.player.z + 3, heading: 0, vx: 0, vz: 0, speed: 0, health: 100 });
  Object.assign(s.player, { x: ride.x - 1.9, z: ride.z });
  assert.match(interactionPrompt(s, WORLD) ?? '', /^Enter /);
  press(s, { interact: true });
  assert.equal(s.player.vehicleId, ride.id);
  return ride;
}

test('Marr pages only after the Siren Test, once Mara is clear of Bell Auto and the archive', () => {
  const early = afterKian();
  advance(early, 1);
  assert.equal(early.campaign.courtesy, 'locked', 'the Siren Test comes first');

  const s = afterSirenTest(), mercer = { x: s.player.x, z: s.player.z };
  Object.assign(s.player, { x: APRON.x + 6, z: APRON.z + 4 });
  advance(s, 1);
  assert.equal(s.campaign.courtesy, 'locked', 'no page while Mara is still at Bell Auto');
  Object.assign(s.player, mercer);
  advance(s, .6);
  assert.equal(s.campaign.courtesy, 'paged');
  assert.equal(heard(s).filter(key => key === 'm05_paged').length, 1);
  const car = marr(s)!;
  assert.ok(car, 'Marr’s sedan waits at the archive');
  assert.ok(distance(car, M05_SITE.car) < .1);
  assert.equal(car.driver, 'police'); assert.equal(car.siren, false); assert.equal(car.modelId, MARR_MODEL);
  assert.deepEqual(officers(s).map(actor => actor.id), [...OFFICER_IDS]);
  assert.ok(officers(s).every(actor => actor.mode === 'waiting' && actor.health === COURTESY_RULES.officerHealth));
  assert.equal(objectiveFor(s, WORLD).title, 'Meet Marr at the Dispatch Archive');
  advance(s, 2);
  assert.equal(heard(s).filter(key => key === 'm05_paged').length, 1, 'he pages once');

  const resumed = restoreSave(serializeSave(s), WORLD);
  assert.equal(resumed.campaign.courtesy, 'paged');
  assert.deepEqual(officers(resumed).map(actor => actor.mode), ['waiting', 'waiting']);
  assert.ok(marr(resumed), 'a reload puts Marr back at the archive');
});

test('Marr waits under the unfinished flyover, his men in the shadow of its pillars', () => {
  const pillars = WORLD.obstacles.filter(obstacle => obstacle.id.startsWith(OVERPASS_PILLAR_PREFIX));
  assert.equal(pillars.length, ARCHIVE_OVERPASS.pillars.length, 'every pillar is solid');
  assert.ok(pillars.every(pillar => pillar.height === ARCHIVE_OVERPASS.clearance && Math.abs(pillar.z - ARCHIVE_OVERPASS.z) < 1e-9));
  const s = paged(), car = marr(s)!;
  assert.ok(Math.abs(car.z - ARCHIVE_OVERPASS.z) < ARCHIVE_OVERPASS.width / 2 + 1, 'the sedan idles at the deck’s street edge');
  for (const pillar of pillars) assert.ok(distanceToVehicle(pillar, car) > ARCHIVE_OVERPASS.pillarSize / 2 + .5, `${pillar.id} leaves the sedan room`);
  for (const actor of officers(s)) {
    assert.ok(besideOverpass(actor.x, actor.z), `${actor.id} waits under the deck`);
    assert.ok(Math.min(...pillars.map(pillar => distance(pillar, actor))) < 3.5, `${actor.id} stands by a pillar`);
  }
});

test('Mara has no gun in Marr’s trap: the seizure holsters her weapon and refuses a draw', () => {
  const s = paged(); atMarr(s);
  press(s, { weaponSlot: 1 });
  assert.equal(s.combat.equipped, 'sidearm', 'before the trap springs she carries what she likes');
  press(s, { interact: true });
  advance(s, OFFER_SECONDS + .2);
  assert.equal(s.campaign.courtesy, 'seized');
  assert.equal(s.combat.equipped, 'unarmed', 'the seizure puts it away');
  press(s, { weaponSlot: 1 });
  assert.equal(s.combat.equipped, 'unarmed');
  press(s, { weaponCycle: true });
  assert.equal(s.combat.equipped, 'unarmed');
  assert.ok(heard(s).includes('m05_no_gun'));
  takeCar(s); step(s);
  assert.equal(s.campaign.courtesy, 'escape');
});

test('Marr talks while his men drift in behind Mara, then the trap springs on his last line', () => {
  const s = paged(); atMarr(s);
  assert.equal(interactionPrompt(s, WORLD), 'Talk to Marr · Courtesy Call');
  press(s, { interact: true });
  assert.ok(heard(s).includes('m05_offer'));
  assert.equal(objectiveFor(s, WORLD).title, 'Hear Marr out');
  assert.doesNotMatch(interactionPrompt(s, WORLD) ?? '', /^Enter /, 'his sedan is never a car to take');
  const start = officers(s).map(actor => distance(actor, s.player));
  advance(s, OFFER_SECONDS - 1);
  assert.equal(s.campaign.courtesy, 'paged');
  officers(s).forEach((actor, index) => {
    assert.equal(actor.mode, 'waiting');
    assert.ok(distance(actor, s.player) < Math.min(6, start[index] - 8), `${actor.id} closes the box (${distance(actor, s.player).toFixed(1)} m)`);
  });
  advance(s, 1.4);
  assert.equal(s.campaign.courtesy, 'seized');
  assert.ok(heard(s).includes('m05_seize'));
  assert.ok(marr(s)!.route.length > 1, 'Marr drives out by the street grid');
  assert.ok(officers(s).every(actor => actor.mode === 'chase' || actor.mode === 'windup'));
  assert.equal(objectiveFor(s, WORLD).title, 'Break free');

  const resumed = restoreSave(serializeSave(s), WORLD);
  assert.equal(resumed.campaign.courtesy, 'seized');
  assert.equal(courtesyGrabs(resumed), 0);
  assert.ok(officers(resumed).every(actor => actor.mode === 'chase'));
});

test('walking out on Marr or starting trouble near him springs the trap early, and his scene owns the heat', () => {
  const walked = paged(); atMarr(walked);
  press(walked, { interact: true });
  advance(walked, 2);
  Object.assign(walked.player, { z: walked.player.z + COURTESY_RULES.walkAway + 2 });
  step(walked);
  assert.equal(walked.campaign.courtesy, 'seized');

  const struck = paged(), officer = officers(struck)[0];
  Object.assign(struck.player, { x: officer.x, z: officer.z + 1.2, vehicleId: null });
  for (let i = 0; i < 90 && struck.campaign.courtesy === 'paged'; i++) {
    const dx = officer.x - struck.player.x, dz = officer.z - struck.player.z, gap = Math.max(.01, Math.hypot(dx, dz));
    press(struck, { attack: true, aimX: dx / gap, aimZ: dz / gap });
  }
  assert.equal(struck.campaign.courtesy, 'seized');
  assert.ok(heard(struck).includes('officer_hit'));
  assert.notEqual(officer.mode, 'retreat', 'a punch at a waiting man starts the chase, not his retreat');
  assert.equal(struck.wanted.phase, 'clear', 'no ordinary patrol answers Marr’s scene');
});

test('three reaches put Mara in cuffs and back at the seizure with no grabs carried over', () => {
  const s = seized(), health = s.player.health;
  for (let i = 0; i < 60 * 30 && s.recoveryTimer === 0; i++) step(s);
  assert.equal(s.recoveryReason, 'taken');
  assert.equal(heard(s).filter(key => key === 'm05_grabbed').length, COURTESY_RULES.grabsToTake);
  assert.ok(heard(s).includes('m05_taken'));
  assert.ok(s.player.health < health, 'every grab lands');
  advance(s, 2);
  assert.equal(s.recoveryTimer, 0);
  assert.equal(s.campaign.courtesy, 'seized');
  assert.equal(courtesyGrabs(s), 0);
  assert.ok(officers(s).every(actor => actor.mode === 'chase' || actor.mode === 'windup'));
});

test('a timed dodge slips the reach and strikes stagger Marr’s men until they back off', () => {
  const s = seized();
  // One man at a time keeps the timing readable.
  s.peds = s.peds.filter(actor => actor.id !== OFFICER_IDS[1]);
  const officer = officers(s)[0];
  let dodged = false, sawReach = false;
  for (let i = 0; i < 60 * 20 && officer.mode !== 'retreat'; i++) {
    const dx = officer.x - s.player.x, dz = officer.z - s.player.z, gap = Math.max(.01, Math.hypot(dx, dz));
    sawReach ||= officer.mode === 'windup';
    const dodge = officer.mode === 'windup' && officer.actionTimer < .18 && s.foot.dodgeCooldown === 0;
    dodged ||= dodge;
    step(s, { aimX: dx / gap, aimZ: dz / gap, attack: dodged && !dodge && officer.mode !== 'windup',
      moveX: dodge ? -dz / gap : gap > 1.6 ? dx / gap : 0, moveZ: dodge ? dx / gap : gap > 1.6 ? dz / gap : 0, dodge });
    assert.equal(s.recoveryTimer, 0, 'a fair fight stays survivable');
  }
  assert.ok(sawReach && dodged);
  assert.equal(officer.mode, 'retreat');
  assert.ok(heard(s).includes('officer_reach') && heard(s).includes('officer_hit'));
  assert.ok(courtesyGrabs(s) < COURTESY_RULES.grabsToTake);
});

test('any car ends the seizure, the unmarked chase follows, and Denny closes the job', () => {
  const s = seized(), jobs = s.stats.completedJobs;
  const ride = takeCar(s);
  step(s);
  assert.equal(s.campaign.courtesy, 'escape');
  assert.ok(heard(s).includes('m05_dispatch'));
  assert.equal(s.wanted.tier, COURTESY_RULES.unmarkedTier);
  assert.notEqual(s.wanted.phase, 'clear');
  assert.equal(objectiveFor(s, WORLD).title, 'Lose the unmarked cars');
  assert.ok(officers(s).every(actor => actor.mode === 'retreat'));
  assert.equal(interactionPrompt(s, WORLD), 'Exit vehicle');

  const resumed = restoreSave(serializeSave(s), WORLD);
  assert.equal(resumed.campaign.courtesy, 'escape');
  assert.notEqual(resumed.wanted.phase, 'clear', 'a reload resumes the chase');
  assert.equal(officers(resumed).length, 0);

  advance(s, 4, { brake: 1 });
  const units = s.vehicles.filter(car => car.role === 'police');
  assert.ok(units.length > 0, 'units respond');
  assert.ok(units.every(car => car.modelId === MARR_MODEL), 'Marr’s chase is all unmarked sedans');
  const sedan = marr(s);
  assert.ok(!sedan || distance(sedan, M05_SITE.car) > 5, 'Marr has pulled away');

  Object.assign(s.wanted, { phase: 'cooldown', timer: .01 });
  step(s);
  assert.equal(s.campaign.courtesy, 'return');
  assert.ok(heard(s).includes('m05_clear'));
  assert.equal(objectiveFor(s, WORLD).title, 'Get back to Rook & Venn');
  assert.equal(restoreSave(serializeSave(s), WORLD).campaign.courtesy, 'return');

  Object.assign(ride, { vx: 0, vz: 0, speed: 0 });
  press(s, { interact: true });
  assert.equal(s.player.vehicleId, null);
  Object.assign(s.player, DENNY_DESK);
  assert.equal(interactionPrompt(s, WORLD), 'Talk to Denny');
  s.combat.ammo.sidearm = { magazine: 0, reserve: 0 };
  press(s, { interact: true });
  assert.equal(s.campaign.courtesy, 'done');
  assert.equal(s.stats.completedJobs, jobs + 1);
  // Denny's father's pistol is loaded before he says a word, so a reload mid-scene keeps it.
  assert.deepEqual(s.combat.ammo.sidearm, { magazine: WEAPONS.sidearm.magazineSize, reserve: WEAPONS.sidearm.startingReserve });
  assert.equal(restoreSave(serializeSave(s), WORLD).combat.ammo.sidearm.magazine, WEAPONS.sidearm.magazineSize);
  assert.notEqual(s.combat.equipped, 'sidearm', 'her hands are empty until he says “Here.”');
  assert.ok(heard(s).includes('m05_denny') && heard(s).includes('m05_completed'));
  assert.equal(restoreSave(serializeSave(s), WORLD).campaign.courtesy, 'done');
  // While Denny hands over the pistol, his desk is his: no dispatch slip can interrupt the scene.
  assert.equal(objectiveFor(s, WORLD).title, 'Hear Denny out');
  assert.doesNotMatch(interactionPrompt(s, WORLD) ?? '', /dispatch/i);
  press(s, { interact: true });
  assert.equal(s.sideJob.active, false, 'E during the scene does not take a slip');
  advance(s, DENNY_HANDOFF_SECONDS + .1);
  assert.equal(s.combat.equipped, 'sidearm', 'the Rook Sidearm is in her hand');
  assert.ok(heard(s).includes('m05_sidearm'));
  advance(s, DENNY_SECONDS);
  assert.notEqual(objectiveFor(s, WORLD).title, 'Hear Denny out');
  assert.match(interactionPrompt(s, WORLD) ?? '', /dispatch/i, 'Denny’s dispatch desk opens again');
});

test('if the unmarked cars box her in she is taken, and the retry resumes the chase', () => {
  const s = seized();
  const ride = takeCar(s);
  step(s);
  assert.equal(s.campaign.courtesy, 'escape');
  advance(s, 2, { brake: 1 });
  const unit = s.vehicles.find(car => car.role === 'police');
  assert.ok(unit, 'a unit responds');
  Object.assign(unit, { x: ride.x + 4.2, z: ride.z, vx: 0, vz: 0, speed: 0 });
  Object.assign(ride, { vx: 0, vz: 0, speed: 0 });
  // The HUD capture timer is derived from each officer's hold. Let dispatch
  // finish and the responding officer dismount, reach the door and take her.
  for (let i = 0; i < Math.ceil(10 / FIXED_STEP) && s.recoveryTimer === 0; i++) step(s, { brake: 1 });
  assert.equal(s.recoveryReason, 'taken');
  assert.ok(s.peds.some(actor => actor.id === s.wanted.arrestingOfficerId && actor.pursuit?.carId === unit.id),
    'the responding car’s officer completes the physical arrest');
  assert.ok(heard(s).includes('m05_taken'));
  advance(s, 2);
  assert.equal(s.campaign.courtesy, 'escape');
  assert.equal(s.wanted.tier, COURTESY_RULES.unmarkedTier);
  assert.notEqual(s.wanted.phase, 'clear');
});

test('saves reject impossible Courtesy Call states, and older saves start with Marr’s page still to come', () => {
  const s = paged(), raw = () => JSON.parse(serializeSave(s));
  type Actor = { id: string; role: string; health: number };

  const legacy = raw();
  delete legacy.checkpoint.campaign.courtesy;
  legacy.checkpoint.peds = legacy.checkpoint.peds.filter((actor: Actor) => actor.role !== 'officer');
  assert.equal(restoreSave(JSON.stringify(legacy), WORLD).campaign.courtesy, 'locked');

  const early = raw();
  Object.assign(early.checkpoint.campaign, { testGate: -1, testBest: 0, testTime: 0, testSport: false });
  assert.throws(() => restoreSave(JSON.stringify(early), WORLD), /cannot precede the Siren Test/);

  const missing = raw();
  missing.checkpoint.peds = missing.checkpoint.peds.filter((actor: Actor) => actor.id !== OFFICER_IDS[1]);
  assert.throws(() => restoreSave(JSON.stringify(missing), WORLD), /actor count/);

  const hurt = raw();
  hurt.checkpoint.peds.find((actor: Actor) => actor.id === OFFICER_IDS[0]).health = 30;
  assert.throws(() => restoreSave(JSON.stringify(hurt), WORLD), /contradicts the Courtesy Call/);

  const unknown = raw();
  unknown.checkpoint.campaign.courtesy = 'bribed';
  assert.throws(() => restoreSave(JSON.stringify(unknown), WORLD), /Unknown Courtesy Call progress/);
});
