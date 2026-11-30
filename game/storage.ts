import { restoreSave, serializeSave } from './core/save';
import type { GameState, WorldDefinition } from './core/types';

export interface SaveStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const SAVE_PREFIX = 'low-water:checkpoint:';
export const CHAPTER_SAVE_PREFIX = 'low-water:chapter-m03:';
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

/** Quarantine unreadable bytes, then rotate only valid checkpoints before the final write. */
export function storeCheckpoint(storage: SaveStorage, state: GameState, world: WorldDefinition, prefix = SAVE_PREFIX): void {
  const snapshot = serializeSave(state);
  restoreSave(snapshot, world);
  const previous = [0, 1, 2].map(slot => storage.getItem(prefix + slot));
  const valid: string[] = [];
  for (const raw of previous) {
    if (raw === null) continue;
    try { restoreSave(raw, world); valid.push(raw); } catch { preserveUnreadable(storage, raw); }
  }
  // In particular, do not overwrite the only good fallback in slot 2 with a
  // corrupt slot 1. A later quota failure must still leave a playable checkpoint.
  if (valid.length) {
    storage.setItem(prefix + '2', valid[1] ?? valid[0]);
    storage.setItem(prefix + '1', valid[0]);
  }
  storage.setItem(prefix + '0', snapshot);
}
