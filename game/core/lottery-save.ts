import {
  LOTTERY_CASH_LIMIT, LOTTERY_HISTORY_LIMIT, LOTTERY_PRIZE_CARS, LOTTERY_PRODUCTS, LOTTERY_RECEIPT_LIMIT,
  LOTTERY_ROUND_SECONDS, LOTTERY_SERIAL_LIMIT, lotteryPrize, lotteryProduct,
  type LotteryPrizeKind, type LotteryProgress, type LotteryReceipt, type LotteryTicket,
} from '../lottery';
import { lotteryRetailer } from '../lottery-retailers';
import { VACATION_POSTCARDS, restoreIslandFooting } from '../vacation-island';
import { freshLottery } from './lottery';
import type { VehicleSnapshot, WorldDefinition } from './types';

type VehicleReader = (value: unknown, world: WorldDefinition, label: string, minimumHealth: number) => VehicleSnapshot;

/** Version-one saves gain an empty wallet. Explicit lottery records are bounded and internally consistent. */
export function readLottery(value: unknown, seed: number, paid: Set<string>, time: number,
  world: WorldDefinition, readVehicle: VehicleReader, fail: (message: string) => never): LotteryProgress {
  if (value === undefined) return freshLottery(seed);
  const object = (raw: unknown, label: string): Record<string, unknown> =>
    raw && typeof raw === 'object' && !Array.isArray(raw) ? raw as Record<string, unknown> : fail(`Invalid lottery ${label}.`);
  const keys = (row: Record<string, unknown>, allowed: readonly string[], label: string): void => {
    if (Object.keys(row).some(key => !allowed.includes(key))) fail(`Unknown lottery ${label} field.`);
  };
  const number = (raw: unknown, label: string, minimum: number, maximum: number, integer = false): number =>
    typeof raw === 'number' && Number.isFinite(raw) && raw >= minimum && raw <= maximum && (!integer || Number.isInteger(raw))
      ? raw : fail(`Invalid lottery ${label}.`);
  const boolean = (raw: unknown, label: string): boolean => typeof raw === 'boolean' ? raw : fail(`Invalid lottery ${label}.`);
  const array = (raw: unknown, label: string, maximum: number): unknown[] =>
    Array.isArray(raw) && raw.length <= maximum ? raw : fail(`Invalid lottery ${label}.`);
  const source = object(value, 'progress');
  keys(source, ['version', 'rng', 'serial', 'round', 'roundElapsed', 'roundPurchases', 'tickets', 'history', 'ownedCars', 'vehicles', 'announced', 'vacation'], 'progress');
  if (source.version !== 1) fail('Unsupported lottery record.');
  const rng = number(source.rng, 'random stream', 0, 0xffffffff, true);
  const serial = number(source.serial, 'receipt serial', 0, LOTTERY_SERIAL_LIMIT, true);
  const round = number(source.round, 'round', 0, Math.floor(time / LOTTERY_ROUND_SECONDS) + 1, true);
  const roundElapsed = number(source.roundElapsed, 'round clock', 0, LOTTERY_ROUND_SECONDS);
  if (roundElapsed >= LOTTERY_ROUND_SECONDS || round * LOTTERY_ROUND_SECONDS + roundElapsed > time + .1)
    fail('The lottery clock is ahead of played time.');
  if (serial > (round + 1) * LOTTERY_PRODUCTS.reduce((total, product) => total + product.allowance, 0)) fail('The lottery receipts exceed their available rounds.');
  const purchases = object(source.roundPurchases, 'allowance');
  keys(purchases, ['fortune', 'escapes'], 'allowance');
  const roundPurchases = {
    fortune: number(purchases.fortune, 'Fortune allowance', 0, lotteryProduct('fortune')!.allowance, true),
    escapes: number(purchases.escapes, 'Escapes allowance', 0, lotteryProduct('escapes')!.allowance, true),
  };
  if (roundPurchases.fortune + roundPurchases.escapes > serial) fail('The round allowance exceeds purchased receipts.');
  const readTicket = (raw: unknown, settled: boolean): LotteryTicket => {
    const row = object(raw, 'receipt');
    keys(row, ['id', 'product', 'retailerId', 'round', 'prizeId', 'revealed', ...(settled ? ['settlement', 'cash'] : [])], 'receipt');
    const product = typeof row.product === 'string' ? lotteryProduct(row.product) : undefined;
    const prize = typeof row.prizeId === 'string' ? lotteryPrize(row.prizeId) : undefined;
    if (!product || !prize || !product.prizes.some(outcome => outcome.prizeId === prize.id)) return fail('The lottery prize does not belong to its product.');
    const retailer = typeof row.retailerId === 'string' ? lotteryRetailer(row.retailerId) : undefined;
    if (!retailer) return fail('Unknown lottery retailer.');
    const ticket: LotteryTicket = {
      id: number(row.id, 'receipt identity', 1, serial, true), product: product.id, retailerId: retailer.id,
      round: number(row.round, 'receipt round', 0, round, true), prizeId: prize.id, revealed: boolean(row.revealed, 'revealed result'),
    };
    if (product.draw === 'round' && ticket.round === round && ticket.revealed) fail('An open holiday draw has a revealed result.');
    if (!settled && ticket.revealed && prize.kind === 'none') fail('A losing revealed receipt was not filed.');
    return ticket;
  };
  const tickets = array(source.tickets, 'pending receipts', LOTTERY_RECEIPT_LIMIT).map(row => readTicket(row, false));
  const history = array(source.history, 'recent results', LOTTERY_HISTORY_LIMIT).map(raw => {
    const ticket = readTicket(raw, true), row = object(raw, 'settlement'), prize = lotteryPrize(ticket.prizeId)!;
    const settlement = row.settlement as LotteryPrizeKind;
    if (!ticket.revealed || !['none', 'cash', 'supplies', 'vehicle', 'vacation'].includes(settlement)) fail('Invalid lottery settlement.');
    const cash = number(row.cash, 'cash award', 0, LOTTERY_CASH_LIMIT, true);
    if (prize.kind === 'vehicle') {
      if (settlement === 'cash' ? cash !== prize.duplicateCash : settlement !== 'vehicle' || cash !== 0)
        fail('The prize-car settlement is inconsistent.');
    } else if (settlement !== prize.kind || cash !== prize.cash) fail('The lottery settlement does not match its prize.');
    return { ...ticket, settlement, cash } satisfies LotteryReceipt;
  });
  const receipts = [...tickets, ...history];
  if (new Set(receipts.map(ticket => ticket.id)).size !== receipts.length) fail('Duplicate lottery receipt.');
  for (const product of LOTTERY_PRODUCTS) {
    const counts = new Map<number, number>();
    for (const ticket of receipts.filter(ticket => ticket.product === product.id))
      counts.set(ticket.round, (counts.get(ticket.round) ?? 0) + 1);
    // Claiming a long-held receipt can evict a newer purchase from bounded history.
    // The quota remains authoritative after those old settlements are filed.
    if ([...counts.values()].some(count => count > product.allowance)
      || (counts.get(round) ?? 0) > roundPurchases[product.id]) fail('Lottery receipts do not match their round allowance.');
  }
  const ownedCars: string[] = array(source.ownedCars, 'prize ownership', LOTTERY_PRIZE_CARS.length).map(raw => {
    const car = LOTTERY_PRIZE_CARS.find(car => car.id === raw);
    return car?.id ?? fail('Unknown lottery prize identity.');
  });
  if (new Set(ownedCars).size !== ownedCars.length || ownedCars.length > serial) fail('Duplicate or premature prize-car ownership.');
  const vehicles = array(source.vehicles, 'prize fleet', LOTTERY_PRIZE_CARS.length).map(raw => {
    const car = readVehicle(raw, world, 'Lottery prize car', 0);
    const definition = LOTTERY_PRIZE_CARS.find(prize => prize.id === car.id);
    if (!definition || !ownedCars.includes(car.id) || car.modelId !== definition.modelId || car.flight !== undefined)
      fail('The lottery car does not match its ownership record.');
    return car;
  });
  if (new Set(vehicles.map(car => car.id)).size !== vehicles.length) fail('Duplicate lottery street car.');
  for (const receipt of history) {
    const prize = lotteryPrize(receipt.prizeId)!;
    if (prize.kind === 'vehicle' && !ownedCars.includes(prize.vehicleId!)) fail('A prize-car receipt has no ownership record.');
  }
  const holiday = object(source.vacation, 'holiday record');
  keys(holiday, ['vouchers', 'visits', 'postcards', 'trip'], 'holiday');
  const vouchers = number(holiday.vouchers, 'holiday vouchers', 0, serial, true);
  const visits = number(holiday.visits, 'island visits', 0, serial, true);
  if (vouchers + visits > serial) fail('Holiday awards exceed purchased entries.');
  const postcards = array(holiday.postcards, 'postcards', VACATION_POSTCARDS.length).map(raw =>
    typeof raw === 'string' && VACATION_POSTCARDS.some(id => id === raw) ? raw : fail('Unknown island postcard.'));
  if (new Set(postcards).size !== postcards.length || postcards.length > 0 && visits === 0) fail('Invalid island postcard collection.');
  let trip: LotteryProgress['vacation']['trip'] = null;
  if (holiday.trip !== null) {
    const row = object(holiday.trip, 'island visit');
    keys(row, ['x', 'z', 'heading', 'refreshed', 'rested'], 'island visit');
    if (!visits) fail('An island visit has no redeemed holiday.');
    trip = { x: number(row.x, 'island X', -1_000, 1_000), z: number(row.z, 'island Z', -1_000, 1_000),
      heading: number(row.heading, 'island heading', -Math.PI * 2, Math.PI * 2),
      refreshed: boolean(row.refreshed, 'island refreshment'), rested: boolean(row.rested, 'island rest') };
    restoreIslandFooting(trip);
  }
  if (history.filter(ticket => ticket.settlement === 'vacation').length > vouchers + visits) fail('A holiday receipt has no voucher or visit.');
  const announced = boolean(source.announced, 'reopening notice');
  if (!paid.has('m06_pay') && (serial || round || roundElapsed || announced || vouchers || visits || ownedCars.length || receipts.length))
    fail('Lottery activity requires the completed Act I milestone.');
  return { version: 1, rng, serial, round, roundElapsed, roundPurchases, tickets, history, ownedCars, vehicles, announced,
    vacation: { vouchers, visits, postcards, trip } };
}
