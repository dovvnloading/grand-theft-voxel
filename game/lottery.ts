import type { Vec2, VehicleSnapshot, VehicleState } from './core/types';

/** All prices and awards are fictional game cash. Integer weights are out of 10,000. */
export type LotteryProductId = 'fortune' | 'escapes';
export type LotteryPrizeId = 'none' | 'cash-25' | 'cash-100' | 'roadside-supplies' | 'cash-500'
  | 'compact' | 'coupe' | 'cash-2500' | 'jackpot' | 'travel-rebate' | 'travel-supplies' | 'vacation';
export type LotteryPrizeKind = 'none' | 'cash' | 'supplies' | 'vehicle' | 'vacation';
export type LotterySupplyId = 'medkit' | 'armor-kit' | 'repair-kit';
export interface LotteryPrize {
  readonly id: LotteryPrizeId;
  readonly name: string;
  readonly description: string;
  readonly kind: LotteryPrizeKind;
  readonly cash: number;
  readonly items?: readonly Readonly<{ id: LotterySupplyId; quantity: number }>[];
  readonly vehicleId?: string;
  readonly duplicateCash?: number;
  readonly color: string;
}
export interface LotteryProduct {
  readonly id: LotteryProductId;
  readonly name: string;
  readonly subtitle: string;
  readonly price: number;
  readonly allowance: number;
  readonly draw: 'instant' | 'round';
  readonly color: string;
  readonly prizes: readonly Readonly<{ prizeId: LotteryPrizeId; weight: number }>[];
}
export interface LotteryTicket {
  id: number;
  product: LotteryProductId;
  retailerId: string;
  round: number;
  /** Fixed when cash is accepted. Presentation and reveal never roll again. */
  prizeId: LotteryPrizeId;
  revealed: boolean;
}
export interface LotteryReceipt extends LotteryTicket {
  settlement: LotteryPrizeKind;
  cash: number;
}
export interface LotteryTrip extends Vec2 {
  heading: number;
  refreshed: boolean;
  rested: boolean;
}
export interface LotteryVacation {
  vouchers: number;
  visits: number;
  postcards: string[];
  trip: LotteryTrip | null;
}
export interface LotteryProgress {
  version: 1;
  rng: number;
  serial: number;
  round: number;
  roundElapsed: number;
  roundPurchases: Record<LotteryProductId, number>;
  tickets: LotteryTicket[];
  history: LotteryReceipt[];
  /** Vehicle IDs remain owned while the corresponding car is garaged or wrecked. */
  ownedCars: string[];
  /** Only street cars; the safehouse owns its separate garage snapshot. */
  vehicles: VehicleSnapshot[];
  announced: boolean;
  vacation: LotteryVacation;
}
export interface LotteryResult {
  ok: boolean;
  message: string;
  ticketId?: number;
  cost?: number;
}
export interface LotteryOffer {
  allowed: boolean;
  reason: string;
  price: number;
  remaining: number;
}
export interface LotteryClaimHooks {
  spawn(request: {
    id: string;
    modelId: string;
    context: { source: 'event'; tag: 'state-lottery' };
    position: Vec2;
    heading: number;
  }): VehicleState | undefined;
}

export const LOTTERY_ROUND_SECONDS = 300;
export const LOTTERY_RECEIPT_LIMIT = 24;
export const LOTTERY_HISTORY_LIMIT = 12;
export const LOTTERY_SERIAL_LIMIT = 1_000_000;
export const LOTTERY_CASH_LIMIT = 10_000_000;
export const LOTTERY_TERMINAL_REACH = 1.8;
export const LOTTERY_LEGAL_NOTICE = 'Sales suspended by court order. The Commission’s terminal contract is under a procurement-fraud audit. Recertified sales resume after A Bad Investment, the Act I finale.';
export const LOTTERY_REOPENING = 'The appeals court has lifted the State Lottery injunction. Independently audited terminals are back online at licensed gas stations and convenience stores. Fortune tickets and Saltwind Escapes entries are now available.';

export const LOTTERY_PRIZE_CARS = Object.freeze([
  Object.freeze({ id: 'lottery-comet', prizeId: 'compact' as const, modelId: 'comet-si', name: 'Comet Si', color: 0x5eaaa4, duplicateCash: 750 }),
  Object.freeze({ id: 'lottery-vandal', prizeId: 'coupe' as const, modelId: 'vandal-gt', name: 'Vandal GT', color: 0xd3ae69, duplicateCash: 1_800 }),
]);
export const isLotteryPrizeVehicle = (id: string): boolean => LOTTERY_PRIZE_CARS.some(car => car.id === id);

export const LOTTERY_PRIZES: readonly LotteryPrize[] = Object.freeze([
  { id: 'none', name: 'No prize this time', kind: 'none', cash: 0, color: '#aaa99c', description: 'This receipt did not win. There is no further charge.' },
  { id: 'cash-25', name: '$25 pocket money', kind: 'cash', cash: 25, color: '#95c8b1', description: 'A small cash award, paid at any licensed counter.' },
  { id: 'cash-100', name: '$100 good fortune', kind: 'cash', cash: 100, color: '#95c8b1', description: 'One hundred dollars added to your wallet when claimed.' },
  { id: 'roadside-supplies', name: 'Roadside supplies', kind: 'supplies', cash: 0, color: '#d3c198',
    description: 'One Field Medkit, one Ballistic Vest and one Roadside Tool Roll. Make room for the whole pack before claiming.',
    items: [{ id: 'medkit', quantity: 1 }, { id: 'armor-kit', quantity: 1 }, { id: 'repair-kit', quantity: 1 }] },
  { id: 'cash-500', name: '$500 windfall', kind: 'cash', cash: 500, color: '#dbc27e', description: 'Five hundred dollars, paid once at a licensed counter.' },
  { id: 'compact', name: 'Comet Si prize car', kind: 'vehicle', cash: 0, color: '#78c5bb', vehicleId: 'lottery-comet', duplicateCash: 750,
    description: 'A teal Comet Si delivered to this retailer’s handover apron. One permanent prize identity; subsequent Comet wins pay $750 instead.' },
  { id: 'coupe', name: 'Vandal GT prize car', kind: 'vehicle', cash: 0, color: '#d8b773', vehicleId: 'lottery-vandal', duplicateCash: 1_800,
    description: 'A champagne Vandal GT delivered to this retailer’s handover apron. One permanent prize identity; subsequent Vandal wins pay $1,800 instead.' },
  { id: 'cash-2500', name: '$2,500 grand prize', kind: 'cash', cash: 2_500, color: '#ddbd73', description: 'A substantial cash prize. The whole award arrives when you claim this receipt.' },
  { id: 'jackpot', name: '$15,000 jackpot', kind: 'cash', cash: 15_000, color: '#f3d992', description: 'The State of Fortune jackpot. No installments, no reroll, one durable payment.' },
  { id: 'travel-rebate', name: '$25 travel rebate', kind: 'cash', cash: 25, color: '#95c8b1', description: 'A cash consolation from the tourism board, payable at any licensed counter.' },
  { id: 'travel-supplies', name: 'Travel provisions', kind: 'supplies', cash: 0, color: '#b7cebe',
    description: 'Two Field Medkits and one Roadside Tool Roll for your next journey. Make room for the whole pack before claiming.',
    items: [{ id: 'medkit', quantity: 2 }, { id: 'repair-kit', quantity: 1 }] },
  { id: 'vacation', name: 'Saltwind Cay holiday', kind: 'vacation', cash: 0, color: '#7cd8d0',
    description: 'One departure from South Ferry, an unlimited stay on Saltwind Cay, and the return fare. Never expires; additional wins grant additional visits.' },
].map(prize => Object.freeze({ ...prize, ...(prize.items ? { items: Object.freeze(prize.items.map(item => Object.freeze(item))) } : {}) })) as readonly LotteryPrize[]);

export const LOTTERY_PRODUCTS: readonly LotteryProduct[] = Object.freeze([
  { id: 'fortune', name: 'State of Fortune', subtitle: 'Cash, useful supplies and two real prize cars.', price: 50, allowance: 6,
    draw: 'instant', color: '#dfbd76', prizes: [
      { prizeId: 'none', weight: 6_000 }, { prizeId: 'cash-25', weight: 2_500 }, { prizeId: 'cash-100', weight: 1_000 },
      { prizeId: 'roadside-supplies', weight: 300 }, { prizeId: 'cash-500', weight: 125 }, { prizeId: 'compact', weight: 40 },
      { prizeId: 'coupe', weight: 20 }, { prizeId: 'cash-2500', weight: 10 }, { prizeId: 'jackpot', weight: 5 },
    ] },
  { id: 'escapes', name: 'Saltwind Escapes', subtitle: 'A small island. A long afternoon. Your return fare included.', price: 150, allowance: 2,
    draw: 'round', color: '#8dcdc4', prizes: [
      { prizeId: 'none', weight: 7_250 }, { prizeId: 'travel-rebate', weight: 2_000 },
      { prizeId: 'travel-supplies', weight: 500 }, { prizeId: 'vacation', weight: 250 },
    ] },
].map(product => Object.freeze({ ...product, prizes: Object.freeze(product.prizes.map(prize => Object.freeze(prize))) })) as readonly LotteryProduct[]);

export const lotteryProduct = (id?: string | null): LotteryProduct | undefined => LOTTERY_PRODUCTS.find(product => product.id === id);
export const lotteryPrize = (id?: string | null): LotteryPrize | undefined => LOTTERY_PRIZES.find(prize => prize.id === id);
export const lotteryTicketCode = (id: number): string => 'VF-' + String(id).padStart(6, '0');
export const lotteryMoney = (amount: number): string => '$' + amount.toLocaleString('en-US');
export const lotteryOdds = (weight: number): string => `${(weight / 100).toLocaleString('en-US', { maximumFractionDigits: 2 })}%`;
export const lotteryDrawSeconds = (lottery: Pick<LotteryProgress, 'roundElapsed'>): number => Math.max(0, Math.ceil(LOTTERY_ROUND_SECONDS - lottery.roundElapsed));
export const lotteryTicketReady = (lottery: Pick<LotteryProgress, 'round'>, ticket: LotteryTicket): boolean => ticket.product === 'fortune' || ticket.round < lottery.round;
