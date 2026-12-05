import { BUSINESSES, businessDefinition } from '../business-content';
import { districtAt } from '../city-content';
import { dispatchOffice } from '../dispatch-office';
import { fridayDue, fridayRequired } from '../friday-list';
import {
  acquaintanceCall, acquaintanceMeeting, acquaintancePage, AMBIENT_PAGES, dispatchCall, dispatchPage, favorCall, favorMeeting,
  favorPage, fixerCall, fixerDeadLine, fixerPage, PAGER_NOTES, PAGER_PLACES, PAGER_ROSTER, PAGER_TUNING as T, pagerPhone, pagerWrap, personalCall,
  personalPage, pick, rareCall, rarePage, regularCall, regularPage, workshopCall, workshopPage, type PagerPage, type RegularBusiness,
} from '../pager-content';
import { RARE_EVENTS, rareDefinition } from '../rare-events';
import { AMBITION_DIALOGUE, AMBITION_LETTERS, isAmbition } from '../ambitions';
import { activeProtagonist } from '../protagonists';
import { rarePlayer, rareRecord, type RareId } from '../rare-types';
import { ambitionCallbackCue, ambitionNextPage } from './ambitions';
import { rampageDefinition, rampageLocation } from '../rampage-content';
import { vehicleDefinition } from '../vehicle-catalog';
import { WORKSHOP_LOCATION, WORKSHOP_PARTS, type VehicleBuild } from '../workshop';
import { worldClock } from '../world-clock';
import type { BusinessDefinition, BusinessRecord } from '../business-types';
import type {
  PagerArrangement, PagerCallLine, PagerCallResult, PagerData, PagerLead, PagerMessage, PagerPlace, PagerSource, PagerState,
} from '../pager-types';
import { BUSINESS_REPEAT_LIMIT } from './businesses';
import { rampageAvailable, snapshotRampage } from './rampage';
import { rareAnchor, rareEligible, rareView } from './rare-events';
import { rescued, residentName } from './street-memory';
import type { CrowdPedestrian } from './crowd';
import type { GameEvent, GameState, Vec2, WorldDefinition } from './types';

export interface PagerHooks {
  emit(type: GameEvent['type'], key: string, extra?: Partial<GameEvent>): void;
  /** Pays once through the reward ledger, and banks it in the retry point: pager matters travel with play time. */
  pay(id: string, amount: number): boolean;
}

/** A page a source would like to send now. */
export interface PagerDraft {
  source: PagerSource; key: string; lead: PagerLead; contact: string; page: PagerPage;
  callback: boolean; expires: number | null; data: PagerData;
  /** Quiet-clock times before these keys may page again. */
  cooldowns: Record<string, number>;
}

export interface PagerContext {
  s: GameState; w: WorldDefinition; lead: PagerLead; clock: number; roll(): number;
}

export interface PagerCallOutcome {
  lines: PagerCallLine[];
  answer: PagerCallResult['answer'];
  rings: number;
  note: string;
  /** The call settles the page. Otherwise it stays called until its arrangement plays out. */
  resolve: boolean;
  arrangement?: Pick<PagerArrangement, 'kind' | 'place' | 'opens' | 'closes' | 'data'>;
  handover?: PagerLead;
}

export interface PagerSettlement { status: 'resolved' | 'lapsed'; note: string }

export interface PagerSourceSpec {
  weight: number;
  drafts(ctx: PagerContext): PagerDraft[];
  /** Whether the matter behind a page has moved on. Null keeps the page open. */
  settle(s: GameState, m: PagerMessage, arrangement: PagerArrangement | undefined, hooks: PagerHooks): PagerSettlement | null;
  call(ctx: PagerContext, m: PagerMessage): PagerCallOutcome;
  /** The lead arrived for a meeting. Returns the device note. */
  meet?(ctx: PagerContext, m: PagerMessage, arrangement: PagerArrangement, hooks: PagerHooks): string;
}

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const cool = (p: PagerState, key: string, clock: number) => (p.cooldowns[key] ?? -Infinity) > clock;
const openKey = (p: PagerState, prefix: string) => p.messages.some(m => m.key.startsWith(prefix) && m.status !== 'resolved' && m.status !== 'lapsed');
const num = (data: PagerData, key: string) => Number(data[key] ?? 0);
const str = (data: PagerData, key: string) => String(data[key] ?? '');
const variant = (roll: () => number, count: number) => Math.floor(roll() * count);

/** "02:30", rounded up to the half hour, for the time people say on the phone. */
export function sayTime(seconds: number): string {
  const clock = worldClock(seconds);
  let hour = Math.floor(clock.hour), minute = clock.minute <= 30 ? 30 : 0;
  if (minute === 0) hour = (hour + 1) % 24;
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

/** Both leads are playable and free to switch, so they can reach each other. */
export const bothLeads = (s: GameState) => s.city.freeRoam || s.campaign.m03Complete && !fridayRequired(s);

// ——— Denny’s dispatch slips ——————————————————————————————————————————————

const slipCar = (s: GameState) => s.sideJob.carId ? s.vehicles.find(car => car.id === s.sideJob.carId && car.health > 0) : undefined;

const dispatch: PagerSourceSpec = {
  weight: T.weight.dispatch,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager, car = slipCar(s);
    if (lead !== 'mara' || s.sideJob.active || !car || cool(p, 'dispatch', clock) || openKey(p, 'dispatch:')) return [];
    const office = dispatchOffice(s.regional);
    if (gap(s.player, office.desk) < T.nearbyRadius) return [];
    // The first slip arrives exactly as the design mockup shows it.
    const first = p.cooldowns['dispatch:first'] === undefined;
    const kind = first ? 0 : variant(roll, 3);
    return [{
      source: 'dispatch', key: `dispatch:${car.id}`, lead, contact: office.clerk.toLowerCase(), page: dispatchPage(office.clerk, kind),
      callback: true, expires: null, data: { car: car.id, variant: kind },
      cooldowns: { dispatch: clock + T.cooldown.dispatch, 'dispatch:first': 1e9 },
    }];
  },
  settle(s, m) {
    if (s.sideJob.active) return { status: 'resolved', note: PAGER_NOTES.dispatchTaken };
    return slipCar(s)?.id === str(m.data, 'car') ? null : { status: 'lapsed', note: PAGER_NOTES.dispatchGone };
  },
  call({ s, lead }, m) {
    const car = slipCar(s), office = dispatchOffice(s.regional);
    const model = car ? vehicleDefinition(car.modelId)?.name ?? car.name : 'car';
    const district = car ? districtAt(car.x, car.z)?.name ?? 'the county' : 'town';
    return {
      lines: dispatchCall(lead, office.clerk, office.name, model, district, num(m.data, 'variant')), answer: 'person', rings: 2,
      note: `CALLED · SLIP AT ${office.name.toUpperCase()}`, resolve: false,
      arrangement: { kind: 'directions', place: { ...office.desk, label: `${office.clerk.toUpperCase()} · ${office.name.toUpperCase()}`, radius: 6 },
        opens: s.time, closes: s.time + T.offerWindow, data: {} },
    };
  },
};

// ——— Regulars at owned businesses ———————————————————————————————————————————

/** People already served at this business: completed chapters and open shifts. */
export function servedRegulars(definition: BusinessDefinition, record: BusinessRecord): string[] {
  const missions = [...definition.missions.slice(0, record.chapter), ...definition.repeatable.slice(0, Math.min(record.repeats, definition.repeatable.length))];
  const names = new Set<string>();
  for (const mission of missions) for (const step of mission.steps) {
    const person = step.subject?.match(/^([A-Z][a-z’'-]+ [A-Z][a-z’'-]+) · /);
    if (person) names.add(person[1]);
  }
  return [...names];
}

function regularTip(definition: BusinessDefinition, serial: number): number {
  const next = definition.repeatable[serial % definition.repeatable.length];
  return Math.max(T.regularTipMinimum, Math.round(next.payout * T.regularTipShare / 5) * 5);
}

const business: PagerSourceSpec = {
  weight: T.weight.business,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager, drafts: PagerDraft[] = [];
    for (const definition of BUSINESSES) {
      const record = s.businesses.records[definition.id];
      if (!record?.owned || record.chapter < 1 || record.repeats >= BUSINESS_REPEAT_LIMIT || s.businesses.active?.businessId === definition.id) continue;
      if (cool(p, `business:${definition.id}`, clock) || openKey(p, `business:${definition.id}:`) || gap(s.player, definition.desk) < T.nearbyRadius) continue;
      const regulars = servedRegulars(definition, record);
      if (!regulars.length) continue;
      const regular = pick(regulars, roll()), kind = variant(roll, 2);
      drafts.push({
        source: 'business', key: `business:${definition.id}:${record.repeats}`, lead, contact: `regular:${regular}`,
        page: regularPage(definition.id as RegularBusiness, regular, true, kind), callback: true, expires: clock + T.offerWindow,
        data: { business: definition.id, regular, variant: kind },
        cooldowns: { [`business:${definition.id}`]: clock + T.cooldown.business },
      });
    }
    return drafts;
  },
  settle(s, m, arrangement, hooks) {
    const definition = businessDefinition(str(m.data, 'business')), record = definition && s.businesses.records[definition.id];
    if (!definition || !record?.owned) return { status: 'lapsed', note: PAGER_NOTES.regularLapsed };
    if (arrangement?.kind !== 'booking') return null;
    const serial = num(arrangement.data, 'serial'), tip = num(arrangement.data, 'tip');
    if (record.repeats <= serial) {
      // A shift in progress at the deadline still counts.
      if (s.time > arrangement.closes && s.businesses.active?.businessId === definition.id && s.businesses.active.repeat) arrangement.closes = s.time + 60;
      return null;
    }
    const regular = str(m.data, 'regular');
    if (hooks.pay(`pager_tip_${definition.id}_${serial}`, tip))
      hooks.emit('mission', 'pager_paid', { ref: String(m.id), value: tip, text: `${regular} left $${tip} with ${definition.contact.split(' ')[0]}.` });
    return { status: 'resolved', note: PAGER_NOTES.regularPaid(tip) };
  },
  call({ s, lead }, m) {
    const definition = businessDefinition(str(m.data, 'business'))!, record = s.businesses.records[definition.id];
    const serial = record.repeats, tip = regularTip(definition, serial);
    return {
      lines: regularCall(lead, definition.id as RegularBusiness, str(m.data, 'regular'), definition.contact, definition.name, tip), answer: 'person', rings: 3,
      note: `BOOKED · NEXT OPEN SHIFT`, resolve: false,
      arrangement: { kind: 'booking', place: { ...definition.desk, label: `${definition.contact.split(' ')[0].toUpperCase()} · ${definition.name.toUpperCase()}`, radius: 5 },
        opens: s.time, closes: s.time + T.offerWindow, data: { serial, tip } },
    };
  },
};

// ——— Tess at Bell Auto ———————————————————————————————————————————————————

const engineParts = WORKSHOP_PARTS.filter(part => part.group === 'engine' && part.price > 0);
function personalBuild(s: GameState, id: string): VehicleBuild | undefined {
  return s.vehicles.find(car => car.id === id)?.workshop ?? s.workshop.cars.find(car => car.id === id)?.vehicle.workshop;
}

const workshop: PagerSourceSpec = {
  weight: T.weight.workshop,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager;
    if (lead !== 'mara' || cool(p, 'workshop', clock) || openKey(p, 'workshop:') || gap(s.player, WORKSHOP_LOCATION.counter) < T.nearbyRadius) return [];
    const options: { id: string; modelId: string; part: typeof engineParts[number] }[] = [];
    for (const car of s.workshop.cars) {
      const build = personalBuild(s, car.id);
      if (!build || build.engine !== 'stock') continue;
      for (const part of engineParts) if (!build.owned.includes(part.id)) options.push({ id: car.id, modelId: car.vehicle.modelId ?? '', part });
    }
    if (!options.length) return [];
    const choice = pick(options, roll()), model = (vehicleDefinition(choice.modelId)?.name ?? 'car').toUpperCase();
    const price = Math.round(choice.part.price * (1 - T.workshopDiscount) / 10) * 10;
    return [{
      source: 'workshop', key: `workshop:${choice.id}:${choice.part.id}`, lead, contact: 'tess', page: workshopPage(model, variant(roll, 2)),
      callback: true, expires: clock + T.offerWindow, data: { car: choice.id, part: choice.part.id, price, model },
      cooldowns: { workshop: clock + T.cooldown.workshop },
    }];
  },
  settle(s, m, arrangement) {
    const part = WORKSHOP_PARTS.find(item => item.id === str(m.data, 'part')), build = personalBuild(s, str(m.data, 'car'));
    if (!part || !build) return { status: 'lapsed', note: PAGER_NOTES.holdLapsed };
    if (build.engine === part.value) return { status: 'resolved', note: PAGER_NOTES.holdFitted };
    if (arrangement?.kind === 'hold' && s.time > arrangement.closes) return { status: 'lapsed', note: PAGER_NOTES.holdLapsed };
    return null;
  },
  call({ s, lead }, m) {
    const part = WORKSHOP_PARTS.find(item => item.id === str(m.data, 'part'))!, model = vehicleDefinition(s.workshop.cars.find(car => car.id === str(m.data, 'car'))?.vehicle.modelId ?? '')?.name ?? 'car';
    const closes = s.time + T.offerWindow;
    return {
      lines: workshopCall(lead, part.name, model, num(m.data, 'price'), part.price, `${sayTime(closes)} tomorrow`), answer: 'person', rings: 2,
      note: `HELD · $${num(m.data, 'price')} TILL ${sayTime(closes)}`, resolve: false,
      arrangement: { kind: 'hold', place: { ...WORKSHOP_LOCATION.counter, label: 'TESS · BELL AUTO', radius: 5 }, opens: s.time, closes,
        data: { car: str(m.data, 'car'), part: part.id, price: num(m.data, 'price') } },
    };
  },
};

/** The workshop counter honors a held part at the held price. */
export function pagerHeldPrice(s: GameState, carId: string, partId: string): number | null {
  const hold = s.pager?.arrangements.find(item => item.kind === 'hold' && item.data.car === carId && item.data.part === partId && s.time <= item.closes);
  return hold ? num(hold.data, 'price') : null;
}

// ——— People Mara saved on the street, and friends made that way ———————————————————

const RESIDENT = /^(?:civilian|resident)-\d{1,5}$/;
const nameOf = (s: GameState, id: string) => residentName({ id, generation: s.street.history.lives[id] ?? 0 } as CrowdPedestrian);

function nearestPlace(at: Vec2): PagerPlace {
  return Object.values(PAGER_PLACES).reduce((best, place) => gap(place, at) < gap(best, at) ? place : best);
}

const favor: PagerSourceSpec = {
  weight: T.weight.favor,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager;
    if (lead !== 'mara') return [];
    const ids = Object.entries(s.street.history.people)
      .filter(([id, memory]) => RESIDENT.test(id) && rescued(memory) && memory.visit === 'away' && !p.friends.includes(id)
        && !cool(p, `favor:${id}`, clock) && !openKey(p, `favor:${id}`))
      .map(([id]) => id).sort();
    if (!ids.length) return [];
    const id = pick(ids, roll()), deed = s.street.history.people[id].deed as 'mugging' | 'carjacking', name = nameOf(s, id);
    return [{
      source: 'favor', key: `favor:${id}`, lead, contact: `resident:${id}`, page: favorPage(name, deed, variant(roll, 2)),
      callback: true, expires: null, data: { resident: id, name, deed },
      cooldowns: { [`favor:${id}`]: clock + T.cooldown.favor },
    }];
  },
  settle(s, m) {
    return s.street.history.people[str(m.data, 'resident')] ? null : { status: 'lapsed', note: PAGER_NOTES.disconnected };
  },
  call({ s, lead }, m) {
    const place = nearestPlace(s.player), closes = s.time + T.meetWindow;
    return {
      lines: favorCall(lead, str(m.data, 'name'), str(m.data, 'deed') as 'mugging' | 'carjacking', place.label.toLowerCase().replace(/\b\w/g, c => c.toUpperCase()), sayTime(closes)),
      answer: 'person', rings: 3, note: `MEET · ${place.label} BY ${sayTime(closes)}`, resolve: false,
      arrangement: { kind: 'meet', place, opens: s.time, closes, data: {} },
    };
  },
  meet({ s }, m, _arrangement, hooks) {
    const id = str(m.data, 'resident'), deed = str(m.data, 'deed') as 'mugging' | 'carjacking', gift = T.favorGift[deed];
    hooks.pay(`pager_favor_${id}`, gift);
    m.data.gift = gift;
    if (!s.pager.friends.includes(id)) s.pager.friends = [...s.pager.friends, id].slice(-64);
    s.pager.cooldowns[`friend:${id}`] = s.pager.clock + T.cooldown.acquaintance;
    return PAGER_NOTES.favorMet(gift);
  },
};

/** Something an acquaintance overheard, chosen from what is actually happening in the city. */
function dinerTip(s: GameState): string | null {
  const offer = s.rampage?.offers.find(item => !item.discovered);
  const contract = offer && rampageDefinition(offer.rampageId);
  if (contract) return `A man at the counter kept asking for drivers who don’t ask questions. Something in ${contract.district}. I didn’t like his shoes.`;
  const owned = BUSINESSES.find(definition => s.businesses.records[definition.id]?.owned && s.businesses.records[definition.id].treasury > 0);
  if (owned) return `${owned.contact.split(' ')[0]} says ${owned.name} has money waiting for you. You should go and get it before somebody else does.`;
  return null;
}

const acquaintance: PagerSourceSpec = {
  weight: T.weight.acquaintance,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager;
    if (lead !== 'mara' || cool(p, 'acquaintance', clock) || openKey(p, 'friend:')) return [];
    const friends = p.friends.filter(id => s.street.history.people[id] && !cool(p, `friend:${id}`, clock));
    if (!friends.length || gap(s.player, PAGER_PLACES.diner) < T.nearbyRadius) return [];
    const id = pick(friends, roll()), name = nameOf(s, id), kind = variant(roll, 3);
    return [{
      source: 'acquaintance', key: `friend:${id}:${p.serial + 1}`, lead, contact: `resident:${id}`, page: acquaintancePage(name, kind),
      callback: true, expires: null, data: { resident: id, name, variant: kind },
      cooldowns: { acquaintance: clock + T.cooldown.acquaintance, [`friend:${id}`]: clock + T.cooldown.acquaintance * 2 },
    }];
  },
  settle(s, m) {
    return s.street.history.people[str(m.data, 'resident')] ? null : { status: 'lapsed', note: PAGER_NOTES.disconnected };
  },
  call({ s, lead }, m) {
    const closes = s.time + T.meetWindow;
    return {
      lines: acquaintanceCall(lead, str(m.data, 'name'), sayTime(closes)), answer: 'person', rings: 2,
      note: `MEET · MERCER DINER BY ${sayTime(closes)}`, resolve: false,
      arrangement: { kind: 'meet', place: PAGER_PLACES.diner, opens: s.time, closes, data: {} },
    };
  },
  meet({ s }, m) {
    const tip = dinerTip(s);
    if (tip) m.data.tip = tip;
    return PAGER_NOTES.met;
  },
};

// ——— The fixer ————————————————————————————————————————————————————————————

const fixer: PagerSourceSpec = {
  weight: T.weight.fixer,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager, r = s.rampage;
    if (!rampageAvailable(s) || cool(p, 'fixer', clock) || openKey(p, 'fixer:')) return [];
    const offers = r.offers.filter(offer => !offer.discovered && offer.expires - r.eligibleTime >= T.fixerMinimumLeft
      && gap(s.player, rampageLocation(offer.locationId)!.position) > T.nearbyRadius);
    if (!offers.length) return [];
    const offer = pick(offers, roll()), kind = variant(roll, 3);
    return [{
      source: 'fixer', key: `fixer:${offer.id}`, lead, contact: 'fixer', page: fixerPage(kind), callback: true, expires: null,
      // Some numbers are dead by the time anyone calls. That is the risk of answering strangers.
      data: { offer: offer.id, rampage: offer.rampageId, location: offer.locationId, dead: roll() < .2 ? 1 : 0 },
      cooldowns: { fixer: clock + T.cooldown.fixer },
    }];
  },
  settle(s, m) {
    if (s.rampage.active?.rampageId === str(m.data, 'rampage')) return { status: 'resolved', note: PAGER_NOTES.fixerFound };
    return s.rampage.offers.some(offer => offer.id === num(m.data, 'offer')) ? null : { status: 'lapsed', note: PAGER_NOTES.fixerGone };
  },
  call({ s, lead }, m) {
    const r = s.rampage, offer = r.offers.find(item => item.id === num(m.data, 'offer'));
    if (num(m.data, 'dead') || !offer) return { lines: fixerDeadLine(), answer: 'disconnected', rings: 0, note: PAGER_NOTES.disconnected, resolve: true };
    const definition = rampageDefinition(offer.rampageId)!, location = rampageLocation(offer.locationId)!;
    offer.discovered = true;
    offer.expires = Math.max(offer.expires, r.eligibleTime + T.fixerExtension);
    if (!r.known.includes(offer.rampageId)) r.known.push(offer.rampageId);
    // As at discovery on foot: only contract metadata changes, never the recovery pose.
    s.checkpoint.rampage = snapshotRampage(r);
    return {
      lines: fixerCall(lead, definition.title, definition.district, location.label), answer: 'person', rings: 4,
      note: `LOOK AT ${location.label.toUpperCase()}`.slice(0, 40), resolve: false,
      arrangement: { kind: 'directions', place: { ...location.position, label: definition.title.toUpperCase(), radius: 12 },
        opens: s.time, closes: s.time + T.fixerExtension * 2, data: {} },
    };
  },
};

// ——— Mara and Kian ———————————————————————————————————————————————————————

const personal: PagerSourceSpec = {
  weight: T.weight.personal,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager;
    if (!bothLeads(s) || cool(p, 'personal', clock) || openKey(p, `personal:${lead}:`)) return [];
    const from: PagerLead = lead === 'mara' ? 'kian' : 'mara', pose = s.protagonists.poses[from];
    const district = districtAt(pose.x, pose.z)?.name ?? 'Bellwether', night = worldClock(s.time).night, kind = variant(roll, 3);
    const [low, high] = T.cooldown.personal;
    return [{
      source: 'personal', key: `personal:${lead}:${p.serial + 1}`, lead, contact: from, page: personalPage(from, district, night, kind),
      callback: true, expires: null, data: { from, district, night: night ? 1 : 0, variant: kind },
      cooldowns: { personal: clock + low + roll() * (high - low) },
    }];
  },
  settle() { return null; },
  call({ lead }, m) {
    const from = str(m.data, 'from') as PagerLead;
    return {
      lines: personalCall(lead, from, str(m.data, 'district'), !!num(m.data, 'night'), num(m.data, 'variant')),
      answer: 'person', rings: 2, note: PAGER_NOTES.called, resolve: true,
    };
  },
};

// ——— Rare-event acquaintances: promised follow-ups ————————————————————————————

/**
 * A personal opportunity is a filed message in an ordinary pager slot, never a street toast.
 * The first invitation is the introduction: the notebook and map entry appear with it.
 */
export function ambitionPageDraft(s: GameState): PagerDraft | null {
  const lead = activeProtagonist(s);
  const sent = (key: string) => s.pager.cooldowns[key] !== undefined || s.pager.messages.some(message => message.key === key);
  const next = ambitionNextPage(s, sent);
  if (!next) return null;
  if ('letter' in next) {
    const letter = AMBITION_LETTERS[next.letter], key = `amb:${next.letter}`;
    const roster = letter.sender === 'KIAN' ? PAGER_ROSTER.kian : letter.sender === 'MARA' ? PAGER_ROSTER.mara : undefined;
    return { source: 'story', key, lead, contact: `amb:${letter.sender.toLowerCase()}`, callback: false, expires: null,
      page: { sender: letter.sender, phone: roster?.phone ?? pagerPhone(`amb:${letter.sender}`), priority: 'PERSONAL', lines: pagerWrap(letter.text) },
      data: { story: 'ambition', letter: next.letter }, cooldowns: { [key]: 1e9 } };
  }
  const event = rareDefinition(next.invite)!, record = rareRecord(s.rare, event.id), key = `rare:${event.id}:${next.episode}`;
  if (!record.known) { record.known = true; s.rare.revision++; }
  const page = rarePage(event.contact, event.location, 0);
  page.lines = [next.episode === 0 ? event.id === 'K13' ? 'TRY A LOCAL RADIO SPOT' : 'ONE SONG. JUST A TRY.'
    : next.episode === 1 ? 'YOUR FIRST PAID BOOKING' : event.id === 'M14' && record.text.billName === 'first' ? 'LAST NIGHT OF THE RUN' : 'NEXT BOOKING READY',
    'COME BY WHEN FREE', page.lines[2]];
  return { source: 'rare', key, lead, contact: `rare:${event.id}`, page, callback: true, expires: null,
    data: { event: event.id, episode: next.episode }, cooldowns: { [key]: 1e9 } };
}

const rare: PagerSourceSpec = {
  weight: T.weight.rare,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager, drafts: PagerDraft[] = [], at = rarePlayer(s);
    for (const event of RARE_EVENTS) {
      const record = s.rare.records[event.id];
      // Ambition appointments are delivered directly, once, by the pager director.
      if (isAmbition(event.id)) continue;
      if (event.owner !== lead || !record?.known || record.completed || record.episode <= 0 || !record.leftSite) continue;
      if (s.rare.eligibleTime < record.nextAt || s.rare.active || s.rare.offer === event.id || !rareEligible(s, event.id)) continue;
      const key = `rare:${event.id}:${record.episode}`;
      if (p.cooldowns[key] !== undefined || gap(at, rareAnchor(s, event.id)) < event.radius + 65) continue;
      const page = rarePage(event.contact, event.location, variant(roll, 2));
      drafts.push({
        source: 'rare', key, lead, contact: `rare:${event.id}`, page,
        callback: true, expires: null, data: { event: event.id, episode: record.episode }, cooldowns: { [key]: 1e9 },
      });
    }
    return drafts;
  },
  settle(s, m) {
    const id = str(m.data, 'event') as RareId, record = s.rare.records[id];
    if (!record || record.completed) return { status: 'resolved', note: isAmbition(id) ? 'FILED' : PAGER_NOTES.rareSettled };
    // Seeing an invitation is not arrival: keep the callback and directions until the visit starts.
    if (record.episode !== num(m.data, 'episode') || s.rare.active?.id === id || !isAmbition(id) && s.rare.offer === id)
      return { status: 'resolved', note: PAGER_NOTES.rareArrived };
    return null;
  },
  call({ s }, m) {
    const id = str(m.data, 'event') as RareId, event = rareDefinition(id)!;
    let phase = '';
    try { phase = rareView(s, id).phase; } catch { phase = event.directions; }
    const episode = num(m.data, 'episode');
    const ambitionCue = isAmbition(id) ? ambitionCallbackCue(s, id, episode) : null;
    const lines = ambitionCue ? AMBITION_DIALOGUE[ambitionCue]?.map(line => ({ ...line })) : undefined;
    const directionsData: PagerData = {};
    if (isAmbition(id)) directionsData.event = id;
    return {
      lines: lines ?? rareCall(event.contact, event.title, event.location, phase), answer: 'person', rings: 3,
      note: `${isAmbition(id) && episode === 0 ? 'GO TO' : 'GO BACK'} · ${event.location.split(' · ')[0].toUpperCase()}`.slice(0, 40), resolve: false,
      arrangement: { kind: 'directions', place: { ...rareAnchor(s, id), label: event.location.toUpperCase(), radius: event.radius },
        opens: s.time, closes: s.time + T.offerWindow, data: directionsData },
    };
  },
};

// ——— Pages that lead nowhere in particular ———————————————————————————————————

const ambient: PagerSourceSpec = {
  weight: T.weight.ambient,
  drafts({ s, lead, clock, roll }) {
    const p = s.pager;
    if (cool(p, 'ambient', clock)) return [];
    const options = AMBIENT_PAGES.map((_, index) => index).filter(index => !cool(p, `ambient:${index}`, clock));
    if (!options.length) return [];
    const index = pick(options, roll()), page = AMBIENT_PAGES[index];
    return [{
      source: 'ambient', key: `ambient:${index}:${p.serial + 1}`, lead, contact: `ambient:${index}`,
      page: { sender: page.sender, phone: pagerPhone(`ambient:${index}`), priority: 'ROUTINE', lines: page.lines },
      callback: true, expires: null, data: { index },
      cooldowns: { ambient: clock + T.cooldown.ambient, [`ambient:${index}`]: clock + T.cooldown.ambient * 4 },
    }];
  },
  settle() { return null; },
  call(_ctx, m) {
    const page = AMBIENT_PAGES[num(m.data, 'index')] ?? AMBIENT_PAGES[0];
    const note = page.answer === 'person' ? 'WRONG NUMBER' : page.answer === 'machine' ? 'ANSWERING MACHINE'
      : page.answer === 'busy' ? 'LINE BUSY' : PAGER_NOTES.disconnected;
    return { lines: page.call, answer: page.answer, rings: page.answer === 'disconnected' || page.answer === 'busy' ? 0 : 3, note, resolve: true };
  },
};

// ——— Story pages: the campaign’s own, filed on the device ——————————————————————

const story: PagerSourceSpec = {
  weight: 0,
  drafts() { return []; },
  settle(s, m) {
    const kind = str(m.data, 'story');
    // Written Ambition pages are personal mail: once read, they are filed.
    if (kind === 'ambition') return m.status === 'unread' ? null : { status: 'resolved', note: 'FILED' };
    const answered = kind === 'hx_paged' ? s.heist.stage !== 'paged'
      : kind === 'hx_drop' ? s.heist.stage !== str(m.data, 'stage')
        : kind === 'm05' ? s.campaign.courtesy !== 'paged'
          : kind === 'friday' ? !(fridayDue(s) && (!s.friday || s.friday.stage === 'offer'))
            : false;
    return answered ? { status: 'resolved', note: PAGER_NOTES.storyAnswered } : null;
  },
  call() { return { lines: [], answer: 'person', rings: 0, note: '', resolve: false }; },
};

export const PAGER_SOURCES: Readonly<Record<PagerSource, PagerSourceSpec>> = Object.freeze({
  story, dispatch, business, workshop, favor, fixer, personal, rare, acquaintance, ambient,
});

/** Lines for a meeting that already took place, rendered from what the message recorded. */
export function meetingLines(m: PagerMessage, lead: PagerLead): PagerCallLine[] {
  if (m.source === 'favor') return favorMeeting(lead, str(m.data, 'name'), str(m.data, 'deed') as 'mugging' | 'carjacking', num(m.data, 'gift'));
  if (m.source === 'acquaintance') return acquaintanceMeeting(lead, str(m.data, 'name'), m.data.tip === undefined ? null : str(m.data, 'tip'), num(m.data, 'variant'));
  return [];
}
