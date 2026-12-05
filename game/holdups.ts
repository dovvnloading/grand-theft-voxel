import { CLOTHING_STORES } from './clothing-stores';
import { WEAPON_STORES } from './weapon-stores';
import { venueById } from './venues';
import type { Vec2 } from './core/types';

/** A till belongs to a real customer counter, never to a whole building radius. */
export interface HoldupTarget {
  id: string;
  kind: 'venue' | 'weapon' | 'clothing';
  venueId?: string;
  storeId?: string;
  name: string;
  staff: string;
  /** Local room coordinates for venues; world coordinates for open shops. */
  position: Vec2;
  /** Far end of a staffed customer edge; reach follows this segment instead of one floor spot. */
  counterEnd?: Vec2;
  /** Vehicle-reachable response point when the till is inside a pedestrian-only shop. */
  reportPosition?: Vec2;
  staffPosition: Vec2;
  payout: number;
  tier: number;
  county?: boolean;
}

export const HOLDUP_SECONDS = 4.2;
/** A brief deliberate wind-up protects against an accidental command press. */
export const HOLDUP_REPORT_SECONDS = .8;
export const HOLDUP_COOLDOWN = 360;
export const HOLDUP_REACH = 1.65;

const counter = (venueId: string, staff: string, x: number, z: number, payout: number): HoldupTarget => {
  const venue = venueById(venueId)!;
  const resident = venue.residents.find(person => person.name === staff)!;
  return { id: `venue:${venueId}`, kind: 'venue', venueId, name: venue.name, staff,
    position: { x, z }, staffPosition: { x: resident.x, z: resident.z }, payout, tier: 2 };
};

/** Public services, private homes and working offices are not cash registers. */
export const HOLDUP_TARGETS: readonly HoldupTarget[] = [
  counter('mercer-diner', 'Mae Mercer', 4.5, -.7, 95),
  counter('saint-electric', 'Rae', -7.7, .5, 160),
  counter('blue-hour', 'Nico', 1, -4, 120),
  counter('palace-dancehall', 'Lena', 7.3, -.1, 175),
  counter('harbor-hotel', 'Night porter', -5.9, -3.1, 210),
  counter('quay-fish-market', 'Mina', 5.8, -3.8, 85),
  counter('canal-kitchen', 'Lina Sutter', 3.2, .1, 85),
  counter('union-taproom', 'Sol', -1.2, -.5, 70),
  counter('south-ferry', 'Ticket clerk', -7, -3.5, 130),
  counter('freight-exchange', 'Jo Bell', 7.7, 4.5, 75),
  counter('lantern-noodle-bar', 'Ren Lau', 1.4, -.25, 105),
  counter('grand-palace', 'Concession attendant', 7.7, 5.6, 110),
  counter('blue-hour-arcade', 'Jules', 5.4, 5.7, 135),
  ...WEAPON_STORES.map((store): HoldupTarget => ({
    id: `weapon:${store.id}`, kind: 'weapon', storeId: store.id, name: `Brass & Iron · ${store.name}`,
    staff: store.clerk, position: store.counter, counterEnd: { x: store.counter.x + 5.5, z: store.counter.z },
    staffPosition: { x: store.footprint.x + 1.7, z: store.footprint.z - 5.8 },
    payout: store.county ? 145 : store.style === 'dock' ? 180 : 220, tier: 2, county: store.county,
  })),
  ...CLOTHING_STORES.map((store): HoldupTarget => ({
    id: `clothing:${store.id}`, kind: 'clothing', storeId: store.id, name: store.name,
    staff: store.clerk, position: store.counter, reportPosition: store.position,
    staffPosition: { x: store.footprint.x + 5.8, z: store.footprint.z - 6.8 },
    payout: store.style === 'tailoring' ? 225 : store.style === 'streetwear' ? 165 : 120, tier: 2,
  })),
];

const targets = new Map(HOLDUP_TARGETS.map(target => [target.id, target]));
export const holdupTarget = (id?: string | null): HoldupTarget | undefined => id ? targets.get(id) : undefined;

export interface HoldupRecord {
  attempts: number;
  reportedAt: number;
  cooldownUntil: number;
}
export interface HoldupReport {
  targetId: string;
  position: Vec2;
  reportedAt: number;
  tier: number;
  /** Unsecured cash is forfeited on recovery; saving is not an escape route. */
  cashTaken: number;
}
export interface HoldupProgress {
  records: Record<string, HoldupRecord>;
  pending: HoldupReport | null;
}
export interface HoldupState extends HoldupProgress {
  active: { targetId: string; elapsed: number; reported: boolean } | null;
  held: boolean;
}

export function freshHoldups(progress?: HoldupProgress): HoldupState {
  return { records: structuredClone(progress?.records ?? {}), pending: progress?.pending ? structuredClone(progress.pending) : null,
    active: null, held: false };
}
export function snapshotHoldups(state: HoldupState): HoldupProgress {
  return { records: structuredClone(state.records), pending: state.pending ? structuredClone(state.pending) : null };
}
