import { districtAt } from '../city-content';
import { crimeGang } from '../city-crime-content';
import { OPEN_FILE, openFileInvestigator } from '../open-file';
import type { OpenFileCase, OpenFileProgress, OpenFileReceipt, OpenFileRecord, OpenFileTransfer } from '../open-file-types';
import type { SuspectDescription, SuspectObservation, SuspectVehicleDescription } from '../police-identification';
import type { Protagonist } from '../rare-types';
import { vehicleDefinition } from '../vehicle-catalog';
import { watercraftProfile } from '../watercraft-roster';
import { openFileTransferSite } from './open-file';
import type { Vec2, WorldDefinition } from './types';

type Fail = (message: string) => never;
const OPEN_BODIES = new Set(['motorcycle', 'scooter', 'buggy', 'convertible', 'tractor', 'forklift', 'loader']);
const OPEN_HULLS = new Set(['jet-ski', 'runabout', 'fishing', 'rescue']);
const CASE_KEYS = ['id', 'investigator', 'openedAt', 'origin', 'district', 'phase', 'quietSeconds', 'renewed', 'contactUnavailable',
  'people', 'vehicles', 'receipts', 'receiptSerial'] as const;
const VEHICLE_KEYS = ['kind', 'vehicleId', 'modelId', 'name', 'body', 'color', 'open'] as const;

/** A case is acquired world history, not a new source of police knowledge on
 * load. Missing records are legacy saves; present malformed records are rejected
 * so a damaged import cannot silently erase a case or repeat a settled bargain. */
export function readOpenFile(value: unknown, time: number, world: WorldDefinition, fail: Fail): OpenFileProgress | undefined {
  if (value === undefined) return;
  const object = (raw: unknown, label: string): Record<string, unknown> =>
    raw !== null && typeof raw === 'object' && !Array.isArray(raw)
      ? raw as Record<string, unknown> : fail(`Invalid OPEN FILE ${label}.`);
  const only = (row: Record<string, unknown>, keys: readonly string[], label: string): void => {
    if (Object.keys(row).some(key => !keys.includes(key))) fail(`Unknown OPEN FILE ${label} field.`);
  };
  const number = (raw: unknown, label: string, min: number, max: number, integer = false): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isSafeInteger(raw))
      ? raw : fail(`OPEN FILE ${label} is out of range.`);
  const boolean = (raw: unknown, label: string): boolean =>
    typeof raw === 'boolean' ? raw : fail(`Invalid OPEN FILE ${label}.`);
  const choice = <T extends string>(raw: unknown, values: readonly T[], label: string): T =>
    typeof raw === 'string' && values.includes(raw as T) ? raw as T : fail(`Unknown OPEN FILE ${label}.`);
  const list = (raw: unknown, label: string, max: number, min = 0): unknown[] =>
    Array.isArray(raw) && raw.length >= min && raw.length <= max ? raw : fail(`Invalid OPEN FILE ${label} list.`);
  const point = (raw: unknown, label: string): Vec2 => {
    const row = object(raw, label); only(row, ['x', 'z'], label);
    return { x: number(row.x, `${label} X`, world.bounds.minX, world.bounds.maxX),
      z: number(row.z, `${label} Z`, world.bounds.minZ, world.bounds.maxZ) };
  };
  const protagonist = (raw: unknown): Protagonist => choice(raw, ['mara', 'kian'] as const, 'observed person');
  const vehicle = (raw: unknown): SuspectVehicleDescription => {
    const row = object(raw, 'vehicle description'); only(row, VEHICLE_KEYS, 'vehicle description');
    const model = typeof row.modelId === 'string' ? vehicleDefinition(row.modelId) : undefined;
    if (row.kind !== 'vehicle' || !model || row.name !== model.name || row.body !== model.visual.body)
      return fail('Unknown OPEN FILE vehicle model or appearance.');
    if (typeof row.vehicleId !== 'string' || !/^[a-z0-9][a-z0-9-]{0,39}$/.test(row.vehicleId))
      return fail('Invalid OPEN FILE vehicle identity.');
    const hull = watercraftProfile(model.id)?.hull;
    const open = OPEN_BODIES.has(model.visual.body) || !!hull && OPEN_HULLS.has(hull);
    if (row.open !== open) fail('OPEN FILE vehicle exposure disagrees with its model.');
    return { kind: 'vehicle', vehicleId: row.vehicleId, modelId: model.id, name: model.name,
      body: model.visual.body, color: number(row.color, 'vehicle paint', 0, 0xffffff, true), open };
  };
  const subject = (raw: unknown): SuspectDescription => {
    const row = object(raw, 'observed subject');
    if (row.kind === 'person') {
      only(row, ['kind', 'protagonist'], 'person description');
      return { kind: 'person', protagonist: protagonist(row.protagonist) };
    }
    return vehicle(row);
  };
  const observation = (raw: unknown, latest: number): SuspectObservation => {
    const row = object(raw, 'observation'); only(row, ['subject', 'at', 'observedAt'], 'observation');
    return { subject: subject(row.subject), at: point(row.at, 'observed position'),
      observedAt: number(row.observedAt, 'observation time', 0, latest) };
  };

  const source = object(value, 'record');
  only(source, ['version', 'seed', 'serial', 'revision', 'active', 'archive', 'operation', 'tracked', 'graceSeconds'], 'record');
  if (source.version !== 1) fail('Unsupported OPEN FILE record.');
  const seed = number(source.seed, 'seed', 0, 0xffffffff, true);
  const serial = number(source.serial, 'case serial', 0, OPEN_FILE.serial, true);
  const revision = number(source.revision, 'revision', 0, 1_000_000_000, true);
  const graceSeconds = number(source.graceSeconds, 'grace period', 0, OPEN_FILE.graceSeconds);
  const caseIds = new Set<number>();

  const caseRecord = (raw: unknown, archived: boolean): OpenFileCase | OpenFileRecord => {
    const row = object(raw, 'case');
    only(row, archived ? [...CASE_KEYS, 'outcome', 'closedAt', 'gangId'] : CASE_KEYS, 'case');
    const id = number(row.id, 'case identity', 1, serial, true);
    if (caseIds.has(id)) fail('Duplicate OPEN FILE case identity.');
    caseIds.add(id);
    const investigator = typeof row.investigator === 'string' && openFileInvestigator(row.investigator);
    if (!investigator) return fail('Unknown OPEN FILE investigator.');
    const openedAt = number(row.openedAt, 'opening time', 0, time);
    const closedAt = archived ? number(row.closedAt, 'closing time', openedAt, time) : time;
    const origin = point(row.origin, 'origin'), district = districtAt(origin.x, origin.z);
    if (!district || row.district !== district.id) return fail('OPEN FILE origin disagrees with its city district.');
    const people = list(row.people, 'known people', OPEN_FILE.people).map(protagonist);
    if (new Set(people).size !== people.length) fail('Duplicate OPEN FILE known person.');
    const vehicles = list(row.vehicles, 'known vehicles', OPEN_FILE.vehicles).map(vehicle);
    if (new Set(vehicles.map(car => car.vehicleId)).size !== vehicles.length) fail('Duplicate OPEN FILE known vehicle.');
    const receiptSerial = number(row.receiptSerial, 'receipt serial', 1, OPEN_FILE.serial, true);
    let previousReceipt = 0;
    const fingerprints = new Set<string>();
    const receipts = list(row.receipts, 'evidence', OPEN_FILE.receipts, 1).map((rawReceipt): OpenFileReceipt => {
      const receipt = object(rawReceipt, 'receipt'); only(receipt, ['id', 'kind', 'source', 'tier', 'observation'], 'receipt');
      const receiptId = number(receipt.id, 'receipt identity', 1, receiptSerial, true);
      if (receiptId <= previousReceipt) fail('OPEN FILE receipts are duplicated or out of order.');
      previousReceipt = receiptId;
      const kind = choice(receipt.kind, ['robbery', 'violence', 'gunfire'] as const, 'reported offence');
      const receiptSource = choice(receipt.source, ['witness', 'police'] as const, 'evidence source');
      const seen = observation(receipt.observation, closedAt);
      if (seen.subject.kind === 'person' && !people.includes(seen.subject.protagonist))
        fail('OPEN FILE person evidence is missing its known identity.');
      const fingerprint = `${kind}:${receiptSource}:${seen.observedAt}:${seen.subject.kind === 'person'
        ? seen.subject.protagonist : seen.subject.vehicleId}:${seen.at.x}:${seen.at.z}`;
      if (fingerprints.has(fingerprint)) fail('Duplicate OPEN FILE evidence receipt.');
      fingerprints.add(fingerprint);
      return { id: receiptId, kind, source: receiptSource, tier: number(receipt.tier, 'reported tier', 2, 5, true), observation: seen };
    });
    if (previousReceipt !== receiptSerial) fail('OPEN FILE receipt serial has no latest evidence.');
    const result: OpenFileCase = { id, investigator: investigator.id, openedAt, origin, district: district.id,
      phase: choice(row.phase, ['pending', 'open'] as const, 'case phase'),
      quietSeconds: number(row.quietSeconds, 'quiet street time', 0, OPEN_FILE.quietSeconds),
      renewed: boolean(row.renewed, 'renewed pursuit'), contactUnavailable: boolean(row.contactUnavailable, 'contact availability'),
      people, vehicles, receipts, receiptSerial };
    if (!archived) return result;
    const outcome = choice(row.outcome, ['cold', 'intercepted', 'informed', 'custody'] as const, 'case outcome');
    const gangId = row.gangId === null ? null : typeof row.gangId === 'string' && crimeGang(row.gangId)
      ? row.gangId : fail('Unknown OPEN FILE informant crew.');
    if ((outcome === 'informed') !== (gangId !== null)) fail('OPEN FILE informant receipt disagrees with its outcome.');
    if (outcome !== 'custody' && result.phase !== 'open') fail('An unresolved OPEN FILE pursuit cannot settle this outcome.');
    return { ...result, outcome, closedAt, gangId };
  };

  const archive = list(source.archive, 'archive', OPEN_FILE.archive).map(raw => caseRecord(raw, true) as OpenFileRecord);
  if (archive.some((record, index) => index > 0 && (record.id <= archive[index - 1].id || record.closedAt < archive[index - 1].closedAt)))
    fail('OPEN FILE archive is out of order.');
  const active = source.active === null ? null : caseRecord(source.active, false) as OpenFileCase;
  if (active && (active.id !== serial || archive.some(record => record.id >= active.id)))
    fail('OPEN FILE active case is not the latest case.');
  const tracked = source.tracked === null ? null : choice(source.tracked, ['transfer', 'deal'] as const, 'tracked lead');
  let operation: OpenFileTransfer | null = null;
  if (source.operation !== null) {
    const row = object(source.operation, 'transfer');
    only(row, ['caseId', 'phase', 'start', 'stop', 'packet', 'heading', 'axis', 'line', 'direction', 'retrySeconds'], 'transfer');
    if (!active || row.caseId !== active.id) fail('OPEN FILE transfer has no owning case.');
    if (row.phase !== 'marked') fail('An OPEN FILE transfer contains an unresolved live scene.');
    const site = openFileTransferSite(active!.origin, world);
    if (!site) return fail('OPEN FILE transfer has no valid street approach.');
    const start = point(row.start, 'transfer start'), stop = point(row.stop, 'transfer stop'), packet = point(row.packet, 'packet position');
    const same = (a: Vec2, b: Vec2) => Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.z - b.z) < 1e-6;
    if (!same(start, site.start) || !same(stop, site.stop) || !same(packet, site.packet)
      || row.heading !== site.heading || row.axis !== site.axis || row.line !== site.line || row.direction !== site.direction)
      fail('OPEN FILE transfer geometry disagrees with its reported address.');
    operation = { caseId: active!.id, phase: 'marked', start, stop, packet,
      heading: site.heading, axis: site.axis, line: site.line, direction: site.direction,
      retrySeconds: number(row.retrySeconds, 'transfer retry', 0, OPEN_FILE.retrySeconds) };
  }
  if (!active && (operation || tracked) || tracked === 'transfer' && !operation)
    fail('OPEN FILE tracked lead has no available case.');
  return { version: 1, seed, serial, revision, active, archive, operation, tracked, graceSeconds };
}
