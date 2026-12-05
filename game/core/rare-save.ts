import { rareDefinition, RARE_EVENTS } from '../rare-events';
import { MARINE_BOUNDS, supportsMarineWorld } from '../marine-world';
import type { Protagonist, ProtagonistState, RareId, RareMemory, RareRecord, RareRun, RareState } from '../rare-types';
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
  if (source.version !== 1) fail('Unknown rare-event version.');
  const eligibleTime = num(source.eligibleTime, 'encounter play time'), records: RareState['records'] = {};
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
    const run = obj(source.active, 'active encounter'), eventId = id(run.id), def = rareDefinition(eventId)!;
    if (run.owner !== def.owner) fail('The active encounter has the wrong protagonist.');
    const ids = (raw: unknown, label: string): string[] => {
      if (!Array.isArray(raw) || raw.length > 24 || raw.some(key => typeof key !== 'string' || !idPattern.test(key)) || new Set(raw).size !== raw.length) return fail(`Invalid encounter ${label}.`);
      return raw as string[];
    };
    active = { ...memory(run), id: eventId, owner: def.owner, episode: num(run.episode, 'active episode', 0, def.episodes - 1, true),
      stage: num(run.stage, 'encounter stage', 0, 100, true), elapsed: num(run.elapsed, 'encounter time'),
      stageTime: num(run.stageTime, 'encounter stage time'), progress: num(run.progress, 'encounter progress', 0, 1),
      origin: point(run.origin), actors: ids(run.actors, 'actors'), vehicles: ids(run.vehicles, 'vehicles') };
    if (!records[eventId]?.known || records[eventId]?.completed || active.episode !== records[eventId]?.episode || active.stageTime > active.elapsed + .01) fail('An active encounter contradicts its record.');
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
  if (!Array.isArray(source.wrecks) || source.wrecks.length > 6) fail('Invalid abandoned-vehicle history.');
  const wrecks = (source.wrecks as unknown[]).map(raw => {
    const v = obj(raw, 'abandoned vehicle');
    if (v.owner !== 'mara' && v.owner !== 'kian') fail('Unknown vehicle provenance.');
    return { ...readVehicle(v, w, 'Abandoned vehicle', 0), owner: v.owner as Protagonist,
      abandonedAt: num(v.abandonedAt, 'abandoned time'), radio: str(v.radio, 'remembered radio', 100) };
  });
  return { version: 1, rng: num(source.rng, 'encounter seed', 0, 0xffffffff, true), eligibleTime,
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
