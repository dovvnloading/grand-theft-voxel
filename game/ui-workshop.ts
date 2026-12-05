import type { GameState, VehicleSnapshot, WorldDefinition } from './core/types';
import { quoteWorkshop, workshopAccess, workshopCar, workshopRegistrationVehicle } from './core/workshop';
import { resolveVehicleModel, vehicleDefinition, vehicleSpec } from './vehicle-catalog';
import { buildWithPart, freshVehicleBuild, WORKSHOP_GROUPS, WORKSHOP_LIMITS, WORKSHOP_ORIGINAL_PAINT_PRICE, WORKSHOP_PAINTS, WORKSHOP_PARTS,
  WORKSHOP_STOCK, workshopMultipliers, type PersonalCar, type WorkshopAction, type WorkshopQuote } from './workshop';
import { WorkshopStudio } from './render/workshop-studio';
import { sign } from './ui-art';

const money = (value: number) => '$' + Math.max(0, Math.ceil(value)).toLocaleString('en-US');
const hex = (color: number) => '#' + color.toString(16).padStart(6, '0');
const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const text = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
const groupName = { engine: 'Gearing', handling: 'Suspension', brakes: 'Brakes', body: 'Bodywork' };
const bellMark = `<svg viewBox="0 0 68 68" fill="none" aria-hidden="true"><circle cx="34" cy="34" r="30" stroke="currentColor" stroke-width="1.5"/><circle cx="34" cy="34" r="25" stroke="currentColor" stroke-width=".6"/><path d="M20 41h28M24 39V29c0-6 4-10 10-10s10 4 10 10v10m-13 7h6M34 15v4M18 49l32-32" stroke="currentColor" stroke-width="2.2" stroke-linecap="square"/><path d="m45 13 10 10M13 45l10 10" stroke="currentColor" stroke-width="3"/></svg>`;

export const workshopDialog = `<section id="workshop-screen" class="modal workshop-panel" role="dialog" aria-modal="true" aria-labelledby="workshop-title" hidden>
  <header class="workshop-masthead"><div class="workshop-brand">${bellMark}<div><p>INDEPENDENT MOTOR ENGINEERS · EST. 1978</p><h2 id="workshop-title">BELL AUTO</h2><span>A GOOD CAR IS WORTH KEEPING.</span></div></div><div class="workshop-wallet"><span>AVAILABLE CASH</span><strong id="workshop-cash">$0</strong></div><button type="button" class="workshop-close" data-action="workshop-close" aria-label="Close personal garage">${sign('close')}<span>CLOSE</span></button></header>
  <div class="workshop-location-bar"><div><span class="workshop-status-light" aria-hidden="true"></span><strong id="workshop-access-status">PERSONAL GARAGE</strong><span class="workshop-location-divider">/</span><span>BELL AUTO · BREAKWATER</span></div><button type="button" data-action="workshop-route">${sign('pin')}<span>Route to the workshop</span>${sign('right')}</button></div>
  <p id="workshop-access-note" class="workshop-access-note"></p>
  <div class="workshop-layout">
    <aside class="workshop-collection" aria-label="Your garage and used cars">
      <nav class="workshop-categories" aria-label="Choose a vehicle collection"><button type="button" data-action="workshop-category" data-value="garage" aria-pressed="true">Your garage <b id="workshop-owned-count">0</b></button><button type="button" data-action="workshop-category" data-value="stock" aria-pressed="false">Used stock <b>${WORKSHOP_STOCK.length}</b></button></nav>
      <div class="workshop-shelf-heading"><span id="workshop-list-title">YOUR KEEPERS</span><span id="workshop-capacity">0 / 2</span></div>
      <nav id="workshop-cars" class="workshop-cars" aria-label="Select a vehicle"></nav>
      <div id="workshop-empty" class="workshop-empty"><span>${sign('car')}</span><strong>Make the next one yours.</strong><p>Bring an eligible road car to Bell Auto, or choose one from Tess’s used stock.</p><button type="button" data-action="workshop-category" data-value="stock">Browse used cars ${sign('right')}</button></div>
      <div class="workshop-storage"><div><span>RESERVED STORAGE</span><strong id="workshop-bays">2 BAYS</strong></div><div id="workshop-bay-marks" class="workshop-bay-marks" aria-hidden="true"></div><button type="button" id="workshop-slot" data-action="workshop-commit" data-value="slot" aria-describedby="workshop-slot-note"><span>Add a storage bay</span><b id="workshop-slot-price">$600</b></button><p id="workshop-slot-note">Keep up to six personal vehicles.</p></div>
      <div class="workshop-shelf-signoff"><span>TESS BELL / PROPRIETOR</span><p>“Build the car you need.<br>Then learn to drive it.”</p></div>
    </aside>
    <article class="workshop-inspection" aria-labelledby="workshop-car-name">
      <header class="workshop-car-heading"><div><p><span id="workshop-car-kind">PERSONAL GARAGE</span><span id="workshop-car-number">BELL AUTO / 98</span></p><h3 id="workshop-car-name">Room for something good.</h3></div><span id="workshop-car-status" class="workshop-car-status">WELCOME</span></header>
      <div id="workshop-inspection-scroll" class="workshop-inspection-scroll" data-scroll-panel tabindex="0" role="region" aria-label="Vehicle inspection and customization">
        <div class="workshop-bay"><div class="workshop-stage-label"><span>INSPECTION BAY / 01</span><strong id="workshop-preview-status">CURRENT BUILD</strong></div><div class="workshop-bay-rule" aria-hidden="true"></div><div class="workshop-bay-word" aria-hidden="true">BELL</div><div id="workshop-stage" class="workshop-stage" role="img" aria-label="Vehicle inspection"></div><div id="workshop-stage-fallback" class="workshop-stage-fallback" hidden>${sign('car')}<strong id="workshop-fallback-name">Vehicle inspection</strong><p>The 3D inspection is unavailable.<br>All vehicle details and workshop services remain available.</p></div><div class="workshop-view-controls" role="group" aria-label="Rotate vehicle preview"><button type="button" data-action="workshop-turn-left" aria-label="Rotate vehicle left">${sign('left')}<span>TURN</span></button><div><button type="button" data-action="workshop-view" data-value="front">FRONT</button><button type="button" data-action="workshop-view" data-value="side">SIDE</button><button type="button" data-action="workshop-view" data-value="rear">REAR</button></div><button type="button" data-action="workshop-turn-right" aria-label="Rotate vehicle right"><span>TURN</span>${sign('right')}</button></div><p class="workshop-drag-note">Drag to inspect · previews do not change your car</p></div>
        <div class="workshop-vitals"><div><span>BODY CONDITION</span><strong id="workshop-condition">—</strong><i class="workshop-condition-track"><b id="workshop-condition-fill"></b></i></div><div><span>DISTANCE TRAVELLED</span><strong id="workshop-mileage">—</strong></div><div><span>SEATS / INCLUDING DRIVER</span><strong id="workshop-seats">—</strong></div></div>
        <nav class="workshop-sections" aria-label="Vehicle information"><button type="button" data-action="workshop-section" data-value="overview" aria-pressed="true">01 <span>The car</span></button><button type="button" data-action="workshop-section" data-value="paint" aria-pressed="false">02 <span>Paint</span></button><button type="button" data-action="workshop-section" data-value="tuning" aria-pressed="false">03 <span>Setup</span></button></nav>
        <div id="workshop-overview" class="workshop-section"><div class="workshop-editor-heading"><span>YOUR CAR. YOUR WAY HOME.</span><span id="workshop-provenance"></span></div><p id="workshop-description" class="workshop-description">Two reserved bays, honest work and something worth coming back for.</p><dl id="workshop-fitted" class="workshop-fitted"></dl><p class="workshop-small-note">Bought parts belong to this car. Refit those parts or return to factory specification at no charge.</p></div>
        <div id="workshop-paint" class="workshop-section" hidden><div class="workshop-editor-heading"><span>THE PAINT BOOK</span><span id="workshop-paint-name">ORIGINAL FINISH</span></div><p class="workshop-section-intro">Twelve period finishes. Choose a swatch to see it on this car.</p><div id="workshop-paints" class="workshop-paints" role="group" aria-label="Preview a paint finish"></div><button type="button" id="workshop-original-paint" class="workshop-original" data-action="workshop-paint" data-value="original"><i id="workshop-original-swatch" aria-hidden="true"></i><span>Original finish</span><b>${money(WORKSHOP_ORIGINAL_PAINT_PRICE)}</b></button><p class="workshop-small-note">Respraying changes the finish. Dents, worn tires and broken lights still need a repair.</p></div>
        <div id="workshop-tuning" class="workshop-section" hidden><div class="workshop-editor-heading"><span>SET IT UP FOR YOUR ROAD</span><span>CHOOSE A PART TO PREVIEW</span></div><p class="workshop-section-intro">Every setup has a tradeoff. Your current parts stay on the car until you approve the work.</p><div id="workshop-parts" class="workshop-parts"></div></div>
        <section id="workshop-comparison" class="workshop-comparison" aria-labelledby="workshop-comparison-title"><header><h4 id="workshop-comparison-title">On the road</h4><span>SETUP BEFORE DAMAGE &amp; TIRE WEAR</span></header><table><thead><tr><th scope="col">CHARACTERISTIC</th><th scope="col">CURRENT</th><th scope="col">PREVIEW</th></tr></thead><tbody id="workshop-stats"></tbody></table><p id="workshop-performance-note">A different setup changes the way the car drives. It does not restore its condition.</p></section>
      </div>
    </article>
    <aside class="workshop-order" aria-label="Workshop quote and services">
      <div class="workshop-order-mast"><span>ESTIMATE / NO OBLIGATION</span><strong id="workshop-order-number">BA–0001</strong></div>
      <div class="workshop-order-body"><div class="workshop-order-kicker"><span>WORK ORDER</span><span id="workshop-order-state">READY</span></div><h3 id="workshop-order-title">Choose your car.</h3><p id="workshop-order-description">Inspect your collection or take a look at the used stock.</p><dl class="workshop-totals"><div><dt>WORK &amp; PARTS</dt><dd id="workshop-total">—</dd></div><div><dt>CASH AFTER</dt><dd id="workshop-after">—</dd></div></dl><button type="button" id="workshop-primary" class="workshop-primary" data-action="workshop-commit" data-value="primary" aria-describedby="workshop-offer-note" disabled><span>Choose a vehicle</span>${sign('right')}</button><p id="workshop-offer-note" class="workshop-offer-note"></p><button type="button" id="workshop-reset" class="workshop-reset" data-action="workshop-reset" hidden>Discard this preview</button><div id="workshop-receipt" class="workshop-receipt" hidden><strong id="workshop-receipt-title"></strong><p id="workshop-receipt-copy"></p></div></div>
      <section id="workshop-services" class="workshop-services"><header><h4>Keep it running.</h4><span>SERVICE &amp; STORAGE</span></header><div id="workshop-service-buttons"></div><p id="workshop-service-note">Repairs, towing and storage are quoted separately.</p><button type="button" id="workshop-release" class="workshop-release" data-action="workshop-release" aria-describedby="workshop-release-note">Release this stored car</button><p id="workshop-release-note" class="workshop-release-note"></p><div id="workshop-release-confirm" class="workshop-release-confirm" hidden><strong id="workshop-release-name"></strong><p id="workshop-release-warning">This permanently removes the car and every part you bought for it from your collection. You receive no refund. The free bay remains yours.</p><div><button type="button" data-action="workshop-release-cancel">Keep my car</button><button type="button" id="workshop-release-final" aria-describedby="workshop-release-name workshop-release-warning workshop-release-reason" data-action="workshop-commit" data-value="release">Release permanently</button></div><p id="workshop-release-reason"></p></div></section>
      <div class="workshop-order-foot"><span class="workshop-guarantee">BELL AUTO</span><p>One car, one identity.<br>Your build goes wherever you do.</p><span>BREAKWATER · VESPER BAY</span></div>
    </aside>
  </div>
  <footer class="workshop-footer"><span>PAINT · PERFORMANCE · REPAIR · SAFE KEEPING</span><span><kbd>ESC</kbd> CLOSE <i></i> <kbd>TAB</kbd> BROWSE</span></footer>
  <p id="workshop-announcement" class="workshop-announcement" role="status" aria-live="polite" aria-atomic="true"></p>
</section>`;

type Category = 'garage' | 'stock';
type Section = 'overview' | 'paint' | 'tuning';
type Entry = { key: string; car: VehicleSnapshot; owned?: PersonalCar; sale?: typeof WORKSHOP_STOCK[number]; current?: boolean };
const serviceNames = { store: 'Store in your garage', retrieve: 'Bring to the apron', recover: 'Tow back to storage', repair: 'Full workshop repair' };

/** Detached previews; the root dispatches only an explicit quoted action. */
export class WorkshopView {
  selected = '';
  private currentCategory: Category = 'garage';
  private currentSection: Section = 'overview';
  private state?: GameState;
  private pending?: WorkshopAction;
  private primary?: WorkshopAction;
  private submitted?: WorkshopAction;
  private focusAfterReceipt = false;
  private releaseConfirmation?: string;
  private signature = '';
  private studio?: WorkshopStudio;
  private previewFailed = false;
  private previewFrame = 0;
  private receiptTimer = 0;
  private compact = false;
  private readonly rows = new Map<string, HTMLButtonElement>();
  private readonly abort = new AbortController();

  constructor(private readonly refs: Record<string, HTMLElement>, private readonly world: WorldDefinition) {
    refs['workshop-paints'].innerHTML = WORKSHOP_PAINTS.map(paint => `<button type="button" data-action="workshop-paint" data-value="${paint.id}" aria-pressed="false" aria-label="Preview ${escape(paint.name)}, ${money(paint.price)}"><i style="--workshop-swatch:${hex(paint.color)}" aria-hidden="true"><span>✓</span></i><span>${escape(paint.name)}</span><b>${money(paint.price)}</b></button>`).join('');
    refs['workshop-parts'].innerHTML = WORKSHOP_GROUPS.map((group, index) => `<fieldset class="workshop-part-group"><legend><span>0${index + 1}</span>${groupName[group]}</legend>${WORKSHOP_PARTS.filter(part => part.group === group).map(part => `<button type="button" class="workshop-part" data-action="workshop-part" data-value="${part.id}" aria-pressed="false"><span class="workshop-part-radio" aria-hidden="true"></span><span class="workshop-part-copy"><strong>${escape(part.name)}</strong><small>${escape(part.description)}</small><span class="workshop-part-state"></span></span><b>${money(part.price)}</b></button>`).join('')}</fieldset>`).join('');
    refs['workshop-service-buttons'].innerHTML = (['repair', 'store', 'retrieve', 'recover'] as const).map(kind => `<div class="workshop-service-row" data-service="${kind}"><button type="button" id="workshop-service-${kind}" data-action="workshop-commit" data-value="${kind}" aria-describedby="workshop-service-${kind}-reason"><span>${serviceNames[kind]}</span><b></b></button><p id="workshop-service-${kind}-reason"></p></div>`).join('');
    for (const element of refs['workshop-service-buttons'].querySelectorAll<HTMLElement>('[id]')) refs[element.id] = element;
    window.addEventListener('resize', () => this.resizeLayout(), { signal: this.abort.signal });
  }

  open(state: GameState): void {
    this.close(); this.state = state; this.currentCategory = 'garage'; this.currentSection = 'overview';
    const entries = this.entries(state, 'garage');
    this.selected = entries.find(entry => entry.car.id === state.player.vehicleId || entry.current)?.key ?? entries[0]?.key ?? '';
    if (!this.selected) { this.currentCategory = 'stock'; this.selected = this.entries(state, 'stock')[0]?.key ?? ''; }
    this.previewFailed = false; this.refs['workshop-screen'].dataset.preview = 'ready';
    this.refs['workshop-stage'].hidden = false; this.refs['workshop-stage-fallback'].hidden = true;
    this.refs['workshop-receipt'].hidden = true; text(this.refs['workshop-announcement'], '');
    this.compact = window.matchMedia('(max-width: 760px), (max-height: 560px)').matches;
    this.render(state);
    this.refs['workshop-cars'].scrollTop = this.refs['workshop-cars'].scrollLeft = 0;
    this.refs['workshop-inspection-scroll'].scrollTop = 0;
    this.previewFrame = window.requestAnimationFrame(() => { this.previewFrame = 0; if (this.state) this.render(this.state); });
  }

  category(category: string, state: GameState): void {
    if (category !== 'garage' && category !== 'stock') return;
    this.currentCategory = category; this.releaseConfirmation = undefined;
    const entries = this.entries(state, category);
    if (!entries.some(entry => entry.key === this.selected)) this.selected = entries[0]?.key ?? '';
    this.pending = undefined; this.signature = ''; this.render(state);
    this.refs['workshop-cars'].scrollTop = this.refs['workshop-cars'].scrollLeft = 0;
  }
  select(id: string, state: GameState): void {
    if (!this.entries(state, this.currentCategory).some(entry => entry.key === id)) return;
    if (id === this.selected && !this.releaseConfirmation) return;
    this.selected = id; this.pending = undefined; this.releaseConfirmation = undefined; this.signature = ''; this.render(state);
    this.refs['workshop-inspection-scroll'].scrollTop = 0;
  }
  section(section: string, state: GameState): void {
    if (!['overview', 'paint', 'tuning'].includes(section)) return;
    this.currentSection = section as Section; this.signature = ''; this.render(state);
  }
  choosePaint(paintId: string, state: GameState): void {
    const entry = this.entry(state);
    if (!entry || paintId !== 'original' && !WORKSHOP_PAINTS.some(paint => paint.id === paintId)) return;
    this.releaseConfirmation = undefined;
    this.pending = { kind: 'paint', id: entry.owned?.id ?? entry.car.id, paintId };
    this.signature = ''; this.render(state);
    text(this.refs['workshop-announcement'], `${paintId === 'original' ? 'Original finish' : WORKSHOP_PAINTS.find(paint => paint.id === paintId)!.name} previewed. Approve the work order to apply it.`);
  }
  choosePart(partId: string, state: GameState): void {
    const entry = this.entry(state), part = WORKSHOP_PARTS.find(candidate => candidate.id === partId);
    if (!entry || !part) return;
    this.releaseConfirmation = undefined;
    this.pending = { kind: 'fit', id: entry.owned?.id ?? entry.car.id, partId };
    this.signature = ''; this.render(state);
    text(this.refs['workshop-announcement'], `${part.name} previewed. ${part.description} Approve the work order to fit it.`);
  }
  resetPreview(state: GameState): void { this.pending = undefined; this.signature = ''; this.render(state); }

  action(name: string): WorkshopAction | undefined {
    const entry = this.state && this.entry(this.state);
    let action: WorkshopAction | undefined;
    if (name === 'release' && entry?.owned && this.releaseConfirmation === entry.owned.id && quoteWorkshop(this.state!, this.world, { kind: 'release', id: entry.owned.id }).ok) action = { kind: 'release', id: entry.owned.id };
    else if (name === 'slot') action = { kind: 'slot' };
    else if (name === 'primary' || name === 'paint' || name === 'fit') action = this.primary;
    else if (name === 'register' && entry?.current) action = { kind: 'register' };
    else if (name === 'buy' && entry?.sale) action = { kind: 'buy', modelId: entry.sale.modelId };
    else if (entry?.owned && ['store', 'retrieve', 'repair', 'recover'].includes(name))
      action = { kind: name as 'store' | 'retrieve' | 'repair' | 'recover', id: entry.owned.id };
    this.submitted = action && structuredClone(action);
    return action && structuredClone(action);
  }
  private entries(state: GameState, category: Category): Entry[] {
    if (category === 'stock') return WORKSHOP_STOCK.flatMap(sale => {
      const model = vehicleDefinition(sale.modelId); if (!model) return [];
      return [{ key: `stock:${sale.modelId}`, sale, car: { id: `preview-${model.id}`, kind: model.kind, modelId: model.id,
        x: 0, z: 0, heading: 0, color: model.spec.color, health: 100 } }];
    });
    const entries: Entry[] = state.workshop.cars.map(owned => ({ key: `owned:${owned.id}`, owned, car: workshopCar(state, owned) }));
    const current = workshopRegistrationVehicle(state);
    if (current && !entries.some(entry => entry.car.id === current.id)) entries.unshift({ key: 'current', car: current, current: true });
    return entries;
  }
  private entry(state: GameState): Entry | undefined { return this.entries(state, this.currentCategory).find(entry => entry.key === this.selected); }
  private preview(entry: Entry): VehicleSnapshot {
    const car = structuredClone(entry.car), build = car.workshop ?? freshVehicleBuild(car.color), pending = this.pending;
    if (pending?.kind === 'fit') car.workshop = buildWithPart(build, pending.partId);
    else if (pending?.kind === 'paint') {
      car.workshop = { ...build, paint: pending.paintId };
      car.color = pending.paintId === 'original' ? build.originalColor : WORKSHOP_PAINTS.find(paint => paint.id === pending.paintId)?.color ?? car.color;
    }
    return car;
  }
  render(state: GameState): void {
    this.state = state;
    const entries = this.entries(state, this.currentCategory);
    if (!entries.some(entry => entry.key === this.selected)) { this.selected = entries[0]?.key ?? ''; this.pending = undefined; }
    const entry = entries.find(candidate => candidate.key === this.selected), access = workshopAccess(state, this.world);
    const signature = JSON.stringify([this.selected, this.currentCategory, this.currentSection, this.pending, this.releaseConfirmation, state.player.cash,
      state.player.vehicleId, state.workshop, entries.map(candidate => [candidate.car.id, candidate.car.health, candidate.car.damage, candidate.car.workshop]), access]);
    if (signature === this.signature) { if (entry) this.ensurePreview(this.preview(entry)); return; }
    this.signature = signature;
    const focused = document.activeElement as HTMLElement | null;
    text(this.refs['workshop-cash'], money(state.player.cash));
    text(this.refs['workshop-access-status'], access.ok ? 'WORKSHOP OPEN' : 'GARAGE LEDGER');
    this.refs['workshop-screen'].dataset.access = access.ok ? 'open' : 'ledger';
    text(this.refs['workshop-access-note'], access.ok ? 'Park on Bell Auto’s south apron, step out, and use the service counter. Stored cars can be worked on here, too.' : access.message);
    text(this.refs['workshop-owned-count'], String(state.workshop.cars.length));
    text(this.refs['workshop-capacity'], `${state.workshop.cars.length} / ${state.workshop.slots}`);
    text(this.refs['workshop-list-title'], this.currentCategory === 'stock' ? 'TESS’S USED STOCK' : 'YOUR KEEPERS');
    for (const button of this.refs['workshop-screen'].querySelectorAll<HTMLButtonElement>('[data-action="workshop-category"]')) button.setAttribute('aria-pressed', String(button.dataset.value === this.currentCategory));
    this.renderList(entries, state); this.renderStorage(state);
    text(this.refs['workshop-order-number'], `BA–${String(state.workshop.revision + 1).padStart(4, '0')}`);
    for (const section of ['overview', 'paint', 'tuning'] as const) this.refs[`workshop-${section}`].hidden = this.currentSection !== section;
    for (const button of this.refs['workshop-screen'].querySelectorAll<HTMLButtonElement>('[data-action="workshop-section"]')) button.setAttribute('aria-pressed', String(button.dataset.value === this.currentSection));
    this.refs['workshop-inspection-scroll'].hidden = !entry;
    if (entry) this.renderEntry(entry, state);
    else {
      this.primary = undefined; text(this.refs['workshop-car-name'], 'Room for something good.');
      text(this.refs['workshop-car-status'], 'NO PERSONAL CARS'); text(this.refs['workshop-order-title'], 'Make the next one yours.');
      text(this.refs['workshop-order-description'], 'Bring a road car to Bell Auto or browse Tess’s used stock. Your first two bays are already reserved.');
      this.renderQuote(undefined, state, 'Choose a vehicle'); this.refs['workshop-services'].hidden = true;
    }
    if (this.focusAfterReceipt || focused && this.refs['workshop-screen'].contains(focused) && (focused.matches(':disabled') || focused.closest('[hidden]'))) this.rows.get(this.selected)?.focus({ preventScroll: true });
    this.focusAfterReceipt = false;
  }

  private renderList(entries: Entry[], state: GameState): void {
    const list = this.refs['workshop-cars'], valid = new Set(entries.map(entry => entry.key));
    for (const [key, row] of this.rows) if (!valid.has(key)) { row.remove(); this.rows.delete(key); }
    entries.forEach((entry, index) => {
      let row = this.rows.get(entry.key);
      if (!row) {
        row = document.createElement('button'); row.type = 'button'; row.className = 'workshop-car-row';
        row.dataset.action = 'workshop-select'; row.dataset.value = entry.key;
        row.innerHTML = `<span class="workshop-row-number"></span><span class="workshop-row-car" aria-hidden="true">${sign('car')}</span><span class="workshop-row-copy"><strong></strong><small></small><span></span></span><b class="workshop-row-price"></b>`;
        this.rows.set(entry.key, row);
      }
      if (list.children[index] !== row) list.insertBefore(row, list.children[index] ?? null);
      const model = resolveVehicleModel(entry.car);
      text(row.querySelector('.workshop-row-number')!, String(index + 1).padStart(2, '0'));
      text(row.querySelector('strong')!, model.name);
      text(row.querySelector('small')!, entry.sale ? model.category.toUpperCase() : this.status(entry, state));
      text(row.querySelector('.workshop-row-copy > span')!, entry.sale ? 'Serviced · ready for a new owner' : entry.current ? 'NOT YET IN YOUR COLLECTION' : `${Math.ceil(entry.car.health)}% CONDITION`);
      text(row.querySelector('.workshop-row-price')!, entry.sale ? money(entry.sale.price) : entry.current ? 'ADD' : '');
      (row.querySelector('.workshop-row-car') as HTMLElement).style.setProperty('--workshop-car-color', hex(entry.car.color));
      row.setAttribute('aria-pressed', String(entry.key === this.selected)); row.dataset.condition = entry.car.health <= 0 ? 'wrecked' : 'sound';
    });
    this.refs['workshop-empty'].hidden = entries.length > 0;
  }
  private status(entry: Entry, state: GameState): string {
    if (entry.sale) return 'USED STOCK';
    if (entry.car.health <= 0 || entry.car.damage?.exploded) return entry.owned?.status === 'stored' ? 'WRECKED · IN STORAGE' : 'WRECKED · RECOVERABLE';
    if (entry.car.id === state.player.vehicleId) return entry.owned ? 'YOUR CURRENT CAR' : 'CURRENT ROAD CAR';
    if (entry.current) return 'ON THE SERVICE APRON';
    if (state.safehouse.garage?.id === entry.car.id) return 'AT FLAT 4';
    if (state.crownAccess?.stored?.id === entry.car.id) return 'CROWN MOTOR POOL';
    return entry.owned?.status === 'stored' ? 'SAFE IN STORAGE' : 'OUT IN THE WORLD';
  }
  private renderStorage(state: GameState): void {
    text(this.refs['workshop-bays'], `${state.workshop.slots} BAYS`);
    const marks = Array.from({ length: WORKSHOP_LIMITS.maxSlots }, (_, index) => `<i class="${index < state.workshop.cars.length ? 'occupied' : index < state.workshop.slots ? 'available' : 'locked'}"></i>`).join('');
    if (this.refs['workshop-bay-marks'].innerHTML !== marks) this.refs['workshop-bay-marks'].innerHTML = marks;
    const quote = quoteWorkshop(state, this.world, { kind: 'slot' }), full = state.workshop.slots >= WORKSHOP_LIMITS.maxSlots;
    const button = this.refs['workshop-slot'] as HTMLButtonElement;
    button.disabled = !quote.ok; text(button.querySelector('span')!, full ? 'All six bays reserved' : 'Add a storage bay');
    text(this.refs['workshop-slot-price'], full ? 'MAX' : money(quote.cost));
    text(this.refs['workshop-slot-note'], full ? 'Your full personal collection stays with the save.' : quote.ok ? 'One additional personal vehicle. No recurring storage fee.' : quote.message);
  }
  private renderEntry(entry: Entry, state: GameState): void {
    const model = resolveVehicleModel(entry.car), preview = this.preview(entry), build = preview.workshop ?? freshVehicleBuild(preview.color);
    text(this.refs['workshop-car-name'], model.name);
    text(this.refs['workshop-car-kind'], `${model.category.toUpperCase()} / ${model.visual.body.replaceAll('-', ' ').toUpperCase()}`);
    text(this.refs['workshop-car-number'], entry.sale ? 'CHECKED USED STOCK' : entry.owned ? `PERSONAL / ${entry.owned.id.replace('personal-', '').padStart(3, '0')}` : 'CURRENT VEHICLE');
    text(this.refs['workshop-car-status'], this.status(entry, state)); text(this.refs['workshop-fallback-name'], model.name);
    text(this.refs['workshop-preview-status'], this.pending ? 'PREVIEW · NOT FITTED' : 'CURRENT BUILD');
    this.refs['workshop-preview-status'].dataset.pending = String(!!this.pending);
    text(this.refs['workshop-condition'], `${Math.ceil(entry.car.health)}%`);
    this.refs['workshop-condition-fill'].style.width = `${Math.max(0, Math.min(100, entry.car.health))}%`;
    text(this.refs['workshop-mileage'], `${((entry.car.damage?.odometer ?? 0) / 1000).toFixed(1)} KM`);
    text(this.refs['workshop-seats'], String(model.seats));
    text(this.refs['workshop-provenance'], entry.sale ? 'READY TO MAKE YOURS' : entry.owned?.acquired === 'purchased' ? 'BOUGHT AT BELL AUTO' : entry.owned ? 'PERSONALLY REGISTERED' : 'UNREGISTERED');
    text(this.refs['workshop-description'], entry.sale?.pitch ?? (entry.current
      ? 'Like the car you came in? Register an eligible road car, keep its identity and build it into a keeper. Mission vehicles and occupied passenger rides stay with their work.'
      : entry.owned?.status === 'stored' ? 'Safe in your reserved bay, with every fitted part and hard-earned kilometer intact. Prepare it here, then collect it from the marked apron.'
        : 'Out where you left it. Bring it back for service, or arrange recovery to storage. Its paint, parts and condition belong to this car.'));
    this.refs['workshop-fitted'].innerHTML = WORKSHOP_GROUPS.map(group => {
      const original = entry.car.workshop ?? freshVehicleBuild(entry.car.color), fitted = WORKSHOP_PARTS.find(part => part.group === group && part.value === original[group]);
      return `<div><dt>${groupName[group]}</dt><dd>${escape(fitted?.name ?? 'Factory specification')}</dd></div>`;
    }).join('');
    text(this.refs['workshop-paint-name'], build.paint === 'original' ? 'ORIGINAL FINISH' : WORKSHOP_PAINTS.find(paint => paint.id === build.paint)?.name.toUpperCase() ?? 'ORIGINAL FINISH');
    this.refs['workshop-original-swatch'].style.background = hex(build.originalColor);
    for (const button of this.refs['workshop-screen'].querySelectorAll<HTMLButtonElement>('[data-action="workshop-paint"]')) button.setAttribute('aria-pressed', String(button.dataset.value === build.paint));
    for (const button of this.refs['workshop-parts'].querySelectorAll<HTMLButtonElement>('[data-action="workshop-part"]')) {
      const part = WORKSHOP_PARTS.find(candidate => candidate.id === button.dataset.value)!;
      const original = entry.car.workshop ?? freshVehicleBuild(entry.car.color), fitted = original[part.group] === part.value;
      const owned = part.value === 'stock' || original.owned.includes(part.id);
      button.setAttribute('aria-pressed', String(build[part.group] === part.value));
      text(button.querySelector('.workshop-part-state')!, fitted ? 'FITTED NOW' : owned ? 'OWNED · FREE TO REFIT' : 'AVAILABLE');
      text(button.querySelector('b')!, owned ? 'FREE' : money(part.price));
    }
    this.renderComparison(entry.car, preview);
    const storeQuote = entry.owned && quoteWorkshop(state, this.world, { kind: 'store', id: entry.owned.id });
    this.primary = this.pending ?? (entry.sale ? { kind: 'buy', modelId: entry.sale.modelId } : entry.current ? { kind: 'register' }
      : entry.owned ? { kind: entry.owned.status === 'stored' ? 'retrieve' : storeQuote?.ok ? 'store' : 'recover', id: entry.owned.id } : undefined);
    const primary = this.primary;
    const part = primary?.kind === 'fit' ? WORKSHOP_PARTS.find(candidate => candidate.id === primary.partId) : undefined;
    const paint = primary?.kind === 'paint' ? WORKSHOP_PAINTS.find(candidate => candidate.id === primary.paintId) : undefined;
    text(this.refs['workshop-order-title'], primary?.kind === 'fit' ? part!.name : primary?.kind === 'paint' ? `${paint?.name ?? 'Original finish'} respray`
      : primary?.kind === 'buy' ? 'A new name on the keys.' : primary?.kind === 'register' ? 'Make this one a keeper.'
        : primary?.kind === 'retrieve' ? 'Ready for the road.' : primary?.kind === 'store' ? 'Put it away safely.' : 'Bring your car home.');
    text(this.refs['workshop-order-description'], part?.description ?? (primary?.kind === 'paint' ? 'Complete exterior respray. Existing body and component damage are retained.'
      : primary?.kind === 'buy' ? `${model.name}, fully serviced and registered. The car waits in your reserved storage bay.`
        : primary?.kind === 'register' ? 'A permanent place in your collection. Registration keeps this car, its condition and its original finish.'
          : primary?.kind === 'retrieve' ? 'Your stored car will be placed on the marked apron when there is a clear, safe space.'
            : primary?.kind === 'store' ? 'Park this personal vehicle in its reserved bay. You leave the car and keep all its parts and condition.'
              : 'Recovery returns your unattended car to storage. Workshop repairs are charged separately.'));
    const label = primary?.kind === 'fit' ? 'Approve & fit part' : primary?.kind === 'paint' ? 'Approve respray' : primary?.kind === 'buy' ? 'Buy & store car'
      : primary?.kind === 'register' ? 'Register this car' : primary?.kind === 'retrieve' ? 'Collect from storage' : primary?.kind === 'store' ? 'Store this car' : 'Arrange recovery';
    this.renderQuote(primary, state, label, this.pending && !entry.owned ? 'Register or buy this car before modifying it. Discard the preview to return to its purchase or registration quote.' : undefined);
    this.renderServices(entry, state); this.ensurePreview(preview);
  }

  private renderComparison(current: VehicleSnapshot, preview: VehicleSnapshot): void {
    const before = vehicleSpec(current), after = vehicleSpec(preview), base = resolveVehicleModel(current);
    const beforeResistance = base.damageResistance * workshopMultipliers(current.workshop).damageResistance;
    const afterResistance = base.damageResistance * workshopMultipliers(preview.workshop).damageResistance;
    const values = [
      ['Top speed', before.topSpeed * 3.6, after.topSpeed * 3.6, ' KM/H', 0],
      ['Acceleration', before.acceleration, after.acceleration, ' M/S²', 1],
      ['Braking force', before.brakeForce, after.brakeForce, ' M/S²', 1],
      ['Corner grip', before.grip, after.grip, '', 2],
      ['Steering response', before.turnRate, after.turnRate, '', 2],
      ['Mass index', before.mass, after.mass, '×', 2],
      ['Damage resistance', beforeResistance, afterResistance, '×', 2],
    ] as const;
    this.refs['workshop-stats'].innerHTML = values.map(([name, a, b, unit, decimals]) => {
      const change = (b / a - 1) * 100, changed = Math.abs(change) > .05;
      return `<tr${changed ? ' class="workshop-stat-changed"' : ''}><th scope="row">${name}</th><td>${a.toFixed(decimals)}<small>${unit}</small></td><td><strong>${b.toFixed(decimals)}<small>${unit}</small></strong>${changed ? `<span class="workshop-stat-delta">${change > 0 ? '+' : ''}${change.toFixed(0)}%</span>` : '<span class="workshop-stat-unchanged">—</span>'}</td></tr>`;
    }).join('');
    text(this.refs['workshop-performance-note'], this.pending?.kind === 'fit' ? 'Changes are relative to this car’s current setup. Factory figures assume sound tires and bodywork; damage still affects the drive.' : 'Figures describe the installed setup. Actual performance also depends on body, engine and tire condition.');
  }
  private renderQuote(action: WorkshopAction | undefined, state: GameState, label: string, override?: string): void {
    const quote: WorkshopQuote = action ? quoteWorkshop(state, this.world, action) : { ok: false, cost: 0, message: 'Choose a vehicle from your garage or the used stock.' };
    const button = this.refs['workshop-primary'] as HTMLButtonElement;
    button.disabled = !quote.ok || !!override; text(button.querySelector('span')!, label);
    text(this.refs['workshop-total'], action ? quote.cost ? money(quote.cost) : 'NO CHARGE' : '—');
    text(this.refs['workshop-after'], action ? state.player.cash >= quote.cost ? money(state.player.cash - quote.cost) : `${money(quote.cost - state.player.cash)} SHORT` : '—');
    this.refs['workshop-after'].dataset.short = String(state.player.cash < quote.cost);
    text(this.refs['workshop-order-state'], override || !quote.ok ? 'ON HOLD' : this.pending ? 'PREVIEW' : 'QUOTED');
    text(this.refs['workshop-offer-note'], override ?? (quote.ok ? 'The displayed price is the complete charge. Approving commits this work and your cash balance together.' : quote.message));
    this.refs['workshop-reset'].hidden = !this.pending;
  }
  private renderServices(entry: Entry, state: GameState): void {
    this.refs['workshop-services'].hidden = !entry.owned;
    if (!entry.owned) return;
    this.renderRelease(entry, state);
    const canStore = quoteWorkshop(state, this.world, { kind: 'store', id: entry.owned.id }).ok;
    for (const kind of ['repair', 'store', 'retrieve', 'recover'] as const) {
      const button = this.refs[`workshop-service-${kind}`] as HTMLButtonElement;
      const show = kind === 'repair' || kind === 'store' && entry.owned.status === 'out'
        || kind === 'retrieve' && entry.owned.status === 'stored' || kind === 'recover' && entry.owned.status === 'out' && !canStore;
      (button.parentElement as HTMLElement).hidden = !show;
      if (!show) continue;
      const quote = quoteWorkshop(state, this.world, { kind, id: entry.owned.id }); button.disabled = !quote.ok;
      text(button.querySelector('b')!, quote.cost ? money(quote.cost) : 'FREE');
      text(this.refs[`workshop-service-${kind}-reason`], quote.ok ? kind === 'repair' ? 'Restores body, tires, engine and lamps.' : kind === 'recover' ? 'Tow only. Repair is a separate service.' : kind === 'store' ? 'Your condition and fitted parts are retained.' : 'Placed outside when the apron is clear.' : quote.message);
    }
    text(this.refs['workshop-service-note'], entry.car.health <= 0 ? 'A wreck is still your car. Recover it to storage, then approve the repair.' : 'Storage and fitted parts stay with this car across both characters and saved games.');
  }

  beginRelease(state: GameState): void {
    const entry = this.entry(state);
    if (!entry?.owned || entry.owned.status !== 'stored') return;
    const quote = quoteWorkshop(state, this.world, { kind: 'release', id: entry.owned.id });
    if (!quote.ok) return;
    this.releaseConfirmation = entry.owned.id; this.signature = ''; this.render(state);
    text(this.refs['workshop-announcement'], `Release ${resolveVehicleModel(entry.car).name}? This permanently removes the car and all its purchased parts, with no refund. Choose Keep my car to cancel.`);
    this.refs['workshop-release-confirm'].querySelector<HTMLButtonElement>('[data-action="workshop-release-cancel"]')?.focus();
  }
  cancelRelease(state: GameState): void {
    this.releaseConfirmation = undefined; this.signature = ''; this.render(state);
    this.refs['workshop-release'].focus({ preventScroll: true });
  }
  private renderRelease(entry: Entry, state: GameState): void {
    const stored = entry.owned?.status === 'stored', confirming = stored && this.releaseConfirmation === entry.owned!.id;
    this.refs['workshop-release'].hidden = !stored || confirming;
    this.refs['workshop-release-note'].hidden = !stored || confirming;
    this.refs['workshop-release-confirm'].hidden = !confirming;
    if (!stored) return;
    const quote = quoteWorkshop(state, this.world, { kind: 'release', id: entry.owned!.id });
    (this.refs['workshop-release'] as HTMLButtonElement).disabled = !quote.ok;
    (this.refs['workshop-release-final'] as HTMLButtonElement).disabled = !quote.ok;
    text(this.refs['workshop-release-note'], quote.ok ? 'Free a bay. No refund for the car or its parts. Confirmation required.' : quote.message);
    text(this.refs['workshop-release-name'], `Release ${resolveVehicleModel(entry.car).name}?`);
    text(this.refs['workshop-release-reason'], quote.ok ? 'This cannot be undone.' : quote.message);
  }

  private ensurePreview(car: VehicleSnapshot): void {
    if (this.previewFailed || this.refs['workshop-screen'].hidden) return;
    try {
      this.studio ??= new WorkshopStudio(this.refs['workshop-stage'], () => this.previewUnavailable()); this.studio.show(car);
    } catch { this.previewUnavailable(); }
  }
  private previewUnavailable(): void {
    const focused = document.activeElement as HTMLElement | null;
    this.studio?.dispose(); this.studio = undefined; this.previewFailed = true;
    this.refs['workshop-screen'].dataset.preview = 'unavailable';
    this.refs['workshop-stage'].hidden = true; this.refs['workshop-stage-fallback'].hidden = false;
    if (focused?.dataset.action?.startsWith('workshop-turn-') || focused?.dataset.action === 'workshop-view') this.rows.get(this.selected)?.focus({ preventScroll: true });
  }
  receipt(message: string, ok: boolean, persisted = true): void {
    window.clearTimeout(this.receiptTimer);
    if (ok) {
      this.pending = undefined; this.releaseConfirmation = undefined;
      this.focusAfterReceipt = true;
      if (this.state && (this.submitted?.kind === 'buy' || this.submitted?.kind === 'register')) {
        const acquired = this.state.workshop.cars.find(car => car.id === `personal-${this.state!.workshop.serial}`);
        if (acquired) { this.currentCategory = 'garage'; this.selected = `owned:${acquired.id}`; this.currentSection = 'overview'; }
      }
    }
    if (ok && this.submitted?.kind === 'release' && this.state && !this.entries(this.state, 'garage').length) {
      this.currentCategory = 'stock'; this.selected = this.entries(this.state, 'stock')[0]?.key ?? '';
    }
    this.submitted = undefined;
    const receipt = this.refs['workshop-receipt']; receipt.hidden = false;
    receipt.dataset.result = ok ? persisted ? 'success' : 'warning' : 'declined';
    const title = ok ? persisted ? 'WORK COMPLETED · SAVED' : 'WORK COMPLETED · SAVE PENDING' : 'WORKSHOP NOTICE';
    text(this.refs['workshop-receipt-title'], title); text(this.refs['workshop-receipt-copy'], message);
    text(this.refs['workshop-announcement'], `${title}. ${message}`);
    if (persisted) this.receiptTimer = window.setTimeout(() => { receipt.hidden = true; }, ok ? 8500 : 10000);
    this.signature = '';
  }
  confirmSaved(): void {
    const receipt = this.refs['workshop-receipt'];
    if (this.state && !receipt.hidden && receipt.dataset.result === 'warning') this.receipt('Your personal cars, fitted parts and cash balance have now been saved.', true);
  }
  rotate(delta: number): void { this.studio?.rotate(delta); }
  view(side: 'front' | 'rear' | 'side'): void { this.studio?.view(side); }
  private resizeLayout(): void {
    if (this.refs['workshop-screen'].hidden) return;
    const compact = window.matchMedia('(max-width: 760px), (max-height: 560px)').matches;
    if (compact !== this.compact) {
      this.refs['workshop-inspection-scroll'].scrollTop = this.refs['workshop-screen'].scrollTop = 0; this.compact = compact;
    }
  }
  close(): void {
    window.clearTimeout(this.receiptTimer); window.cancelAnimationFrame(this.previewFrame); this.receiptTimer = this.previewFrame = 0;
    this.studio?.dispose(); this.studio = undefined; this.state = undefined; this.signature = ''; this.pending = this.primary = this.submitted = undefined; this.focusAfterReceipt = false; this.releaseConfirmation = undefined;
  }
  dispose(): void { this.close(); this.abort.abort(); }
}
