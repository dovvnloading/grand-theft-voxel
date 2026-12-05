import { decodeSave } from './core/save';
import type { Checkpoint, WorldDefinition } from './core/types';
import { districtAt } from './city-content';
import { PEOPLE_JOBS, STAGES, storyJob } from './people-like-us';
import { BEATS, HIGH_WATER } from './high-water';
import { REGIONAL_TITLES, STEPS } from './regions/chapter';
import { ACT_STEPS, ACT_V_TITLES } from './regions/act-v';
import { FERRY_OPTIONS, STORM_BEATS, STORM_TITLES, type FerryDestination } from './regions/act-vi';
import { END_BEATS, endMission, endTitle, isFarShore } from './regions/finale';
import { regionAt } from './regions/world';
import { TEST_DONE } from './siren-test';
import { ARCHIVE_PROFILE_PREFIXES, UNREADABLE_PREFIX, archiveSelectionNeedsRecovery, campaignPrefix, getArchiveSelectionToken, getCurrentArchivePrefix,
  checkpointSavedAt, isKnownCampaignPrefix, readArchiveSelection, selectCurrentShift, storageKeys, type SaveStorage } from './storage';

export const ARCHIVE_MAX_FILE_BYTES = 6 * 1024 * 1024;
export const ARCHIVE_NAME_LIMIT = 64;
export const ARCHIVE_SLOT_IDS = ['slot-1', 'slot-2', 'slot-3', 'slot-4', 'slot-5', 'slot-6', 'slot-7', 'slot-8', 'before-load', 'before-new'] as const;
export type ArchiveSlotId = typeof ARCHIVE_SLOT_IDS[number];
export type ArchiveMode = 'campaign' | 'free-roam';
export interface ArchiveBundle {
  format: 'rising-tides-campaign'; version: 1; name: string; savedAt: number;
  campaign: string; ferry: string | null; freeRoam: string | null;
  activeMode: ArchiveMode; endings: FerryDestination[];
}
export interface ArchiveSummary {
  title: string; protagonist: string; chapter: string; objective: string; location: string;
  cash: number; playTime: number; savedAt: number; mode: ArchiveMode; completedEndings: string[];
}
export interface ArchiveEntry {
  id: ArchiveSlotId; name: string; status: 'empty' | 'ready' | 'corrupt'; token: string | null;
  summary?: ArchiveSummary; error?: string;
}
export interface ArchiveRecoveryEntry {
  id: 'checkpoint-0' | 'checkpoint-1' | 'checkpoint-2'; generation: 0 | 1 | 2;
  name: string; status: 'empty' | 'ready' | 'corrupt'; token: string | null;
  summary?: ArchiveSummary; bundle?: ArchiveBundle; error?: string;
}
export interface ArchiveActivation { prefix: string; raw: string; selectionToken: string }

const SLOT_PREFIX = 'low-water:archive:slot:';
/** Scratch key used only to prove free space; it never holds data between calls. */
export const ARCHIVE_HEADROOM_KEY = 'low-water:archive:headroom';
/** Just under the smallest common per-origin localStorage limit (about 5.2 million characters). */
const ASSUMED_QUOTA = 5_000_000;
const PROFILE_MANIFEST = 'archive-manifest';
const PROFILE_OWNER = 'rising-tides-campaign-archive';
const routes: readonly FerryDestination[] = ['books', 'city', 'dawn'];
const fields = ['format', 'version', 'name', 'savedAt', 'campaign', 'ferry', 'freeRoam', 'activeMode', 'endings'];
type Decoded = ReturnType<typeof decodeSave>;
// Archive views never mutate decoded records. Bound repeated validation work and retained memory.
// Sized for one refresh: eight slots, two backups and the retained campaign banks.
const decodedCaches = new WeakMap<WorldDefinition, Map<string, Decoded>>();
function decodedSave(raw: string, world: WorldDefinition): Decoded {
  let cache = decodedCaches.get(world);
  if (!cache) { cache = new Map(); decodedCaches.set(world, cache); }
  const hit = cache.get(raw);
  if (hit) { cache.delete(raw); cache.set(raw, hit); return hit; }
  const result = decodeSave(raw, world);
  if (cache.size >= 40) cache.delete(cache.keys().next().value!);
  cache.set(raw, result);
  return result;
}
function fail(message: string): never { throw new Error(message); }
const message = (error: unknown) => error instanceof Error ? error.message : 'The saved record could not be read.';
const bytes = (text: string) => new TextEncoder().encode(text).byteLength;
/** Kept saves are optional; autosave is not. Before a saved record grows, make sure the live
 * game still has room to rotate two more checkpoints afterwards. Every game on this site
 * shares one browser quota. A store that cannot list its keys is left to the write's own
 * quota error. */
function reserveRoom(storage: SaveStorage, growth: number, checkpointLength: number): void {
  if (growth <= 4096) return;
  const keys = storageKeys(storage, '');
  if (!keys) return;
  const room = growth + checkpointLength * 2 + 65_536;
  let used = 0;
  for (const key of keys) used += key.length + (storage.getItem(key)?.length ?? 0);
  if (used + room <= ASSUMED_QUOTA) return;
  // Near the limit: prove the space exists. A quota error stops the operation before it writes.
  try { storage.setItem(ARCHIVE_HEADROOM_KEY, '0'.repeat(room)); }
  finally { storage.removeItem?.(ARCHIVE_HEADROOM_KEY); }
}
function liveCheckpointLength(storage: SaveStorage): number {
  try { return storage.getItem(getCurrentArchivePrefix(storage) + '0')?.length ?? 0; } catch { return 0; }
}
const activeRaw = (bundle: ArchiveBundle) => bundle.activeMode === 'free-roam' ? bundle.freeRoam! : bundle.campaign;
function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return fail(`${label} is not a valid record.`);
  return value as Record<string, unknown>;
}
function exact(value: Record<string, unknown>, keys: readonly string[], label: string): void {
  if (Object.keys(value).length !== keys.length || keys.some(key => !Object.prototype.hasOwnProperty.call(value, key))) fail(`${label} has missing or unsupported fields.`);
}
function name(value: unknown): string {
  if (typeof value !== 'string' || !value.trim() || value !== value.trim() || [...value].length > ARCHIVE_NAME_LIMIT
    || /[\u0000-\u001f\u007f]/.test(value)) return fail(`Use a saved-game name of 1–${ARCHIVE_NAME_LIMIT} characters without line breaks.`);
  return value;
}
function slotKey(id: ArchiveSlotId): string {
  if (!(ARCHIVE_SLOT_IDS as readonly string[]).includes(id)) fail('Unknown saved-game slot.');
  return SLOT_PREFIX + id;
}
function slotName(id: ArchiveSlotId): string {
  return id === 'before-load' ? 'Before loading another game' : id === 'before-new' ? 'Before starting a new game' : 'Saved game ' + id.slice(5);
}
function saveBytes(value: unknown, world: WorldDefinition, label: string): Decoded {
  if (typeof value !== 'string') return fail(`${label} is missing its checkpoint.`);
  try { return decodedSave(value, world); }
  catch (error) { return fail(`${label}: ${message(error)}`); }
}

/** Every embedded checkpoint uses the existing decoder; no world or actor is constructed. */
function validateBundle(value: unknown, world: WorldDefinition): { bundle: ArchiveBundle; campaign: Decoded; active: Decoded } {
  const source = record(value, 'Campaign archive');
  if (source.format !== 'rising-tides-campaign') fail('This is not a Rising Tides campaign archive. Select a .json file exported from Saved games.');
  if (source.version !== 1) fail('This archive uses an unsupported version. Keep the original file and open it with the game version that created it.');
  exact(source, fields, 'Campaign archive');
  name(source.name);
  if (typeof source.savedAt !== 'number' || !Number.isSafeInteger(source.savedAt) || source.savedAt < 0 || source.savedAt > 8_640_000_000_000_000) fail('The archive date is invalid.');
  if (source.activeMode !== 'campaign' && source.activeMode !== 'free-roam') fail('Unknown campaign resume mode.');
  if (!Array.isArray(source.endings) || source.endings.length > 3 || new Set(source.endings).size !== source.endings.length
    || source.endings.some(route => !routes.includes(route as FerryDestination))) fail('The completed ending record is invalid.');
  if (source.ferry !== null && typeof source.ferry !== 'string' || source.freeRoam !== null && typeof source.freeRoam !== 'string') fail('The archive contains an invalid companion checkpoint.');
  const campaign = saveBytes(source.campaign, world, 'Campaign checkpoint');
  const regional = campaign.checkpoint.regional, storm = regional?.storm;
  if (regional?.sandboxFerry) fail('The campaign checkpoint is a free-roam copy. Export the complete campaign from Saved games.');
  const ferry = source.ferry === null ? null : saveBytes(source.ferry, world, 'South Ferry arrival');
  const free = source.freeRoam === null ? null : saveBytes(source.freeRoam, world, 'Pre-finale free roam');
  if (ferry) {
    const arrival = ferry.checkpoint.regional, q = arrival?.storm;
    if (!q || !q.sealed || q.beat !== 'terminal' || q.received.length !== 2 || arrival?.finale || arrival?.sandboxFerry
      || ferry.seed !== campaign.seed || !storm?.sealed || q.id !== storm.id || ferry.time > campaign.time)
      fail('The South Ferry arrival does not belong to this campaign. Export the original campaign together with its ferry record.');
  } else if (storm?.sealed || regional?.finale || free || source.endings.length) fail('The original South Ferry arrival is missing. Keep this file and recover the complete campaign from its original browser.');
  if (free) {
    const q = free.checkpoint.regional;
    if (!ferry || free.seed !== campaign.seed || q?.sandboxFerry !== storm?.id || q?.storm || q?.finale
      || source.endings.length === 0 || free.time < ferry.time) fail('The free-roam checkpoint or its earned ending record does not belong to this ferry arrival.');
  }
  if (source.activeMode === 'free-roam' && !free) fail('The selected free-roam checkpoint is missing.');
  if (regional?.finale?.credits && !source.endings.includes(regional.finale.route)) fail('The campaign has finished an ending but its completion record is missing.');
  const bundle: ArchiveBundle = { format: 'rising-tides-campaign', version: 1, name: source.name as string, savedAt: source.savedAt,
    campaign: source.campaign as string, ferry: source.ferry as string | null, freeRoam: source.freeRoam as string | null,
    activeMode: source.activeMode, endings: routes.filter(route => (source.endings as string[]).includes(route)) };
  return { bundle, campaign, active: source.activeMode === 'free-roam' ? free! : campaign };
}

function parseArchive(raw: string, world: WorldDefinition): ReturnType<typeof validateBundle> {
  if (typeof raw !== 'string' || !raw.length || raw.length > ARCHIVE_MAX_FILE_BYTES || bytes(raw) > ARCHIVE_MAX_FILE_BYTES) fail('The file is empty or larger than 6 MB. Choose a save file exported from this game.');
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return fail('This file is not a readable save file. Keep the original and choose a file exported from this game.'); }
  return validateBundle(value, world);
}
export function decodeArchive(raw: string, world: WorldDefinition): ArchiveBundle { return parseArchive(raw, world).bundle; }
export function encodeArchive(bundle: ArchiveBundle): string {
  const raw = JSON.stringify({ format: bundle.format, version: bundle.version, name: bundle.name, savedAt: bundle.savedAt,
    campaign: bundle.campaign, ferry: bundle.ferry, freeRoam: bundle.freeRoam, activeMode: bundle.activeMode, endings: [...bundle.endings] });
  if (raw.length > ARCHIVE_MAX_FILE_BYTES || bytes(raw) > ARCHIVE_MAX_FILE_BYTES) fail('This campaign archive exceeds the 6 MB file limit.');
  return raw;
}

function storySummary(cp: Checkpoint): Pick<ArchiveSummary, 'title' | 'chapter' | 'objective'> {
  const found = (id: string, title: string, objective = 'Resume the saved objective') => ({ title, chapter: id, objective });
  const q = cp.regional;
  if (q?.finale) return found(endMission(q.finale), endTitle(q.finale), q.finale.credits ? 'Ending complete · return to South Ferry or explore free roam' : END_BEATS[q.finale.beat].title);
  if (q?.sandboxFerry) return found('Pre-finale free roam', 'Your October city', 'Explore your separate copy of the city');
  if (q?.storm) { const step = STORM_BEATS[q.storm.beat]; return found(step.mission, STORM_TITLES[step.mission], step.title); }
  if (q?.act) {
    if (q.act.beat === 'preparation') return found('M30 · Storm preparation', 'For the Record', 'Prepare for Founders’ Night');
    const step = ACT_STEPS[q.act.beat]; return found(step.mission, ACT_V_TITLES[step.mission], step.title);
  }
  if (q) {
    if (q.beat === 'done') return found('M26', ACT_V_TITLES.M26, ACT_STEPS.manifest.title);
    const step = STEPS[q.beat]; return found(step.mission, REGIONAL_TITLES[step.mission], step.title);
  }
  if (cp.highWater) {
    if (cp.highWater.beat === 'done') return found('M17', REGIONAL_TITLES.M17, STEPS.copy.title);
    const step = BEATS[cp.highWater.beat]; return found(step.mission, HIGH_WATER[step.mission], step.title);
  }
  if (cp.retaliation) return cp.retaliation.stage === 'done' ? found('M12', HIGH_WATER.M12, BEATS.ride.title)
    : found('M11', 'Retaliation Rate', 'Resume the freight assignment');
  const c = cp.campaign;
  if (!cp.mission.completed) {
    const objectives: Record<Checkpoint['mission']['stage'], string> = { offer: 'Answer the harbor payphone', delivery: 'Bring Denny’s Aster home', ticket: 'Collect Denny’s signed ticket', collect: 'Collect the Crown sedan', escape: 'Lose the pursuit', return: 'Return to Rook & Venn', debrief: 'Meet Denny at the yard', complete: 'The first shift is complete' };
    return found('P00 · Prologue', 'The Wrong Car', objectives[cp.mission.stage]);
  }
  if (c?.courtesy === 'done' && cp.story) {
    const job = storyJob(cp.story.stage);
    return job ? found(job.toUpperCase(), PEOPLE_JOBS[job].title, STAGES[cp.story.stage][0]) : found('M11', 'Retaliation Rate', 'Meet Inez for the freight assignment');
  }
  if (c?.m03Complete) return c.testGate < TEST_DONE ? found('M04', 'Siren Test', 'Meet Tess at the weighbridge circuit')
    : found('M05', 'Courtesy Call', 'Resume Marr’s appointment and return to Denny');
  if (c?.m02Complete) return found('M03', 'Everybody Eats', c.workerRecruited ? 'Bring Kian home' : 'Meet Inez and reach the worker');
  if (c?.m01Complete) return found('M02', 'Harbor Rate', c.stage === 'm02_offer' ? 'Meet the Breakwater runner' : 'Complete the freight delivery');
  return found('M01', 'Outstanding Balance', c?.stage === 'm01_offer' ? 'Meet Tess at Bell Auto' : 'Bring the stranded hatchback home');
}

function summaryFrom(bundle: ArchiveBundle, active: Decoded): ArchiveSummary {
  const cp = active.checkpoint, pose = cp.playerPose ?? cp.vehicle;
  const region = regionAt(pose), district = districtAt(pose.x, pose.z);
  const location = cp.lottery?.vacation.trip ? 'Saltwind Cay' : isFarShore(cp.regional?.finale) ? 'The Far Shore'
    : cp.safehouse?.inside ? 'Flat 4 · ' + (cp.safehouse.inside.room === 'garage' ? 'Private garage' : 'Home')
      : region?.name ?? district?.name ?? 'Bellwether County';
  return { ...storySummary(cp), protagonist: cp.protagonists?.active === 'kian' ? 'Kian' : 'Mara', location,
    cash: cp.cash, playTime: active.time, savedAt: bundle.savedAt, mode: bundle.activeMode,
    completedEndings: bundle.endings.map(route => FERRY_OPTIONS[route].title) };
}
export function summarizeArchive(bundle: ArchiveBundle, world: WorldDefinition): ArchiveSummary {
  const validated = validateBundle(bundle, world);
  return summaryFrom(validated.bundle, validated.active);
}
export const summaryArchive = summarizeArchive;

/** A reader records exact source bytes and refuses a torn capture across browser tabs. */
function sourceReader(storage: SaveStorage) {
  const observed = new Map<string, string | null>();
  return {
    get(key: string): string | null {
      if (observed.has(key)) return observed.get(key)!;
      const value = storage.getItem(key); observed.set(key, value); return value;
    },
    verify(): void { for (const [key, value] of observed) if (storage.getItem(key) !== value) fail('A checkpoint changed in another tab. Refresh Saved games and try again.'); },
  };
}
function latest(get: (key: string) => string | null, prefix: string, world: WorldDefinition): { raw: string; decoded: Decoded } {
  let bad = false;
  for (const slot of [0, 1, 2]) {
    const raw = get(prefix + slot); if (raw === null) continue;
    try { return { raw, decoded: decodedSave(raw, world) }; } catch { bad = true; }
  }
  return fail(bad ? 'All three checkpoints in this campaign are unreadable. Download the original records before starting over.' : 'This campaign has no saved checkpoint yet.');
}
function basePrefix(prefix: string): string {
  const base = campaignPrefix(prefix);
  if (!isKnownCampaignPrefix(base) || prefix !== base && !/^free-roam:[a-z0-9-]{1,64}:$/.test(prefix.slice(base.length))) fail('Unknown saved campaign source.');
  return base;
}
function captureFrom(storage: SaveStorage, world: WorldDefinition, prefix: string, archiveName: string, savedAt: number,
  generation?: 0 | 1 | 2): ReturnType<typeof validateBundle> {
  const base = basePrefix(prefix), read = sourceReader(storage), get = (key: string) => read.get(key);
  const campaign = latest(get, base, world);
  const activeId = get(base + 'active-free-roam');
  const useFree = prefix !== base || !!activeId && campaign.decoded.checkpoint.regional?.storm?.id === activeId;
  const currentPrefix = useFree ? prefix !== base ? prefix : base + 'free-roam:' + activeId + ':' : base;
  const selectedRaw = generation === undefined ? latest(get, currentPrefix, world).raw : get(currentPrefix + generation);
  if (selectedRaw === null) return fail('This checkpoint generation is empty.');
  const selected = saveBytes(selectedRaw, world, 'Selected checkpoint');
  const main = useFree ? campaign : { raw: selectedRaw, decoded: selected };
  const q = main.decoded.checkpoint.regional?.storm;
  let ferry: string | null = null, freeRoam: string | null = null;
  const endings: FerryDestination[] = [];
  if (q?.sealed) {
    ferry = get(base + 'ferry:' + q.id);
    // A terminal checkpoint is itself a decision snapshot if the companion write was interrupted.
    if (ferry === null && q.beat === 'terminal' && !main.decoded.checkpoint.regional?.finale) ferry = main.raw;
    for (const route of routes) {
      const mark = get(base + 'ending:' + q.id + ':' + route);
      if (mark !== null && mark !== '' && mark !== route) fail('A completed ending record is unreadable. Keep the original browser data for recovery.');
      if (mark === route) endings.push(route);
    }
    const sandbox = base + 'free-roam:' + q.id + ':';
    if (useFree) freeRoam = selectedRaw;
    else if ([0, 1, 2].some(slot => get(sandbox + slot) !== null)) freeRoam = latest(get, sandbox, world).raw;
  }
  if (useFree && (!q?.sealed || !selected.checkpoint.regional?.sandboxFerry)) fail('The selected free-roam copy has no matching saved campaign.');
  const validated = validateBundle({ format: 'rising-tides-campaign', version: 1, name: archiveName, savedAt,
    campaign: main.raw, ferry, freeRoam, activeMode: useFree ? 'free-roam' : 'campaign', endings }, world);
  read.verify();
  return validated;
}
export function captureArchive(storage: SaveStorage, world: WorldDefinition, prefix: string, archiveName: string, now = Date.now()): ArchiveBundle {
  return captureFrom(storage, world, prefix, name(archiveName), now).bundle;
}

export function readArchiveSlot(storage: SaveStorage, world: WorldDefinition, id: ArchiveSlotId, expectedToken?: string | null): ArchiveBundle {
  const raw = storage.getItem(slotKey(id));
  if (expectedToken !== undefined && raw !== expectedToken) fail('This saved-game slot changed in another tab. Refresh the archive before continuing.');
  if (!raw) return fail('This saved-game slot is empty.');
  return decodeArchive(raw, world);
}
/** One slot, decoded once. Unreadable bytes stay listed under their original token. */
export function readArchiveEntry(storage: SaveStorage, world: WorldDefinition, id: ArchiveSlotId): ArchiveEntry {
  const raw = storage.getItem(slotKey(id));
  if (!raw) return { id, name: slotName(id), status: 'empty', token: raw };
  try {
    const parsed = parseArchive(raw, world);
    return { id, name: parsed.bundle.name, status: 'ready', token: raw, summary: summaryFrom(parsed.bundle, parsed.active) };
  } catch (error) { return { id, name: slotName(id), status: 'corrupt', token: raw, error: message(error) }; }
}
export function listArchive(storage: SaveStorage, world: WorldDefinition): ArchiveEntry[] {
  return ARCHIVE_SLOT_IDS.map(id => readArchiveEntry(storage, world, id));
}
export function saveArchiveSlot(storage: SaveStorage, world: WorldDefinition, id: ArchiveSlotId, bundle: ArchiveBundle, expectedToken: string | null): ArchiveEntry {
  const key = slotKey(id), validated = validateBundle(bundle, world), raw = encodeArchive(validated.bundle), previous = storage.getItem(key);
  if (previous !== expectedToken) fail('This saved-game slot changed in another tab. Refresh the archive before saving.');
  if (previous) {
    try { decodeArchive(previous, world); }
    catch { fail('This slot contains an unreadable record. Download the original, then explicitly delete the slot before reusing it.'); }
  }
  if (storage.getItem(key) !== expectedToken) fail('This saved-game slot changed while it was checked. Refresh the archive before saving.');
  reserveRoom(storage, raw.length - (previous?.length ?? 0), Math.max(liveCheckpointLength(storage), activeRaw(validated.bundle).length));
  storage.setItem(key, raw);
  if (storage.getItem(key) !== raw) fail('The saved-game slot could not be verified. Refresh the archive and keep the current game open.');
  return { id, name: bundle.name, status: 'ready', token: raw, summary: summaryFrom(validated.bundle, validated.active) };
}
export function renameArchiveSlot(storage: SaveStorage, world: WorldDefinition, id: ArchiveSlotId, newName: string, expectedToken: string | null): ArchiveEntry {
  const bundle = readArchiveSlot(storage, world, id, expectedToken);
  return saveArchiveSlot(storage, world, id, { ...bundle, name: name(newName) }, expectedToken);
}
export function deleteArchiveSlot(storage: SaveStorage, id: ArchiveSlotId, expectedToken: string | null): void {
  const key = slotKey(id);
  if (storage.getItem(key) !== expectedToken) fail('This saved-game slot changed in another tab. Refresh the archive before deleting.');
  if (storage.removeItem) storage.removeItem(key); else storage.setItem(key, '');
  if (storage.getItem(key)) fail('The saved-game slot could not be removed.');
}

export function readRecoveryArchive(storage: SaveStorage, world: WorldDefinition, prefix: string): ArchiveRecoveryEntry[] {
  const base = basePrefix(prefix);
  let effective = prefix;
  // Keep every raw generation visible even when all three checkpoints are corrupt.
  try {
    const primary = latest(key => storage.getItem(key), base, world), activeId = storage.getItem(base + 'active-free-roam');
    if (prefix === base && activeId && primary.decoded.checkpoint.regional?.storm?.id === activeId) effective = base + 'free-roam:' + activeId + ':';
  } catch { /* Per-generation cards below retain the unreadable source bytes. */ }
  return ([0, 1, 2] as const).map((generation): ArchiveRecoveryEntry => {
    const id = `checkpoint-${generation}` as ArchiveRecoveryEntry['id'];
    const archiveName = generation === 0 ? 'Continue checkpoint' : `Recovery checkpoint ${generation}`;
    const raw = storage.getItem(effective + generation);
    if (raw === null) return { id, generation, name: archiveName, status: 'empty', token: null };
    try {
      const captured = captureFrom(storage, world, effective, archiveName, checkpointSavedAt(storage, effective, raw), generation);
      if (storage.getItem(effective + generation) !== raw) fail('This checkpoint changed while it was read. Refresh Saved games.');
      return { id, generation, name: archiveName, status: 'ready', token: raw, bundle: captured.bundle, summary: summaryFrom(captured.bundle, captured.active) };
    } catch (error) { return { id, generation, name: archiveName, status: 'corrupt', token: raw, error: message(error) }; }
  });
}
export const listCheckpointRecovery = readRecoveryArchive;

interface ProfileManifest { owner: typeof PROFILE_OWNER; version: 1; keys: string[] }
function validSuffix(suffix: string): boolean {
  return /^[012]$/.test(suffix) || suffix === 'active-free-roam'
    || /^ferry:[a-z0-9-]{1,64}$/.test(suffix) || /^ending:[a-z0-9-]{1,64}:(books|city|dawn)$/.test(suffix)
    || /^free-roam:[a-z0-9-]{1,64}:[012]$/.test(suffix);
}
/** Only an owned, inactive bank may be reclaimed; active and previous banks never enter here. */
function clearProfile(storage: SaveStorage, prefix: string): void {
  const raw = storage.getItem(prefix + PROFILE_MANIFEST);
  if (raw === null) {
    if ([0, 1, 2].some(slot => storage.getItem(prefix + slot) !== null)) fail('An archive staging bank contains unrecognized data. Export your saves before clearing browser storage.');
    // Leftovers of an interrupted release must not attach old ferry or ending records to the next campaign.
    for (const key of storageKeys(storage, prefix) ?? []) storage.removeItem?.(key);
    return;
  }
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { return fail('An archive staging record is unreadable. Your current campaign is unchanged.'); }
  const manifest = record(parsed, 'Archive staging record');
  exact(manifest, ['owner', 'version', 'keys'], 'Archive staging record');
  if (manifest.owner !== PROFILE_OWNER || manifest.version !== 1 || !Array.isArray(manifest.keys) || manifest.keys.length > 16
    || new Set(manifest.keys).size !== manifest.keys.length || manifest.keys.some(key => typeof key !== 'string' || !validSuffix(key))) fail('An archive staging record is invalid. Your current campaign is unchanged.');
  if (!storage.removeItem) fail('This storage cannot release an inactive campaign. Export your saves or use another browser.');
  const keys = new Set<string>([...manifest.keys as string[], '0', '1', '2', 'active-free-roam']);
  const addFerry = (id: string) => {
    keys.add('ferry:' + id);
    for (const route of routes) keys.add('ending:' + id + ':' + route);
    for (const slot of [0, 1, 2]) keys.add('free-roam:' + id + ':' + slot);
  };
  for (const key of manifest.keys as string[]) {
    const match = /^(?:ferry|ending|free-roam):([a-z0-9-]{1,64})(?::|$)/.exec(key);
    if (match) addFerry(match[1]);
  }
  // An early archived campaign can reach the ferry later. Read only identifiers inside this owned bank.
  for (const slot of [0, 1, 2]) {
    const checkpoint = storage.getItem(prefix + slot);
    if (!checkpoint) continue;
    try {
      const data = JSON.parse(checkpoint), id: unknown = data?.checkpoint?.regional?.storm?.id;
      if (typeof id === 'string' && /^[a-z0-9-]{1,64}$/.test(id)) addFerry(id);
    } catch { /* The manifest still owns the bounded checkpoint keys. */ }
  }
  for (const suffix of keys) storage.removeItem!(prefix + suffix);
  // Also release what the bank accumulated outside the manifest, such as an abandoned crossing's
  // ferry, ending and free-roam records. The manifest goes last so an interrupted release stays reclaimable.
  for (const key of storageKeys(storage, prefix) ?? []) if (key !== prefix + PROFILE_MANIFEST) storage.removeItem!(key);
  storage.removeItem!(prefix + PROFILE_MANIFEST);
}

/** Stage and verify a complete campaign before the selection write; retain the old Continue data.
 * The browser host serializes all archive mutations through the shared Web Lock. */
export function activateArchive(storage: SaveStorage, world: WorldDefinition, input: ArchiveBundle,
  expectedActiveToken: string | null = getArchiveSelectionToken(storage)): ArchiveActivation {
  const { bundle, campaign } = validateBundle(input, world);
  if (getArchiveSelectionToken(storage) !== expectedActiveToken) fail('The selected campaign changed in another tab. Refresh Saved games before loading.');
  let selection: ReturnType<typeof readArchiveSelection> = null;
  const corruptSelection = archiveSelectionNeedsRecovery(storage);
  try { selection = readArchiveSelection(expectedActiveToken); } catch { /* Retain every unselected bank. */ }
  const current = corruptSelection ? null : getCurrentArchivePrefix(storage, world);
  const prefix = ARCHIVE_PROFILE_PREFIXES.find(candidate => candidate !== current && candidate !== selection?.previous
    && (!corruptSelection || storage.getItem(candidate + PROFILE_MANIFEST) === null && [0, 1, 2].every(slot => storage.getItem(candidate + slot) === null)));
  if (!prefix) return fail('The selected campaign record is damaged and all recovery banks contain data. Export your saved games and original checkpoints before resetting browser storage.');
  if (getArchiveSelectionToken(storage) !== expectedActiveToken) fail('The selected campaign changed before staging. Refresh Saved games before loading.');
  clearProfile(storage, prefix);
  const payload = new Map<string, string>([['0', bundle.campaign]]);
  const id = campaign.checkpoint.regional?.storm?.id;
  if (bundle.ferry && id) payload.set('ferry:' + id, bundle.ferry);
  if (id) for (const route of bundle.endings) payload.set('ending:' + id + ':' + route, route);
  if (bundle.freeRoam && id) payload.set('free-roam:' + id + ':0', bundle.freeRoam);
  if (bundle.activeMode === 'free-roam' && id) payload.set('active-free-roam', id);
  const manifest: ProfileManifest = { owner: PROFILE_OWNER, version: 1, keys: [...payload.keys()] };
  const manifestRaw = JSON.stringify(manifest);
  let growth = manifestRaw.length;
  for (const value of payload.values()) growth += value.length;
  reserveRoom(storage, growth, activeRaw(bundle).length);
  storage.setItem(prefix + PROFILE_MANIFEST, manifestRaw);
  if (storage.getItem(prefix + PROFILE_MANIFEST) !== manifestRaw) fail('The staging record could not be verified. Your current campaign is unchanged.');
  for (const [suffix, value] of payload) {
    storage.setItem(prefix + suffix, value);
    if (storage.getItem(prefix + suffix) !== value) fail('The staged campaign could not be verified. Your current campaign is unchanged.');
  }
  for (const [suffix, value] of payload) if (storage.getItem(prefix + suffix) !== value) fail('The staged campaign changed before loading. Your current campaign is unchanged.');
  if (getArchiveSelectionToken(storage) !== expectedActiveToken) fail('The selected campaign changed in another tab. Refresh Saved games before loading.');
  const selectionToken = selectCurrentShift(storage, prefix, expectedActiveToken, current);
  return { prefix: bundle.activeMode === 'free-roam' ? prefix + 'free-roam:' + id + ':' : prefix,
    raw: bundle.activeMode === 'free-roam' ? bundle.freeRoam! : bundle.campaign, selectionToken };
}

/** Make a game that is already kept whole on this device the Continue game again, in place.
 * Nothing is copied or cleared, so returning to an earlier game never reclaims another bank,
 * and a lost selection can be repaired without guessing. Reloading the current game keeps
 * the selection unchanged. */
export function selectArchiveCampaign(storage: SaveStorage, world: WorldDefinition, prefix: string, expectedToken: string | null): string {
  if (basePrefix(prefix) !== prefix) fail('Unknown saved campaign source.');
  latest(key => storage.getItem(key), prefix, world);
  if (getArchiveSelectionToken(storage) !== expectedToken) fail('Your saves changed in another tab. Refresh and try again.');
  let current: string | null = null;
  try { current = archiveSelectionNeedsRecovery(storage) ? null : getCurrentArchivePrefix(storage, world); } catch { current = null; }
  if (current === prefix && expectedToken !== null) return expectedToken;
  return selectCurrentShift(storage, prefix, expectedToken, current === prefix ? null : current);
}

/** Checkpoints that autosave set aside because they could not be read: export or delete only. */
export function deleteSetAsideRecord(storage: SaveStorage, key: string, expectedToken: string | null): void {
  if (!key.startsWith(UNREADABLE_PREFIX) || !/^[0-9a-f]{1,8}(?::\d{1,2})?$/.test(key.slice(UNREADABLE_PREFIX.length))) fail('Unknown set-aside record.');
  if (expectedToken === null || storage.getItem(key) !== expectedToken) fail('This record changed in another tab. Refresh and try again.');
  if (!storage.removeItem) fail('This browser cannot remove the record.');
  storage.removeItem(key);
  if (storage.getItem(key) !== null) fail('The record could not be removed.');
}
