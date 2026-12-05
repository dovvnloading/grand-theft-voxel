import test from 'node:test';
import assert from 'node:assert/strict';
import { createActor } from '../game/core/actors';
import { createCityExplorationState } from '../game/core/chapter';
import { stepCityCrime } from '../game/core/city-crime';
import { ensureHelicopter } from '../game/core/helicopters';
import { prepareNoScript, type NoScriptHooks } from '../game/core/no-script';
import { freshPartner } from '../game/core/partner';
import { createPoliceIdentification, snapshotSuspect } from '../game/core/police-identification';
import { footPursuit, noScriptPartnerPoliceContact, officerCanSee, stepFootOfficer } from '../game/core/police-pursuit';
import { EMPTY_INPUT, FIXED_STEP, stepGame, switchProtagonist } from '../game/core/simulation';
import { actorWitnessSubject, seekWitness, type Incident } from '../game/core/street-report';
import type { GameState, NpcState, Vec2, WorldDefinition } from '../game/core/types';
import { NO_SCRIPT, NO_SCRIPT_VENUES } from '../game/no-script';
import { WORLD } from '../game/world';

const point = (at: Vec2) => ({ x: at.x, z: at.z });
const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const openWorld = (): WorldDefinition => ({ ...WORLD, streetFixtures: false, obstacles: [],
  bounds: { minX: -1000, maxX: 1000, minZ: -1000, maxZ: 1000 } });

function scene(world = openWorld()) {
  const s = createCityExplorationState(world), venue = NO_SCRIPT_VENUES[0];
  const spareCar = structuredClone(s.vehicles.find(car => car.id === 'starter')!);
  const spareWitness = structuredClone(s.crowd[0]);
  s.peds = []; s.crowd = []; s.vehicles = []; s.events = []; s.eventSerial = 0;
  s.time = 30; s.tick = 1800;
  Object.assign(s.player, venue.center, { vehicleId: null, heading: 0 });
  const h: NoScriptHooks = { capture: () => {}, reportCrime: () => {},
    emit: (type, key, extra) => { s.events.push({ id: ++s.eventSerial, type, key, ...extra }); } };
  s.combat.equipped = 'sidearm';
  prepareNoScript(s, { ...EMPTY_INPUT, command: true }, FIXED_STEP, world, h);
  s.combat.equipped = 'unarmed';
  assert.ok(s.noScript?.active, 'fixture starts through the ordinary contextual command');
  const incident = s.noScript.active;
  incident.report = 'reported'; incident.reportAt = s.time; incident.nextDialogueAt = 0;
  Object.assign(s.wanted, { phase: 'pursuit', tier: 3, timer: 0, elapsed: 30, lostTimer: 0,
    lastKnown: point(s.player), reportedAt: s.time, dispatchIn: 0, dispatchTotal: 0, sightTimer: 0 });
  s.wanted.identity = createPoliceIdentification(snapshotSuspect(s));
  s.armored.cooldownUntil = 1e6;
  const officer = (id = 'test-officer', at: Vec2 = { x: s.player.x, z: s.player.z + 10 }) => {
    const actor = createActor(id, 'officer', at, 0);
    actor.pursuit = footPursuit('test-patrol'); actor.pursuit.sightProgress = 1;
    s.peds.push(actor); return actor;
  };
  const stepOfficer = (actor: NpcState, stopped = true) =>
    stepFootOfficer(s, actor, s.vehicles.find(car => car.id === s.player.vehicleId), stopped,
      FIXED_STEP, world, h.emit, () => false);
  const hold = (phase: 'grabbing' | 'held' | 'releasing' = 'held') => {
    const actor = s.peds.find(person => person.id === venue.occupants[0].id)!;
    Object.assign(actor, { x: s.player.x + NO_SCRIPT.heldSide, z: s.player.z - NO_SCRIPT.heldForward });
    s.peds = [actor];
    incident.hostage = { actorId: actor.id, phase, since: s.time - 1,
      playerHealth: s.player.health, actorHealth: actor.health };
    return actor;
  };
  return { s, venue, incident, world, spareCar, spareWitness, h, officer, stepOfficer, hold };
}

function partners() {
  const setup = scene(), { s, incident, venue } = setup;
  s.protagonists.active = 'kian'; s.protagonists.switchedAt = s.time;
  Object.assign(s.player, { x: venue.center.x + 160, z: venue.center.z });
  const actor = createActor('partner-mara', 'incident-local', venue.center, 0);
  const pose = { ...point(actor), heading: actor.heading, health: actor.health, vehicleId: null };
  s.partner = { ...freshPartner(), lead: 'mara', leader: 'kian', phase: 'together', order: 'hold',
    stance: 'passive', pose, safePose: { ...pose } };
  incident.participants = ['mara', 'kian']; incident.carriers.mara = 90; incident.carried = 90;
  s.peds = [actor];
  const officer = setup.officer('partner-observer', { x: actor.x, z: actor.z + 10 });
  return { ...setup, actor, observer: officer };
}

test('a visible living hostage preempts a queued shot through grab, hold and release transitions', () => {
  for (const phase of ['grabbing', 'held', 'releasing'] as const) {
    const { s, incident, hold, officer, stepOfficer } = scene();
    const held = hold(phase), cop = officer();
    s.wanted.firedOnPeople = true; cop.pursuit!.action = 'aim'; cop.actionTimer = 0;
    const playerHealth = s.player.health, hostageHealth = held.health, identity = structuredClone(s.wanted.identity);
    stepOfficer(cop);
    assert.equal(cop.pursuit!.action, 'contain', phase);
    assert.equal(s.player.health, playerHealth); assert.equal(held.health, hostageHealth);
    assert.equal(cop.actionTimer, 0);
    assert.equal(s.events.some(event => event.key === 'police_shot'), false);
    assert.equal(incident.policeObservedAt, s.time);
    assert.deepEqual(s.wanted.identity, identity, 'changing tactics does not fabricate dispatch evidence');
  }
});

test('officers share a single standoff dialogue interval instead of speaking over one another', () => {
  const { s, hold, officer, stepOfficer } = scene(); hold();
  const first = officer(), second = officer('second-officer', { x: s.player.x + 4, z: s.player.z + 10 });
  const lines = () => s.events.filter(event => event.key === 'no_script_police_contain').length;
  stepOfficer(first); stepOfficer(second); assert.equal(lines(), 1);
  s.time += 7.99; stepOfficer(first); stepOfficer(second); assert.equal(lines(), 1);
  s.time += .02; stepOfficer(second); assert.equal(lines(), 2);
});

test('violence, an injured or detached captive, and lost sight end hostage containment', () => {
  for (const reason of ['violence', 'injured', 'detached', 'occluded'] as const) {
    const setup = scene(), { s, incident, hold, officer, stepOfficer, world } = setup;
    const held = hold(), cop = officer();
    if (reason === 'violence') incident.lastViolenceAt = incident.hostage!.since;
    if (reason === 'injured') held.health -= 1;
    if (reason === 'detached') held.x += 8;
    if (reason === 'occluded') world.obstacles.push({ id: 'sight-wall', x: cop.x, z: cop.z - 5,
      width: 30, depth: 1, height: 4 });
    stepOfficer(cop);
    assert.notEqual(cop.pursuit!.action, 'contain', reason);
    if (reason === 'occluded') assert.equal(incident.policeObservedAt, -1);
  }
});

test('completed surrender stops an imminent shot and uses a physical approach before normal arrest', () => {
  const { s, incident, officer, stepOfficer } = scene(); s.peds = [];
  const cop = officer();
  incident.surrenderSeconds = NO_SCRIPT.surrenderSeconds;
  s.wanted.tier = 5; s.wanted.firedOnPeople = true;
  s.combat.equipped = 'unarmed'; s.arsenal.equipped = 'unarmed';
  cop.pursuit!.action = 'aim'; cop.actionTimer = 0;
  const before = gap(cop, s.player), health = s.player.health;
  stepOfficer(cop);
  assert.equal(cop.pursuit!.action, 'surrender'); assert.ok(gap(cop, s.player) < before);
  assert.equal(s.recoveryTimer, 0, 'an officer cannot arrest from ten metres away');
  assert.equal(s.player.health, health); assert.equal(s.events.some(event => event.key === 'police_shot'), false);
  cop.x = s.player.x; cop.z = s.player.z + 1.5; stepOfficer(cop);
  assert.equal(s.recoveryReason, 'arrested'); assert.equal(s.recoveryTimer, 1.4);
  assert.equal(s.wanted.arrestingOfficerId, cop.id);
  assert.equal(s.events.filter(event => event.key === 'arrested').length, 1);
});

test('surrender cannot arrest through a low barrier, and movement cancels its special response', () => {
  const { s, incident, officer, stepOfficer, world } = scene(); s.peds = [];
  const cop = officer('near-officer', { x: s.player.x, z: s.player.z + 1.8 });
  incident.surrenderSeconds = NO_SCRIPT.surrenderSeconds;
  world.obstacles.push({ id: 'low-barrier', x: cop.x, z: s.player.z + .9, width: 8, depth: .2, height: .8 });
  assert.equal(officerCanSee(s, cop, s.player, world), true);
  stepOfficer(cop); assert.equal(cop.pursuit!.action, 'surrender'); assert.equal(s.recoveryTimer, 0);
  stepOfficer(cop, false); assert.notEqual(cop.pursuit!.action, 'surrender'); assert.equal(s.recoveryTimer, 0);
});

test('partner contact samples the exposed participant and excludes passengers, incapacity and occlusion', () => {
  const { s, actor, observer, incident, world } = partners();
  const contact = noScriptPartnerPoliceContact(s, world); assert.ok(contact);
  assert.deepEqual(contact.observers.map(unit => unit.id), [observer.id]);
  assert.deepEqual(contact.suspect.subject, { kind: 'person', protagonist: 'mara' });
  assert.deepEqual(contact.suspect.at, point(actor));
  actor.x += 1; assert.notEqual(contact.suspect.at.x, actor.x, 'the sample is independent of future actor motion'); actor.x -= 1;
  actor.vehicleId = 'closed-getaway'; actor.mode = 'riding';
  assert.equal(noScriptPartnerPoliceContact(s, world), undefined);
  actor.vehicleId = null; actor.mode = 'downed';
  assert.equal(noScriptPartnerPoliceContact(s, world), undefined);
  actor.mode = 'waiting'; actor.health = 0;
  assert.equal(noScriptPartnerPoliceContact(s, world), undefined); actor.health = 60;
  incident.participants = ['kian']; assert.equal(noScriptPartnerPoliceContact(s, world), undefined);
  incident.participants = ['mara', 'kian'];
  world.obstacles.push({ id: 'partner-wall', x: actor.x, z: actor.z + 5, width: 30, depth: 1, height: 4 });
  assert.deepEqual(noScriptPartnerPoliceContact(s, world)!.observers, []);
});

test('a controlled aircraft cannot hide a separate participating person from street officers', () => {
  const { s, actor, observer, spareCar, world } = partners();
  Object.assign(spareCar, { x: s.player.x, z: s.player.z, driver: 'player' });
  ensureHelicopter(spareCar).altitude = 20; s.vehicles.push(spareCar); s.player.vehicleId = spareCar.id;
  assert.equal(officerCanSee(s, observer, spareCar, world), false, 'the street arrest range still respects aircraft height');
  assert.equal(noScriptPartnerPoliceContact(s, world)!.observers[0]?.id, observer.id);
  assert.deepEqual(noScriptPartnerPoliceContact(s, world)!.suspect.at, point(actor));
});

test('visible partner evidence arrives before cooldown expiry and preserves the actual officer across a distant switch', () => {
  const { s, actor, observer, incident, world } = partners();
  s.wanted.phase = 'cooldown'; s.wanted.timer = FIXED_STEP / 2;
  const view = { minX: s.player.x - 20, maxX: s.player.x + 20, minZ: s.player.z - 20, maxZ: s.player.z + 20 };
  const actual = point(actor), health = s.player.health;
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world, view);
  assert.equal(s.wanted.phase, 'pursuit'); assert.deepEqual(s.wanted.lastKnown, actual);
  assert.deepEqual(s.wanted.identity?.lastConfirmed.subject, { kind: 'person', protagonist: 'mara' });
  assert.deepEqual(s.wanted.hunt?.units.find(unit => unit.id === observer.id)?.localEvidence?.at, actual);
  assert.equal(s.peds.includes(observer), true, 'the officer remains near the physical participant');
  assert.notEqual(observer.pursuit!.action, 'return');
  assert.equal(s.wanted.sightTimer, 0); assert.equal(incident.policeObservedAt, -1);
  assert.equal(s.player.health, health);
  const firstSight = s.wanted.sightedAt!; stepGame(s, EMPTY_INPUT, FIXED_STEP, world, view);
  assert.ok(s.wanted.sightedAt! > firstSight, 'continuing partner contact remains an active sighting');
});

test('seeing a partner does not identify the controlled person in an unrelated closed car', () => {
  const { s, actor, observer, spareCar, incident, world } = partners();
  Object.assign(spareCar, { x: actor.x + 26, z: actor.z, driver: 'player', speed: 0 });
  s.vehicles.push(spareCar); Object.assign(s.player, point(spareCar), { vehicleId: spareCar.id });
  assert.equal(officerCanSee(s, observer, spareCar, world), true, 'the officer can see the roof, not the driver');
  s.wanted.phase = 'search'; s.wanted.timer = 1;
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world, { ...world.bounds });
  assert.equal(s.wanted.phase, 'pursuit');
  assert.deepEqual(s.wanted.identity?.knownVehicleIds, []);
  assert.deepEqual(s.wanted.identity?.lastConfirmed.subject, { kind: 'person', protagonist: 'mara' });
  assert.deepEqual(s.wanted.hunt?.units.find(unit => unit.id === observer.id)?.localEvidence?.at, point(actor));
  assert.equal(s.wanted.sightTimer, 0); assert.equal(incident.policeObservedAt, -1);
});

test('a hidden partner riding in an unidentified car cannot renew a pursuit from the visible roof', () => {
  const { s, actor, spareCar, world } = partners();
  Object.assign(spareCar, { x: actor.x + 26, z: actor.z, driver: 'player', speed: 0 });
  s.vehicles.push(spareCar); Object.assign(s.player, point(spareCar), { vehicleId: spareCar.id });
  Object.assign(actor, point(spareCar), { vehicleId: spareCar.id, mode: 'riding' });
  s.partner!.pose = { ...point(actor), heading: actor.heading, health: actor.health, vehicleId: spareCar.id };
  s.partner!.order = 'follow';
  s.wanted.phase = 'cooldown'; s.wanted.timer = FIXED_STEP / 2;
  const identity = s.wanted.identity;
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world, { ...world.bounds });
  assert.equal(s.wanted.phase, 'clear'); assert.deepEqual(identity?.knownVehicleIds, []);
  assert.equal(actor.vehicleId, spareCar.id, 'the passenger remains physically inside the closed car');
  assert.equal(s.events.some(event => event.key === 'pursuit_reacquired'), false);
});

test('the complete surrender input releases a hostage, waits for approach and forfeits goods once', () => {
  const { s, incident, hold, officer, world, venue } = scene();
  const held = hold(), cop = officer();
  const record = s.noScript!.records[venue.id].actors.find(actor => actor.id === held.id)!;
  record.behavior = 'held'; Object.assign(record, point(held));
  incident.carried = 90; incident.carriers.mara = 90;
  const cash = s.player.cash, health = held.health;
  cop.pursuit!.action = 'aim'; cop.actionTimer = 0;
  const view = { ...world.bounds };
  for (let i = 0; i < Math.ceil(NO_SCRIPT.surrenderSeconds / FIXED_STEP) + 1; i++)
    stepGame(s, { ...EMPTY_INPUT, noScriptSurrender: true }, FIXED_STEP, world, view);
  assert.equal(s.noScript!.active?.hostage, null);
  assert.equal(s.noScript!.active?.surrenderSeconds, NO_SCRIPT.surrenderSeconds);
  assert.equal(s.recoveryTimer, 0, 'hands up still requires an officer to reach the player');
  assert.equal(cop.pursuit!.action, 'surrender'); assert.equal(held.health, health);
  for (let i = 0; i < 240 && s.recoveryTimer === 0; i++) stepGame(s, EMPTY_INPUT, FIXED_STEP, world, view);
  assert.equal(s.recoveryReason, 'arrested'); assert.ok(s.recoveryTimer > 0);
  assert.equal(s.noScript!.active, null); assert.equal(s.noScript!.history.length, 1);
  assert.equal(s.noScript!.history[0].outcome, 'surrendered'); assert.equal(s.player.cash, cash);
  assert.equal(held.health, health); assert.equal(s.events.some(event => event.key === 'police_shot'), false);
});

test('incident handoff swaps actual identities and health, and Q makes the outgoing person follow physically', () => {
  const { s, actor, incident, venue, world } = partners();
  s.peds = [actor];
  Object.assign(s.player, { x: venue.center.x + 20, z: venue.center.z + 40, health: 64 });
  Object.assign(actor, { x: venue.center.x, z: venue.center.z + 40, health: 31 });
  s.wanted.phase = 'search'; s.wanted.timer = 60;
  const wanted = structuredClone(s.wanted), carriers = { ...incident.carriers }, cash = s.player.cash;
  const outgoing = point(s.player), incoming = point(actor);
  assert.equal(switchProtagonist(s, world), true);
  assert.equal(s.protagonists.active, 'mara'); assert.equal(s.player.health, 31);
  assert.deepEqual(point(s.player), incoming); assert.equal(actor.id, 'partner-kian');
  assert.equal(actor.health, 64); assert.deepEqual(point(actor), outgoing);
  assert.equal(s.partner!.leader, 'mara'); assert.equal(s.partner!.lead, 'kian');
  assert.deepEqual(s.wanted, wanted); assert.deepEqual(incident.carriers, carriers);
  assert.equal(s.player.cash, cash); assert.equal(s.partner!.order, 'hold');
  const view = { ...world.bounds };
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world, view);
  const before = gap(actor, s.player);
  stepGame(s, { ...EMPTY_INPUT, command: true }, FIXED_STEP, world, view);
  assert.equal(s.partner!.order, 'follow');
  for (let i = 0; i < 120; i++) stepGame(s, { ...EMPTY_INPUT, command: true }, FIXED_STEP, world, view);
  assert.equal(s.partner!.order, 'follow', 'one held Q press cannot repeatedly toggle the order');
  assert.ok(gap(actor, s.player) < before - 2, 'the outgoing lead walks closer through ordinary partner movement');
  assert.ok(gap(actor, outgoing) > 2); assert.ok(gap(actor, s.player) > 1, 'the handoff does not teleport the companion');
  assert.equal(s.noScript!.active?.id, incident.id); assert.equal(s.player.cash, cash);
});

test('a marked rival collection waits until the shop confrontation releases staging', () => {
  const { s, world, h } = scene();
  Object.assign(s.player, { x: -70, z: -200 });
  s.wanted.phase = 'clear'; s.wanted.tier = 0; s.wanted.identity = undefined;
  s.rivals.operation = { id: 1, gangId: 'cutwater', captainId: s.rivals.crews.cutwater.captain.id,
    district: 'low-ward', meeting: { x: -150, z: -200 }, phase: 'marked', startedAt: s.time,
    reported: false, secured: false, handoff: 'sell', sceneId: null };
  s.rivals.serial = 1;
  const hooks = { emit: h.emit, capture: h.capture, reportCrime: () => {} };
  stepCityCrime(s, EMPTY_INPUT, 1, world, hooks);
  assert.equal(s.rivals.operation.phase, 'marked'); assert.equal(s.crime.scenes.length, 0);
  s.noScript!.active = null;
  stepCityCrime(s, EMPTY_INPUT, 1, world, hooks);
  assert.equal(s.rivals.operation.phase, 'meeting', 'the same physical staging conditions work after the confrontation');
  assert.equal(s.crime.scenes.length, 1);
});

test('explicit culprit sightings use the ground partner while the controlled lead is in another car or aircraft', () => {
  for (const airborne of [false, true]) {
    const { s, actor, observer, spareCar, world, h } = partners();
    Object.assign(spareCar, point(s.player), { driver: 'player' }); s.vehicles.push(spareCar); s.player.vehicleId = spareCar.id;
    if (airborne) ensureHelicopter(spareCar).altitude = 20;
    const subject = actorWitnessSubject(s, actor, 'mara'), reports: Incident[] = [];
    assert.equal(seekWitness(s, { kind: 'violence', at: point(observer), tier: 2, armed: true }, world, 52,
      h.emit, report => reports.push(report), subject), true);
    assert.equal(reports.length, 1);
    assert.deepEqual(reports[0].suspect?.subject, { kind: 'person', protagonist: 'mara' });
    assert.deepEqual(reports[0].at, point(actor));
    assert.equal(s.player.vehicleId, spareCar.id); assert.equal(s.protagonists.active, 'kian');
  }
});

test('real partner fire reports the shooter through police and civilian witnesses without exposing the hidden driver', () => {
  for (const witness of ['police', 'civilian'] as const) {
    const { s, actor, observer, officer, spareCar, spareWitness, world } = partners();
    Object.assign(spareCar, { x: actor.x + 18, z: actor.z + 5, driver: 'player', speed: 0 });
    s.vehicles.push(spareCar); Object.assign(s.player, point(spareCar), { vehicleId: spareCar.id });
    world.obstacles.push({ id: 'hidden-driver-wall', x: actor.x + 9, z: actor.z + 5, width: 1, depth: 40, height: 4 });
    Object.assign(s.wanted, { phase: 'clear', tier: 0, timer: 0, identity: undefined, hunt: undefined });
    s.partner!.stance = 'defensive'; s.partner!.threatId = observer.id; s.partner!.threatUntil = s.time + 9;
    s.partner!.nextThreatScan = s.time + 9; s.partner!.lastEvent = s.eventSerial;
    if (witness === 'police') officer('second-crew-witness', { x: actor.x - 3, z: actor.z + 10 });
    else {
      observer.health = 8;
      Object.assign(spareWitness, { x: actor.x - 3, z: actor.z + 2, mode: 'idle', idleTimer: 120, health: 100 });
      s.crowd = [spareWitness];
      world.obstacles.push({ id: 'foot-phone-crew-fire-test', x: actor.x - 5, z: actor.z + 15, width: .7, depth: .7, height: 2.5 });
    }
    assert.equal(officerCanSee(s, observer, spareCar, world), false);
    const seenAt = point(actor);
    stepGame(s, EMPTY_INPUT, FIXED_STEP, world, { ...world.bounds });
    assert.ok(s.events.some(event => event.key === 'partner_shot'), 'the physical partner must actually fire');
    assert.ok(s.events.some(event => event.impact?.instigatorId === actor.id && event.impact.targetId === observer.id));
    const reported = witness === 'police' ? s.wanted.identity?.lastConfirmed : s.disturbance.call?.suspect;
    assert.deepEqual(reported?.subject, { kind: 'person', protagonist: 'mara' });
    assert.deepEqual(reported?.at, seenAt);
    actor.x += 50; spareCar.x += 70;
    assert.deepEqual(reported?.at, seenAt, 'a pending call or dispatch sample cannot follow either body later');
    assert.deepEqual(s.wanted.identity?.knownVehicleIds ?? [], []);
    assert.equal(s.player.vehicleId, spareCar.id);
  }
});
