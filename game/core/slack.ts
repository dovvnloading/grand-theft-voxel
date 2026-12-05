import { SLACK } from '../slack';
import { SLACK_JOBS, freshLedger, type SlackProgress, type SlackState } from '../slack-types';
import { cityCanStart } from './city-life';
import { stepBench, terminalKey } from './slack-bench';
import { SLACK_BEATS, slackBeat } from './slack-jobs';
import { P, answerable, clearCast, distance, go, here, prop, say, stepCast, type Beat, type Ctx, type SlackHooks, type Text } from './slack-kit';
import type { GameInput, GameState, Objective, Vec2 } from './types';

export type { SlackHooks } from './slack-kit';

/* Slack Water's job runner (docs/54). Nettie pages when the story has reached a job's gate and
 * the streets are quiet; a payphone call opens the job; its beats run until the split. Only quiet
 * points are saved, so a job in progress resumes from the last one. */

export function freshSlack(p?: SlackProgress): SlackState {
  const ledger = { ...freshLedger(), ...structuredClone(p?.ledger ?? {}) };
  return {
    done: p?.done ?? 0, phase: p?.phase ?? 'idle', beat: p?.beat ?? '', readyAt: p?.readyAt ?? 0, ledger, marks: [...(p?.marks ?? [])],
    now: p?.beat ?? '', undo: structuredClone(ledger), kept: [...(p?.marks ?? [])], owed: false, resting: false, beatTime: 0, entered: false,
    bench: null, meter: null, vars: {}, lines: {}, props: [], cars: [], commandHeld: false, choice: null,
  };
}
/** A checkpoint holds the last quiet point and the ledger as it stood there. */
export function snapshotSlack(j: SlackState): SlackProgress {
  const quiet = j.phase !== 'run' || j.now === j.beat;
  return { done: j.done, phase: j.phase, beat: j.beat, readyAt: j.readyAt,
    ledger: structuredClone(quiet ? j.ledger : j.undo), marks: [...(quiet ? j.marks : j.kept)] };
}

const job = (j: SlackState) => SLACK.jobs[j.done];
const beatOf = (j: SlackState): Beat | undefined => j.phase === 'run' ? slackBeat(j.done + 1, j.now) : undefined;
const text = (value: Text | undefined, c: Ctx) => typeof value === 'function' ? value(c) : value ?? '';
const ctx = (s: GameState, h: SlackHooks, dt = 0): Ctx => ({ s, h, j: s.slack, L: s.slack.ledger, dt });
const mara = (s: GameState) => s.protagonists.active === 'mara';

/** A job is open and the crew is working: lead switching and other side work wait. */
export function slackBusy(s: GameState): boolean { const beat = beatOf(s.slack); return !!beat && !beat.free; }
/** An instrument has the player's hands. The street keeps moving; the player does not. */
export function slackBench(s: GameState): boolean { return !!s.slack?.bench; }
export function slackThemeHot(s: GameState): boolean { return slackBusy(s) && (s.slack.marks.includes('loud') || !!s.slack.bench); }
function quiet(s: GameState): boolean {
  return cityCanStart(s) && s.wanted.phase === 'clear' && !s.venue && !s.safehouse.inside && !s.yard && s.recoveryTimer <= 0;
}

function enter(c: Ctx, beat: Beat): void {
  const j = c.j;
  j.entered = true; j.beatTime = 0;
  if (beat.save) { j.beat = beat.id; j.undo = structuredClone(j.ledger); j.kept = [...j.marks]; j.owed = true; }
  beat.enter?.(c);
}

export function stepSlack(s: GameState, input: GameInput, dt: number, h: SlackHooks): void {
  const j = s.slack, c = ctx(s, h, dt);
  const command = !!input.command && !j.commandHeld;
  j.commandHeld = !!input.command;
  if (s.recoveryTimer > 0 || s.player.health <= 0) return;
  if (j.owed && h.canCapture() && !j.bench) { j.owed = false; h.capture(); }
  if (j.phase === 'idle' || j.phase === 'cool') {
    const next = job(j);
    if (!next || j.done >= SLACK_JOBS || h.chapter() < next.gate || next.n >= 2 && !h.kianOnCall() || !quiet(s)) return;
    if (!j.readyAt) { j.readyAt = s.time + SLACK.pageDelay; return; }
    if (s.time < j.readyAt) return;
    j.phase = 'paged';
    h.emit('mission', 'sw_paged', { ref: String(next.n), text: next.n === 1 ? 'ROWE · PAYPHONE · SUTTER CT' : 'NETTIE · PAYPHONE · SUTTER CT' });
    return;
  }
  if (j.phase === 'paged') { j.resting = true; prop(c, 'wire', 'phone', P(c, 'phone')); return; }
  const beat = beatOf(j);
  if (!beat) { Object.assign(j, { phase: 'paged', now: '', beat: '', bench: null, meter: null, choice: null }); return; }
  j.resting = !!beat.free;
  if (!j.entered) { enter(c, beat); if (beatOf(j) !== beat || !j.entered) return; }
  j.beatTime += dt;
  if (j.bench) {
    stepBench(j.bench, input, dt, command);
    if (j.bench.result) {
      const bench = j.bench, result = bench.result;
      j.bench = null; s.interactHeld = true;
      beat.bench?.(c, result, bench);
      if (beatOf(j) !== beat || !j.entered) return;
    }
  } else if (command && answerable(j)) {
    j.choice = null; beat.pick?.(c, 'q');
    if (beatOf(j) !== beat || !j.entered) return;
  }
  beat.step?.(c);
  if (j.phase === 'run') stepCast(c);
}

function usePoint(c: Ctx, beat: Beat): Vec2 | null { return beat.at?.(c) ?? null; }
function inReach(c: Ctx, beat: Beat): boolean {
  const s = c.s, at = usePoint(c, beat); if (!at) return false;
  if (beat.room) return s.venue?.venueId === beat.room && distance(s.venue, at) < (beat.radius ?? 2.4);
  return !s.venue && (beat.seated || !s.player.vehicleId) && distance(here(s), at) < (beat.radius ?? 2.4);
}

/** The street use prompt for the open job, the page, or a choice. */
export function slackPrompt(s: GameState, h: SlackHooks): string | null {
  const j = s.slack, c = ctx(s, h);
  if (j.bench) return null;
  if (j.phase === 'paged') {
    if (s.venue || s.player.vehicleId || distance(s.player, P(c, 'phone')) > 2.6) return null;
    return !mara(s) ? 'Nettie only talks to Mara' : s.wanted.phase !== 'clear' ? 'Lose the police first' : 'Answer Nettie’s page';
  }
  const beat = beatOf(j); if (!beat) return null;
  if (j.choice) return `${j.choice.e}  ·  Q  ${j.choice.q}`;
  if (!beat.use || !inReach(c, beat)) return null;
  return typeof beat.prompt === 'function' ? beat.prompt(c) : beat.prompt ?? null;
}
/** A use press. Returns true when it belonged to the job. */
export function slackInteract(s: GameState, h: SlackHooks): boolean {
  const j = s.slack, c = ctx(s, h);
  if (j.bench) return true;
  if (j.phase === 'paged') {
    if (s.venue || s.player.vehicleId || distance(s.player, P(c, 'phone')) > 2.6) return false;
    if (!mara(s) || s.wanted.phase !== 'clear') return true;
    const n = j.done + 1, first = SLACK_BEATS[n - 1][0];
    Object.assign(j, { phase: 'run', marks: [], lines: {}, props: [], vars: {}, cars: [] });
    go(c, first.id); j.beat = first.id;
    say(c, `sw${n}_call`);
    h.emit('mission', 'sw_open', { ref: String(n), text: SLACK.jobs[n - 1].title });
    return true;
  }
  const beat = beatOf(j); if (!beat) return false;
  if (j.choice) { if (answerable(j)) { j.choice = null; beat.pick?.(c, 'e'); } return true; }
  if (!beat.use || !inReach(c, beat)) return false;
  if ((typeof beat.prompt === 'function' ? beat.prompt(c) : beat.prompt) === null) return false;
  beat.use(c);
  return true;
}
/** A key typed while the terminal is open. Returns true when the terminal took it. */
export function slackKey(s: GameState, key: string): boolean {
  const bench = s.slack?.bench;
  if (bench?.kind !== 'terminal') return false;
  terminalKey(bench, key, s.slack.ledger);
  return true;
}

export function slackObjective(s: GameState, h: SlackHooks): Objective | null {
  const j = s.slack, c = ctx(s, h);
  if (j.phase === 'paged') {
    const next = job(j);
    return { title: 'Nettie is on the wire', detail: next?.n === 1
      ? 'A page from a number you do not know: ROWE. The payphone outside Sutter Court. Go as Mara, on foot.'
      : 'The payphone outside Sutter Court. Go as Mara, on foot.', target: P(c, 'phone'), label: 'PAYPHONE · SUTTER COURT', progress: j.done / SLACK_JOBS };
  }
  const beat = beatOf(j); if (!beat) return null;
  const order = SLACK_BEATS[j.done], at = usePoint(c, beat);
  const target = beat.room ? s.venue?.venueId === beat.room ? null : h.venueEntrance(beat.room) ?? null : at;
  return { title: text(beat.title, c), detail: text(beat.detail, c), target, label: `${SLACK.jobs[j.done].title.toUpperCase()} · ${text(beat.label, c) || 'SLACK WATER'}`,
    progress: (order.indexOf(beat) + 1) / (order.length + 1) };
}
/** The job owns a press inside the room it is using. */
/** The venue the open beat is set in, if it is set indoors. */
export function slackRoom(s: GameState): string | null { return s.slack?.phase === 'run' ? beatOf(s.slack)?.room ?? null : null; }
export function slackInteriorPrompt(s: GameState, h: SlackHooks): string | null {
  const beat = beatOf(s.slack);
  return beat?.room && s.venue?.venueId === beat.room ? slackPrompt(s, h) : null;
}
/** Leaving the checkpoint behind: a restored job starts its saved beat again from nothing. */
export function restoreSlack(s: GameState): void { clearCast(s); }
