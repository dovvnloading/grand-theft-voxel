import { restaurantByVenue, foodById, type FoodItem } from './food';
import { venueById } from './venues';
import { CITY_DISTRICTS } from './city-content';
import { activeProtagonist } from './protagonists';
import { nutritionPurchaseReason, nutritionReadout } from './nutrition';
import { restaurantServiceReason } from './core/venues';
import type { GameState } from './core/types';
import { interfaceArt, sign } from './ui-art';
import { restaurantSign } from './restaurant-sign';

const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const money = (value: number) => '$' + Math.max(0, Math.ceil(value)).toLocaleString('en-US');
const text = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
const categories: ReadonlyArray<{ id: 'all' | FoodItem['category']; label: string }> = [
  { id: 'all', label: 'The whole menu' }, { id: 'light', label: 'Lighter plates' },
  { id: 'meal', label: 'House plates' }, { id: 'treat', label: 'Something sweet' }, { id: 'drink', label: 'Drinks' },
];
const categoryLabel = (food: FoodItem) => categories.find(category => category.id === food.category)!.label;

function dishArt(food: FoodItem): string {
  return `<img src="${interfaceArt('display/catalog/dishes/' + food.id + '.webp')}" width="384" height="272" loading="lazy" decoding="async" alt="">`;
}

export const restaurantDialog = `<section id="restaurant-screen" class="modal restaurant-panel" role="dialog" aria-modal="true" aria-labelledby="restaurant-title" aria-describedby="restaurant-pause-note" hidden>
  <header class="restaurant-masthead counter-mast">
    <div class="restaurant-brand"><div class="restaurant-seal">${restaurantSign}<span>VESPER BAY</span></div><div><p id="restaurant-district">THE NEIGHBOURHOOD TABLE</p><h2 id="restaurant-title">Come on in.</h2><span id="restaurant-tagline"></span></div></div>
    <div class="restaurant-wallet"><span>YOUR CASH</span><strong id="restaurant-cash">$0</strong></div>
    <button type="button" class="restaurant-close" data-action="restaurant-close" aria-label="Put down the menu">${sign('close')}<span>BACK</span></button>
  </header>
  <div class="restaurant-address-strip"><span id="restaurant-address"></span><span id="restaurant-pause-note">AT THE COUNTER · GAME PAUSED</span></div>
  <div class="restaurant-layout">
    <section class="restaurant-menu" aria-label="Food menu">
      <div class="restaurant-menu-heading"><span>ON THE MENU</span><span id="restaurant-menu-count"></span></div>
      <nav id="restaurant-categories" class="restaurant-categories" aria-label="Menu sections"></nav>
      <nav id="restaurant-dishes" class="restaurant-dishes" aria-label="Choose a dish to inspect"></nav>
      <div class="restaurant-menu-note"><span class="restaurant-small-rule"></span><p id="restaurant-specialty"></p><small>Every order is served here and eaten now.</small></div>
    </section>
    <article class="restaurant-order" aria-labelledby="restaurant-dish-name">
      <div class="restaurant-order-scroll" data-scroll-panel tabindex="0" role="region" aria-label="Selected dish and body condition">
        <header class="restaurant-dish-heading"><span id="restaurant-dish-category"></span><span class="restaurant-check-number">GUEST CHECK <b id="restaurant-check-number">01</b></span></header>
        <div id="restaurant-dish-art" class="restaurant-dish-art"></div>
        <div class="restaurant-dish-title"><h3 id="restaurant-dish-name"></h3><span id="restaurant-dish-price"></span></div>
        <p id="restaurant-dish-description" class="restaurant-dish-description"></p>
        <dl class="restaurant-dish-stats"><div><dt>HEALTH RESTORED</dt><dd id="restaurant-heal"></dd></div><div><dt>ENERGY</dt><dd><span id="restaurant-calories"></span><small>kcal</small></dd></div><div><dt>FULLNESS</dt><dd id="restaurant-fill"></dd></div></dl>
        <section class="restaurant-body" aria-labelledby="restaurant-body-title"><div class="restaurant-body-heading"><h4 id="restaurant-body-title">BEFORE YOU ORDER</h4><span id="restaurant-body-lead"></span></div><div class="restaurant-body-values"><div><span>HEALTH</span><strong id="restaurant-health"></strong></div><div><span>WEIGHT</span><strong id="restaurant-weight"></strong></div><div><span id="restaurant-build"></span><strong id="restaurant-trend"></strong></div></div><div class="restaurant-fullness-heading"><span id="restaurant-fullness-label"></span><span id="restaurant-fullness-value"></span></div><div id="restaurant-fullness-meter" class="restaurant-fullness-meter" role="meter" aria-label="Current fullness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="restaurant-fullness-now"></i><i id="restaurant-fullness-preview"></i></div><p>Repeated calorie surplus adds weight over time. Walking, sprinting and dancing use energy. Digestion resumes when you put the menu down.</p></section>
      </div>
      <footer class="restaurant-order-dock"><div id="restaurant-receipt" class="restaurant-receipt" hidden><span id="restaurant-receipt-label">ORDER RECEIVED</span><p id="restaurant-receipt-copy"></p></div><p id="restaurant-offer-note"></p><button type="button" id="restaurant-buy" class="restaurant-buy" data-action="restaurant-buy" aria-describedby="restaurant-offer-note"><span>ORDER &amp; EAT</span><strong id="restaurant-buy-price"></strong>${sign('right')}</button></footer>
    </article>
  </div>
  <footer class="restaurant-footer"><span><kbd>TAB</kbd> / D-PAD Browse &nbsp; <kbd>ENTER</kbd> / A Select &nbsp; <kbd>ESC</kbd> / B Back</span></footer>
  <p id="restaurant-announcement" class="restaurant-announcement" role="status" aria-live="polite" aria-atomic="true"></p>
</section>`;

/** Placed beside the existing health readout; never opens a remote restaurant. */
export const nutritionHud = `<div id="nutrition-hud" class="nutrition-hud" aria-label="Body condition" hidden><div><span id="nutrition-hud-label"></span><strong id="nutrition-hud-weight"></strong></div><div class="nutrition-hud-bottom"><span id="nutrition-hud-fullness"></span><span id="nutrition-hud-trend"></span></div><div id="nutrition-hud-meter" class="nutrition-hud-meter" role="meter" aria-label="Fullness" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i id="nutrition-hud-bar"></i></div></div>`;

/** View-only. The simulation revalidates every order at the physical food counter. */
export class RestaurantUI {
  selected = '';
  venueId = '';
  private currentCategory = 'all';
  private signature = '';
  private hudSignature = '';
  private listKey = '';
  private illustrated = '';
  private state?: GameState;
  private readonly rows = new Map<string, HTMLButtonElement>();
  private readonly abort = new AbortController();

  constructor(private readonly refs: Record<string, HTMLElement>) {
    refs['restaurant-dishes'].addEventListener('focusin', event => {
      const row = (event.target as HTMLElement).closest<HTMLElement>('[data-action="restaurant-select"]');
      if (row?.dataset.value && row.dataset.value !== this.selected && this.state) this.select(row.dataset.value, this.state);
    }, { signal: this.abort.signal });
  }

  open(venueId: string, state: GameState): void {
    const restaurant = restaurantByVenue(venueId);
    if (!restaurant?.menu.length) return;
    this.venueId = venueId;
    this.selected = restaurant.menu.find(item => item.category === 'meal')?.id ?? restaurant.menu[0].id;
    this.currentCategory = 'all';
    this.listKey = this.signature = this.illustrated = '';
    this.refs['restaurant-receipt'].hidden = true;
    text(this.refs['restaurant-announcement'], '');
    this.refs['restaurant-categories'].innerHTML = categories.filter(category => category.id === 'all' || restaurant.menu.some(item => item.category === category.id))
      .map(category => `<button type="button" data-action="restaurant-category" data-value="${category.id}" aria-pressed="${category.id === 'all'}">${category.label}</button>`).join('');
    this.update(state);
    this.refs['restaurant-screen'].querySelector('.restaurant-order-scroll')!.scrollTop = 0;
    this.refs['restaurant-screen'].querySelector('.restaurant-layout')!.scrollTop = 0;
    this.refs['restaurant-dishes'].scrollTop = this.refs['restaurant-dishes'].scrollLeft = 0;
    // The modal becomes visible immediately after open(). Measure once layout
    // exists, without scrolling the whole mobile page to the inspection.
    requestAnimationFrame(() => {
      if (this.venueId === venueId && !this.refs['restaurant-screen'].hidden) this.revealSelection();
    });
  }

  select(foodId: string, state: GameState): void {
    if (!foodById(this.venueId, foodId)) return;
    const changed = this.selected !== foodId;
    this.selected = foodId;
    this.signature = '';
    this.update(state);
    if (changed) this.refs['restaurant-screen'].querySelector('.restaurant-order-scroll')!.scrollTop = 0;
  }

  category(value: string, state: GameState): void {
    const restaurant = restaurantByVenue(this.venueId);
    if (!restaurant || !categories.some(category => category.id === value)) return;
    const items = restaurant.menu.filter(item => value === 'all' || item.category === value);
    if (!items.length) return;
    this.currentCategory = value;
    if (!items.some(item => item.id === this.selected)) this.selected = items[0].id;
    this.signature = '';
    this.update(state);
    this.refs['restaurant-dishes'].scrollTop = this.refs['restaurant-dishes'].scrollLeft = 0;
    this.revealSelection();
  }

  private revealSelection(): void {
    const row = this.rows.get(this.selected), list = this.refs['restaurant-dishes'];
    if (!row) return;
    const item = row.getBoundingClientRect(), viewport = list.getBoundingClientRect();
    const left = viewport.left + list.clientLeft, top = viewport.top + list.clientTop;
    list.scrollBy({
      left: item.left < left ? item.left - left : Math.max(0, item.right - left - list.clientWidth),
      top: item.top < top ? item.top - top : Math.max(0, item.bottom - top - list.clientHeight),
      behavior: 'instant',
    });
  }

  update(state: GameState): void {
    this.state = state;
    const restaurant = restaurantByVenue(this.venueId), food = foodById(this.venueId, this.selected);
    if (!restaurant || !food) return;
    const body = nutritionReadout(state), venue = venueById(this.venueId);
    const reason = restaurantServiceReason(state, this.venueId) ?? nutritionPurchaseReason(state, food)
      ?? (state.player.cash < food.price ? `You need ${money(food.price - state.player.cash)} more for this order.` : null);
    const signature = [this.venueId, this.selected, this.currentCategory, state.player.health, state.player.cash,
      body.weightKg.toFixed(1), body.fullness.toFixed(1), body.condition, body.trend, reason, activeProtagonist(state)].join(':');
    if (signature === this.signature) return;
    this.signature = signature;
    const focused = document.activeElement as HTMLElement | null;
    text(this.refs['restaurant-title'], restaurant.name);
    text(this.refs['restaurant-tagline'], restaurant.tagline);
    text(this.refs['restaurant-district'], `${CITY_DISTRICTS.find(district => district.id === venue?.districtId)?.name.toUpperCase() ?? 'VESPER BAY'} / THE NEIGHBOURHOOD TABLE`);
    text(this.refs['restaurant-address'], venue?.address ?? 'Vesper Bay');
    text(this.refs['restaurant-cash'], money(state.player.cash));
    text(this.refs['restaurant-menu-count'], `${restaurant.menu.length} HOUSE FAVOURITES`);
    text(this.refs['restaurant-specialty'], restaurant.specialty);
    for (const button of this.refs['restaurant-categories'].querySelectorAll<HTMLButtonElement>('button')) button.setAttribute('aria-pressed', String(button.dataset.value === this.currentCategory));
    this.renderList(state);
    text(this.refs['restaurant-dish-category'], categoryLabel(food).toUpperCase());
    text(this.refs['restaurant-check-number'], String(restaurant.menu.indexOf(food) + 1).padStart(2, '0'));
    if (this.illustrated !== food.id) { this.refs['restaurant-dish-art'].innerHTML = dishArt(food); this.illustrated = food.id; }
    text(this.refs['restaurant-dish-name'], food.name);
    text(this.refs['restaurant-dish-price'], money(food.price));
    text(this.refs['restaurant-dish-description'], food.description);
    const heal = Math.max(0, Math.min(100 - state.player.health, food.heal));
    text(this.refs['restaurant-heal'], heal > 0 ? `+${Math.ceil(heal)}` : 'Full');
    this.refs['restaurant-heal'].title = `Up to ${food.heal} health. Health is capped at 100.`;
    text(this.refs['restaurant-calories'], food.calories.toLocaleString('en-US'));
    text(this.refs['restaurant-fill'], `+${food.fullness}%`);
    text(this.refs['restaurant-body-lead'], activeProtagonist(state).toUpperCase());
    text(this.refs['restaurant-health'], `${Math.ceil(state.player.health)} / 100`);
    text(this.refs['restaurant-weight'], `${body.weightKg.toFixed(1)} kg`);
    text(this.refs['restaurant-build'], body.condition.toUpperCase());
    text(this.refs['restaurant-trend'], body.trend);
    text(this.refs['restaurant-fullness-label'], body.fullnessLabel);
    text(this.refs['restaurant-fullness-value'], `${Math.round(body.fullness)}% → ${Math.round(Math.min(100, body.fullness + food.fullness))}% after eating`);
    this.refs['restaurant-fullness-now'].style.width = `${body.fullness}%`;
    this.refs['restaurant-fullness-preview'].style.left = `${body.fullness}%`;
    this.refs['restaurant-fullness-preview'].style.width = `${Math.min(food.fullness, 100 - body.fullness)}%`;
    this.refs['restaurant-fullness-meter'].setAttribute('aria-valuenow', String(Math.round(body.fullness)));
    this.refs['restaurant-fullness-meter'].setAttribute('aria-valuetext', `${Math.round(body.fullness)} percent full. ${body.fullnessLabel}. This order adds ${food.fullness} percent.`);
    const button = this.refs['restaurant-buy'] as HTMLButtonElement;
    button.disabled = !!reason;
    button.dataset.value = food.id;
    button.setAttribute('aria-label', `Order and eat ${food.name} for ${money(food.price)}`);
    text(this.refs['restaurant-buy-price'], money(food.price));
    text(this.refs['restaurant-offer-note'], reason ? `${reason}${body.mealCooldown > 0 ? ' Put down the menu and finish eating before ordering again.' : ''}` : heal <= 0
      ? 'Your health is full. This order still costs money and adds calories and fullness.'
      : heal < food.heal ? `Restores ${Math.ceil(heal)} health to full. The whole serving adds calories and fullness.`
        : `Restores ${food.heal} health now. Food and body changes are saved with your purchase.`);
    this.refs['restaurant-offer-note'].classList.toggle('restaurant-offer-blocked', !!reason);
    if (focused === button && button.disabled) this.rows.get(this.selected)?.focus({ preventScroll: true });
  }

  private renderList(state: GameState): void {
    const restaurant = restaurantByVenue(this.venueId)!;
    const items = restaurant.menu.filter(item => this.currentCategory === 'all' || item.category === this.currentCategory);
    const key = `${this.venueId}:${this.currentCategory}`, list = this.refs['restaurant-dishes'];
    if (key !== this.listKey) {
      const hadFocus = list.contains(document.activeElement);
      this.rows.clear();
      list.innerHTML = items.map(food => `<button type="button" class="restaurant-dish-row" data-action="restaurant-select" data-value="${escape(food.id)}" aria-pressed="false"><span class="restaurant-dish-thumb" aria-hidden="true">${dishArt(food)}</span><span class="restaurant-dish-copy"><strong>${escape(food.name)}</strong><small>${escape(food.description)}</small><span class="restaurant-row-facts"><span class="restaurant-row-heal"></span><span>${food.calories} kcal</span><span>FILL +${food.fullness}%</span></span></span><span class="restaurant-row-price">${money(food.price)}<small class="restaurant-row-affordability" hidden>SHORT</small></span></button>`).join('');
      for (const row of list.querySelectorAll<HTMLButtonElement>('[data-action="restaurant-select"]')) this.rows.set(row.dataset.value!, row);
      this.listKey = key;
      if (hadFocus) this.rows.get(this.selected)?.focus({ preventScroll: true });
    }
    for (const food of items) {
      const row = this.rows.get(food.id)!;
      row.setAttribute('aria-pressed', String(food.id === this.selected));
      const heal = Math.max(0, Math.min(food.heal, 100 - state.player.health));
      text(row.querySelector<HTMLElement>('.restaurant-row-heal')!, heal > 0 ? `+${Math.ceil(heal)} HEALTH` : 'FULL HEALTH');
      row.querySelector<HTMLElement>('.restaurant-row-affordability')!.hidden = state.player.cash >= food.price;
    }
  }

  receipt(message: string, ok = true): void {
    const receipt = this.refs['restaurant-receipt'];
    receipt.hidden = false;
    receipt.classList.toggle('restaurant-receipt-error', !ok);
    text(this.refs['restaurant-receipt-label'], ok ? 'SERVED · ENJOY YOUR FOOD' : 'ORDER NOT PLACED');
    text(this.refs['restaurant-receipt-copy'], message);
    text(this.refs['restaurant-announcement'], message);
    this.rows.get(this.selected)?.focus({ preventScroll: true });
  }

  updateHud(state: GameState, playing: boolean): void {
    const hud = this.refs['nutrition-hud'];
    if (!hud) return;
    hud.hidden = !playing;
    if (!playing) return;
    const body = nutritionReadout(state);
    const signature = [activeProtagonist(state), body.condition, body.weightKg.toFixed(1), body.fullness.toFixed(1), body.trend].join(':');
    if (signature === this.hudSignature) return;
    this.hudSignature = signature;
    text(this.refs['nutrition-hud-label'], body.condition.toUpperCase());
    text(this.refs['nutrition-hud-weight'], `${body.weightKg.toFixed(1)} kg`);
    text(this.refs['nutrition-hud-fullness'], `${body.fullnessLabel} · ${Math.round(body.fullness)}%`);
    text(this.refs['nutrition-hud-trend'], body.trend);
    this.refs['nutrition-hud-bar'].style.width = `${body.fullness}%`;
    this.refs['nutrition-hud-meter'].setAttribute('aria-valuenow', String(Math.round(body.fullness)));
    hud.title = `${activeProtagonist(state).toUpperCase()} · ${body.condition}. Weight ${body.trend.toLowerCase()}. Repeated excess food adds weight; walking, sprinting and dancing use energy.`;
  }

  dispose(): void { this.abort.abort(); }
}
