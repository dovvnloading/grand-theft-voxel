import { restaurantByVenue, foodById, type FoodItem } from './food';
import { venueById } from './venues';
import { CITY_DISTRICTS } from './city-content';
import { activeProtagonist } from './protagonists';
import { nutritionPurchaseReason, nutritionReadout } from './nutrition';
import { restaurantServiceReason } from './core/venues';
import type { GameState } from './core/types';
import { sign } from './ui-art';
import { restaurantSign } from './restaurant-sign';

const escape = (value: string) => value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const money = (value: number) => '$' + Math.max(0, Math.ceil(value)).toLocaleString('en-US');
const text = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
const categories: ReadonlyArray<{ id: 'all' | FoodItem['category']; label: string }> = [
  { id: 'all', label: 'The whole menu' }, { id: 'light', label: 'Lighter plates' },
  { id: 'meal', label: 'House plates' }, { id: 'treat', label: 'Something sweet' }, { id: 'drink', label: 'Drinks' },
];
const categoryLabel = (food: FoodItem) => categories.find(category => category.id === food.category)!.label;

/** Authored illustrations share the printed menu's muted house palette. */
function dishArt(food: FoodItem): string {
  const title = (food.name + ' ' + food.description).toLowerCase();
  let dish: string;
  if (food.category === 'drink') {
    dish = `<ellipse cx="160" cy="166" rx="77" ry="20" fill="#cec5ad"/><ellipse cx="160" cy="161" rx="70" ry="18" fill="#faf5e5" stroke="#514c3c" stroke-width="2"/><path d="M203 89h17c26 0 25 36-7 39h-12" fill="none" stroke="#514c3c" stroke-width="10"/><path d="M111 77h96l-9 66c-3 21-69 21-73 0z" fill="#f6efdc" stroke="#514c3c" stroke-width="2"/><ellipse cx="159" cy="77" rx="48" ry="13" fill="#514c3c"/><ellipse cx="159" cy="76" rx="40" ry="8" fill="#8d6748"/><path d="M139 54c-12-12 9-16 0-29m24 29c-12-12 9-16 0-29m24 29c-12-12 9-16 0-29" fill="none" stroke="#857f69" stroke-width="2" stroke-linecap="round"/>`;
  } else if (/burger|sandwich|bread roll|soft roll/.test(title)) {
    dish = `<ellipse cx="160" cy="169" rx="99" ry="26" fill="#cec5ad"/><ellipse cx="160" cy="161" rx="100" ry="29" fill="#faf5e5" stroke="#514c3c" stroke-width="2"/><path d="M95 137q65 23 130 0v13q-65 32-130 0z" fill="#bd8651" stroke="#514c3c" stroke-width="2"/><path d="M94 123q67-15 132 0v15q-67 22-132 0z" fill="#66513d" stroke="#514c3c" stroke-width="2"/><path d="M92 119l17-8 20 7 18-10 20 9 21-8 21 10 18-7 3 14-25 5-20-7-21 8-19-8-19 9-18-7-16 5z" fill="#8a9e67" stroke="#514c3c" stroke-width="1.5"/><path d="M94 110q8-56 66-56t66 56q-63 24-132 0z" fill="#d4a167" stroke="#514c3c" stroke-width="2"/><path d="m125 80 6-3m17-9 6 3m19-2 7 2m17 13 6 2m-58 7 6 2m17-5 6 3" stroke="#fff0ca" stroke-width="3" stroke-linecap="round"/>`;
  } else if (food.category === 'treat') {
    dish = `<ellipse cx="160" cy="169" rx="98" ry="26" fill="#cec5ad"/><ellipse cx="160" cy="160" rx="100" ry="30" fill="#faf5e5" stroke="#514c3c" stroke-width="2"/><path d="m101 110 89-46 46 50-115 43-20-14z" fill="#d6b17a" stroke="#514c3c" stroke-width="2"/><path d="m105 123 19 16 107-36 5 19-113 41-22-17z" fill="#b87857" stroke="#514c3c" stroke-width="2"/><path d="m101 110 89-46 46 37-115 43z" fill="#ead5aa" stroke="#514c3c" stroke-width="2"/><path d="m120 111 66-32m-49 45 63-32m-46 26-30-17m53 10-32-19m52 10-30-21" fill="none" stroke="#ba8b58" stroke-width="5" stroke-linecap="round"/>`;
  } else if (/noodle|rice bowl/.test(title)) {
    dish = `<ellipse cx="160" cy="174" rx="83" ry="19" fill="#cec5ad"/><path d="M75 101q9 75 85 75t85-75" fill="#ede0c6" stroke="#514c3c" stroke-width="2"/><path d="M91 129q69 24 138 0" fill="none" stroke="var(--restaurant-accent)" stroke-width="5"/><ellipse cx="160" cy="101" rx="85" ry="28" fill="#f9f2df" stroke="#514c3c" stroke-width="2"/><ellipse cx="160" cy="102" rx="73" ry="21" fill="#c69d69"/><path d="M105 96q23-22 52 1t57 0M103 107q25-22 53 0t58 0m-101 6q23-22 51-5t40 0" fill="none" stroke="#f5dd9f" stroke-width="4" stroke-linecap="round"/><ellipse cx="185" cy="91" rx="18" ry="12" fill="#fbf3d4" transform="rotate(17 185 91)"/><ellipse cx="185" cy="91" rx="8" ry="7" fill="#c49446"/><path d="m117 83 9 10m7-14 7 12m-28 17 8 5m68 4 10-2m-32-7 10 5" stroke="#768557" stroke-width="5" stroke-linecap="round"/><path d="m204 70 59-37m-53 42 58-34" stroke="#514c3c" stroke-width="4" stroke-linecap="round"/>`;
  } else if (/fruit pot/.test(title)) {
    dish = `<ellipse cx="160" cy="174" rx="83" ry="19" fill="#cec5ad"/><path d="M89 112q7 62 71 62t71-62" fill="#ede0c6" stroke="#514c3c" stroke-width="2"/><ellipse cx="160" cy="112" rx="71" ry="25" fill="#f9f2df" stroke="#514c3c" stroke-width="2"/><path d="M107 110q-11-34 10-41 19-5 27 22l-12 29z" fill="#a4ac73" stroke="#514c3c" stroke-width="2"/><path d="M142 111q-5-38 20-40 25 2 23 36l-19 20z" fill="#be7d63" stroke="#514c3c" stroke-width="2"/><path d="M167 116q16-41 37-23 17 18-17 37z" fill="#d7b96d" stroke="#514c3c" stroke-width="2"/><path d="m117 79 14 30m33-29-1 30m32-7-15 18" stroke="#f0dfb7" stroke-width="4" stroke-linecap="round"/><path d="m123 68 4-11m33 13 4-13" stroke="#64734c" stroke-width="3" stroke-linecap="round"/>`;
  } else if (/broth|soup|chowder|stew/.test(title)) {
    dish = `<ellipse cx="160" cy="174" rx="85" ry="19" fill="#cec5ad"/><path d="M75 102q11 71 85 71t85-71" fill="#ede0c6" stroke="#514c3c" stroke-width="2"/><path d="M91 129q69 23 138 0" fill="none" stroke="var(--restaurant-accent)" stroke-width="5"/><ellipse cx="160" cy="102" rx="85" ry="28" fill="#f9f2df" stroke="#514c3c" stroke-width="2"/><ellipse cx="160" cy="103" rx="72" ry="20" fill="#b99064"/><path d="m115 101 12-5 10 7-12 6zm35-9 11-5 11 7-11 6zm16 17 11-5 11 7-11 6z" fill="#ead6ab" stroke="#8c7651" stroke-width="1"/><path d="m145 111 9-3m31-16 10 3m-66-10 7 3m60 18 10-3" stroke="#7a8b5b" stroke-width="4" stroke-linecap="round"/><path d="M122 59c-10-12 9-14 0-28m30 28c-10-12 9-14 0-28m30 28c-10-12 9-14 0-28" fill="none" stroke="#857f69" stroke-width="2" stroke-linecap="round"/>`;
  } else if (/grilled catch|quay fry/.test(title)) {
    dish = `<ellipse cx="160" cy="168" rx="104" ry="28" fill="#cec5ad"/><ellipse cx="160" cy="150" rx="107" ry="43" fill="#faf5e5" stroke="#514c3c" stroke-width="2"/><ellipse cx="160" cy="147" rx="86" ry="30" fill="none" stroke="#cec5ad"/><path d="M94 135q51-66 117-11-24 49-99 30l-28 11 10-30-14-21z" fill="#c6ac7d" stroke="#514c3c" stroke-width="2"/><path d="M107 139q49-30 91-11m-45-16-6 28m23-27-5 28" fill="none" stroke="#8f7857" stroke-width="2"/><circle cx="195" cy="130" r="2.5" fill="#514c3c"/><path d="M215 144q-5-31 19-24 7 19-17 32m-2-5q16 1 18 17-19 8-24-10" fill="#87966a" stroke="#514c3c" stroke-width="1.5"/><path d="M119 169a18 18 0 0 1 29-17l-13 16z" fill="#e6d089" stroke="#514c3c" stroke-width="1.5"/>`;
  } else if (food.category === 'light' || /salad|garden/.test(title)) {
    dish = `<ellipse cx="160" cy="165" rx="100" ry="28" fill="#cec5ad"/><ellipse cx="160" cy="149" rx="104" ry="42" fill="#faf5e5" stroke="#514c3c" stroke-width="2"/><ellipse cx="160" cy="145" rx="84" ry="30" fill="none" stroke="#cec5ad"/><path d="M100 138c-30-39 5-58 32-33-13-57 33-66 43-15 28-39 61-16 35 19 56-4 49 33 9 34-8 30-45 34-57 8-29 34-62 19-62-13z" fill="#829263" stroke="#514c3c" stroke-width="2"/><path d="m117 128 29 15m6-39 10 35m35-22-25 25m36-7-32 10" stroke="#c9d2a7" stroke-width="3" stroke-linecap="round"/><circle cx="127" cy="143" r="12" fill="#ba7055" stroke="#514c3c" stroke-width="1.5"/><circle cx="192" cy="146" r="11" fill="#ba7055" stroke="#514c3c" stroke-width="1.5"/><path d="m151 131 12-7 8 10-13 7zM135 106l12-4 5 11-12 5z" fill="#e4ca8a" stroke="#514c3c" stroke-width="1.5"/>`;
  } else {
    dish = `<ellipse cx="160" cy="169" rx="105" ry="28" fill="#cec5ad"/><ellipse cx="160" cy="148" rx="108" ry="44" fill="#faf5e5" stroke="#514c3c" stroke-width="2"/><ellipse cx="160" cy="147" rx="87" ry="31" fill="none" stroke="#cec5ad"/><path d="M97 130q24-45 75-31l31 24q-24 45-78 40z" fill="#c49864" stroke="#514c3c" stroke-width="2"/><path d="m119 116 41 28m-25-39 42 27m-23-29 38 23" stroke="#7d6446" stroke-width="3" stroke-linecap="round"/><path d="m196 140 11-37 10 4-10 36m8 5 15-35 9 5-15 35m-27-17 4-35 9 2-5 37" fill="#ddbb72" stroke="#514c3c" stroke-width="1.5"/><path d="M95 147q-25-18-14-31 21 2 22 25 1-26 20-24 5 17-15 32" fill="#839365" stroke="#514c3c" stroke-width="1.5"/>`;
  }
  return `<svg viewBox="0 0 320 210" role="img" aria-label="${escape(food.name)} menu illustration"><path d="M38 53v104m-7-104v27q7 14 14 0V53m-7 104v28M277 67v116m0-116c-11 3-13 42 0 46" fill="none" stroke="#a69e87" stroke-width="2" stroke-linecap="round"/>${dish}</svg>`;
}

export const restaurantDialog = `<section id="restaurant-screen" class="modal restaurant-panel" role="dialog" aria-modal="true" aria-labelledby="restaurant-title" aria-describedby="restaurant-pause-note" hidden>
  <header class="restaurant-masthead">
    <div class="restaurant-brand"><div class="restaurant-seal">${restaurantSign}<span>VESPER BAY</span></div><div><p id="restaurant-district">THE NEIGHBOURHOOD TABLE</p><h2 id="restaurant-title">Come on in.</h2><span id="restaurant-tagline"></span></div></div>
    <div class="restaurant-wallet"><span>YOUR CASH</span><strong id="restaurant-cash">$0</strong></div>
    <button type="button" class="restaurant-close" data-action="restaurant-close" aria-label="Put down the menu">${sign('close')}<span>BACK</span></button>
  </header>
  <div class="restaurant-address-strip"><span id="restaurant-address"></span><span id="restaurant-pause-note">AT THE COUNTER · GAME PAUSED</span></div>
  <div class="restaurant-layout">
    <section class="restaurant-menu" aria-label="Food menu">
      <div class="restaurant-menu-heading"><span>GOOD FOOD. YOUR CALL.</span><span id="restaurant-menu-count"></span></div>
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
  <footer class="restaurant-footer"><span>TAKE A MOMENT. THE CITY CAN WAIT.</span><span><kbd>TAB</kbd> / D-PAD Browse &nbsp; <kbd>ENTER</kbd> / A Select &nbsp; <kbd>ESC</kbd> / B Back</span></footer>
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
    this.refs['restaurant-screen'].style.setProperty('--restaurant-accent', restaurant.accent);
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
      list.innerHTML = items.map(food => `<button type="button" class="restaurant-dish-row" data-action="restaurant-select" data-value="${escape(food.id)}" aria-pressed="false"><span class="restaurant-dish-number">${String(restaurant.menu.indexOf(food) + 1).padStart(2, '0')}</span><span class="restaurant-dish-copy"><strong>${escape(food.name)}</strong><small>${escape(food.description)}</small><span class="restaurant-row-facts"><span class="restaurant-row-heal"></span><span>${food.calories} kcal</span><span>FILL +${food.fullness}%</span></span></span><span class="restaurant-row-price">${money(food.price)}<small class="restaurant-row-affordability" hidden>SHORT</small></span></button>`).join('');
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
