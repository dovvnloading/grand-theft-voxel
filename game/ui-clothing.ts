import { CLOTHING_OUTFITS, clothingOutfit, type ClothingEdit, type ClothingOutfit } from './clothing-catalog';
import { CLOTHING_STORES, clothingStore } from './clothing-stores';
import { clothingAccessReason, clothingOffer, clothingOwned } from './core/clothing';
import type { GameState } from './core/types';
import { activeProtagonist } from './protagonists';
import { bodyShape } from './nutrition';
import { ClothingStudio } from './render/clothing-studio';
import { sign } from './ui-art';
import { clothingSign, clothierMark, garmentArt } from './clothing-sign';

const money = (amount: number) => Number.isFinite(amount) ? '$' + Math.ceil(Math.max(0, amount)).toLocaleString('en-US') : '—';
const escapeHtml = (text: string) => text.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
const setText = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };
type StyleEdit = Exclude<ClothingEdit, 'shared'> | 'all';
const editName = (edit: ClothingEdit) => edit === 'mara' ? "Mara's edit" : edit === 'kian' ? "Kian's edit" : 'Shared essentials';
const rackOrder = (outfit: ClothingOutfit) => outfit.id === 'original' ? 0 : outfit.edit === 'shared' ? 2 : 1;
// Arrange the rail once. Filtering and purchases never move a focused product node.
const FITTING_RACK = [...CLOTHING_OUTFITS].sort((a, b) => rackOrder(a) - rackOrder(b));

function outfitPrint(outfit: ClothingOutfit): string {
  if (outfit.silhouette === 'original') return clothingSign;
  return `<img class="garment-print" src="${garmentArt(outfit.silhouette)}" alt="" loading="lazy" decoding="async" width="144" height="144">`;
}

export const clothingDialog = `<section id="clothing-screen" class="modal clothing-panel" data-store="second-shift" role="dialog" aria-modal="true" aria-labelledby="clothing-title" hidden>
  <header class="clothing-masthead counter-mast">
    <div class="clothing-brand"><span id="clothing-maker" class="clothing-brand-mark" aria-hidden="true">${clothierMark('second-shift')}</span><div><p id="clothing-brand-eyebrow">INDEPENDENT CLOTHIERS · VESPER BAY</p><h2 id="clothing-title">Second Shift</h2><span id="clothing-brand-line">WORKWEAR &amp; EVERYDAY GOODS</span></div></div>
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
      <div class="clothing-catalog-note">${clothingSign}<p id="clothing-collection-note">A complete look, from collar to sole.</p><span id="clothing-edit-note">WOMEN'S STYLES + SHARED ESSENTIALS</span></div>
    </aside>
    <article class="clothing-inspection" aria-labelledby="clothing-outfit-name">
      <header class="clothing-outfit-heading"><div><p><span id="clothing-look-number">LOOK 01 / 09</span><span id="clothing-outfit-brand"></span></p><h3 id="clothing-outfit-name"></h3></div><span id="clothing-outfit-price" class="clothing-price"></span></header>
      <div id="clothing-inspection-scroll" class="clothing-inspection-scroll" data-scroll-panel tabindex="0" role="region" aria-label="Outfit fitting and details">
        <div class="clothing-fitting">
          <div class="clothing-stage-label"><span id="clothing-fitting-person">FITTING / MARA</span><span id="clothing-fitting-state">TRYING ON</span></div>
          <div class="clothing-mirror-rule" aria-hidden="true"></div>
          <div id="clothing-stage" class="clothing-stage" role="img" aria-label="Live outfit fitting"></div>
          <div id="clothing-stage-fallback" class="clothing-stage-fallback" hidden><div id="clothing-fallback-print" class="clothing-fallback-print"></div><p>The fitting mirror is unavailable.</p><span>You can still browse, buy and change outfits.</span></div>
          <div class="clothing-turn-controls"><button type="button" data-action="clothing-turn-left" aria-label="Rotate outfit left">${sign('left')} TURN</button><div class="clothing-view-controls" role="group" aria-label="Inspect outfit"><button type="button" data-action="clothing-view" data-value="front" aria-label="View outfit from the front">FRONT</button><span aria-hidden="true">/</span><button type="button" data-action="clothing-view" data-value="back" aria-label="View outfit from the back">BACK</button></div><button type="button" data-action="clothing-turn-right" aria-label="Rotate outfit right">TURN ${sign('right')}</button></div>
          <p class="clothing-preview-note" id="clothing-preview-note">Try it on. Decide when you are ready.</p>
        </div>
        <div id="clothing-story" class="clothing-story" data-scroll-panel tabindex="0" role="region" aria-label="Outfit details">
          <div class="clothing-story-top"><span class="clothing-story-kicker">THE DETAILS</span><span id="clothing-owned-status" class="clothing-owned-status">IN STORE</span></div>
          <div class="clothing-edit-ticket"><span id="clothing-outfit-edit">SHARED ESSENTIALS</span><span id="clothing-outfit-season">VESPER BAY / AUTUMN '98</span></div>
          <p id="clothing-outfit-description" class="clothing-outfit-description"></p>
          <div class="clothing-cut-sheet"><span id="clothing-sample-print" class="clothing-sample-print" aria-hidden="true"></span><ol id="clothing-construction" class="clothing-construction" aria-label="Garment construction details"></ol></div>
          <dl class="clothing-specification"><div><dt>FABRIC</dt><dd id="clothing-fabric"></dd></div><div><dt>CUT &amp; FINISH</dt><dd id="clothing-cut"></dd></div><div><dt>COLORWAY</dt><dd id="clothing-colorway"></dd></div></dl>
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
      row.innerHTML = `<span class="clothing-row-picture" aria-hidden="true">${outfitPrint(outfit)}</span><span class="clothing-row-copy"><strong>${escapeHtml(outfit.name)}</strong><small>${escapeHtml(outfit.colorway)}</small><span class="clothing-row-state"></span></span><span class="clothing-row-price"></span>`;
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
    const panel = this.refs['clothing-screen'];
    if (panel.dataset.store !== store.id) {
      panel.dataset.store = store.id;
      this.refs['clothing-maker'].innerHTML = clothierMark(store.id);
    }
    setText(this.refs['clothing-title'], store.name);
    setText(this.refs['clothing-brand-line'], store.style === 'workwear' ? 'WORKWEAR & EVERYDAY GOODS' : store.style === 'streetwear' ? 'SPORT / STREET / AFTER DARK' : 'TAILORING & CONSIDERED CLOTHES');
    setText(this.refs['clothing-address'], `${store.address} · ${store.district}`);
    setText(this.refs['clothing-counter-status'], access ? 'COUNTER UNAVAILABLE' : 'FITTING ROOM OPEN');
    this.refs['clothing-counter-status'].classList.toggle('clothing-counter-closed', !!access);
    setText(this.refs['clothing-cash'], money(state.player.cash));
    setText(this.refs['clothing-clerk'], store.clerk);
    setText(this.refs['clothing-clerk-line'], store.tagline);
    const fallback = this.refs['clothing-fallback-print'];
    if (fallback.dataset.look !== outfit.id) {
      const print = outfitPrint(outfit);
      fallback.innerHTML = print;
      this.refs['clothing-sample-print'].innerHTML = print;
      fallback.dataset.look = outfit.id;
    }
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
      setText(row.querySelector('.clothing-row-state')!, isWearing ? `Worn by ${person}` : isOwned ? 'In your wardrobe' : editName(item.edit));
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
    this.refs['clothing-construction'].innerHTML = outfit.details.map(detail => `<li><span>${escapeHtml(detail)}</span></li>`).join('');
    setText(this.refs['clothing-fabric'], outfit.fabric);
    setText(this.refs['clothing-cut'], outfit.cut);
    setText(this.refs['clothing-colorway'], outfit.colorway);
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
