import { CLOTHING_OUTFITS, clothingOutfit, type ClothingEdit, type ClothingOutfit } from './clothing-catalog';
import { CLOTHING_STORES, clothingStore } from './clothing-stores';
import { clothingAccessReason, clothingOffer, clothingOwned } from './core/clothing';
import type { GameState } from './core/types';
import { activeProtagonist } from './protagonists';
import { bodyShape } from './nutrition';
import { ClothingStudio } from './render/clothing-studio';
import { sign } from './ui-art';

const money = (amount: number) => Number.isFinite(amount) ? '$' + Math.ceil(Math.max(0, amount)).toLocaleString('en-US') : '—';
const hex = (value: number) => '#' + value.toString(16).padStart(6, '0');
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const setText = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
type StyleEdit = Exclude<ClothingEdit, 'shared'> | 'all';
const editName = (edit: ClothingEdit) => edit === 'mara' ? "Mara's edit" : edit === 'kian' ? "Kian's edit" : 'Shared essentials';
const rackOrder = (outfit: ClothingOutfit) => outfit.id === 'original' ? 0 : outfit.edit === 'shared' ? 2 : 1;
// Arrange the rail once. Filtering and purchases never move a focused product node.
const FITTING_RACK = [...CLOTHING_OUTFITS].sort((a, b) => rackOrder(a) - rackOrder(b));

export const clothingSymbol = `<svg class="clothing-symbol" viewBox="0 0 32 32" fill="none" aria-hidden="true"><path d="M12.5 7.5a3.5 3.5 0 1 1 5.8 2.64c-1.2.98-2.3 1.5-2.3 3.36v1l12 8a1.4 1.4 0 0 1-.8 2.6H4.8A1.4 1.4 0 0 1 4 22.5L16 14.5" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const brandMark = `<svg class="clothing-brand-mark" viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="currentColor">
  <g class="clothing-mark-shift"><path d="M9 9h46v46H9z" stroke-width="2"/><path d="M14 14h36v36H14z" stroke-dasharray="2 3"/><path d="M40 22H26l-5 10h17l-5 10H19M45 22l-10 20" stroke-width="3"/></g>
  <g class="clothing-mark-static"><path d="M9 11h46v42H9z" stroke-width="1.3"/><path d="M39 15 22 34h12l-9 16 20-23H32z" stroke-width="2.4"/><path d="M4 20h8M52 44h8M4 44h8M52 20h8" stroke-width="2"/></g>
  <g class="clothing-mark-vale"><path d="M32 4 57 19v26L32 60 7 45V19z" stroke-width="1.2"/><path d="m16 20 9 25 10-25M33 45V20h7q10 0 8 9-1 5-12 5l12 11" stroke-width="2"/><path d="M22 51h20M23 13h18" stroke-width="1"/></g>
</svg>`;

export const clothingDialog = `<section id="clothing-screen" class="modal clothing-panel" data-store="second-shift" role="dialog" aria-modal="true" aria-labelledby="clothing-title" hidden>
  <header class="clothing-masthead">
    <div class="clothing-brand">${brandMark}<div><p id="clothing-brand-eyebrow">INDEPENDENT CLOTHIERS · VESPER BAY</p><h2 id="clothing-title">Second Shift</h2><span id="clothing-brand-line">WORKWEAR &amp; EVERYDAY GOODS</span></div></div>
    <div class="clothing-wallet"><span>YOUR CASH</span><strong id="clothing-cash">$0</strong></div>
    <button type="button" data-action="clothing-close" class="clothing-leave" aria-label="Leave clothing store">${sign('close')}<span>LEAVE</span></button>
  </header>
  <div class="clothing-address-bar"><span>${sign('pin')}<span id="clothing-address"></span></span><span id="clothing-counter-status">FITTING ROOM OPEN</span></div>
  <div class="clothing-layout">
    <aside class="clothing-catalog" aria-label="Clothing collection">
      <nav class="clothing-tabs" aria-label="Browse clothing"><button type="button" id="clothing-collection-tab" data-action="clothing-category" data-value="collection" aria-pressed="true">Collection <span id="clothing-collection-count">12</span></button><button type="button" id="clothing-wardrobe-tab" data-action="clothing-category" data-value="wardrobe" aria-pressed="false">Your wardrobe <span id="clothing-wardrobe-count">1</span></button></nav>
      <div class="clothing-edits" role="group" aria-label="Choose a style edit. All outfits fit both characters.">
        <button type="button" id="clothing-edit-mara" data-action="clothing-edit" data-value="mara" aria-pressed="true"><strong>Mara <i id="clothing-edit-mara-count">9</i></strong><span>WOMEN'S STYLES</span></button>
        <button type="button" id="clothing-edit-kian" data-action="clothing-edit" data-value="kian" aria-pressed="false"><strong>Kian <i id="clothing-edit-kian-count">9</i></strong><span>MEN'S STYLES</span></button>
        <button type="button" id="clothing-edit-all" data-action="clothing-edit" data-value="all" aria-pressed="false"><strong>All<span class="clothing-edit-full-word"> styles</span> <i id="clothing-edit-all-count">12</i></strong><span>THE FULL RAIL</span></button>
      </div>
      <div class="clothing-catalog-heading"><span id="clothing-list-title">MARA'S EDIT</span><span id="clothing-list-count">09 LOOKS</span></div>
      <nav id="clothing-products" class="clothing-products" aria-label="Select an outfit to try on"></nav>
      <div class="clothing-catalog-note">${clothingSymbol}<p id="clothing-collection-note">A complete look, from collar to sole.</p><span id="clothing-edit-note">WOMEN'S STYLES + SHARED ESSENTIALS</span></div>
    </aside>
    <article class="clothing-inspection" aria-labelledby="clothing-outfit-name">
      <header class="clothing-outfit-heading"><div><p><span id="clothing-look-number">LOOK 01 / 09</span><span id="clothing-outfit-brand"></span></p><h3 id="clothing-outfit-name"></h3></div><span id="clothing-outfit-price" class="clothing-price"></span></header>
      <div id="clothing-inspection-scroll" class="clothing-inspection-scroll" data-scroll-panel tabindex="0" role="region" aria-label="Outfit fitting and details">
        <div class="clothing-fitting">
          <div class="clothing-stage-label"><span id="clothing-fitting-person">FITTING / MARA</span><span id="clothing-fitting-state">TRYING ON</span></div>
          <div class="clothing-mirror-rule" aria-hidden="true"></div><div id="clothing-stage-word" class="clothing-stage-word" aria-hidden="true">SHIFT</div>
          <div id="clothing-stage" class="clothing-stage" role="img" aria-label="Live outfit fitting"></div>
          <div id="clothing-stage-fallback" class="clothing-stage-fallback" hidden>${clothingSymbol}<p>The fitting mirror is unavailable.</p><span>You can still browse, buy and change outfits.</span></div>
          <div class="clothing-turn-controls"><button type="button" data-action="clothing-turn-left" aria-label="Rotate outfit left">${sign('left')} TURN</button><div class="clothing-view-controls" role="group" aria-label="Inspect outfit"><button type="button" data-action="clothing-view" data-value="front" aria-label="View outfit from the front">FRONT</button><span aria-hidden="true">/</span><button type="button" data-action="clothing-view" data-value="back" aria-label="View outfit from the back">BACK</button></div><button type="button" data-action="clothing-turn-right" aria-label="Rotate outfit right">TURN ${sign('right')}</button></div>
          <p class="clothing-preview-note" id="clothing-preview-note">Try it on. Decide when you are ready.</p>
        </div>
        <div id="clothing-story" class="clothing-story" data-scroll-panel tabindex="0" role="region" aria-label="Outfit details">
          <div class="clothing-story-top"><span class="clothing-story-kicker">THE DETAILS</span><span id="clothing-owned-status" class="clothing-owned-status">IN STORE</span></div>
          <div class="clothing-edit-ticket"><span id="clothing-outfit-edit">SHARED ESSENTIALS</span><span id="clothing-outfit-season">VESPER BAY / AUTUMN '98</span></div>
          <p id="clothing-outfit-description" class="clothing-outfit-description"></p>
          <ol id="clothing-construction" class="clothing-construction" aria-label="Garment construction details"></ol>
          <dl class="clothing-specification"><div><dt>FABRIC</dt><dd id="clothing-fabric"></dd></div><div><dt>CUT &amp; FINISH</dt><dd id="clothing-cut"></dd></div><div><dt>COLORWAY</dt><dd id="clothing-colorway"></dd></div></dl>
          <div id="clothing-palette" class="clothing-palette" aria-label="Outfit colors"></div>
          <div class="clothing-worn-note"><span>ON THE STREET</span><p id="clothing-current-look"></p></div>
          <p class="clothing-tailoring-note" id="clothing-tailoring-note">Complete outfits, fitted for both leads.<br>Wear your own way through the city.</p>
        </div>
      </div>
      <div class="clothing-action-dock" role="group" aria-label="Purchase or wear this outfit">
        <div id="clothing-receipt" class="clothing-receipt" hidden aria-hidden="true"><strong id="clothing-receipt-title"></strong><p id="clothing-receipt-copy"></p></div>
        <div class="clothing-checkout"><div><span id="clothing-total-label">COMPLETE OUTFIT</span><strong id="clothing-total">$0</strong></div><button type="button" id="clothing-buy" data-action="clothing-buy" class="clothing-purchase" aria-describedby="clothing-offer-note"><span>Purchase &amp; wear</span>${sign('right')}</button><button type="button" id="clothing-equip" data-action="clothing-equip" class="clothing-purchase" aria-describedby="clothing-offer-note" hidden><span>Wear outfit</span>${sign('right')}</button></div>
        <p id="clothing-offer-note" class="clothing-offer-note"></p>
      </div>
    </article>
  </div>
  <footer class="clothing-footer"><div><strong id="clothing-clerk"></strong><span id="clothing-clerk-line"></span></div><span><kbd>ESC</kbd> LEAVE <i></i> <kbd>TAB</kbd> BROWSE</span></footer>
  <p id="clothing-announcement" class="clothing-announcement" role="status" aria-live="polite" aria-atomic="true"></p>
</section>`;

/** Cosmetic previews never touch the player's equipped outfit or checkpoint. */
export class ClothingView {
  storeId: string = CLOTHING_STORES[0].id;
  selected = CLOTHING_OUTFITS.find(outfit => outfit.storeId === this.storeId)!.id;
  private currentCategory: 'collection' | 'wardrobe' = 'collection';
  private currentEdit: StyleEdit = 'mara';
  private state?: GameState;
  private signature = '';
  private studio?: ClothingStudio;
  private previewFailed = false;
  private lastPreview = '';
  private receiptTimer = 0;
  private previewFrame = 0;
  private compact = false;
  private readonly rows = new Map<string, HTMLButtonElement>();
  private readonly abort = new AbortController();

  constructor(private readonly refs: Record<string, HTMLElement>) {
    const list = refs['clothing-products'];
    for (const outfit of FITTING_RACK) {
      const row = document.createElement('button');
      row.type = 'button'; row.className = 'clothing-product-row';
      row.dataset.action = 'clothing-select'; row.dataset.value = outfit.id;
      row.setAttribute('aria-pressed', 'false');
      row.dataset.edit = outfit.edit;
      row.innerHTML = `<span class="clothing-row-picture" aria-hidden="true">${outfit.silhouette === 'original' ? clothingSymbol : outfitIcon(outfit)}</span><span class="clothing-row-copy"><span class="clothing-row-edit">${escapeHtml(editName(outfit.edit))}</span><strong>${escapeHtml(outfit.name)}</strong><small>${escapeHtml(outfit.colorway)}</small><span class="clothing-row-state"></span></span><span class="clothing-row-price"></span>`;
      this.rows.set(outfit.id, row); list.append(row);
    }
    list.addEventListener('focusin', event => {
      const row = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-action="clothing-select"]');
      if (row && this.state && row.dataset.value !== this.selected) this.select(row.dataset.value!, this.state);
    }, { signal: this.abort.signal });
    window.addEventListener('resize', () => this.resizeLayout(), { signal: this.abort.signal });
  }

  open(storeId: string, state: GameState): void {
    if (!clothingStore(storeId)) return;
    this.close();
    this.storeId = storeId; this.currentCategory = 'collection'; this.currentEdit = activeProtagonist(state);
    const equipped = state.wardrobe.equipped[activeProtagonist(state)], outfits = this.visibleOutfits(state);
    this.selected = outfits.find(outfit => outfit.id === equipped)?.id
      ?? outfits.find(outfit => outfit.edit === this.currentEdit)?.id ?? outfits[0]!.id;
    this.previewFailed = false; this.lastPreview = ''; this.signature = '';
    this.refs['clothing-screen'].dataset.preview = 'ready';
    this.refs['clothing-stage'].hidden = false;
    this.refs['clothing-stage-fallback'].hidden = true;
    for (const button of this.refs['clothing-screen'].querySelectorAll<HTMLButtonElement>('[data-action^="clothing-turn-"], [data-action="clothing-view"]')) button.hidden = false;
    this.refs['clothing-receipt'].hidden = true;
    setText(this.refs['clothing-announcement'], '');
    this.compact = window.matchMedia('(max-width: 760px), (max-height: 540px)').matches;
    this.render(state);
    this.refs['clothing-products'].scrollTop = this.refs['clothing-products'].scrollLeft = 0;
    this.refs['clothing-inspection-scroll'].scrollTop = this.refs['clothing-story'].scrollTop = 0;
    // Opening can precede the shared screen switch. Draw once it is visible.
    this.previewFrame = window.requestAnimationFrame(() => {
      this.previewFrame = 0;
      if (this.state) { this.render(this.state); this.rows.get(this.selected)?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); }
    });
  }

  select(outfitId: string, state: GameState): void {
    if (!this.visibleOutfits(state).some(outfit => outfit.id === outfitId)) return;
    const changed = this.selected !== outfitId;
    this.selected = outfitId; this.signature = ''; this.render(state);
    if (changed) this.refs['clothing-inspection-scroll'].scrollTop = this.refs['clothing-story'].scrollTop = 0;
  }

  category(category: 'collection' | 'wardrobe', state: GameState): void {
    if (category !== 'collection' && category !== 'wardrobe') return;
    this.currentCategory = category;
    const outfits = this.visibleOutfits(state);
    if (!outfits.some(outfit => outfit.id === this.selected)) {
      const equipped = state.wardrobe.equipped[activeProtagonist(state)];
      this.selected = outfits.find(outfit => outfit.id === equipped)?.id ?? outfits[0]?.id ?? this.selected;
    }
    this.signature = ''; this.render(state);
    this.refs['clothing-products'].scrollTop = this.refs['clothing-products'].scrollLeft = 0;
    this.refs['clothing-inspection-scroll'].scrollTop = this.refs['clothing-story'].scrollTop = 0;
    this.rows.get(this.selected)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  edit(edit: StyleEdit, state: GameState): void {
    if (edit !== 'mara' && edit !== 'kian' && edit !== 'all') return;
    this.currentEdit = edit;
    const outfits = this.visibleOutfits(state);
    if (!outfits.some(outfit => outfit.id === this.selected))
      this.selected = outfits.find(outfit => outfit.edit === edit)?.id ?? outfits[0]?.id ?? this.selected;
    this.signature = ''; this.render(state);
    this.refs['clothing-products'].scrollTop = this.refs['clothing-products'].scrollLeft = 0;
    this.refs['clothing-inspection-scroll'].scrollTop = this.refs['clothing-story'].scrollTop = 0;
    this.rows.get(this.selected)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    setText(this.refs['clothing-announcement'], `${edit === 'all' ? 'All styles' : edit === 'mara' ? "Mara's edit" : "Kian's edit"}. ${outfits.length} looks. Fitting as ${activeProtagonist(state) === 'mara' ? 'Mara' : 'Kian'}.`);
  }

  private visibleOutfits(state: GameState): readonly ClothingOutfit[] {
    return FITTING_RACK.filter(outfit => (this.currentCategory === 'collection' ? outfit.storeId === this.storeId : clothingOwned(state, outfit.id))
      && (this.currentEdit === 'all' || outfit.edit === 'shared' || outfit.edit === this.currentEdit));
  }

  render(state: GameState): void {
    const store = clothingStore(this.storeId), outfit = clothingOutfit(this.selected);
    if (!store || !outfit) return;
    this.state = state;
    const lead = activeProtagonist(state), person = lead === 'mara' ? 'Mara' : 'Kian';
    const access = clothingAccessReason(state, store), owned = clothingOwned(state, outfit.id);
    const wearing = state.wardrobe.equipped[lead] === outfit.id;
    const signature = JSON.stringify([this.storeId, this.selected, this.currentCategory, this.currentEdit, lead, state.player.cash, state.wardrobe, access]);
    if (signature === this.signature) { this.ensurePreview(state, outfit); return; }
    this.signature = signature;
    const focused = document.activeElement as HTMLElement | null;
    const panel = this.refs['clothing-screen']; panel.dataset.store = store.id;
    setText(this.refs['clothing-title'], store.name);
    setText(this.refs['clothing-brand-line'], store.style === 'workwear' ? 'WORKWEAR & EVERYDAY GOODS' : store.style === 'streetwear' ? 'SPORT / STREET / AFTER DARK' : 'TAILORING & CONSIDERED CLOTHES');
    setText(this.refs['clothing-address'], `${store.address} · ${store.district}`);
    setText(this.refs['clothing-counter-status'], access ? 'COUNTER UNAVAILABLE' : 'FITTING ROOM OPEN');
    this.refs['clothing-counter-status'].classList.toggle('clothing-counter-closed', !!access);
    setText(this.refs['clothing-cash'], money(state.player.cash));
    setText(this.refs['clothing-clerk'], store.clerk);
    setText(this.refs['clothing-clerk-line'], store.tagline);
    setText(this.refs['clothing-stage-word'], store.id === 'second-shift' ? 'SHIFT' : store.id === 'static' ? 'STATIC' : 'V&R');
    setText(this.refs['clothing-collection-note'], this.currentCategory === 'collection' ? store.description : 'Everything you own, at every counter. Each lead keeps their own look.');
    setText(this.refs['clothing-edit-note'], this.currentEdit === 'all' ? 'EVERY STYLE · FITTED FOR BOTH LEADS' : this.currentEdit === 'mara' ? "WOMEN'S STYLES + SHARED ESSENTIALS" : "MEN'S STYLES + SHARED ESSENTIALS");
    const collection = CLOTHING_OUTFITS.filter(item => item.storeId === this.storeId), visible = this.visibleOutfits(state);
    setText(this.refs['clothing-collection-count'], String(collection.length));
    setText(this.refs['clothing-wardrobe-count'], String(CLOTHING_OUTFITS.filter(item => clothingOwned(state, item.id)).length));
    setText(this.refs['clothing-list-title'], this.currentEdit === 'all' ? this.currentCategory === 'collection' ? 'THE FULL COLLECTION' : 'YOUR CLOTHES' : this.currentEdit === 'mara' ? "MARA'S EDIT" : "KIAN'S EDIT");
    setText(this.refs['clothing-list-count'], `${String(visible.length).padStart(2, '0')} ${visible.length === 1 ? 'LOOK' : 'LOOKS'}`);
    for (const tab of ['collection', 'wardrobe']) this.refs[`clothing-${tab}-tab`].setAttribute('aria-pressed', String(this.currentCategory === tab));
    const shelf = this.currentCategory === 'collection' ? collection : CLOTHING_OUTFITS.filter(item => clothingOwned(state, item.id));
    for (const edit of ['mara', 'kian', 'all']) {
      const count = shelf.filter(item => edit === 'all' || item.edit === edit || item.edit === 'shared').length;
      this.refs[`clothing-edit-${edit}`].setAttribute('aria-pressed', String(this.currentEdit === edit));
      this.refs[`clothing-edit-${edit}`].setAttribute('aria-label', `${edit === 'all' ? 'All styles' : edit === 'mara' ? "Mara's edit, women's styles and shared essentials" : "Kian's edit, men's styles and shared essentials"}, ${count} ${count === 1 ? 'look' : 'looks'}`);
      setText(this.refs[`clothing-edit-${edit}-count`], String(count));
    }
    const shown = new Set(visible.map(item => item.id));
    for (const item of CLOTHING_OUTFITS) {
      const row = this.rows.get(item.id)!, isOwned = clothingOwned(state, item.id), isWearing = state.wardrobe.equipped[lead] === item.id;
      row.hidden = !shown.has(item.id);
      row.setAttribute('aria-pressed', String(item.id === this.selected));
      row.setAttribute('aria-label', `${item.name}, ${editName(item.edit)}, ${isWearing ? `worn by ${person}` : isOwned ? 'owned' : money(item.price)}. Preview outfit on ${person}.`);
      setText(row.querySelector('.clothing-row-price')!, isWearing ? 'ON' : isOwned ? 'OWNED' : money(item.price));
      setText(row.querySelector('.clothing-row-state')!, isWearing ? `Wearing · ${person}` : isOwned ? 'In your wardrobe' : item.cut);
      row.classList.toggle('clothing-row-wearing', isWearing);
    }
    setText(this.refs['clothing-look-number'], this.currentCategory === 'collection' ? `LOOK ${String(visible.indexOf(outfit) + 1).padStart(2, '0')} / ${String(visible.length).padStart(2, '0')}` : 'FROM YOUR WARDROBE');
    setText(this.refs['clothing-outfit-brand'], outfit.storeId ? clothingStore(outfit.storeId)?.name.toUpperCase() ?? '' : 'ALWAYS YOURS');
    setText(this.refs['clothing-outfit-name'], outfit.name);
    setText(this.refs['clothing-outfit-price'], owned ? 'OWNED' : money(outfit.price));
    this.refs['clothing-outfit-price'].classList.toggle('clothing-price-owned', owned);
    setText(this.refs['clothing-fitting-person'], `FITTING / ${person.toUpperCase()}`);
    setText(this.refs['clothing-fitting-state'], wearing ? 'WEARING NOW' : 'TRYING ON');
    this.refs['clothing-fitting-state'].classList.toggle('clothing-is-wearing', wearing);
    setText(this.refs['clothing-preview-note'], wearing ? 'Your current look, ready for the street.' : 'Preview only. Your clothes change when you choose to wear them.');
    setText(this.refs['clothing-owned-status'], wearing ? 'WEARING' : owned ? 'OWNED' : 'IN STORE');
    setText(this.refs['clothing-outfit-edit'], outfit.edit === 'mara' ? "MARA'S EDIT / WOMEN'S STYLES" : outfit.edit === 'kian' ? "KIAN'S EDIT / MEN'S STYLES" : outfit.id === 'original' ? 'YOUR SIGNATURE LOOK' : 'SHARED ESSENTIALS');
    setText(this.refs['clothing-outfit-season'], outfit.id === 'original' ? 'ALWAYS IN YOUR WARDROBE' : "VESPER BAY / AUTUMN '98");
    setText(this.refs['clothing-outfit-description'], outfit.description);
    this.refs['clothing-construction'].hidden = !outfit.details.length;
    this.refs['clothing-construction'].innerHTML = outfit.details.map((detail, index) => `<li><span aria-hidden="true">${String(index + 1).padStart(2, '0')}</span><span>${escapeHtml(detail)}</span></li>`).join('');
    setText(this.refs['clothing-fabric'], outfit.fabric);
    setText(this.refs['clothing-cut'], outfit.cut);
    setText(this.refs['clothing-colorway'], outfit.colorway);
    this.refs['clothing-palette'].hidden = outfit.silhouette === 'original';
    this.refs['clothing-palette'].innerHTML = Object.entries(outfit.colors).map(([part, color]) => `<span><i style="--cloth-swatch:${hex(color)}" aria-hidden="true"></i><small>${part === 'top' ? 'UPPER' : part === 'trousers' ? 'LOWER' : part === 'shoes' ? 'SHOES' : 'DETAIL'}</small></span>`).join('');
    setText(this.refs['clothing-current-look'], `${person} · ${clothingOutfit(state.wardrobe.equipped[lead])?.name ?? 'Original clothes'}`);
    setText(this.refs['clothing-tailoring-note'], this.currentEdit !== 'all' && this.currentEdit !== lead
      ? `Browsing ${this.currentEdit === 'mara' ? "Mara's" : "Kian's"} edit; fitting as ${person}. Every style can be worn by either lead.`
      : 'A complete look, fitted to your character. Both leads share the wardrobe and keep their own outfit.');
    const buy = clothingOffer(state, this.storeId, outfit.id, 'buy'), equip = clothingOffer(state, this.storeId, outfit.id, 'equip'), offer = owned ? equip : buy;
    for (const [id, quote, hidden] of [['clothing-buy', buy, owned], ['clothing-equip', equip, !owned]] as const) {
      const button = this.refs[id] as HTMLButtonElement;
      button.hidden = hidden; button.disabled = !!access || !quote.allowed; button.title = access ?? quote.reason;
      setText(button.querySelector('span')!, id === 'clothing-equip' && wearing ? 'Wearing now' : quote.label);
    }
    setText(this.refs['clothing-total-label'], owned ? 'CHANGE AT ANY STORE' : 'COMPLETE OUTFIT');
    setText(this.refs['clothing-total'], owned ? 'NO CHARGE' : money(offer.price));
    setText(this.refs['clothing-offer-note'], access ?? (!offer.allowed && !wearing ? offer.reason : wearing ? `${person} is already wearing this outfit.` : owned ? `Wear this look as ${person}. Your other lead keeps their own outfit.` : `Includes the complete look for both leads. Purchase and wear as ${person}; ownership and cash save together.`));
    this.ensurePreview(state, outfit);
    // Completed purchases cannot transfer a held confirm press to another action.
    if (focused && panel.contains(focused) && (focused.matches(':disabled') || focused.closest('[hidden]'))) {
      const row = this.rows.get(this.selected); row?.focus({ preventScroll: true });
      row?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  private ensurePreview(state: GameState, outfit: ClothingOutfit): void {
    if (this.previewFailed || this.refs['clothing-screen'].hidden) return;
    const lead = activeProtagonist(state), shape = bodyShape(state, lead), key = `${lead}/${outfit.id}/${shape.toFixed(3)}`;
    try {
      this.studio ??= new ClothingStudio(this.refs['clothing-stage'], () => this.previewUnavailable());
      if (key !== this.lastPreview) { this.studio.show(lead, outfit.id, shape); this.lastPreview = key; }
    } catch { this.previewUnavailable(); }
  }

  private previewUnavailable(): void {
    const focused = document.activeElement as HTMLElement | null;
    this.studio?.dispose(); this.studio = undefined; this.previewFailed = true;
    this.refs['clothing-screen'].dataset.preview = 'unavailable';
    this.refs['clothing-stage'].hidden = true; this.refs['clothing-stage-fallback'].hidden = false;
    for (const button of this.refs['clothing-screen'].querySelectorAll<HTMLButtonElement>('[data-action^="clothing-turn-"], [data-action="clothing-view"]')) button.hidden = true;
    if (focused?.dataset.action?.startsWith('clothing-turn-') || focused?.dataset.action === 'clothing-view') this.rows.get(this.selected)?.focus({ preventScroll: true });
  }

  private resizeLayout(): void {
    if (this.refs['clothing-screen'].hidden) return;
    const compact = window.matchMedia('(max-width: 760px), (max-height: 540px)').matches;
    if (compact !== this.compact) {
      this.refs['clothing-inspection-scroll'].scrollTop = this.refs['clothing-story'].scrollTop = 0;
      this.refs['clothing-screen'].scrollTop = 0;
      this.compact = compact;
      this.rows.get(this.selected)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }

  receipt(message: string, ok: boolean, persisted = true): void {
    window.clearTimeout(this.receiptTimer);
    const receipt = this.refs['clothing-receipt']; receipt.hidden = false;
    receipt.dataset.result = ok ? persisted ? 'success' : 'warning' : 'declined';
    const title = ok ? persisted ? 'LOOK SAVED' : 'LOOK CHANGED · SAVE UNAVAILABLE' : 'COUNTER NOTICE';
    setText(this.refs['clothing-receipt-title'], title);
    setText(this.refs['clothing-receipt-copy'], message);
    setText(this.refs['clothing-announcement'], `${title}. ${message}`);
    if (persisted) this.receiptTimer = window.setTimeout(() => { receipt.hidden = true; }, ok ? 6500 : 9000);
    this.signature = '';
  }

  confirmSaved(): void {
    const receipt = this.refs['clothing-receipt'];
    if (this.state && !receipt.hidden && receipt.dataset.result === 'warning')
      this.receipt('Your wardrobe and cash balance have now been saved.', true);
  }

  rotate(delta: number): void { this.studio?.rotate(delta); }

  view(side: 'front' | 'back'): void { this.studio?.view(side); }

  close(): void {
    window.clearTimeout(this.receiptTimer); window.cancelAnimationFrame(this.previewFrame);
    this.receiptTimer = this.previewFrame = 0;
    this.studio?.dispose(); this.studio = undefined; this.lastPreview = '';
    this.state = undefined; this.signature = '';
  }

  dispose(): void { this.close(); this.abort.abort(); }
}

function outfitIcon(outfit: ClothingOutfit): string {
  const { top, trousers, trim, shoes } = outfit.colors;
  const shape = outfit.silhouette;
  const dress = ['pinafore', 'cardigan-dress', 'slip-dress', 'wrap-dress', 'satin-dress'].includes(shape);
  const skirt = ['wrap-skirt', 'club-skirt', 'skirt-suit'].includes(shape);
  const long = ['trench', 'overcoat', 'pea-coat', 'car-coat'].includes(shape);
  const cropped = ['cropped-track', 'club-skirt', 'skirt-suit'].includes(shape);
  const sleeveless = shape === 'satin-dress', straps = shape === 'slip-dress';
  const shortSleeve = ['bowling', 'knit-polo', 'slip-dress', 'wrap-dress'].includes(shape);
  const broad = ['hoodie', 'rugby', 'coach', 'cropped-track'].includes(shape);
  const hem = shape === 'pea-coat' ? 39 : long ? 45 : cropped ? 29 : 35;
  const sleeve = ['varsity', 'pinafore', 'utility', 'slip-dress', 'waistcoat'].includes(shape) ? trim : top;
  const lower = dress || skirt
    ? '<path d="M17 45h5v13h-5zm9 0h5v13h-5z" fill="#303038"/>'
    : `<path d="M15 32h18l${broad ? '3' : '1'} 26H25l-1-18-1 18H${broad ? '12' : '14'}z" fill="${hex(shape === 'coverall' ? top : trousers)}"/>`;
  const sleeves = sleeveless ? '' : shortSleeve
    ? `<path d="m14 8-8 4-4 13 8 3 6-14m18-6 8 4 4 13-8 3-6-14" fill="${hex(sleeve)}"/>`
    : `<path d="m14 8-7 4-5 22 7 2 6-17m19-11 7 4 5 22-7 2-6-17" fill="${hex(sleeve)}"/>`;
  const underlayer = straps || shape === 'pinafore' ? `<path d="m14 8 7-3h6l7 3-3 18H17z" fill="${hex(trim)}"/>` : '';
  const body = dress
    ? `<path d="M${straps ? '18 7h3v8h6V7h3l3 19 3 28H12l3-28z' : sleeveless ? '17 8h14l1 19 7 28H9l7-28z' : '14 8l7-3h6l7 3-3 21 8 25H9l8-25z'}" fill="${hex(shape === 'cardigan-dress' ? trousers : top)}"/>`
    : `<path d="m14 8 7-3h6l7 3 2 ${hem - 8}H12z" fill="${hex(top)}"/>`;
  const skirtPanel = skirt ? `<path d="M15 29h18l${shape === 'skirt-suit' ? '1' : '6'} ${shape === 'club-skirt' ? '16' : '23'}H${shape === 'skirt-suit' ? '14' : '9'}z" fill="${hex(trousers)}"/><path d="M15 30h18" stroke="${hex(trim)}" stroke-width="2"/>` : '';
  let detail = `<path d="m18 7 6 7 6-7M24 14v${hem - 15}" stroke="${hex(trim)}" stroke-width="1.3"/><path d="M15 24h7v5h-7zm12 0h7v5h-7z" fill="${hex(trim)}" opacity=".55"/>`;
  if (shape === 'pinafore') detail = `<path d="M14 8l7-3h6l7 3-3 13H17z" fill="${hex(trim)}"/><path d="M17 8h3v8h8V8h3v21H17z" fill="${hex(top)}"/><path d="M19 15v3m10-3v3M19 23h10v7H19z" stroke="${hex(trim)}" stroke-width="1.6"/>`;
  else if (['wrap-dress', 'wrap-skirt'].includes(shape)) detail = `<path d="m18 7 13 18-15 25M15 29h18l5 6m-7-6-1 10" stroke="${hex(trim)}" stroke-width="1.4"/>`;
  else if (shape === 'cardigan-dress') detail = `<path d="m14 8 7-3-3 29-6 3zm20 0-7-3 3 29 6 3z" fill="${hex(top)}"/><path d="m20 8-3 23m11-23 3 23M24 16v19" stroke="${hex(trim)}" stroke-width="1.2" stroke-dasharray="2 2"/>`;
  else if (sleeveless || straps) detail = `<path d="m18 15 6 5 6-5M17 28h14m-13 3-4 19m16-19 4 19" stroke="${hex(trim)}" stroke-width="1.25"/>${sleeveless ? `<path d="M14 8h20l5 12-5 3-5-10H19l-5 10-5-3z" fill="${hex(trim)}"/>` : ''}`;
  else if (['skirt-suit', 'tailored', 'double-breasted', 'evening', 'waistcoat', 'pea-coat', 'car-coat'].includes(shape)) detail = `<path d="M21 6h6l-3 20z" fill="${hex(trim)}"/><path d="m17 8 4 11-4 4 7 9m7-24-4 11 4 4-7 9M15 ${hem - 5}h6m6 0h6" stroke="${hex(trim)}" stroke-width="1.2"/>${shape === 'pea-coat' || shape === 'double-breasted' ? `<path d="M20 27v9m8-9v9" stroke="${hex(trim)}" stroke-width="2" stroke-dasharray="1 3"/>` : ''}`;
  else if (shape === 'rugby') detail = `<path d="M13 19h22v7H13zM6 20h6v6H5zm30 0h6l1 6h-7z" fill="${hex(trim)}"/><path d="m18 7 6 7 6-7M24 14v6" stroke="${hex(trim)}" stroke-width="2"/>`;
  else if (['track', 'cropped-track', 'colorblock'].includes(shape)) detail = `<path d="M13 17h22v7H13z" fill="${hex(trim)}"/><path d="m18 7 6 7 6-7M24 14v10" stroke="${hex(trim)}" stroke-width="1.5"/><path d="m9 15-4 17m34-17 4 17" stroke="${hex(trim)}" stroke-width="2"/>`;
  else if (shape === 'bowling') detail = `<path d="M15 10h6v23h-6zm12 0h6v23h-6z" fill="${hex(trim)}"/><path d="m18 6 6 8 6-8M24 14v19" stroke="${hex(trousers)}" stroke-width="1.3"/>`;
  else if (shape === 'knit-polo') detail = `<path d="m17 7 7 7 7-7M24 14v8M14 32h20" stroke="${hex(trim)}" stroke-width="2"/>`;
  else if (shape === 'coach') detail = `<path d="m18 7 6 7 6-7M24 15v18" stroke="${hex(trim)}" stroke-width="1.5" stroke-dasharray="2 2"/><path d="m15 26 5 4m8 0 5-4" stroke="${hex(trim)}" stroke-width="1.3"/>`;
  else if (shape === 'hoodie') detail += `<path d="M17 8V4h14v4l-7 8z" fill="${hex(top)}" stroke="${hex(trim)}"/>`;
  return `<svg viewBox="0 0 48 66" fill="none" aria-hidden="true">${lower}<path d="M14 57h9v6H11v-4zm11 0h9l3 2v4H25z" fill="${hex(shoes)}"/>${sleeves}${underlayer}${body}${skirtPanel}${detail}</svg>`;
}
