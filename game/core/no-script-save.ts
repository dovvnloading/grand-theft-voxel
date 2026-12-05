import { NO_SCRIPT, NO_SCRIPT_VENUES, noScriptVenue, snapshotNoScript,
  type NoScriptActorRecord, type NoScriptBehavior, type NoScriptIncident, type NoScriptItemPhase,
  type NoScriptOutcome, type NoScriptProgress, type NoScriptReceipt, type NoScriptVenueRecord } from '../no-script';
import type { Checkpoint, GameState, WorldDefinition } from './types';
import { readNoScriptEvidence } from './no-script-evidence';

type Reject = (message: string) => never;
const OUTCOMES: readonly NoScriptOutcome[] = ['escaped', 'abandoned', 'surrendered', 'arrested', 'defeated', 'interrupted'];
const BEHAVIORS: readonly NoScriptBehavior[] = ['ambient', 'freeze', 'surrender', 'flee', 'resist', 'held', 'released', 'recover', 'downed'];
const ITEM_PHASES: readonly NoScriptItemPhase[] = ['available', 'exposed', 'taken', 'destroyed'];

/** Old checkpoints have no NO SCRIPT data. Explicit data has bounded identities,
 * authored goods and adults; it can never introduce a new actor or reward value. */
export function readNoScript(value: unknown, time: number, world: WorldDefinition, fail: Reject): NoScriptProgress | undefined {
  if (value === undefined) return;
  const object = (raw: unknown, label: string): Record<string, unknown> => raw !== null && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : fail(`Invalid NO SCRIPT ${label}.`);
  const keys = (raw: Record<string, unknown>, allowed: readonly string[], label: string): void => {
    if (Object.keys(raw).some(key => !allowed.includes(key))) fail(`Unknown NO SCRIPT ${label} field.`);
  };
  const number = (raw: unknown, label: string, min = 0, max = 1e8, integer = false): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isInteger(raw))
      ? raw : fail(`Invalid NO SCRIPT ${label}.`);
  const id = (raw: unknown, label: string, empty = false): string => typeof raw === 'string' &&
    (empty && raw === '' || /^[a-z0-9][a-z0-9-]{0,79}$/.test(raw)) ? raw : fail(`Invalid NO SCRIPT ${label}.`);
  const outcome = (raw: unknown): NoScriptOutcome => OUTCOMES.includes(raw as NoScriptOutcome)
    ? raw as NoScriptOutcome : fail('Unknown NO SCRIPT outcome.');
  const clock = (raw: unknown, label: string): number => number(raw, label, -1e8, time + .01);
  const source = object(value, 'progress');
  keys(source, ['version', 'serial', 'revision', 'records', 'active', 'history'], 'progress');
  if (source.version !== 1) fail('Unknown NO SCRIPT save version.');
  const serial = number(source.serial, 'incident serial', 0, 1e8, true);
  const revision = number(source.revision, 'revision', 0, 1e9, true);
  const incidentNumber = (raw: string, venueId: string): number => {
    const match = /^no-script-([1-9]\d{0,8})-([a-z-]+)$/.exec(raw);
    if (!match || match[2] !== venueId || Number(match[1]) > serial)
      return fail('A NO SCRIPT identity disagrees with its venue or serial.');
    return Number(match[1]);
  };
  const entries = Object.entries(object(source.records, 'venue records'));
  if (entries.length > NO_SCRIPT_VENUES.length) fail('Too many NO SCRIPT venue records.');
  const records: NoScriptProgress['records'] = {};
  const venueSerials = new Set<number>();
  for (const [venueId, raw] of entries) {
    const venue = noScriptVenue(venueId);
    if (!venue) return fail('Unknown NO SCRIPT venue.');
    const record = object(raw, 'venue record');
    keys(record, ['attempts', 'cooldownUntil', 'lastIncidentId', 'outcome', 'items', 'actors'], 'venue record');
    const attempts = number(record.attempts, 'venue attempts', 0, serial, true);
    const lastIncidentId = id(record.lastIncidentId, 'venue incident', attempts === 0);
    if (attempts === 0 && lastIncidentId !== '' || attempts > 0 && lastIncidentId === '')
      fail('A NO SCRIPT incident identity disagrees with its venue history.');
    if (lastIncidentId) {
      const incidentSerial = incidentNumber(lastIncidentId, venueId);
      if (venueSerials.has(incidentSerial)) fail('Two NO SCRIPT venues claim the same incident serial.');
      venueSerials.add(incidentSerial);
    }
    const itemData = object(record.items, 'goods');
    const lootIds = venue.loot.map(item => item.id);
    keys(itemData, lootIds, 'goods');
    if (Object.keys(itemData).length !== lootIds.length) fail('NO SCRIPT goods are missing.');
    const items: NoScriptVenueRecord['items'] = {};
    for (const item of venue.loot) {
      const phase = itemData[item.id];
      if (!ITEM_PHASES.includes(phase as NoScriptItemPhase)) fail('Unknown NO SCRIPT item state.');
      items[item.id] = phase as NoScriptItemPhase;
    }
    if (!Array.isArray(record.actors) || record.actors.length > venue.occupants.length)
      return fail('Invalid NO SCRIPT venue cast.');
    const actors: NoScriptActorRecord[] = record.actors.map(rawActor => {
      const actor = object(rawActor, 'actor');
      keys(actor, ['id', 'x', 'z', 'heading', 'health', 'behavior', 'since'], 'actor');
      const actorId = id(actor.id, 'actor identity'), definition = venue.occupants.find(person => person.id === actorId);
      if (!definition || definition.adult !== true) return fail('Unknown NO SCRIPT adult actor.');
      if (!BEHAVIORS.includes(actor.behavior as NoScriptBehavior)) fail('Unknown NO SCRIPT actor behavior.');
      return { id: actorId, x: number(actor.x, 'actor X', world.bounds.minX, world.bounds.maxX),
        z: number(actor.z, 'actor Z', world.bounds.minZ, world.bounds.maxZ),
        heading: number(actor.heading, 'actor heading', -Math.PI * 2, Math.PI * 2),
        health: number(actor.health, 'actor health', 0, 100), behavior: actor.behavior as NoScriptBehavior,
        since: number(actor.since, 'actor behavior time', 0, time + .01) };
    });
    if (new Set(actors.map(actor => actor.id)).size !== actors.length) fail('Duplicate NO SCRIPT actor.');
    const result: NoScriptVenueRecord = { attempts,
      cooldownUntil: number(record.cooldownUntil, 'venue recovery', 0, time + venue.recoverySeconds + .01),
      lastIncidentId, outcome: record.outcome === null ? null : outcome(record.outcome), items, actors };
    if (!attempts && result.outcome !== null) fail('A NO SCRIPT result needs an incident.');
    records[venueId] = result;
  }
  if (!Array.isArray(source.history) || source.history.length > NO_SCRIPT.maxHistory)
    return fail('Invalid NO SCRIPT receipt history.');
  const receiptSerials = new Set<number>();
  const history: NoScriptReceipt[] = source.history.map(raw => {
    const receipt = object(raw, 'receipt');
    keys(receipt, ['id', 'venueId', 'outcome', 'value', 'at'], 'receipt');
    const venueId = id(receipt.venueId, 'receipt venue'), venue = noScriptVenue(venueId);
    if (!venue || !records[venueId]?.attempts) return fail('A NO SCRIPT receipt has no venue history.');
    const result: NoScriptReceipt = { id: id(receipt.id, 'receipt identity'), venueId,
      outcome: outcome(receipt.outcome), value: number(receipt.value, 'receipt value', 0,
        venue.loot.reduce((sum, item) => sum + item.value, 0), true),
      at: number(receipt.at, 'receipt time', 0, time + .01) };
    const incidentSerial = incidentNumber(result.id, venueId);
    if (receiptSerials.has(incidentSerial)) fail('Duplicate NO SCRIPT settlement serial.');
    receiptSerials.add(incidentSerial);
    if (result.outcome !== 'escaped' && result.value !== 0) fail('An unsuccessful NO SCRIPT incident cannot pay.');
    const venueRecord = records[venueId];
    if (venueRecord.lastIncidentId === result.id && venueRecord.outcome !== result.outcome)
      fail('NO SCRIPT venue and receipt outcomes disagree.');
    return result;
  });
  if (new Set(history.map(receipt => receipt.id)).size !== history.length) fail('Duplicate NO SCRIPT settlement receipt.');
  let active: NoScriptIncident | null = null;
  if (source.active !== null) {
    const run = object(source.active, 'incident');
    keys(run, ['id', 'venueId', 'phase', 'startedAt', 'report', 'reportAt', 'lastThreatAt', 'lastViolenceAt',
      'carried', 'carriers', 'hostage', 'releasedAt', 'policeObservedAt', 'nextDialogueAt',
      'surrenderSeconds', 'outsideSince', 'participants', 'evidence', 'witnessCall'], 'incident');
    const venueId = id(run.venueId, 'incident venue'), venue = noScriptVenue(venueId), record = records[venueId];
    const incidentId = id(run.id, 'incident identity');
    if (incidentNumber(incidentId, venueId) !== serial) fail('The active NO SCRIPT incident is not the current attempt.');
    if (!venue || !record || !record.attempts || record.lastIncidentId !== incidentId || record.outcome !== null
      || history.some(receipt => receipt.id === incidentId)) return fail('The NO SCRIPT incident is already settled or has no venue.');
    if (record.actors.length !== venue.occupants.length) fail('The active NO SCRIPT incident is missing an occupant.');
    if (!['robbery', 'standoff', 'escape'].includes(String(run.phase))) fail('Unknown NO SCRIPT phase.');
    if (!['unreported', 'calling', 'reported'].includes(String(run.report))) fail('Unknown NO SCRIPT report state.');
    const maximum = venue.loot.reduce((sum, item) => sum + item.value, 0);
    const carriers = object(run.carriers, 'loot carriers');
    keys(carriers, ['mara', 'kian'], 'loot carriers');
    const carried = number(run.carried, 'carried goods', 0, maximum, true);
    const mara = number(carriers.mara, 'Mara goods', 0, carried, true), kian = number(carriers.kian, 'Kian goods', 0, carried, true);
    if (mara + kian !== carried || carried > venue.loot.reduce((sum, item) => sum + (record.items[item.id] === 'taken' ? item.value : 0), 0))
      fail('NO SCRIPT carried goods disagree with the physical items.');
    if (!Array.isArray(run.participants) || !run.participants.length || run.participants.length > 2 ||
      run.participants.some(person => person !== 'mara' && person !== 'kian') || new Set(run.participants).size !== run.participants.length)
      return fail('Invalid NO SCRIPT participants.');
    const participants = [...run.participants] as NoScriptIncident['participants'];
    if (mara > 0 && !participants.includes('mara') || kian > 0 && !participants.includes('kian'))
      fail('NO SCRIPT goods need a participating carrier.');
    let hostage: NoScriptIncident['hostage'] = null;
    if (run.hostage !== null) {
      const held = object(run.hostage, 'hostage');
      keys(held, ['actorId', 'phase', 'since', 'playerHealth', 'actorHealth'], 'hostage');
      const actorId = id(held.actorId, 'hostage identity');
      const definition = venue.occupants.find(person => person.id === actorId), actor = record.actors.find(person => person.id === actorId);
      if (!definition?.hostageEligible || definition.adult !== true || !actor || actor.health <= 0)
        return fail('The NO SCRIPT hostage is not an eligible adult.');
      if (held.phase !== 'grabbing' && held.phase !== 'held' && held.phase !== 'releasing') fail('Unknown NO SCRIPT hostage phase.');
      hostage = { actorId, phase: held.phase as NonNullable<NoScriptIncident['hostage']>['phase'],
        since: number(held.since, 'hostage transition time', 0, time + .01),
        playerHealth: number(held.playerHealth, 'holder health', 0, 100), actorHealth: number(held.actorHealth, 'hostage health', 0, 100) };
    }
    const startedAt = number(run.startedAt, 'incident start', 0, time + .01);
    let witnessCall: NoScriptIncident['witnessCall'];
    if (run.witnessCall === null) witnessCall = null;
    else if (run.witnessCall !== undefined) {
      const call = object(run.witnessCall, 'witness call'); keys(call, ['actorId', 'phone', 'arrivedAt'], 'witness call');
      const actorId = id(call.actorId, 'witness identity');
      if (!venue.occupants.some(person => person.id === actorId)) fail('Unknown NO SCRIPT witness.');
      const destination = object(call.phone, 'witness telephone'); keys(destination, ['x', 'z'], 'witness telephone');
      const phone = { x: number(destination.x, 'telephone X', world.bounds.minX, world.bounds.maxX),
        z: number(destination.z, 'telephone Z', world.bounds.minZ, world.bounds.maxZ) };
      if (Math.hypot(phone.x - venue.center.x, phone.z - venue.center.z) > 250)
        fail('The NO SCRIPT witness telephone is outside the scene.');
      witnessCall = { actorId, phone,
        arrivedAt: call.arrivedAt === -1 ? -1 : number(call.arrivedAt, 'witness arrival', startedAt, time + .01) };
    }
    active = { id: incidentId, venueId, phase: run.phase as NoScriptIncident['phase'],
      startedAt, report: run.report as NoScriptIncident['report'],
      reportAt: number(run.reportAt, 'report time', -1e8, time + venue.reportDelay + .1),
      lastThreatAt: clock(run.lastThreatAt, 'threat time'), lastViolenceAt: clock(run.lastViolenceAt, 'violence time'),
      carried, carriers: { mara, kian }, hostage, releasedAt: clock(run.releasedAt, 'hostage release time'),
      policeObservedAt: clock(run.policeObservedAt, 'police observation time'),
      nextDialogueAt: number(run.nextDialogueAt, 'dialogue time', -1e8, time + 120),
      surrenderSeconds: number(run.surrenderSeconds, 'surrender', 0, NO_SCRIPT.surrenderSeconds + .1),
      outsideSince: clock(run.outsideSince, 'departure time'), participants,
      ...(run.evidence !== undefined ? { evidence: readNoScriptEvidence(run.evidence, time, world, fail) } : {}),
      ...(run.witnessCall !== undefined ? { witnessCall } : {}) };
    if (active.report === 'reported' && active.reportAt > time + .01) fail('A NO SCRIPT police report is dated in the future.');
  }
  return { version: 1, serial, revision, records, active, history };
}

/** Active scenes use the same committed sample as player, partner and vehicles.
 * A terminal receipt and cash credit travel together even if a later activity
 * temporarily prevents an ordinary positional checkpoint. */
export function saveNoScript(state: GameState, checkpoint: Checkpoint): void {
  const live = state.noScript;
  if (!live || live.active) return;
  const savedIds = new Set(checkpoint.noScript?.history.map(receipt => receipt.id) ?? []);
  const terminal = live.history.some(receipt => !savedIds.has(receipt.id));
  if (terminal || live.revision !== checkpoint.noScript?.revision) checkpoint.noScript = snapshotNoScript(live);
  if (terminal) checkpoint.cash = state.player.cash;
}
