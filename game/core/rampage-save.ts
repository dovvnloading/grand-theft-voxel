import { RAMPAGES, RAMPAGE_LIMIT, rampageDefinition } from '../rampage-content';
import type { RampageEntry, RampageProgress, RampageRecord, RampageResult } from '../rampage-types';

/** Saves retain contract receipts and records, never a live combat scene or loaned inventory. */
export function readRampage(value: unknown, paid: Set<string>, fail: (message: string) => never): RampageProgress | undefined {
  const receipts = [...paid].filter(id => id.startsWith('rampage_pay_'));
  if (value === undefined) { if (receipts.length) fail('Rampage payments have no contract record.'); return; }
  const object = (raw: unknown, label: string): Record<string, unknown> => raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown> : fail(`Invalid Rampage ${label}.`);
  const number = (raw: unknown, label: string, min = 0, max = 1e8, integer = false): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isInteger(raw))
      ? raw : fail(`Invalid Rampage ${label}.`);
  const text = (raw: unknown, label: string, length = 500): string => typeof raw === 'string' && raw.length <= length ? raw : fail(`Invalid Rampage ${label}.`);
  const id = (raw: unknown): string => typeof raw === 'string' && rampageDefinition(raw) ? raw : fail('Unknown Rampage contract.');
  const locationId = (raw: unknown, contract: string): string => typeof raw === 'string'
    && rampageDefinition(contract)!.locations.some(location => location.id === raw) ? raw : fail('Unknown Rampage location.');
  const list = (raw: unknown, label: string, limit: number): string[] => {
    if (!Array.isArray(raw) || raw.length > limit) return fail(`Invalid Rampage ${label}.`);
    const ids = raw.map(id); if (new Set(ids).size !== ids.length) fail(`Duplicate Rampage ${label}.`); return ids;
  };
  const data = object(value, 'progress');
  if (data.version !== 1) fail('Unsupported Rampage record.');
  if (Object.keys(data).some(key => !['version','rng','eligibleTime','cooldown','serial','offerSerial','known','lastOffered','records','starts','wins','totalEarned','bestStreak','lastResult','entry'].includes(key))) fail('Unknown Rampage progress.');
  const serial = number(data.serial, 'serial', 0, RAMPAGE_LIMIT, true);
  const starts = number(data.starts, 'starts', serial, serial, true), wins = number(data.wins, 'wins', 0, starts, true);
  if (receipts.length !== wins || receipts.some(receipt => !/^rampage_pay_[1-9]\d{0,4}$/.test(receipt)
    || Number(receipt.slice(12)) > serial)) fail('Rampage payments disagree with settled contracts.');
  const known = list(data.known, 'known contracts', RAMPAGES.length), lastOffered = list(data.lastOffered, 'rotation', 3);
  const records: Record<string, RampageRecord> = {};
  let minimumEarned = 0, maximumEarned = 0;
  const rows = Object.entries(object(data.records, 'records'));
  if (rows.length > RAMPAGES.length) fail('Too many Rampage records.');
  for (const [key, raw] of rows) {
    id(key); const row = object(raw, 'contract record'), def = rampageDefinition(key)!;
    if (Object.keys(row).some(key => !['starts','wins','bestStreak','bestTime','bestScore'].includes(key))) fail('Unknown Rampage record field.');
    const count = number(row.starts, 'contract starts', 1, starts, true), completed = number(row.wins, 'contract wins', 0, count, true);
    const bestTime = number(row.bestTime, 'best time', 0, def.timeLimit);
    if ((completed === 0) !== (bestTime === 0) || !known.includes(key)) fail('Rampage course record disagrees with its starts.');
    records[key] = { starts: count, wins: completed, bestTime, bestStreak: number(row.bestStreak, 'best streak', 0, 1000, true), bestScore: number(row.bestScore, 'best score', 0, 1_000_000, true) };
    minimumEarned += completed * def.payout; maximumEarned += completed * (def.payout + def.bonus);
  }
  if (Object.values(records).reduce((sum, row) => sum + row.starts, 0) !== starts || Object.values(records).reduce((sum, row) => sum + row.wins, 0) !== wins) fail('Rampage totals disagree with contract records.');
  const bestStreak = number(data.bestStreak, 'overall streak', 0, 1000, true);
  if (bestStreak !== Math.max(0, ...Object.values(records).map(row => row.bestStreak))) fail('Rampage streak records disagree.');
  let entry: RampageEntry | null = null;
  if (data.entry !== null) {
    const row = object(data.entry, 'entry'), contract = id(row.rampageId);
    if (Object.keys(row).some(key => !['rampageId','locationId','serial'].includes(key))) fail('Unknown Rampage entry.');
    entry = { rampageId: contract, locationId: locationId(row.locationId, contract), serial: number(row.serial, 'entry serial', 1, serial, true) };
    if (entry.serial !== serial || !records[contract] || paid.has(`rampage_pay_${entry.serial}`)) fail('Rampage entry is already settled or was never started.');
  }
  let lastResult: RampageResult | null = null;
  if (data.lastResult !== null) {
    const row = object(data.lastResult, 'last result'), contract = id(row.rampageId), def = rampageDefinition(contract)!;
    const outcomes = ['complete','failed','abandoned','interrupted'] as const;
    if (!outcomes.includes(row.outcome as typeof outcomes[number])) fail('Invalid Rampage outcome.');
    const resultSerial = number(row.serial, 'result serial', 1, serial, true), complete = row.outcome === 'complete';
    const bonus = number(row.bonus, 'bonus', 0, def.bonus, true), payout = number(row.payout, 'payout', 0, def.payout + def.bonus, true);
    if (complete !== paid.has(`rampage_pay_${resultSerial}`) || (complete ? payout !== def.payout + bonus || ![0,def.bonus].includes(bonus) : payout !== 0 || bonus !== 0)
      || entry && resultSerial >= entry.serial || !records[contract]) fail('Rampage result has an inconsistent payment.');
    lastResult = { rampageId: contract, locationId: locationId(row.locationId, contract), serial: resultSerial, title: text(row.title, 'title', 80), outcome: row.outcome as RampageResult['outcome'], reason: text(row.reason, 'reason'),
      kills: number(row.kills, 'kills', 0, 1000, true), bestStreak: number(row.bestStreak, 'result streak', 0, 1000, true), score: number(row.score, 'result score', 0, 1_000_000, true), time: number(row.time, 'result time', 0, def.timeLimit + 1), payout, bonus };
    if (lastResult.title !== def.title || lastResult.bestStreak > lastResult.kills || lastResult.bestStreak > records[contract].bestStreak || lastResult.score > records[contract].bestScore
      || complete && (records[contract].wins === 0 || lastResult.time <= 0 || lastResult.time > def.timeLimit)) fail('Rampage result disagrees with its record.');
  }
  if (serial === 0 && (entry || lastResult)) fail('An unstarted Rampage has a result.');
  return { version: 1, rng: number(data.rng, 'seed', 0, 0xffffffff, true), eligibleTime: number(data.eligibleTime, 'active time'), cooldown: number(data.cooldown, 'cooldown', 0, 86_400), serial,
    offerSerial: number(data.offerSerial, 'offer serial', 0, 10_000_000, true), known, lastOffered, records, starts, wins,
    totalEarned: number(data.totalEarned, 'earnings', minimumEarned, maximumEarned, true), bestStreak, lastResult, entry };
}
