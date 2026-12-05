import type { Protagonist } from './rare-types';

/** Each lead carries a separate pager. Mara and Kian page each other. */
export type PagerLead = Protagonist;

/**
 * Where a page comes from. Story pages wait for the story to move on.
 * Every other source is optional, and ignoring it never costs the player anything.
 */
export type PagerSource =
  | 'story' | 'dispatch' | 'business' | 'workshop' | 'favor' | 'fixer'
  | 'personal' | 'rare' | 'acquaintance' | 'ambient';

export type PagerPriority = 'URGENT' | 'ROUTINE' | 'PERSONAL';

/**
 * unread → read (opened on the device) → called (the number was rung back).
 * A page ends as resolved (the matter is settled) or lapsed (the moment passed, without consequence).
 */
export type PagerStatus = 'unread' | 'read' | 'called' | 'resolved' | 'lapsed';

/** Values a source needs later to render a call or check whether the page still applies. */
export type PagerData = Record<string, string | number>;

export interface PagerMessage {
  /** Serial across both devices. */
  id: number;
  lead: PagerLead;
  /** The number on the device, 01 to 99, wrapping like the hardware. */
  number: number;
  source: PagerSource;
  /** Dedupe key: one page per opportunity, e.g. `business:taxi:12`. */
  key: string;
  /** Roster id, or `resident:<id>` for people Mara met on the street. */
  contact: string;
  /** Display name in pager capitals. */
  sender: string;
  /** The callback number. Story pages keep the sender's number even when no call is needed. */
  phone: string;
  priority: PagerPriority;
  /** Pager text, 1 to 3 short lines in capitals. */
  lines: string[];
  /** Play time at delivery, and the world clock label it showed. */
  at: number;
  clock: string;
  status: PagerStatus;
  /** True when ringing back from a payphone is the way to respond. */
  callback: boolean;
  /** CALL WHEN ALONE: the call waits until Mara is clear of police and company. */
  alone: boolean;
  /** Pager-clock time after which an unanswered offer lapses. Null waits indefinitely. */
  expires: number | null;
  /** One short line for the device once the matter moves on, e.g. "MET AT MERCER DINER". */
  note: string;
  data: PagerData;
}

export interface PagerPlace { x: number; z: number; label: string; radius: number }

/**
 * What a call back arranged. A meeting happens when the lead arrives on foot inside the window.
 * A hold or booking pays out through the existing counter or shift. Directions only point the way.
 */
export interface PagerArrangement {
  /** The message this came from. */
  id: number;
  kind: 'meet' | 'hold' | 'booking' | 'directions';
  lead: PagerLead;
  source: PagerSource;
  contact: string;
  sender: string;
  place: PagerPlace | null;
  /** Play-time window. */
  opens: number;
  closes: number;
  /** A missed meeting is rescheduled once, with a page saying so. */
  misses: number;
  data: PagerData;
}

export interface PagerState {
  version: 1;
  rng: number;
  /** Quiet play time: menus, missions and busy moments never build up a backlog of pages. */
  clock: number;
  /** Next sandbox page, on the quiet clock. */
  nextAt: number;
  serial: number;
  counters: Record<PagerLead, number>;
  messages: PagerMessage[];
  arrangements: PagerArrangement[];
  /** Message id the player chose to follow, shown as the destination marker. */
  tracked: number | null;
  /** Dedupe and per-source cooldowns: key → quiet-clock time when it may be paged again. */
  cooldowns: Record<string, number>;
  /** Residents whose thank-you was settled. They may later meet Mara as acquaintances. */
  friends: string[];
  /** Last simulation event already read for story pages. */
  lastEvent: number;
  revision: number;
}

/** Device view for the HUD and the pager screen. Never saved. */
export interface PagerView {
  lead: PagerLead;
  unread: number;
  otherUnread: number;
  messages: PagerMessage[];
  tracked: PagerMessage | null;
  /** Live arrangement for a message, when the call back set one. */
  arrangement: (id: number) => PagerArrangement | undefined;
}

export interface PagerCallLine { speaker: string; text: string }

/** What a payphone call produced, for the UI to play and file. */
export interface PagerCallResult {
  ok: boolean;
  /** Why the call could not be placed. */
  reason?: string;
  message?: PagerMessage;
  lines: PagerCallLine[];
  /** Ring cadence: how many rings before an answer, or `none` for a dead line. */
  rings: number;
  answer: 'person' | 'machine' | 'disconnected' | 'busy';
  /** The call ended with an offer to hand over to the other lead. */
  handover?: PagerLead;
}

export interface Payphone { id: string; x: number; z: number; label: string; heading: number }
