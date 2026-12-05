import test from 'node:test';
import assert from 'node:assert/strict';
import { createActor } from '../game/core/actors';
import { captureCheckpoint, createGame, EMPTY_INPUT } from '../game/core/simulation';
import { decodeSave, restoreSave, SaveValidationError, serializeSave } from '../game/core/save';
import { interactNoScript, interruptNoScript, stepNoScript, type NoScriptHooks } from '../game/core/no-script';
import { createPoliceIdentification, policeIdentifies, recordSuspectEvidence } from '../game/core/police-identification';
import { freshNoScript, NO_SCRIPT_VENUES } from '../game/no-script';
import { POLICE_IDENTIFICATION, type SuspectObservation } from '../game/police-identification';
import { rivalMeeting } from '../game/rival-content';
import { vehicleDefinition } from '../game/vehicle-catalog';
import type { GameState } from '../game/core/types';
import { WORLD } from '../game/world';

const venue = NO_SCRIPT_VENUES[0];
function hooks(s: GameState): NoScriptHooks {
  return {
    capture: () => captureCheckpoint(s, WORLD),
    reportCrime: (tier, at, observedAt, armed) => {
      Object.assign(s.wanted, { phase: 'alert', tier, lastKnown: { ...at }, reportedAt: observedAt, firedOnPeople: armed });
      s.wanted.identity = createPoliceIdentification({ subject: { kind: 'person', protagonist: 'mara' },
        at: venue.center, observedAt }, 'witness');
    },
    emit: () => {},
  };
}

/** An already-open encounter with the authored cast and goods. Tests exercise
 * serialization and resolution independently of aim acquisition and input UI. */
function incidentState(): GameState {
  const s = createGame(WORLD, 6881);
  s.city.freeRoam = true; s.time = 20; s.tick = 1200;
  for (const car of s.vehicles) if (car.driver === 'player') car.driver = null;
  Object.assign(s.player, venue.center, { vehicleId: null, health: 41, cash: 235 });
  s.noScript = freshNoScript();
  const id = `no-script-1-${venue.id}`;
  Object.assign(s.noScript, { serial: 1, revision: 1 });
  s.noScript.records[venue.id] = { attempts: 1, cooldownUntil: s.time + venue.recoverySeconds,
    lastIncidentId: id, outcome: null,
    items: Object.fromEntries(venue.loot.map(item => [item.id, 'available' as const])),
    actors: venue.occupants.map(person => ({ id: person.id, ...person.position, heading: person.heading,
      health: 60, behavior: 'freeze' as const, since: s.time })),
  };
  s.noScript.active = { id, venueId: venue.id, phase: 'robbery', startedAt: s.time,
    report: 'calling', reportAt: s.time + venue.reportDelay, lastThreatAt: s.time, lastViolenceAt: -1,
    carried: 0, carriers: { mara: 0, kian: 0 }, hostage: null, releasedAt: -1, policeObservedAt: -1,
    nextDialogueAt: s.time + 8, surrenderSeconds: 0, outsideSince: -1, participants: ['mara'] };
  s.peds = venue.occupants.map(person => {
    const actor = createActor(person.id, 'incident-local', person.position, person.heading);
    actor.health = 60; actor.mode = 'waiting'; return actor;
  });
  hooks(s).capture();
  return s;
}

function edit(raw: string, change: (save: any) => void): string {
  const save = JSON.parse(raw); change(save); return JSON.stringify(save);
}

function evidenceState(): GameState {
  const s = incidentState(), active = s.noScript!.active!;
  active.report = 'reported'; active.reportAt = 20;
  s.time = 30; s.tick = 1800;
  Object.assign(s.wanted, { phase: 'pursuit', tier: 4, lastKnown: { x: venue.center.x + 15, z: venue.center.z },
    reportedAt: 20, sightedAt: 29, firedOnPeople: true });
  s.wanted.identity = createPoliceIdentification({ subject: { kind: 'person', protagonist: 'mara' },
    at: venue.center, observedAt: 20 }, 'witness');
  const model = vehicleDefinition('crown-regent')!;
  for (let i = 0; i < 10; i++) {
    const observed: SuspectObservation = { subject: { kind: 'vehicle', vehicleId: `seen-${i}`, modelId: model.id,
      name: model.name, body: model.visual.body, color: 0x735b92, open: false },
      at: { x: venue.center.x + i, z: venue.center.z }, observedAt: 20.5 + i * .5 };
    recordSuspectEvidence(s, observed, 'police');
  }
  Object.assign(s.wanted.identity, { observerId: 'prior-officer', observerKind: 'foot', scrutiny: .7,
    scrutinyAnnounced: true, lastStepTick: s.tick, message: 'Transient scrutiny', messageUntil: 35 });
  hooks(s).capture();
  return s;
}

test('pre-NO SCRIPT version-one saves load with empty incident history', () => {
  const s = createGame(WORLD, 6870);
  const raw = edit(serializeSave(s), save => { delete save.checkpoint.noScript; });
  assert.equal(decodeSave(raw, WORLD).checkpoint.noScript, undefined);
  const restored = restoreSave(raw, WORLD);
  assert.equal(restored.noScript?.active, null);
  assert.equal(restored.noScript?.serial, 0);
  assert.deepEqual(restored.noScript?.history, []);
  assert.equal(restored.player.cash, s.checkpoint.cash);
});

test('active checkpoints retain depleted goods and both injuries, releasing a saved hostage safely', () => {
  const s = incidentState(), adult = s.peds[0], item = venue.loot[0], h = hooks(s);
  Object.assign(s.player, item.interaction);
  assert.equal(interactNoScript(s, WORLD, h), true);
  assert.equal(s.noScript!.active!.carried, item.value);
  adult.health = 23; s.player.health = 19;
  s.noScript!.active!.hostage = { actorId: adult.id, phase: 'held', since: s.time, playerHealth: 19, actorHealth: 23 };
  s.noScript!.records[venue.id].actors[0].behavior = 'held';
  h.capture();
  const restored = restoreSave(serializeSave(s), WORLD), active = restored.noScript!.active!;
  assert.equal(restored.player.health, 19, 'loading an active scene does not grant the normal recovery health floor');
  assert.equal(active.hostage, null);
  assert.equal(active.carried, item.value);
  assert.equal(restored.noScript!.records[venue.id].items[item.id], 'taken');
  assert.equal(restored.noScript!.records[venue.id].actors[0].health, 23);
  assert.equal(restored.noScript!.records[venue.id].actors[0].behavior, 'released');
  assert.equal(restored.player.cash, 235, 'carried goods are not cash before escape');
});

test('one physical collection and escape pays once through callback re-entry and repeated reloads', () => {
  let s = incidentState(); const item = venue.loot[0], h = hooks(s);
  Object.assign(s.player, item.interaction); interactNoScript(s, WORLD, h);
  assert.equal(s.noScript!.active!.carried, item.value);
  Object.assign(s.player, { x: venue.center.x + 46, z: venue.center.z });
  let settledInsideCapture = '';
  const capture = h.capture;
  h.capture = () => {
    capture();
    if (!s.noScript!.active) {
      interruptNoScript(s, 'escaped', h);
      settledInsideCapture = serializeSave(s);
    }
  };
  stepNoScript(s, EMPTY_INPUT, .01, WORLD, h);
  s.time += 3.1; s.tick += 186;
  stepNoScript(s, EMPTY_INPUT, .01, WORLD, h);
  assert.equal(s.noScript!.active, null);
  assert.equal(s.player.cash, 235 + item.value);
  assert.ok(settledInsideCapture);
  for (let reload = 0; reload < 3; reload++) {
    s = restoreSave(reload ? serializeSave(s) : settledInsideCapture, WORLD);
    interruptNoScript(s, 'escaped', hooks(s));
    assert.equal(s.player.cash, 235 + item.value);
    assert.equal(s.noScript!.history.length, 1);
    assert.equal(s.noScript!.history[0].value, item.value);
    assert.equal(s.noScript!.records[venue.id].items[item.id], 'taken');
  }
});

test('restored police knowledge keeps old known cars and the latest sighting without restoring an observer', () => {
  const s = evidenceState(), saved = structuredClone(s.noScript!.active!.evidence!);
  assert.equal(saved.identity!.vehicles.length, POLICE_IDENTIFICATION.maxKnownVehicles);
  assert.equal(saved.identity!.knownVehicleIds.length, 10);
  const raw = serializeSave(s);
  s.wanted.identity!.knownVehicleIds.push('later-unrelated-car');
  assert.equal(saved.identity!.knownVehicleIds.length, s.noScript!.active!.evidence!.identity!.knownVehicleIds.length,
    'live sightings do not mutate a previously captured incident');
  const restored = restoreSave(raw, WORLD);
  const identity = restored.wanted.identity!;
  assert.equal(restored.wanted.tier, 4);
  assert.deepEqual(restored.wanted.lastKnown, saved.lastKnown);
  assert.equal(restored.wanted.reportedAt, saved.observedAt);
  assert.equal(restored.wanted.sightedAt, undefined, 'historical evidence does not fabricate a live sighting');
  assert.equal(restored.wanted.firedOnPeople, true);
  assert.deepEqual(identity.knownVehicleIds, saved.identity!.knownVehicleIds);
  assert.deepEqual(identity.lastConfirmed, saved.identity!.lastConfirmed);
  assert.equal(identity.observerId, null); assert.equal(identity.scrutiny, 0);
  assert.equal(identity.message, ''); assert.equal(restored.wanted.hunt, undefined);
  restored.player.vehicleId = 'starter';
  assert.equal(policeIdentifies(restored), false, 'the new unobserved car is not silently identified during load');
  restored.player.vehicleId = 'seen-0';
  assert.equal(policeIdentifies(restored), true, 'recognition outlives eviction from the recent descriptions');
});

test('a cleared pursuit stays cleared when an old alarm is reconstructed', () => {
  const s = evidenceState();
  s.wanted.phase = 'clear'; s.wanted.tier = 0; hooks(s).capture();
  assert.equal(s.noScript!.active!.evidence!.tier, 0);
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.equal(restored.wanted.phase, 'clear');
  assert.equal(restored.wanted.identity, undefined);
  assert.equal(restored.wanted.firedOnPeople, undefined);
});

test('witness travel and phone arrival survive serialization without gaining elapsed call time', () => {
  const s = incidentState(), active = s.noScript!.active!;
  active.witnessCall = { actorId: venue.occupants[1].id, phone: { ...venue.escape }, arrivedAt: -1 };
  hooks(s).capture();
  let restored = restoreSave(serializeSave(s), WORLD);
  assert.deepEqual(restored.noScript!.active!.witnessCall, active.witnessCall);
  restored.time += 2;
  restored.noScript!.active!.witnessCall!.arrivedAt = restored.time;
  hooks(restored).capture();
  const arrivedAt = restored.time;
  restored = restoreSave(serializeSave(restored), WORLD);
  assert.equal(restored.noScript!.active!.witnessCall!.arrivedAt, arrivedAt);
  assert.equal(restored.time - arrivedAt, 0);
});

test('malformed active saves cannot add loot, replay a receipt, fabricate a witness, or expand police recognition', () => {
  const raw = serializeSave(evidenceState());
  decodeSave(raw, WORLD);
  const changes: ((save: any) => void)[] = [
    save => { save.checkpoint.noScript.active.carried = 900; save.checkpoint.noScript.active.carriers.mara = 900; },
    save => { const n = save.checkpoint.noScript; n.history.push({ id: n.active.id, venueId: venue.id, outcome: 'escaped', value: 0, at: 20 }); },
    save => { save.checkpoint.noScript.records[venue.id].actors[0].id = 'incident-fake-adult'; },
    save => { save.checkpoint.noScript.active.witnessCall = { actorId: 'incident-fake-adult', phone: venue.escape, arrivedAt: -1 }; },
    save => { save.checkpoint.noScript.active.witnessCall = { actorId: venue.occupants[1].id, phone: venue.escape, arrivedAt: 19 }; },
    save => { save.checkpoint.noScript.active.evidence.identity.vehicles[0].modelId = 'unknown-car'; },
    save => { save.checkpoint.noScript.active.evidence.identity.vehicles[0].body = 'tank'; },
    save => { save.checkpoint.noScript.active.evidence.identity.vehicles[0].color = 0x1000000; },
    save => { save.checkpoint.noScript.active.evidence.identity.knownVehicleIds = Array.from({ length: 257 }, (_, i) => `known-${i}`); },
    save => { save.checkpoint.noScript.active.evidence.identity.recognitionSaturated = true; },
    save => { save.checkpoint.noScript.active.evidence.identity.observerId = 'injected-observer'; },
  ];
  for (const change of changes) assert.throws(() => decodeSave(edit(raw, change), WORLD), SaveValidationError);
  const plannedRival = edit(raw, save => {
    const gangId = Object.keys(save.rivals.crews)[0], site = rivalMeeting(gangId)!;
    save.rivals.serial = 1;
    save.rivals.operation = { id: 1, gangId, captainId: save.rivals.crews[gangId].captain.id,
      district: site.district, meeting: { ...site.at }, phase: 'marked', startedAt: 20,
      reported: false, secured: false, handoff: 'sell', sceneId: null };
  });
  assert.doesNotThrow(() => decodeSave(plannedRival, WORLD), 'a marked future rival operation may coexist');
  assert.throws(() => decodeSave(edit(plannedRival, save => {
    save.rivals.operation.phase = 'carried'; save.rivals.operation.secured = true;
  }), WORLD), /NO SCRIPT incident overlaps/, 'a carried rival ledger already owns the encounter');
});
