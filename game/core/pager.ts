import { fridayDue } from '../friday-list';
import { isAmbition } from '../ambitions';
import { HEIST_DROP_SPOTS } from '../heist';
import { M05_DIALOGUE } from '../m05-content';
import { PAGER_ROSTER, PAGER_TUNING as T, pagerWrap, type PagerPage } from '../pager-content';
import { activeProtagonist } from '../protagonists';
import { payphoneAt } from '../payphones';
import { worldClock } from '../world-clock';
import type {
  PagerArrangement, PagerCallLine, PagerCallResult, PagerData, PagerLead, PagerMessage, PagerPlace, PagerSource, PagerState,
} from '../pager-types';
import { crimePlayerBusy } from './city-crime';
import { cityCanStart } from './city-life';
import {
  ambitionPageDraft, meetingLines, PAGER_SOURCES, pagerHeldPrice, sayTime, type PagerContext, type PagerDraft, type PagerHooks,
} from './pager-sources';
import type { GameState, Vec2, WorldDefinition } from './types';

export { pagerHeldPrice, type PagerHooks };

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const final = (m: PagerMessage) => m.status === 'resolved' || m.status === 'lapsed';

export function createPagerState(seed: number): PagerState {
  const rng = (seed ^ 0x3c1a9e55) >>> 0;
  const [low, high] = T.firstPage;
  return {
    version: 1, rng, clock: 0, nextAt: low + rng % (high - low + 1), serial: 0, counters: { mara: 0, kian: 0 },
    messages: [], arrangements: [], tracked: null, cooldowns: {}, friends: [], lastEvent: 0, revision: 0,
  };
}

function roll(p: PagerState): number {
  p.rng = (Math.imul(1664525, p.rng) + 1013904223) >>> 0;
  return p.rng / 4294967296;
}

/**
 * Sandbox pages only arrive between activities. The clock stands still during missions,
 * chases, menus and recovery, so nothing piles up while the player is busy.
 */
export function pagerQuiet(s: GameState): boolean {
  return s.mission.completed && !s.rare.active && !s.yard && !s.night.active && !s.city.active && !s.sideJob.active
    && !s.businesses.active && !s.county.work && !crimePlayerBusy(s) && (!s.palace || s.palace.phase === 'finished')
    && s.recoveryTimer <= 0 && s.player.health > 0 && s.wanted.phase === 'clear' && !s.trafficLaw?.stop && !s.disturbance.call
    && !s.regional?.finale && !s.player.swimming && cityCanStart(s);
}

/** Open pages still ask something of the player; story pages and arranged meetings count. */
export function pagerOpen(p: PagerState, m: PagerMessage): boolean {
  if (final(m)) return false;
  if (m.status === 'unread') return true;
  return m.callback && m.status === 'read' || p.arrangements.some(item => item.id === m.id) || m.source === 'story' && m.data.story !== 'ca';
}

const arrangementFor = (p: PagerState, id: number) => p.arrangements.find(item => item.id === id);

function trim(p: PagerState, lead: PagerLead): void {
  const mine = p.messages.filter(m => m.lead === lead);
  let excess = mine.length - T.memory;
  if (excess <= 0) return;
  // Like the hardware: the oldest settled messages make room first, then old read ones.
  const order = [...mine].sort((a, b) => Number(pagerOpen(p, a)) - Number(pagerOpen(p, b)) || a.id - b.id);
  const drop = new Set<number>();
  for (const m of order) {
    if (excess <= 0) break;
    if (arrangementFor(p, m.id) || m.status === 'unread' && excess < 10) continue;
    drop.add(m.id); excess--;
  }
  p.messages = p.messages.filter(m => !drop.has(m.id));
  if (p.tracked !== null && drop.has(p.tracked)) p.tracked = null;
}

interface Delivery {
  source: PagerSource; key: string; lead: PagerLead; contact: string; page: PagerPage;
  callback: boolean; expires: number | null; data: PagerData;
}

function deliver(s: GameState, item: Delivery, hooks: PagerHooks): PagerMessage {
  const p = s.pager;
  p.counters[item.lead] = p.counters[item.lead] % 99 + 1;
  const message: PagerMessage = {
    id: ++p.serial, lead: item.lead, number: p.counters[item.lead], source: item.source, key: item.key, contact: item.contact,
    sender: item.page.sender, phone: item.page.phone, priority: item.page.priority, lines: item.page.lines.slice(0, 8),
    at: s.time, clock: worldClock(s.time).label, status: 'unread', callback: item.callback, alone: !!item.page.alone,
    expires: item.expires, note: '', data: item.data,
  };
  p.messages.push(message);
  trim(p, item.lead);
  p.revision++;
  hooks.emit('mission', 'pager_page', { ref: String(message.id), value: message.number, speaker: message.sender, text: message.lines.join(' ') });
  return message;
}

function storyPage(s: GameState, hooks: PagerHooks, lead: PagerLead, contact: keyof typeof PAGER_ROSTER, key: string, text: string, data: PagerData): void {
  const p = s.pager;
  if (p.messages.some(m => m.key === key) || p.cooldowns[key] !== undefined) return;
  p.cooldowns[key] = 1e9;
  const person = PAGER_ROSTER[contact];
  deliver(s, {
    source: 'story', key, lead, contact, callback: false, expires: null, data,
    page: { sender: person.sender, phone: person.phone, priority: contact === 'augie' ? 'ROUTINE' : 'URGENT', lines: pagerWrap(text) },
  }, hooks);
}

/** The campaign already pages Mara. Those pages are now filed on her device. */
function readStoryEvents(s: GameState, hooks: PagerHooks): void {
  const p = s.pager;
  if (p.lastEvent > s.eventSerial) p.lastEvent = s.eventSerial;
  const fresh = s.events.filter(event => event.id > p.lastEvent);
  p.lastEvent = s.eventSerial;
  for (const event of fresh) {
    if (event.key === 'ca_installment' && event.text)
      storyPage(s, hooks, 'mara', 'augie', `story:ca:${p.serial + 1}`, event.text, { story: 'ca' });
    else if (event.key === 'hx_paged' && event.text)
      storyPage(s, hooks, 'mara', 't', 'story:hx_paged', event.text, { story: 'hx_paged' });
    else if (event.key === 'hx_drop_paged' && event.text && event.x !== undefined && event.z !== undefined)
      storyPage(s, hooks, 'mara', 't', `story:hx_drop:${Math.round(event.x)}:${Math.round(event.z)}:${p.serial + 1}`, event.text,
        { story: 'hx_drop', x: event.x, z: event.z });
    else if (event.key === 'm05_paged')
      storyPage(s, hooks, 'mara', 'marr', 'story:m05', M05_DIALOGUE.m05_paged?.[0]?.text ?? 'DISPATCH ARCHIVE. FRONT LOT.', { story: 'm05' });
  }
  p.lastEvent = s.eventSerial;
}

/** Roz’s message for Kian is a standing call at Mercer’s, so it is paged as soon as it is due. */
function stepFridayPage(s: GameState, hooks: PagerHooks): void {
  if (!fridayDue(s) || s.friday && s.friday.stage !== 'offer') return;
  storyPage(s, hooks, 'kian', 'roz', 'story:friday', 'CALL AT MERCER’S DINER. ASK FOR THE BOOTH PHONE. —ROZ', { story: 'friday' });
}

function settleStory(s: GameState, m: PagerMessage): { status: 'resolved' | 'lapsed'; note: string } | null {
  if (m.data.story === 'hx_drop') {
    const x = Number(m.data.x), z = Number(m.data.z);
    const waiting = s.heist.drops.some(drop => !drop.collected && gap(HEIST_DROP_SPOTS[drop.spot].at, { x, z }) < 1);
    return waiting ? null : { status: 'resolved', note: 'COLLECTED' };
  }
  return PAGER_SOURCES.story.settle(s, m, undefined, { emit() {}, pay: () => false });
}

function close(s: GameState, m: PagerMessage, status: 'resolved' | 'lapsed', note: string): void {
  note = note.slice(0, 60); // the save reader holds notes to 60 characters
  const p = s.pager;
  m.status = status; m.note = note;
  p.arrangements = p.arrangements.filter(item => item.id !== m.id);
  // A follow-up about a missed meeting closes with the meeting it was about.
  for (const other of p.messages) if (Number(other.data.followup) === m.id && !final(other)) { other.status = status; other.note = note; }
  if (p.tracked === m.id) p.tracked = null;
  p.revision++;
}

function settle(s: GameState, hooks: PagerHooks): void {
  const p = s.pager;
  for (const m of [...p.messages]) {
    if (final(m) || m.data.followup !== undefined) continue;
    const arrangement = arrangementFor(p, m.id);
    const outcome = m.source === 'story' ? settleStory(s, m) : PAGER_SOURCES[m.source].settle(s, m, arrangement, hooks);
    if (outcome) { close(s, m, outcome.status, outcome.note); continue; }
    // Offers that nobody answered simply lapse. Nothing is taken from the player.
    if (!arrangement && m.status !== 'called' && m.expires !== null && p.clock > m.expires) close(s, m, 'lapsed', 'OFFER LAPSED');
  }
}

function missedMeeting(s: GameState, arrangement: PagerArrangement, hooks: PagerHooks): void {
  const p = s.pager, m = p.messages.find(item => item.id === arrangement.id);
  if (!m) { p.arrangements = p.arrangements.filter(item => item !== arrangement); return; }
  if (arrangement.misses === 0) {
    // Missing someone once is ordinary city life: they ask again, once, with time to get there.
    arrangement.misses = 1;
    arrangement.opens = s.time + T.meetRetryDelay;
    arrangement.closes = arrangement.opens + T.meetWindow;
    m.note = 'MISSED · ASKED AGAIN';
    const place = arrangement.place?.label ?? 'SAME PLACE';
    deliver(s, {
      source: m.source, key: `${m.key}:again`, lead: arrangement.lead, contact: m.contact, callback: false, expires: null,
      data: { ...m.data, followup: m.id },
      page: { sender: m.sender, phone: m.phone, priority: 'PERSONAL', lines: pagerWrap(`MISSED YOU. NO HARM. ${place} AFTER ${sayTime(arrangement.opens)}?`) },
    }, hooks);
    return;
  }
  close(s, m, 'lapsed', 'MISSED · NO HARM DONE');
  if (m.source === 'favor') p.cooldowns[`favor:${String(m.data.resident)}`] = p.clock + T.cooldown.retry;
}

function stepArrangements(s: GameState, w: WorldDefinition, hooks: PagerHooks): void {
  const p = s.pager, lead = activeProtagonist(s);
  for (const arrangement of [...p.arrangements]) {
    if (arrangement.kind === 'meet') {
      if (s.time > arrangement.closes) { missedMeeting(s, arrangement, hooks); continue; }
      const place = arrangement.place;
      if (!place || arrangement.lead !== lead || s.time < arrangement.opens || s.player.vehicleId || s.wanted.phase !== 'clear'
        || s.recoveryTimer > 0 || gap(s.player, place) > place.radius) continue;
      const m = p.messages.find(item => item.id === arrangement.id);
      const spec = m && PAGER_SOURCES[m.source];
      if (!m || !spec?.meet) { p.arrangements = p.arrangements.filter(item => item !== arrangement); continue; }
      const note = spec.meet(context(s, w, lead), m, arrangement, hooks);
      close(s, m, 'resolved', note);
      hooks.emit('mission', 'pager_meet', { ref: String(m.id), speaker: m.sender, text: note });
    } else if (arrangement.kind === 'directions' && s.time > arrangement.closes) {
      // A promised Ambition appointment has no deadline. Its visit settles the directions.
      if (arrangement.source === 'rare') {
        const event = arrangement.data.event ?? p.messages.find(message => message.id === arrangement.id)?.data.event;
        if (isAmbition(String(event))) continue;
      }
      // Directions only point the way. When they go stale the page itself stays filed.
      p.arrangements = p.arrangements.filter(item => item !== arrangement);
      if (p.tracked === arrangement.id) p.tracked = null;
      p.revision++;
    }
  }
}

function context(s: GameState, w: WorldDefinition, lead: PagerLead): PagerContext {
  return { s, w, lead, clock: s.pager.clock, roll: () => roll(s.pager) };
}

function openCount(p: PagerState, lead: PagerLead): number {
  return p.messages.filter(m => m.lead === lead && m.source !== 'story' && pagerOpen(p, m)).length;
}

/** Choose one sandbox page from everyone who has something to say, weighted by source. */
function sandboxPage(s: GameState, w: WorldDefinition, hooks: PagerHooks): boolean {
  const p = s.pager, lead = activeProtagonist(s);
  if (openCount(p, lead) >= T.openLimit) return false;
  const ctx = context(s, w, lead);
  const offers: { draft: PagerDraft; weight: number }[] = [];
  for (const spec of Object.values(PAGER_SOURCES)) if (spec.weight > 0)
    for (const draft of spec.drafts(ctx)) offers.push({ draft, weight: spec.weight });
  if (!offers.length) return false;
  let ticket = roll(p) * offers.reduce((sum, offer) => sum + offer.weight, 0);
  const chosen = offers.find(offer => (ticket -= offer.weight) < 0) ?? offers[offers.length - 1];
  Object.assign(p.cooldowns, chosen.draft.cooldowns);
  deliver(s, chosen.draft, hooks);
  return true;
}

function pruneCooldowns(p: PagerState): void {
  for (const [key, until] of Object.entries(p.cooldowns)) if (until < p.clock && until < 1e9) delete p.cooldowns[key];
}

/** Runs once per fixed step after the frame, like the nutrition and lottery clocks. */
export function stepPager(s: GameState, dt: number, w: WorldDefinition, hooks: PagerHooks): void {
  const p = s.pager;
  if (!p) return;
  readStoryEvents(s, hooks);
  if (dt <= 0) return;
  const quiet = pagerQuiet(s);
  if (quiet) p.clock += dt;
  stepArrangements(s, w, hooks);
  if (s.tick % 30 === 0) {
    stepFridayPage(s, hooks);
    settle(s, hooks);
  }
  if (s.tick % 600 === 0) pruneCooldowns(p);
  // One standing personal invitation per lead may arrive even when the ordinary inbox is full.
  // It is delivered exactly once and never competes with random work or wrong-number pages.
  const appointment = quiet ? ambitionPageDraft(s) : null;
  if (appointment) {
    Object.assign(p.cooldowns, appointment.cooldowns);
    deliver(s, appointment, hooks);
    p.nextAt = Math.max(p.nextAt, p.clock + T.interval[0]);
    return;
  }
  if (!quiet || p.clock < p.nextAt) return;
  const [low, high] = T.interval;
  p.nextAt = p.clock + (sandboxPage(s, w, hooks) ? low + roll(p) * (high - low) : 30);
}

// ——— Device actions ———————————————————————————————————————————————————————

export function pagerMessages(s: GameState, lead: PagerLead = activeProtagonist(s)): PagerMessage[] {
  return s.pager.messages.filter(m => m.lead === lead).sort((a, b) => b.id - a.id);
}

export function pagerUnread(s: GameState, lead: PagerLead = activeProtagonist(s)): number {
  return s.pager.messages.filter(m => m.lead === lead && m.status === 'unread').length;
}

export function otherLead(s: GameState): PagerLead {
  return activeProtagonist(s) === 'mara' ? 'kian' : 'mara';
}

export function pagerArrangement(s: GameState, id: number): PagerArrangement | undefined {
  return arrangementFor(s.pager, id);
}

export function markPagerRead(s: GameState, id: number): boolean {
  const m = s.pager.messages.find(item => item.id === id);
  if (!m || m.status !== 'unread') return false;
  m.status = 'read'; s.pager.revision++;
  return true;
}

/** Erasing is the player’s choice, except while something is arranged on the strength of the page. */
export function erasePagerMessage(s: GameState, id: number): boolean {
  const p = s.pager, m = p.messages.find(item => item.id === id);
  if (!m || arrangementFor(p, id) || m.source === 'story' && !final(m) && m.data.story !== 'ca') return false;
  p.messages = p.messages.filter(item => item !== m);
  if (p.tracked === id) p.tracked = null;
  p.revision++;
  return true;
}

export function trackPagerMessage(s: GameState, id: number | null): boolean {
  const p = s.pager;
  if (id !== null && !arrangementFor(p, id)?.place) return false;
  p.tracked = id; p.revision++;
  return true;
}

/** The place the player chose to follow on the device, for the destination marker. */
export function pagerWaypoint(s: GameState): PagerPlace | null {
  const p = s.pager;
  if (p?.tracked === null || p?.tracked === undefined) return null;
  const arrangement = arrangementFor(p, p.tracked);
  return arrangement && arrangement.lead === activeProtagonist(s) ? arrangement.place : null;
}

// ——— Payphones and calls ————————————————————————————————————————————————————

export function pagerCallbacks(s: GameState): PagerMessage[] {
  const p = s.pager;
  return pagerMessages(s).filter(m => m.callback && (m.status === 'unread' || m.status === 'read') && !arrangementFor(p, m.id));
}

const policeNearby = (s: GameState) =>
  s.vehicles.some(car => (car.role === 'police' || car.role === 'marine-police') && car.health > 0 && gap(car, s.player) < 45)
  || s.peds.some(actor => actor.role === 'officer' && actor.health > 0 && gap(actor, s.player) < 45);

/** CALL WHEN ALONE is a condition, not decoration. */
export function pagerCallReason(s: GameState, m: PagerMessage): string | null {
  if (s.wanted.phase !== 'clear') return 'Lose the heat before making a call.';
  if (m.alone && (policeNearby(s) || s.trafficLaw?.stop)) return 'CALL WHEN ALONE · police are too close.';
  return null;
}

function phoneReason(s: GameState): string | null {
  if (s.player.vehicleId || s.player.swimming || s.safehouse.inside || s.venue || s.recoveryTimer > 0 || s.player.health <= 0) return 'Step up to the phone on foot.';
  return payphoneAt(s) ? null : 'There is no payphone here.';
}

/** Shown only when the lead has someone to ring back, so phones never nag. */
export function payphonePrompt(s: GameState): string | null {
  if (!s.pager || phoneReason(s)) return null;
  const waiting = pagerCallbacks(s).length;
  if (!waiting) return null;
  if (s.wanted.phase !== 'clear') return 'Payphone · lose the heat before making a call';
  return `Use the payphone · ${waiting} ${waiting === 1 ? 'number' : 'numbers'} to call back`;
}

export function usePayphone(s: GameState, hooks: PagerHooks): boolean {
  if (!s.pager || phoneReason(s) || !pagerCallbacks(s).length) return false;
  const phone = payphoneAt(s)!;
  if (s.wanted.phase !== 'clear') { hooks.emit('mission', 'pager_blocked', { text: 'Lose the heat before making a call.' }); return true; }
  hooks.emit('mission', 'pager_phone', { ref: phone.id, text: phone.label });
  return true;
}

export function placePagerCall(s: GameState, w: WorldDefinition, id: number, hooks: PagerHooks): PagerCallResult {
  const p = s.pager, m = p.messages.find(item => item.id === id);
  const refuse = (reason: string): PagerCallResult => ({ ok: false, reason, lines: [], rings: 0, answer: 'busy' });
  if (!m || m.lead !== activeProtagonist(s)) return refuse('That page is not on this pager.');
  if (!m.callback || final(m) || m.status === 'called' || arrangementFor(p, id)) return refuse('There is nothing to call back about.');
  const blocked = phoneReason(s) ?? pagerCallReason(s, m);
  if (blocked) return refuse(blocked);
  const lead = activeProtagonist(s);
  const outcome = PAGER_SOURCES[m.source].call(context(s, w, lead), m);
  m.status = 'called'; m.note = outcome.note.slice(0, 60);
  if (outcome.arrangement) {
    const arrangement: PagerArrangement = {
      id: m.id, lead, source: m.source, contact: m.contact, sender: m.sender, misses: 0, ...outcome.arrangement,
    };
    p.arrangements.push(arrangement);
    // The player just arranged to go there, so the device follows it until it is done.
    if (arrangement.place) p.tracked = m.id;
  }
  if (outcome.resolve) close(s, m, 'resolved', outcome.note);
  p.revision++;
  hooks.emit('mission', 'pager_call', { ref: String(m.id), speaker: m.sender, text: outcome.note });
  return { ok: true, message: m, lines: outcome.lines, rings: outcome.rings, answer: outcome.answer, handover: outcome.handover };
}

export function pagerMeetingLines(s: GameState, id: number): PagerCallLine[] {
  const m = s.pager.messages.find(item => item.id === id);
  return m ? meetingLines(m, m.lead) : [];
}

