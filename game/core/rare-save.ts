import { rareDefinition, RARE_EVENTS } from '../rare-events';
import { isLongId } from '../rare-types';
import { MARINE_BOUNDS, supportsMarineWorld } from '../marine-world';
import type { LongRecord, LongRunNotes, Protagonist, ProtagonistState, RareId, RareMemory, RareRecord, RareRun, RareState } from '../rare-types';
import type { NpcSnapshot, Vec2, VehicleSnapshot, WorldDefinition } from './types';

type Reject = (message: string) => never;
type VehicleReader = (value: unknown, world: WorldDefinition, label: string, minimumHealth: number) => VehicleSnapshot;
const idPattern = /^[a-z0-9-]{1,40}$/;
export function readRare(value: unknown, w: WorldDefinition, readVehicle: VehicleReader, fail: Reject): RareState | undefined {
  if (value === undefined) return;
  const obj = (raw: unknown, label: string): Record<string, unknown> => raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : fail(`Invalid ${label}.`);
  const num = (raw: unknown, label: string, min = 0, max = 1e8, integer = false): number => typeof raw === 'number'
    && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isInteger(raw)) ? raw : fail(`Invalid ${label}.`);
  const bool = (raw: unknown, label: string): boolean => typeof raw === 'boolean' ? raw : fail(`Invalid ${label}.`);
  const str = (raw: unknown, label: string, max = 1200): string => typeof raw === 'string' && raw.length <= max ? raw : fail(`Invalid ${label}.`);
  const id = (raw: unknown): RareId => typeof raw === 'string' && rareDefinition(raw) ? raw as RareId : fail('Unknown rare event.');
  const point = (raw: unknown): Vec2 => { const p = obj(raw, 'encounter position'); return {
    x: num(p.x, 'encounter X', w.bounds.minX, w.bounds.maxX), z: num(p.z, 'encounter Z', w.bounds.minZ, w.bounds.maxZ) }; };
  const memory = (raw: Record<string, unknown>): RareMemory => {
    const readMap = <T>(data: unknown, read: (value: unknown, key: string) => T): Record<string, T> => {
      const source = obj(data, 'encounter memory'), entries = Object.entries(source);
      if (entries.length > 128) fail('Encounter memory is too large.');
      const result: Record<string, T> = {};
      for (const [key, value] of entries) {
        if (!/^[a-zA-Z0-9_:.-]{1,80}$/.test(key) || ['__proto__', 'constructor', 'prototype'].includes(key)) fail('Invalid encounter memory key.');
        result[key] = read(value, key);
      }
      return result;
    };
    return { flags: readMap(raw.flags, bool), values: readMap(raw.values, (v, k) => num(v, k, -1e8)), text: readMap(raw.text, str) };
  };
  const source = obj(value, 'rare-event progress');
  // Version 1 predates long events; it migrates forward without advancing time or choosing an offer.
  if (source.version !== 1 && source.version !== 2) fail('Unknown rare-event version.');
  const legacy = source.version === 1;
  const strings = (raw: unknown, label: string, limit: number, length: number): string[] => {
    if (!Array.isArray(raw) || raw.length > limit || raw.some(item => typeof item !== 'string' || item.length > length)) return fail(`Invalid ${label}.`);
    return [...raw] as string[];
  };
  const notes = (raw: unknown): LongRunNotes => {
    const n = obj(raw, 'long-event notes');
    const result: LongRunNotes = { notes: strings(n.notes, 'long-event recap', 8, 300), played: strings(n.played, 'long-event cue history', 72, 80) };
    if (n.where !== undefined) result.where = str(n.where, 'paused place', 80);
    return result;
  };
  const ids = (raw: unknown, label: string): string[] => {
    if (!Array.isArray(raw) || raw.length > 24 || raw.some(key => typeof key !== 'string' || !idPattern.test(key)) || new Set(raw).size !== raw.length) return fail(`Invalid encounter ${label}.`);
    return raw as string[];
  };
  const readRun = (raw: unknown, label: string): RareRun => {
    const run = obj(raw, label), eventId = id(run.id), def = rareDefinition(eventId)!;
    if (run.owner !== def.owner) fail('An encounter run has the wrong protagonist.');
    const result: RareRun = { ...memory(run), id: eventId, owner: def.owner, episode: num(run.episode, 'active episode', 0, def.episodes - 1, true),
      stage: num(run.stage, 'encounter stage', 0, 100, true), elapsed: num(run.elapsed, 'encounter time'),
      stageTime: num(run.stageTime, 'encounter stage time'), progress: num(run.progress, 'encounter progress', 0, 1),
      origin: point(run.origin), actors: ids(run.actors, 'actors'), vehicles: ids(run.vehicles, 'vehicles') };
    if (def.long) {
      if (result.stage >= def.long.chapters[result.episode].stages.length) fail('A long-event run names an unknown stage.');
      result.long = run.long === undefined ? { notes: [], played: [] } : notes(run.long);
    } else if (run.long !== undefined) fail('Only long events keep chapter notes.');
    if (result.stageTime > result.elapsed + .01) fail('An encounter run contradicts its own clock.');
    return result;
  };
  const eligibleTime = num(source.eligibleTime, 'encounter play time'), records: RareState['records'] = {};
  const readLong = (raw: unknown, eventId: RareId, record: RareRecord): LongRecord => {
    const def = rareDefinition(eventId)!, meta = def.long!;
    if (raw === undefined) {
      if (record.episode !== 0 || record.visits !== 0) fail('A long event lost its chapter history.');
      return { revision: meta.revision, chapters: [], terminal: '', ending: '', suspended: null, readyAt: -1, recap: [], effects: [] };
    }
    const l = obj(raw, 'long-event record');
    const revision = num(l.revision, 'long-event revision', 1, 1000, true);
    if (revision > meta.revision) fail('This long event was saved by a newer build.');
    if (!Array.isArray(l.chapters) || l.chapters.length > meta.chapters.length) fail('Invalid long-event chapters.');
    const chapters = (l.chapters as unknown[]).map((entry, index) => {
      const chapter = obj(entry, 'long-event chapter');
      const outcome = str(chapter.outcome, 'chapter outcome', 60), terminal = bool(chapter.terminal, 'chapter closure');
      if (num(chapter.chapter, 'chapter index', 0, 2, true) !== index) fail('Long-event chapters are out of order.');
      const known = outcome === 'withdrawn' || !!meta.outcomes[outcome];
      if (terminal ? !known || outcome !== 'withdrawn' && !meta.outcomes[outcome].terminal
        : index < meta.chapters.length - 1 ? outcome !== `c${index + 1}` : !known || meta.outcomes[outcome].terminal) fail('A long-event chapter names an unknown outcome.');
      if (terminal && index !== (l.chapters as unknown[]).length - 1) fail('A long event continued after its closure.');
      return { chapter: index, outcome, terminal, payout: num(chapter.payout, 'chapter payout', 0, 100_000, true) };
    });
    const last = chapters.at(-1), terminal = str(l.terminal, 'long-event closure', 60), ending = str(l.ending, 'long-event ending', 60);
    if (terminal !== (last?.terminal ? last.outcome : '')) fail('A long-event closure disagrees with its chapters.');
    if (ending !== (!last?.terminal && chapters.length === meta.chapters.length ? last!.outcome : '')) fail('A long-event ending disagrees with its chapters.');
    const suspended = l.suspended === null ? null : readRun(l.suspended, 'paused long-event chapter');
    if (suspended && (suspended.id !== eventId || suspended.episode !== chapters.length || terminal || chapters.length >= meta.chapters.length)) fail('A paused chapter contradicts its story.');
    return { revision, chapters, terminal, ending, suspended, readyAt: num(l.readyAt, 'appointment age', -1, eligibleTime + 1),
      recap: strings(l.recap, 'long-event recap', 12, 300), effects: strings(l.effects, 'long-event effects', 32, 80) };
  };
  const entries = Object.entries(obj(source.records, 'encounter records'));
  if (entries.length > RARE_EVENTS.length) fail('Too many encounter records.');
  for (const [key, raw] of entries) {
    const eventId = id(key), def = rareDefinition(eventId)!, record = obj(raw, 'encounter record');
    records[eventId] = { ...memory(record), episode: num(record.episode, 'encounter episode', 0, def.episodes, true),
      known: bool(record.known, 'encounter discovery'), completed: bool(record.completed, 'encounter completion'),
      outcome: str(record.outcome, 'encounter outcome'), nextAt: num(record.nextAt, 'encounter appointment', 0, eligibleTime + 3600),
      leftSite: bool(record.leftSite, 'encounter revisit'), visits: num(record.visits, 'encounter visits', 0, def.episodes, true) };
    const r = records[eventId]!;
    if (r.completed && (!r.known || r.episode === 0) || r.visits > r.episode) fail('Inconsistent encounter completion.');
    if (isLongId(eventId)) {
      if (legacy) fail('Long events need a newer rare-event payload.');
      const long = r.long = readLong(record.long, eventId, r);
      if (r.episode !== long.chapters.length || r.visits !== long.chapters.length) fail('A long event miscounts its chapters.');
      if (r.completed !== (!!long.terminal || long.chapters.length === def.long!.chapters.length)) fail('A long event miscounts its completion.');
      if (long.chapters.length && !r.known) fail('A settled long event was never discovered.');
    } else if (record.long !== undefined) fail('Only long events keep chapter records.');
  }
  const offers = obj(source.offers, 'character encounter offers');
  const offerFor = (owner: Protagonist): RareId | null => {
    if (offers[owner] === null) return null;
    const eventId = id(offers[owner]), def = rareDefinition(eventId)!, record = records[eventId];
    if (def.owner !== owner || !record?.known || record.completed) fail('An encounter offer belongs to the wrong character.');
    return eventId;
  };
  let active: RareRun | null = null;
  if (source.active !== null) {
    active = readRun(source.active, 'active encounter');
    const record = records[active.id];
    if (!record?.known || record.completed || active.episode !== record.episode || record.long?.suspended) fail('An active encounter contradicts its record.');
  }
  // One paused long chapter per protagonist; it is never also the active chapter.
  for (const owner of ['mara', 'kian'] as const) {
    if (Object.values(records).filter(record => record?.long?.suspended?.owner === owner).length > 1) fail('A protagonist holds two paused chapters.');
  }
  if (!Array.isArray(source.actors) || source.actors.length > 128) fail('Too many encounter actors.');
  const actors = (source.actors as unknown[]).map(raw => {
    const p = obj(raw, 'encounter actor'), actorId = str(p.id, 'encounter actor identity', 40);
    if (!/^rare-[a-z0-9-]+$/.test(actorId) || p.role !== 'incident-local' && p.role !== 'incident-hostile') fail('Unknown encounter actor.');
    const modes: NpcSnapshot['mode'][] = ['patrol','suspicious','chase','windup','stunned','retreat','waiting','following','riding','safe','downed'];
    if (!modes.includes(p.mode as NpcSnapshot['mode'])) fail('Unknown encounter actor state.');
    const attachment = p.vehicleId === null ? null : str(p.vehicleId, 'actor vehicle', 40);
    if (attachment !== null && !idPattern.test(attachment)) fail('Invalid encounter actor vehicle.');
    return { ...point(p), id: actorId, role: p.role as NpcSnapshot['role'], mode: p.mode as NpcSnapshot['mode'],
      heading: num(p.heading, 'actor heading', -Math.PI * 2, Math.PI * 2), health: num(p.health, 'actor health', 0, 100),
      awareness: num(p.awareness, 'actor awareness', 0, 1), attackCooldown: num(p.attackCooldown, 'actor attack', 0, 60),
      actionTimer: num(p.actionTimer, 'actor action', 0, 60), stunTimer: num(p.stunTimer, 'actor stun', 0, 60),
      searchTimer: num(p.searchTimer, 'actor search', 0, 60), damageCooldown: num(p.damageCooldown, 'actor injury', 0, 60),
      patrolIndex: num(p.patrolIndex, 'actor waypoint', 0, 100, true), lastKnown: point(p.lastKnown), vehicleId: attachment } satisfies NpcSnapshot;
  });
  if (new Set(actors.map(p => p.id)).size !== actors.length) fail('Duplicate encounter actor.');
  if (!Array.isArray(source.vehicles) || source.vehicles.length > 48) fail('Too many encounter vehicles.');
  const vehicles = (source.vehicles as unknown[]).map(raw => readVehicle(raw, w, 'Encounter vehicle', 0));
  if (new Set(vehicles.map(v => v.id)).size !== vehicles.length) fail('Duplicate encounter vehicle.');
  if (active?.actors.some(key => !actors.some(p => p.id === key)) || active?.vehicles.some(key => !vehicles.some(v => v.id === key))) fail('An active encounter is missing its cast or transport.');
  // A paused chapter's cast may have left; resuming re-stages anyone missing, never someone recorded as dead.
  if (!Array.isArray(source.wrecks) || source.wrecks.length > 6) fail('Invalid abandoned-vehicle history.');
  const wrecks = (source.wrecks as unknown[]).map(raw => {
    const v = obj(raw, 'abandoned vehicle');
    if (v.owner !== 'mara' && v.owner !== 'kian') fail('Unknown vehicle provenance.');
    return { ...readVehicle(v, w, 'Abandoned vehicle', 0), owner: v.owner as Protagonist,
      abandonedAt: num(v.abandonedAt, 'abandoned time'), radio: str(v.radio, 'remembered radio', 100) };
  });
  return { version: 2, rng: num(source.rng, 'encounter seed', 0, 0xffffffff, true), eligibleTime,
    streak: legacy ? 0 : num(source.streak, 'appointment fairness', 0, 100, true),
    cooldown: num(source.cooldown, 'encounter quiet interval', 0, 3600), offer: source.offer === null ? null : id(source.offer),
    offers: { mara: offerFor('mara'), kian: offerFor('kian') }, active, records, actors, vehicles, wrecks,
    revision: num(source.revision, 'encounter revision', 0, 1e9, true) };
}

export function readProtagonists(value: unknown, w: WorldDefinition, fail: Reject): ProtagonistState | undefined {
  if (value === undefined) return;
  const obj = (raw: unknown): Record<string, unknown> => raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : fail('Invalid protagonist state.');
  const num = (raw: unknown, min: number, max: number): number => typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max ? raw : fail('Invalid protagonist position.');
  const source = obj(value), poses = obj(source.poses);
  if (source.active !== 'mara' && source.active !== 'kian') fail('Unknown protagonist.');
  const pose = (owner: Protagonist) => {
    const p = obj(poses[owner]);
    if (p.vehicleId !== null && (typeof p.vehicleId !== 'string' || !idPattern.test(p.vehicleId))) fail('Invalid protagonist vehicle.');
    return { x: num(p.x, w.bounds.minX, w.bounds.maxX), z: num(p.z, w.bounds.minZ, p.vehicleId && supportsMarineWorld(w) ? Math.max(w.bounds.maxZ, MARINE_BOUNDS.maxZ) : w.bounds.maxZ),
      heading: num(p.heading, -Math.PI * 2, Math.PI * 2), health: num(p.health, 0, 100), vehicleId: p.vehicleId as string | null };
  };
  const mara = pose('mara'), kian = pose('kian');
  if (mara.vehicleId && mara.vehicleId === kian.vehicleId) fail('Two protagonists cannot occupy the same driver seat.');
  if (source.companionRetired !== undefined && typeof source.companionRetired !== 'boolean') fail('Invalid companion handoff.');
  return { active: source.active as Protagonist, poses: { mara, kian }, switchedAt: num(source.switchedAt, 0, 1e8),
    ...(source.companionRetired === undefined ? {} : { companionRetired: source.companionRetired as boolean }) };
}
