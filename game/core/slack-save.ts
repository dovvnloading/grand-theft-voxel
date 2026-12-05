import { SLACK } from '../slack';
import { SLACK_JOBS, freshLedger, type SlackLedger, type SlackPhase, type SlackProgress } from '../slack-types';
import { slackSavedBeats } from './slack-jobs';

/* Strict reader for the Slack Water record. An unknown field, a beat that is not a save point
 * or a ledger entry outside its values rejects the save. */

type Fail = (message: string) => never;
const PHASES: readonly SlackPhase[] = ['idle', 'paged', 'run', 'cool'];
const CHOICES: { [K in keyof SlackLedger]?: readonly string[] } = {
  dale: ['', 'blamed', 'talked'], milo: ['', 'crew', 'hired'], block: ['', 'taken', 'left'],
  miloFate: ['', 'alive', 'drowned', 'shot'], iggy: ['', 'whole', 'maimed'], cards: ['', 'burned', 'sold'],
  box: ['', 'freed', 'left', 'silenced'], iggyFate: ['', 'carried', 'finished', 'hung'], carry: ['', 'bearer', 'ledgers'],
  nettieFate: ['', 'alive', 'drowned'],
};
const record = (value: unknown, label: string, fail: Fail): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : fail(`${label} is missing or invalid.`);
const num = (value: unknown, label: string, fail: Fail, lo: number, hi: number, integer = false): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= lo && value <= hi && (!integer || Number.isInteger(value)) ? value : fail(`${label} is out of range.`);

export function readSlack(value: unknown, time: number, fail: Fail): SlackProgress | undefined {
  if (value === undefined) return;
  const src = record(value, 'Slack Water record', fail);
  if (Object.keys(src).some(key => !['done', 'phase', 'beat', 'readyAt', 'ledger', 'marks'].includes(key))) fail('Slack Water record has unknown fields.');
  const done = num(src.done, 'Slack Water jobs', fail, 0, SLACK_JOBS, true);
  const phase = PHASES.find(item => item === src.phase) ?? fail('Unknown Slack Water phase.');
  const beat = typeof src.beat === 'string' ? src.beat : fail('Slack Water beat is invalid.');
  if (phase === 'run' ? done >= SLACK_JOBS || !slackSavedBeats(done + 1).includes(beat) : beat !== '') fail('Slack Water beat is not a save point.');
  if (phase === 'paged' && done >= SLACK_JOBS) fail('Slack Water has no job left to page.');
  const readyAt = num(src.readyAt, 'Slack Water wait', fail, 0, time + Math.max(SLACK.cool, SLACK.pageDelay) + 600);
  const raw = record(src.ledger, 'Slack Water ledger', fail), base = freshLedger();
  if (Object.keys(raw).some(key => !(key in base))) fail('Slack Water ledger has unknown fields.');
  const ledger: SlackLedger = { ...base };
  for (const [key, allowed] of Object.entries(CHOICES)) {
    const entry = raw[key];
    if (typeof entry !== 'string' || !allowed!.includes(entry)) fail(`Slack Water ledger entry ${key} is invalid.`);
    (ledger as unknown as Record<string, unknown>)[key] = entry;
  }
  ledger.nettieHit = typeof raw.nettieHit === 'boolean' ? raw.nettieHit : fail('Slack Water ledger entry nettieHit is invalid.');
  ledger.erased = num(raw.erased, 'Erased file entry', fail, 0, 7, true);
  ledger.dead = num(raw.dead, 'Slack Water dead', fail, 0, 64, true);
  ledger.take = num(raw.take, 'Slack Water take', fail, 0, 10_000_000, true);
  if (!Array.isArray(raw.loud) || raw.loud.some(n => !Number.isInteger(n) || n < 1 || n > SLACK_JOBS) || new Set(raw.loud).size !== raw.loud.length)
    fail('Slack Water loud jobs are invalid.');
  ledger.loud = [...raw.loud as number[]];
  if (!Array.isArray(src.marks) || src.marks.length > 24 || src.marks.some(fact => typeof fact !== 'string' || fact.length > 24)) fail('Slack Water job facts are invalid.');
  return { done, phase, beat, readyAt, ledger, marks: [...src.marks as string[]] };
}
