import { rareDefinition, RARE_EVENTS } from '../../rare-events';
import { LONG_SCRIPT } from '../../long-events/script';
import { activeProtagonist } from '../../protagonists';
import { isLongId, rareDistance as gap, rarePlayer, rareRecord } from '../../rare-types';
import type {
  LongChapter, LongRecord, Protagonist, RareDefinition, RareDirectorHooks, RareHooks, RareId, RareRecord, RareRun, RareView,
} from '../../rare-types';
import type { GameInput, GameState, Vec2, WorldDefinition } from '../types';
import { alight, harm, longCtx, note, playerCar, say, stopped, threatening, type LongCtx } from './kit';
import { longHandler } from './registry';
import './events';

export const freshLongRecord = (def: RareDefinition): LongRecord => ({
  revision: def.long!.revision, chapters: [], terminal: '', ending: '', suspended: null, readyAt: -1, recap: [], effects: [],
});
export const isLong = (id: string): boolean => isLongId(id) && !!rareDefinition(id)?.long && !!longHandler(id);
const prefix = (id: string): string => id.toLowerCase();
const chapterOf = (record: RareRecord | undefined): number => Math.min(2, record?.episode ?? 0);

/** The single paused long-event chapter a protagonist may hold. */
export function suspendedFor(s: GameState, owner: Protagonist): RareRun | null {
  for (const def of RARE_EVENTS) {
    const paused = def.long && def.owner === owner ? s.rare.records[def.id]?.long?.suspended : null;
    if (paused) return paused;
  }
  return null;
}
export function longEligible(s: GameState, id: RareId): boolean {
  const def = rareDefinition(id), handler = longHandler(id), record = s.rare.records[id];
  if (!def?.long || !handler || record?.completed) return false;
  const paused = suspendedFor(s, def.owner);
  if (paused && paused.id !== id) return false;
  return handler.eligible?.(s, record) ?? true;
}
/** Where a chapter ended: its meeting place, unless it declares that it settles somewhere else. */
const endedAt = (chapter: LongChapter): Vec2 => chapter.settles ?? chapter.at;
/** Where the next contact happens: the paused scene, the next chapter, or the settled aftermath. */
export function longAnchor(s: GameState, id: RareId): Vec2 {
  const def = rareDefinition(id)!, record = s.rare.records[id], long = record?.long;
  if (long?.suspended) return long.suspended.origin;
  if (record?.completed) return endedAt(def.long!.chapters[Math.min(2, long?.chapters.at(-1)?.chapter ?? 2)]);
  return def.long!.chapters[chapterOf(record)].at;
}
/**
 * Where a running chapter stands, in words: the handler's name for a spot on its way, another chapter's meeting
 * place the scene has moved to, or the chapter's own place.
 */
function waitsAt(c: LongCtx): string {
  const named = longHandler(c.run.id)!.where?.(c);
  if (named) return named;
  if (gap(c.run.origin, c.chapter.at) <= 30) return c.chapter.place;
  return c.meta.chapters.find(chapter => gap(c.run.origin, chapter.at) <= 30)?.place ?? c.chapter.place;
}
/** Where a paused chapter waits, as named when it was paused. */
const pausedAt = (def: RareDefinition, paused: RareRun): string => paused.long?.where ?? def.long!.chapters[Math.min(2, paused.episode)].place;
/** Departure is measured from where the last chapter settled, not from the next meeting place. */
export function longDepartureAnchor(s: GameState, id: RareId): Vec2 {
  const def = rareDefinition(id)!, record = s.rare.records[id];
  const last = record?.long?.chapters.at(-1)?.chapter ?? 0;
  return endedAt(def.long!.chapters[Math.min(2, last)]);
}
export function longView(s: GameState, id: RareId, run: RareRun | null, record: RareRecord | undefined): RareView {
  const def = rareDefinition(id)!, meta = def.long!, handler = longHandler(id)!;
  const paused = !run ? record?.long?.suspended ?? null : null, source = run ?? paused;
  const episode = source ? source.episode : record?.completed ? Math.min(2, record.long?.chapters.at(-1)?.chapter ?? 2) : chapterOf(record);
  const chapter = meta.chapters[episode];
  const scene = handler.scene({ s, def, meta, record, run: source, chapter, episode, origin: source?.origin ?? chapter.at, paused: !!paused });
  return { id, title: def.title, accent: def.accent, phase: scene.phase, progress: scene.progress, props: scene.props,
    actors: scene.actors, targets: run ? scene.targets : [], pressure: scene.pressure };
}
export function longInvitation(s: GameState, id: RareId): string {
  const def = rareDefinition(id)!, record = s.rare.records[id];
  if (record?.long?.suspended) return `Resume chapter ${record.long.suspended.episode + 1}`;
  return def.long!.chapters[chapterOf(record)].invitation;
}
export function longOfferCue(s: GameState, id: RareId): string {
  const def = rareDefinition(id)!, record = s.rare.records[id];
  if (record?.long?.suspended) return `${def.title}: your paused chapter waits at ${pausedAt(def, record.long.suspended)}.`;
  const chapter = def.long!.chapters[chapterOf(record)];
  return chapterOf(record) === 0 ? def.cue : `${chapter.title} · ${chapter.place}`;
}
/** Plays a cue outside a running chapter (invitations, refusals, codas). Never changes state. */
function sayCue(h: Pick<RareHooks, 'emit'>, id: RareId, cue: string, at: Vec2): boolean {
  const lines = LONG_SCRIPT[cue];
  if (!lines?.length) return false;
  h.emit('dialogue', 'rare_line', { ref: id, cue, speaker: lines[0].speaker, text: lines[0].text, x: at.x, z: at.z });
  return true;
}
export function announceLongOffer(s: GameState, id: RareId, h: Pick<RareHooks, 'emit'>): void {
  const record = s.rare.records[id];
  if (!record?.long?.suspended && chapterOf(record) === 0) sayCue(h, id, `${prefix(id)}.v1.notice`, longAnchor(s, id));
}
export function declineLongOffer(s: GameState, id: RareId, h: Pick<RareHooks, 'emit'>): void {
  if (!s.rare.records[id]?.long?.suspended) sayCue(h, id, `${prefix(id)}.shared.decline`, longAnchor(s, id));
}

// ── Admission ────────────────────────────────────────────────────────────────
export function startLong(s: GameState, run: RareRun, w: WorldDefinition, h: RareHooks): void {
  const c = longCtx(s, run, w, h), handler = longHandler(run.id)!;
  c.record.long ??= freshLongRecord(c.def);
  run.origin = { ...c.chapter.at };
  if (!handler.setup(c, true)) {
    h.fail(`${c.chapter.place} is crowded right now. Come back when there is room to work.`);
    return;
  }
  const opening = run.episode === 0 ? 'v1.accept' : run.episode === 1 ? 'v2.return' : 'v3.recap';
  say(c, `${prefix(run.id)}.${opening}`);
  if (run.episode > 0) for (const line of c.record.long!.recap.slice(-2)) note(c, line);
}
/** Resumes the paused chapter exactly where it stood. No admission decision or appointment is rerun. */
export function resumeLong(s: GameState, id: RareId, w: WorldDefinition, h: RareHooks): boolean {
  const def = rareDefinition(id)!, record = rareRecord(s.rare, id), paused = record.long?.suspended;
  if (!paused) return false;
  record.long!.suspended = null;
  s.protagonists.active = def.owner;
  s.rare.active = paused; s.rare.offer = null; s.rare.offers[def.owner] = null;
  const c = longCtx(s, paused, w, h);
  if (!longHandler(id)!.setup(c, false)) {
    s.rare.active = null; record.long!.suspended = paused;
    h.emit('mission', 'rare_notice', { ref: id, text: `Something is in the way at ${pausedAt(def, paused)}. The chapter stays paused.` });
    return false;
  }
  say(c, `${prefix(id)}.shared.resume`, { repeat: true });
  const last = paused.long?.notes.at(-1);
  h.emit('mission', 'rare_resumed', { ref: id, text: last ? `Resumed · ${last}` : `${def.title} resumed.` });
  return true;
}

// ── Running chapter ─────────────────────────────────────────────────────────
export function stepLong(s: GameState, run: RareRun, input: GameInput, dt: number, w: WorldDefinition, h: RareHooks): void {
  const c = longCtx(s, run, w, h), handler = longHandler(run.id)!, tag = prefix(run.id);
  const { hurt, killed } = harm(c, handler.cast(c));
  for (const slot of killed) {
    say(c, `${tag}.shared.casualty`, { urgent: true });
    note(c, `${c.meta.cast[slot]?.name ?? 'Someone'} was killed during chapter ${run.episode + 1}.`);
  }
  if (hurt.length && !run.flags.violenceSaid) { run.flags.violenceSaid = true; say(c, `${tag}.shared.violence`, { urgent: true }); }
  if (threatening(c) && !run.flags.threat) {
    run.flags.threat = true;
    if (!run.flags.violenceSaid) { run.flags.violenceSaid = true; say(c, `${tag}.shared.violence`, { urgent: true }); }
    note(c, `${run.owner === 'mara' ? 'Mara' : 'Kian'} drew a weapon at the scene. People stopped what they were doing.`);
  }
  if (s.wanted.phase !== 'clear') {
    if (!run.flags.pursuit) { run.flags.pursuit = true; say(c, `${tag}.shared.pursuit`, { urgent: true, repeat: true }); }
    run.values.pursuitTime = (run.values.pursuitTime ?? 0) + dt;
  } else if (run.flags.pursuit) { run.flags.pursuit = false; run.values.pursuitTime = 0; }
  handler.step(c, input, dt);
  if (s.rare.active !== run) return;
  // A long chase away from the scene pauses safe work, or commits the authored withdrawal under pressure.
  if (run.flags.pursuit && (run.values.pursuitTime ?? 0) > 40 && gap(rarePlayer(s), run.origin) > 170) {
    if (!suspendLong(s, run, w, h, 'The pursuit pulled you away. The chapter is paused where it stood.')) withdrawLong(s, run, w, h);
  }
}
export function useLong(s: GameState, run: RareRun, target: string, w: WorldDefinition, h: RareHooks): void {
  longHandler(run.id)!.use(longCtx(s, run, w, h), target);
}
/** Interruption controls offered by the pause menu for the running long chapter. */
export function longInterruption(s: GameState, w: WorldDefinition, h: RareHooks): { pause: string | null; warning: string } | null {
  const run = s.rare.active;
  if (!run || !isLong(run.id)) return null;
  const c = longCtx(s, run, w, h), handler = longHandler(run.id)!, policy = handler.policy(c);
  const moving = run.actors.some(id => { const actor = s.peds.find(p => p.id === id); const ride = actor?.mode === 'riding' ? s.vehicles.find(v => v.id === actor.vehicleId) : undefined; return !!ride && !stopped(ride); });
  const pause = policy === 'suspend' && !moving && s.wanted.phase === 'clear' ? `Pause this chapter. Everyone keeps their place; return to ${waitsAt(c)} to resume.` : null;
  return { pause, warning: handler.warning(c) };
}
export function suspendLong(s: GameState, run: RareRun, w: WorldDefinition, h: RareHooks, reason?: string): boolean {
  const c = longCtx(s, run, w, h), handler = longHandler(run.id)!;
  if (handler.policy(c) !== 'suspend') return false;
  for (const id of run.actors) {
    const actor = s.peds.find(p => p.id === id);
    if (actor?.mode !== 'riding') continue;
    const ride = s.vehicles.find(v => v.id === actor.vehicleId);
    if (ride && !stopped(ride)) return false;
    alight(c, actor, ride);
  }
  c.record.long ??= freshLongRecord(c.def);
  run.long!.where = waitsAt(c);
  c.record.long.suspended = structuredClone(run);
  s.rare.active = null; s.rare.offer = null; s.rare.offers[run.owner] = null;
  for (const car of s.vehicles) car.workLights = false;
  h.capture();
  h.emit('mission', 'rare_suspended', { ref: run.id, text: reason ?? `${c.def.title} is paused. Return to ${run.long!.where} to resume.` });
  return true;
}
export function withdrawLong(s: GameState, run: RareRun, w: WorldDefinition, h: RareHooks): void {
  const c = longCtx(s, run, w, h);
  say(c, `${prefix(run.id)}.shared.leave`, { urgent: true });
  run.flags.withdrew = true;
  longHandler(run.id)!.withdraw(c);
  if (s.rare.active === run) { run.text.outcomeKey = 'withdrawn'; h.finish('You left. The people here carried on without you.', 0, false); }
}
/** Recovery during a chapter preserves safe work and commits the authored result under pressure. */
export function interruptLong(s: GameState, run: RareRun, w: WorldDefinition, h: RareHooks): void {
  if (!suspendLong(s, run, w, h, 'You were taken out. The chapter is paused with everything as it stood.')) withdrawLong(s, run, w, h);
}

// ── Settlement ──────────────────────────────────────────────────────────────
export function settleLongRecord(s: GameState, run: RareRun, record: RareRecord, def: RareDefinition, outcome: string, amount: number): void {
  const meta = def.long!, key = run.text.outcomeKey || `c${run.episode + 1}`;
  delete run.text.outcomeKey;
  const terminal = key === 'withdrawn' || !!meta.outcomes[key]?.terminal;
  record.flags = { ...run.flags }; record.values = { ...run.values }; record.text = { ...run.text };
  for (const flag of ['pursuit', 'threat', 'violenceSaid', 'withdrew']) delete record.flags[flag];
  delete record.values.pursuitTime;
  const long = record.long ??= freshLongRecord(def);
  long.chapters.push({ chapter: run.episode, outcome: key, terminal, payout: amount });
  long.suspended = null; long.readyAt = -1;
  // A saved recap line holds at most 300 characters: a longer chapter summary keeps its opening and loses its tail.
  long.recap = [...long.recap, `Chapter ${run.episode + 1} · ${outcome}`, ...(run.long?.notes ?? [])]
    .map(line => line.length > 300 ? `${line.slice(0, 299)}…` : line)
    .filter((line, index, all) => all.indexOf(line) === index).slice(-12);
  record.outcome = outcome; record.known = true; record.visits++;
  record.episode = run.episode + 1;
  record.completed = terminal || record.episode >= meta.chapters.length;
  if (terminal) long.terminal = key;
  else if (record.completed) long.ending = key;
  record.nextAt = s.rare.eligibleTime + meta.followup; record.leftSite = false;
}

// ── Free roam: readiness, codas, retirement ────────────────────────────────
const shown = new WeakMap<GameState, Set<string>>();
const memo = (s: GameState): Set<string> => { let set = shown.get(s); if (!set) shown.set(s, set = new Set()); return set; };
export function longReady(s: GameState, id: RareId): boolean {
  const record = s.rare.records[id];
  if (!record?.known || record.completed) return false;
  if (record.long?.suspended) return true;
  return record.episode === 0 || record.leftSite && s.rare.eligibleTime >= record.nextAt;
}
/** Free-roam upkeep for long events. Never rolls RNG or advances a chapter; handlers may dress discovery. */
export function stepLongWorld(s: GameState, w: WorldDefinition, h: RareDirectorHooks): void {
  const owner = activeProtagonist(s), at = rarePlayer(s), seen = memo(s);
  let retired = false;
  for (const def of RARE_EVENTS) {
    if (!def.long) continue;
    const record = s.rare.records[def.id], long = record?.long;
    // Retire distant, idle bodies that no running or paused chapter owns. Aftercare is drawn from facts.
    const owned = new Set([...(s.rare.active?.id === def.id ? s.rare.active.actors : []), ...(long?.suspended?.actors ?? [])]);
    const ownedCars = new Set([...(s.rare.active?.id === def.id ? s.rare.active.vehicles : []), ...(long?.suspended?.vehicles ?? [])]);
    const tag = `rare-${prefix(def.id)}-`;
    const before = s.peds.length;
    s.peds = s.peds.filter(p => !p.id.startsWith(tag) || owned.has(p.id) || p.mode === 'riding' || gap(p, at) < 150);
    const protectedCars = new Set([s.player.vehicleId, s.safehouse.garage?.id, ...Object.values(s.protagonists.poses).map(p => p.vehicleId)]);
    const carsBefore = s.vehicles.length;
    s.vehicles = s.vehicles.filter(v => !v.id.startsWith(tag) || ownedCars.has(v.id) || protectedCars.has(v.id)
      || s.peds.some(p => p.vehicleId === v.id) || gap(v, at) < 170);
    if (s.peds.length !== before || s.vehicles.length !== carsBefore) retired = true;
    longHandler(def.id)?.world?.(s, w, h, record);
    if (!record) continue;
    if (longReady(s, def.id) && long && long.readyAt < 0) long.readyAt = s.rare.eligibleTime;
    if (def.owner !== owner) continue;
    const anchor = longAnchor(s, def.id), key = `${def.id}/${record.episode}`;
    if (gap(at, anchor) > 70) { seen.delete(`${key}/not-yet`); seen.delete(`${key}/busy`); }
    // A settled story leaves a coda the first time its owner comes back.
    if (record.completed && record.leftSite && !record.flags.coda && gap(at, anchor) < 26) {
      record.flags.coda = true; s.rare.revision++;
      const ending = long?.terminal || long?.ending || '';
      const cue = codaCue(def.id, record, ending), speaker = LONG_SCRIPT[cue]?.[0]?.speaker ?? '';
      const silent = Object.entries(def.long.cast).some(([slot, role]) => role.name.split(' ')[0] === speaker && record.text[`fate.${slot}`] === 'dead');
      if (silent || !sayCue(h, def.id, cue, anchor)) sayCue(h, def.id, `${prefix(def.id)}.shared.return-silent`, anchor);
      continue;
    }
    if (record.completed || !record.known || long?.suspended) continue;
    // Only someone who went away and came back early hears "not yet"; settling a chapter is not a visit.
    if (gap(at, anchor) < 22 && !longReady(s, def.id) && record.leftSite && !seen.has(`${key}/not-yet`) && record.episode > 0) {
      seen.add(`${key}/not-yet`); sayCue(h, def.id, `${prefix(def.id)}.shared.not-yet`, anchor);
    }
    const paused = suspendedFor(s, owner);
    if (paused && paused.id !== def.id && gap(at, anchor) < 22 && longReady(s, def.id) && !seen.has(`${key}/busy`)) {
      seen.add(`${key}/busy`);
      const other = rareDefinition(paused.id)!;
      h.emit('mission', 'rare_notice', { ref: def.id, text: `${other.title} is still paused at ${pausedAt(other, paused)}. Finish or leave it before taking this on.` });
    }
  }
  if (retired) s.rare.revision++;
}
/** The return line for a settled story. A story may record `codaVariant` so the line matches what actually happened. */
function codaCue(id: RareId, record: RareRecord, ending: string): string {
  const base = `${prefix(id)}.return.${ending}`, variant = record.text.codaVariant;
  return variant && LONG_SCRIPT[`${base}.${variant}`] ? `${base}.${variant}` : base;
}
/** A settled story can be revisited for recognition only: no payment, obligation or chapter. */
export function longAftercarePrompt(s: GameState): RareId | null {
  const owner = activeProtagonist(s), at = rarePlayer(s);
  if (s.player.vehicleId) return null;
  for (const def of RARE_EVENTS) {
    const record = s.rare.records[def.id];
    if (def.long && def.owner === owner && record?.completed && gap(at, longAnchor(s, def.id)) < 4.2) return def.id;
  }
  return null;
}
export function visitLongAftercare(s: GameState, id: RareId, h: Pick<RareHooks, 'emit'>): boolean {
  const record = s.rare.records[id];
  if (!record?.completed) return false;
  const seen = memo(s), key = `${id}/settled/${Math.floor(s.time / 20)}`;
  if (seen.has(key)) return true;
  seen.add(key);
  const ending = record.long?.terminal || record.long?.ending || '';
  if (!record.flags.coda && sayCue(h, id, codaCue(id, record, ending), longAnchor(s, id))) { record.flags.coda = true; s.rare.revision++; return true; }
  // The dead do not greet anybody: a settled story whose speaker died answers with its silent image.
  const def = rareDefinition(id)!, cue = `${prefix(id)}.shared.already-settled`, speaker = LONG_SCRIPT[cue]?.[0]?.speaker ?? '';
  const silent = Object.entries(def.long!.cast).some(([slot, role]) => role.name.split(' ')[0] === speaker && record.text[`fate.${slot}`] === 'dead');
  sayCue(h, id, silent ? `${prefix(id)}.shared.return-silent` : cue, longAnchor(s, id));
  return true;
}
