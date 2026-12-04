import { WEAPONS as STREET_WEAPONS, type WeaponId as StreetWeaponId } from './arsenal';
import { WEAPONS, type EquipmentId } from './weapon-catalog';
import { STORE_PRODUCTS, storeProduct, type StoreProduct } from './weapon-store-stock';
import { WEAPON_STORES, weaponStore } from './weapon-stores';
import { productOwned, storeAccessReason, storeAmmo, storeOffer, storeServiceOffer } from './core/weapon-stores';
import type { GameState } from './core/types';
import { sign, type Sign } from './ui-art';
import { StoreStudio } from './render/store-studio';

const money = (amount: number) => '$' + Math.ceil(Math.max(0, amount)).toLocaleString('en-US');
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const setText = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
const categoryNames = [...new Set(STORE_PRODUCTS.map(product => product.category))];
const number = (value: number) => value < 10 && value % 1 ? value.toFixed(1) : String(Math.round(value));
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
    <article class="store-inspection" aria-labelledby="store-product-name">
      <header class="store-product-heading"><div><div class="store-product-meta"><span id="store-product-category"></span><span id="store-owned" class="store-owned"></span></div><h3 id="store-product-name"></h3><p id="store-product-imprint"></p></div><span id="store-product-price" class="store-product-price"></span></header>
      <div class="store-showcase"><div class="store-stage-mark" aria-hidden="true">B&amp;I</div><div id="store-stage" class="store-stage" role="img" aria-label="Equipment preview"></div><div id="store-stage-fallback" class="store-stage-fallback" hidden>${sign('case')}<p>Equipment preview unavailable.<br>Counter service is ready.</p></div><div class="store-stage-caption"><span>COUNTER INSPECTION</span><span class="store-drag-hint">DRAG TO ROTATE</span></div><div class="store-turn-controls"><button type="button" data-action="store-turn-left" aria-label="Rotate equipment left">TURN LEFT</button><button type="button" data-action="store-turn-right" aria-label="Rotate equipment right">TURN RIGHT</button></div></div>
      <div class="store-product-detail">
        <p id="store-product-copy" class="store-product-copy"></p>
        <div id="store-stats" class="store-stats" aria-label="Gameplay equipment specifications"></div>
        <div class="store-inventory"><div><span id="store-loaded-label">LOADED</span><strong id="store-loaded"></strong></div><div><span id="store-reserve-label">IN RESERVE</span><strong id="store-reserve"></strong></div><p id="store-loadout-note"></p></div>
        <div class="store-purchase-actions"><button type="button" id="store-buy" data-action="store-buy" class="store-primary"><span>Purchase equipment</span><strong></strong></button><button type="button" id="store-equip" data-action="store-equip" class="store-primary"><span>Equip</span><strong></strong></button><button type="button" id="store-ammo" data-action="store-ammo" class="store-secondary"><span>Ammunition pack</span><strong></strong></button><button type="button" id="store-fill" data-action="store-fill" class="store-secondary"><span>Fill reserves</span><strong></strong></button></div>
        <p id="store-offer-note" class="store-offer-note"></p>
      </div>
    </article>
  </div>
  <div class="store-service-strip"><div class="store-service-title">${sign('utility')}<span>BEFORE YOU GO</span></div><button type="button" id="store-armor" data-action="store-armor"><span><strong>Fit body armor</strong><small id="store-armor-level"></small></span><b></b></button><button type="button" id="store-health" data-action="store-health"><span><strong>First aid</strong><small id="store-health-level"></small></span><b></b></button></div>
  <footer class="store-footer"><div class="store-clerk">${sign('companion')}<p><strong id="store-clerk-name"></strong><span id="store-clerk-line"></span></p></div><span class="store-footer-controls"><kbd>ESC</kbd> LEAVE &nbsp; <kbd>TAB</kbd> BROWSE</span></footer>
  <div id="store-receipt" class="store-receipt" role="status" aria-live="polite" aria-atomic="true" hidden><span id="store-receipt-title"></span><p id="store-receipt-copy"></p></div>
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
  private readonly abort = new AbortController();

  constructor(private readonly refs: Record<string, HTMLElement>) {
    // Focusing a list row previews it without purchasing. Controller and keyboard
    // users receive exactly the same counter inspection as pointer users.
    refs['store-products'].addEventListener('focusin', event => {
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-action="store-select"]');
      if (!row || !this.state || row.dataset.value === this.selected) return;
      this.select(row.dataset.value!, this.state);
    }, { signal: this.abort.signal });
  }

  private state?: GameState;

  open(branchId: string, state: GameState): void {
    if (!weaponStore(branchId)) return;
    this.branchId = branchId;
    const held = STORE_PRODUCTS.find(product => equipped(state, product));
    const featured = held ?? storeProduct('catalog:sidearm') ?? STORE_PRODUCTS[0];
    if (featured) { this.selected = featured.id; this.currentCategory = featured.category; }
    this.refs['store-receipt'].hidden = true;
    this.signature = '';
    this.render(state);
  }

  select(productId: string, state: GameState): void {
    const product = storeProduct(productId);
    if (!product) return;
    this.selected = product.id;
    this.currentCategory = product.category;
    this.signature = '';
    this.render(state);
  }

  category(category: string, state: GameState): void {
    const products = STORE_PRODUCTS.filter(product => product.category === category);
    if (!products.length) return;
    this.currentCategory = category;
    if (!products.some(product => product.id === this.selected)) this.selected = products[0].id;
    this.signature = '';
    this.render(state);
    this.refs['store-products'].scrollTop = 0;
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
    const unit = definition?.category === 'utility' || definition?.category === 'throwable' ? 'units' : 'rounds';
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
    setText(this.refs['store-loaded-label'], melee ? 'CONDITION' : definition?.category === 'utility' ? 'READY TO USE' : 'LOADED');
    setText(this.refs['store-loaded'], melee ? 'READY' : `${ammunition.loaded} / ${ammunition.capacity}`);
    setText(this.refs['store-reserve-label'], definition?.category === 'utility' ? 'SPARE SUPPLIES' : 'IN RESERVE');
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
      : owned && !melee && !ammoOffer.allowed ? ammoOffer.reason : owned ? 'Select ammunition or equip this item before you leave.' : 'The displayed price is the total. Purchases are saved immediately.'));
    this.renderService('armor', state, accessReason);
    this.renderService('health', state, accessReason);
    this.ensurePreview(product);
  }

  private renderList(state: GameState): void {
    const products = STORE_PRODUCTS.filter(product => product.category === this.currentCategory);
    setText(this.refs['store-stock-count'], `${STORE_PRODUCTS.length} ITEMS`);
    setText(this.refs['store-category-name'], this.currentCategory);
    for (const button of this.refs['store-categories'].querySelectorAll<HTMLButtonElement>('button')) {
      button.setAttribute('aria-pressed', String(button.dataset.value === this.currentCategory));
    }
    const list = this.refs['store-products'];
    const focused = document.activeElement as HTMLElement | null;
    const focusedId = focused && list.contains(focused) ? focused.dataset.value : undefined;
    const scrollTop = list.scrollTop;
    list.innerHTML = products.map(product => {
      const owned = productOwned(state, product), offer = storeOffer(state, product, 'buy');
      const stowed = state.safehouse.stowed.some(id => id === product.weaponId);
      const locked = !owned && !offer.allowed && offer.label === 'Clearance required';
      const status = stowed ? 'AT FLAT 4' : equipped(state, product) ? 'EQUIPPED' : owned ? 'OWNED' : locked ? 'LOCKED' : 'IN STOCK';
      const image = product.kind === 'street'
        ? `<img src="${import.meta.env.BASE_URL}armory/${encodeURIComponent(product.weaponId)}.webp" alt="" loading="lazy">`
        : sign(categoryIcon(product));
      return `<button type="button" class="store-product-row${locked ? ' store-product-locked' : ''}" data-action="store-select" data-value="${escapeHtml(product.id)}" aria-pressed="${this.selected === product.id}" aria-label="${escapeHtml(product.name)}, ${owned ? status.toLowerCase() : money(product.price)}, inspect"><span class="store-row-picture">${image}</span><span class="store-row-copy"><strong>${escapeHtml(product.name)}</strong><small>${locked ? sign('lock') : ''}${status}</small></span><b>${owned ? '—' : money(product.price)}</b></button>`;
    }).join('');
    list.scrollTop = scrollTop;
    if (focusedId) {
      const replacement = [...list.querySelectorAll<HTMLButtonElement>('button')].find(button => button.dataset.value === focusedId);
      replacement?.focus({ preventScroll: true });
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
      { name: 'HIT IMPACT', value: String(damage), fraction: damage / 145 },
      { name: 'REACH', value: `${number(range)} m`, fraction: range / 100 },
      { name: weapon?.mode === 'melee' ? 'SWING INTERVAL' : 'CYCLE TIME', value: `${number(interval)} s`, fraction: Math.min(1, .07 / interval) },
    ];
    this.refs['store-stats'].innerHTML = statValues.map(stat => `<div class="store-stat"><div><span>${stat.name}</span><strong>${stat.value}</strong></div><span class="store-stat-track" aria-hidden="true"><i style="width:${Math.round(Math.max(.035, Math.min(1, stat.fraction)) * 100)}%"></i></span></div>`).join('');
  }

  private renderOffer(id: string, offer: ReturnType<typeof storeOffer>, accessReason: string | null): void {
    const button = this.refs[id] as HTMLButtonElement;
    button.disabled = !!accessReason || !offer.allowed;
    button.title = accessReason ?? offer.reason;
    setText(button.querySelector('span')!, offer.label);
    setText(button.querySelector('strong')!, offer.price > 0 ? money(offer.price) : id === 'store-equip' ? equipped(this.state!, storeProduct(this.selected)!) ? 'IN HAND' : 'NO CHARGE' : '—');
  }

  private renderService(service: 'armor' | 'health', state: GameState, accessReason: string | null): void {
    const offer = storeServiceOffer(state, service), button = this.refs['store-' + service] as HTMLButtonElement;
    button.disabled = !!accessReason || !offer.allowed;
    button.title = accessReason ?? offer.reason;
    setText(button.querySelector('b')!, offer.price > 0 ? money(offer.price) : 'FULL');
    setText(this.refs['store-' + service + '-level'], `${Math.ceil(service === 'armor' ? state.combat.armor : state.player.health)} / 100${offer.allowed ? ' · restore to full' : ''}`);
  }

  private ensurePreview(product: StoreProduct): void {
    if (this.previewFailed || this.refs['weapon-store-screen'].hidden) return;
    try {
      this.studio ??= new StoreStudio(this.refs['store-stage']);
      if (this.lastPreview !== product.id) { this.studio.show(product); this.lastPreview = product.id; }
    } catch {
      this.studio?.dispose(); this.studio = undefined;
      this.previewFailed = true;
      this.refs['store-stage-fallback'].hidden = false;
    }
  }

  receipt(message: string, success: boolean): void {
    window.clearTimeout(this.receiptTimer);
    this.refs['store-receipt'].hidden = false;
    this.refs['store-receipt'].dataset.result = success ? 'success' : 'declined';
    setText(this.refs['store-receipt-title'], success ? 'TRANSACTION COMPLETE' : 'COUNTER NOTICE');
    setText(this.refs['store-receipt-copy'], message);
    this.receiptTimer = window.setTimeout(() => { this.refs['store-receipt'].hidden = true; }, success ? 6500 : 9000);
    this.signature = '';
  }

  rotate(delta: number): void { this.studio?.rotate(delta); }
  dispose(): void { window.clearTimeout(this.receiptTimer); this.abort.abort(); this.studio?.dispose(); }
}
