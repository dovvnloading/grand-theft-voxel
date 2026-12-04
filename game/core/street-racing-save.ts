import { STREET_RACES, STREET_RIVALS, streetRaceDefinition } from '../street-racing-content';
import type { RaceEntryReceipt, StreetRaceRecord, StreetRaceResult, StreetRacingProgress } from '../street-racing-types';

/** Old version-one saves have no racing field. New racing records are additive and bounded. */
export function readStreetRacing(value: unknown, paid: Set<string>, fail: (message: string) => never): StreetRacingProgress | undefined {
  const receipts = [...paid].filter(id => id.startsWith('race_pay_'));
  if (value === undefined) {
    if (receipts.length) fail('Street racing payments have no race record.');
    return;
  }
  const object = (raw: unknown, label: string): Record<string, unknown> =>
    raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : fail(`Invalid racing ${label}.`);
  const number = (raw: unknown, label: string, min = 0, max = 1e8, integer = false): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= min && raw <= max && (!integer || Number.isInteger(raw))
      ? raw : fail(`Invalid racing ${label}.`);
  const text = (raw: unknown, label: string, max = 240): string =>
    typeof raw === 'string' && raw.length <= max ? raw : fail(`Invalid racing ${label}.`);
  const raceId = (raw: unknown): string => typeof raw === 'string' && streetRaceDefinition(raw) ? raw : fail('Unknown street race.');
  const data = object(value, 'progress');
  if (data.version !== 1) fail('Unsupported street racing record.');
  const serial = number(data.serial, 'entry serial', 0, 10_000, true);
  const starts = number(data.starts, 'starts', 0, serial, true), wins = number(data.wins, 'wins', 0, starts, true);
  if (!Array.isArray(data.known) || data.known.length > STREET_RACES.length) fail('Invalid discovered street races.');
  const known = (data.known as unknown[]).map(raceId);
  if (new Set(known).size !== known.length) fail('Duplicate discovered street race.');
  const grudges: Record<string, number> = {};
  for (const [id, raw] of Object.entries(object(data.grudges, 'grudges'))) {
    if (!STREET_RIVALS.some(rival => rival.id === id)) fail('Unknown racing rival.');
    grudges[id] = number(raw, 'grudge', 0, 1);
  }
  const records: Record<string, StreetRaceRecord> = {};
  for (const [id, raw] of Object.entries(object(data.records, 'records'))) {
    raceId(id);
    const row = object(raw, 'course record');
    const count = number(row.starts, 'course starts', 0, starts, true);
    records[id] = { starts: count, wins: number(row.wins, 'course wins', 0, count, true),
      bestTime: number(row.bestTime, 'best time', 0, 100_000), lastPlace: number(row.lastPlace, 'last place', 0, 4, true) };
  }
  if (Object.values(records).reduce((total, row) => total + row.starts, 0) !== starts
      || Object.values(records).reduce((total, row) => total + row.wins, 0) !== wins) fail('Street racing totals disagree with course records.');
  let entry: RaceEntryReceipt | null = null;
  if (data.entry !== null) {
    const row = object(data.entry, 'paid entry'), id = raceId(row.raceId);
    const vehicleId = text(row.vehicleId, 'entry vehicle', 40);
    if (!/^[a-z0-9-]{1,40}$/.test(vehicleId)) fail('Invalid street racing vehicle.');
    entry = { raceId: id, serial: number(row.serial, 'paid entry serial', 1, serial, true),
      buyIn: number(row.buyIn, 'paid stake', 0, 100_000, true), vehicleId };
    if (entry.serial !== serial || entry.buyIn !== streetRaceDefinition(id)!.buyIn || paid.has(`race_pay_${entry.serial}`))
      fail('Street racing stake disagrees with its settlement.');
  }
  let lastResult: StreetRaceResult | null = null;
  if (data.lastResult !== null) {
    const row = object(data.lastResult, 'last result'), id = raceId(row.raceId);
    const outcomes = ['won', 'placed', 'lost', 'disqualified', 'retired', 'interrupted'] as const;
    if (!outcomes.includes(row.outcome as typeof outcomes[number]) || typeof row.clean !== 'boolean') fail('Invalid street racing outcome.');
    lastResult = { raceId: id, title: text(row.title, 'result title', 80), place: number(row.place, 'finish place', 0, 4, true),
      time: number(row.time, 'finish time', 0, 100_000), payout: number(row.payout, 'payout', 0, 100_000, true),
      buyIn: number(row.buyIn, 'stake', 0, 100_000, true), cleanBonus: number(row.cleanBonus, 'clean bonus', 0, 10_000, true),
      penalty: number(row.penalty, 'time penalty', 0, 100_000), reputationDelta: number(row.reputationDelta, 'reputation change', -100, 100),
      outcome: row.outcome as StreetRaceResult['outcome'], reason: text(row.reason, 'result reason', 500), clean: row.clean as boolean };
    if (lastResult.buyIn !== streetRaceDefinition(id)!.buyIn || lastResult.cleanBonus > lastResult.payout)
      fail('Invalid street racing settlement.');
  }
  if (receipts.length > starts || receipts.some(id => !/^race_pay_[1-9]\d{0,4}$/.test(id) || Number(id.slice(9)) > serial))
    fail('Street racing payment has no corresponding entry.');
  return { version: 1, rng: number(data.rng, 'seed', 0, 0xffffffff, true),
    eligibleTime: number(data.eligibleTime, 'eligible time'), cooldown: number(data.cooldown, 'quiet interval', 0, 86_400), serial,
    known, reputation: number(data.reputation, 'reputation', -100, 100), grudges,
    bannedUntil: number(data.bannedUntil, 'ban time', 0, 1e8 + 86_400), starts, wins,
    cleanFinishes: number(data.cleanFinishes, 'clean finishes', 0, starts, true), totalEarned: number(data.totalEarned, 'earnings', 0, 10_000_000, true),
    records, lastResult, entry };
}
