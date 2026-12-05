import { ARMORED, FENCE_ITEMS } from '../armored';
import { HEIST, HEIST_DROP_SPOTS, HEIST_ITEMS } from '../heist';
import { HEIST_SAVED_STAGES, type ArmoredInstallment, type ArmoredProgress, type HeistDrop, type HeistProgress } from '../heist-types';
import { CASH_LIMIT } from './cash';

/* Strict readers for the Crown Armored record and the Vesper Mutual job. Unknown fields,
 * impossible timings and payouts that disagree with the haul all reject the save. */

type Fail = (message: string) => never;

const record = (value: unknown, label: string, fail: Fail): Record<string, unknown> =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : fail(`${label} is missing or invalid.`);
const num = (value: unknown, label: string, fail: Fail, lo: number, hi: number, integer = false): number =>
  typeof value === 'number' && Number.isFinite(value) && value >= lo && value <= hi && (!integer || Number.isInteger(value)) ? value : fail(`${label} is out of range.`);
const flag = (value: unknown, label: string, fail: Fail): boolean => typeof value === 'boolean' ? value : fail(`${label} is invalid.`);
const note = (value: unknown, label: string, fail: Fail): string => typeof value === 'string' && value.length <= 240 ? value : fail(`${label} is invalid.`);
function only(source: Record<string, unknown>, keys: readonly string[], label: string, fail: Fail): void {
  if (Object.keys(source).some(key => !keys.includes(key))) fail(`${label} has unknown fields.`);
}

export function readArmored(value: unknown, time: number, fail: Fail): ArmoredProgress | undefined {
  if (value === undefined) return;
  const src = record(value, 'Crown Armored record', fail);
  only(src, ['robberies', 'cooldownUntil', 'badge', 'installments', 'lastDropAt', 'fenceMet'], 'Crown Armored record', fail);
  const robberies = num(src.robberies, 'Armored robberies', fail, 0, 1_000_000, true);
  const lastDropAt = num(src.lastDropAt, 'Last fence drop', fail, -1, time);
  const fenceMet = flag(src.fenceMet, 'Fence contact', fail);
  if (!Array.isArray(src.installments) || src.installments.length > 64) return fail('Invalid fence installments.');
  const installments = src.installments.map((entry, index): ArmoredInstallment => {
    const item = record(entry, `Installment ${index + 1}`, fail);
    only(item, ['at', 'cash', 'item', 'quantity', 'note'], 'Installment', fail);
    const out: ArmoredInstallment = {
      at: num(item.at, 'Installment due time', fail, 0, time + ARMORED.installmentGap * ARMORED.installments + .001),
      cash: num(item.cash, 'Installment cash', fail, 0, CASH_LIMIT, true), note: note(item.note, 'Installment note', fail) };
    if (item.item !== undefined || item.quantity !== undefined) {
      const kind = FENCE_ITEMS.find(candidate => candidate.id === item.item) ?? fail('Unknown installment item.');
      if (item.quantity !== kind.quantity) fail('Installment quantity disagrees with its item.');
      out.item = kind.id; out.quantity = kind.quantity;
    }
    return out;
  });
  if ((fenceMet || installments.length > 0) && robberies < 1 || robberies > 0 && (!fenceMet || lastDropAt < 0))
    fail('Fence records disagree with the robbery count.');
  return { robberies, cooldownUntil: num(src.cooldownUntil, 'Crown Armored cooldown', fail, 0, time + ARMORED.cooldown + .001),
    badge: flag(src.badge, 'Route Nine badge', fail), installments, lastDropAt, fenceMet };
}

export function readHeist(value: unknown, time: number, armored: ArmoredProgress | undefined, fail: Fail): HeistProgress | undefined {
  if (value === undefined) return;
  const src = record(value, 'Vesper Mutual progress', fail);
  only(src, ['stage', 'cased', 'duffels', 'choice', 'take', 'drops', 'completedAt'], 'Vesper Mutual progress', fail);
  const stage = HEIST_SAVED_STAGES.find(item => item === src.stage) ?? fail('Unknown Vesper Mutual stage.');
  if (stage !== 'none' && (!armored || armored.robberies < 1 || !armored.badge))
    fail('The Vesper Mutual job needs a fenced Crown haul and the Route Nine badge.');
  const cased = record(src.cased, 'Casing notes', fail);
  only(cased, ['camera', 'pedal', 'cart'], 'Casing notes', fail);
  const done = stage === 'done';
  const duffels = num(src.duffels, 'Vault duffels', fail, done ? 1 : 0, done ? HEIST.duffels : 0, true);
  const choice = src.choice === '' || src.choice === 'hit' || src.choice === 'refused' ? src.choice : fail('Unknown teller choice.');
  if (done !== (choice !== '')) fail('The teller choice disagrees with the job stage.');
  if (src.take !== duffels * HEIST.duffelValue) fail('The vault take disagrees with the duffels.');
  const completedAt = num(src.completedAt, 'Job completion time', fail, 0, time);
  if (!done && completedAt !== 0) fail('An unfinished job has a completion time.');
  if (!Array.isArray(src.drops) || src.drops.length !== (done ? HEIST.drops : 0)) return fail('Invalid dead-drop schedule.');
  const drops = src.drops.map((entry, index): HeistDrop => {
    const drop = record(entry, `Dead drop ${index + 1}`, fail);
    only(drop, ['at', 'spot', 'cash', 'item', 'quantity', 'note', 'paged', 'collected'], 'Dead drop', fail);
    const out: HeistDrop = {
      at: num(drop.at, 'Drop time', fail, completedAt, completedAt + HEIST.dropGap * HEIST.drops + .001),
      spot: num(drop.spot, 'Drop location', fail, 0, HEIST_DROP_SPOTS.length - 1, true),
      cash: num(drop.cash, 'Drop cash', fail, 0, CASH_LIMIT, true), note: note(drop.note, 'Drop note', fail),
      paged: flag(drop.paged, 'Drop page', fail), collected: flag(drop.collected, 'Drop collection', fail) };
    if (drop.item !== undefined || drop.quantity !== undefined) {
      const kind = HEIST_ITEMS.find(item => item.id !== 'none' && item.id === drop.item) ?? fail('Unknown drop item.');
      if (drop.quantity !== kind.quantity) fail('Drop quantity disagrees with its item.');
      out.item = kind.id; out.quantity = kind.quantity;
    }
    if (out.collected && !out.paged || out.paged && out.at > time + .001) fail('Dead drop timing disagrees with its page.');
    return out;
  });
  return { stage, cased: { camera: flag(cased.camera, 'Camera note', fail), pedal: flag(cased.pedal, 'Alarm pedal note', fail),
    cart: flag(cased.cart, 'Cash cart note', fail) }, duffels, choice, take: duffels * HEIST.duffelValue, drops, completedAt };
}
