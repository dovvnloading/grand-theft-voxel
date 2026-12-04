import { decodeSave, restoreSave, serializeSave } from './core/save';
import type { GameState, WorldDefinition } from './core/types';

export interface SaveStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const SAVE_PREFIX = 'low-water:checkpoint:';
export const CHAPTER_SAVE_PREFIX = 'low-water:chapter-m03:';
export const MERCER_SAVE_PREFIX = 'low-water:chapter-m06:';
export const RATE_SAVE_PREFIX = 'low-water:chapter-m11:';
export const REGIONAL_REVIEW_PREFIX = 'low-water:local-regional-review:';
export const HIGH_WATER_REVIEW_PREFIX = 'low-water:local-high-water-review:';
export const CITY_SAVE_PREFIX = 'low-water:city-shift:';
export interface LoadedCheckpoint { state: GameState | null; recovered: boolean; corrupt: boolean; unavailable: boolean }

export function loadCheckpoint(storage: SaveStorage, world: WorldDefinition, prefix = SAVE_PREFIX): LoadedCheckpoint {
  let corrupt = false;
  for (let slot = 0; slot < 3; slot++) {
    let raw: string | null;
    try { raw = storage.getItem(prefix + slot); } catch { return { state: null, recovered: false, corrupt, unavailable: true }; }
    if (raw === null) continue;
    try { return { state: restoreSave(raw, world), recovered: slot > 0, corrupt, unavailable: false }; }
    catch { corrupt = true; }
  }
  return { state: null, recovered: false, corrupt, unavailable: false };
}

const LAST_SHIFT_KEY = 'low-water:last-shift';
const shiftPrefixes = [SAVE_PREFIX, CITY_SAVE_PREFIX, CHAPTER_SAVE_PREFIX];
/** A single Continue also resumes installations with only an older city or chapter save. */
export function loadCurrentShift(storage: SaveStorage, world: WorldDefinition): LoadedCheckpoint & { prefix: string } {
  let last: string | null;
  try { last = storage.getItem(LAST_SHIFT_KEY); }
  catch { return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt: false, unavailable: true }; }
  const prefixes = last && shiftPrefixes.includes(last) ? [last, ...shiftPrefixes.filter(p => p !== last)] : shiftPrefixes;
  let corrupt = false;
  for (const prefix of prefixes) {
    const loaded = loadCheckpoint(storage, world, prefix);
    corrupt ||= loaded.corrupt;
    if (loaded.state || loaded.unavailable) {
      const s = loaded.state;
      if (s?.city.freeRoam) {
        s.city.freeRoam = false;
        if (s.checkpoint.city) s.checkpoint.city.freeRoam = false;
        s.mission.stage = s.checkpoint.mission.stage = 'offer';
        s.mission.elapsed = s.checkpoint.mission.elapsed = s.mission.stageTime = s.checkpoint.mission.stageTime = 0;
      }
      return { ...loaded, corrupt, prefix };
    }
  }
  return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt, unavailable: false };
}

function preserveUnreadable(storage: SaveStorage, raw: string): void {
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) hash = Math.imul(hash ^ raw.charCodeAt(i), 16777619);
  const base = 'low-water:unreadable:' + (hash >>> 0).toString(16);
  for (let suffix = 0; suffix < 100; suffix++) {
    const key = base + (suffix ? ':' + suffix : '');
    const existing = storage.getItem(key);
    if (existing === raw) return;
    if (existing === null) { storage.setItem(key, raw); return; }
  }
  throw new Error('Could not preserve an unreadable checkpoint.');
}

const recentCheckpoints=new WeakMap<WorldDefinition,readonly string[]>();
/** Validate the actual bytes before rotating. Only loading a slot needs a running city. */
export function storeCheckpoint(storage: SaveStorage, state: GameState, world: WorldDefinition, prefix = SAVE_PREFIX): void {
  if (state.yard && !state.retaliation) return;
  const snapshot = serializeSave(state);
  decodeSave(snapshot, world);
  const known=recentCheckpoints.get(world)??[];
  const previous = [0, 1, 2].map(slot => storage.getItem(prefix + slot));
  const valid: string[] = [];
  for (const raw of previous) {
    if (raw === null) continue;
    try { if(!known.includes(raw))decodeSave(raw, world); valid.push(raw); } catch { preserveUnreadable(storage, raw); }
  }
  // In particular, do not overwrite the only good fallback in slot 2 with a
  // corrupt slot 1. A later quota failure must still leave a playable checkpoint.
  if (valid.length) {
    storage.setItem(prefix + '2', valid[1] ?? valid[0]);
    storage.setItem(prefix + '1', valid[0]);
  }
  storage.setItem(prefix + '0', snapshot);
  recentCheckpoints.set(world,[snapshot,...valid.slice(0,2)]);
  if (prefix !== MERCER_SAVE_PREFIX && prefix !== RATE_SAVE_PREFIX && prefix !== HIGH_WATER_REVIEW_PREFIX) storage.setItem(LAST_SHIFT_KEY, prefix);
}
