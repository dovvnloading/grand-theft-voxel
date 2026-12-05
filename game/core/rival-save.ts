import { CRIME_GANGS, crimeGang } from '../city-crime-content';
import { districtAt } from '../city-content';
import { RIVAL_LIMITS, RIVAL_RANKS, rivalMeeting } from '../rival-content';
import type { RivalCaptain, RivalCrew, RivalOperation, RivalProgress, RivalRecord } from '../rival-types';

type Fail = (message: string) => never;

/** Rival memory is authoritative world history. Missing data is an older save;
 * malformed present data must never silently resurrect a captain or repay a job. */
const record = (value: unknown, label: string, fail: Fail): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown> : fail(`Invalid underworld ${label}.`);

const number = (value: unknown, label: string, fail: Fail, min: number, max: number, integer = false): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max && (!integer || Number.isSafeInteger(value))
    ? value : fail(`Underworld ${label} is out of range.`);

const text = (value: unknown, label: string, fail: Fail, max: number): string =>
  typeof value === 'string' && value.length > 0 && value.length <= max && !/[\u0000-\u001f\u007f]/.test(value)
    ? value : fail(`Invalid underworld ${label}.`);

const flag = (value: unknown, label: string, fail: Fail): boolean =>
  typeof value === 'boolean' ? value : fail(`Invalid underworld ${label}.`);

function only(source: Record<string, unknown>, keys: readonly string[], label: string, fail: Fail): void {
  if (Object.keys(source).some(key => !keys.includes(key))) fail(`Unknown underworld ${label} field.`);
}

function choice<T extends string>(value: unknown, values: readonly T[], label: string, fail: Fail): T {
  return typeof value === 'string' && values.includes(value as T) ? value as T : fail(`Unknown underworld ${label}.`);
}

/** Read only durable identities and receipts. Actors, navigation and police heat
 * belong to the current street scene and must never be smuggled into a save. */
export function readRivals(value: unknown, time: number, fail: Fail): RivalProgress | undefined {
  if (value === undefined) return;
  const source = record(value, 'record', fail);
  only(source, ['version', 'seed', 'serial', 'revision', 'crews', 'archive', 'history', 'operation'], 'record', fail);
  if (source.version !== 1) fail('Unsupported underworld record.');
  const seed = number(source.seed, 'seed', fail, 0, 0xffffffff, true);
  const serial = number(source.serial, 'serial', fail, 0, RIVAL_LIMITS.records, true);
  const revision = number(source.revision, 'revision', fail, 0, 1_000_000_000, true);
  const gangId = (raw: unknown): string => typeof raw === 'string' && crimeGang(raw) ? raw : fail('Unknown underworld crew.');
  const seenCaptains = new Set<string>();

  const captain = (raw: unknown, expectedGang?: string): RivalCaptain => {
    const row = record(raw, 'captain', fail);
    only(row, ['id', 'gangId', 'name', 'epithet', 'generation', 'discovered', 'encounters', 'wins', 'defeats',
      'rank', 'grudge', 'method', 'scars', 'lastMemory', 'recoverUntil', 'status'], 'captain', fail);
    const gang = gangId(row.gangId);
    if (expectedGang && gang !== expectedGang) fail('A captain is attached to the wrong crew.');
    const generation = number(row.generation, 'captain generation', fail, 0, RIVAL_LIMITS.generations, true);
    const id = `${gang}-${generation}`;
    if (row.id !== id || seenCaptains.has(id)) fail('Unknown or duplicate underworld captain identity.');
    seenCaptains.add(id);
    if (!Array.isArray(row.scars) || row.scars.length > RIVAL_LIMITS.scars) return fail('Too many underworld scars.');
    const scars = row.scars.map(scar => text(scar, 'scar', fail, 60));
    if (new Set(scars).size !== scars.length) fail('Duplicate underworld scar.');
    return {
      id, gangId: gang, generation, name: text(row.name, 'captain name', fail, 80), epithet: text(row.epithet, 'epithet', fail, 60),
      discovered: flag(row.discovered, 'discovery', fail),
      encounters: number(row.encounters, 'encounters', fail, 0, 1_000_000, true),
      wins: number(row.wins, 'wins', fail, 0, 1_000_000, true), defeats: number(row.defeats, 'defeats', fail, 0, 1_000_000, true),
      rank: number(row.rank, 'rank', fail, 0, RIVAL_RANKS.length - 1, true), grudge: number(row.grudge, 'grudge', fail, 0, 100),
      method: row.method === null ? null : choice(row.method, ['firearm', 'melee', 'vehicle', 'reported'] as const, 'learned method', fail),
      scars, lastMemory: text(row.lastMemory, 'memory', fail, 240),
      recoverUntil: number(row.recoverUntil, 'recovery time', fail, 0, time + RIVAL_LIMITS.recovery + .001),
      status: choice(row.status, ['active', 'recovering', 'dead'] as const, 'captain status', fail),
    };
  };

  const crewRows = record(source.crews, 'crews', fail);
  if (Object.keys(crewRows).length !== CRIME_GANGS.length || Object.keys(crewRows).some(id => !crimeGang(id)))
    fail('The underworld roster must contain each known crew exactly once.');
  const crews: Record<string, RivalCrew> = {};
  for (const gang of CRIME_GANGS) {
    const row = record(crewRows[gang.id], 'crew', fail);
    only(row, ['captain', 'power', 'intel', 'suppressedUntil', 'operationCooldownUntil'], 'crew', fail);
    crews[gang.id] = {
      captain: captain(row.captain, gang.id), power: number(row.power, 'crew power', fail, 0, 100),
      intel: number(row.intel, 'intelligence', fail, 0, RIVAL_LIMITS.intel, true),
      suppressedUntil: number(row.suppressedUntil, 'suppression time', fail, 0, time + RIVAL_LIMITS.suppression + .001),
      operationCooldownUntil: number(row.operationCooldownUntil, 'operation cooldown', fail, 0, time + RIVAL_LIMITS.operationCooldown + .001),
    };
  }

  if (!Array.isArray(source.archive) || source.archive.length > RIVAL_LIMITS.archive) return fail('Too many archived rivals.');
  const archive = source.archive.map(raw => {
    const retired = captain(raw);
    if (retired.status !== 'dead' || retired.generation >= crews[retired.gangId].captain.generation)
      fail('An archived rival is not a retired captain.');
    return retired;
  });

  // History outlives the bounded obituary archive. Its references may identify
  // any earlier generation of a known crew, without retaining a phantom actor.
  const captainId = (raw: unknown, gang: string): string => {
    const prefix = `${gang}-`;
    if (typeof raw !== 'string' || !raw.startsWith(prefix)) return fail('Invalid underworld captain reference.');
    const suffix = raw.slice(prefix.length);
    if (!/^(0|[1-9]\d{0,5})$/.test(suffix) || Number(suffix) > crews[gang].captain.generation)
      fail('An underworld reference names an unknown successor.');
    return raw;
  };
  if (!Array.isArray(source.history) || source.history.length > RIVAL_LIMITS.history) return fail('Too much underworld history.');
  const seenRecords = new Set<number>();
  const history = source.history.map((raw): RivalRecord => {
    const row = record(raw, 'history', fail);
    only(row, ['id', 'gangId', 'captainId', 'at', 'kind', 'text'], 'history', fail);
    const id = number(row.id, 'history serial', fail, 1, serial, true), gang = gangId(row.gangId);
    if (seenRecords.has(id)) fail('Duplicate underworld history receipt.');
    seenRecords.add(id);
    return {
      id, gangId: gang, captainId: captainId(row.captainId, gang), at: number(row.at, 'history time', fail, 0, time),
      kind: choice(row.kind, ['identified', 'survived', 'defeated', 'killed', 'promoted', 'marked', 'stolen', 'sold', 'exposed', 'lost'] as const, 'history kind', fail),
      text: text(row.text, 'history text', fail, 300),
    };
  });

  let operation: RivalOperation | null = null;
  if (source.operation !== null) {
    const row = record(source.operation, 'operation', fail);
    only(row, ['id', 'gangId', 'captainId', 'district', 'meeting', 'phase', 'handoff', 'startedAt', 'reported', 'secured', 'sceneId'], 'operation', fail);
    const gang = gangId(row.gangId), site = rivalMeeting(gang) ?? fail('The underworld meeting has no address.');
    const at = record(row.meeting, 'meeting position', fail);
    only(at, ['x', 'z'], 'meeting position', fail);
    const meeting = { x: number(at.x, 'meeting X', fail, site.at.x - 32, site.at.x + 32),
      z: number(at.z, 'meeting Z', fail, site.at.z - 32, site.at.z + 32) };
    if (row.district !== site.district || districtAt(meeting.x, meeting.z)?.id !== site.district
      || Math.hypot(meeting.x - site.at.x, meeting.z - site.at.z) > 32.001) fail('The underworld meeting is outside its crew address.');
    const phase = choice(row.phase, ['marked', 'carried'] as const, 'saved operation phase', fail);
    const reported = flag(row.reported, 'operation report', fail), secured = flag(row.secured, 'secured ledger', fail);
    if (row.sceneId !== null || (phase === 'marked' ? reported || secured : !secured))
      fail('A saved underworld operation contains an unresolved street scene.');
    operation = { id: number(row.id, 'operation serial', fail, 1, serial, true), gangId: gang,
      captainId: captainId(row.captainId, gang), district: site.district, meeting, phase,
      handoff: choice(row.handoff, ['sell', 'expose'] as const, 'handoff', fail),
      startedAt: number(row.startedAt, 'operation start', fail, 0, time), reported, secured, sceneId: null };
  }
  return { version: 1, seed, serial, revision, crews, archive, history, operation };
}
