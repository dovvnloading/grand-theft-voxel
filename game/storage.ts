import { beginFinale } from './core/finale';
import { captureCheckpoint } from './core/simulation';
import { FERRY_OPTIONS, type FerryDestination } from './regions/act-vi';
import { decodeSave, restoreSave, serializeSave } from './core/save';
import type { GameState, WorldDefinition } from './core/types';

export interface SaveStorage {
  getItem(key: string): string | null; setItem(key: string, value: string): void; removeItem?(key: string): void;
  /** localStorage can list its keys; a store without these is never enumerated. */
  readonly length?: number; key?(index: number): string | null;
}
/** Keys under a prefix, or null when the store cannot list them. */
export function storageKeys(storage: SaveStorage, prefix: string): string[] | null {
  if (typeof storage.key !== 'function' || typeof storage.length !== 'number') return null;
  const keys: string[] = [];
  for (let index = 0; index < storage.length; index++) {
    const key = storage.key(index);
    if (key !== null && key.startsWith(prefix)) keys.push(key);
  }
  return keys;
}
export const isQuotaError = (error: unknown): boolean => error instanceof Error
  && (error.name === 'QuotaExceededError' || error.name === 'NS_ERROR_DOM_QUOTA_REACHED');
/** Autosave sets unreadable checkpoint bytes aside here instead of rotating them away. */
export const UNREADABLE_PREFIX = 'low-water:unreadable:';
export const SAVE_PREFIX = 'low-water:checkpoint:';
export const CHAPTER_SAVE_PREFIX = 'low-water:chapter-m03:';
export const MERCER_SAVE_PREFIX = 'low-water:chapter-m06:';
export const RATE_SAVE_PREFIX = 'low-water:chapter-m11:';
export const BOARDWALK_SAVE_PREFIX = 'low-water:palace-boardwalk:';
export const REGIONAL_REVIEW_PREFIX = 'low-water:local-regional-review:';
export const HIGH_WATER_REVIEW_PREFIX = 'low-water:local-high-water-review:';
export const CITY_SAVE_PREFIX = 'low-water:city-shift:';
/** Explicit selection is separate from autosaving: an older tab cannot select its own campaign. */
export const ARCHIVE_SELECTION_KEY = 'low-water:archive:active';
/** One bounded forensic copy; campaign checkpoint data remains in its original bank. */
export const ARCHIVE_SELECTION_RECOVERY_KEY = 'low-water:archive:damaged-selection';
export const ARCHIVE_PROFILE_PREFIXES = [
  'low-water:archive-profile:0:', 'low-water:archive-profile:1:', 'low-water:archive-profile:2:',
] as const;
const knownCampaignPrefixes: readonly string[] = [SAVE_PREFIX, CITY_SAVE_PREFIX, CHAPTER_SAVE_PREFIX,
  MERCER_SAVE_PREFIX, RATE_SAVE_PREFIX, BOARDWALK_SAVE_PREFIX, HIGH_WATER_REVIEW_PREFIX, REGIONAL_REVIEW_PREFIX,
  ...ARCHIVE_PROFILE_PREFIXES];
export interface ArchiveSelection { version: 1; prefix: string; previous: string | null; revision: string }
export function isKnownCampaignPrefix(prefix: string): boolean { return knownCampaignPrefixes.includes(prefix); }
export function getArchiveSelectionToken(storage: SaveStorage): string | null { return storage.getItem(ARCHIVE_SELECTION_KEY); }
export function readArchiveSelection(token: string | null): ArchiveSelection | null {
  if (token === null) return null;
  if (token.length > 4096) throw new Error('The selected campaign record is too large. Export your saved games before resetting browser storage.');
  let value: unknown;
  try { value = JSON.parse(token); } catch { throw new Error('The selected campaign record could not be read. Open Saved games to recover it.'); }
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('The selected campaign record is invalid.');
  const record = value as Record<string, unknown>;
  if (Object.keys(record).length !== 4 || record.version !== 1 || typeof record.prefix !== 'string'
    || !isKnownCampaignPrefix(record.prefix) || record.previous !== null && (typeof record.previous !== 'string' || !isKnownCampaignPrefix(record.previous))
    || typeof record.revision !== 'string' || !/^[a-z0-9-]{1,80}$/.test(record.revision)) throw new Error('The selected campaign record is invalid.');
  return record as unknown as ArchiveSelection;
}
/** A missing selector is not a new installation when campaign banks still exist. */
export function archiveSelectionNeedsRecovery(storage: SaveStorage): boolean {
  try { if (readArchiveSelection(getArchiveSelectionToken(storage))) return false; }
  catch { return true; }
  return ARCHIVE_PROFILE_PREFIXES.some(prefix => storage.getItem(prefix + 'archive-manifest') !== null
    || [0, 1, 2].some(slot => storage.getItem(prefix + slot) !== null));
}
/** Read-only selection for the recovery page; never creates a game or mutates a save. */
export function getCurrentArchivePrefix(storage: SaveStorage, world?: WorldDefinition): string {
  const selected = readArchiveSelection(getArchiveSelectionToken(storage));
  if (selected) return selected.prefix;
  if (archiveSelectionNeedsRecovery(storage)) throw new Error('Continue has lost track of which game is current. Open Load Game and choose the game to continue.');
  const last = storage.getItem(LAST_SHIFT_KEY);
  const ordered = last && shiftPrefixes.includes(last) ? [last, ...shiftPrefixes.filter(prefix => prefix !== last)] : shiftPrefixes;
  if (world) for (const prefix of ordered) for (const slot of [0, 1, 2]) {
    const raw = storage.getItem(prefix + slot);
    if (raw === null) continue;
    try { decodeSave(raw, world); return prefix; } catch { /* Match legacy Continue's validated fallback order. */ }
  }
  return ordered.find(prefix => [0, 1, 2].some(slot => storage.getItem(prefix + slot) !== null)) ?? SAVE_PREFIX;
}
export function getPreviousArchivePrefix(storage: SaveStorage): string | null {
  return readArchiveSelection(getArchiveSelectionToken(storage))?.previous ?? null;
}
/** Call only for a deliberate New Game/load selection, never for a routine autosave. */
export function selectCurrentShift(storage: SaveStorage, prefix: string, expectedToken: string | null, previousPrefix?: string | null): string {
  if (!isKnownCampaignPrefix(prefix)) throw new Error('Unknown saved campaign destination.');
  if (previousPrefix !== undefined && previousPrefix !== null && !isKnownCampaignPrefix(previousPrefix)) throw new Error('Unknown previous campaign destination.');
  if (getArchiveSelectionToken(storage) !== expectedToken) throw new Error('The selected campaign changed in another tab. Refresh Saved games first.');
  let old: ArchiveSelection | null = null;
  try { old = readArchiveSelection(expectedToken); } catch {
    // Repair is deliberate, but keep the exact damaged metadata before changing it.
    if (expectedToken === null || expectedToken.length > 4096) throw new Error('The selected campaign record cannot be repaired safely. Export your saved games before resetting browser storage.');
    storage.setItem(ARCHIVE_SELECTION_RECOVERY_KEY, expectedToken);
    if (storage.getItem(ARCHIVE_SELECTION_RECOVERY_KEY) !== expectedToken) throw new Error('The damaged selection record could not be preserved. Your selection is unchanged.');
  }
  const previous = previousPrefix !== undefined ? previousPrefix
    : old?.prefix === prefix ? old.previous : old?.prefix ?? (expectedToken === null ? getCurrentArchivePrefix(storage) : null);
  const next: ArchiveSelection = { version: 1, prefix, previous: previous === prefix ? null : previous,
    revision: Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 14) };
  const token = JSON.stringify(next);
  storage.setItem(ARCHIVE_SELECTION_KEY, token);
  if (getArchiveSelectionToken(storage) !== token) throw new Error('The selected campaign could not be verified. Your previous campaign data is retained. Refresh Saved games before continuing.');
  return token;
}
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

/** Independently addressable, write-once and read-back verified before displaying the decision. */
export function storeFerrySnapshot(storage:SaveStorage,state:GameState,world:WorldDefinition,prefix=SAVE_PREFIX):void {
  const saved=state.checkpoint.regional,q=saved?.storm;
  if(saved?.finale||saved?.sandboxFerry||q?.beat!=='terminal'||!q.sealed||q.received.length!==2||state.wanted.phase!=='clear')throw Error('South Ferry is not ready.');
  const key=prefix+'ferry:'+q.id;
  let bytes=storage.getItem(key);
  if(bytes===null){
    bytes=serializeSave(state);
    decodeSave(bytes,world);storage.setItem(key,bytes);
  }
  const check=storage.getItem(key);
  if(check===null||check!==bytes)throw Error('The ferry snapshot could not be read back.');
  const disk=decodeSave(check,world).checkpoint.regional?.storm;
  if(disk?.id!==q.id||disk.beat!=='terminal'||!disk.sealed)throw Error('An existing ferry snapshot is unreadable.');
}

export function loadFerryArrival(storage:SaveStorage,world:WorldDefinition,id:string,prefix=SAVE_PREFIX){
  const bytes=storage.getItem(prefix+'ferry:'+id);
  if(bytes===null)throw Error('The original ferry arrival is unavailable.');
  const s=restoreSave(bytes,world),r=s.regional;
  if(r?.storm?.id!==id||!r.storm.sealed||r.storm.beat!=='terminal'||r.finale||r.sandboxFerry)throw Error('The original ferry arrival is invalid.');
  return s;
}
export function completedEndings(storage:SaveStorage,id:string,prefix=SAVE_PREFIX):FerryDestination[]{
  return (Object.keys(FERRY_OPTIONS) as FerryDestination[]).filter(route=>storage.getItem(prefix+'ending:'+id+':'+route)===route);
}
export function saveEndingMark(storage:SaveStorage,state:GameState,prefix=SAVE_PREFIX){
  const f=state.regional?.finale,id=state.regional?.storm?.id;
  if(!id||!f?.credits||!['aLawyer','bAide','cPier'].includes(f.beat))throw Error('Walk through the December epilogue first.');
  const key=prefix+'ending:'+id+':'+f.route;storage.setItem(key,f.route);
  if(storage.getItem(key)!==f.route)throw Error('The ending mark could not be verified.');
}
const sandboxPrefix=(prefix:string,id:string)=>prefix+'free-roam:'+id+':';
export function saveFinaleChange(storage:SaveStorage,state:GameState,world:WorldDefinition,prefix=SAVE_PREFIX){
  captureCheckpoint(state,world);
  const bytes=serializeSave(state);
  try{storeCheckpoint(storage,state,world,prefix);}
  catch(error){if(storage.getItem(prefix+'0')!==bytes)throw error;}
  if(storage.getItem(prefix+'0')!==bytes)throw Error('The new Continue save could not be verified.');
}
/** A retry can safely finish either write after an interrupted December checkpoint. */
export function finishFerryEnding(storage:SaveStorage,state:GameState,world:WorldDefinition,prefix=SAVE_PREFIX){
  const f=state.regional?.finale;
  if(!f)throw Error('No ending is active.');
  const id=state.regional!.storm!.id,markKey=prefix+'ending:'+id+':'+f.route;
  const previousMark=storage.getItem(markKey),wasComplete=f.credits,previous=state.checkpoint,jobs=state.stats.completedJobs;
  f.credits=true;
  if(!wasComplete)state.stats.completedJobs++;
  try{
    saveEndingMark(storage,state,prefix);
    if(!wasComplete)saveFinaleChange(storage,state,world,prefix);
  }catch(error){
    f.credits=wasComplete;state.stats.completedJobs=jobs;state.checkpoint=previous;
    if(previousMark!==f.route&&storage.getItem(markKey)===f.route)storage.setItem(markKey,previousMark??'');
    throw error;
  }
}
export function commitFerryRoute(storage:SaveStorage,world:WorldDefinition,id:string,route:FerryDestination,prefix=SAVE_PREFIX){
  const next=loadFerryArrival(storage,world,id,prefix);
  if(!beginFinale(next,route))throw Error('The ferry is unavailable.');
  saveFinaleChange(storage,next,world,prefix);return next;
}
export function openFerrySandbox(storage:SaveStorage,world:WorldDefinition,id:string,prefix=SAVE_PREFIX){
  const key=sandboxPrefix(prefix,id);
  if(!completedEndings(storage,id,prefix).length)throw Error('Finish a December walk first.');
  const previous=loadCheckpoint(storage,world,key);
  if(previous.unavailable||(previous.corrupt&&!previous.state))throw Error('The free-roam save could not be read.');
  const s=previous.state??loadFerryArrival(storage,world,id,prefix);
  if(!previous.state){
    const r=s.regional!;delete r.storm;delete r.finale;r.sandboxFerry=id;s.city.freeRoam=true;
    if(r.memorial?.active)r.memorial.active=false;
    saveFinaleChange(storage,s,world,key);
  }
  if(s.regional?.sandboxFerry!==id)throw Error('The free-roam copy belongs to another crossing.');
  storage.setItem(prefix+'active-free-roam',id);
  return {state:s,prefix:key};
}
export function loadFerryMode(storage:SaveStorage,world:WorldDefinition,prefix:string,loaded:LoadedCheckpoint){
  const id=loaded.state?.regional?.storm?.id;
  if(id&&storage.getItem(prefix+'active-free-roam')===id){
    const key=sandboxPrefix(prefix,id),copy=loadCheckpoint(storage,world,key);
    if(copy.state?.regional?.sandboxFerry===id)return {...copy,prefix:key};
    // A selected free-roam copy must not silently resume the December campaign instead.
    return {state:null,recovered:false,corrupt:!copy.unavailable,unavailable:copy.unavailable,prefix:key};
  }
  return {...loaded,prefix};
}
export const campaignPrefix=(prefix:string)=>prefix.split('free-roam:')[0];
export function leaveFerrySandbox(storage:SaveStorage,prefix:string){storage.setItem(campaignPrefix(prefix)+'active-free-roam','');}

const LAST_SHIFT_KEY = 'low-water:last-shift';
const shiftPrefixes = [SAVE_PREFIX, CITY_SAVE_PREFIX, CHAPTER_SAVE_PREFIX];
/** Match Continue's existing migration when an older standalone city shift is archived. */
export function applyLegacyShiftMigration(state: GameState): GameState {
  if (state.city.freeRoam && !state.regional?.sandboxFerry) {
    state.city.freeRoam = false;
    if (state.checkpoint.city) state.checkpoint.city.freeRoam = false;
    state.mission.stage = state.checkpoint.mission.stage = 'offer';
    state.mission.elapsed = state.checkpoint.mission.elapsed = state.mission.stageTime = state.checkpoint.mission.stageTime = 0;
  }
  return state;
}
/** Continue's read of one campaign bank, including its selected free-roam copy. */
export function loadCampaignAt(storage: SaveStorage, world: WorldDefinition, prefix: string): LoadedCheckpoint & { prefix: string } {
  const loaded = loadCheckpoint(storage, world, prefix);
  if (loaded.unavailable) return { ...loaded, prefix };
  if (loaded.state) applyLegacyShiftMigration(loaded.state);
  try { return loadFerryMode(storage, world, prefix, loaded); }
  catch { return { prefix, state: null, recovered: false, corrupt: loaded.corrupt, unavailable: true }; }
}
/** A single Continue also resumes installations with only an older city or chapter save. */
export function loadCurrentShift(storage: SaveStorage, world: WorldDefinition): LoadedCheckpoint & { prefix: string } {
  let selectionToken: string | null;
  try { selectionToken = getArchiveSelectionToken(storage); }
  catch { return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt: false, unavailable: true }; }
  let selected: ArchiveSelection | null;
  try { selected = readArchiveSelection(selectionToken); }
  catch { return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt: true, unavailable: false }; }
  // An explicitly chosen campaign must never silently fall back to a different life.
  if (selected) return loadCampaignAt(storage, world, selected.prefix);
  try {
    if (archiveSelectionNeedsRecovery(storage)) return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt: true, unavailable: false };
  } catch { return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt: false, unavailable: true }; }
  let last: string | null;
  try { last = storage.getItem(LAST_SHIFT_KEY); }
  catch { return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt: false, unavailable: true }; }
  const prefixes = last && shiftPrefixes.includes(last) ? [last, ...shiftPrefixes.filter(p => p !== last)] : shiftPrefixes;
  let corrupt = false;
  for (const prefix of prefixes) {
    const loaded = loadCheckpoint(storage, world, prefix);
    corrupt ||= loaded.corrupt;
    if (loaded.state || loaded.unavailable) {
      if (loaded.state) applyLegacyShiftMigration(loaded.state);
      return loadFerryMode(storage,world,prefix,{...loaded,corrupt});
    }
  }
  return { prefix: SAVE_PREFIX, state: null, recovered: false, corrupt, unavailable: false };
}

function preserveUnreadable(storage: SaveStorage, raw: string): void {
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) hash = Math.imul(hash ^ raw.charCodeAt(i), 16777619);
  const base = UNREADABLE_PREFIX + (hash >>> 0).toString(16);
  for (let suffix = 0; suffix < 100; suffix++) {
    const key = base + (suffix ? ':' + suffix : '');
    const existing = storage.getItem(key);
    if (existing === raw) return;
    if (existing === null) { storage.setItem(key, raw); return; }
  }
  throw new Error('Could not preserve an unreadable checkpoint.');
}

/** Autosave times sit beside the checkpoints, keyed by a fingerprint of each copy, so the saved bytes never change. */
const SAVED_AT_SUFFIX = 'saved-at';
const checkpointHash = (raw: string): string => {
  let hash = 2166136261;
  for (let i = 0; i < raw.length; i++) hash = Math.imul(hash ^ raw.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(16) + ':' + raw.length.toString(36);
};
function readSavedAt(storage: SaveStorage, prefix: string): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(storage.getItem(prefix + SAVED_AT_SUFFIX) ?? '{}');
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as Record<string, unknown> : {};
  } catch { return {}; }
}
/** When this exact checkpoint copy was autosaved, or 0 for copies made before times were kept. */
export function checkpointSavedAt(storage: SaveStorage, prefix: string, raw: string): number {
  const time = readSavedAt(storage, prefix)[checkpointHash(raw)];
  return typeof time === 'number' && Number.isSafeInteger(time) && time > 0 ? time : 0;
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
  if (shiftPrefixes.includes(prefix)) storage.setItem(LAST_SHIFT_KEY, prefix);
  // The time is display-only: failing to write it never undoes the checkpoint above.
  try {
    const before = readSavedAt(storage, prefix), times: Record<string, number> = { [checkpointHash(snapshot)]: Date.now() };
    for (const raw of valid.slice(0, 2)) {
      const key = checkpointHash(raw), time = before[key];
      if (!(key in times) && typeof time === 'number' && Number.isSafeInteger(time) && time > 0) times[key] = time;
    }
    storage.setItem(prefix + SAVED_AT_SUFFIX, JSON.stringify(times));
  } catch { /* These copies show no save time. */ }
}
