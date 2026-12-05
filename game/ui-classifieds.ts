import {
  adCopy, cap, caughtLies, CLASSIFIED_FEES, CLASSIFIED_LIMITS, CLASSIFIED_MODELS, dashKm, dealWord, discovered, editionDate, editionTime,
  INSPECTION_LABEL, INSPECTION_POINTS, inspectionNotes, km, knownValuation, LIE_NAMES, listingTrim, money, paintName, dealerOffer,
  sellerPlacement, sellerProfile, trimWords, VISIT, type ClassifiedListing, type DealWord, type InspectionNote, type InspectionPoint, type Lie,
  type Valuation,
} from './classifieds';
import { countyOpen } from './bellwether';
import { classifiedPresence, ownedValuation, packageName, titled, type ClassifiedsAction, type ClassifiedsResult } from './core/classifieds';
import { workshopCar } from './core/workshop';
import type { GameState, VehicleSnapshot } from './core/types';
import { RegisterDarkroom } from './render/classifieds-photo';
import { interfaceArt, sign } from './ui-art';
import { vehicleDefinition } from './vehicle-catalog';
import { factoryPackage, FACTORY_PACKAGE_IDS, FACTORY_PACKAGES, streetTrim, TWO_TONE_BODIES, type FactoryPackage } from './vehicle-trim';
import type { PersonalCar } from './workshop';
import { CITY_DAY_SECONDS } from './world-clock';

/** VESPER BAY EVENING REGISTER · MOTOR CLASSIFIEDS. One paper, three sections:
 * the private ads (and the kerbside visit sheet), your own cars for sale, and the spotter's book. */
const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const text = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
const percent = (factor: number) => `${factor >= 1 ? '+' : '−'}${Math.abs(Math.round((factor - 1) * 100))}%`;
type Tab = 'market' | 'garage' | 'book';
const DEAL: Readonly<Record<DealWord, string>> = { steal: 'A steal', bargain: 'A bargain', fair: 'A fair price', full: 'Full price', over: 'Overpriced' };
const KIND_HINT = { keeper: 'Private owner', hustler: 'Private seller', hardup: 'Private owner · must sell' } as const;
const CATEGORY_ORDER = ['compact', 'sedan', 'estate', 'coupe', 'sports', 'van', 'pickup', 'offroad'] as const;
const CATEGORY_NAME: Readonly<Record<string, string>> = { compact: 'Small cars', sedan: 'Saloons', estate: 'Estates', coupe: 'Coupés',
  sports: 'Sports cars', van: 'Vans', pickup: 'Pickups', offroad: 'Off-roaders' };
const PACKAGE_SPOT: Readonly<Record<FactoryPackage, string>> = {
  coachman: 'Ivory roof over a two-tone body, chrome wheels.',
  nightline: 'Black wheels and smoked glass.',
  'grand-touring': 'Chrome wheels and blue-tinted glass.',
  'colour-keyed': 'Metallic paint with body-coloured wheels.',
};
const POINT_HINT: Readonly<Record<InspectionPoint, string>> = {
  front: 'Walk to the front marker and press E', left: 'Walk to the driver’s-side marker and press E',
  right: 'Walk to the passenger-side marker and press E', rear: 'Walk to the rear marker and press E',
  cabin: 'Open the kerbside door at the marker and press E', papers: 'Ask the seller for the log book', drive: 'Ask the seller for a test drive',
};

export const classifiedsDialog = `<section id="classifieds-screen" class="modal register-panel" role="dialog" aria-modal="true" aria-labelledby="register-title" hidden>
  <header class="register-mast">
    <div class="register-ear register-motor-cut"><img src="${interfaceArt('display/menus/motor-register.webp')}" alt=""><b>Motor classifieds</b><small>SECTION D</small></div>
    <div class="register-flag"><p id="register-date" class="register-dateline">FRIDAY, OCTOBER 16, 1998</p><h2 id="register-title">The Vesper Bay Evening Register</h2><p class="register-tagline">LATE CITY EDITION <i></i> PRIVATE SALES ACROSS VESPER BAY &amp; BELLWETHER COUNTY <i></i> <span id="register-edition">No. 1</span></p></div>
    <div class="register-ear register-wallet"><span>CASH IN HAND</span><strong id="register-cash">$0</strong></div>
    <button type="button" class="register-close" data-action="classifieds-close" aria-label="Close the Evening Register">${sign('close')}<span>CLOSE</span></button>
  </header>
  <nav class="register-tabs" role="tablist" aria-label="Sections of the motor classifieds">
    <button type="button" role="tab" id="register-tab-market" data-action="classifieds-tab" data-value="market" aria-selected="true">${sign('motor-ads')}For sale <b id="register-open-count">0</b></button>
    <button type="button" role="tab" id="register-tab-garage" data-action="classifieds-tab" data-value="garage" aria-selected="false">${sign('car-title')}Sell your car <b id="register-ad-count">0</b></button>
    <button type="button" role="tab" id="register-tab-book" data-action="classifieds-tab" data-value="book" aria-selected="false">${sign('inspection')}Spotter’s book <b id="register-seen-count">0</b></button>
    <span id="register-next" class="register-next">NEXT EDITION AT 17:00</span>
  </nav>
  <div class="register-body">
    <div id="register-page" class="register-page" data-scroll-panel tabindex="0" role="region" aria-label="Newspaper page"></div>
    <aside id="register-desk" class="register-desk" data-scroll-panel tabindex="0" role="region" aria-label="Selected advertisement"></aside>
  </div>
  <footer class="register-footer"><span>Private advertisements are printed in good faith. The Register cannot vouch for any seller’s claims. Inspect before you buy.</span><span><kbd>ESC</kbd> CLOSE <i></i> <kbd>TAB</kbd> BROWSE</span></footer>
  <p id="register-announcement" class="register-announcement" role="status" aria-live="polite" aria-atomic="true"></p>
</section>`;

interface Receipt { ok: boolean; message: string; line?: string }

export class ClassifiedsView {
  private current: Tab = 'market';
  private selected = '';
  private selectedCar = '';
  private selectedModel = '';
  private offer = 0;
  private offerFor = '';
  private asking = new Map<string, number>();
  private confirmTrade = '';
  private receiptState?: Receipt & { at: string; sold?: boolean };
  private signature = '';
  private darkroom?: RegisterDarkroom;
  private photosPending = false;
  private photoFrame = 0;
  private state?: GameState;

  constructor(private readonly refs: Record<string, HTMLElement>) {}

  open(state: GameState, focus: { listing?: string; tab?: Tab } = {}): void {
    this.state = state; this.receiptState = undefined; this.confirmTrade = '';
    this.current = focus.tab ?? 'market';
    const listings = this.listings(state);
    this.selected = focus.listing && listings.some(listing => listing.id === focus.listing) ? focus.listing
      : state.classifieds.tracked ?? listings.find(listing => listing.status === 'open')?.id ?? listings[0]?.id ?? '';
    this.signature = '';
    text(this.refs['register-announcement'], '');
    this.render(state);
    this.refs['register-page'].scrollTop = 0; this.refs['register-desk'].scrollTop = 0;
  }

  /** View-only interactions are handled here; returns a command only for an explicit choice. */
  handle(action: string, value: string | undefined, state: GameState): ClassifiedsAction | undefined {
    this.state = state;
    const listing = this.listing(state);
    if (action === 'classifieds-tab' && (value === 'market' || value === 'garage' || value === 'book')) {
      this.current = value; this.confirmTrade = ''; this.receiptState = undefined; this.signature = '';
      this.render(state); this.refs['register-page'].scrollTop = 0; this.refs['register-desk'].scrollTop = 0;
      return;
    }
    if (action === 'classifieds-select' && value) {
      if (value.startsWith('car:')) this.selectedCar = value.slice(4);
      else if (value.startsWith('model:')) this.selectedModel = value.slice(6);
      else this.selected = value;
      this.confirmTrade = ''; this.receiptState = undefined; this.signature = ''; this.render(state);
      this.refs['register-desk'].scrollTop = 0;
      return;
    }
    if (action === 'classifieds-offer-step' && value && listing) {
      const step = Number(value); if (!Number.isFinite(step)) return;
      this.offer = Math.max(25, Math.min(listing.asking, this.offerAmount(listing) + step));
      this.signature = ''; this.render(state); return;
    }
    if (action === 'classifieds-ad-step' && value) {
      const [carId, delta] = value.split('|'), record = state.workshop.cars.find(car => car.id === carId), step = Number(delta);
      if (!record || !Number.isFinite(step)) return;
      this.asking.set(carId, Math.max(25, Math.min(CLASSIFIED_LIMITS.price - CLASSIFIED_LIMITS.price % 25, this.askingFor(state, record) + step)));
      this.signature = ''; this.render(state); return;
    }
    if (action === 'classifieds-trade' && value) {
      if (this.confirmTrade !== value) { this.confirmTrade = value; this.signature = ''; this.render(state); this.focus('classifieds-trade', value); return; }
      this.confirmTrade = ''; return { kind: 'trade', carId: value };
    }
    if (action === 'classifieds-trade-cancel') { this.confirmTrade = ''; this.signature = ''; this.render(state); return; }
    if (action === 'classifieds-track' && value) return { kind: 'track', id: value };
    if (action === 'classifieds-untrack') return { kind: 'untrack' };
    if ((action === 'classifieds-papers' || action === 'classifieds-drive' || action === 'classifieds-buy' || action === 'classifieds-report') && value)
      return { kind: action.slice(12) as 'papers' | 'drive' | 'buy' | 'report', id: value };
    if (action === 'classifieds-offer' && value) {
      const target = state.classifieds.listings.find(entry => entry.id === value); if (!target) return;
      return { kind: 'offer', id: value, amount: this.offerAmount(target) };
    }
    if (action === 'classifieds-confront' && value && listing) return { kind: 'confront', id: listing.id, lie: value as Lie };
    if (action === 'classifieds-advertise' && value) {
      const record = state.workshop.cars.find(car => car.id === value); if (!record) return;
      return { kind: 'advertise', carId: value, asking: this.askingFor(state, record) };
    }
    if (action === 'classifieds-withdraw' && value) return { kind: 'withdraw', carId: value };
    if ((action === 'classifieds-accept' || action === 'classifieds-decline') && value) {
      const [carId, offer] = value.split('|'), offerId = Number(offer);
      if (!carId || !Number.isSafeInteger(offerId)) return;
      return { kind: action === 'classifieds-accept' ? 'accept' : 'decline', carId, offerId };
    }
    return;
  }

  receipt(result: ClassifiedsResult, command: ClassifiedsAction, state: GameState, persisted: boolean): void {
    const at = 'id' in command ? command.id : 'carId' in command ? command.carId : '';
    const saved = result.ok && !persisted && ['buy', 'offer', 'advertise', 'accept', 'trade', 'report'].includes(command.kind) ? ' Saving is pending.' : '';
    this.receiptState = { ok: result.ok, message: result.message + saved, line: result.line, at, sold: result.ok && (command.kind === 'accept' || command.kind === 'trade') };
    if (result.ok && command.kind === 'offer' && state.classifieds.listings.find(entry => entry.id === command.id)?.status === 'open') this.offerFor = '';
    if (result.ok && (command.kind === 'accept' || command.kind === 'trade')) this.selectedCar = '';
    text(this.refs['register-announcement'], `${result.line ? result.line + ' ' : ''}${result.message}`);
    this.signature = ''; this.render(state);
  }

  render(state: GameState): void {
    this.state = state;
    const c = state.classifieds, listings = this.listings(state);
    if (!listings.some(listing => listing.id === this.selected)) this.selected = listings.find(listing => listing.status === 'open')?.id ?? listings[0]?.id ?? '';
    const listing = this.listing(state);
    const presence = listing ? classifiedPresence(state, listing.id) : { atCar: false, reason: '' };
    const minute = Math.floor(state.time / (CITY_DAY_SECONDS / 1440) / 10);
    const signature = JSON.stringify([this.current, this.selected, this.selectedCar, this.selectedModel, this.offer, this.offerFor, [...this.asking],
      this.confirmTrade, this.receiptState, c.revision, c.edition, state.player.cash, state.workshop.revision, state.workshop.cars.map(car => car.status),
      presence.atCar, state.classifiedVisit?.line, this.photosPending, minute, listing?.asking, listing?.patience]);
    if (signature === this.signature) return;
    this.signature = signature;
    const focused = document.activeElement as HTMLElement | null;
    const focusKey = focused && this.refs['classifieds-screen'].contains(focused) ? [focused.dataset.action, focused.dataset.value] as const : undefined;
    text(this.refs['register-date'], editionDate(Math.max(0, c.edition)));
    text(this.refs['register-edition'], `No. ${Math.max(0, c.edition) + 1} · 25¢`);
    text(this.refs['register-cash'], money(Math.max(0, state.player.cash)));
    text(this.refs['register-open-count'], String(listings.filter(entry => entry.status === 'open').length));
    text(this.refs['register-ad-count'], String(c.ads.length));
    text(this.refs['register-seen-count'], `${c.register.seen.length}/${CLASSIFIED_MODELS.length}`);
    const next = Math.max(0, editionTime(c.edition + 1) - state.time), hours = Math.floor(next / (CITY_DAY_SECONDS / 24));
    text(this.refs['register-next'], next <= 0 ? 'THE NEXT EDITION IS ON THE STREETS' : `NEXT EDITION AT 17:00 · ${hours ? `${hours} HR ` : ''}${Math.ceil(next % (CITY_DAY_SECONDS / 24) / (CITY_DAY_SECONDS / 1440))} MIN`);
    for (const tab of ['market', 'garage', 'book'] as const) {
      const button = this.refs[`register-tab-${tab}`];
      button.setAttribute('aria-selected', String(tab === this.current)); button.tabIndex = tab === this.current ? 0 : -1;
    }
    this.refs['classifieds-screen'].dataset.tab = this.current;
    this.refs['classifieds-screen'].dataset.visit = String(this.current === 'market' && presence.atCar);
    this.photosPending = false;
    if (this.current === 'market') { this.refs['register-page'].innerHTML = this.marketPage(state, listings); this.refs['register-desk'].innerHTML = this.marketDesk(state, listing, presence.atCar); }
    else if (this.current === 'garage') { this.refs['register-page'].innerHTML = this.garagePage(state); this.refs['register-desk'].innerHTML = this.soldReceipt() + this.garageDesk(state); }
    else { this.refs['register-page'].innerHTML = this.bookPage(state); this.refs['register-desk'].innerHTML = this.bookDesk(state); }
    if (this.photosPending && !this.photoFrame) this.photoFrame = window.requestAnimationFrame(() => {
      this.photoFrame = 0; if (this.state && !this.refs['classifieds-screen'].hidden) { this.signature = ''; this.render(this.state); }
    });
    if (focusKey?.[0]) this.focus(focusKey[0], focusKey[1]);
  }

  /** The kerbside sheet starts on its first open step; the paper starts on the chosen ad. */
  initialFocus(): HTMLElement | undefined {
    const root = this.refs['classifieds-screen'];
    return root.querySelector<HTMLElement>('.register-visit button:not(:disabled)')
      ?? root.querySelector<HTMLElement>('.register-page [aria-pressed="true"]') ?? undefined;
  }

  private focus(action: string, value?: string): void {
    const selector = `[data-action="${CSS.escape(action)}"]${value === undefined ? '' : `[data-value="${CSS.escape(value)}"]`}`;
    const target = this.refs['classifieds-screen'].querySelector<HTMLElement>(selector)
      ?? (action === 'classifieds-offer-step' ? this.refs['classifieds-screen'].querySelector<HTMLElement>('[data-action="classifieds-offer"]') : null);
    target?.focus({ preventScroll: true });
  }

  // ─── Photographs ──────────────────────────────────────────────────────────────────────────
  /** One photograph per frame keeps the paper responsive while the desk develops prints. */
  private photo(car: VehicleSnapshot, alt: string, budget: { left: number }): string {
    this.darkroom ??= new RegisterDarkroom();
    let url = this.darkroom.peek(car);
    if (url === undefined && budget.left > 0) { budget.left--; url = this.darkroom.photo(car); }
    if (url === undefined) { this.photosPending = true; return `<span class="register-photo developing" role="img" aria-label="${escape(alt)}, photograph developing"><i>DEVELOPING</i></span>`; }
    if (url === null) return `<span class="register-photo missing" role="img" aria-label="${escape(alt)}">${sign('car')}</span>`;
    return `<span class="register-photo"><img src="${url}" alt="${escape(alt)}" draggable="false"></span>`;
  }

  // ─── For sale ─────────────────────────────────────────────────────────────────────────────
  private listings(state: GameState): ClassifiedListing[] {
    return [...state.classifieds.listings].sort((a, b) => Number(b.status === 'open') - Number(a.status === 'open') || a.serial - b.serial);
  }
  private listing(state: GameState): ClassifiedListing | undefined { return state.classifieds.listings.find(listing => listing.id === this.selected); }
  private offerAmount(listing: ClassifiedListing): number {
    if (this.offerFor !== listing.id) {
      const guide = knownValuation(listing).value;
      this.offerFor = listing.id; this.offer = Math.max(25, Math.min(listing.asking, Math.round(Math.min(guide * .9, listing.asking * .9) / 25) * 25));
    }
    return Math.max(25, Math.min(listing.asking, this.offer));
  }
  private distance(state: GameState, listing: ClassifiedListing): string {
    const seller = sellerProfile(listing.seller)!, place = sellerPlacement(seller, vehicleDefinition(listing.modelId)!).car;
    const here = state.vehicles.find(car => car.id === state.player.vehicleId) ?? state.player;
    const metres = Math.hypot(place.x - here.x, place.z - here.z);
    return metres < 60 ? 'You are here' : metres < 1000 ? `${Math.round(metres / 10) * 10} m away` : `${(metres / 1000).toFixed(1)} km away`;
  }
  private marketPage(state: GameState, listings: ClassifiedListing[]): string {
    const c = state.classifieds, budget = { left: 1 };
    const open = countyOpen(state), countyClosed = (listing: ClassifiedListing) => sellerProfile(listing.seller)!.county && !open;
    const ads = listings.map(listing => {
      const copy = adCopy(listing), model = vehicleDefinition(listing.modelId)!, seller = sellerProfile(listing.seller)!;
      const stamp = listing.status === 'open' ? '' : ({ sold: 'SOLD', bought: 'YOURS', withdrawn: 'WITHDRAWN', stolen: 'STOLEN', reported: 'STRUCK OFF', open: '' })[listing.status];
      const circled = c.tracked === listing.id;
      return `<button type="button" class="register-ad tone-${copy.tone}" data-action="classifieds-select" data-value="${listing.id}" aria-pressed="${listing.id === this.selected}" data-status="${listing.status}"${circled ? ' data-circled="true"' : ''}>
        ${this.photo(listing.car, `Photograph of the ${listing.year} ${model.name}`, budget)}
        <span class="register-ad-head">${escape(copy.headline)}</span>
        <span class="register-ad-copy">${escape(copy.body)}</span>
        <span class="register-ad-price">${escape(copy.price)}</span>
        <span class="register-ad-contact">${escape(copy.contact)}</span>
        <span class="register-ad-meta"><span>${escape(seller.district.toUpperCase())}${seller.county ? ' · COUNTY' : ''}</span><span>${listing.status === 'open' ? escape(this.distance(state, listing)) : ''}</span></span>
        ${circled ? '<span class="register-ink-ring" aria-hidden="true"></span><span class="register-ink-note">CIRCLED · HELD FOR YOU</span>' : ''}
        ${stamp ? `<span class="register-stamp">${stamp}</span>` : ''}
        ${countyClosed(listing) && listing.status === 'open' ? '<span class="register-ad-closed">BELLWETHER COUNTY IS CLOSED TO YOU</span>' : ''}
      </button>`;
    }).join('');
    const wanted = c.wanted && vehicleDefinition(c.wanted.modelId);
    const column = c.column.length ? c.column.map(note => `<li data-kind="${note.kind}"><p>${escape(note.text)}</p><span>— ${escape(note.sign)}</span></li>`).join('')
      : '<li data-kind="notice"><p>Lost: one brown leather glove, Tannery Row bus shelter. Sentimental value. Reward.</p><span>— Box 31</span></li>';
    return `<div class="register-columns">
      <section class="register-ads" aria-label="Cars for sale">${ads || '<p class="register-empty">The motor classifieds are being set. Check back after 17:00.</p>'}</section>
      <aside class="register-side">
        ${wanted ? `<section class="register-wanted"><h3>WANTED</h3><p><strong>${escape(wanted.name.toUpperCase())}</strong>${c.wanted!.pkg ? ` in genuine <strong>${escape(FACTORY_PACKAGES[c.wanted!.pkg].name.toUpperCase())}</strong> trim` : ', any trim, good order'}. Private collector pays well over book for the right car.</p><span>Advertise it in this paper. Box ${c.wanted!.box}.</span></section>` : ''}
        <section class="register-personal"><h3>PERSONAL</h3><ul>${column}</ul></section>
        <section class="register-howto"><h3>BUYING PRIVATELY</h3><ol><li><b>Circle an ad.</b> You ring the seller, who holds the car for you until tomorrow’s paper.</li><li><b>Walk round it.</b> Five marked points: engine bay, both sides, rear, cabin. Press E at each.</li><li><b>Ask for the papers</b> and <b>a test drive.</b> Bring it back to the kerb.</li><li><b>Haggle.</b> Every seller has a floor. Some have secrets.</li></ol><p>Bell Auto stores what you buy. A full collection needs another bay first.</p></section>
      </aside>
    </div>`;
  }
  private findings(listing: ClassifiedListing): string {
    const notes = INSPECTION_POINTS.filter(point => discovered(listing, point)).map(point => [point, inspectionNotes(listing, point)] as const);
    if (!notes.length) return '<p class="register-muted">You haven’t seen the car yet. Everything above is the seller’s word.</p>';
    return `<dl class="register-findings">${notes.map(([point, list]) => `<div><dt>${escape(INSPECTION_LABEL[point])}</dt>${list.map((note: InspectionNote) => `<dd data-tone="${note.tone}">${note.tone === 'lie' ? sign('case-disputed') : ''}${escape(note.text)}</dd>`).join('')}</div>`).join('')}</dl>`;
  }
  private guide(listing: ClassifiedListing, value: Valuation): string {
    const word = dealWord(listing.asking, value.value);
    const rows: [string, string][] = [
      ['Book, new', money(value.book)], [`Age · ${value.age} yrs`, percent(value.ageFactor)], ['Distance', percent(value.mileFactor)],
      ['History', percent(value.historyFactor)], ['Factory trim', percent(value.packageFactor)], ['Condition', percent(value.condition.factor)],
    ];
    return `<section class="register-guide-box"><header><span>REGISTER PRICE GUIDE</span><strong>${money(value.value)}</strong></header>
      <p class="register-deal" data-deal="${word}">${DEAL[word]} at ${money(listing.asking)}</p>
      <table>${rows.map(([name, figure]) => `<tr><th scope="row">${escape(name)}</th><td>${figure}</td></tr>`).join('')}</table>
      <p class="register-muted">Based on the ad and what you have found. A seller’s word is only a word.</p></section>`;
  }
  private marketDesk(state: GameState, listing: ClassifiedListing | undefined, atCar: boolean): string {
    if (!listing) return '<div class="register-desk-empty"><strong>Nothing selected.</strong><p>Choose an advertisement.</p></div>';
    const seller = sellerProfile(listing.seller)!, model = vehicleDefinition(listing.modelId)!, copy = adCopy(listing);
    const value = knownValuation(listing), trim = listingTrim(listing.seed, listing.modelId), budget = { left: 1 };
    const known = discovered(listing, 'papers');
    const facts: [string, string][] = [
      ['Car', `${listing.year} ${model.name}`], ['Paint', paintName(listing.car.color)],
      ['Trim', trimWords(trim).join(', ') || 'Plain'], ['On the dash', km(dashKm(listing.car))],
      ['Keepers', known ? String(listing.owners) : listing.lies.includes('owners') ? '1 (the ad says)' : String(listing.owners)],
      ['Seller', `${seller.name} · ${KIND_HINT[seller.kind]}`], ['Where', `${cap(seller.address)}, ${seller.district}`], ['When', seller.hours],
    ];
    const receipt = this.receiptState && this.receiptState.at === listing.id ? this.receiptState : undefined;
    const quote = atCar ? state.classifiedVisit?.listingId === listing.id && state.classifiedVisit.line ? state.classifiedVisit.line : `“${seller.greeting}”` : '';
    const closed = listing.status !== 'open';
    let actions = '';
    if (closed) actions = `<p class="register-muted">${escape(({ sold: 'Another buyer got there first.', bought: 'You bought this car. It is in your Bell Auto collection.', withdrawn: 'The seller has withdrawn the advertisement.', stolen: 'This car was reported stolen.', reported: 'The Motor Trades Council struck this seller off the classifieds.', open: '' })[listing.status])}</p>`;
    else if (atCar) actions = this.visitSheet(state, listing, value);
    else {
      const tracked = state.classifieds.tracked === listing.id;
      actions = `<div class="register-actions">${tracked
        ? `<button type="button" class="register-primary" data-action="classifieds-untrack">${sign('close')}<span>Un-circle · clear the route</span></button><p class="register-muted">${escape(seller.short)} is holding the car for you until tomorrow evening’s paper. Follow the route to ${escape(seller.address)}.</p>`
        : `<button type="button" class="register-primary" data-action="classifieds-track" data-value="${listing.id}">${sign('phone')}<span>Circle it · ring ${escape(seller.short)}</span>${sign('right')}</button><p class="register-muted">You can circle one ad at a time. The seller holds it and the route appears on your map.</p>`}</div>`;
    }
    return `<article class="register-sheet${atCar ? ' visiting' : ''}">
      <header class="register-sheet-head"><span>${atCar ? 'AT THE KERB' : `AD ${String(listing.serial).padStart(4, '0')} · ${escape(seller.district.toUpperCase())}`}</span><h3>${escape(`${listing.year} ${model.name}`)}</h3><strong class="register-asking">${money(listing.asking)}</strong></header>
      ${atCar ? `<blockquote class="register-quote"><p>${escape(quote)}</p><cite>${escape(seller.name)}</cite></blockquote>` : this.photo(listing.car, `Photograph of the ${listing.year} ${model.name}`, budget)}
      ${receipt ? `<div class="register-receipt" data-ok="${receipt.ok}">${receipt.line && receipt.line !== quote ? `<p class="register-receipt-line">${escape(receipt.line)}</p>` : ''}<p>${escape(receipt.message)}</p></div>` : ''}
      ${actions}
      ${atCar ? '' : `<p class="register-ad-reprint">${escape(copy.headline)} — ${escape(copy.body)}</p>`}
      <dl class="register-facts">${facts.map(([name, figure]) => `<div><dt>${escape(name)}</dt><dd>${escape(figure)}</dd></div>`).join('')}</dl>
      <section class="register-known"><h4>What you have found</h4>${this.findings(listing)}</section>
      ${this.guide(listing, value)}
    </article>`;
  }
  private visitSheet(state: GameState, listing: ClassifiedListing, value: Valuation): string {
    const seller = sellerProfile(listing.seller)!, offer = this.offerAmount(listing);
    const checklist = INSPECTION_POINTS.map(point => {
      const done = discovered(listing, point);
      const control = point === 'papers' && !done ? `<button type="button" data-action="classifieds-papers" data-value="${listing.id}">Read the papers</button>`
        : point === 'drive' && !done ? `<button type="button" data-action="classifieds-drive" data-value="${listing.id}">${sign('car')}<span>Take it for a drive</span></button>`
          : `<small>${done ? 'Checked' : escape(POINT_HINT[point])}</small>`;
      return `<li data-done="${done}"><span class="register-check" aria-hidden="true">${done ? sign('case-verified') : ''}</span><span>${escape(cap(INSPECTION_LABEL[point].replace(/^the /, '').replace(/^a /, '')))}</span>${control}</li>`;
    }).join('');
    const caught = caughtLies(listing).filter(lie => !listing.confronted.includes(lie));
    const confront = seller.kind === 'hustler' && caught.length ? `<section class="register-confront"><h4>Put it to ${escape(seller.short)}</h4>${caught.map(lie => `<button type="button" data-action="classifieds-confront" data-value="${lie}">“${escape(LIE_NAMES[lie])}.”</button>`).join('')}</section>` : '';
    const report = seller.kind === 'hustler' && caughtLies(listing).length ? `<button type="button" class="register-report" data-action="classifieds-report" data-value="${listing.id}">${sign('witness')}<span>Report ${escape(seller.short)} to the Motor Trades Council</span></button>` : '';
    const minutes = Math.floor(VISIT.driveTime / 60), seconds = String(VISIT.driveTime % 60).padStart(2, '0');
    return `<div class="register-visit">
      <ol class="register-checklist" aria-label="Inspection checklist">${checklist}</ol>
      <p class="register-muted">A test drive lasts ${minutes}:${seconds}. ${escape(seller.short)} rides along; bring the car back to the kerb. You pay for any new damage.</p>
      <section class="register-haggle" aria-label="Make an offer">
        <div class="register-offer"><button type="button" data-action="classifieds-offer-step" data-value="-250" aria-label="Lower your offer by $250">−250</button><button type="button" data-action="classifieds-offer-step" data-value="-25" aria-label="Lower your offer by $25">−25</button><output aria-live="polite">${money(offer)}</output><button type="button" data-action="classifieds-offer-step" data-value="25" aria-label="Raise your offer by $25">+25</button><button type="button" data-action="classifieds-offer-step" data-value="250" aria-label="Raise your offer by $250">+250</button></div>
        <button type="button" class="register-primary" data-action="classifieds-offer" data-value="${listing.id}" ${offer >= listing.asking ? 'disabled' : ''}><span>Offer ${money(offer)}</span>${sign('right')}</button>
        <button type="button" class="register-buy" data-action="classifieds-buy" data-value="${listing.id}" ${state.player.cash < listing.asking ? 'aria-describedby="register-short"' : ''}><span>Pay the asking price · ${money(listing.asking)}</span></button>
        ${state.player.cash < listing.asking ? `<p id="register-short" class="register-muted">You have ${money(Math.max(0, state.player.cash))}. ${escape(seller.short)} wants cash.</p>` : ''}
        <p class="register-muted">${listing.patience <= 0 ? `${escape(seller.short)} has stopped haggling.` : `${escape(seller.short)} will hear ${listing.patience === 1 ? 'one more offer' : 'a few more offers'}.`} Guide: ${money(value.value)}.</p>
      </section>
      ${confront}${report}
      <button type="button" class="register-walk" data-action="classifieds-close">Walk away</button>
    </div>`;
  }

  // ─── Sell your car ────────────────────────────────────────────────────────────────────────
  private askingFor(state: GameState, record: PersonalCar): number {
    const set = this.asking.get(record.id); if (set !== undefined) return set;
    const ad = state.classifieds.ads.find(entry => entry.carId === record.id); if (ad) return ad.asking;
    return Math.max(25, Math.round(ownedValuation(state, record, workshopCar(state, record)).value * 1.08 / 25) * 25);
  }
  private garagePage(state: GameState): string {
    const cars = state.workshop.cars, budget = { left: 1 };
    if (!this.selectedCar || !cars.some(car => car.id === this.selectedCar)) this.selectedCar = cars.find(car => titled(car))?.id ?? cars[0]?.id ?? '';
    const l = state.classifieds.ledger, profit = l.earned - l.spent;
    const rows = cars.map(record => {
      const car = workshopCar(state, record), model = vehicleDefinition(car.modelId!)!, value = ownedValuation(state, record, car);
      const ad = state.classifieds.ads.find(entry => entry.carId === record.id), provenance = state.classifieds.provenance.find(entry => entry.carId === record.id);
      const status = !titled(record) ? 'BELL AUTO SLIP · NOT FOR SALE' : ad ? `ADVERTISED · ${ad.offers.length} OFFER${ad.offers.length === 1 ? '' : 'S'}` : record.status === 'stored' ? 'IN STORAGE · READY TO SELL' : 'OUT ON THE STREET';
      return `<button type="button" class="register-car" data-action="classifieds-select" data-value="car:${record.id}" aria-pressed="${record.id === this.selectedCar}" data-titled="${titled(record)}">
        ${this.photo(car, `Your ${model.name}`, budget)}
        <span class="register-car-name">${escape(model.name)}</span>
        <span class="register-car-status">${status}</span>
        <span class="register-car-value"><small>GUIDE</small>${money(value.value)}${provenance ? `<small>PAID ${money(provenance.paid)}</small>` : ''}</span>
      </button>`;
    }).join('');
    return `<div class="register-garage">
      <header class="register-section-head"><h3>Sell your car</h3><p>Cars bought at Bell Auto or through the Register carry a log book and can be sold on. Store the car at Bell Auto, place an ad for ${money(CLASSIFIED_FEES.ad)}, and buyers will ring while it runs: two editions. Collectors pay over the odds for factory trims, and for whatever the Wanted box is after.</p></header>
      <div class="register-cars">${rows || `<p class="register-empty">Your Bell Auto collection is empty. Buy something worth keeping.</p>`}</div>
      <section class="register-ledger"><h4>Your motor ledger</h4><dl>
        <div><dt>Bought through the Register</dt><dd>${l.bought}</dd></div><div><dt>Sold or traded</dt><dd>${l.sold}</dd></div>
        <div><dt>Spent</dt><dd>${money(l.spent)}</dd></div><div><dt>Taken in</dt><dd>${money(l.earned)}</dd></div>
        <div><dt>${profit >= 0 ? 'Ahead' : 'Behind'}</dt><dd data-tone="${profit >= 0 ? 'good' : 'fault'}">${money(Math.abs(profit))}</dd></div>
        <div><dt>Fair prices paid to people in need</dt><dd>${l.helped}</dd></div><div><dt>Crooked sellers reported</dt><dd>${l.reported}</dd></div>
      </dl></section>
    </div>`;
  }
  /** A sale or trade takes the car off the desk, so its receipt stands above whatever the desk shows next. */
  private soldReceipt(): string {
    const receipt = this.receiptState;
    return receipt?.sold ? `<div class="register-receipt" data-ok="true"><p>${escape(receipt.message)}</p></div>` : '';
  }
  private garageDesk(state: GameState): string {
    const record = state.workshop.cars.find(car => car.id === this.selectedCar);
    if (!record) return '<div class="register-desk-empty"><strong>No cars to sell.</strong><p>Buy a car through the Register or at Bell Auto first.</p></div>';
    const car = workshopCar(state, record), model = vehicleDefinition(car.modelId!)!, value = ownedValuation(state, record, car);
    const ad = state.classifieds.ads.find(entry => entry.carId === record.id), provenance = state.classifieds.provenance.find(entry => entry.carId === record.id);
    const seed = car.workshop?.appearanceSeed, pkg = provenance?.pkg ?? (seed === undefined ? null : factoryPackage(streetTrim(seed, model)));
    const trade = dealerOffer(ownedValuation(state, record).value), asking = this.askingFor(state, record);
    const receipt = this.receiptState && this.receiptState.at === record.id ? this.receiptState : undefined;
    const seller = provenance && sellerProfile(provenance.seller);
    let controls: string;
    if (!titled(record)) controls = `<p class="register-muted">This car was registered off the street with a Bell Auto slip. Without a log book, nobody will buy it from you.</p>`;
    else if (record.status !== 'stored') controls = `<p class="register-muted">Buyers collect from Tess Bell. Store the ${escape(model.name)} at Bell Auto to advertise it or trade it in.</p>`;
    else if (ad) controls = `<section class="register-your-ad"><header><span>YOUR AD · RUNS UNTIL EDITION ${ad.expires + 1}</span><strong>${money(ad.asking)}</strong></header>
        ${ad.offers.length ? `<ul class="register-offers">${ad.offers.map(offer => `<li data-collector="${offer.collector}"><p><strong>${money(offer.amount)}</strong> from ${escape(offer.buyer)}${offer.collector ? ' · COLLECTOR' : ''}</p><small>${offer.expires > state.time ? `Good for ${Math.max(1, Math.ceil((offer.expires - state.time) / (CITY_DAY_SECONDS / 1440) / 60))} more hours` : 'Lapsed'}</small><div><button type="button" class="register-primary" data-action="classifieds-accept" data-value="${record.id}|${offer.id}"><span>Accept · sell for ${money(offer.amount)}</span></button><button type="button" data-action="classifieds-decline" data-value="${record.id}|${offer.id}">Decline</button></div></li>`).join('')}</ul>`
          : '<p class="register-muted">No calls yet. Buyers ring every few hours while the ad runs. A price at or under the guide gets more calls.</p>'}
        <button type="button" data-action="classifieds-withdraw" data-value="${record.id}">Withdraw the ad</button></section>`;
    else controls = `<section class="register-place-ad"><h4>Place an ad</h4>
        <div class="register-offer"><button type="button" data-action="classifieds-ad-step" data-value="${record.id}|-250" aria-label="Lower your asking price by $250">−250</button><button type="button" data-action="classifieds-ad-step" data-value="${record.id}|-25" aria-label="Lower your asking price by $25">−25</button><output aria-live="polite">${money(asking)}</output><button type="button" data-action="classifieds-ad-step" data-value="${record.id}|25" aria-label="Raise your asking price by $25">+25</button><button type="button" data-action="classifieds-ad-step" data-value="${record.id}|250" aria-label="Raise your asking price by $250">+250</button></div>
        <p class="register-deal" data-deal="${dealWord(asking, value.value)}">${DEAL[dealWord(asking, value.value)]} against the guide</p>
        <button type="button" class="register-primary" data-action="classifieds-advertise" data-value="${record.id}" ${state.classifieds.ads.length >= CLASSIFIED_LIMITS.ads || state.player.cash < CLASSIFIED_FEES.ad ? 'disabled' : ''}><span>Print my ad · ${money(CLASSIFIED_FEES.ad)}</span>${sign('right')}</button>
        <p class="register-muted">${state.classifieds.ads.length >= CLASSIFIED_LIMITS.ads ? `You already have ${CLASSIFIED_LIMITS.ads} ads running.` : 'Runs in the next two editions.'}</p></section>`;
    const tradeControls = titled(record) && record.status === 'stored' ? this.confirmTrade === record.id
      ? `<div class="register-trade-confirm"><strong>Trade the ${escape(model.name)} to Tess for ${money(trade)}?</strong><p>The car and every part fitted to it leave your collection. This cannot be undone.</p><div><button type="button" data-action="classifieds-trade-cancel">Keep it</button><button type="button" class="register-danger" data-action="classifieds-trade" data-value="${record.id}">Trade it in</button></div></div>`
      : `<button type="button" class="register-trade" data-action="classifieds-trade" data-value="${record.id}">${sign('bell-auto')}<span>Trade it to Tess Bell today · ${money(trade)}</span></button>` : '';
    return `<article class="register-sheet">
      <header class="register-sheet-head"><span>${titled(record) ? 'LOG BOOK IN HAND' : 'BELL AUTO SLIP'}</span><h3>${escape(model.name)}</h3><strong class="register-asking">${money(value.value)}</strong></header>
      ${receipt ? `<div class="register-receipt" data-ok="${receipt.ok}"><p>${escape(receipt.message)}</p></div>` : ''}
      ${controls}${tradeControls}
      <dl class="register-facts">
        <div><dt>Paint</dt><dd>${escape(paintName(car.color, car.workshop))}</dd></div>
        <div><dt>Factory trim</dt><dd>${escape(packageName(pkg))}</dd></div>
        <div><dt>On the dash</dt><dd>${escape(km(dashKm(car)))}</dd></div>
        <div><dt>Condition</dt><dd>${Math.ceil(car.health)}%</dd></div>
        ${provenance ? `<div><dt>Bought from</dt><dd>${escape(seller?.name ?? 'a private seller')} for ${money(provenance.paid)}</dd></div><div><dt>Year</dt><dd>${provenance.year}</dd></div>` : ''}
        ${provenance?.revealed && provenance.lies.length ? `<div><dt>Tess found</dt><dd data-tone="lie">${escape(provenance.lies.map(lie => LIE_NAMES[lie]).join('. '))}.</dd></div>` : ''}
      </dl>
      <section class="register-guide-box"><header><span>REGISTER PRICE GUIDE</span><strong>${money(value.value)}</strong></header><table>
        <tr><th scope="row">Book, new</th><td>${money(value.book)}</td></tr><tr><th scope="row">Age · ${value.age} yrs</th><td>${percent(value.ageFactor)}</td></tr>
        <tr><th scope="row">Distance</th><td>${percent(value.mileFactor)}</td></tr><tr><th scope="row">History</th><td>${percent(value.historyFactor)}</td></tr>
        <tr><th scope="row">Factory trim</th><td>${percent(value.packageFactor)}</td></tr><tr><th scope="row">Condition</th><td>${percent(value.condition.factor)}</td></tr>
        <tr><th scope="row">Bell Auto parts</th><td>+${money(value.parts)}</td></tr></table>
        <p class="register-muted">Repairs at Bell Auto restore condition. A respray halves a factory-trim premium.</p></section>
    </article>`;
  }

  // ─── Spotter's book ───────────────────────────────────────────────────────────────────────
  private bookPage(state: GameState): string {
    const r = state.classifieds.register, seen = new Set(r.seen), owned = new Set(r.owned), trims = new Set(r.trims), ownedTrims = new Set(r.ownedTrims);
    const wanted = state.classifieds.wanted;
    const categories = [...new Set<string>([...CATEGORY_ORDER, ...CLASSIFIED_MODELS.map(model => model.category)])];
    const sections = categories.map(category => {
      const models = CLASSIFIED_MODELS.filter(model => model.category === category);
      if (!models.length) return '';
      return `<section class="register-shelf"><h4>${escape(CATEGORY_NAME[category] ?? category)} <small>${models.filter(model => seen.has(model.id)).length}/${models.length}</small></h4><div>${models.map(model => {
        const packages = FACTORY_PACKAGE_IDS.filter(pkg => pkg !== 'coachman' || TWO_TONE_BODIES.has(model.visual.body));
        const pips = packages.map(pkg => `<i data-state="${ownedTrims.has(`${model.id}|${pkg}`) ? 'owned' : trims.has(`${model.id}|${pkg}`) ? 'seen' : 'none'}" title="${escape(FACTORY_PACKAGES[pkg].name)}"></i>`).join('');
        const state_ = owned.has(model.id) ? 'owned' : seen.has(model.id) ? 'seen' : 'unseen';
        return `<button type="button" class="register-spot" data-action="classifieds-select" data-value="model:${model.id}" data-state="${state_}" aria-pressed="${model.id === this.selectedModel}"${wanted?.modelId === model.id ? ' data-wanted="true"' : ''}><span>${state_ === 'unseen' ? '— — —' : escape(model.name)}</span><span class="register-pips" aria-label="${packages.filter(pkg => trims.has(`${model.id}|${pkg}`)).length} of ${packages.length} factory trims spotted">${pips}</span></button>`;
      }).join('')}</div></section>`;
    }).join('');
    return `<div class="register-book"><header class="register-section-head"><h3>The spotter’s book</h3><p>Every road car Bell Auto can keep, as it has appeared in these pages. Ink a model when it is advertised; ring it when you own one. The small marks are its factory trims, which change hands for well over book.</p></header>${sections}</div>`;
  }
  private bookDesk(state: GameState): string {
    const r = state.classifieds.register, model = this.selectedModel ? vehicleDefinition(this.selectedModel) : undefined;
    const seen = new Set(r.seen), trims = new Set(r.trims), ownedTrims = new Set(r.ownedTrims);
    const detail = model && seen.has(model.id) ? `<section class="register-model"><h4>${escape(model.name)}</h4><p>${escape(model.category.toUpperCase())} · ${Math.round(model.spec.topSpeed * 3.6)} km/h · seats ${model.seats}</p><ul>${FACTORY_PACKAGE_IDS.filter(pkg => pkg !== 'coachman' || TWO_TONE_BODIES.has(model.visual.body)).map(pkg => `<li data-state="${ownedTrims.has(`${model.id}|${pkg}`) ? 'owned' : trims.has(`${model.id}|${pkg}`) ? 'seen' : 'none'}">${escape(FACTORY_PACKAGES[pkg].name)}</li>`).join('')}</ul></section>`
      : model ? '<section class="register-model"><h4>Not yet seen</h4><p>Nobody has advertised one in the Register yet. Keep reading.</p></section>' : '';
    return `<article class="register-sheet">
      <header class="register-sheet-head"><span>THE SPOTTER’S BOOK</span><h3>${r.seen.length} of ${CLASSIFIED_MODELS.length} seen</h3><strong class="register-asking">${r.owned.length} owned</strong></header>
      ${detail}
      <section class="register-packages"><h4>Factory trims to look for</h4><dl>${FACTORY_PACKAGE_IDS.map(pkg => `<div><dt>${escape(FACTORY_PACKAGES[pkg].name)} <small>+${Math.round(FACTORY_PACKAGES[pkg].premium * 100)}%</small></dt><dd>${escape(PACKAGE_SPOT[pkg])}</dd></div>`).join('')}</dl>
      <p class="register-muted">The trim tag under the dash proves it. Badges can be faked; tags can’t. ${r.trims.length} spotted, ${r.ownedTrims.length} owned.</p></section>
    </article>`;
  }

  close(): void {
    window.cancelAnimationFrame(this.photoFrame); this.photoFrame = 0;
    this.darkroom?.release();
    this.state = undefined; this.signature = ''; this.receiptState = undefined; this.confirmTrade = ''; this.offerFor = '';
  }
  dispose(): void { this.close(); this.darkroom?.dispose(); this.darkroom = undefined; }
}
