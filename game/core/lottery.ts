import {
  LOTTERY_CASH_LIMIT, LOTTERY_HISTORY_LIMIT, LOTTERY_LEGAL_NOTICE, LOTTERY_PRIZE_CARS,
  LOTTERY_RECEIPT_LIMIT, LOTTERY_REOPENING, LOTTERY_ROUND_SECONDS, LOTTERY_SERIAL_LIMIT, LOTTERY_TERMINAL_REACH,
  lotteryMoney, lotteryPrize, lotteryProduct, lotteryTicketCode, lotteryTicketReady,
  type LotteryClaimHooks, type LotteryOffer, type LotteryPrizeKind, type LotteryProductId, type LotteryProgress,
  type LotteryReceipt, type LotteryResult, type LotteryTicket,
} from '../lottery';
import { lotteryRetailer } from '../lottery-retailers';
import { WEAPONS } from '../weapon-catalog';
import { cityCanStart } from './city-life';
import { crimePlayerBusy } from './city-crime';
import { holdupServiceReason } from './holdups';
import type { GameEvent, GameState, VehicleSnapshot, VehicleState } from './types';

export function freshLottery(seed = 1998): LotteryProgress {
  return {
    version: 1, rng: ((seed >>> 0) ^ 0x4c4f5454) >>> 0, serial: 0, round: 0, roundElapsed: 0,
    roundPurchases: { fortune: 0, escapes: 0 }, tickets: [], history: [], ownedCars: [], vehicles: [], announced: false,
    vacation: { vouchers: 0, visits: 0, postcards: [], trip: null },
  };
}

/** The caller supplies canonical street snapshots so shared vehicle recovery floors agree. */
export function snapshotLottery(lottery: LotteryProgress, vehicles?: readonly VehicleSnapshot[]): LotteryProgress {
  const copy = structuredClone(lottery);
  if (vehicles) copy.vehicles = structuredClone([...vehicles]);
  return copy;
}

export const lotteryUnlocked = (s: Pick<GameState, 'rewardLedger'>): boolean => s.rewardLedger.includes('m06_pay');
const refused = (message: string): LotteryResult => ({ ok: false, message });
const validCash = (cash: number): boolean => Number.isInteger(cash) && cash >= 0 && cash <= LOTTERY_CASH_LIMIT;

/** Quotes share the same prices, progression gate and allowance used by transactions. */
export function lotteryOffer(s: GameState, productId: string): LotteryOffer {
  const product = lotteryProduct(productId);
  const denied = (reason: string, remaining = 0): LotteryOffer => ({ allowed: false, reason, price: product?.price ?? 0, remaining });
  if (!product) return denied('Choose a product licensed by the Commission.');
  const remaining = Math.max(0, product.allowance - s.lottery.roundPurchases[product.id]);
  if (!lotteryUnlocked(s)) return denied(LOTTERY_LEGAL_NOTICE, remaining);
  if (s.lottery.serial >= LOTTERY_SERIAL_LIMIT) return denied('This ticket book is complete. Existing receipts and holidays remain valid.', remaining);
  if (s.lottery.tickets.length >= LOTTERY_RECEIPT_LIMIT) return denied('Your receipt wallet is full. Reveal results and claim outstanding prizes before buying another ticket.', remaining);
  if (!remaining) return denied('Your allowance for this Commission round is used. Check the countdown for the next round.', remaining);
  if (!validCash(s.player.cash)) return denied('Your cash balance is unavailable.', remaining);
  if (s.player.cash < product.price) return denied(`You need ${lotteryMoney(product.price - s.player.cash)} more for this entry.`, remaining);
  return { allowed: true, reason: '', price: product.price, remaining };
}

/** Every terminal action rechecks the real local counter and its encounter ownership. */
export function lotteryCounterReason(s: GameState, retailerId?: string | null): string | null {
  const retailer = lotteryRetailer(retailerId ?? s.venue?.venueId);
  if (!retailer || !s.venue || s.venue.venueId !== retailer.id) return 'Visit a licensed retailer and walk to its lottery terminal.';
  const reach = Math.hypot(s.venue.x - retailer.terminal.x, s.venue.z - retailer.terminal.z);
  if (!Number.isFinite(reach) || reach > LOTTERY_TERMINAL_REACH)
    return 'Walk up to the lottery terminal beside the checkout.';
  if (s.player.vehicleId || s.safehouse.inside || s.lottery.vacation.trip) return 'Visit the retailer’s terminal on foot.';
  if (s.yard || s.recoveryTimer > 0 || s.player.health <= 0) return 'Wait until recovery is complete before using the terminal.';
  if (s.wanted.phase !== 'clear') return 'Lose the police before using the terminal.';
  if (s.city.active || !cityCanStart(s) || crimePlayerBusy(s) || s.palace && s.palace.phase !== 'finished')
    return 'Finish your current assignment before using the terminal.';
  if (s.combat.projectiles.length || s.arsenal.flights.length
    || s.combat.statuses.some(status => status.targetId === 'player' && status.remaining > 0))
    return 'Let the danger pass before using the terminal.';
  const holdup = holdupServiceReason(s);
  return holdup ?? null;
}

/** No RNG state, allowance or cash changes until every purchase precondition passes. */
export function purchaseLottery(s: GameState, retailerId: string, productId: LotteryProductId | string): LotteryResult {
  const access = lotteryCounterReason(s, retailerId);
  if (access) return refused(access);
  const product = lotteryProduct(productId), offer = lotteryOffer(s, productId);
  if (!product || !offer.allowed) return refused(offer.reason);
  const lottery = s.lottery;
  const rng = (Math.imul(lottery.rng, 1664525) + 1013904223) >>> 0;
  let cursor = Math.floor(rng / 4294967296 * 10_000);
  const outcome = product.prizes.find(row => { cursor -= row.weight; return cursor < 0; });
  if (!outcome) return refused('This ticket book is unavailable. No payment was taken.');
  const ticket: LotteryTicket = { id: lottery.serial + 1, product: product.id, retailerId, round: lottery.round,
    prizeId: outcome.prizeId, revealed: false };
  s.player.cash -= product.price;
  lottery.rng = rng; lottery.serial = ticket.id; lottery.roundPurchases[product.id]++;
  lottery.tickets.push(ticket);
  return { ok: true, ticketId: ticket.id, cost: product.price,
    message: `${lotteryTicketCode(ticket.id)} · ${lotteryMoney(product.price)} paid. ${product.draw === 'instant'
      ? 'Reveal your fixed result when the receipt is saved.' : 'Your entry is sealed for this round. The result becomes available when the countdown ends.'}` };
}

function settle(s: GameState, ticket: LotteryTicket, settlement: LotteryPrizeKind, cash: number): void {
  const receipt: LotteryReceipt = { ...ticket, revealed: true, settlement, cash };
  s.lottery.tickets = s.lottery.tickets.filter(row => row.id !== ticket.id);
  s.lottery.history = [...s.lottery.history, receipt].slice(-LOTTERY_HISTORY_LIMIT);
}

function pendingTicket(s: GameState, id: number): LotteryTicket | undefined {
  return Number.isInteger(id) && id > 0 ? s.lottery.tickets.find(ticket => ticket.id === id) : undefined;
}

/** A sealed outcome is merely exposed; it is never generated here. Misses are filed immediately. */
export function revealLottery(s: GameState, id: number): LotteryResult {
  const access = lotteryCounterReason(s); if (access) return refused(access);
  const ticket = pendingTicket(s, id);
  if (!ticket) return refused('That receipt is already settled or is not in your wallet.');
  if (!lotteryTicketReady(s.lottery, ticket)) return refused('The Saltwind Escapes draw is still open. This entry stays sealed until the round closes.');
  if (ticket.revealed) return refused('This result is already revealed. Claim the prize when you are ready.');
  const prize = lotteryPrize(ticket.prizeId);
  if (!prize) return refused('This receipt cannot be read. Your payment record is retained.');
  ticket.revealed = true;
  if (prize.kind === 'none') settle(s, ticket, 'none', 0);
  return { ok: true, ticketId: ticket.id, message: `${lotteryTicketCode(ticket.id)} · ${prize.name}. ${prize.kind === 'none'
    ? 'Filed in recent results.' : 'Your prize is reserved until you claim it.'}` };
}

function snapshotPrizeCar(car: VehicleState): VehicleSnapshot {
  return { id: car.id, kind: car.kind, modelId: car.modelId, x: car.x, z: car.z, heading: car.heading,
    health: car.health, color: car.color, ...(car.damage ? { damage: structuredClone(car.damage) } : {}) };
}

/** Receipts are consumed only after an entire award can be delivered. */
export function claimLottery(s: GameState, id: number, hooks: LotteryClaimHooks): LotteryResult {
  const access = lotteryCounterReason(s); if (access) return refused(access);
  const ticket = pendingTicket(s, id);
  if (!ticket) return refused('That receipt is already settled or is not in your wallet.');
  if (!ticket.revealed) return refused('Reveal this receipt before claiming its prize.');
  if (!lotteryTicketReady(s.lottery, ticket)) return refused('The Saltwind Escapes draw has not closed yet.');
  const prize = lotteryPrize(ticket.prizeId);
  if (!prize) return refused('This receipt cannot be read. Your prize record is retained.');
  let cash = prize.cash, settlement = prize.kind, detail = '';
  if (prize.kind === 'vehicle' && s.lottery.ownedCars.includes(prize.vehicleId!)) {
    cash = prize.duplicateCash!; settlement = 'cash';
    detail = `You already own this prize identity. The published ${lotteryMoney(cash)} alternative has been paid.`;
  }
  if (settlement === 'cash') {
    if (!validCash(s.player.cash) || s.player.cash + cash > LOTTERY_CASH_LIMIT)
      return refused('Your wallet cannot accept the whole award yet. Spend some cash and return; this receipt remains valid.');
    s.player.cash += cash;
    detail ||= `${lotteryMoney(cash)} added to your wallet.`;
  } else if (prize.kind === 'supplies') {
    const items = prize.items ?? [];
    for (const item of items) {
      const ammo = s.combat.ammo[item.id], definition = WEAPONS[item.id];
      if (!ammo || ![ammo.magazine, ammo.reserve].every(Number.isInteger)
        || ammo.magazine < 0 || ammo.reserve < 0 || ammo.magazine > definition.magazineSize || ammo.reserve > definition.maxReserve)
        return refused('Your inventory is unavailable. The supply receipt remains valid.');
      if (definition.magazineSize + definition.maxReserve - ammo.magazine - ammo.reserve < item.quantity)
        return refused(`Make room for ${item.quantity} ${definition.name}${item.quantity > 1 ? 's' : ''} before collecting the complete pack. No part of your prize has been consumed.`);
    }
    for (const item of items) {
      const ammo = s.combat.ammo[item.id], loaded = Math.min(item.quantity, WEAPONS[item.id].magazineSize - ammo.magazine);
      if (!s.combat.owned.includes(item.id)) s.combat.owned.push(item.id);
      ammo.magazine += loaded; ammo.reserve += item.quantity - loaded;
    }
    s.arsenal.inventoryRevision++;
    detail = 'The complete supply pack is in your equipment inventory. Your equipped item is unchanged.';
  } else if (prize.kind === 'vehicle') {
    const definition = LOTTERY_PRIZE_CARS.find(car => car.id === prize.vehicleId);
    const retailer = lotteryRetailer(s.venue!.venueId)!;
    if (!definition || !hooks || typeof hooks.spawn !== 'function') return refused('Vehicle delivery is unavailable. Keep this receipt and return later.');
    if (s.vehicles.some(car => car.id === definition.id) || s.safehouse.garage?.id === definition.id)
      return refused('This prize identity is already present. Keep your receipt until its ownership record is available.');
    const car = hooks.spawn({ id: definition.id, modelId: definition.modelId, context: { source: 'event', tag: 'state-lottery' },
      position: { ...retailer.handover }, heading: retailer.heading });
    if (!car) return refused('The handover apron is occupied. Move nearby vehicles and return to claim; your prize has not been consumed.');
    car.color = definition.color; car.name = `${definition.name} · State of Fortune`; car.role = 'parked';
    s.lottery.ownedCars.push(car.id);
    s.lottery.vehicles.push(snapshotPrizeCar(car));
    detail = `${definition.name} delivered to ${retailer.name}’s handover apron outside. The keys are yours.`;
  } else if (prize.kind === 'vacation') {
    if (s.lottery.vacation.vouchers >= LOTTERY_SERIAL_LIMIT) return refused('Use an existing holiday before collecting another. This receipt will wait.');
    s.lottery.vacation.vouchers++;
    detail = 'Your holiday voucher is ready. Visit South Ferry on foot when you are between jobs. Your island stay and return fare are included.';
  } else detail = 'This receipt did not win and has been filed.';
  settle(s, ticket, settlement, cash);
  return { ok: true, ticketId: ticket.id, message: `${lotteryTicketCode(ticket.id)} · ${detail}` };
}

interface LotteryStepHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
}

/** Play time survives a mission retry without overwriting that mission’s recovery inventory or fleet. */
function commitClock(s: GameState): void {
  if (!s.checkpoint) return;
  if (!s.checkpoint.lottery) s.checkpoint.lottery = snapshotLottery(s.lottery);
  const progress = s.checkpoint.lottery;
  progress.round = s.lottery.round; progress.roundElapsed = s.lottery.roundElapsed;
  progress.roundPurchases = { ...s.lottery.roundPurchases }; progress.announced = s.lottery.announced;
}

/** Called only by the active simulation: never by wall clocks, sleep, paused menus or loading. */
export function stepLottery(s: GameState, dt: number, hooks: LotteryStepHooks): void {
  if (!lotteryUnlocked(s) || !Number.isFinite(dt) || dt <= 0 || dt > 60) return;
  const lottery = s.lottery;
  if (!lottery.announced) {
    lottery.announced = true;
    hooks.emit('mission', 'lottery_reopened', { text: LOTTERY_REOPENING });
  }
  const before = lottery.round;
  const elapsed = lottery.roundElapsed + dt;
  const rounds = Math.floor(elapsed / LOTTERY_ROUND_SECONDS);
  lottery.roundElapsed = elapsed % LOTTERY_ROUND_SECONDS;
  if (rounds > 0) {
    lottery.round += rounds;
    lottery.roundPurchases = { fortune: 0, escapes: 0 };
    const ready = lottery.tickets.filter(ticket => ticket.product === 'escapes' && ticket.round >= before && ticket.round < lottery.round && !ticket.revealed).length;
    if (ready) hooks.emit('mission', 'lottery_draw_ready', { text: `Saltwind Escapes results are ready. ${ready} sealed ${ready === 1 ? 'entry is' : 'entries are'} waiting at any licensed retailer.` });
  }
  commitClock(s);
}
