import { resolveVehicleModel } from '../vehicle-catalog';
import { watercraftProfile } from '../watercraft-roster';
import { POLICE_IDENTIFICATION, suspectDescriptionLabel, suspectSubjectKey, type KnownSuspectVehicle,
  type PoliceEvidenceSource, type PoliceIdentificationEmit, type PoliceIdentificationState,
  type PoliceSightObservation, type SuspectDescription, type SuspectObservation,
  type SuspectVehicleDescription } from '../police-identification';
import type { GameState } from './types';

const OPEN_BODIES = new Set(['motorcycle', 'scooter', 'buggy', 'convertible', 'tractor', 'forklift', 'loader']);
const OPEN_HULLS = new Set(['jet-ski', 'runabout', 'fishing', 'rescue']);
const SATURATED_MESSAGE = 'Dispatch has linked too many vehicle changes. Further swaps cannot hide your identity until this pursuit clears.';
const clamp = (n: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, n));
const gap = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

/** Detached and frozen: a delayed report cannot silently follow a car swap. */
function frozenObservation(observation: SuspectObservation): SuspectObservation {
  return Object.freeze({ subject: Object.freeze({ ...observation.subject }),
    at: Object.freeze({ x: observation.at.x, z: observation.at.z }), observedAt: observation.observedAt });
}
export function snapshotSuspect(s: GameState): SuspectObservation {
  const car = s.vehicles.find(candidate => candidate.id === s.player.vehicleId);
  let subject: SuspectDescription;
  if (car) {
    const model = resolveVehicleModel(car);
    const hull = watercraftProfile(model.id)?.hull;
    subject = { kind: 'vehicle', vehicleId: car.id, modelId: model.id, name: model.name,
      body: model.visual.body, color: car.color, open: OPEN_BODIES.has(model.visual.body) || !!hull && OPEN_HULLS.has(hull) };
  } else subject = { kind: 'person', protagonist: s.protagonists.active };
  return frozenObservation({ subject, at: car ?? s.player, observedAt: s.time });
}

export function createPoliceIdentification(observation: SuspectObservation,
  source: PoliceEvidenceSource = 'witness'): PoliceIdentificationState {
  const copy = frozenObservation(observation), subject = copy.subject;
  return { vehicles: subject.kind === 'vehicle'
      ? [{ ...subject, firstSeenAt: copy.observedAt, lastSeenAt: copy.observedAt, source }] : [],
    knownVehicleIds: subject.kind === 'vehicle' ? [subject.vehicleId] : [], recognitionSaturated: false,
    lastConfirmed: copy, source, scrutinyTarget: suspectSubjectKey(subject), scrutiny: 0,
    observerId: null, observerKind: null, matching: false, exposed: subject.kind === 'person' || subject.open,
    lastStepTick: -1, scrutinyAnnounced: false, message: '', messageUntil: 0, revision: 0 };
}

function clearScrutiny(identity: PoliceIdentificationState, target: string): void {
  identity.scrutinyTarget = target; identity.scrutiny = 0;
  identity.observerId = null; identity.observerKind = null; identity.scrutinyAnnounced = false;
}

/** Older reports add known cars, never replace newer position or appearance evidence. */
export function recordSuspectEvidence(s: GameState, observation: SuspectObservation, source: PoliceEvidenceSource): void {
  const identity = s.wanted.identity;
  if (!identity || s.wanted.phase === 'clear' || !Number.isFinite(observation.observedAt)
    || !Number.isFinite(observation.at.x) || !Number.isFinite(observation.at.z)) return;
  const observedAt = Math.min(s.time, Math.max(0, observation.observedAt)), subject = observation.subject;
  let revised = false;
  if (subject.kind === 'vehicle') {
    if (!identity.knownVehicleIds.includes(subject.vehicleId)) {
      if (identity.knownVehicleIds.length < POLICE_IDENTIFICATION.maxKnownVehicleIds) identity.knownVehicleIds.push(subject.vehicleId);
      else if (!identity.recognitionSaturated) {
        identity.recognitionSaturated = true;
        identity.message = SATURATED_MESSAGE;
        identity.messageUntil = s.time + POLICE_IDENTIFICATION.noticeSeconds;
      }
      revised = true;
    }
    const known = identity.vehicles.find(record => record.vehicleId === subject.vehicleId);
    if (known) {
      known.firstSeenAt = Math.min(known.firstSeenAt, observedAt);
      if (observedAt >= known.lastSeenAt) Object.assign(known, subject, { lastSeenAt: observedAt, source });
    } else {
      let retain = true;
      if (identity.vehicles.length >= POLICE_IDENTIFICATION.maxKnownVehicles) {
        const oldest = identity.vehicles.reduce((a, b) => b.lastSeenAt < a.lastSeenAt ? b : a);
        // A late caller cannot evict a newer appearance; exact vehicle identity
        // is retained separately even when its detailed description expires.
        retain = observedAt >= oldest.lastSeenAt;
        if (retain) identity.vehicles.splice(identity.vehicles.indexOf(oldest), 1);
      }
      if (retain) {
        identity.vehicles.push({ ...subject, firstSeenAt: observedAt, lastSeenAt: observedAt, source });
        revised = true;
      }
    }
  }
  if (observedAt >= identity.lastConfirmed.observedAt) {
    revised ||= suspectSubjectKey(identity.lastConfirmed.subject) !== suspectSubjectKey(subject);
    identity.lastConfirmed = frozenObservation({ ...observation, observedAt }); identity.source = source;
  }
  const currentId = s.player.vehicleId;
  if (subject.kind === 'vehicle' ? currentId === subject.vehicleId : currentId === null) {
    clearScrutiny(identity, suspectSubjectKey(subject));
    identity.matching = false; identity.exposed = subject.kind === 'person' || subject.open;
  }
  if (revised) identity.revision++;
}

/** Pure. Missing evidence explicitly preserves every authored and legacy pursuit. */
export function policeIdentifies(s: GameState, _observerId?: string): boolean {
  const identity = s.wanted.identity;
  if (!identity || s.wanted.phase === 'clear' || !s.player.vehicleId) return true;
  return identity.recognitionSaturated || identity.knownVehicleIds.includes(s.player.vehicleId);
}

function notice(s: GameState, key: string, text: string, emit?: PoliceIdentificationEmit): void {
  const identity = s.wanted.identity; if (!identity) return;
  identity.message = text; identity.messageUntil = s.time + POLICE_IDENTIFICATION.noticeSeconds;
  identity.revision++;
  emit?.(key, { text, ref: s.player.vehicleId ?? undefined, x: s.player.x, z: s.player.z });
}

/** Called after successful entry/exit with physical sight captured before the transfer. */
export function recordObservedTransfer(s: GameState, observed: boolean, emit?: PoliceIdentificationEmit): void {
  const identity = s.wanted.identity;
  if (!identity || s.wanted.phase === 'clear') return;
  const observation = snapshotSuspect(s), subject = observation.subject;
  clearScrutiny(identity, suspectSubjectKey(subject));
  identity.matching = false; identity.exposed = subject.kind === 'person' || subject.open;
  identity.message = ''; identity.messageUntil = 0;
  if (observed) {
    recordSuspectEvidence(s, observation, 'transfer');
    notice(s, 'police_transfer_seen', identity.recognitionSaturated ? SATURATED_MESSAGE : subject.kind === 'vehicle'
      ? `Vehicle change seen. Dispatch has the ${suspectDescriptionLabel(subject)}.`
      : 'Police saw you leave the vehicle. Break their line of sight.', emit);
  } else if (subject.kind === 'vehicle') {
    notice(s, 'police_transfer_hidden', identity.recognitionSaturated ? SATURATED_MESSAGE : policeIdentifies(s)
      ? 'This vehicle is already in the police description. Keep out of sight.'
      : 'Vehicle change unseen. Keep your distance and drive calmly while the search continues.', emit);
  }
}

function colorDistance(a: number, b: number): number {
  return Math.hypot(((a >>> 16) & 255) - ((b >>> 16) & 255),
    ((a >>> 8) & 255) - ((b >>> 8) & 255), (a & 255) - (b & 255));
}
/** Exact model and paint resemblance is stronger than a broad body silhouette. */
function resemblance(subject: SuspectVehicleDescription, known: readonly KnownSuspectVehicle[]): 0 | 1 | 2 {
  let result: 0 | 1 | 2 = 0;
  for (const record of known) {
    const paint = colorDistance(subject.color, record.color) <= 78;
    if (record.modelId === subject.modelId && paint) return 2;
    if (record.modelId === subject.modelId || record.body === subject.body && paint) result = 1;
  }
  return result;
}

function scrutinyRate(subject: SuspectVehicleDescription, similarity: 0 | 1 | 2,
  observer: PoliceSightObservation, distance: number): number {
  if (!observer.visible || !Number.isFinite(distance)) return 0;
  const tune = POLICE_IDENTIFICATION;
  let seconds = Infinity;
  const accept = (range: number, duration: number) => { if (distance <= range) seconds = Math.min(seconds, duration); };
  if (observer.kind === 'air') {
    // Seeing the roof of an unrelated closed car never identifies its driver.
    if (similarity === 2) accept(tune.airMatchingRange, tune.airMatchingSeconds);
    else if (similarity === 1) accept(tune.airMatchingRange * .7, tune.airMatchingSeconds * 1.35);
    if (subject.open) accept(tune.airOpenRange, tune.airOpenSeconds);
    // Aircraft have a visible cockpit at comparable altitude. Closed road
    // vehicles retain roof-only anonymity from an unrelated aerial patrol.
    if (subject.body === 'helicopter') accept(tune.airAircraftRange, tune.airAircraftSeconds);
  } else if (observer.kind === 'marine') {
    if (similarity > 0) accept(tune.marineMatchingRange, tune.marineMatchingSeconds * (similarity === 2 ? 1 : 1.35));
    accept(tune.marineCloseRange, tune.marineCloseSeconds);
    if (subject.open) accept(tune.openRange, tune.openSeconds * 1.35);
  } else {
    accept(tune.closeRange, tune.closeSeconds);
    if (similarity === 2) accept(tune.matchingRange, tune.matchingSeconds);
    else if (similarity === 1) accept(tune.similarRange, tune.similarSeconds);
    if (subject.open) accept(tune.openRange, tune.openSeconds);
  }
  return Number.isFinite(seconds) ? 1 / seconds : 0;
}

/** Only scrutiny clock. Several observers cannot multiply identification speed. */
export function stepPoliceIdentification(s: GameState, dt: number, observations: readonly PoliceSightObservation[],
  emit?: PoliceIdentificationEmit): void {
  const identity = s.wanted.identity;
  if (!identity || s.wanted.phase === 'clear' || identity.lastStepTick === s.tick || !Number.isFinite(dt) || dt <= 0) return;
  identity.lastStepTick = s.tick;
  const elapsed = Math.min(dt, .1), current = snapshotSuspect(s), subject = current.subject;
  const key = suspectSubjectKey(subject);
  if (identity.scrutinyTarget !== key) clearScrutiny(identity, key);
  const seen = observations.some(observer => observer.visible);
  if (policeIdentifies(s)) {
    clearScrutiny(identity, key);
    identity.matching = false; identity.exposed = subject.kind === 'person' || subject.open;
    if (seen) recordSuspectEvidence(s, current, 'police');
    return;
  }
  if (subject.kind !== 'vehicle') return;
  const similarity = resemblance(subject, identity.vehicles);
  identity.matching = similarity > 0; identity.exposed = subject.open;
  let strongest: PoliceSightObservation | undefined, strongestRate = 0;
  for (const observer of observations) {
    const rate = scrutinyRate(subject, similarity, observer, gap(observer, current.at));
    if (rate > strongestRate || rate > 0 && rate === strongestRate && observer.id < (strongest?.id ?? '')) {
      strongestRate = rate; strongest = observer;
    }
  }
  identity.observerId = strongest?.id ?? null; identity.observerKind = strongest?.kind ?? null;
  if (!strongest) {
    identity.scrutiny = Math.max(0, identity.scrutiny - elapsed * POLICE_IDENTIFICATION.decayPerSecond);
    if (identity.scrutiny === 0) identity.scrutinyAnnounced = false;
    return;
  }
  const car = s.vehicles.find(candidate => candidate.id === subject.vehicleId);
  const speeding = clamp(1 + Math.max(0, (car?.speed ?? 0) - POLICE_IDENTIFICATION.fastSpeed) / 22,
    1, POLICE_IDENTIFICATION.maximumSpeedMultiplier);
  identity.scrutiny = Math.min(1, identity.scrutiny + elapsed * strongestRate * speeding);
  if (!identity.scrutinyAnnounced && identity.scrutiny >= .055) {
    identity.scrutinyAnnounced = true;
    notice(s, 'police_identification_warning', similarity > 0
      ? 'This vehicle resembles a police description. Break sight before they confirm it.'
      : subject.open ? 'Your driver is exposed. Police are checking the vehicle.'
        : 'Police are close enough to check the driver. Break sight before they identify you.', emit);
  }
  if (identity.scrutiny >= 1) {
    recordSuspectEvidence(s, current, 'identification');
    notice(s, 'police_vehicle_identified', identity.recognitionSaturated ? SATURATED_MESSAGE
      : `Vehicle identified. Dispatch now has the ${suspectDescriptionLabel(subject)}.`, emit);
  }
}
