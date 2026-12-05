import { INDUSTRIAL_MISSIONS } from '../industrial-content';
import type { IndustrialProgress, IndustrialResult } from '../industrial-types';

/** Additive version-one save data: completed receipts and a restartable stage, never machine poses. */
export function readIndustrial(value: unknown, paid: Set<string>, fail: (message: string) => never): IndustrialProgress | undefined {
  const receipts = [...paid].filter(id => id.startsWith('industrial_pay_'));
  if (value === undefined) {
    if (receipts.length) fail('Industrial payments have no matching dispatch record.');
    return;
  }
  const object = (raw: unknown, label: string): Record<string, unknown> => {
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return fail(`${label} must be a record.`);
    return raw as Record<string, unknown>;
  };
  const number = (raw: unknown, label: string, low: number, high: number, integer = false): number => {
    if (typeof raw !== 'number' || !Number.isFinite(raw) || raw < low || raw > high || integer && !Number.isInteger(raw))
      return fail(`${label} is out of range.`);
    return raw;
  };
  const exact = (raw: Record<string, unknown>, fields: readonly string[], label: string) => {
    if (Object.keys(raw).some(key => !fields.includes(key)) || fields.some(key => !Object.hasOwn(raw, key))) fail(`${label} is incomplete or unknown.`);
  };
  const data = object(value, 'Industrial dispatch');
  exact(data, ['version', 'completed', 'totalEarned', 'tracked', 'active'], 'Industrial dispatch');
  if (data.version !== 1) fail('Unknown industrial dispatch version.');
  const catalog = new Map(INDUSTRIAL_MISSIONS.map(mission => [mission.id, mission]));
  const completed: Record<string, IndustrialResult> = {};
  let expectedReceipts = 0, minimumEarned = 0, maximumEarned = 0;
  for (const [id, raw] of Object.entries(object(data.completed, 'Industrial completions'))) {
    const mission = catalog.get(id); if (!mission) return fail('Unknown industrial job.');
    const record = object(raw, 'Industrial result');
    exact(record, ['runs', 'bestCondition', 'lastPayout', 'outcome'], 'Industrial result');
    const runs = number(record.runs, 'Industrial shifts', 1, mission.repeatable ? 10_000 : 1, true);
    const choices = mission.stages.flatMap(stage => stage.action === 'choice' ? stage.choices : []);
    const ending = choices.find(choice => choice.outcome === record.outcome);
    if (record.outcome !== `${mission.title} complete` && !ending) fail('Unknown industrial outcome.');
    const base = ending?.payout ?? mission.payout;
    const lastPayout = number(record.lastPayout, 'Industrial payment', mission.repeatable ? Math.round(base * .5) : base, base, true);
    const bestCondition = number(record.bestCondition, 'Freight condition', 20, 100);
    completed[id] = { runs, bestCondition, lastPayout, outcome: record.outcome as string };
    expectedReceipts += runs;
    minimumEarned += mission.repeatable ? Math.round(base * .5) * runs : base;
    maximumEarned += base * runs;
    for (let index = 0; index < runs; index++) if (!paid.has(`industrial_pay_${id}_${index}`)) fail('An industrial shift is missing its payment receipt.');
  }
  if (receipts.length !== expectedReceipts) fail('An industrial payment has no completed shift.');
  for (const id of receipts) {
    const match = /^industrial_pay_([a-z0-9-]+)_(\d+)$/.exec(id);
    if (!match || !catalog.has(match[1]) || String(Number(match[2])) !== match[2]
      || Number(match[2]) >= (completed[match[1]]?.runs ?? 0)) fail('Unknown industrial receipt.');
  }
  for (const [id, record] of Object.entries(completed)) {
    if (record.runs > 0 && (catalog.get(id)!.requires ?? []).some(required => !completed[required])) fail('An industrial shift precedes its prerequisites.');
  }
  if (data.tracked !== null && (typeof data.tracked !== 'string' || !catalog.has(data.tracked))) fail('Unknown industrial route.');
  let active: IndustrialProgress['active'] = null;
  if (data.active !== null) {
    const assignment = object(data.active, 'Industrial assignment');
    exact(assignment, ['id', 'stage', 'condition'], 'Industrial assignment');
    if (typeof assignment.id !== 'string' || !catalog.has(assignment.id)) fail('Unknown active industrial job.');
    const mission = catalog.get(assignment.id as string)!;
    if ((!mission.repeatable && completed[mission.id]) || mission.repeatable && (completed[mission.id]?.runs ?? 0) >= 10_000
      || (mission.requires ?? []).some(required => !completed[required])) fail('The industrial assignment is unavailable.');
    active = { id: mission.id, stage: number(assignment.stage, 'Industrial stage', 0, mission.stages.length - 1, true),
      condition: number(assignment.condition, 'Industrial freight condition', 20, 100) };
  }
  return { version: 1, completed, active, tracked: data.tracked as string | null,
    totalEarned: number(data.totalEarned, 'Industrial earnings', minimumEarned, maximumEarned, true) };
}
