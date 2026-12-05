import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame, captureCheckpoint } from '../game/core/simulation';
import { decodeSave, restoreSave, serializeSave } from '../game/core/save';
import { freshPartner } from '../game/core/partner';
import { stormReviewState } from '../scripts/regional-review/act-vi-state';
import { WORLD } from '../game/world';
import {
  ARCHIVE_MAX_FILE_BYTES, ARCHIVE_SLOT_IDS, activateArchive, captureArchive, decodeArchive,
  deleteArchiveSlot, encodeArchive, listArchive, readArchiveSlot, readRecoveryArchive,
  renameArchiveSlot, saveArchiveSlot, summarizeArchive, type ArchiveBundle,
} from '../game/save-archive';
import {
  ARCHIVE_PROFILE_PREFIXES, ARCHIVE_SELECTION_KEY, ARCHIVE_SELECTION_RECOVERY_KEY,
  CITY_SAVE_PREFIX, SAVE_PREFIX, applyLegacyShiftMigration, campaignPrefix, commitFerryRoute,
  completedEndings, finishFerryEnding, getArchiveSelectionToken, getCurrentArchivePrefix,
  getPreviousArchivePrefix, leaveFerrySandbox, loadCurrentShift, loadFerryArrival,
  openFerrySandbox, readArchiveSelection, saveFinaleChange, selectCurrentShift,
  storeCheckpoint, storeFerrySnapshot, type SaveStorage,
} from '../game/storage';

class MemoryStorage implements SaveStorage {
  values = new Map<string, string>();
  writes: string[] = [];
  failAt = Infinity;
  afterWrite?: (key: string, value: string) => void;
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) {
    this.writes.push(key);
    if (this.writes.length === this.failAt) throw new Error('Quota exceeded');
    this.values.set(key, value);
    this.afterWrite?.(key, value);
  }
  removeItem(key: string) { this.values.delete(key); }
  copy() { const result = new MemoryStorage(); result.values = new Map(this.values); return result; }
}

const DATE = 1_791_734_400_000;
const rawCampaigns = new Map<number, string>();
function ordinary(seed = 2901, name = 'Harbor shift'): ArchiveBundle {
  let campaign = rawCampaigns.get(seed);
  if (!campaign) {
    const state = createGame(WORLD, seed);
    state.time = 1234.5; state.player.cash = seed % 500;
    captureCheckpoint(state, WORLD);
    campaign = serializeSave(state); rawCampaigns.set(seed, campaign);
  }
  return { format: 'rising-tides-campaign', version: 1, name, savedAt: DATE,
    campaign, ferry: null, freeRoam: null, activeMode: 'campaign', endings: [] };
}
const profileBytes = (storage: MemoryStorage, prefix: string) =>
  [...storage.values].filter(([key]) => key.startsWith(prefix)).sort(([a], [b]) => a.localeCompare(b));
function changeSave(raw: string, change: (value: any) => void): string {
  const value = JSON.parse(raw); change(value); return JSON.stringify(value);
}

/** Construct actual storage records through the same ferry/ending APIs used by the game. */
function ferryFamily() {
  const storage = new MemoryStorage(), arrival = stormReviewState(true, false, true, 'window');
  const regional = arrival.regional!, storm = regional.storm!;
  storm.beat = 'terminal'; storm.sealed = true;
  regional.tenants = 'quiet'; regional.act!.denny = 'accepted'; regional.act!.bairdPublic = true;
  captureCheckpoint(arrival, WORLD);
  storeFerrySnapshot(storage, arrival, WORLD, SAVE_PREFIX);
  saveFinaleChange(storage, arrival, WORLD, SAVE_PREFIX);
  const city = commitFerryRoute(storage, WORLD, storm.id, 'city', SAVE_PREFIX);
  city.time = 100;
  Object.assign(city.regional!.finale!, { beat: 'bAide', papers: 'cross', booking: 'declined' });
  finishFerryEnding(storage, city, WORLD, SAVE_PREFIX);
  const books = commitFerryRoute(storage, WORLD, storm.id, 'books', SAVE_PREFIX);
  books.time = 200;
  Object.assign(books.regional!.finale!, {
    beat: 'aLawyer', papers: 'counsel', first: 'staff', delivered: ['staff', 'equipment'], authorized: true,
  });
  finishFerryEnding(storage, books, WORLD, SAVE_PREFIX);
  const free = openFerrySandbox(storage, WORLD, storm.id, SAVE_PREFIX);
  free.state.time = 333.25; free.state.player.cash = 473;
  saveFinaleChange(storage, free.state, WORLD, free.prefix);
  return { storage, id: storm.id, prefix: free.prefix,
    bundle: captureArchive(storage, WORLD, free.prefix, 'Both December endings', DATE) };
}

test('portable archives retain the immutable ferry, both earned endings, and independent free roam', () => {
  const family = ferryFamily(), sourceBytes = new Map(family.storage.values);
  const imported = decodeArchive(encodeArchive(family.bundle), WORLD);
  assert.deepEqual(imported, family.bundle);
  assert.equal(imported.ferry, family.storage.getItem(SAVE_PREFIX + 'ferry:' + family.id));
  assert.equal(imported.campaign, family.storage.getItem(SAVE_PREFIX + '0'));
  assert.equal(imported.freeRoam, family.storage.getItem(family.prefix + '0'));
  assert.deepEqual(imported.endings, ['books', 'city']);
  const target = new MemoryStorage();
  const saved = saveArchiveSlot(target, WORLD, 'slot-1', imported, null);
  const activated = activateArchive(target, WORLD, readArchiveSlot(target, WORLD, 'slot-1', saved.token), null);
  const base = campaignPrefix(activated.prefix), resumed = loadCurrentShift(target, WORLD);
  assert.equal(resumed.prefix, activated.prefix);
  assert.equal(resumed.state?.regional?.sandboxFerry, family.id);
  assert.equal(resumed.state?.player.cash, 473);
  assert.equal(resumed.state?.time, 333.25);
  assert.equal(resumed.state?.city.freeRoam, true);
  assert.deepEqual(completedEndings(target, family.id, base), ['books', 'city']);
  assert.equal(target.getItem(base + 'ferry:' + family.id), imported.ferry);
  assert.equal(loadFerryArrival(target, WORLD, family.id, base).regional?.storm?.beat, 'terminal');
  leaveFerrySandbox(target, activated.prefix);
  const december = loadCurrentShift(target, WORLD);
  assert.equal(december.prefix, base);
  assert.equal(december.state?.regional?.finale?.route, 'books');
  assert.equal(december.state?.regional?.finale?.credits, true);
  commitFerryRoute(target, WORLD, family.id, 'dawn', base);
  assert.equal(loadCurrentShift(target, WORLD).state?.regional?.finale?.route, 'dawn');
  assert.equal(target.getItem(base + 'ferry:' + family.id), imported.ferry, 'Replay preserves the decision snapshot');
  assert.equal(readArchiveSlot(target, WORLD, 'slot-1', saved.token).campaign, imported.campaign);
  assert.deepEqual(family.storage.values, sourceBytes, 'Export and activation leave the source browser untouched');
});

test('manual slots and protected safety slots are independent atomic records with useful previews', () => {
  const storage = new MemoryStorage(), bundle = ordinary();
  assert.deepEqual(listArchive(storage, WORLD).map(entry => entry.id), [...ARCHIVE_SLOT_IDS]);
  assert.ok(listArchive(storage, WORLD).every(entry => entry.status === 'empty'));
  for (const id of ['slot-1', 'before-load', 'before-new'] as const) {
    const before = storage.writes.length;
    const saved = saveArchiveSlot(storage, WORLD, id, bundle, null);
    assert.equal(storage.writes.length - before, 1, 'Each slot publishes one complete record');
    assert.equal(saved.status, 'ready');
    assert.equal(saved.summary?.cash, 401); assert.equal(saved.summary?.playTime, 1234.5);
    assert.equal(saved.summary?.protagonist, 'Mara'); assert.equal(saved.summary?.savedAt, DATE);
  }
  const token = listArchive(storage, WORLD)[0].token;
  const renamed = renameArchiveSlot(storage, WORLD, 'slot-1', 'Before the harbor delivery', token);
  assert.deepEqual(readArchiveSlot(storage, WORLD, 'slot-1', renamed.token), { ...bundle, name: renamed.name });
  assert.equal(readArchiveSlot(storage, WORLD, 'before-load').name, bundle.name);
  deleteArchiveSlot(storage, 'slot-1', renamed.token);
  assert.equal(listArchive(storage, WORLD)[0].status, 'empty');
  assert.equal(readArchiveSlot(storage, WORLD, 'before-new').campaign, bundle.campaign);
});

test('malformed imports fail before any archive slot or current campaign changes', () => {
  const good = ordinary(), storage = new MemoryStorage();
  storage.values.set(SAVE_PREFIX + '0', good.campaign);
  const invalid: [string, unknown][] = [
    ['null record', null], ['array record', []], ['foreign format', { ...good, format: 'someone-else' }],
    ['future version', { ...good, version: 2 }], ['unknown field', { ...good, screenshot: 'untrusted' }],
    ['missing field', { ...good, ferry: undefined }], ['empty name', { ...good, name: '' }],
    ['control character', { ...good, name: 'line\nbreak' }], ['oversize name', { ...good, name: 'x'.repeat(65) }],
    ['invalid date', { ...good, savedAt: -1 }], ['fractional date', { ...good, savedAt: .5 }],
    ['invalid save', { ...good, campaign: '{interrupted' }], ['invalid companion', { ...good, ferry: {} }],
    ['unknown mode', { ...good, activeMode: 'alternate' }], ['missing free roam', { ...good, activeMode: 'free-roam' }],
    ['duplicate ending', { ...good, endings: ['city', 'city'] }], ['unknown ending', { ...good, endings: ['secret'] }],
    ['ending without ferry', { ...good, endings: ['city'] }],
  ];
  const before = new Map(storage.values);
  for (const [label, value] of invalid) {
    assert.throws(() => decodeArchive(JSON.stringify(value), WORLD), label);
    assert.throws(() => activateArchive(storage, WORLD, value as ArchiveBundle, null), label);
  }
  assert.deepEqual(storage.values, before); assert.deepEqual(storage.writes, []);
  assert.throws(() => decodeArchive('not JSON', WORLD), /readable save file/);
  assert.throws(() => decodeArchive(' '.repeat(ARCHIVE_MAX_FILE_BYTES + 1), WORLD), /6 MB/);
  assert.throws(() => decodeArchive('"' + 'ø'.repeat(ARCHIVE_MAX_FILE_BYTES / 2) + '"', WORLD), /6 MB/,
    'The limit counts UTF-8 bytes, not only JavaScript characters');
});

test('ferry imports reject mismatched campaign, arrival, sandbox, chronology and earned records', () => {
  const { bundle } = ferryFamily();
  const invalid: [string, Partial<ArchiveBundle>][] = [
    ['missing immutable arrival', { ferry: null }],
    ['foreign arrival seed', { ferry: changeSave(bundle.ferry!, value => { value.seed++; }) }],
    ['foreign ferry identity', { ferry: changeSave(bundle.ferry!, value => { value.checkpoint.regional.storm.id = 'another-crossing'; }) }],
    ['arrival after campaign', { ferry: changeSave(bundle.ferry!, value => { value.time = 201; }) }],
    ['foreign sandbox seed', { freeRoam: changeSave(bundle.freeRoam!, value => { value.seed++; }) }],
    ['foreign sandbox identity', { freeRoam: changeSave(bundle.freeRoam!, value => { value.checkpoint.regional.sandboxFerry = 'another-crossing'; }) }],
    ['sandbox before arrival', { ferry: changeSave(bundle.ferry!, value => { value.time = 10; }),
      freeRoam: changeSave(bundle.freeRoam!, value => { value.time = 1; }) }],
    ['completed ending without its mark', { endings: ['city'] }],
    ['sandbox without earned endings', { endings: [] }],
    ['sandbox as main campaign', { campaign: bundle.freeRoam! }],
  ];
  for (const [label, patch] of invalid) assert.throws(() => decodeArchive(JSON.stringify({ ...bundle, ...patch }), WORLD), label);
});

test('unreadable archive slots keep their raw recovery bytes until explicitly deleted', () => {
  const storage = new MemoryStorage(), raw = '{unfinished original export';
  storage.values.set('low-water:archive:slot:slot-1', raw);
  const entry = listArchive(storage, WORLD)[0];
  assert.equal(entry.status, 'corrupt'); assert.equal(entry.token, raw); assert.ok(entry.error);
  assert.throws(() => saveArchiveSlot(storage, WORLD, 'slot-1', ordinary(), raw), /unreadable/);
  assert.throws(() => renameArchiveSlot(storage, WORLD, 'slot-1', 'Do not lose this', raw));
  assert.equal(listArchive(storage, WORLD)[0].token, raw);
  deleteArchiveSlot(storage, 'slot-1', raw);
  assert.equal(saveArchiveSlot(storage, WORLD, 'slot-1', ordinary(), null).status, 'ready');
});

test('slot reads, overwrite, rename and delete reject stale tokens without changing bytes', () => {
  const storage = new MemoryStorage(), initial = saveArchiveSlot(storage, WORLD, 'slot-2', ordinary(), null);
  const current = renameArchiveSlot(storage, WORLD, 'slot-2', 'A later name', initial.token);
  const before = new Map(storage.values), writes = storage.writes.length;
  for (const operation of [
    () => readArchiveSlot(storage, WORLD, 'slot-2', initial.token),
    () => saveArchiveSlot(storage, WORLD, 'slot-2', ordinary(2902), initial.token),
    () => renameArchiveSlot(storage, WORLD, 'slot-2', 'Stale rename', initial.token),
    () => deleteArchiveSlot(storage, 'slot-2', initial.token),
  ]) assert.throws(operation, /changed/);
  assert.deepEqual(storage.values, before); assert.equal(storage.writes.length, writes);
  assert.equal(readArchiveSlot(storage, WORLD, 'slot-2', current.token).name, 'A later name');
});

test('quota and failed read-back never report a slot as durably saved', () => {
  const storage = new MemoryStorage();
  const previous = saveArchiveSlot(storage, WORLD, 'slot-3', ordinary(), null);
  storage.failAt = storage.writes.length + 1;
  assert.throws(() => saveArchiveSlot(storage, WORLD, 'slot-3', ordinary(2902), previous.token), /Quota/);
  assert.equal(readArchiveSlot(storage, WORLD, 'slot-3', previous.token).campaign, ordinary().campaign);
  storage.failAt = Infinity;
  storage.afterWrite = (key, value) => storage.values.set(key, value + 'truncated');
  assert.throws(() => saveArchiveSlot(storage, WORLD, 'slot-4', ordinary(), null), /verified/);
  assert.equal(listArchive(storage, WORLD)[3].status, 'corrupt');
});

test('recovery chooses valid fallback bytes without hiding corrupt generations or adding later endings', () => {
  const family = ferryFamily(), earlier = ordinary(2903);
  leaveFerrySandbox(family.storage, family.prefix);
  family.storage.values.set(SAVE_PREFIX + '1', '{damaged first recovery');
  family.storage.values.set(SAVE_PREFIX + '2', earlier.campaign);
  const rows = readRecoveryArchive(family.storage, WORLD, SAVE_PREFIX);
  assert.deepEqual(rows.map(row => row.status), ['ready', 'corrupt', 'ready']);
  assert.equal(rows[1].token, '{damaged first recovery');
  assert.equal(rows[2].bundle?.campaign, earlier.campaign);
  assert.deepEqual(rows[2].bundle?.endings, []); assert.equal(rows[2].bundle?.ferry, null);
  assert.equal(rows[2].bundle?.freeRoam, null); assert.equal(rows[2].summary?.savedAt, 0);
  family.storage.values.set(SAVE_PREFIX + '0', '{damaged primary');
  assert.equal(captureArchive(family.storage, WORLD, SAVE_PREFIX, 'Recovered', DATE).campaign, earlier.campaign);
  family.storage.values.set(SAVE_PREFIX + '2', '{damaged last recovery');
  const corrupt = readRecoveryArchive(family.storage, WORLD, SAVE_PREFIX);
  assert.ok(corrupt.every(row => row.status === 'corrupt' && row.token?.startsWith('{damaged')));
});

test('capture detects a source checkpoint changed during the read', () => {
  const storage = new MemoryStorage(), original = ordinary(), changed = ordinary(2902);
  storage.values.set(SAVE_PREFIX + '0', original.campaign);
  const get = storage.getItem.bind(storage); let reads = 0;
  storage.getItem = key => {
    if (key === SAVE_PREFIX + '0' && ++reads === 2) storage.values.set(key, changed.campaign);
    return get(key);
  };
  assert.throws(() => captureArchive(storage, WORLD, SAVE_PREFIX, 'Torn capture', DATE), /changed/);
  assert.deepEqual(storage.writes, []);
});

test('terminal-only capture preserves its own immutable arrival; incomplete finished campaigns fail', () => {
  const family = ferryFamily();
  const terminal = family.bundle.ferry!;
  const storage = new MemoryStorage(); storage.values.set(SAVE_PREFIX + '0', terminal);
  const captured = captureArchive(storage, WORLD, SAVE_PREFIX, 'At South Ferry', DATE);
  assert.equal(captured.ferry, terminal); assert.deepEqual(captured.endings, []);
  storage.values.set(SAVE_PREFIX + '0', family.bundle.campaign);
  assert.throws(() => captureArchive(storage, WORLD, SAVE_PREFIX, 'Incomplete family', DATE), /arrival is missing/);
});

test('each quota failure before selector commit preserves both current and previous campaign data', () => {
  const seed = new MemoryStorage(), first = activateArchive(seed, WORLD, ordinary(), null);
  const second = activateArchive(seed, WORLD, ordinary(2902), first.selectionToken);
  const family = ferryFamily(), probe = seed.copy();
  activateArchive(probe, WORLD, family.bundle, second.selectionToken);
  assert.equal(probe.writes.at(-1), ARCHIVE_SELECTION_KEY);
  for (let failure = 1; failure <= probe.writes.length; failure++) {
    const storage = seed.copy(); storage.failAt = failure;
    const current = profileBytes(storage, second.prefix), previous = profileBytes(storage, first.prefix);
    assert.throws(() => activateArchive(storage, WORLD, family.bundle, second.selectionToken), /Quota/,
      'Injected failure at ' + probe.writes[failure - 1]);
    assert.equal(getArchiveSelectionToken(storage), second.selectionToken);
    assert.deepEqual(profileBytes(storage, second.prefix), current);
    assert.deepEqual(profileBytes(storage, first.prefix), previous);
    assert.equal(loadCurrentShift(storage, WORLD).state?.seed, 2902);
    storage.failAt = Infinity;
    const retried = activateArchive(storage, WORLD, family.bundle, second.selectionToken);
    assert.equal(loadCurrentShift(storage, WORLD).prefix, retried.prefix);
  }
});

test('staged read-back failure and selector changes stop activation before publication', () => {
  const seed = new MemoryStorage(), active = activateArchive(seed, WORLD, ordinary(), null);
  const broken = seed.copy();
  broken.afterWrite = key => { if (key.endsWith(':0')) broken.values.set(key, '{lost staged bytes'); };
  assert.throws(() => activateArchive(broken, WORLD, ordinary(2902), active.selectionToken), /verified/);
  assert.equal(getArchiveSelectionToken(broken), active.selectionToken);
  assert.equal(loadCurrentShift(broken, WORLD).state?.seed, 2901);
  const raced = seed.copy(); let newerToken = '';
  raced.afterWrite = key => {
    if (key.endsWith(':0')) {
      raced.afterWrite = undefined;
      newerToken = selectCurrentShift(raced, active.prefix, active.selectionToken);
    }
  };
  assert.throws(() => activateArchive(raced, WORLD, ordinary(2902), active.selectionToken), /changed/);
  assert.equal(getArchiveSelectionToken(raced), newerToken);
  assert.equal(loadCurrentShift(raced, WORLD).state?.seed, 2901);
});

test('stale selector tokens cannot load and an old tab autosave cannot reclaim Continue', () => {
  const storage = new MemoryStorage(); storage.values.set(SAVE_PREFIX + '0', ordinary().campaign);
  const claim = selectCurrentShift(storage, SAVE_PREFIX, null);
  const current = selectCurrentShift(storage, SAVE_PREFIX, claim);
  assert.notEqual(current, claim);
  const before = new Map(storage.values);
  assert.throws(() => activateArchive(storage, WORLD, ordinary(2902), claim), /changed/);
  assert.deepEqual(storage.values, before);
  const active = activateArchive(storage, WORLD, ordinary(2902), current);
  storeCheckpoint(storage, restoreSave(ordinary().campaign, WORLD), WORLD, SAVE_PREFIX);
  assert.equal(getArchiveSelectionToken(storage), active.selectionToken);
  assert.equal(loadCurrentShift(storage, WORLD).state?.seed, 2902);
});

test('bank reuse is bounded and retains active, previous, and unrelated browser records', () => {
  const storage = new MemoryStorage(); storage.values.set('unrelated:preferences', 'keep');
  let token: string | null = null;
  let previous: { prefix: string; raw: string } | null = null;
  for (let index = 0; index < 7; index++) {
    const bundle = ordinary(2901 + index), active = activateArchive(storage, WORLD, bundle, token);
    const selection = readArchiveSelection(active.selectionToken)!;
    assert.equal(storage.getItem(active.prefix + '0'), bundle.campaign);
    if (previous) {
      assert.equal(selection.previous, previous.prefix);
      assert.equal(storage.getItem(previous.prefix + '0'), previous.raw);
      assert.equal(getPreviousArchivePrefix(storage), previous.prefix);
    }
    assert.equal(storage.getItem('unrelated:preferences'), 'keep');
    assert.ok([...storage.values.keys()].filter(key => key.startsWith('low-water:archive-profile:'))
      .every(key => ARCHIVE_PROFILE_PREFIXES.some(prefix => key.startsWith(prefix))));
    assert.ok(ARCHIVE_PROFILE_PREFIXES.filter(prefix => storage.getItem(prefix + 'archive-manifest')).length <= 3);
    previous = { prefix: active.prefix, raw: bundle.campaign }; token = active.selectionToken;
  }
});

for (const damaged of [null, '{damaged selection'] as const) {
  test((damaged === null ? 'missing' : 'corrupt') + ' selector uses only an unused recovery bank', () => {
    const storage = new MemoryStorage();
    const existing = activateArchive(storage, WORLD, ordinary(), null);
    const original = profileBytes(storage, existing.prefix);
    storage.values.set(SAVE_PREFIX + '0', ordinary(2899).campaign);
    if (damaged === null) storage.removeItem(ARCHIVE_SELECTION_KEY);
    else storage.values.set(ARCHIVE_SELECTION_KEY, damaged);
    assert.equal(loadCurrentShift(storage, WORLD).state, null, 'A readable unrelated legacy save must not become Continue');
    assert.throws(() => getCurrentArchivePrefix(storage, WORLD), Error, 'Campaign selection must require explicit recovery');
    const active = activateArchive(storage, WORLD, ordinary(2902), damaged);
    assert.notEqual(active.prefix, existing.prefix);
    assert.deepEqual(profileBytes(storage, existing.prefix), original);
    assert.equal(loadCurrentShift(storage, WORLD).state?.seed, 2902);
    if (damaged !== null) assert.equal(storage.getItem(ARCHIVE_SELECTION_RECOVERY_KEY), damaged);
  });
  test((damaged === null ? 'missing' : 'corrupt') + ' selector with three occupied banks preserves every original', () => {
    const storage = new MemoryStorage(); let token: string | null = null;
    for (let index = 0; index < 3; index++) token = activateArchive(storage, WORLD, ordinary(2901 + index), token).selectionToken;
    storage.values.set(SAVE_PREFIX + '0', ordinary(2899).campaign);
    if (damaged === null) storage.removeItem(ARCHIVE_SELECTION_KEY);
    else storage.values.set(ARCHIVE_SELECTION_KEY, damaged);
    assert.equal(loadCurrentShift(storage, WORLD).state, null, 'A readable unrelated legacy save must not become Continue');
    assert.throws(() => getCurrentArchivePrefix(storage, WORLD), Error, 'Campaign selection must require explicit recovery');
    const before = new Map(storage.values), writes = storage.writes.length;
    assert.throws(() => activateArchive(storage, WORLD, ordinary(2904), damaged), /recovery banks contain data/);
    assert.deepEqual(storage.values, before); assert.equal(storage.writes.length, writes);
  });
}

test('unrecognized inactive bank ownership is never cleared', () => {
  const storage = new MemoryStorage(), active = activateArchive(storage, WORLD, ordinary(), null);
  storage.values.set(ARCHIVE_PROFILE_PREFIXES[1] + 'archive-manifest', '{someone else owns this');
  storage.values.set(ARCHIVE_PROFILE_PREFIXES[1] + '0', 'valuable unknown bytes');
  const before = new Map(storage.values);
  assert.throws(() => activateArchive(storage, WORLD, ordinary(2902), active.selectionToken), /staging record/);
  assert.deepEqual(storage.values, before);
});

test('a corrupt explicitly selected campaign never silently resumes an unrelated legacy save', () => {
  const storage = new MemoryStorage(); storage.values.set(SAVE_PREFIX + '0', ordinary().campaign);
  const active = activateArchive(storage, WORLD, ordinary(2902), null);
  storage.values.set(active.prefix + '0', '{damaged selected campaign');
  const loaded = loadCurrentShift(storage, WORLD);
  assert.equal(loaded.state, null); assert.equal(loaded.corrupt, true); assert.equal(loaded.unavailable, false);
  assert.equal(loaded.prefix, active.prefix);
  assert.equal(readRecoveryArchive(storage, WORLD, active.prefix)[0].token, '{damaged selected campaign');
});

test('legacy city migration agrees before and after portable load while raw archive bytes stay unchanged', () => {
  const state = createGame(WORLD, 3010); state.city.freeRoam = true;
  state.mission.elapsed = 55; state.mission.stageTime = 14;
  captureCheckpoint(state, WORLD);
  const raw = serializeSave(state), storage = new MemoryStorage();
  storage.values.set(CITY_SAVE_PREFIX + '0', raw);
  assert.equal(getCurrentArchivePrefix(storage, WORLD), CITY_SAVE_PREFIX);
  const legacy = loadCurrentShift(storage, WORLD);
  assert.ok(legacy.state); assert.equal(legacy.state.city.freeRoam, false);
  const bundle = captureArchive(storage, WORLD, CITY_SAVE_PREFIX, 'Older city shift', DATE);
  const active = activateArchive(storage, WORLD, decodeArchive(encodeArchive(bundle), WORLD), null);
  const loaded = loadCurrentShift(storage, WORLD).state!;
  assert.deepEqual(loaded.mission, legacy.state.mission);
  assert.equal(loaded.city.freeRoam, false); assert.equal(loaded.mission.stage, 'offer');
  assert.equal(loaded.mission.elapsed, 0); assert.equal(loaded.mission.stageTime, 0);
  assert.equal(storage.getItem(active.prefix + '0'), raw);
  assert.equal(bundle.campaign, raw); assert.equal(decodeSave(raw, WORLD).checkpoint.city?.freeRoam, true);
  assert.equal(applyLegacyShiftMigration(loaded), loaded);
});

test('portable snapshots retain partner history, orders and recovery from the latest campaign schema', () => {
  const state = createGame(WORLD, 3020); state.time = 800;
  state.partner = freshPartner();
  Object.assign(state.partner, { order: 'hold', stance: 'passive', recoveryUntil: 830,
    stats: { outings: 7, togetherSeconds: 419.5, assists: 3, revives: 2 }, lastMessage: 'Meet after the current shift.' });
  captureCheckpoint(state, WORLD);
  const raw = serializeSave(state), storage = new MemoryStorage(); storage.values.set(SAVE_PREFIX + '0', raw);
  const bundle = decodeArchive(encodeArchive(captureArchive(storage, WORLD, SAVE_PREFIX, 'Partner history', DATE)), WORLD);
  const target = new MemoryStorage(), active = activateArchive(target, WORLD, bundle, null);
  const resumed = loadCurrentShift(target, WORLD).state!;
  assert.deepEqual(resumed.partner?.stats, state.partner.stats);
  assert.equal(resumed.partner?.order, 'hold'); assert.equal(resumed.partner?.stance, 'passive');
  assert.equal(resumed.partner?.recoveryUntil, 830); assert.equal(resumed.partner?.lastMessage, state.partner.lastMessage);
  assert.equal(target.getItem(active.prefix + '0'), raw);
  assert.equal(summarizeArchive(bundle, WORLD).playTime, 800);
  const campaign = changeSave(raw, value => { value.checkpoint.partner.stats.revives = -1; });
  assert.throws(() => decodeArchive(JSON.stringify({ ...bundle, campaign }), WORLD));
});
