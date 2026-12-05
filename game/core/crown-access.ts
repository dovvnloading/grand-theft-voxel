import { BEATS, SITES } from '../high-water';
import { vehicleDefinition } from '../vehicle-catalog';
import { cityContract } from '../city-activities';
import { canStoreCar } from './safehouse';
import type { GameState, Objective, Vec2, VehicleSnapshot, VehicleState } from './types';
import type { NightPropView } from './night-work';
import { creditCash, cappedPaymentNote } from './cash';

export const CROWN_SITES = {
  office: { x: 42, z: -649, label: 'Crown Title · access desk' },
  bay: { x: 27, z: -641, label: 'Crown motor pool · second bay' },
  showroom: { x: -350, z: -570, label: 'Crown fleet sales · Alder Executive' },
  roz: { x: 365, z: -324, label: 'Roz · evening books' },
  cart: { x: 377, z: -325, label: 'Loading list' },
  support: { x: 208, z: -253, label: 'Reva · crew desk' },
};
export const BAY_PRICE = 400,
  EXECUTIVE_PRICE = 5000;
export const EXECUTIVE = 'crown-owned-alder';
export interface CrownAccess {
  bay: boolean;
  stored: VehicleSnapshot | null;
  executive: boolean;
  jobs: number;
  ticket: 'pickup' | 'deliver' | null;
  kian: 'work' | 'settled' | null;
  support: boolean;
}
export const freshAccess = (): CrownAccess => ({
  bay: false,
  stored: null,
  executive: false,
  jobs: 0,
  ticket: null,
  kian: null,
  support: false,
});
const near = (a: Vec2, b: Vec2, r: number) => Math.hypot(a.x - b.x, a.z - b.z) < r;
const rank = (s: GameState) =>
  s.highWater?.beat === 'done' ? 17 : s.highWater ? Number(BEATS[s.highWater.beat].mission.slice(1)) : 12;
const open = (s: GameState) =>
  s.retaliation?.stage === 'done' &&
  rank(s) >= 13 &&
  !s.city.freeRoam &&
  !s.city.active &&
  !s.night.active &&
  !s.safehouse.inside &&
  !s.sideJob.active &&
  !s.county.ride &&
  !s.county.work;
const waiting = (s: GameState) =>
  ['dinner', 'radio', 'witness', 'matriarch', 'done'].includes(s.highWater?.beat ?? '');
const contract = cityContract('linehaul')!;
export function crownObjective(s: GameState): Objective | null {
  if (!open(s)) return null;
  const a = s.crownAccess;
  if (a?.kian === 'work')
    return {
      title: 'Check the loading list',
      detail:
        s.retaliation?.share === 'lease'
          ? 'Match Roz’s lease credit to the bay number.'
          : 'Match the two wage envelopes to the names on the rota.',
      target: CROWN_SITES.cart,
      label: 'KIAN · FREIGHT EXCHANGE',
      progress: 0.5,
    };
  if (a?.ticket) {
    const pick = a.ticket === 'pickup';
    return {
      title: pick ? 'Collect the signed waybill' : 'Return the waybill',
      detail: pick
        ? 'Drive to Brine Ship Repair and stop at the slips.'
        : 'Bring the signed originals to Crown Title.',
      target: pick ? SITES.slips : CROWN_SITES.office,
      label: 'CROWN ACCESS WORK',
      progress: pick ? 0.25 : 0.75,
    };
  }
  return null;
}
interface Action {
  key:
    | 'buyBay'
    | 'store'
    | 'retrieve'
    | 'buyCar'
    | 'takeJob'
    | 'pickup'
    | 'deliver'
    | 'work'
    | 'settle'
    | 'support';
  prompt: string;
  blocked?: boolean;
}
export function crownUse(s: GameState): Action | null {
  if (!open(s) || s.wanted.phase !== 'clear') return null;
  const a = s.crownAccess,
    car = s.vehicles.find((v) => v.id === s.player.vehicleId),
    p = car ?? s.player;
  if (car && (car.health <= 0 || car.speed > 2.5)) return null;
  if (a?.kian === 'work')
    return !car && near(p, CROWN_SITES.cart, 3.4)
      ? {
          key: 'settle',
          prompt:
            s.retaliation?.share === 'lease'
              ? 'Enter the bay number on Roz’s lease'
              : 'Countersign the workers’ receipts',
        }
      : null;
  if (a?.ticket === 'pickup' && car && near(p, SITES.slips, 10))
    return { key: 'pickup', prompt: 'Collect the signed waybill' };
  if (a?.ticket === 'deliver' && car && near(p, CROWN_SITES.office, 11))
    return { key: 'deliver', prompt: 'Deliver the signed original · $' + contract.payout };
  if (!waiting(s) || a?.ticket) return null;
  if (!car && near(p, CROWN_SITES.bay, 3.7) && !a?.bay)
    return {
      key: 'buyBay',
      prompt: 'Lease the second bay · $' + BAY_PRICE,
      blocked: s.player.cash < BAY_PRICE,
    };
  if (near(p, CROWN_SITES.bay, car ? 5.5 : 3.7) && a?.bay) {
    if (car && !a.stored && canStoreCar(s, car) && car.id !== s.highWater?.ride)
      return { key: 'store', prompt: 'Park ' + car.name + ' in your second bay' };
    if (!car && a.stored)
      return {
        key: 'retrieve',
        prompt: 'Collect ' + (vehicleDefinition(a.stored.modelId ?? '')?.name ?? 'stored car'),
      };
  }
  if (car && near(p, CROWN_SITES.office, 10))
    return { key: 'takeJob', prompt: 'Take Crown access work · $' + contract.payout };
  if (!car && rank(s) >= 14 && near(p, CROWN_SITES.showroom, 3.8) && !a?.executive)
    return {
      key: 'buyCar',
      prompt: 'Buy the Alder Executive · $' + EXECUTIVE_PRICE,
      blocked: s.player.cash < EXECUTIVE_PRICE,
    };
  if (!car && rank(s) === 14 && !a?.kian && near(p, CROWN_SITES.roz, 3.8))
    return { key: 'work', prompt: 'Switch to Kian · work the books with Roz' };
  if (!car && rank(s) >= 15 && !a?.support && near(p, CROWN_SITES.support, 3.8))
    return { key: 'support', prompt: 'Ask Reva for a relief car' };
  return null;
}
interface Hooks {
  save(): void;
  signal(key: string, text?: string): void;
  exit(): boolean;
  snapshot(car: VehicleState): VehicleSnapshot;
  release(record: VehicleSnapshot): VehicleState | undefined;
}
export function useCrown(s: GameState, h: Hooks): boolean {
  const act = crownUse(s);
  if (!act) return false;
  if (act.blocked) {
    h.signal('hw_notice', 'You need more cash for this purchase.');
    return true;
  }
  const a = (s.crownAccess ??= freshAccess());
  const parked = (id: string, modelId: string, at: Vec2) => {
    const model = vehicleDefinition(modelId)!;
    return h.release({
      id,
      modelId,
      kind: model.kind,
      ...at,
      heading: Math.PI / 2,
      health: 100,
      color: model.spec.color,
    });
  };
  switch (act.key) {
    case 'work':
      a.kian = 'work';
      break;
    case 'settle':
      a.kian = 'settled';
      h.signal(
        'hw_notice',
        s.retaliation?.share === 'lease'
          ? 'Roz has the bay number. Lease credit posted.'
          : 'Both dockers signed for their wages.'
      );
      break;
    case 'takeJob':
      a.ticket = 'pickup';
      break;
    case 'pickup':
      a.ticket = 'deliver';
      break;
    case 'deliver':
      a.ticket = null;
      a.jobs++;
      const paid = creditCash(s, contract.payout);
      h.signal('hw_notice', paid < contract.payout ? 'Waybill accepted · ' + cappedPaymentNote(paid, contract.payout) : 'Waybill accepted · $' + paid);
      break;
    case 'buyBay':
      a.bay = true;
      s.player.cash -= BAY_PRICE;
      break;
    case 'store': {
      const car = s.vehicles.find((v) => v.id === s.player.vehicleId)!;
      if (!h.exit()) return true;
      a.stored = h.snapshot(car);
      s.vehicles = s.vehicles.filter((v) => v !== car);
      break;
    }
    case 'retrieve':
      if (a.stored && h.release({ ...a.stored, x: CROWN_SITES.bay.x, z: CROWN_SITES.bay.z + 4 }))
        a.stored = null;
      break;
    case 'buyCar':
      if (parked(EXECUTIVE, 'alder-executive', { x: -348, z: -560 })) {
        a.executive = true;
        s.player.cash -= EXECUTIVE_PRICE;
      }
      break;
    case 'support':
      if (parked('reva-relief', 'crown-regent', { x: 208, z: -240 })) {
        a.support = true;
        h.signal('hw_notice', 'Reva left the keys in the relief car.');
      }
      break;
  }
  h.save();
  return true;
}
export function crownProps(s: GameState): NightPropView[] {
  if (!open(s) || !waiting(s)) return [];
  const prop = (key: keyof typeof CROWN_SITES, kind: NightPropView['kind']): NightPropView => ({
    id: 'crown-' + key,
    ...CROWN_SITES[key],
    kind,
    status: 'idle',
  });
  const result = [prop('office', 'invoice'), prop('bay', 'lamp')];
  if (rank(s) >= 14 && !s.crownAccess?.executive) result.push(prop('showroom', 'keytray'));
  if (rank(s) === 14 && s.crownAccess?.kian !== 'settled')
    result.push(prop('roz', 'contact'), prop('cart', 'invoice'));
  if (rank(s) >= 15 && !s.crownAccess?.support) result.push(prop('support', 'contact'));
  return result;
}
