import type { NoScriptIncident } from '../no-script';
import { MARINE_BOUNDS, supportsMarineWorld } from '../marine-world';
import { POLICE_IDENTIFICATION, type KnownSuspectVehicle, type PoliceEvidenceSource,
  type SuspectDescription, type SuspectObservation, type SuspectVehicleDescription } from '../police-identification';
import { vehicleDefinition } from '../vehicle-catalog';
import { watercraftProfile } from '../watercraft-roster';
import { createPoliceIdentification } from './police-identification';
import { responseProfile } from './police-response';
import type { GameState, Vec2, WorldDefinition } from './types';

type Evidence = NonNullable<NoScriptIncident['evidence']>;
type Reject = (message: string) => never;
const SOURCES: readonly PoliceEvidenceSource[] = ['witness', 'police', 'crime', 'transfer', 'identification'];
const OPEN_BODIES = new Set(['motorcycle', 'scooter', 'buggy', 'convertible', 'tractor', 'forklift', 'loader']);
const OPEN_HULLS = new Set(['jet-ski', 'runabout', 'fishing', 'rescue']);
const point = (at: Vec2): Vec2 => ({ x: at.x, z: at.z });
const observation = (seen: SuspectObservation): SuspectObservation => ({
  subject: { ...seen.subject }, at: point(seen.at), observedAt: seen.observedAt,
});
const description = (seen: SuspectVehicleDescription): SuspectVehicleDescription => ({
  kind: 'vehicle', vehicleId: seen.vehicleId, modelId: seen.modelId, name: seen.name,
  body: seen.body, color: seen.color, open: seen.open,
});

/** Record detached evidence from actual police knowledge, never from the current
 * controlled person's appearance. Tier zero explicitly remembers a cleared pursuit. */
export function captureNoScriptEvidence(s: GameState): void {
  const active = s.noScript?.active; if (!active) return;
  const wanted = s.wanted, identity = wanted.phase === 'clear' ? undefined : wanted.identity;
  active.evidence = {
    tier: wanted.phase === 'clear' ? 0 : wanted.tier, lastKnown: point(wanted.lastKnown),
    observedAt: Math.min(s.time, Math.max(0, wanted.sightedAt ?? 0, wanted.reportedAt ?? 0,
      identity?.lastConfirmed.observedAt ?? 0)),
    firedOnPeople: wanted.phase !== 'clear' && !!wanted.firedOnPeople,
    ...(identity ? { identity: {
      vehicles: identity.vehicles.map(car => ({ ...description(car), firstSeenAt: car.firstSeenAt,
        lastSeenAt: car.lastSeenAt, source: car.source })),
      knownVehicleIds: [...identity.knownVehicleIds], recognitionSaturated: identity.recognitionSaturated,
      lastConfirmed: observation(identity.lastConfirmed), source: identity.source,
    } } : {}),
  };
}

/** Apply after the saved alarm has been reissued. Searchers must see the player
 * again; historical observations never become a fabricated live line of sight. */
export function restoreNoScriptEvidence(s: GameState): void {
  const evidence = s.noScript?.active?.evidence; if (!evidence) return;
  if (evidence.tier === 0) {
    s.wanted = { phase: 'clear', tier: 0, timer: 0, elapsed: 0, lostTimer: 0, captureTimer: 0,
      lastKnown: point(evidence.lastKnown), spawned: false };
    for (const car of s.vehicles) if (car.driver === 'police') car.siren = false;
    return;
  }
  const wanted = s.wanted;
  if (wanted.phase === 'clear') {
    const delay = responseProfile(evidence.tier).dispatchDelay;
    Object.assign(wanted, { phase: 'alert', timer: 3.25, alertDuration: 3.25,
      dispatchIn: delay, dispatchTotal: delay, nextDispatchAt: s.time + delay, spawned: false });
  }
  wanted.tier = evidence.tier; wanted.lastKnown = point(evidence.lastKnown);
  wanted.reportedAt = evidence.observedAt; wanted.firedOnPeople = evidence.firedOnPeople;
  wanted.sightedAt = undefined; wanted.travelHeading = undefined; wanted.sightTimer = 0;
  wanted.elapsed = 0; wanted.lostTimer = 0; wanted.captureTimer = 0;
  wanted.arrestingOfficerId = undefined; wanted.hunt = undefined;
  const saved = evidence.identity;
  if (saved) {
    const identity = createPoliceIdentification(saved.lastConfirmed, saved.source);
    identity.vehicles = saved.vehicles.map(car => ({ ...car }));
    identity.knownVehicleIds = [...saved.knownVehicleIds];
    identity.recognitionSaturated = saved.recognitionSaturated;
    wanted.identity = identity;
  } else wanted.identity = undefined;
}

/** Optional for old checkpoints, strict when supplied. Descriptions reference
 * the same catalogue as live sightings and cannot expand recognition budgets. */
export function readNoScriptEvidence(value: unknown, time: number, world: WorldDefinition,
  fail: Reject): Evidence | undefined {
  if (value === undefined) return;
  const object = (raw: unknown, label: string): Record<string, unknown> =>
    raw !== null && typeof raw === 'object' && !Array.isArray(raw)
      ? raw as Record<string, unknown> : fail(`Invalid NO SCRIPT ${label}.`);
  const keys = (raw: Record<string, unknown>, allowed: readonly string[]): void => {
    if (Object.keys(raw).some(key => !allowed.includes(key))) fail('Unknown NO SCRIPT police evidence field.');
  };
  const number = (raw: unknown, label: string, min: number, max: number, integer = false): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isInteger(raw))
      ? raw : fail(`Invalid NO SCRIPT ${label}.`);
  const boolean = (raw: unknown, label: string): boolean => typeof raw === 'boolean'
    ? raw : fail(`Invalid NO SCRIPT ${label}.`);
  const id = (raw: unknown): string => typeof raw === 'string' && /^[a-z0-9-]{1,40}$/.test(raw)
    ? raw : fail('Invalid NO SCRIPT known vehicle identity.');
  const source = (raw: unknown): PoliceEvidenceSource => SOURCES.includes(raw as PoliceEvidenceSource)
    ? raw as PoliceEvidenceSource : fail('Invalid NO SCRIPT evidence source.');
  const bounds = supportsMarineWorld(world) ? {
    minX: Math.min(world.bounds.minX, MARINE_BOUNDS.minX), maxX: Math.max(world.bounds.maxX, MARINE_BOUNDS.maxX),
    minZ: Math.min(world.bounds.minZ, MARINE_BOUNDS.minZ), maxZ: Math.max(world.bounds.maxZ, MARINE_BOUNDS.maxZ),
  } : world.bounds;
  const at = (raw: unknown): Vec2 => {
    const data = object(raw, 'evidence position'); keys(data, ['x', 'z']);
    return { x: number(data.x, 'evidence X', bounds.minX, bounds.maxX),
      z: number(data.z, 'evidence Z', bounds.minZ, bounds.maxZ) };
  };
  const clock = (raw: unknown): number => number(raw, 'evidence time', 0, time + .01);
  const vehicle = (data: Record<string, unknown>): SuspectVehicleDescription => {
    const model = typeof data.modelId === 'string' ? vehicleDefinition(data.modelId) : undefined;
    if (!model || data.kind !== 'vehicle' || data.body !== model.visual.body || data.name !== model.name)
      return fail('Invalid NO SCRIPT observed vehicle model or body.');
    const hull = watercraftProfile(model.id)?.hull;
    const open = OPEN_BODIES.has(model.visual.body) || !!hull && OPEN_HULLS.has(hull);
    if (data.open !== open) fail('Invalid NO SCRIPT observed vehicle exposure.');
    return { kind: 'vehicle', vehicleId: id(data.vehicleId), modelId: model.id, name: model.name,
      body: model.visual.body, color: number(data.color, 'observed vehicle paint', 0, 0xffffff, true), open };
  };
  const vehicleKeys = ['kind', 'vehicleId', 'modelId', 'name', 'body', 'color', 'open'];
  const data = object(value, 'police evidence');
  keys(data, ['tier', 'lastKnown', 'observedAt', 'firedOnPeople', 'identity']);
  const evidence: Evidence = { tier: number(data.tier, 'police response tier', 0, 5, true), lastKnown: at(data.lastKnown),
    observedAt: clock(data.observedAt), firedOnPeople: boolean(data.firedOnPeople, 'armed police evidence') };
  if (data.identity !== undefined) {
    const saved = object(data.identity, 'suspect evidence');
    keys(saved, ['vehicles', 'knownVehicleIds', 'recognitionSaturated', 'lastConfirmed', 'source']);
    const knownIds = saved.knownVehicleIds;
    if (!Array.isArray(knownIds) || knownIds.length > POLICE_IDENTIFICATION.maxKnownVehicleIds)
      return fail('Invalid NO SCRIPT known vehicle list.');
    const knownVehicleIds = knownIds.map(id);
    if (new Set(knownVehicleIds).size !== knownVehicleIds.length) fail('Duplicate NO SCRIPT known vehicle.');
    const recognitionSaturated = boolean(saved.recognitionSaturated, 'police recognition limit');
    if (recognitionSaturated && knownVehicleIds.length !== POLICE_IDENTIFICATION.maxKnownVehicleIds)
      fail('NO SCRIPT police recognition is saturated before its limit.');
    const seen = object(saved.lastConfirmed, 'confirmed observation'); keys(seen, ['subject', 'at', 'observedAt']);
    const subjectData = object(seen.subject, 'suspect description'); let subject: SuspectDescription;
    if (subjectData.kind === 'person') {
      keys(subjectData, ['kind', 'protagonist']);
      if (subjectData.protagonist !== 'mara' && subjectData.protagonist !== 'kian') return fail('Unknown NO SCRIPT observed person.');
      subject = { kind: 'person', protagonist: subjectData.protagonist };
    } else { keys(subjectData, vehicleKeys); subject = vehicle(subjectData); }
    const lastConfirmed = { subject, at: at(seen.at), observedAt: clock(seen.observedAt) };
    if (lastConfirmed.observedAt > evidence.observedAt + .01 || subject.kind === 'vehicle'
      && !recognitionSaturated && !knownVehicleIds.includes(subject.vehicleId))
      fail('NO SCRIPT confirmed observation disagrees with police knowledge.');
    if (!Array.isArray(saved.vehicles) || saved.vehicles.length > POLICE_IDENTIFICATION.maxKnownVehicles)
      return fail('Invalid NO SCRIPT recent vehicle descriptions.');
    const vehicles: KnownSuspectVehicle[] = saved.vehicles.map(raw => {
      const car = object(raw, 'known vehicle'); keys(car, [...vehicleKeys, 'firstSeenAt', 'lastSeenAt', 'source']);
      const result = { ...vehicle(car), firstSeenAt: clock(car.firstSeenAt), lastSeenAt: clock(car.lastSeenAt), source: source(car.source) };
      if (result.firstSeenAt > result.lastSeenAt || result.lastSeenAt > lastConfirmed.observedAt + .01
        || !recognitionSaturated && !knownVehicleIds.includes(result.vehicleId))
        fail('NO SCRIPT vehicle observations disagree with police knowledge.');
      return result;
    });
    if (new Set(vehicles.map(car => car.vehicleId)).size !== vehicles.length) fail('Duplicate NO SCRIPT vehicle description.');
    evidence.identity = { vehicles, knownVehicleIds, recognitionSaturated, lastConfirmed, source: source(saved.source) };
  }
  if (evidence.tier === 0 && (evidence.identity || evidence.firedOnPeople)) fail('A cleared NO SCRIPT pursuit cannot retain active police evidence.');
  return evidence;
}
