import test from 'node:test';
import assert from 'node:assert/strict';
import { OPEN_FILE, OPEN_FILE_DEAL } from '../game/open-file';
import type { OpenFileProgress, OpenFileTransfer } from '../game/open-file-types';
import { createOpenFile, OPEN_FILE_INVESTIGATOR_ID, openFileTransferSite, recordOpenFileReport, snapshotOpenFile, stepOpenFile } from '../game/core/open-file';
import { createActor } from '../game/core/actors';
import { createPoliceIdentification } from '../game/core/police-identification';
import { readOpenFile } from '../game/core/open-file-save';
import { prepareNoScript, stepNoScript, type NoScriptHooks } from '../game/core/no-script';
import { NO_SCRIPT_VENUES } from '../game/no-script';
import { captureCheckpoint, createGame, EMPTY_INPUT, openFileOrder, resetCheckpoint } from '../game/core/simulation';
import { decodeSave, restoreSave, serializeSave } from '../game/core/save';
import { vehicleDefinition } from '../game/vehicle-catalog';
import { WORLD } from '../game/world';

const TIME = 100;
const fail = (message: string): never => { throw new Error(message); };
const read = (value: unknown) => readOpenFile(value, TIME, WORLD, fail);

/** This is the description a delayed caller saw. The current player and their
 * replacement vehicle do not participate in reconstructing it. */
function progress(): OpenFileProgress {
  const model = vehicleDefinition('crown-regent')!;
  const car = { kind: 'vehicle' as const, vehicleId: 'reported-sedan', modelId: model.id,
    name: model.name, body: model.visual.body, color: 0x514b62, open: false };
  return { version: 1, seed: 9127, serial: 1, revision: 3, tracked: null, graceSeconds: 0,
    archive: [], operation: null,
    active: { id: 1, investigator: 'nora-vale', openedAt: 20, origin: { x: -310, z: 40 },
      district: 'breakwater', phase: 'open', quietSeconds: 10, renewed: false, contactUnavailable: false,
      people: [], vehicles: [car], receiptSerial: 1,
      receipts: [{ id: 1, kind: 'robbery', source: 'witness', tier: 2,
        observation: { subject: { ...car }, at: { x: -310, z: 40 }, observedAt: 12 } }] } };
}

function transfer(data: OpenFileProgress): OpenFileTransfer {
  const site = openFileTransferSite(data.active!.origin, WORLD);
  assert.ok(site, 'the reported Breakwater address has a physically valid transfer');
  return { ...site, caseId: data.active!.id, phase: 'marked', retrySeconds: 0 };
}

test('missing OPEN FILE is a valid legacy save; a present damaged record is never discarded', () => {
  assert.equal(read(undefined), undefined);
  for (const invalid of [null, [], {}, 'none', 0]) assert.throws(() => read(invalid), /OPEN FILE/);
  const s = createGame(WORLD, 9127);
  const old = JSON.parse(serializeSave(s)); delete old.openFile;
  assert.equal(decodeSave(JSON.stringify(old), WORLD).openFile, undefined);
  const restored = restoreSave(JSON.stringify(old), WORLD);
  assert.equal(restored.openFile.active, null);
  assert.deepEqual(restored.openFile.archive, []);
  assert.equal(restored.openFile.serial, 0);
});

test('the saved description keeps its actual subject, age and location without mutable aliases', () => {
  const original = progress(), parsed = read(original)!;
  assert.deepEqual(parsed, original);
  assert.deepEqual(parsed.active!.people, [], 'a vehicle report does not identify its driver');
  assert.equal(parsed.active!.receipts[0].observation.observedAt, 12, 'the report does not become a fresh sighting');
  original.active!.vehicles[0].color = 0xffffff;
  original.active!.receipts[0].observation.at.x = 100;
  const seen = original.active!.receipts[0].observation.subject;
  if (seen.kind === 'vehicle') seen.color = 0xffffff;
  assert.equal(parsed.active!.vehicles[0].color, 0x514b62);
  assert.equal(parsed.active!.receipts[0].observation.at.x, -310);
  assert.equal(parsed.active!.receipts[0].observation.subject.kind, 'vehicle');
  assert.notEqual(parsed.active, original.active);
});

test('late reports remain legitimate without reordering history into invented sighting times', () => {
  const data = progress(), active = data.active!;
  active.people.push('kian'); active.receiptSerial = 2;
  active.receipts.push({ id: 2, kind: 'gunfire', source: 'police', tier: 3,
    observation: { subject: { kind: 'person', protagonist: 'kian' }, at: { x: -305, z: 40 }, observedAt: 8 } });
  const parsed = read(data)!;
  assert.deepEqual(parsed.active!.people, ['kian']);
  assert.deepEqual(parsed.active!.receipts.map(receipt => receipt.observation.observedAt), [12, 8]);
  assert.equal(parsed.active!.people.includes('mara'), false, 'an observed partner does not expose the other lead');
});

test('invalid identities, observation knowledge, positions and clocks reject the entire import', () => {
  const edits: Array<(data: any) => void> = [
    data => { data.version = 2; },
    data => { data.runtime = { recognitionSeconds: 4 }; },
    data => { data.seed = -1; },
    data => { data.serial = 0; },
    data => { data.revision = Infinity; },
    data => { data.active.investigator = 'imaginary-investigator'; },
    data => { data.active.district = 'crown-hill'; },
    data => { data.active.origin.x = WORLD.bounds.maxX + 1; },
    data => { data.active.origin.extra = true; },
    data => { data.active.openedAt = TIME + 1; },
    data => { data.active.quietSeconds = -1; },
    data => { data.active.quietSeconds = OPEN_FILE.quietSeconds + 1; },
    data => { data.graceSeconds = OPEN_FILE.graceSeconds + 1; },
    data => { data.active.renewed = 'false'; },
    data => { data.active.contactUnavailable = 0; },
    data => { data.active.people = ['unseen-person']; },
    data => { data.active.vehicles[0].modelId = 'invented-model'; },
    data => { data.active.vehicles[0].body = 'motorcycle'; },
    data => { data.active.vehicles[0].name = 'Invented sedan'; },
    data => { data.active.vehicles[0].color = 0x1000000; },
    data => { data.active.vehicles[0].open = true; },
    data => { data.active.vehicles[0].vehicleId = '../unknown'; },
    data => { data.active.receipts[0].tier = 1; },
    data => { data.active.receipts[0].source = 'omniscient'; },
    data => { data.active.receipts[0].kind = 'murder'; },
    data => { data.active.receipts[0].observation.observedAt = TIME + 1; },
    data => { data.active.receipts[0].observation.at.z = NaN; },
    data => { data.active.receipts[0].observation.subject.kind = 'unknown'; },
    data => { data.active.receipts[0].observation.subject = { kind: 'person', protagonist: 'mara' }; },
    data => { data.active.receipts[0].observation.observerId = 'instant-live-sight'; },
  ];
  for (let index = 0; index < edits.length; index++) {
    const data = progress(); edits[index](data);
    assert.throws(() => read(data), /OPEN FILE/, `malformed evidence edit ${index}`);
  }
});

test('bounded identity and receipt lists cannot expand recognition or replay serials', () => {
  const edits: Array<(data: any) => void> = [
    data => { data.active.people = ['mara', 'mara']; },
    data => { data.active.vehicles.push(structuredClone(data.active.vehicles[0])); },
    data => { data.active.vehicles = Array.from({ length: OPEN_FILE.vehicles + 1 }, (_, index) =>
      ({ ...data.active.vehicles[0], vehicleId: `reported-${index}` })); },
    data => { data.active.receipts = []; },
    data => { data.active.receipts.push(structuredClone(data.active.receipts[0])); },
    data => { data.active.receiptSerial = 2; },
    data => { data.active.receipts[0].id = 2; },
    data => { data.active.receiptSerial = OPEN_FILE.receipts + 1;
      data.active.receipts = Array.from({ length: OPEN_FILE.receipts + 1 }, (_, index) => ({ ...structuredClone(data.active.receipts[0]),
        id: index + 1, observation: { ...structuredClone(data.active.receipts[0].observation), observedAt: index + 1 } })); },
    data => { data.active.receiptSerial = 2;
      data.active.receipts.push({ ...structuredClone(data.active.receipts[0]), id: 2 }); },
  ];
  for (let index = 0; index < edits.length; index++) {
    const data = progress(); edits[index](data);
    assert.throws(() => read(data), /OPEN FILE/, `invalid list edit ${index}`);
  }
});

test('an interrupted transfer serializes as a physical lead, never as secured evidence or a live observer', () => {
  for (const phase of ['marked', 'tailing', 'handoff', 'carried'] as const) {
    const data = progress(); data.operation = transfer(data); data.tracked = 'transfer';
    const state = createOpenFile(data.seed, data);
    state.operation!.phase = phase;
    Object.assign(state.runtime, { carId: 'open-file-live-car', observerId: 'live-officer', recognitionSeconds: 3,
      lastSeen: { x: -310, z: 40 }, started: true });
    const saved = snapshotOpenFile(state), parsed = read(saved)!;
    assert.equal(saved.operation!.phase, 'marked', phase);
    assert.equal('runtime' in saved, false, phase);
    assert.equal(parsed.operation!.phase, 'marked', phase);
    assert.equal(parsed.active!.phase, 'open', phase);
    assert.equal(parsed.archive.length, 0, 'an unresolved escape never earns a terminal receipt');
    assert.equal(state.operation!.phase, phase, 'snapshotting must not change the ongoing operation');
    assert.equal(state.runtime.carId, 'open-file-live-car');
  }
});

test('transfer imports require the actual owning case and its canonical safe street geometry', () => {
  const data = progress(); data.operation = transfer(data); data.tracked = 'transfer';
  assert.deepEqual(read(data)!.operation, data.operation);
  const edits: Array<(saved: any) => void> = [
    saved => { saved.operation.caseId = 2; },
    saved => { saved.operation.phase = 'carried'; },
    saved => { saved.operation.carId = 'unowned-scene-car'; },
    saved => { saved.operation.start.x += 1; },
    saved => { saved.operation.packet.z += 1; },
    saved => { saved.operation.heading += .1; },
    saved => { saved.operation.direction *= -1; },
    saved => { saved.operation.retrySeconds = OPEN_FILE.retrySeconds + 1; },
    saved => { saved.active = null; },
    saved => { saved.operation = null; },
  ];
  for (let index = 0; index < edits.length; index++) {
    const altered = structuredClone(data); edits[index](altered);
    assert.throws(() => read(altered), /OPEN FILE/, `invalid transfer edit ${index}`);
  }
  const interrupted = structuredClone(data); interrupted.active!.phase = 'pending';
  assert.equal(read(interrupted)!.operation!.phase, 'marked', 'a new genuine report suspends the existing lead without deleting it');
});

test('settlement receipts are singular, chronological and consistent with an informant choice', () => {
  const data = progress();
  data.archive = [{ ...structuredClone(data.active!), outcome: 'informed', closedAt: 80, gangId: 'hookline' }];
  data.active = null; data.graceSeconds = OPEN_FILE.graceSeconds;
  assert.deepEqual(read(data), data);
  const edits: Array<(saved: any) => void> = [
    saved => { saved.archive[0].gangId = null; },
    saved => { saved.archive[0].gangId = 'nonexistent-crew'; },
    saved => { saved.archive[0].outcome = 'intercepted'; },
    saved => { saved.archive[0].closedAt = 19; },
    saved => { saved.archive[0].closedAt = TIME + 1; },
    saved => { saved.archive[0].phase = 'pending'; },
    saved => { saved.archive.push(structuredClone(saved.archive[0])); },
    saved => { saved.active = progress().active; },
    saved => { saved.tracked = 'deal'; },
    saved => { saved.archive = Array.from({ length: OPEN_FILE.archive + 1 }, () => structuredClone(saved.archive[0])); },
  ];
  for (let index = 0; index < edits.length; index++) {
    const altered = structuredClone(data); edits[index](altered);
    assert.throws(() => read(altered), /OPEN FILE/, `invalid terminal receipt edit ${index}`);
  }
});

test('cases survive campaign save and retry; a pending load restores only acquired police evidence', () => {
  const s = createGame(WORLD, 9127); s.time = TIME; s.city.freeRoam = true;
  s.openFile = createOpenFile(s.seed, progress());
  s.openFile.active!.contactUnavailable = true;
  const file = s.openFile.active!, older = { ...file.vehicles[0], vehicleId: 'older-reported-car' };
  file.vehicles.unshift(older); file.receipts[0].id = 2; file.receiptSerial = 2;
  file.receipts.unshift({ id: 1, kind: 'robbery', source: 'witness', tier: 2,
    observation: { subject: { ...older }, at: { x: -315, z: 40 }, observedAt: 8 } });
  captureCheckpoint(s, WORLD);
  const cash = s.player.cash;
  const restored = restoreSave(serializeSave(s), WORLD);
  assert.deepEqual(snapshotOpenFile(restored.openFile), snapshotOpenFile(s.openFile));
  resetCheckpoint(restored, WORLD);
  assert.equal(restored.openFile.active!.id, 1, 'an ordinary mission retry retains the investigation');
  assert.equal(restored.openFile.active!.contactUnavailable, true, 'a missing liaison does not resurrect on retry');
  assert.equal(restored.player.cash, cash, 'case persistence creates no payout');

  s.openFile.active!.phase = 'pending'; s.openFile.active!.quietSeconds = 0;
  const pending = restoreSave(serializeSave(s), WORLD);
  assert.equal(pending.openFile.active!.phase, 'pending');
  assert.notEqual(pending.wanted.phase, 'clear', 'loading cannot turn an unresolved pursuit into a successful escape');
  assert.deepEqual(pending.wanted.lastKnown, { x: -310, z: 40 });
  assert.deepEqual([...pending.wanted.identity!.knownVehicleIds].sort(), ['older-reported-car', 'reported-sedan'],
    'loading cannot forget an older identified getaway vehicle');
  assert.equal(pending.wanted.identity!.lastConfirmed.observedAt, 12);
  assert.equal(pending.wanted.identity!.observerId, null);
  assert.equal(pending.wanted.identity!.scrutiny, 0);
  assert.equal(pending.wanted.sightedAt, undefined);
  assert.deepEqual(pending.openFile.active!.people, [], 'the current protagonist is still unidentified by the vehicle report');
});

test('the physical informant bargain spends real intelligence once across save, reload and retry', () => {
  let state = createGame(WORLD, 9127); state.time = TIME; state.city.freeRoam = true;
  for (const car of state.vehicles) if (car.driver === 'player') car.driver = null;
  Object.assign(state.player, OPEN_FILE_DEAL.at, { vehicleId: null });
  state.openFile = createOpenFile(state.seed, progress());
  state.peds.push(createActor(OPEN_FILE_INVESTIGATOR_ID + state.openFile.active!.id, 'incident-local', OPEN_FILE_DEAL.at, 0));
  const crew = state.rivals.crews.hookline;
  crew.captain.discovered = true; crew.intel = OPEN_FILE.informIntel;
  captureCheckpoint(state, WORLD);
  const power = crew.power, grudge = crew.captain.grudge, cash = state.player.cash;
  assert.equal(openFileOrder(state, WORLD, 'inform', 'hookline').ok, true);
  assert.equal(state.openFile.active, null);
  assert.equal(state.openFile.archive[0].outcome, 'informed');
  assert.equal(state.openFile.archive[0].gangId, 'hookline');
  assert.equal(crew.intel, 0);
  assert.equal(crew.power, power - OPEN_FILE.informPower);
  assert.equal(crew.captain.grudge, grudge + OPEN_FILE.informGrudge);
  const rivalSerial = state.rivals.serial;
  for (let attempt = 0; attempt < 3; attempt++) {
    state = restoreSave(serializeSave(state), WORLD);
    resetCheckpoint(state, WORLD);
    assert.equal(openFileOrder(state, WORLD, 'inform', 'hookline').ok, false);
    assert.equal(state.openFile.archive.length, 1, 'there is only one terminal bargain receipt');
    assert.equal(state.rivals.crews.hookline.intel, 0, 'retry never restores spent information');
    assert.equal(state.rivals.crews.hookline.captain.grudge, grudge + OPEN_FILE.informGrudge);
    assert.equal(state.rivals.serial, rivalSerial, 'retry cannot repeat the rival consequence');
    assert.equal(state.player.cash, cash, 'the deal neither pays cash nor bills the retry');
  }
});

test('saving during the one real follow-up preserves its actual report and cannot buy a free escape', () => {
  const state = createGame(WORLD, 9127); state.time = TIME; state.city.freeRoam = true;
  const patrol = structuredClone(state.vehicles[0]);
  Object.assign(state.player, { x: -310, z: 40, vehicleId: null });
  Object.assign(patrol, { id: 'case-patrol', role: 'police', driver: 'police',
    x: state.player.x, z: state.player.z + 12, heading: 0, health: 100, policeCrew: undefined });
  state.vehicles = [patrol]; state.peds = []; state.crowd = [];
  const saved = progress(), file = saved.active!;
  file.people = ['mara']; file.vehicles = [];
  file.receipts[0].observation.subject = { kind: 'person', protagonist: 'mara' };
  state.openFile = createOpenFile(state.seed, saved);
  state.time += OPEN_FILE.recognitionSeconds + .1;
  let reports = 0;
  stepOpenFile(state, OPEN_FILE.recognitionSeconds + .1, { ...WORLD, obstacles: [], streetFixtures: false }, {
    capture: () => captureCheckpoint(state, WORLD), emit: () => {}, spawn: () => undefined,
    reportCrime: (tier, at, suspect) => {
      reports++;
      Object.assign(state.wanted, { phase: 'alert', tier, lastKnown: { ...at }, reportedAt: suspect!.observedAt });
      state.wanted.identity = createPoliceIdentification(suspect!, 'witness');
    },
  });
  assert.equal(reports, 1, 'sustained real patrol sight starts the follow-up');
  const actual = structuredClone(state.openFile.active!.receipts.at(-1)!);
  assert.equal(state.openFile.active!.phase, 'pending');
  assert.equal(state.openFile.active!.renewed, true);
  assert.equal(state.openFile.active!.quietSeconds, 10, 'recognition does not reset already earned quiet time');
  assert.equal(actual.source, 'police');
  assert.equal(actual.observation.observedAt, state.time);
  assert.deepEqual(actual.observation.subject, { kind: 'person', protagonist: 'mara' });
  const restored = restoreSave(serializeSave(state), WORLD);
  assert.equal(restored.openFile.active!.phase, 'pending');
  assert.equal(restored.openFile.active!.renewed, true);
  assert.notEqual(restored.wanted.phase, 'clear', 'reload cannot spend the one follow-up and erase its chase');
  assert.deepEqual(restored.wanted.identity!.lastConfirmed, actual.observation);
  assert.equal(restored.wanted.identity!.observerId, null, 'a saved report does not grant a live observer');
  assert.equal(restored.wanted.identity!.scrutiny, 0);
  assert.equal(restored.wanted.sightedAt, undefined);
  assert.deepEqual(restored.openFile.active!.origin, file.origin, 'the original crime remains the case origin');
  resetCheckpoint(restored, WORLD);
  assert.notEqual(restored.wanted.phase, 'clear');
  assert.deepEqual(restored.openFile.active!.receipts.at(-1), actual);
  assert.equal(restored.openFile.active!.receiptSerial, 2, 'retry cannot create a second recognition receipt');
});

test('a restored original shop pursuit is acknowledged once, including an escape saved before departure', () => {
  for (const escapedBeforeSave of [false, true]) {
    let state = createGame(WORLD, 9127); state.time = TIME; state.city.freeRoam = true;
    const venue = NO_SCRIPT_VENUES[0];
    for (const car of state.vehicles) if (car.driver === 'player') car.driver = null;
    Object.assign(state.player, venue.loot[1].interaction, { vehicleId: null });
    state.peds = []; state.combat.equipped = 'sidearm';
    const hooks: NoScriptHooks = {
      capture: () => captureCheckpoint(state, WORLD), emit: () => {},
      reportCrime: (tier, at, observedAt, armed) => {
        const suspect = { subject: { kind: 'person' as const, protagonist: state.protagonists.active },
          at: { ...venue.center }, observedAt };
        Object.assign(state.wanted, { phase: 'alert', tier, lastKnown: { ...at }, reportedAt: observedAt, firedOnPeople: armed });
        state.wanted.identity = createPoliceIdentification(suspect, 'witness');
        recordOpenFileReport(state, { kind: 'robbery', tier, at, suspect }, 'witness');
      },
    };
    prepareNoScript(state, { ...EMPTY_INPUT, command: true }, .1, WORLD, hooks);
    assert.ok(state.noScript!.active, 'a physical demand starts the shop encounter');
    state.noScript!.active!.report = 'reported'; state.noScript!.active!.reportAt = state.time;
    hooks.reportCrime(2, venue.reportPosition, state.time, false);
    assert.equal(state.openFile.active!.phase, 'pending');
    if (escapedBeforeSave) {
      state.wanted.phase = 'clear'; state.wanted.tier = 0; state.wanted.identity = undefined;
    }
    hooks.capture();
    state = restoreSave(serializeSave(state), WORLD);
    assert.equal(state.openFile.active!.phase, escapedBeforeSave ? 'open' : 'pending');
    assert.equal(state.openFile.runtime.resumePending, false, 'the restored shop receipt already accounts for its report');
    assert.equal(state.wanted.phase === 'clear', escapedBeforeSave,
      'loading preserves whether the original pursuit was already escaped');
    assert.equal(state.openFile.active!.receiptSerial, 1, 'restoration does not make the original call new evidence');

    state.wanted.phase = 'clear'; state.wanted.tier = 0; state.wanted.identity = undefined;
    Object.assign(state.player, { x: venue.center.x + 46, z: venue.center.z });
    stepNoScript(state, EMPTY_INPUT, .1, WORLD, hooks);
    state.time += 1.1;
    stepNoScript(state, EMPTY_INPUT, .1, WORLD, hooks);
    assert.equal(state.noScript!.active, null, 'physical departure settles the original shop encounter');
    stepOpenFile(state, .1, WORLD, {
      capture: hooks.capture, emit: () => {}, spawn: () => undefined,
      reportCrime: () => assert.fail('the same original pursuit must not replay after genuine escape and departure'),
    });
    assert.equal(state.openFile.active!.phase, 'open');
    assert.equal(state.openFile.active!.renewed, false, 'the distinct future recognition remains available');
    assert.equal(state.wanted.phase, 'clear');
    assert.equal(state.openFile.active!.receiptSerial, 1);
  }
});
