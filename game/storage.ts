import { beginFinale } from './core/finale';
import { captureCheckpoint } from './core/simulation';
import { FERRY_OPTIONS, type FerryDestination } from './regions/act-vi';
import { decodeSave, restoreSave, serializeSave } from './core/save';
import type { GameState, WorldDefinition } from './core/types';

export interface SaveStorage { getItem(key: string): string | null; setItem(key: string, value: string): void }
export const SAVE_PREFIX = 'low-water:checkpoint:';
export const CHAPTER_SAVE_PREFIX = 'low-water:chapter-m03:';
export const MERCER_SAVE_PREFIX = 'low-water:chapter-m06:';
export const RATE_SAVE_PREFIX = 'low-water:chapter-m11:';
export const BOARDWALK_SAVE_PREFIX = 'low-water:palace-boardwalk:';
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
  }
  return {...loaded,prefix};
}
export const campaignPrefix=(prefix:string)=>prefix.split('free-roam:')[0];
export function leaveFerrySandbox(storage:SaveStorage,prefix:string){storage.setItem(campaignPrefix(prefix)+'active-free-roam','');}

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
      if (s?.city.freeRoam && !s.regional?.sandboxFerry) {
        s.city.freeRoam = false;
        if (s.checkpoint.city) s.checkpoint.city.freeRoam = false;
        s.mission.stage = s.checkpoint.mission.stage = 'offer';
        s.mission.elapsed = s.checkpoint.mission.elapsed = s.mission.stageTime = s.checkpoint.mission.stageTime = 0;
      }
      return loadFerryMode(storage,world,prefix,{...loaded,corrupt});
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
  if (shiftPrefixes.includes(prefix)) storage.setItem(LAST_SHIFT_KEY, prefix);
}
