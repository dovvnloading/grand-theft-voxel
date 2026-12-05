import {
  classifiedCarId, CLASSIFIED_FEES, CLASSIFIED_LIMITS, CLASSIFIED_MODELS, editionAt, freshClassifieds, sellerProfile, VISIT, WORLD_YEAR,
  type BuyerOffer, type ClassifiedListing, type ClassifiedsState, type ColumnKind, type ColumnNote, type HistoryFlag, type Lie,
  type ListingStatus, type PlayerAd, type Provenance, type SellerMemory, type WantedNotice,
} from '../classifieds';
import { FACTORY_PACKAGE_IDS, type FactoryPackage } from '../vehicle-trim';
import type { WorkshopState } from '../workshop';
import type { VehicleSnapshot } from './types';

/** Evening Register persistence. Missing state is a legacy checkpoint; explicit records are bounded and fail closed. */
type Fail = (message: string) => never;
type ReadVehicle = (value: unknown, label: string, minimumHealth: number) => VehicleSnapshot;
const HISTORY: readonly HistoryFlag[] = ['one-owner', 'service-book', 'garaged', 'accident', 'flood', 'fleet', 'clocked'];
const LIES: readonly Lie[] = ['clocked', 'owners', 'accident', 'flood', 'fleet', 'badge'];
const STATUSES: readonly ListingStatus[] = ['open', 'sold', 'bought', 'withdrawn', 'stolen', 'reported'];
const COLUMNS: readonly ColumnKind[] = ['thanks', 'regret', 'warning', 'stolen', 'notice', 'bell'];
const SIDES = ['front', 'left', 'right', 'rear'] as const;
const MODELS = new Set(CLASSIFIED_MODELS.map(model => model.id));

function object(value: unknown, label: string, fail: Fail): Record<string, unknown> {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return fail(`${label} must be an object.`);
  return value as Record<string, unknown>;
}
function keys(source: Record<string, unknown>, allowed: readonly string[], label: string, fail: Fail): void {
  if (Object.keys(source).some(key => !allowed.includes(key))) fail(`${label} has unknown fields.`);
}
function integer(value: unknown, low: number, high: number, label: string, fail: Fail): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < low || value > high) return fail(`${label} is out of range.`);
  return value;
}
function real(value: unknown, low: number, high: number, label: string, fail: Fail): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < low || value > high) return fail(`${label} is out of range.`);
  return value;
}
function flag(value: unknown, label: string, fail: Fail): boolean {
  if (typeof value !== 'boolean') return fail(`${label} must be true or false.`);
  return value;
}
function text(value: unknown, limit: number, label: string, fail: Fail): string {
  if (typeof value !== 'string' || value.length === 0 || value.length > limit) return fail(`${label} is invalid.`);
  return value;
}
function members<T extends string>(value: unknown, allowed: readonly T[], limit: number, label: string, fail: Fail): T[] {
  if (!Array.isArray(value) || value.length > limit || value.some(item => !allowed.includes(item as T)) || new Set(value).size !== value.length)
    return fail(`${label} is invalid.`);
  return [...value as T[]];
}
const pkg = (value: unknown, label: string, fail: Fail): FactoryPackage | null =>
  value === null ? null : FACTORY_PACKAGE_IDS.includes(value as FactoryPackage) ? value as FactoryPackage : fail(`${label} is unknown.`);
const model = (value: unknown, label: string, fail: Fail): string =>
  typeof value === 'string' && MODELS.has(value) ? value : fail(`${label} is not a road car Bell Auto can keep.`);
const seller = (value: unknown, countyOpen: boolean, label: string, fail: Fail): string => {
  const profile = typeof value === 'string' ? sellerProfile(value) : undefined;
  if (!profile) return fail(`${label} is unknown.`);
  if (profile.county && !countyOpen) fail(`${label} lives in Bellwether County, which is closed.`);
  return profile.id;
};
const MONEY = CLASSIFIED_LIMITS.price, COUNT = 1_000_000;

function readListing(value: unknown, state: Pick<ClassifiedsState, 'serial' | 'edition'>, countyOpen: boolean, readVehicle: ReadVehicle, fail: Fail): ClassifiedListing {
  const source = object(value, 'Classified listing', fail);
  keys(source, ['id', 'serial', 'seller', 'edition', 'runs', 'status', 'modelId', 'year', 'seed', 'clockedKm', 'owners', 'history', 'lies',
    'accidentSide', 'claimed', 'asking', 'floor', 'bottom', 'patience', 'found', 'confronted', 'exposed', 'held', 'car'], 'Classified listing', fail);
  const serial = integer(source.serial, 1, state.serial, 'Listing number', fail);
  if (source.id !== `ad-${serial}`) fail('A listing number does not match its advertisement.');
  const status = STATUSES.includes(source.status as ListingStatus) ? source.status as ListingStatus : fail('Unknown listing status.');
  const modelId = model(source.modelId, 'Listed car', fail);
  const seed = integer(source.seed, 0, 0xffffffff, 'Listed car identity', fail);
  const lies = members(source.lies, LIES, LIES.length, 'Seller claims', fail);
  const history = members(source.history, HISTORY, HISTORY.length, 'Listed car history', fail);
  const confronted = members(source.confronted, LIES, LIES.length, 'Confronted claims', fail);
  if (confronted.some(lie => !lies.includes(lie))) fail('A confronted claim was never made.');
  const sellerId = seller(source.seller, countyOpen, 'Listing seller', fail);
  if (lies.length && sellerProfile(sellerId)!.kind !== 'hustler') fail('Only a dishonest seller can misdescribe a car.');
  const accidentSide = source.accidentSide === null ? null : SIDES.includes(source.accidentSide as typeof SIDES[number])
    ? source.accidentSide as typeof SIDES[number] : fail('Unknown accident damage.');
  const asking = integer(source.asking, 25, MONEY, 'Asking price', fail);
  const floor = integer(source.floor, 25, MONEY, 'Seller floor', fail), bottom = integer(source.bottom, 25, MONEY, 'Seller bottom line', fail);
  if (bottom > floor || bottom > asking) fail('A seller’s prices are inconsistent.');
  const car = readVehicle(source.car, 'Classified car', 0);
  if (car.id !== classifiedCarId(seed) || car.modelId !== modelId || car.workshop || car.flight || car.marine)
    fail('A listed car does not match its advertisement.');
  return {
    id: `ad-${serial}`, serial, seller: sellerId,
    edition: integer(source.edition, 0, Math.max(0, state.edition), 'Listing edition', fail),
    runs: integer(source.runs, 1, 3, 'Listing run', fail), status, modelId,
    year: integer(source.year, WORLD_YEAR - 40, WORLD_YEAR - 1, 'Model year', fail), seed,
    clockedKm: integer(source.clockedKm, 0, 1_000_000, 'Wound-back distance', fail),
    owners: integer(source.owners, 1, 9, 'Previous keepers', fail), history, lies, accidentSide,
    claimed: pkg(source.claimed, 'Advertised trim', fail), asking, floor, bottom,
    patience: integer(source.patience, 0, 6, 'Seller patience', fail),
    found: integer(source.found, 0, 127, 'Inspection record', fail), confronted,
    exposed: flag(source.exposed, 'Exposed seller', fail), held: flag(source.held, 'Held listing', fail), car,
  };
}
function readOffer(value: unknown, offerSerial: number, time: number, fail: Fail): BuyerOffer {
  const source = object(value, 'Buyer offer', fail);
  keys(source, ['id', 'buyer', 'amount', 'collector', 'expires'], 'Buyer offer', fail);
  return { id: integer(source.id, 1, offerSerial, 'Offer number', fail), buyer: text(source.buyer, 80, 'Buyer', fail),
    amount: integer(source.amount, 25, MONEY, 'Offer amount', fail), collector: flag(source.collector, 'Collector offer', fail),
    expires: real(source.expires, 0, time + 641, 'Offer expiry', fail) };
}
function readAd(value: unknown, state: Pick<ClassifiedsState, 'edition' | 'offerSerial'>, time: number, fail: Fail): PlayerAd {
  const source = object(value, 'Your advertisement', fail);
  keys(source, ['carId', 'asking', 'edition', 'expires', 'offers', 'nextOffer', 'calls'], 'Your advertisement', fail);
  const carId = typeof source.carId === 'string' && /^personal-[1-9]\d{0,6}$/.test(source.carId) ? source.carId : fail('Your advertisement names an unknown car.');
  const asking = integer(source.asking, 25, MONEY, 'Your asking price', fail);
  if (asking % 25) fail('Your asking price is not in $25 steps.');
  const edition = integer(source.edition, -1, state.edition, 'Your advertisement edition', fail);
  const expires = integer(source.expires, edition + CLASSIFIED_FEES.adRuns, edition + CLASSIFIED_FEES.adRuns, 'Your advertisement run', fail);
  if (!Array.isArray(source.offers) || source.offers.length > CLASSIFIED_LIMITS.offers) fail('Too many buyers have called.');
  const offers = (source.offers as unknown[]).map(offer => readOffer(offer, state.offerSerial, time, fail));
  if (new Set(offers.map(offer => offer.id)).size !== offers.length) fail('A buyer offer is duplicated.');
  return { carId, asking, edition, expires, offers, nextOffer: real(source.nextOffer, 0, time + 400, 'Next buyer call', fail),
    calls: integer(source.calls, 0, COUNT, 'Buyer calls', fail) };
}
function readProvenance(value: unknown, state: Pick<ClassifiedsState, 'edition'>, fail: Fail): Provenance {
  const source = object(value, 'Car provenance', fail);
  keys(source, ['carId', 'modelId', 'year', 'seed', 'seller', 'paid', 'edition', 'owners', 'history', 'clockedKm', 'pkg', 'helped', 'revealed', 'lies'], 'Car provenance', fail);
  const carId = typeof source.carId === 'string' && /^personal-[1-9]\d{0,6}$/.test(source.carId) ? source.carId : fail('A provenance record names an unknown car.');
  const sellerId = typeof source.seller === 'string' && sellerProfile(source.seller) ? source.seller : fail('A provenance record names an unknown seller.');
  const lies = members(source.lies, LIES, LIES.length, 'Hidden faults', fail);
  if (lies.length && sellerProfile(sellerId)!.kind !== 'hustler') fail('Only a dishonest seller can hide faults.');
  return { carId, modelId: model(source.modelId, 'Provenance model', fail),
    year: integer(source.year, WORLD_YEAR - 40, WORLD_YEAR - 1, 'Provenance year', fail),
    seed: integer(source.seed, 0, 0xffffffff, 'Provenance identity', fail), seller: sellerId,
    paid: integer(source.paid, 25, MONEY, 'Price paid', fail), edition: integer(source.edition, 0, Math.max(0, state.edition), 'Purchase edition', fail),
    owners: integer(source.owners, 1, 9, 'Previous keepers', fail), history: members(source.history, HISTORY, HISTORY.length, 'Provenance history', fail),
    clockedKm: integer(source.clockedKm, 0, 1_000_000, 'Wound-back distance', fail), pkg: pkg(source.pkg, 'Factory trim', fail),
    helped: flag(source.helped, 'Fair price paid', fail), revealed: flag(source.revealed, 'Workshop inspection', fail), lies };
}
function readColumn(value: unknown, state: Pick<ClassifiedsState, 'edition'>, fail: Fail): ColumnNote {
  const source = object(value, 'Personal column notice', fail);
  keys(source, ['edition', 'kind', 'text', 'sign'], 'Personal column notice', fail);
  return { edition: integer(source.edition, -1, state.edition + 1, 'Notice edition', fail),
    kind: COLUMNS.includes(source.kind as ColumnKind) ? source.kind as ColumnKind : fail('Unknown notice kind.'),
    text: text(source.text, 480, 'Notice text', fail), sign: text(source.sign, 80, 'Notice signature', fail) };
}
function readSeller(value: unknown, state: Pick<ClassifiedsState, 'edition'>, fail: Fail): SellerMemory {
  const source = object(value, 'Seller memory', fail);
  keys(source, ['id', 'sold', 'helped', 'cheated', 'reported', 'stolen', 'bannedUntil'], 'Seller memory', fail);
  const id = typeof source.id === 'string' && sellerProfile(source.id) ? source.id : fail('Seller memory names an unknown seller.');
  return { id, sold: integer(source.sold, 0, COUNT, 'Cars sold', fail), helped: integer(source.helped, 0, COUNT, 'Fair sales', fail),
    cheated: integer(source.cheated, 0, COUNT, 'Bad sales', fail), reported: integer(source.reported, 0, COUNT, 'Reports', fail),
    stolen: integer(source.stolen, 0, COUNT, 'Thefts', fail), bannedUntil: integer(source.bannedUntil, -1, state.edition + 4, 'Council ban', fail) };
}
function readTrimKeys(value: unknown, limit: number, label: string, fail: Fail): string[] {
  if (!Array.isArray(value) || value.length > limit || new Set(value).size !== value.length) return fail(`${label} is invalid.`);
  for (const key of value) {
    const [modelId, trim, extra] = typeof key === 'string' ? key.split('|') : [];
    if (extra !== undefined || !MODELS.has(modelId ?? '') || !FACTORY_PACKAGE_IDS.includes(trim as FactoryPackage)) fail(`${label} is invalid.`);
  }
  return [...value as string[]];
}
function readModelIds(value: unknown, label: string, fail: Fail): string[] {
  if (!Array.isArray(value) || value.length > CLASSIFIED_LIMITS.models || value.some(id => typeof id !== 'string' || !MODELS.has(id)) || new Set(value).size !== value.length)
    return fail(`${label} is invalid.`);
  return [...value as string[]];
}
function readWanted(value: unknown, fail: Fail): WantedNotice | null {
  if (value === null) return null;
  const source = object(value, 'Wanted notice', fail);
  keys(source, ['modelId', 'pkg', 'premium', 'box'], 'Wanted notice', fail);
  return { modelId: model(source.modelId, 'Wanted car', fail), pkg: pkg(source.pkg, 'Wanted trim', fail),
    premium: real(source.premium, 0, 1, 'Wanted premium', fail), box: integer(source.box, 100, 499, 'Box number', fail) };
}

export interface ClassifiedsContext { time: number; missionComplete: boolean; countyOpen: boolean }
export function readClassifieds(value: unknown, context: ClassifiedsContext, readVehicle: ReadVehicle, fail: Fail): ClassifiedsState {
  if (value === undefined) return freshClassifieds();
  const source = object(value, 'Evening Register', fail);
  keys(source, ['version', 'serial', 'edition', 'revision', 'offerSerial', 'listings', 'tracked', 'ads', 'provenance', 'column', 'sellers',
    'register', 'ledger', 'wanted', 'market'], 'Evening Register', fail);
  if (source.version !== 1) fail('Unknown Evening Register version.');
  const serial = integer(source.serial, 0, CLASSIFIED_LIMITS.serial, 'Listing count', fail);
  const edition = integer(source.edition, -1, editionAt(context.time), 'Register edition', fail);
  const offerSerial = integer(source.offerSerial, 0, 1_000_000_000, 'Offer count', fail);
  const state = { serial, edition, offerSerial };
  if (!context.missionComplete && (serial || edition >= 0 || offerSerial)) fail('The classifieds open after the opening assignment.');
  if (!Array.isArray(source.listings) || source.listings.length > CLASSIFIED_LIMITS.page) fail('The classifieds page is too long.');
  const listings = (source.listings as unknown[]).map(listing => readListing(listing, state, context.countyOpen, readVehicle, fail));
  if (new Set(listings.map(listing => listing.id)).size !== listings.length || new Set(listings.map(listing => listing.car.id)).size !== listings.length)
    fail('A classified listing is duplicated.');
  if (listings.filter(listing => listing.status === 'open').length > CLASSIFIED_LIMITS.page) fail('Too many open listings.');
  const tracked = source.tracked === null ? null : listings.some(listing => listing.id === source.tracked && listing.status === 'open')
    ? source.tracked as string : fail('The circled advertisement is not on the page.');
  if (!Array.isArray(source.ads) || source.ads.length > CLASSIFIED_LIMITS.ads) fail('Too many of your own advertisements.');
  const ads = (source.ads as unknown[]).map(ad => readAd(ad, state, context.time, fail));
  if (new Set(ads.map(ad => ad.carId)).size !== ads.length) fail('A car is advertised twice.');
  if (!Array.isArray(source.provenance) || source.provenance.length > CLASSIFIED_LIMITS.provenance) fail('Too many provenance records.');
  const provenance = (source.provenance as unknown[]).map(entry => readProvenance(entry, state, fail));
  if (new Set(provenance.map(entry => entry.carId)).size !== provenance.length) fail('A car has two provenance records.');
  if (!Array.isArray(source.column) || source.column.length > CLASSIFIED_LIMITS.column) fail('The personal column is too long.');
  const column = (source.column as unknown[]).map(note => readColumn(note, state, fail));
  if (!Array.isArray(source.sellers) || source.sellers.length > CLASSIFIED_LIMITS.sellers) fail('Too many seller records.');
  const sellers = (source.sellers as unknown[]).map(entry => readSeller(entry, state, fail));
  if (new Set(sellers.map(entry => entry.id)).size !== sellers.length) fail('A seller record is duplicated.');
  const register = object(source.register, 'Register sightings', fail);
  keys(register, ['seen', 'owned', 'trims', 'ownedTrims'], 'Register sightings', fail);
  const ledger = object(source.ledger, 'Register ledger', fail);
  keys(ledger, ['bought', 'sold', 'spent', 'earned', 'helped', 'reported', 'traded'], 'Register ledger', fail);
  return {
    version: 1, serial, edition, revision: integer(source.revision, 0, 1_000_000_000, 'Register revision', fail), offerSerial,
    listings, tracked, ads, provenance, column, sellers,
    register: { seen: readModelIds(register.seen, 'Models seen', fail), owned: readModelIds(register.owned, 'Models owned', fail),
      trims: readTrimKeys(register.trims, CLASSIFIED_LIMITS.sightings, 'Factory trims seen', fail),
      ownedTrims: readTrimKeys(register.ownedTrims, CLASSIFIED_LIMITS.sightings, 'Factory trims owned', fail) },
    ledger: { bought: integer(ledger.bought, 0, COUNT, 'Cars bought', fail), sold: integer(ledger.sold, 0, COUNT, 'Cars sold', fail),
      spent: integer(ledger.spent, 0, 1e11, 'Money spent', fail), earned: integer(ledger.earned, 0, 1e11, 'Money earned', fail),
      helped: integer(ledger.helped, 0, COUNT, 'Fair prices paid', fail), reported: integer(ledger.reported, 0, COUNT, 'Sellers reported', fail),
      traded: integer(ledger.traded, 0, COUNT, 'Trade-ins', fail) },
    wanted: readWanted(source.wanted, fail),
    market: real(source.market, 0, context.time + VISIT.marketTick + 1, 'Market clock', fail),
  };
}

/** Ads and provenance belong to cars that are still in the collection; a listed car is never also a street vehicle. */
export function validateClassifiedsOwnership(c: ClassifiedsState, workshop: WorkshopState, identities: ReadonlyMap<string, VehicleSnapshot>,
  garaged: readonly VehicleSnapshot[], fail: Fail): void {
  const records = new Map(workshop.cars.map(record => [record.id, record]));
  for (const ad of c.ads) {
    const record = records.get(ad.carId);
    if (!record || record.status !== 'stored' || record.acquired === 'registered') fail('An advertised car is not a titled car in Bell Auto’s storage.');
  }
  for (const entry of c.provenance) {
    const record = records.get(entry.carId);
    if (!record || record.acquired !== 'classified' || record.vehicle.modelId !== entry.modelId || record.vehicle.workshop?.appearanceSeed !== entry.seed)
      fail('A provenance record does not match a car bought through the Register.');
  }
  const garagedIds = new Set(garaged.map(car => car.id));
  for (const listing of c.listings) {
    if (listing.status === 'stolen') continue;
    if (identities.has(listing.car.id) || garagedIds.has(listing.car.id)) fail('A car on the classifieds page also appears on the street.');
  }
}
