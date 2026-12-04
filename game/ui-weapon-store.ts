import { WEAPONS as STREET_WEAPONS, type WeaponId as StreetWeaponId } from './arsenal';
import { WEAPONS, type EquipmentId } from './weapon-catalog';
import { STORE_PRODUCTS, storeProduct, type StoreProduct } from './weapon-store-stock';
import { WEAPON_STORES, weaponStore } from './weapon-stores';
import { productOwned, storeAccessReason, storeAmmo, storeAmmoNoun, storeOffer, storeServiceOffer } from './core/weapon-stores';
import type { GameState } from './core/types';
import { sign, type Sign } from './ui-art';
import { StoreStudio } from './render/store-studio';

const money = (amount: number) => Number.isFinite(amount) ? '$' + Math.ceil(Math.max(0, amount)).toLocaleString('en-US') : '—';
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const setText = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
const categoryNames = [...new Set(STORE_PRODUCTS.map(product => product.category))];
const number = (value: number) => String(Number(value.toFixed(3)));
const categoryIcon = (product: StoreProduct): Sign => product.kind === 'catalog' ? WEAPONS[product.weaponId as EquipmentId].category : 'case';
const equipped = (state: GameState, product: StoreProduct) => product.kind === 'street'
  ? state.arsenal.equipped === product.weaponId
  : state.arsenal.equipped === 'unarmed' && state.combat.equipped === product.weaponId;

const seal = `<svg class="store-seal" viewBox="0 0 64 64" aria-hidden="true"><path d="M8 8h48v48H8zM4 4h56v56H4z" fill="none" stroke="currentColor" stroke-width="1.5"/><path d="M16 22h32M16 42h32M22 16v32M42 16v32" fill="none" stroke="currentColor" stroke-width="1.2" opacity=".45"/><circle cx="32" cy="32" r="10" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="32" cy="32" r="3" fill="currentColor"/></svg>`;

export const weaponStoreDialog = `<section id="weapon-store-screen" class="modal weapon-store-panel" role="dialog" aria-modal="true" aria-labelledby="weapon-store-title" hidden>
  <header class="store-masthead">
    <div class="store-brand">${seal}<div><p>VESPER BAY &amp; BELLWETHER COUNTY</p><h2 id="weapon-store-title">BRASS <span>&amp;</span> IRON</h2><small>FIREARMS &nbsp; / &nbsp; AMMUNITION &nbsp; / &nbsp; FIELD GEAR</small></div></div>
    <div class="store-wallet"><small>YOUR CASH</small><strong id="store-cash">$0</strong></div>
    <button type="button" data-action="store-close" class="store-close" aria-label="Leave Brass and Iron">${sign('close')}<span>LEAVE</span></button>
  </header>
  <div class="store-branch-strip"><div>${sign('pin')}<strong id="store-branch"></strong><span id="store-address"></span></div><span class="store-counter-status" id="store-counter-status">COUNTER OPEN</span></div>
  <div class="store-layout">
    <aside class="store-stock">
      <div class="store-stock-heading"><span>THE COUNTER</span><strong id="store-stock-count"></strong></div>
      <nav id="store-categories" class="store-categories" aria-label="Browse store departments">${categoryNames.map(category => {
        const products = STORE_PRODUCTS.filter(product => product.category === category);
        return `<button type="button" data-action="store-category" data-value="${escapeHtml(category)}" aria-pressed="false">${sign(categoryIcon(products[0]))}<span>${escapeHtml(category)}</span><small>${products.length}</small></button>`;
      }).join('')}</nav>
      <div class="store-list-heading"><span id="store-category-name"></span><span>PRICE</span></div>
      <nav id="store-products" class="store-products" aria-label="Select equipment to inspect"></nav>
      <div class="store-stock-note">${sign('case')}<p>Same stock. Every branch.<br><span>Your kit travels with you.</span></p></div>
    </aside>
    <article id="store-inspection" class="store-inspection" aria-labelledby="store-product-name">
      <header class="store-product-heading"><div><div class="store-product-meta"><span id="store-product-category"></span><span id="store-owned" class="store-owned"></span></div><h3 id="store-product-name"></h3><p id="store-product-imprint"></p></div><span id="store-product-price" class="store-product-price"></span></header>
      <div id="store-inspection-scroll" class="store-inspection-scroll" data-scroll-panel tabindex="0" role="region" aria-label="Equipment inspection details">
      <div class="store-showcase"><div class="store-stage-mark" aria-hidden="true">B&amp;I</div><div id="store-stage" class="store-stage" role="img" aria-label="Equipment preview"></div><div id="store-stage-fallback" class="store-stage-fallback" hidden>${sign('case')}<p>Equipment preview unavailable.<br>Counter service is ready.</p></div><div class="store-stage-caption"><span>COUNTER INSPECTION</span><span class="store-drag-hint">DRAG TO ROTATE</span></div><div class="store-turn-controls"><button type="button" data-action="store-turn-left" aria-label="Rotate equipment left">TURN LEFT</button><button type="button" data-action="store-turn-right" aria-label="Rotate equipment right">TURN RIGHT</button></div></div>
      <div class="store-product-detail">
        <p id="store-product-copy" class="store-product-copy"></p>
        <div id="store-stats" class="store-stats" aria-label="Gameplay equipment specifications"></div>
        <div class="store-inventory"><div><span id="store-loaded-label">LOADED</span><strong id="store-loaded"></strong></div><div><span id="store-reserve-label">IN RESERVE</span><strong id="store-reserve"></strong></div><p id="store-loadout-note"></p></div>
      </div>
      </div>
      <div id="store-action-dock" class="store-action-dock" role="group" aria-label="Purchase and resupply">
        <div class="store-purchase-actions"><button type="button" id="store-buy" data-action="store-buy" class="store-primary"><span>Purchase equipment</span><strong></strong></button><button type="button" id="store-equip" data-action="store-equip" class="store-primary"><span>Equip</span><strong></strong></button><button type="button" id="store-ammo" data-action="store-ammo" class="store-secondary"><span>Ammunition pack</span><strong></strong></button><button type="button" id="store-fill" data-action="store-fill" class="store-secondary"><span>Fill reserves</span><strong></strong></button></div>
        <p id="store-offer-note" class="store-offer-note"></p>
        <div id="store-receipt" class="store-receipt" aria-hidden="true" hidden><span id="store-receipt-title"></span><p id="store-receipt-copy"></p></div>
      </div>
    </article>
  </div>
  <div class="store-service-strip"><div class="store-service-title">${sign('utility')}<span>BEFORE YOU GO</span></div><button type="button" id="store-armor" data-action="store-armor"><span><strong>Fit body armor</strong><small id="store-armor-level"></small></span><b></b></button><button type="button" id="store-health" data-action="store-health"><span><strong>First aid</strong><small id="store-health-level"></small></span><b></b></button></div>
  <footer class="store-footer"><div class="store-clerk">${sign('companion')}<p><strong id="store-clerk-name"></strong><span id="store-clerk-line"></span></p></div><span class="store-footer-controls"><kbd>ESC</kbd> LEAVE &nbsp; <kbd>TAB</kbd> BROWSE</span></footer>
  <p id="store-announcement" class="store-announcement" role="status" aria-live="polite" aria-atomic="true"></p>
</section>`;

/** View-only: purchases are revalidated by the simulation at the physical counter. */
export class WeaponStoreView {
  selected: string = STORE_PRODUCTS[0]?.id ?? '';
  branchId: string = WEAPON_STORES[0]?.id ?? '';
  private currentCategory = STORE_PRODUCTS[0]?.category ?? '';
  private signature = '';
  private studio?: StoreStudio;
  private previewFailed = false;
  private lastPreview = '';
  private receiptTimer = 0;
  private renderedCategory = '';
  private compactLayout?: boolean;
  private readonly rows = new Map<string, HTMLButtonElement>();
  private readonly abort = new AbortController();

  constructor(private readonly refs: Record<string, HTMLElement>) {
    // Focusing a list row previews it without purchasing. Controller and keyboard
    // users receive exactly the same counter inspection as pointer users.
    refs['store-products'].addEventListener('focusin', event => {
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-action="store-select"]');
      if (!row || !this.state || row.dataset.value === this.selected) return;
      this.select(row.dataset.value!, this.state);
    }, { signal: this.abort.signal });
    window.addEventListener('resize', () => this.resizeLayout(), { signal: this.abort.signal });
  }

  private state?: GameState;

  open(branchId: string, state: GameState): void {
    if (!weaponStore(branchId)) return;
    this.branchId = branchId;
    this.compactLayout = window.matchMedia('(max-width: 760px), (max-height: 600px)').matches;
    const held = STORE_PRODUCTS.find(product => equipped(state, product));
    const featured = held ?? storeProduct('catalog:sidearm') ?? STORE_PRODUCTS[0];
    if (featured) { this.selected = featured.id; this.currentCategory = featured.category; }
    window.clearTimeout(this.receiptTimer);
    this.refs['store-receipt'].hidden = true;
    setText(this.refs['store-announcement'], '');
    this.signature = '';
    this.render(state);
    this.refs['store-inspection-scroll'].scrollTop = 0;
    this.rows.get(this.selected)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    this.revealActiveCategory();
  }

  private revealActiveCategory(): void {
    const list = this.refs['store-categories'];
    const active = list.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!active) return;
    const viewport = list.getBoundingClientRect(), item = active.getBoundingClientRect();
    const top = viewport.top + list.clientTop, left = viewport.left + list.clientLeft;
    // Reveal within the department list/strip only; do not move the modal or inspection.
    list.scrollBy({
      top: item.top < top ? item.top - top : Math.max(0, item.bottom - top - list.clientHeight),
      left: item.left < left ? item.left - left : Math.max(0, item.right - left - list.clientWidth),
      behavior: 'instant',
    });
  }

  select(productId: string, state: GameState): void {
    const product = storeProduct(productId);
    if (!product) return;
    const changed = this.selected !== product.id;
    this.selected = product.id;
    this.currentCategory = product.category;
    this.signature = '';
    this.render(state);
    if (changed) this.refs['store-inspection-scroll'].scrollTop = 0;
  }

  category(category: string, state: GameState): void {
    const products = STORE_PRODUCTS.filter(product => product.category === category);
    if (!products.length) return;
    this.currentCategory = category;
    if (!products.some(product => product.id === this.selected)) this.selected = products[0].id;
    this.signature = '';
    this.render(state);
    this.refs['store-products'].scrollTop = 0;
    this.rows.get(this.selected)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  render(state: GameState): void {
    const branch = weaponStore(this.branchId), product = storeProduct(this.selected);
    if (!branch || !product) return;
    this.state = state;
    const accessReason = storeAccessReason(state, branch);
    const signature = JSON.stringify([this.branchId, this.selected, this.currentCategory, state.player.cash, state.player.health,
      state.combat.armor, state.combat.equipped, state.combat.ammo, state.combat.owned, state.arsenal.owned, state.arsenal.equipped,
      state.arsenal.loaded, state.arsenal.reserve, state.safehouse.stowed, state.city.completed, state.city.found,
      state.mission.completed, state.campaign.m01Complete, state.campaign.m03Complete, accessReason]);
    if (signature === this.signature) { this.ensurePreview(product); return; }
    this.signature = signature;
    const focused = document.activeElement as HTMLElement | null;
    setText(this.refs['store-cash'], money(state.player.cash));
    setText(this.refs['store-branch'], branch.name);
    setText(this.refs['store-address'], `${branch.address} · ${branch.district}`);
    setText(this.refs['store-counter-status'], accessReason ? 'COUNTER UNAVAILABLE' : 'COUNTER OPEN');
    this.refs['store-counter-status'].classList.toggle('store-closed', !!accessReason);
    setText(this.refs['store-clerk-name'], branch.clerk);
    setText(this.refs['store-clerk-line'], branch.tagline);
    this.renderList(state);
    const owned = productOwned(state, product), ammunition = storeAmmo(state, product);
    const stowed = state.safehouse.stowed.some(id => id === product.weaponId);
    const definition = product.kind === 'catalog' ? WEAPONS[product.weaponId as EquipmentId] : null;
    const street = product.kind === 'street' ? STREET_WEAPONS[product.weaponId as StreetWeaponId] : null;
    const melee = definition?.mode === 'melee';
    const unit = storeAmmoNoun(product, ammunition.loaded + ammunition.reserve);
    setText(this.refs['store-product-category'], product.category.toUpperCase());
    setText(this.refs['store-product-name'], product.name);
    setText(this.refs['store-product-imprint'], street ? `${street.imprint} / ${street.finish}`
      : definition ? `${definition.category === 'utility' ? 'FIELD EQUIPMENT' : 'STANDARD ISSUE'} / ${definition.automatic ? 'AUTOMATIC' : definition.mode === 'melee' ? 'CLOSE QUARTERS' : definition.mode === 'utility' ? 'READY FOR THE ROAD' : definition.mode === 'throwable' ? 'HAND DEPLOYED' : 'PRECISION BUILT'}` : '');
    setText(this.refs['store-product-price'], owned ? 'OWNED' : money(product.price));
    this.refs['store-product-price'].classList.toggle('store-price-owned', owned);
    setText(this.refs['store-owned'], stowed ? 'STORED AT FLAT 4' : equipped(state, product) ? 'EQUIPPED' : owned ? 'IN YOUR KIT' : 'COUNTER STOCK');
    this.refs['store-owned'].classList.toggle('store-owned-active', owned);
    setText(this.refs['store-product-copy'], product.description);
    this.renderStats(product);
    setText(this.refs['store-loaded-label'], melee ? 'CONDITION' : definition?.effect === 'extinguish' ? 'SPRAY CHARGES' : product.weaponId === 'flamethrower' ? 'FUEL IN TANK' : definition?.category === 'utility' ? 'READY TO USE' : definition?.category === 'throwable' ? 'READY TO THROW' : 'LOADED');
    setText(this.refs['store-loaded'], melee ? 'READY' : `${ammunition.loaded} / ${ammunition.capacity}`);
    setText(this.refs['store-reserve-label'], definition?.effect === 'extinguish' ? 'REFILL CHARGES' : definition?.category === 'utility' ? 'SPARE SUPPLIES' : 'IN RESERVE');
    setText(this.refs['store-reserve'], melee ? 'UNLIMITED USE' : `${ammunition.reserve} / ${ammunition.maxReserve}`);
    const includedReserve = product.kind === 'street' ? Math.max(0, Math.min(product.ammoPack, ammunition.maxReserve - ammunition.reserve)) : Math.min(product.ammoPack, ammunition.maxReserve);
    setText(this.refs['store-loadout-note'], stowed ? 'Collect this item from your cabinet at Flat 4.'
      : !owned ? melee ? 'A permanent addition to your carried kit.' : `Includes ${ammunition.capacity} ready to use + ${includedReserve} in reserve.`
        : melee ? 'No ammunition required.' : `${ammunition.loaded + ammunition.reserve} ${unit} carried. Replenishment is shared across branches.`);
    this.refs['store-buy'].hidden = owned;
    this.refs['store-equip'].hidden = !owned;
    this.refs['store-ammo'].hidden = this.refs['store-fill'].hidden = !owned || !!melee;
    const buyOffer = storeOffer(state, product, 'buy'), equipOffer = storeOffer(state, product, 'equip');
    this.renderOffer('store-buy', buyOffer, accessReason);
    this.renderOffer('store-equip', equipOffer, accessReason);
    this.renderOffer('store-ammo', storeOffer(state, product, 'ammo'), accessReason);
    this.renderOffer('store-fill', storeOffer(state, product, 'fill'), accessReason);
    const offer = owned ? equipOffer : buyOffer;
    const ammoOffer = storeOffer(state, product, 'ammo');
    setText(this.refs['store-offer-note'], accessReason ?? (!offer.allowed && !equipped(state, product) ? offer.reason
      : owned && !melee && !ammoOffer.allowed ? ammoOffer.reason : owned ? 'Restock or equip this item before you leave.' : 'The displayed price is the total. Your receipt confirms the purchase and checkpoint save.'));
    this.renderService('armor', state, accessReason);
    this.renderService('health', state, accessReason);
    this.positionReceipt();
    this.ensurePreview(product);
    // Buying hides the purchase control; filling ammunition disables it. Return
    // focus to inspection, where a held confirm key cannot buy another service.
    if (focused && this.refs['weapon-store-screen'].contains(focused)
      && (focused.matches(':disabled') || focused.closest('[hidden]'))) {
      const row = this.rows.get(this.selected);
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  private renderList(state: GameState): void {
    const products = STORE_PRODUCTS.filter(product => product.category === this.currentCategory);
    setText(this.refs['store-stock-count'], `${STORE_PRODUCTS.length} ITEMS`);
    setText(this.refs['store-category-name'], this.currentCategory);
    for (const button of this.refs['store-categories'].querySelectorAll<HTMLButtonElement>('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.value === this.currentCategory));
    }
    const list = this.refs['store-products'];
    // Preserve row identity while inspection and cash change. Replacing the
    // focused node broke controller scrolling and reset the horizontal shelf.
    if (this.renderedCategory !== this.currentCategory) {
      const focusedInList = list.contains(document.activeElement);
      this.rows.clear();
      list.innerHTML = products.map(product => {
        const image = product.kind === 'street'
          ? `<img src="${import.meta.env.BASE_URL}armory/${encodeURIComponent(product.weaponId)}.webp" alt="" loading="lazy">`
          : sign(categoryIcon(product));
        return `<button type="button" class="store-product-row" data-action="store-select" data-value="${escapeHtml(product.id)}"><span class="store-row-picture">${image}</span><span class="store-row-copy"><strong>${escapeHtml(product.name)}</strong><small><span class="store-row-lock" hidden>${sign('lock')}</span><span class="store-row-status"></span></small></span><b></b></button>`;
      }).join('');
      for (const button of list.querySelectorAll<HTMLButtonElement>('button')) this.rows.set(button.dataset.value!, button);
      this.renderedCategory = this.currentCategory;
      list.scrollTop = 0;
      list.scrollLeft = 0;
      if (focusedInList) this.rows.get(this.selected)?.focus({ preventScroll: true });
    }
    for (const product of products) {
      const owned = productOwned(state, product), offer = storeOffer(state, product, 'buy');
      const stowed = state.safehouse.stowed.some(id => id === product.weaponId);
      const locked = !owned && !offer.allowed && offer.label === 'Clearance required';
      const status = stowed ? 'AT FLAT 4' : equipped(state, product) ? 'EQUIPPED' : owned ? 'OWNED' : locked ? 'LOCKED' : 'IN STOCK';
      const row = this.rows.get(product.id)!;
      row.classList.toggle('store-product-locked', locked);
      row.setAttribute('aria-pressed', String(this.selected === product.id));
      row.setAttribute('aria-label', `${product.name}, ${status.toLowerCase()}${owned ? '' : ', ' + money(product.price)}, inspect`);
      row.querySelector<HTMLElement>('.store-row-lock')!.hidden = !locked;
      setText(row.querySelector('.store-row-status')!, status);
      setText(row.querySelector('b')!, owned ? '—' : money(product.price));
    }
  }

  private renderStats(product: StoreProduct): void {
    const street = product.kind === 'street' ? STREET_WEAPONS[product.weaponId as StreetWeaponId] : null;
    const weapon = product.kind === 'catalog' ? WEAPONS[product.weaponId as EquipmentId] : null;
    const damage = street?.damage ?? weapon?.damage ?? 0;
    const range = street?.range ?? weapon?.range ?? 0;
    const interval = street?.cycle ?? weapon?.interval ?? 1;
    const utility = weapon?.mode === 'utility';
    const statValues: { name: string; value: string; fraction: number }[] = utility ? [
      { name: weapon?.effect === 'heal' ? 'RESTORES HEALTH' : weapon?.effect === 'armor' ? 'RESTORES ARMOR' : weapon?.effect === 'repair' ? 'RESTORES CONDITION' : 'REACH', value: weapon?.effect === 'extinguish' ? `${number(range)} m` : `${damage}`, fraction: weapon?.effect === 'extinguish' ? range / 20 : damage / 100 },
      { name: 'CARRY CAPACITY', value: String((weapon?.magazineSize ?? 0) + (weapon?.maxReserve ?? 0)), fraction: Math.min(1, ((weapon?.magazineSize ?? 0) + (weapon?.maxReserve ?? 0)) / (weapon?.effect === 'extinguish' ? 300 : 10)) },
      { name: 'USE INTERVAL', value: `${number(interval)} s`, fraction: Math.min(1, .4 / interval) },
    ] : [
      { name: (weapon?.pellets ?? 1) > 1 || product.weaponId === 'coachlight' ? 'IMPACT / PELLET' : 'HIT IMPACT', value: (weapon?.pellets ?? 1) > 1 ? `${damage} × ${weapon!.pellets}` : String(damage), fraction: damage / 145 },
      { name: 'REACH', value: `${number(range)} m`, fraction: range / 160 },
      { name: weapon?.mode === 'melee' ? 'SWING INTERVAL' : 'CYCLE TIME', value: `${number(interval)} s`, fraction: Math.min(1, .05 / interval) },
    ];
    this.refs['store-stats'].innerHTML = statValues.map(stat => `<div class="store-stat"><div><span>${stat.name}</span><strong>${stat.value}</strong></div><span class="store-stat-track" aria-hidden="true"><i style="width:${Math.round(Math.max(0, Math.min(1, stat.fraction)) * 100)}%"></i></span></div>`).join('');
  }

  private renderOffer(id: string, offer: ReturnType<typeof storeOffer>, accessReason: string | null): void {
    const button = this.refs[id] as HTMLButtonElement;
    button.disabled = !!accessReason || !offer.allowed;
    button.title = accessReason ?? offer.reason;
    button.setAttribute('aria-describedby', 'store-offer-note');
    setText(button.querySelector('span')!, offer.label);
    setText(button.querySelector('strong')!, offer.price > 0 ? money(offer.price) : id === 'store-equip' ? equipped(this.state!, storeProduct(this.selected)!) ? 'IN HAND' : 'NO CHARGE' : '—');
  }

  private renderService(service: 'armor' | 'health', state: GameState, accessReason: string | null): void {
    const offer = storeServiceOffer(state, service), button = this.refs['store-' + service] as HTMLButtonElement;
    button.disabled = !!accessReason || !offer.allowed;
    button.title = accessReason ?? offer.reason;
    const value = service === 'armor' ? state.combat.armor : state.player.health;
    setText(button.querySelector('b')!, offer.price > 0 ? money(offer.price) : value === 100 ? 'FULL' : 'UNAVAILABLE');
    setText(this.refs['store-' + service + '-level'], `${Number.isFinite(value) ? Math.ceil(value) : '—'} / 100${accessReason ? ' · counter unavailable' : offer.allowed ? ' · restore to full' : value === 100 ? '' : ' · ' + offer.reason}`);
  }

  private ensurePreview(product: StoreProduct): void {
    if (this.previewFailed || this.refs['weapon-store-screen'].hidden) return;
    try {
      this.studio ??= new StoreStudio(this.refs['store-stage'], () => this.previewUnavailable());
      if (this.lastPreview !== product.id) { this.studio.show(product); this.lastPreview = product.id; }
    } catch {
      this.previewUnavailable();
    }
  }

  private previewUnavailable(): void {
    const focused = document.activeElement as HTMLElement | null;
    this.studio?.dispose(); this.studio = undefined;
    this.previewFailed = true;
    this.refs['weapon-store-screen'].dataset.preview = 'unavailable';
    this.refs['store-stage-fallback'].hidden = false;
    this.refs['store-stage'].hidden = true;
    for (const button of this.refs['weapon-store-screen'].querySelectorAll<HTMLButtonElement>('[data-action^="store-turn-"]')) button.hidden = true;
    if (focused?.dataset.action?.startsWith('store-turn-')) {
      const row = this.rows.get(this.selected);
      row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  private resizeLayout(): void {
    const panel = this.refs['weapon-store-screen'];
    if (panel.hidden) return;
    const compact = window.matchMedia('(max-width: 760px), (max-height: 600px)').matches;
    if (compact !== this.compactLayout) {
      panel.scrollTop = 0;
      this.refs['store-inspection-scroll'].scrollTop = 0;
      this.compactLayout = compact;
      this.rows.get(this.selected)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    } else panel.scrollTop = Math.max(0, Math.min(panel.scrollTop, panel.scrollHeight - panel.clientHeight));
    this.positionReceipt();
  }

  private positionReceipt(): void {
    const panel = this.refs['weapon-store-screen'];
    if (panel.hidden || this.compactLayout) return;
    // Desktop receipts may cover the preview; compact receipts use normal flow.
    const bottom = panel.getBoundingClientRect().bottom - this.refs['store-action-dock'].getBoundingClientRect().top + 12;
    panel.style.setProperty('--store-receipt-bottom', `${Math.max(0, bottom)}px`);
  }

  receipt(message: string, success: boolean, persisted = true): void {
    window.clearTimeout(this.receiptTimer);
    this.refs['store-receipt'].hidden = false;
    const title = success ? persisted ? 'TRANSACTION COMPLETE' : 'TRANSACTION COMPLETE · SAVE UNAVAILABLE' : 'COUNTER NOTICE';
    this.refs['store-receipt'].dataset.result = success ? persisted ? 'success' : 'warning' : 'declined';
    setText(this.refs['store-receipt-title'], title);
    setText(this.refs['store-receipt-copy'], message);
    setText(this.refs['store-announcement'], `${title}. ${message}`);
    if (this.compactLayout) this.refs['store-receipt'].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
    if (persisted) this.receiptTimer = window.setTimeout(() => { this.refs['store-receipt'].hidden = true; }, success ? 6500 : 9000);
    this.signature = '';
  }

  rotate(delta: number): void { this.studio?.rotate(delta); }
  dispose(): void { window.clearTimeout(this.receiptTimer); this.abort.abort(); this.studio?.dispose(); }
}
