import { BUSINESSES } from '../business-content';
import type { BusinessId, BusinessRecord, BusinessRun, BusinessState } from '../business-types';
import { BUSINESS_CUSTOMER_ID, BUSINESS_INCOME_PERIOD, BUSINESS_REPEAT_LIMIT, businessCustomerId, businessRewardKey, createBusinessState } from './businesses';

const fail = (message: string): never => { throw new Error(message); };
function object(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) fail(`${label} is missing or invalid.`);
  return value as Record<string, unknown>;
}
function fields(value: Record<string, unknown>, expected: readonly string[], label: string): void {
  if (Object.keys(value).some(key => !expected.includes(key)) || expected.some(key => !Object.hasOwn(value, key))) fail(`${label} has incomplete or unknown fields.`);
}
function number(value: unknown, label: string, low: number, high: number, integer = false): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high || integer && !Number.isInteger(value)) fail(`${label} is out of range.`);
  return value as number;
}
function boolean(value: unknown, label: string): boolean {
  if (typeof value !== 'boolean') fail(`${label} is invalid.`);
  return value as boolean;
}
function indices(value: unknown, count: number, label: string): number[] {
  if (!Array.isArray(value) || value.length > count) fail(`${label} is invalid.`);
  const result = (value as unknown[]).map(index => number(index, label, 0, count - 1, true));
  if (result.some((index, at) => at > 0 && index <= result[at - 1])) fail(`${label} is not an ordered completion record.`);
  return result;
}

/** Additive version-one state: old saves get four untouched businesses. */
export function readBusinesses(value: unknown, paid: Set<string>): BusinessState {
  const businessPayments = [...paid].filter(key => key.startsWith('business_'));
  if (value === undefined) {
    if (businessPayments.length) fail('Business payments have no ownership record.');
    return createBusinessState();
  }
  const source = object(value, 'Businesses');
  fields(source, ['version', 'records', 'active', 'trackedId', 'lastResult', 'revision'], 'Businesses');
  if (source.version !== 1) fail('The business save version is unsupported.');
  const records = object(source.records, 'Business records');
  fields(records, BUSINESSES.map(definition => definition.id), 'Business records');
  const result = createBusinessState(), expectedPayments = new Set<string>();
  for (const definition of BUSINESSES) {
    const data = object(records[definition.id], definition.name);
    fields(data, ['owned', 'chapter', 'repeats', 'treasury', 'incomeSeconds', 'totalEarned', 'collections', 'incomeCollected', 'chapterBonuses', 'repeatBonuses', 'vehicleSerial'], definition.name);
    const chapter = number(data.chapter, 'Business chapter', 0, definition.missions.length, true);
    const repeats = number(data.repeats, 'Business shift count', 0, BUSINESS_REPEAT_LIMIT, true);
    const record: BusinessRecord = {
      owned: boolean(data.owned, 'Business ownership'), chapter, repeats,
      treasury: number(data.treasury, 'Business treasury', 0, definition.incomeCap, true),
      incomeSeconds: number(data.incomeSeconds, 'Business income clock', 0, BUSINESS_INCOME_PERIOD),
      totalEarned: number(data.totalEarned, 'Business earnings', 0, 1_000_000_000, true),
      collections: number(data.collections, 'Income collections', 0, 10_000_000, true),
      incomeCollected: number(data.incomeCollected, 'Collected business income', 0, 1_000_000_000, true),
      chapterBonuses: indices(data.chapterBonuses, chapter, 'Business chapter bonuses'),
      repeatBonuses: indices(data.repeatBonuses, repeats, 'Business shift bonuses'),
      vehicleSerial: number(data.vehicleSerial, 'Company vehicle serial', 0, 100_000_000, true),
    };
    if (record.incomeSeconds >= BUSINESS_INCOME_PERIOD) fail('An income period has not been settled.');
    if (!record.owned && (chapter || repeats || record.treasury || record.incomeSeconds || record.totalEarned || record.collections || record.incomeCollected || record.vehicleSerial)) fail('An unowned business has progress.');
    if (repeats > 0 && chapter < 1) fail('Open shifts require the first business chapter.');
    if (chapter < 3 && (record.treasury || record.incomeSeconds || record.incomeCollected || record.collections)) fail('Business income requires chapter three.');
    if (record.treasury === definition.incomeCap && record.incomeSeconds !== 0) fail('A full treasury has an extra income period.');
    const minimumPayment = Math.floor(definition.incomePerPeriod / 2);
    if (record.treasury % minimumPayment || record.incomeCollected % minimumPayment
      || record.incomeCollected < record.collections * minimumPayment || record.incomeCollected > record.collections * definition.incomeCap)
      fail('Business income disagrees with its collection record.');
    if (record.vehicleSerial < chapter + repeats) fail('Business work has no issued fleet vehicle.');
    let earned = record.incomeCollected;
    const trackPayment = (missionId: string, run: number, payout: number, bonus: number, hasBonus: boolean) => {
      const key = businessRewardKey('job', definition.id, missionId, run);
      if (!paid.has(key)) fail('A completed business shift has no payment.');
      expectedPayments.add(key); earned += payout;
      if (hasBonus) {
        const bonusKey = businessRewardKey('bonus', definition.id, missionId, run);
        if (!paid.has(bonusKey)) fail('A business bonus has no payment.');
        expectedPayments.add(bonusKey); earned += bonus;
      }
    };
    for (let index = 0; index < chapter; index++) {
      const mission = definition.missions[index];
      trackPayment(mission.id, index, mission.payout, mission.bonus, record.chapterBonuses.includes(index));
    }
    for (let index = 0; index < repeats; index++) {
      const mission = definition.repeatable[index % definition.repeatable.length];
      trackPayment(mission.id, index, mission.payout, mission.bonus, record.repeatBonuses.includes(index));
    }
    if (earned !== record.totalEarned) fail('Business earnings disagree with the payment record.');
    result.records[definition.id] = record;
  }
  if (businessPayments.length !== expectedPayments.size || businessPayments.some(key => !expectedPayments.has(key))) fail('Business payments do not match the completed work.');
  if (source.trackedId !== null && !BUSINESSES.some(definition => definition.id === source.trackedId)) fail('The tracked business is unknown.');
  result.trackedId = source.trackedId as BusinessId | null;
  if (source.lastResult !== null && (typeof source.lastResult !== 'string' || source.lastResult.length > 1000)) fail('The business result is invalid.');
  result.lastResult = source.lastResult as string | null;
  result.revision = number(source.revision, 'Business revision', 0, 1_000_000_000, true);
  if (source.active !== null) result.active = readActive(source.active, result);
  return result;
}

function readActive(value: unknown, state: BusinessState): BusinessRun {
  const active = object(value, 'Active business shift');
  fields(active, ['businessId', 'missionId', 'repeat', 'step', 'vehicleId', 'serviceVehicleId', 'elapsed', 'damageTaken', 'lastHealth', 'dwell', 'suspended',
    ...(Object.hasOwn(active, 'announcedStep') ? ['announcedStep'] : [])], 'Active business shift');
  const definition = BUSINESSES.find(item => item.id === active.businessId);
  if (!definition) fail('The active business is unknown.');
  const id = definition!.id, record = state.records[id];
  if (!record.owned) fail('The active business is not owned.');
  const repeat = boolean(active.repeat, 'Open business shift');
  const mission = repeat ? definition!.repeatable[record.repeats % definition!.repeatable.length] : definition!.missions[record.chapter];
  if (!mission || mission.id !== active.missionId || repeat && (record.chapter < 1 || record.repeats >= BUSINESS_REPEAT_LIMIT)) fail('The active business shift is out of sequence.');
  const suspended = boolean(active.suspended, 'Suspended business shift');
  if (record.vehicleSerial < 1 || active.vehicleId !== `business-${id}-${record.vehicleSerial}`) fail('The company vehicle does not match its dispatch.');
  const step = number(active.step, 'Business stop', 0, mission!.steps.length - 1, true);
  const run: BusinessRun = {
    businessId: id, missionId: mission!.id, repeat, step, vehicleId: active.vehicleId as string,
    serviceVehicleId: active.serviceVehicleId as string | null,
    elapsed: number(active.elapsed, 'Business elapsed time', 0, 100_000_000),
    damageTaken: number(active.damageTaken, 'Business damage', 0, 1_000_000),
    lastHealth: number(active.lastHealth, 'Company vehicle condition', suspended ? 0 : 1, 100),
    dwell: number(active.dwell, 'Business handoff clock', 0, mission!.steps[step].holdSeconds ?? 0), suspended,
    announcedStep: number(active.announcedStep === undefined ? step - 1 : active.announcedStep, 'Business arrival briefing', -1, step, true),
  };
  if (run.serviceVehicleId !== null && (id !== 'recovery' || !['inspect', 'repair'].includes(mission!.steps[step].action)
    || run.serviceVehicleId !== BUSINESS_CUSTOMER_ID && run.serviceVehicleId !== businessCustomerId(run)))
    fail('The roadside customer does not match the current stop.');
  if (suspended && run.dwell !== 0) fail('A suspended shift is still handing over a load.');
  return run;
}
