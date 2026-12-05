import {
  buyerOffer, cap, caughtLies, CLASSIFIED_FEES, CLASSIFIED_LIMITS, confront, createListing, dealerOffer, discovered, editionAt,
  INSPECTION_BIT, INSPECTION_LABEL, inspectionNotes, inspectionSpot, isClassifiedCar, listingPackage, listingValuation, money,
  paintName, reportReward, respondToOffer, sellerPlacement, sellerProfile, SELLERS, valuation, VISIT, wantedNotice, dashKm,
  type ClassifiedListing, type ClassifiedsState, type ColumnKind, type HistoryFlag, type InspectionPoint, type Lie,
  type Provenance, type SellerKind, type SellerMemory, type Valuation,
} from '../classifieds';
import { vehicleDefinition } from '../vehicle-catalog';
import { stableHash } from '../vehicle-paint';
import { factoryPackage, FACTORY_PACKAGES, streetRoller, streetTrim, type FactoryPackage } from '../vehicle-trim';
import { repairPrice, WORKSHOP_LIMITS, WORKSHOP_PARTS, type PersonalCar } from '../workshop';
import { createActor } from './actors';
import type { GameEvent, GameState, NpcState, Objective, Vec2, VehicleSnapshot, VehicleState, WorldDefinition } from './types';
import { creditCash } from './cash';

/** Inspection and test-drive progress. Transient: a test drive is never saved. */
export interface ClassifiedVisit {
  listingId: string;
  inspecting: { point: InspectionPoint; timer: number; at: Vec2 } | null;
  drive: { started: number; before: VehicleSnapshot; origin: Vec2; warned: number } | null;
  line: string;
  greeted: boolean;
}
export type ClassifiedsAction =
  | { kind: 'track'; id: string } | { kind: 'untrack' }
  | { kind: 'papers' | 'drive' | 'buy' | 'report'; id: string }
  | { kind: 'offer'; id: string; amount: number }
  | { kind: 'confront'; id: string; lie: Lie }
  | { kind: 'advertise'; carId: string; asking: number }
  | { kind: 'withdraw' | 'trade'; carId: string }
  | { kind: 'accept' | 'decline'; carId: string; offerId: number };
export interface ClassifiedsResult { ok: boolean; message: string; line?: string; cost?: number }
export interface ClassifiedsHooks {
  world: WorldDefinition;
  countyOpen: boolean;
  /** The opening assignment is complete and Bell Auto can hold a titled car. */
  unlocked: boolean;
  snapshot(car: VehicleState): VehicleSnapshot;
  /** Places a parked car only where the street is clear. Null leaves the world unchanged. */
  spawn(snapshot: VehicleSnapshot): VehicleState | null;
  remove(id: string): void;
  enter(car: VehicleState): boolean;
  walkable(point: Vec2): boolean;
  report(at: Vec2): void;
  emit(key: string, extra?: Partial<GameEvent>): void;
  canSave(): boolean;
  capture(): void;
  /** Registers the physical car in the Bell Auto collection; returns its new identity. */
  adopt(car: VehicleState): string | null;
  /** The player is indoors, abroad or otherwise away from the street. */
  away(): boolean;
}

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const facing = (from: Vec2, to: Vec2) => Math.atan2(to.x - from.x, -(to.z - from.z));
const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
const here = (s: GameState): Vec2 => s.vehicles.find(car => car.id === s.player.vehicleId) ?? s.player;
export const sellerPedId = (listing: Pick<ClassifiedListing, 'serial'>) => `classified-seller-${listing.serial}`;
const live = (s: GameState, listing: ClassifiedListing) => s.vehicles.find(car => car.id === listing.car.id);
const sellerPed = (s: GameState, listing: ClassifiedListing) => s.peds.find(ped => ped.id === sellerPedId(listing));
const modelName = (listing: Pick<ClassifiedListing, 'modelId'>) => vehicleDefinition(listing.modelId)?.name ?? 'car';
export const classifiedListing = (s: GameState, id: string | null | undefined) => id ? s.classifieds.listings.find(listing => listing.id === id) : undefined;
export const classifiedListingForCar = (s: GameState, carId: string) => s.classifieds.listings.find(listing => listing.car.id === carId);
const bump = (c: ClassifiedsState) => { c.revision = Math.min(1_000_000_000, c.revision + 1); };
function memory(c: ClassifiedsState, id: string): SellerMemory {
  let record = c.sellers.find(entry => entry.id === id);
  if (!record) { record = { id, sold: 0, helped: 0, cheated: 0, reported: 0, stolen: 0, bannedUntil: -1 }; c.sellers.push(record); }
  return record;
}
function column(c: ClassifiedsState, kind: ColumnKind, text: string, sign: string): void {
  c.column.unshift({ edition: c.edition + 1, kind, text, sign });
  c.column.length = Math.min(c.column.length, CLASSIFIED_LIMITS.column);
}
const remember = (list: string[], key: string, limit: number) => { if (!list.includes(key)) { list.push(key); if (list.length > limit) list.shift(); } };

// ─── Editions and the market ──────────────────────────────────────────────────────────────
function takenIds(s: GameState): Set<string> {
  return new Set([...s.vehicles.map(car => car.id), ...s.classifieds.listings.map(listing => listing.car.id),
    s.checkpoint?.vehicle?.id ?? '', s.safehouse.garage?.id ?? '']);
}
function printEdition(s: GameState, edition: number, h: ClassifiedsHooks): void {
  const c = s.classifieds;
  const driving = s.classifiedVisit?.drive ? s.classifiedVisit.listingId : null;
  // An ad you are standing beside, or driving, stays on the street until you leave it.
  c.listings = c.listings.filter(listing => {
    const present = !!live(s, listing) || listing.id === driving;
    if (listing.status === 'open') return present || edition <= listing.edition + listing.runs - 1;
    return present && listing.status !== 'stolen';
  });
  for (const listing of c.listings) listing.held = false;
  if (c.tracked && !c.listings.some(listing => listing.id === c.tracked && listing.status === 'open')) c.tracked = null;
  c.edition = edition;
  c.wanted = wantedNotice(edition);
  const taken = takenIds(s);
  const rng = streetRoller(stableHash(`edition|${edition}|${c.serial}`));
  const onPage = new Set(c.listings.map(listing => listing.seller));
  const counts: Record<SellerKind, number> = { keeper: 0, hustler: 0, hardup: 0 };
  for (const listing of c.listings) if (listing.status === 'open') counts[sellerProfile(listing.seller)!.kind]++;
  let open = c.listings.filter(listing => listing.status === 'open').length;
  for (let guard = 0; open < CLASSIFIED_LIMITS.listings && guard < 24 && c.listings.length < CLASSIFIED_LIMITS.page; guard++) {
    const eligible = SELLERS.filter(seller => !onPage.has(seller.id) && (!seller.county || h.countyOpen)
      && (c.sellers.find(entry => entry.id === seller.id)?.bannedUntil ?? -1) < edition);
    if (!eligible.length) break;
    const fewest = Math.min(...(['keeper', 'hustler', 'hardup'] as const).filter(kind => eligible.some(seller => seller.kind === kind)).map(kind => counts[kind]));
    const kinds = (['keeper', 'hustler', 'hardup'] as const).filter(kind => counts[kind] === fewest && eligible.some(seller => seller.kind === kind));
    const kind = kinds[Math.floor(rng() * kinds.length)];
    const choices = eligible.filter(seller => seller.kind === kind);
    const seller = choices[Math.floor(rng() * choices.length)];
    onPage.add(seller.id);
    if (c.serial >= CLASSIFIED_LIMITS.serial) break;
    const listing = createListing({ edition, serial: c.serial + 1, seller, taken, wanted: c.wanted });
    if (!listing) continue;
    c.serial++;
    taken.add(listing.car.id);
    c.listings.push(listing);
    counts[kind]++; open++;
    remember(c.register.seen, listing.modelId, CLASSIFIED_LIMITS.models);
    const pkg = listingPackage(listing);
    if (pkg) remember(c.register.trims, `${listing.modelId}|${pkg}`, CLASSIFIED_LIMITS.sightings);
  }
  // Your own ads run two editions; offers lapse with them.
  const lapsed = c.ads.filter(ad => ad.expires < edition);
  c.ads = c.ads.filter(ad => ad.expires >= edition);
  for (const ad of lapsed) {
    const record = s.workshop.cars.find(car => car.id === ad.carId);
    if (record) h.emit('classifieds_notice', { text: `Your ad for the ${vehicleDefinition(record.vehicle.modelId!)?.name ?? 'car'} has run its course. Advertise it again, or try a lower price.` });
  }
  c.column = c.column.filter(note => note.edition >= edition - 2);
  c.market = s.time + VISIT.marketTick;
  bump(c);
  h.emit('classifieds_edition', { value: edition, text: 'The Evening Register is out. Six private sellers in today’s motor classifieds.' });
}
export function ensureClassifieds(s: GameState, h: ClassifiedsHooks): void {
  const edition = editionAt(s.time);
  if (edition > s.classifieds.edition) printEdition(s, edition, h);
}

function stepMarket(s: GameState): void {
  const c = s.classifieds;
  if (s.time < c.market) return;
  const tick = Math.floor(s.time / VISIT.marketTick);
  c.market = s.time + VISIT.marketTick;
  for (const listing of c.listings) {
    if (listing.status !== 'open' || listing.held || c.tracked === listing.id || live(s, listing)) continue;
    const deal = listingValuation(listing).value / Math.max(1, listing.asking);
    const chance = clamp(.04 + (deal - .92) * .7, .02, .4);
    if (streetRoller(stableHash(`market|${listing.serial}|${tick}`))() < chance) { listing.status = 'sold'; bump(c); }
  }
}

// ─── Your cars ────────────────────────────────────────────────────────────────────────────
export const titled = (record: PersonalCar) => record.acquired !== 'registered';
/** The value of a car in your collection, from its provenance or Bell Auto's records. */
export function ownedValuation(s: GameState, record: PersonalCar, car: VehicleSnapshot = record.vehicle): Valuation {
  const provenance = s.classifieds.provenance.find(entry => entry.carId === record.id);
  const model = vehicleDefinition(car.modelId!)!;
  const seed = car.workshop?.appearanceSeed;
  const pkg = provenance ? provenance.pkg : seed === undefined ? null : factoryPackage(streetTrim(seed, model));
  const history: HistoryFlag[] = provenance ? [...provenance.history] : record.acquired === 'purchased' ? ['service-book', 'one-owner'] : [];
  return valuation({ modelId: model.id, year: provenance?.year ?? (record.acquired === 'purchased' ? 1993 : 1989),
    trueKm: dashKm(car) + (provenance?.clockedKm ?? 0), history, pkg, car });
}
/** Records follow the collection: a released car loses its provenance, and an ad needs the car in Bell Auto's storage. */
function prune(s: GameState, notify: (text: string) => void): void {
  const c = s.classifieds, records = new Map(s.workshop.cars.map(record => [record.id, record]));
  const before = c.provenance.length + c.ads.length;
  c.provenance = c.provenance.filter(entry => records.get(entry.carId)?.acquired === 'classified');
  for (const ad of c.ads) {
    const record = records.get(ad.carId);
    if (!record || record.status !== 'stored') notify(`Your ad has been pulled: the ${record ? vehicleDefinition(record.vehicle.modelId!)?.name ?? 'car' : 'car'} has left Bell Auto’s storage.`);
  }
  c.ads = c.ads.filter(ad => records.get(ad.carId)?.status === 'stored');
  if (before !== c.provenance.length + c.ads.length) bump(c);
}
function reconcile(s: GameState, h: ClassifiedsHooks): void {
  const c = s.classifieds, records = new Map(s.workshop.cars.map(record => [record.id, record]));
  prune(s, text => h.emit('classifieds_notice', { text }));
  // Tess Bell finds what the seller hid once the car is on a ramp.
  for (const entry of c.provenance) {
    const record = records.get(entry.carId);
    if (entry.revealed || record?.status !== 'stored') continue;
    entry.revealed = true; bump(c);
    if (!entry.lies.length) continue;
    const name = vehicleDefinition(entry.modelId)?.name ?? 'car';
    const found = entry.lies.map(lie => ({ clocked: `the odometer was wound back about ${Math.round(entry.clockedKm / 1000) * 1000} km`,
      owners: 'it had several owners and a dealer’s name in the log book', accident: 'it was rebuilt after a crash',
      flood: 'it has been under water', fleet: 'it is an ex-rental', badge: 'the trim badges are fakes' })[lie]);
    const text = `Tess Bell had your ${name} on the ramp: ${found.join('; ')}.`;
    column(c, 'bell', text, 'BELL AUTO');
    h.emit('classifieds_notice', { text });
  }
}
function stepAds(s: GameState, h: ClassifiedsHooks): void {
  const c = s.classifieds;
  for (const ad of c.ads) {
    const kept = ad.offers.filter(offer => offer.expires > s.time);
    if (kept.length !== ad.offers.length) { ad.offers = kept; bump(c); }
    if (s.time < ad.nextOffer) continue;
    const record = s.workshop.cars.find(car => car.id === ad.carId); if (!record) continue;
    const roll = streetRoller(stableHash(`call|${ad.carId}|${ad.calls}|${ad.edition}|${ad.asking}`));
    ad.calls++; ad.nextOffer = s.time + 150 + roll() * 210;
    const car = record.vehicle, model = vehicleDefinition(car.modelId!)!;
    const value = ownedValuation(s, record).value, pkg = c.provenance.find(entry => entry.carId === record.id)?.pkg
      ?? (car.workshop?.appearanceSeed === undefined ? null : factoryPackage(streetTrim(car.workshop.appearanceSeed, model)));
    const wanted = !!c.wanted && c.wanted.modelId === model.id && (c.wanted.pkg === null || c.wanted.pkg === pkg);
    const offer = buyerOffer(value, ad.asking, wanted, !!pkg, roll);
    if (!offer) {
      // A caller who balks at the price still rings, so an over-priced ad tells the seller why it is quiet.
      bump(c); h.emit('classifieds_notice', { ref: ad.carId, text: `A caller asked after your ${model.name}, then rang off at ${money(ad.asking)}.` });
      continue;
    }
    ad.offers.push({ id: ++c.offerSerial, ...offer, expires: s.time + 640 });
    if (ad.offers.length > CLASSIFIED_LIMITS.offers) ad.offers.shift();
    bump(c);
    h.emit('classifieds_offer', { ref: ad.carId, value: offer.amount,
      text: `${offer.buyer.charAt(0).toUpperCase()}${offer.buyer.slice(1)} rang about your ${model.name}: ${money(offer.amount)}${offer.collector ? '. A collector.' : '.'}` });
  }
}

// ─── Presence ─────────────────────────────────────────────────────────────────────────────
function placeCar(s: GameState, listing: ClassifiedListing, h: ClassifiedsHooks): VehicleState | null {
  const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!, place = sellerPlacement(seller, model);
  const ahead = { x: Math.sin(place.heading), z: -Math.cos(place.heading) };
  for (const shift of [0, 5, -5, 9, -9]) {
    const car = h.spawn({ ...structuredClone(listing.car), x: place.car.x + ahead.x * shift, z: place.car.z + ahead.z * shift, heading: place.heading });
    if (car) return car;
  }
  return null;
}
function withdraw(s: GameState, listing: ClassifiedListing, h: ClassifiedsHooks, text: string): void {
  listing.status = 'withdrawn';
  if (s.classifieds.tracked === listing.id) s.classifieds.tracked = null;
  if (s.classifiedVisit?.listingId === listing.id) s.classifiedVisit = undefined;
  bump(s.classifieds);
  h.emit('classifieds_notice', { text, ref: listing.id });
}
function stepPresence(s: GameState, h: ClassifiedsHooks): void {
  const c = s.classifieds, at = here(s), away = h.away();
  const visit = s.classifiedVisit;
  for (const listing of c.listings) {
    const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!, place = sellerPlacement(seller, model);
    const driving = visit?.drive && visit.listingId === listing.id;
    let car = live(s, listing), ped = sellerPed(s, listing);
    const distance = gap(at, place.car);
    if (listing.status !== 'open') {
      if (ped && ped.mode !== 'riding' && (distance > 45 || ped.health <= 0 && distance > 90)) s.peds = s.peds.filter(item => item !== ped);
      if (car && listing.status !== 'stolen' && distance > VISIT.despawn && car.driver === null) h.remove(car.id);
      continue;
    }
    if (driving) continue;
    // A recovery or reload can end a drive without a curb stop: the seller is back on the pavement.
    if (ped?.mode === 'riding') Object.assign(ped, { mode: 'waiting', vehicleId: null, ...place.seller, heading: place.facing,
      previous: { ...place.seller, heading: place.facing }, path: [], pathIndex: 0 });
    if (car) {
      if (car.health <= 0 || car.damage?.exploded) { withdraw(s, listing, h, `The ${model.name} is a write-off. ${seller.short} has withdrawn the ad.`); continue; }
      listing.car = { ...h.snapshot(car), x: place.car.x, z: place.car.z, heading: place.heading };
    }
    if (distance > VISIT.despawn || away) {
      if (car && car.driver === null) h.remove(car.id);
      if (ped && ped.mode !== 'riding') s.peds = s.peds.filter(item => item !== ped);
      continue;
    }
    if (distance > VISIT.spawn) continue;
    car ??= placeCar(s, listing, h) ?? undefined;
    if (!car) continue;
    if (!ped && h.walkable(place.seller)) {
      ped = createActor(sellerPedId(listing), 'incident-local', place.seller, place.facing);
      s.peds.push(ped);
    }
    if (!ped) continue;
    if (ped.health < 60 && ped.mode !== 'riding') {
      memory(c, seller.id).cheated++;
      withdraw(s, listing, h, `${seller.short} won’t sell to you now. The ad for the ${model.name} is withdrawn.`);
      continue;
    }
    if (ped.mode === 'waiting' && ped.health > 0) {
      const target = gap(s.player, ped) < 9 && !s.player.vehicleId ? facing(ped, s.player) : place.facing;
      ped.heading = Math.atan2(Math.sin(target), Math.cos(target));
    }
  }
  // A seller never outlives the ad that brought them.
  const serials = new Set(c.listings.map(listing => sellerPedId(listing)));
  if (s.peds.some(ped => ped.id.startsWith('classified-seller-') && !serials.has(ped.id)))
    s.peds = s.peds.filter(ped => !ped.id.startsWith('classified-seller-') || serials.has(ped.id));
}

// ─── Inspection ───────────────────────────────────────────────────────────────────────────
const SIDE_POINTS: readonly InspectionPoint[] = ['front', 'left', 'right', 'rear', 'cabin'];
interface Present { listing: ClassifiedListing; car: VehicleState; ped?: NpcState }
function nearestPresent(s: GameState, range = 14): Present | null {
  let best: Present | null = null, bestGap = range;
  for (const listing of s.classifieds.listings) {
    if (listing.status !== 'open') continue;
    const car = live(s, listing); if (!car || car.driver !== null) continue;
    const distance = gap(s.player, car);
    if (distance < bestGap) { bestGap = distance; best = { listing, car, ped: sellerPed(s, listing) }; }
  }
  return best;
}
function nearbyPoint(s: GameState, present: Present): { point: InspectionPoint; at: Vec2 } | null {
  const model = vehicleDefinition(present.listing.modelId)!;
  let best: { point: InspectionPoint; at: Vec2 } | null = null, bestGap: number = VISIT.inspect;
  for (const point of SIDE_POINTS) {
    if (discovered(present.listing, point)) continue;
    const at = inspectionSpot(present.car, model, point)!, distance = gap(s.player, at);
    if (distance < bestGap) { bestGap = distance; best = { point, at }; }
  }
  return best;
}
/** Inspection markers for the renderer: the five walk-around points of the car beside you. */
export function classifiedInspectionMarkers(s: GameState): { at: Vec2; done: boolean; active: boolean }[] {
  if (s.player.vehicleId) return [];
  const present = nearestPresent(s, 16); if (!present) return [];
  const model = vehicleDefinition(present.listing.modelId)!, active = s.classifiedVisit?.inspecting?.point;
  return SIDE_POINTS.map(point => ({ at: inspectionSpot(present.car, model, point)!, done: discovered(present.listing, point), active: point === active }));
}
function visitFor(s: GameState, listing: ClassifiedListing): ClassifiedVisit {
  if (s.classifiedVisit?.listingId !== listing.id) s.classifiedVisit = { listingId: listing.id, inspecting: null, drive: null, line: '', greeted: false };
  return s.classifiedVisit!;
}
function stepInspection(s: GameState, visit: ClassifiedVisit, dt: number, h: ClassifiedsHooks): void {
  const inspecting = visit.inspecting!, listing = classifiedListing(s, visit.listingId);
  if (!listing || listing.status !== 'open' || s.player.vehicleId || gap(s.player, inspecting.at) > VISIT.inspect + .8) {
    visit.inspecting = null;
    if (listing?.status === 'open' && !s.player.vehicleId) h.emit('classifieds_inspect', { text: 'Inspection interrupted. Stand at the marked point to look again.' });
    return;
  }
  inspecting.timer -= dt;
  if (inspecting.timer > 0) return;
  listing.found |= INSPECTION_BIT[inspecting.point];
  const notes = inspectionNotes(listing, inspecting.point);
  visit.inspecting = null; bump(s.classifieds);
  h.emit('classifieds_note', { ref: listing.id, speaker: INSPECTION_LABEL[inspecting.point], value: notes.some(note => note.tone === 'lie') ? 3 : notes.some(note => note.tone === 'fault') ? 2 : notes.some(note => note.tone === 'wear') ? 1 : 0,
    text: notes.map(note => note.text).join(' ') });
}

/** What E does beside an advertised car: the nearer of a waiting seller and an unread walk-around mark. */
function visitTarget(s: GameState, present: Present): { point: InspectionPoint; at: Vec2 } | 'talk' | null {
  const ped = present.ped, point = nearbyPoint(s, present);
  const talk = ped && ped.health > 0 && ped.mode === 'waiting' ? gap(s.player, ped) : Infinity;
  if (point && gap(s.player, point.at) < talk) return point;
  return talk <= VISIT.talk ? 'talk' : null;
}
export function classifiedsPrompt(s: GameState): string | null {
  if (s.player.vehicleId || s.classifiedVisit?.drive) return null;
  const inspecting = s.classifiedVisit?.inspecting;
  if (inspecting) return `Looking over ${INSPECTION_LABEL[inspecting.point]}…`;
  const present = nearestPresent(s); if (!present) return null;
  const seller = sellerProfile(present.listing.seller)!, target = visitTarget(s, present);
  if (target === 'talk') return `Talk to ${seller.short} about the ${modelName(present.listing)}`;
  return target ? `Inspect ${INSPECTION_LABEL[target.point]}` : null;
}
export function classifiedsInteract(s: GameState, h: ClassifiedsHooks): boolean {
  if (s.player.vehicleId || s.classifiedVisit?.drive) return false;
  if (s.classifiedVisit?.inspecting) return true;
  const present = nearestPresent(s); if (!present) return false;
  const seller = sellerProfile(present.listing.seller)!, target = visitTarget(s, present);
  if (target === 'talk') {
    const visit = visitFor(s, present.listing);
    if (!visit.greeted) { visit.line = seller.greeting; visit.greeted = true; }
    h.emit('classifieds_visit', { ref: present.listing.id });
    return true;
  }
  if (!target) return false;
  visitFor(s, present.listing).inspecting = { point: target.point, timer: VISIT.inspectTime, at: target.at };
  h.emit('classifieds_inspect', { ref: present.listing.id, text: `Looking over ${INSPECTION_LABEL[target.point]}…` });
  return true;
}

// ─── Test drive ───────────────────────────────────────────────────────────────────────────
function curbOf(listing: ClassifiedListing) {
  const seller = sellerProfile(listing.seller)!;
  return sellerPlacement(seller, vehicleDefinition(listing.modelId)!);
}
function chargeDamage(s: GameState, listing: ClassifiedListing, before: VehicleSnapshot, after: VehicleSnapshot): { owed: number; paid: number } {
  const owed = Math.max(0, repairPrice(after) - repairPrice(before));
  const paid = Math.min(owed, Math.max(0, s.player.cash));
  s.player.cash -= paid;
  if (paid < owed) listing.patience = 0;
  return { owed, paid };
}
function steal(s: GameState, listing: ClassifiedListing, h: ClassifiedsHooks, car: VehicleState, text: string, testDrive = true): void {
  const c = s.classifieds, seller = sellerProfile(listing.seller)!;
  listing.status = 'stolen';
  if (c.tracked === listing.id) c.tracked = null;
  const ped = sellerPed(s, listing);
  if (ped) s.peds = s.peds.filter(item => item !== ped);
  if (s.classifiedVisit?.listingId === listing.id) s.classifiedVisit = undefined;
  memory(c, seller.id).stolen++;
  const model = vehicleDefinition(listing.modelId)!;
  column(c, 'stolen', `STOLEN ${testDrive ? 'during a test drive' : 'from the kerb'} at ${seller.address}, ${seller.district}: a ${listing.year} ${model.name}, ${paintName(listing.car.color)}. Anyone with information, please call the Harbor Precinct.`, seller.name.toUpperCase());
  bump(c);
  h.report(car);
  h.emit('classifieds_stolen', { ref: listing.id, text });
}
function stepDrive(s: GameState, visit: ClassifiedVisit, h: ClassifiedsHooks): void {
  const drive = visit.drive!, listing = classifiedListing(s, visit.listingId);
  const car = listing && live(s, listing);
  if (!listing || !car || listing.status !== 'open') { visit.drive = null; return; }
  const seller = sellerProfile(listing.seller)!, ped = sellerPed(s, listing), model = vehicleDefinition(listing.modelId)!;
  if (ped) { ped.x = car.x; ped.z = car.z; ped.previous = { x: car.x, z: car.z, heading: car.heading }; ped.heading = car.heading; }
  if (car.health <= 0 || car.damage?.exploded) {
    const value = Math.min(Math.max(0, s.player.cash), listing.asking);
    s.player.cash -= value;
    if (ped) s.peds = s.peds.filter(item => item !== ped);
    visit.drive = null;
    memory(s.classifieds, seller.id).cheated++;
    withdraw(s, listing, h, `You wrote off ${seller.short}’s ${model.name}. ${seller.short} takes ${money(value)} for it and walks off to find a phone.`);
    return;
  }
  if (s.player.vehicleId !== car.id) return;
  const elapsed = s.time - drive.started, away = gap(car, drive.origin);
  const late = elapsed > VISIT.driveTime || away > VISIT.leash;
  if (drive.warned === 0 && (elapsed > VISIT.driveTime - 30 || away > VISIT.leash * .78)) {
    drive.warned = 1;
    h.emit('classifieds_line', { speaker: seller.short, text: seller.kind === 'hustler' ? 'Easy. Turn it round, this isn’t a holiday.' : 'I think we should head back now.' });
  } else if (drive.warned === 1 && late) {
    drive.warned = 2;
    h.emit('classifieds_line', { speaker: seller.short, text: seller.kind === 'hustler' ? 'Turn round NOW, or I’m calling it in.' : 'Please take me back. Now. Or I’ll have to call the police.' });
  } else if (drive.warned === 2 && (elapsed > VISIT.driveTime + 25 || away > VISIT.leash + 90)) {
    steal(s, listing, h, car, `${seller.short} jumps out at the lights and runs for a phone. The ${model.name} is reported stolen.`);
  }
}
/** A car still on a seller's page, as opposed to one the player has stolen. */
export const listedCar = (s: GameState, id: string) => isClassifiedCar(id) && s.classifieds.listings.some(listing => listing.car.id === id && listing.status !== 'stolen');
/** The seller holds the keys while they stand by the car. */
export function classifiedKeysPrompt(s: GameState, car: VehicleState): string | null {
  const listing = isClassifiedCar(car.id) ? s.classifieds.listings.find(entry => entry.car.id === car.id && entry.status !== 'stolen') : undefined;
  if (!listing || s.classifiedVisit?.drive) return null;
  const seller = sellerProfile(listing.seller)!, ped = sellerPed(s, listing);
  if (!ped || ped.health <= 0) return null;
  return listing.status === 'open' ? `${seller.short} has the keys · talk to ${seller.short} first` : `${modelName(listing)} · no longer for sale`;
}
export function classifiedEntryBlocked(s: GameState, car: VehicleState, h: ClassifiedsHooks): string | null {
  if (!isClassifiedCar(car.id)) return null;
  const listing = s.classifieds.listings.find(entry => entry.car.id === car.id && entry.status !== 'stolen'); if (!listing) return null;
  if (listing.status === 'open' && s.classifiedVisit?.drive && s.classifiedVisit.listingId === listing.id) return null;
  const seller = sellerProfile(listing.seller)!, ped = sellerPed(s, listing);
  if (ped && ped.health > 0) return listing.status === 'open' ? `${seller.short} has the keys. Ask for a test drive first.` : `${seller.short} has the keys, and the ${modelName(listing)} is no longer for sale.`;
  steal(s, listing, h, car, `Nobody was watching the ${modelName(listing)}. It will be reported stolen.`, false);
  return null;
}
/** Refresh every listing car's record from the street, and the ledger from the collection, before a checkpoint. */
export function syncClassifieds(s: GameState, snapshot: ClassifiedsHooks['snapshot'], notify: (text: string) => void): void {
  prune(s, notify);
  for (const listing of s.classifieds.listings) {
    if (listing.status !== 'open' || s.classifiedVisit?.drive && s.classifiedVisit.listingId === listing.id) continue;
    const car = live(s, listing); if (!car || car.driver !== null) continue;
    const place = curbOf(listing);
    listing.car = { ...snapshot(car), x: place.car.x, z: place.car.z, heading: place.heading };
  }
}
/** After the player steps out. Returns true when a test drive ended here. */
export function classifiedsExit(s: GameState, car: VehicleState, h: ClassifiedsHooks): boolean {
  const visit = s.classifiedVisit, listing = visit?.drive ? classifiedListing(s, visit.listingId) : undefined;
  if (!visit?.drive || !listing || listing.car.id !== car.id) return false;
  const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!, place = curbOf(listing);
  const before = visit.drive.before, after = h.snapshot(car);
  const atCurb = gap(car, place.car) <= VISIT.curb;
  visit.drive = null;
  listing.found |= INSPECTION_BIT.drive;
  const charge = chargeDamage(s, listing, before, after);
  const ped = sellerPed(s, listing);
  if (ped) Object.assign(ped, { mode: 'waiting', vehicleId: null, ...place.seller, heading: place.facing,
    previous: { ...place.seller, heading: place.facing }, path: [], pathIndex: 0 });
  let line: string;
  if (atCurb) {
    line = charge.owed ? `${seller.short} walks round the ${model.name} twice. “That’s ${money(charge.owed)} of new damage.”${charge.paid < charge.owed ? ` You can only cover ${money(charge.paid)}. The price is now firm.` : ''}`
      : seller.kind === 'hustler' ? '“Drives like a dream, right? Right.”' : '“Well? What did you think?”';
  } else {
    // Left elsewhere: the seller drives it home and is not amused.
    h.remove(car.id);
    listing.car = { ...after, x: place.car.x, z: place.car.z, heading: place.heading };
    listing.patience = Math.max(0, listing.patience - 2);
    line = `${seller.short} takes the wheel and drives it back to ${seller.address} without a word.${charge.owed ? ` ${money(charge.paid)} for the damage.` : ''}`;
  }
  visit.line = line; bump(s.classifieds);
  h.emit('classifieds_drive_end', { ref: listing.id, text: line, value: atCurb ? 1 : 0 });
  if (h.canSave()) h.capture();
  return true;
}

// ─── Commands ─────────────────────────────────────────────────────────────────────────────
const fail = (message: string): ClassifiedsResult => ({ ok: false, message });
/** Whether the player is standing with the seller at the car, for the visit sheet. */
export function classifiedPresence(s: GameState, id: string): { atCar: boolean; reason: string } {
  const listing = classifiedListing(s, id); if (!listing) return { atCar: false, reason: 'That ad is no longer in the paper.' };
  const presence = atTheCar(s, listing);
  return typeof presence === 'string' ? { atCar: false, reason: presence } : { atCar: true, reason: '' };
}
function atTheCar(s: GameState, listing: ClassifiedListing): { car: VehicleState; ped: NpcState } | string {
  const seller = sellerProfile(listing.seller)!;
  if (listing.status !== 'open') return 'This car is no longer for sale.';
  const car = live(s, listing), ped = sellerPed(s, listing);
  if (!car || !ped || ped.health <= 0 || gap(s.player, ped) > 7 || s.player.vehicleId) return `Meet ${seller.short} at the car to do that.`;
  if (s.classifiedVisit?.drive) return 'Finish the test drive first.';
  return { car, ped };
}
function purchaseReason(s: GameState, listing: ClassifiedListing, price: number, h: ClassifiedsHooks): string | null {
  const seller = sellerProfile(listing.seller)!;
  if (!h.unlocked) return 'Finish the opening job before buying a car.';
  if (s.wanted.phase !== 'clear') return `${seller.short} won’t do a deal with the police out looking for you.`;
  if (!h.canSave()) return 'Finish the current job before buying a car.';
  if (!Number.isSafeInteger(s.player.cash) || s.player.cash < price) return `You need ${money(price - Math.max(0, s.player.cash))} more. ${seller.short} wants cash.`;
  if (s.workshop.cars.length >= s.workshop.slots) return 'Your Bell Auto collection is full. Reserve another bay at Bell Auto before buying.';
  if (s.workshop.serial >= WORKSHOP_LIMITS.maxSerial) return 'Bell Auto cannot register another car.';
  return null;
}
function purchase(s: GameState, listing: ClassifiedListing, price: number, h: ClassifiedsHooks): ClassifiedsResult {
  const presence = atTheCar(s, listing); if (typeof presence === 'string') return fail(presence);
  const reason = purchaseReason(s, listing, price, h);
  const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!, c = s.classifieds;
  if (reason) return { ok: false, message: listing.asking === price ? `${seller.short} will sell at ${money(price)}. ${reason}` : reason };
  const car = presence.car;
  listing.car = { ...h.snapshot(car) };
  const truth = listingValuation(listing), value = truth.value, pkg = listingPackage(listing);
  const hidden = listing.lies.filter(lie => !caughtLies(listing).includes(lie));
  const id = h.adopt(car); if (!id) return fail('Bell Auto cannot register another car right now.');
  s.player.cash -= price;
  listing.status = 'bought';
  if (c.tracked === listing.id) c.tracked = null;
  const helped = seller.kind === 'hardup' && price >= value * .95, cheated = seller.kind === 'hardup' && price <= value * .7;
  const record = memory(c, seller.id); record.sold++;
  let gift = '';
  if (helped) {
    record.helped++; c.ledger.helped++;
    const part = WORKSHOP_PARTS.find(item => item.id === seller.gift);
    if (part && car.workshop && !car.workshop.owned.includes(part.id)) {
      car.workshop.owned.push(part.id);
      const owned = s.workshop.cars.find(entry => entry.id === id); if (owned) owned.vehicle = h.snapshot(car);
      gift = ` ${seller.short} presses a box into your hands: a ${part.name.toLowerCase()} for it, never fitted. Bell Auto will fit it free.`;
    }
    column(c, 'thanks', `To the person who paid a fair price for my ${model.name}: you will never know what it meant. Thank you.`, `${seller.name.split(' ').map(word => word[0]).join('.')}., ${seller.district}`);
  } else if (cheated) {
    record.cheated++;
    column(c, 'regret', `To whoever bought my ${model.name} for ${money(price)}: I hope it was worth it to you.`, `${seller.name.split(' ').map(word => word[0]).join('.')}., ${seller.district}`);
  }
  const provenance: Provenance = { carId: id, modelId: model.id, year: listing.year, seed: listing.seed, seller: seller.id, paid: price,
    edition: c.edition, owners: listing.owners, history: [...listing.history], clockedKm: listing.clockedKm, pkg, helped,
    revealed: false, lies: hidden };
  c.provenance.push(provenance);
  if (c.provenance.length > CLASSIFIED_LIMITS.provenance) c.provenance.shift();
  c.ledger.bought++; c.ledger.spent += price;
  remember(c.register.owned, model.id, CLASSIFIED_LIMITS.models);
  if (pkg) remember(c.register.ownedTrims, `${model.id}|${pkg}`, CLASSIFIED_LIMITS.sightings);
  const ped = presence.ped;
  ped.heading = facing(ped, s.player);
  s.classifiedVisit = undefined;
  bump(c);
  const line = seller.kind === 'hustler' ? '“Pleasure. No returns, no refunds, no phone number.”'
    : seller.kind === 'keeper' ? '“Look after it. It’s looked after me.”' : helped ? '“Thank you. Really. Thank you.”' : '“...Thank you.”';
  const message = `The ${listing.year} ${model.name} is yours for ${money(price)}. It is registered to your Bell Auto collection.${gift}`;
  h.capture();
  h.emit('classifieds_bought', { ref: id, value: price, text: message });
  return { ok: true, message, line, cost: price };
}
function sellRecord(s: GameState, record: PersonalCar, amount: number): void {
  s.workshop.cars.splice(s.workshop.cars.indexOf(record), 1);
  s.workshop.revision = Math.min(1_000_000_000, s.workshop.revision + 1);
  creditCash(s, amount);
  const c = s.classifieds;
  c.ads = c.ads.filter(ad => ad.carId !== record.id);
  c.provenance = c.provenance.filter(entry => entry.carId !== record.id);
  c.ledger.sold++; c.ledger.earned += amount;
}
export function classifiedsCommand(s: GameState, action: ClassifiedsAction, h: ClassifiedsHooks): ClassifiedsResult {
  const c = s.classifieds;
  ensureClassifieds(s, h);
  if (action.kind === 'untrack') {
    const listing = classifiedListing(s, c.tracked); if (listing) listing.held = false;
    c.tracked = null; bump(c); return { ok: true, message: 'Ad un-circled.' };
  }
  if ('id' in action) {
    const listing = classifiedListing(s, action.id); if (!listing) return fail('That ad is no longer in the paper.');
    const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!;
    if (action.kind === 'track') {
      if (listing.status !== 'open') return fail('That car has already gone.');
      if (seller.county && !h.countyOpen) return fail('The county is closed to you for now.');
      for (const other of c.listings) other.held = false;
      c.tracked = listing.id; listing.held = true; bump(c);
      return { ok: true, message: `You ring ${seller.name}. The ${model.name} will be held for you until tomorrow evening’s paper. ${cap(seller.address)}, ${seller.district}.` };
    }
    const presence = atTheCar(s, listing); if (typeof presence === 'string') return fail(presence);
    const visit = visitFor(s, listing);
    if (action.kind === 'papers') {
      if (discovered(listing, 'papers')) return fail('You have already read the papers.');
      listing.found |= INSPECTION_BIT.papers; bump(c);
      const notes = inspectionNotes(listing, 'papers');
      visit.line = seller.kind === 'hustler' ? '“Papers? Course. Somewhere in here...”' : seller.kind === 'keeper' ? '“Everything’s in the folder, in order.”' : '“It’s all in the envelope. Sorry, the coffee ring is mine.”';
      return { ok: true, message: notes.map(note => note.text).join(' '), line: visit.line };
    }
    if (action.kind === 'drive') {
      if (discovered(listing, 'drive')) return fail(`${seller.short} has already let you drive it once.`);
      if (s.wanted.phase !== 'clear') return fail(`${seller.short} isn’t getting in a car with the police out looking for you.`);
      if (!h.canSave()) return fail('Finish the current job before a test drive.');
      const car = presence.car;
      if (car.health <= 0 || car.damage?.burning) return fail('The car is in no state to drive.');
      visit.drive = { started: s.time, before: h.snapshot(car), origin: { x: car.x, z: car.z }, warned: 0 };
      visit.inspecting = null;
      if (!h.enter(car)) { visit.drive = null; return fail('You can’t get to the driver’s door from here.'); }
      Object.assign(presence.ped, { mode: 'riding', vehicleId: car.id, x: car.x, z: car.z, path: [], pathIndex: 0 });
      visit.line = seller.kind === 'hustler' ? '“Go on then. Gently.”' : '“Off you go. I’ll sit in.”';
      bump(c);
      const minutes = Math.floor(VISIT.driveTime / 60), seconds = String(VISIT.driveTime % 60).padStart(2, '0');
      h.emit('classifieds_drive', { ref: listing.id, text: `Test drive · ${seller.short} rides along. Feel how it drives, then park back at the curb and step out within ${minutes}:${seconds}.` });
      return { ok: true, message: 'Test drive started.', line: visit.line };
    }
    if (action.kind === 'offer') {
      if (!Number.isSafeInteger(action.amount) || action.amount < 25 || action.amount > CLASSIFIED_LIMITS.price || action.amount % 25)
        return fail('Offers are made in $25 steps.');
      const response = respondToOffer(listing, action.amount);
      listing.patience = response.patience; visit.line = `“${response.line}”`;
      if (response.outcome === 'accept') {
        listing.asking = response.price; bump(c);
        const bought = purchase(s, listing, response.price, h);
        return bought.ok ? bought : { ok: false, message: bought.message, line: visit.line };
      }
      listing.asking = response.asking; bump(c);
      return { ok: true, message: response.outcome === 'counter' ? `${seller.short} counters at ${money(response.asking)}.`
        : response.outcome === 'final' ? `${seller.short} won’t haggle any more. ${money(listing.asking)} or nothing.` : `${seller.short} turns your offer down.`, line: visit.line };
    }
    if (action.kind === 'confront') {
      if (seller.kind !== 'hustler' || !caughtLies(listing).includes(action.lie) || listing.confronted.includes(action.lie)) return fail('You have nothing new to put to the seller.');
      const response = confront(listing, action.lie);
      listing.confronted.push(action.lie);
      listing.asking = response.asking; listing.exposed = response.exposed; listing.patience = response.patience;
      visit.line = `“${response.line}”`; bump(c);
      return { ok: true, message: response.exposed ? `${seller.short} has been caught out and wants the car gone.` : `${seller.short} drops the price to ${money(listing.asking)}.`, line: visit.line };
    }
    if (action.kind === 'report') {
      const caught = caughtLies(listing);
      if (seller.kind !== 'hustler' || !caught.length) return fail('You have no evidence against this seller.');
      const reward = reportReward(listing);
      creditCash(s, reward);
      listing.status = 'reported';
      if (c.tracked === listing.id) c.tracked = null;
      const record = memory(c, seller.id); record.reported++; record.bannedUntil = c.edition + 4;
      c.ledger.reported++;
      column(c, 'warning', `MOTOR TRADES COUNCIL: Buyers are warned about a private seller going by “${seller.short}” in ${seller.district}, offering cars with ${caught.map(lie => ({ clocked: 'wound-back odometers', owners: 'false ownership claims', accident: 'concealed crash repairs', flood: 'flood damage', fleet: 'undisclosed rental histories', badge: 'counterfeit trim badges' })[lie]).join(', ')}.`, 'MOTOR TRADES COUNCIL');
      s.classifiedVisit = undefined; bump(c);
      h.capture();
      return { ok: true, message: `You call the Motor Trades Council. ${seller.short} is struck off the classifieds, and the Council pays ${money(reward)} for the evidence.`, line: '“You what? You can’t— Fine. FINE.”', cost: -reward };
    }
    if (action.kind === 'buy') return purchase(s, listing, listing.asking, h);
    return fail('Unknown classifieds action.');
  }
  // Your own cars.
  const record = s.workshop.cars.find(car => car.id === action.carId);
  if (!record) return fail('That car is no longer in your collection.');
  const model = vehicleDefinition(record.vehicle.modelId!)!;
  if (action.kind === 'withdraw') {
    const before = c.ads.length; c.ads = c.ads.filter(ad => ad.carId !== record.id);
    if (before === c.ads.length) return fail('That car is not advertised.');
    bump(c); return { ok: true, message: `Your ad for the ${model.name} is withdrawn.` };
  }
  if (action.kind === 'decline') {
    const ad = c.ads.find(entry => entry.carId === record.id); if (!ad) return fail('That car is not advertised.');
    ad.offers = ad.offers.filter(offer => offer.id !== action.offerId); bump(c);
    return { ok: true, message: 'Offer declined.' };
  }
  if (!h.unlocked) return fail('Finish the opening job first.');
  if (!titled(record)) return fail(`The ${model.name} has a Bell Auto registration slip, not a log book. Only cars bought from Bell Auto or the Register can be sold on.`);
  if (record.status !== 'stored') return fail(`Store the ${model.name} at Bell Auto first. Buyers collect from Tess.`);
  if (!h.canSave()) return fail('Finish the current job first.');
  if (action.kind === 'advertise') {
    if (c.ads.some(ad => ad.carId === record.id)) return fail('That car is already advertised.');
    if (c.ads.length >= CLASSIFIED_LIMITS.ads) return fail(`You can run ${CLASSIFIED_LIMITS.ads} ads at once.`);
    if (!Number.isSafeInteger(action.asking) || action.asking < 25 || action.asking > CLASSIFIED_LIMITS.price || action.asking % 25) return fail('Set an asking price in $25 steps.');
    if (s.player.cash < CLASSIFIED_FEES.ad) return fail(`An ad costs ${money(CLASSIFIED_FEES.ad)}.`);
    s.player.cash -= CLASSIFIED_FEES.ad; c.ledger.spent += CLASSIFIED_FEES.ad;
    c.ads.push({ carId: record.id, asking: action.asking, edition: c.edition, expires: c.edition + CLASSIFIED_FEES.adRuns, offers: [], nextOffer: s.time + 75, calls: 0 });
    bump(c); h.capture();
    return { ok: true, message: `Your ad for the ${model.name} at ${money(action.asking)} runs in the next two editions. ${money(CLASSIFIED_FEES.ad)} paid. Buyers will ring.`, cost: CLASSIFIED_FEES.ad };
  }
  if (action.kind === 'accept') {
    const ad = c.ads.find(entry => entry.carId === record.id), offer = ad?.offers.find(entry => entry.id === action.offerId);
    if (!ad || !offer || offer.expires <= s.time) return fail('That offer has lapsed.');
    const paid = c.provenance.find(entry => entry.carId === record.id)?.paid;
    sellRecord(s, record, offer.amount); bump(c); h.capture();
    return { ok: true, message: `Sold to ${offer.buyer} for ${money(offer.amount)}.${paid !== undefined ? ` You paid ${money(paid)}: ${offer.amount >= paid ? 'a profit of ' + money(offer.amount - paid) : 'a loss of ' + money(paid - offer.amount)}.` : ''}`, cost: -offer.amount };
  }
  if (action.kind === 'trade') {
    const amount = dealerOffer(ownedValuation(s, record).value), paid = c.provenance.find(entry => entry.carId === record.id)?.paid;
    sellRecord(s, record, amount); c.ledger.traded++; bump(c); h.capture();
    return { ok: true, message: `Tess Bell takes the ${model.name} in trade for ${money(amount)}, cash.${paid !== undefined ? ` You paid ${money(paid)}: ${amount >= paid ? 'a profit of ' + money(amount - paid) : 'a loss of ' + money(paid - amount)}.` : ''}`, cost: -amount };
  }
  return fail('Unknown classifieds action.');
}

// ─── Frame step and objective ─────────────────────────────────────────────────────────────
const clocks = new WeakMap<GameState, number>();
export function stepClassifieds(s: GameState, dt: number, h: ClassifiedsHooks): void {
  ensureClassifieds(s, h);
  const visit = s.classifiedVisit;
  if (visit?.drive) stepDrive(s, visit, h);
  if (s.classifiedVisit?.inspecting) stepInspection(s, s.classifiedVisit, dt, h);
  const clock = (clocks.get(s) ?? 1) + dt;
  if (clock < .35) { clocks.set(s, clock); return; }
  clocks.set(s, 0);
  stepPresence(s, h);
  stepMarket(s);
  stepAds(s, h);
  reconcile(s, h);
}
/** True while a listing car must not be saved as the player's own vehicle. */
export const classifiedsBusy = (s: GameState) => !!s.classifiedVisit?.drive;
export function classifiedsObjective(s: GameState, free: boolean): Objective | null {
  const visit = s.classifiedVisit, c = s.classifieds;
  const driving = visit?.drive ? classifiedListing(s, visit.listingId) : undefined;
  if (driving && visit?.drive) {
    const seller = sellerProfile(driving.seller)!, place = curbOf(driving);
    const left = Math.max(0, Math.ceil(VISIT.driveTime - (s.time - visit.drive.started)));
    return { title: `Test drive · ${driving.year} ${modelName(driving)}`,
      detail: left > 0 ? `Feel the engine, brakes and tires. Park back at the curb and step out. ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')} left.`
        : `${seller.short} wants to go back. Return to ${seller.address} now.`,
      target: place.car, label: `${seller.short.toUpperCase()} · ${seller.address.toUpperCase()}`, progress: clamp(1 - left / VISIT.driveTime, 0, 1) };
  }
  if (!free || !c.tracked) return null;
  const listing = classifiedListing(s, c.tracked); if (!listing || listing.status !== 'open') return null;
  const seller = sellerProfile(listing.seller)!, place = curbOf(listing), near = gap(here(s), place.car) < 30;
  const done = (['front', 'left', 'right', 'rear', 'cabin', 'papers', 'drive'] as const).filter(point => discovered(listing, point)).length;
  return { title: near ? `Meet ${seller.short}` : `Classifieds · ${listing.year} ${modelName(listing)}`,
    detail: near ? `Walk around the car and press E at the marked points. Talk to ${seller.short} for the papers, a test drive and the price.`
      : `${seller.name} is holding it for you. ${cap(seller.address)}, ${seller.district}. Asking ${money(listing.asking)}.`,
    target: place.car, label: `CLASSIFIEDS · ${seller.address.toUpperCase()}`, progress: done / 7 };
}
/** The circled ad's kerb, for a route the player chose over the current objective. */
export function classifiedRoute(s: GameState): { target: Vec2; label: string } | null {
  if (s.classifiedVisit?.drive) return null;
  const listing = classifiedListing(s, s.classifieds.tracked); if (!listing || listing.status !== 'open') return null;
  const seller = sellerProfile(listing.seller)!;
  return { target: curbOf(listing).car, label: `CLASSIFIEDS · ${seller.short.toUpperCase()} · ${seller.address.toUpperCase()}` };
}
export const packageName = (pkg: FactoryPackage | null) => pkg ? FACTORY_PACKAGES[pkg].name : 'Standard';
