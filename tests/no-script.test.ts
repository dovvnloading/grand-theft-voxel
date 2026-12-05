import test from 'node:test';
import assert from 'node:assert/strict';
import { createCityExplorationState } from '../game/core/chapter';
import { EMPTY_INPUT, FIXED_STEP, captureCheckpoint, stepGame } from '../game/core/simulation';
import { interactNoScript, interruptNoScript, noScriptStatus, prepareNoScript, restoreNoScript,
  stepNoScript, syncNoScriptActors, type NoScriptHooks } from '../game/core/no-script';
import { NO_SCRIPT, NO_SCRIPT_VENUES, noScriptActorRecord } from '../game/no-script';
import { WORLD } from '../game/world';
import type { GameInput, WorldDefinition } from '../game/core/types';

function scene(index = 0, world: WorldDefinition = WORLD) {
  const s = createCityExplorationState(world), venue = NO_SCRIPT_VENUES[index];
  s.peds = []; s.crowd = []; s.vehicles = []; s.events = []; s.eventSerial = 0;
  Object.assign(s.player, venue.loot[1].interaction, { vehicleId: null, heading: 0 });
  s.combat.equipped = 'sidearm'; // A demand needs a drawn weapon; unarmed Q stays the companion shortcut.
  const reports: { at: { x: number; z: number }; observedAt: number; tier: number }[] = [];
  const h: NoScriptHooks = { capture: () => captureCheckpoint(s, world),
    reportCrime: (tier, at, observedAt) => { reports.push({ at: { ...at }, observedAt, tier }); },
    emit: (type, key, extra) => { s.events.push({ id: ++s.eventSerial, type, key, ...extra }); } };
  const tick = (seconds = FIXED_STEP, values: Partial<GameInput> = {}) => {
    const input = { ...EMPTY_INPUT, ...values }; s.time += seconds; s.tick++;
    const filtered = prepareNoScript(s, input, seconds, world, h);
    stepNoScript(s, input, seconds, world, h); return filtered;
  };
  tick();
  const start = () => { tick(FIXED_STEP, { command: true }); tick(); assert.ok(s.noScript!.active); };
  return { s, venue, h, reports, tick, start, world };
}

test('every authored shop uses reachable adult actors and physical merchandise without a mission start', () => {
  for (let i = 0; i < NO_SCRIPT_VENUES.length; i++) {
    const { s, venue, start } = scene(i);
    assert.equal(s.peds.length, venue.occupants.length, `${venue.name}: cast has clear footing`);
    assert.ok(venue.occupants.every(actor => actor.adult));
    const cash = s.player.cash; start();
    assert.equal(s.noScript!.active!.venueId, venue.id);
    assert.equal(s.player.cash, cash, 'starting a confrontation pays nothing');
    assert.equal(s.city.active, null); assert.equal(s.venue, null);
  }
});

test('goods settle only after departure and the terminal latch withstands reentrant callbacks', () => {
  const { s, venue, h, tick, start, world } = scene(); start();
  const cash = s.player.cash;
  assert.equal(interactNoScript(s, world, h), true);
  assert.equal(s.noScript!.active!.carried, venue.loot[1].value);
  assert.equal(s.player.cash, cash);
  tick(.4); Object.assign(s.player, venue.loot[2].interaction);
  interactNoScript(s, world, h);
  assert.equal(s.noScript!.records[venue.id].items.display, 'exposed');
  assert.equal(s.noScript!.active!.carried, venue.loot[1].value);
  tick(.4); interactNoScript(s, world, h);
  assert.equal(s.noScript!.records[venue.id].items.display, 'taken');
  const expected = venue.loot[1].value + venue.loot[2].value;
  Object.assign(s.player, { x: venue.center.x, z: venue.center.z + 60 }); tick();
  const originalCapture = h.capture;
  h.capture = () => { interruptNoScript(s, 'defeated', h); originalCapture(); };
  tick(NO_SCRIPT.unreportedDepartureSeconds + .1);
  assert.equal(s.noScript!.active, null); assert.equal(s.noScript!.history.length, 1);
  assert.equal(s.noScript!.history[0].outcome, 'escaped');
  assert.equal(s.player.cash, cash + expected);
  interruptNoScript(s, 'escaped', h); tick();
  assert.equal(s.player.cash, cash + expected); assert.equal(s.noScript!.history.length, 1);
});

test('a held adult moves at bounded diagonal speed and injury releases both bodies without a bonus', () => {
  const { s, venue, tick, start } = scene(); start(); tick(1);
  const actor = s.peds.find(p => p.id === venue.occupants[2].id)!;
  Object.assign(s.player, { x: actor.x, z: actor.z + 1.2 });
  tick(FIXED_STEP, { command: true });
  assert.equal(s.noScript!.active!.hostage?.actorId, actor.id);
  tick(.4); assert.equal(s.noScript!.active!.hostage?.phase, 'held');
  const filtered = tick(FIXED_STEP, { moveX: 1, moveZ: 1, sprint: true, attack: true });
  assert.ok(Math.hypot(filtered.moveX, filtered.moveZ) <= NO_SCRIPT.heldSpeed / 4.5 + .0001);
  assert.equal(filtered.attack, false); assert.equal(filtered.sprint, false);
  actor.health -= 5; tick();
  assert.equal(s.noScript!.active!.hostage, null);
  assert.equal(noScriptActorRecord(s, actor.id)!.health, actor.health);
  assert.equal(s.noScript!.active!.carried, 0);
});

test('unused command input still reaches the real partner shortcut', () => {
  const { s, venue, tick, start } = scene(); start();
  Object.assign(s.player, { x: venue.center.x, z: venue.center.z + 25 });
  const filtered = tick(FIXED_STEP, { command: true });
  assert.equal(filtered.command, true);
  assert.equal(s.noScript!.active!.hostage, null);
});

test('a venue stays in recovery until its actual stock and cast can reset away from the player', () => {
  const { s, venue, h, tick, start, world } = scene(); start();
  interactNoScript(s, world, h); interruptNoScript(s, 'abandoned', h);
  tick(venue.recoverySeconds + 1);
  assert.equal(noScriptStatus(s, world)!.phase, 'recovering');
  tick(FIXED_STEP, { command: true }); assert.equal(s.noScript!.active, null);
  Object.assign(s.player, { x: venue.center.x, z: venue.center.z + 70 }); tick(1);
  Object.assign(s.player, venue.loot[1].interaction); tick(1);
  assert.equal(noScriptStatus(s, world)!.phase, 'ready');
  assert.equal(s.noScript!.records[venue.id].items.stock, 'available');
  assert.ok(s.noScript!.records[venue.id].actors.every(actor => actor.health === 60));
});

test('ambient injury dirties saved aftermath and a missing shared partner cannot resume unbanked loot', () => {
  const { s, venue, h, start, world } = scene();
  const actor = s.peds[0], revision = s.noScript!.revision;
  actor.health -= 10; syncNoScriptActors(s);
  assert.ok(s.noScript!.revision > revision);
  start(); interactNoScript(s, world, h);
  s.noScript!.active!.participants = ['mara', 'kian'];
  const cash = s.player.cash; restoreNoScript(s, world, h);
  assert.equal(s.noScript!.active, null); assert.equal(s.noScript!.history.at(-1)!.outcome, 'interrupted');
  assert.equal(s.player.cash, cash); assert.equal(s.noScript!.records[venue.id].items.stock, 'taken');
});

test('recovery outcomes forfeit goods once and scene transitions cannot freeze a live incident', () => {
  for (const outcome of ['arrested', 'defeated', 'interrupted', 'abandoned'] as const) {
    const { s, venue, h, start, world } = scene(); start(); interactNoScript(s, world, h);
    const cash = s.player.cash; interruptNoScript(s, outcome, h); interruptNoScript(s, outcome, h);
    assert.equal(s.noScript!.history.length, 1); assert.equal(s.noScript!.history[0].outcome, outcome);
    assert.equal(s.player.cash, cash); assert.equal(s.noScript!.records[venue.id].items.stock, 'taken');
  }
  const { s, start, world } = scene(); start(); s.safehouse.inside = { room: 'flat', x: 0, z: 0 };
  stepGame(s, EMPTY_INPUT, FIXED_STEP, world);
  assert.equal(s.noScript!.active, null); assert.equal(s.noScript!.history[0].outcome, 'interrupted');
});

test('a fleeing witness reaches an actual telephone before the call timer starts', () => {
  const venue = NO_SCRIPT_VENUES[0];
  const phone = { id: 'foot-phone-no-script-test', x: venue.center.x + 5, z: venue.center.z + 16, width: .7, depth: .7, height: 2.5 };
  const world = { ...WORLD, streetFixtures: false, obstacles: [phone] };
  const { s, start, tick, reports } = scene(0, world); start();
  const staff = s.peds.find(actor => actor.id === venue.occupants[0].id)!; staff.health = 0;
  for (let i = 0; i < 2000 && !s.noScript!.active!.witnessCall; i++) tick(FIXED_STEP);
  const call = s.noScript!.active!.witnessCall; assert.ok(call);
  assert.equal(call.arrivedAt, -1); assert.equal(reports.length, 0);
  for (let i = 0; i < 1500 && call.arrivedAt < 0; i++) tick(FIXED_STEP);
  assert.ok(call.arrivedAt >= 0); assert.equal(reports.length, 0);
  const caller = s.peds.find(actor => actor.id === call.actorId)!;
  assert.ok(Math.hypot(caller.x - call.phone.x, caller.z - call.phone.z) <= .8);
  for (let i = 0; i < 600; i++) tick(FIXED_STEP);
  assert.equal(reports.length, 0, 'ten seconds is not a completed telephone report');
  for (let i = 0; i < 100; i++) tick(FIXED_STEP);
  assert.equal(reports.length, 1);
  assert.deepEqual(reports[0].at, venue.reportPosition);
  assert.equal(reports[0].observedAt, s.noScript!.active!.startedAt);
});

test('ordinary combat can initiate the incident and the delayed alarm reports the original person', () => {
  const { s, venue, world } = scene();
  s.combat.equipped = 'sidearm';
  stepGame(s, { ...EMPTY_INPUT, attack: true, aimX: 0, aimZ: -1 }, FIXED_STEP, world);
  assert.ok(s.events.some(event => event.shot?.instigatorId === 'player'));
  assert.equal(s.noScript!.active?.venueId, venue.id);
  assert.ok(s.noScript!.active!.lastViolenceAt >= 0);
  s.peds = s.peds.filter(actor => actor.role !== 'officer'); s.crowd = [];
  for (let i = 0; i < 420 && s.noScript!.active!.report !== 'reported'; i++)
    stepGame(s, EMPTY_INPUT, FIXED_STEP, world);
  assert.equal(s.noScript!.active!.report, 'reported');
  assert.equal(s.wanted.identity!.lastConfirmed.subject.kind, 'person');
  assert.deepEqual(s.wanted.identity!.knownVehicleIds, []);
  assert.ok(s.wanted.identity!.lastConfirmed.observedAt <= s.noScript!.active!.startedAt + .001);
});

test('the complete movement pipeline keeps a hostage pair together through the actual shop entrance', () => {
  const { s, venue, tick, start, world } = scene(); start(); tick(1);
  const actor = s.peds.find(p => p.id === venue.occupants[2].id)!;
  Object.assign(s.player, { x: actor.x, z: actor.z + 1.2 }); tick(FIXED_STEP, { command: true }); tick(.4);
  assert.ok(s.noScript!.active!.hostage);
  Object.assign(s.player, { x: venue.center.x, z: venue.center.z + 6.8, heading: Math.PI });
  Object.assign(actor, { x: s.player.x - NO_SCRIPT.heldSide, z: s.player.z + NO_SCRIPT.heldForward, heading: Math.PI });
  for (let i = 0; i < 210; i++) {
    stepGame(s, { ...EMPTY_INPUT, moveZ: 1, aimZ: 1 }, FIXED_STEP, world);
    assert.equal(s.noScript!.active!.hostage?.actorId, actor.id);
    const distance = Math.hypot(s.player.x - actor.x, s.player.z - actor.z);
    assert.ok(distance > .6 && distance < .85, `paired distance ${distance}`);
  }
  assert.ok(s.player.z > venue.entrance.z + 2, 'both bodies pass the usable entrance');
});

test('a blocked hostage turn restores heading as well as footing in the complete movement pipeline', () => {
  const venue = NO_SCRIPT_VENUES[0];
  const world = { ...WORLD, streetFixtures: false, obstacles: [{ id: 'no-script-turn-wall',
    x: venue.center.x + .88, z: venue.center.z + 4, width: .2, depth: 2, height: 3 }] };
  const { s, tick, start } = scene(0, world); start(); tick(1);
  const actor = s.peds.find(p => p.id === venue.occupants[2].id)!;
  Object.assign(s.player, { x: actor.x, z: actor.z + 1.2 }); tick(FIXED_STEP, { command: true }); tick(.4);
  assert.ok(s.noScript!.active!.hostage);
  Object.assign(s.player, { x: venue.center.x, z: venue.center.z + 4, heading: 0 });
  Object.assign(actor, { x: s.player.x + NO_SCRIPT.heldSide, z: s.player.z - NO_SCRIPT.heldForward, heading: 0 });
  const before = { x: s.player.x, z: s.player.z, heading: s.player.heading };
  // The held turn is rate-limited, so it advances until the wall blocks it and then holds its last valid heading.
  for (let i = 0; i < 90; i++) stepGame(s, { ...EMPTY_INPUT, aimX: 1, aimZ: 0 }, FIXED_STEP, world);
  assert.ok(s.player.heading > before.heading && s.player.heading < Math.PI / 2, `held turn stops at the wall: ${s.player.heading}`);
  assert.equal(s.player.x, before.x); assert.equal(s.player.z, before.z);
  assert.equal(s.noScript!.active!.hostage?.actorId, actor.id);
});
