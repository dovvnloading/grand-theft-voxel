import test from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../game/core/simulation';
import { serializeSave } from '../game/core/save';
import { loadCheckpoint, storeCheckpoint, SAVE_PREFIX, CHAPTER_SAVE_PREFIX, type SaveStorage } from '../game/storage';
import { createM03ChapterState } from '../game/core/chapter';
import { WORLD } from '../game/world';

class MemoryStorage implements SaveStorage {
  values = new Map<string, string>();
  failWrites = false;
  getItem(key: string) { return this.values.get(key) ?? null; }
  setItem(key: string, value: string) { if (this.failWrites) throw new Error('Quota exceeded'); this.values.set(key, value); }
}
test('save fallback preserves corrupt bytes even after later rotations', () => {
  const storage = new MemoryStorage(), state = createGame(WORLD);
  storage.setItem(SAVE_PREFIX + '0', '{unreadable original');
  storage.setItem(SAVE_PREFIX + '1', serializeSave(state));
  const loaded = loadCheckpoint(storage, WORLD);
  assert.ok(loaded.state); assert.equal(loaded.recovered, true); assert.equal(loaded.corrupt, true);
  for (let i = 0; i < 6; i++) storeCheckpoint(storage, state, WORLD);
  const preserved = [...storage.values.entries()].filter(([key]) => key.startsWith('low-water:unreadable:'));
  assert.equal(preserved.length, 1); assert.equal(preserved[0][1], '{unreadable original');
  assert.equal(loadCheckpoint(storage, WORLD).corrupt, false);
});
test('a failed quarantine write leaves the original checkpoint untouched', () => {
  const storage = new MemoryStorage(); storage.setItem(SAVE_PREFIX + '0', 'bad bytes'); storage.failWrites = true;
  assert.throws(() => storeCheckpoint(storage, createGame(WORLD), WORLD), /Quota/);
  assert.equal(storage.getItem(SAVE_PREFIX + '0'), 'bad bytes');
});
test('unavailable storage is distinguished from a corrupt save', () => {
  const storage: SaveStorage = { getItem: () => { throw new Error('Denied'); }, setItem: () => {} };
  const loaded = loadCheckpoint(storage, WORLD);
  assert.equal(loaded.unavailable, true); assert.equal(loaded.corrupt, false); assert.equal(loaded.state, null);
});

test('chapter rotation and fallback never replace the player’s campaign slots', () => {
  const storage = new MemoryStorage(), campaign = createGame(WORLD, 2801);
  storeCheckpoint(storage, campaign, WORLD); storeCheckpoint(storage, campaign, WORLD);
  const original = [0, 1, 2].map(slot => storage.getItem(SAVE_PREFIX + slot));
  const chapter = createM03ChapterState(WORLD);
  for (let i = 0; i < 4; i++) storeCheckpoint(storage, chapter, WORLD, CHAPTER_SAVE_PREFIX);
  storage.setItem(CHAPTER_SAVE_PREFIX + '0', 'interrupted chapter write');
  const resumed = loadCheckpoint(storage, WORLD, CHAPTER_SAVE_PREFIX);
  assert.equal(resumed.recovered, true); assert.equal(resumed.state?.campaign.stage, 'm03_offer');
  assert.equal(resumed.state?.player.vehicleId, null);
  assert.deepEqual([0, 1, 2].map(slot => storage.getItem(SAVE_PREFIX + slot)), original);
  assert.equal(loadCheckpoint(storage, WORLD).state?.seed, 2801);
});

test('a failed rotation retains the only valid fallback behind two corrupt slots', () => {
  const storage = new MemoryStorage();
  const original = serializeSave(createGame(WORLD, 1998));
  storage.setItem(SAVE_PREFIX + '0', 'damaged primary');
  storage.setItem(SAVE_PREFIX + '1', 'damaged first backup');
  storage.setItem(SAVE_PREFIX + '2', original);
  const setItem = storage.setItem.bind(storage);
  storage.setItem = (key, value) => {
    if (key === SAVE_PREFIX + '0') throw new Error('Quota at final write');
    setItem(key, value);
  };
  assert.throws(() => storeCheckpoint(storage, createGame(WORLD, 2000), WORLD), /Quota at final write/);
  const fallback = loadCheckpoint(storage, WORLD);
  assert.ok(fallback.state); assert.equal(fallback.state.seed, 1998);
  assert.equal(fallback.recovered, true);
  assert.equal(storage.getItem(SAVE_PREFIX + '2'), original);
  assert.equal([...storage.values.keys()].filter(key => key.startsWith('low-water:unreadable:')).length, 2);
});
