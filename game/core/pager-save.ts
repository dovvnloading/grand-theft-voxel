import type {
  PagerArrangement, PagerData, PagerLead, PagerMessage, PagerPlace, PagerPriority, PagerSource, PagerState, PagerStatus,
} from '../pager-types';
import { createPagerState } from './pager';

const LEADS: readonly PagerLead[] = ['mara', 'kian'];
const SOURCES: readonly PagerSource[] = ['story', 'dispatch', 'business', 'workshop', 'favor', 'fixer', 'personal', 'rare', 'acquaintance', 'ambient'];
const PRIORITIES: readonly PagerPriority[] = ['URGENT', 'ROUTINE', 'PERSONAL'];
const STATUSES: readonly PagerStatus[] = ['unread', 'read', 'called', 'resolved', 'lapsed'];
const KINDS: readonly PagerArrangement['kind'][] = ['meet', 'hold', 'booking', 'directions'];

/** The saved copy: transient event bookkeeping stays behind, and expired cooldowns are dropped. */
export function snapshotPager(p: PagerState): PagerState {
  const cooldowns: Record<string, number> = {};
  for (const [key, until] of Object.entries(p.cooldowns)) if (until >= p.clock) cooldowns[key] = until;
  return {
    version: 1, rng: p.rng >>> 0, clock: p.clock, nextAt: p.nextAt, serial: p.serial, counters: { ...p.counters },
    messages: p.messages.map(m => ({ ...m, lines: [...m.lines], data: { ...m.data } })),
    arrangements: p.arrangements.map(a => ({ ...a, place: a.place ? { ...a.place } : null, data: { ...a.data } })),
    tracked: p.tracked, cooldowns, friends: [...p.friends], lastEvent: 0, revision: p.revision,
  };
}

class PagerReadError extends Error {}
const fail = (what: string): never => { throw new PagerReadError(what); };
const record = (value: unknown, what: string): Record<string, unknown> =>
  value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : fail(what);
const finite = (value: unknown, what: string, min = -1e12, max = 1e12): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : fail(what);
const integer = (value: unknown, what: string, min: number, max: number): number =>
  Number.isSafeInteger(value) && (value as number) >= min && (value as number) <= max ? value as number : fail(what);
const text = (value: unknown, what: string, max: number, pattern?: RegExp): string =>
  typeof value === 'string' && value.length <= max && (!pattern || pattern.test(value)) ? value : fail(what);
const flag = (value: unknown, what: string): boolean => typeof value === 'boolean' ? value : fail(what);
const oneOf = <T extends string>(value: unknown, options: readonly T[], what: string): T =>
  options.includes(value as T) ? value as T : fail(what);

function readData(value: unknown): PagerData {
  const source = record(value, 'Pager data'), data: PagerData = {};
  const entries = Object.entries(source);
  if (entries.length > 16) fail('Pager data');
  for (const [key, item] of entries) {
    if (!/^[a-z]{1,16}$/.test(key)) fail('Pager data key');
    data[key] = typeof item === 'number' ? finite(item, 'Pager data') : text(item, 'Pager data', 300);
  }
  return data;
}

function readPlace(value: unknown): PagerPlace | null {
  if (value === null) return null;
  const place = record(value, 'Pager place');
  return { x: finite(place.x, 'Pager place'), z: finite(place.z, 'Pager place'), label: text(place.label, 'Pager place', 60),
    radius: finite(place.radius, 'Pager place', 0, 400) };
}

function readMessage(value: unknown, serial: number): PagerMessage {
  const m = record(value, 'Pager message');
  const lines = Array.isArray(m.lines) && m.lines.length <= 8 ? m.lines.map(item => text(item, 'Pager line', 40)) : fail('Pager lines');
  return {
    id: integer(m.id, 'Pager message id', 1, serial), lead: oneOf(m.lead, LEADS, 'Pager lead'), number: integer(m.number, 'Pager number', 1, 99),
    source: oneOf(m.source, SOURCES, 'Pager source'), key: text(m.key, 'Pager key', 120, /^[a-z]+:[^\s]{1,110}$/),
    contact: text(m.contact, 'Pager contact', 80), sender: text(m.sender, 'Pager sender', 40), phone: text(m.phone, 'Pager phone', 8, /^555-01\d\d$/),
    priority: oneOf(m.priority, PRIORITIES, 'Pager priority'), lines, at: finite(m.at, 'Pager time', 0, 1e9),
    clock: text(m.clock, 'Pager clock', 5, /^\d\d:\d\d$/), status: oneOf(m.status, STATUSES, 'Pager status'),
    callback: flag(m.callback, 'Pager callback'), alone: flag(m.alone, 'Pager alone'),
    expires: m.expires === null ? null : finite(m.expires, 'Pager expiry'), note: text(m.note, 'Pager note', 60), data: readData(m.data),
  };
}

function readArrangement(value: unknown, ids: Set<number>): PagerArrangement {
  const a = record(value, 'Pager arrangement');
  const id = integer(a.id, 'Pager arrangement id', 1, 1e9);
  if (!ids.has(id)) fail('Pager arrangement without a page');
  return {
    id, kind: oneOf(a.kind, KINDS, 'Pager arrangement kind'), lead: oneOf(a.lead, LEADS, 'Pager lead'), source: oneOf(a.source, SOURCES, 'Pager source'),
    contact: text(a.contact, 'Pager contact', 80), sender: text(a.sender, 'Pager sender', 40), place: readPlace(a.place),
    opens: finite(a.opens, 'Pager window'), closes: finite(a.closes, 'Pager window'), misses: integer(a.misses, 'Pager misses', 0, 1), data: readData(a.data),
  };
}

function strictPager(value: unknown): PagerState {
  const p = record(value, 'Pager');
  if (p.version !== 1) fail('Pager version');
  const serial = integer(p.serial, 'Pager serial', 0, 1e9);
  const counters = record(p.counters, 'Pager counters');
  if (!Array.isArray(p.messages) || p.messages.length > 80) fail('Pager messages');
  const messages = (p.messages as unknown[]).map(item => readMessage(item, serial));
  const ids = new Set(messages.map(m => m.id));
  if (ids.size !== messages.length) fail('Duplicate pager message');
  if (!Array.isArray(p.arrangements) || p.arrangements.length > 40) fail('Pager arrangements');
  const arrangements = (p.arrangements as unknown[]).map(item => readArrangement(item, ids));
  if (new Set(arrangements.map(a => a.id)).size !== arrangements.length) fail('Duplicate pager arrangement');
  const tracked = p.tracked === null ? null : integer(p.tracked, 'Pager tracking', 1, serial);
  const cooldowns: Record<string, number> = {};
  const entries = Object.entries(record(p.cooldowns, 'Pager cooldowns'));
  if (entries.length > 600) fail('Pager cooldowns');
  for (const [key, until] of entries) cooldowns[text(key, 'Pager cooldown key', 120)] = finite(until, 'Pager cooldown');
  if (!Array.isArray(p.friends) || p.friends.length > 64) fail('Pager friends');
  const friends = (p.friends as unknown[]).map(item => text(item, 'Pager friend', 24, /^(?:civilian|resident)-\d{1,5}$/));
  return {
    version: 1, rng: integer(p.rng, 'Pager seed', 0, 0xffffffff), clock: finite(p.clock, 'Pager clock', 0, 1e9),
    nextAt: finite(p.nextAt, 'Pager schedule', 0, 2e9), serial,
    counters: { mara: integer(counters.mara, 'Pager counter', 0, 99), kian: integer(counters.kian, 'Pager counter', 0, 99) },
    messages, arrangements, tracked: tracked !== null && arrangements.some(a => a.id === tracked) ? tracked : null,
    cooldowns, friends, lastEvent: 0, revision: integer(p.revision, 'Pager revision', 0, Number.MAX_SAFE_INTEGER),
  };
}

/**
 * The pager holds no authoritative progress: rewards live in the ledger, and every page is
 * re-checked against the world. A damaged pager block therefore resets only the pager,
 * so it can never cost the player a save slot.
 */
export function readPager(value: unknown, seed: number): PagerState {
  if (value === undefined) return createPagerState(seed);
  try { return strictPager(value); } catch (error) {
    if (!(error instanceof PagerReadError)) throw error;
    if (typeof console !== 'undefined') console.warn(`Pager memory was unreadable (${error.message}); the device starts empty.`);
    return createPagerState(seed);
  }
}
