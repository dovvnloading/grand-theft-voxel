import type { GameEvent, GameState, Vec2 } from './core/types';
import type { VehicleBody } from './vehicle-types';
import { resolveVehicleModel } from './vehicle-catalog';

export type PoliceObserverKind = 'ground' | 'foot' | 'air' | 'marine';
export type PoliceEvidenceSource = 'witness' | 'police' | 'crime' | 'transfer' | 'identification';
export interface SuspectVehicleDescription {
  kind: 'vehicle';
  vehicleId: string; modelId: string; name: string; body: VehicleBody; color: number;
  open: boolean;
}
export interface SuspectPersonDescription {
  kind: 'person'; protagonist: 'mara' | 'kian';
}
export type SuspectDescription = SuspectVehicleDescription | SuspectPersonDescription;
/** Captured when somebody sees the suspect, never rebuilt when a caller finishes dialing. */
export interface SuspectObservation {
  subject: SuspectDescription; at: Vec2; observedAt: number;
}
export interface KnownSuspectVehicle extends SuspectVehicleDescription {
  firstSeenAt: number; lastSeenAt: number; source: PoliceEvidenceSource;
}
export interface PoliceSightObservation extends Vec2 {
  id: string; kind: PoliceObserverKind;
  /** Raw physical sight: range, facing, occlusion and observer availability already checked. */
  visible: boolean;
}
export interface PoliceIdentificationState {
  vehicles: KnownSuspectVehicle[];
  /** Exact identity survives when an older detailed description leaves the recent list. */
  knownVehicleIds: string[];
  recognitionSaturated: boolean;
  lastConfirmed: SuspectObservation;
  source: PoliceEvidenceSource;
  /** The exact current subject owns this meter; changing subjects discards its progress. */
  scrutinyTarget: string; scrutiny: number;
  observerId: string | null; observerKind: PoliceObserverKind | null;
  matching: boolean; exposed: boolean;
  lastStepTick: number;
  scrutinyAnnounced: boolean;
  message: string; messageUntil: number;
  revision: number;
}
export type PoliceIdentificationEmit = (key: string, extra?: Partial<GameEvent>) => void;

export const POLICE_IDENTIFICATION = Object.freeze({
  maxKnownVehicles: 8,
  maxKnownVehicleIds: 256,
  closeRange: 14, closeSeconds: 2.8,
  matchingRange: 34, matchingSeconds: 1.6,
  similarRange: 25, similarSeconds: 2.3,
  openRange: 30, openSeconds: 1.35,
  airMatchingRange: 75, airMatchingSeconds: 3.1,
  airOpenRange: 42, airOpenSeconds: 2.1,
  airAircraftRange: 55, airAircraftSeconds: 2.8,
  marineCloseRange: 12, marineCloseSeconds: 3.4,
  marineMatchingRange: 45, marineMatchingSeconds: 2.6,
  decayPerSecond: .34,
  fastSpeed: 18, maximumSpeedMultiplier: 1.6,
  noticeSeconds: 5,
});

/** Public colour names are deliberately broad: dispatch describes appearance, not RGB values. */
export function suspectColorName(color: number): string {
  const r = (color >>> 16) & 255, g = (color >>> 8) & 255, b = color & 255;
  const high = Math.max(r, g, b), low = Math.min(r, g, b);
  if (high < 65) return 'dark';
  if (high - low < 25) return high > 195 ? 'white' : high > 125 ? 'silver' : 'gray';
  if (r > g * 1.22 && r > b * 1.18) return r < 145 ? 'burgundy' : 'red';
  if (b > r * 1.15 && b > g * 1.02) return 'blue';
  if (g > r * 1.1 && g > b * 1.07) return 'green';
  if (r > b * 1.45 && g > b * 1.25) return high > 195 ? 'yellow' : 'brown';
  if (b > g * 1.18 && r > g * 1.1) return 'purple';
  return high > 190 ? 'cream' : 'gray';
}
export function suspectDescriptionLabel(subject: SuspectDescription): string {
  return subject.kind === 'person' ? `${subject.protagonist === 'kian' ? 'Kian' : 'Mara'} · on foot`
    : `${suspectColorName(subject.color)} ${subject.name}`;
}
export function suspectSubjectKey(subject: SuspectDescription): string {
  return subject.kind === 'vehicle' ? `vehicle:${subject.vehicleId}` : `person:${subject.protagonist}`;
}

export interface PoliceIdentificationView {
  state: 'known' | 'unconfirmed' | 'scrutiny';
  description: string; current: string;
  progress: number; matching: boolean; exposed: boolean;
  observer: PoliceObserverKind | null;
  message: string;
  knownVehicles: number;
  recognitionSaturated: boolean;
}
/** Read-only projection: UI queries never accumulate identification or refresh evidence. */
export function policeIdentificationView(s: GameState): PoliceIdentificationView | null {
  const identity = s.wanted.identity;
  if (!identity || s.wanted.phase === 'clear') return null;
  const car = s.vehicles.find(candidate => candidate.id === s.player.vehicleId);
  const known = !car || identity.recognitionSaturated || identity.knownVehicleIds.includes(car.id);
  const key = car ? `vehicle:${car.id}` : `person:${s.protagonists.active}`;
  const progress = identity.scrutinyTarget === key ? Math.max(0, Math.min(1, identity.scrutiny)) : 0;
  return { state: known ? 'known' : progress > .01 ? 'scrutiny' : 'unconfirmed',
    description: suspectDescriptionLabel(identity.lastConfirmed.subject),
    current: car ? `${suspectColorName(car.color)} ${resolveVehicleModel(car).name}` : `${s.protagonists.active === 'kian' ? 'Kian' : 'Mara'} · ${s.player.swimming ? 'swimming' : 'on foot'}`,
    progress: known ? 0 : progress, matching: !known && identity.matching, exposed: !known && identity.exposed,
    observer: known ? null : identity.observerKind,
    message: s.time < identity.messageUntil ? identity.message : '', knownVehicles: identity.knownVehicleIds.length,
    recognitionSaturated: identity.recognitionSaturated };
}
