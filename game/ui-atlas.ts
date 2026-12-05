import type { GameState, Vec2 } from './core/types';
import type { Weather } from './climate';
import { atlasPlaces, type AtlasCategory, type AtlasPlace } from './atlas-catalog';
import { atlasChartAccess, atlasMapBounds, atlasMapDomain, atlasProject, atlasUnproject, clampAtlasMap, fitAtlasMap, paintBearing, type AtlasMapView } from './atlas-map';
import { SURVEY_KEYS, chartPlaceName, releaseMainlandChart, sheetReference } from './atlas-cartography';
import { buildAtlasRoute, atlasNavigationReason, atlasPosition, atlasPointInDomain, type AtlasRoute } from './atlas-routing';
import { ATLAS_PIN_LIMIT, readAtlasPreferences, writeAtlasPreferences, type AtlasDomain, type AtlasPreferences } from './atlas-preferences';
import { getNavigationGuidance, type NavigationMode, type NavigationCue } from './navigation-guidance';
import { drawMap } from './ui-map';
import { isWatercraft } from './core/watercraft';
import { CHART_INK } from './map-ink';
import { paintSign, sign, type Sign } from './ui-art';
import { drawContainmentMap } from './ui-containment';
import { drawPoliceHuntContact, policeHuntMapDescription } from './ui-police-hunt';

const CATEGORY: Record<AtlasCategory, { label: string; icon: Sign }> = {
  story: { label: 'Story', icon: 'journal' },
  activities: { label: 'Things to do', icon: 'flag' },
  services: { label: 'Services', icon: 'repair' },
  shops: { label: 'Shops', icon: 'till' },
  travel: { label: 'Travel', icon: 'train' },
  personal: { label: 'Personal', icon: 'key' },
};

const maneuverSign: Record<NavigationCue, Sign> = {
  left: 'turn-left', right: 'turn-left', straight: 'continue-straight', uturn: 'turn-around',
  arrive: 'arrival', offroute: 'rejoin-route', unavailable: 'alert',
};
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const meters = (n: number | null | undefined) => n == null || !Number.isFinite(n) ? '—' : n < 1000 ? `${Math.round(n)} m` : `${(n / 1000).toFixed(1)} km`;
const length = (path: readonly Vec2[]) => path.slice(1).reduce((sum, p, i) => sum + distance(path[i], p), 0);
const text = (tag: string, className: string, value = '') => {
  const element = document.createElement(tag); element.className = className; element.textContent = value; return element;
};
interface MapHit { x: number; y: number; places: AtlasPlace[] }
interface Pointer { x: number; y: number; startX: number; startY: number }
interface AtlasCallbacks { changed(): void; follow(objective: boolean): void; notify(message: string): void }

/** Owns presentation and personal navigation only; never changes a gameplay objective. */
export class AtlasController {
  private readonly panel: HTMLElement;
  private readonly canvas: HTMLCanvasElement;
  private readonly frame: HTMLElement;
  private readonly index: HTMLElement;
  private readonly search: HTMLInputElement;
  private readonly results: HTMLElement;
  private readonly detail: HTMLElement;
  private readonly count: HTMLElement;
  private readonly status: HTMLElement;
  private readonly tooltip: HTMLElement;
  private readonly caption: HTMLElement;
  private readonly legend: HTMLElement;
  private readonly scale: HTMLElement;
  private readonly hud: HTMLElement;
  private readonly resize: ResizeObserver;
  private readonly abort = new AbortController();
  private preferences: AtlasPreferences = readAtlasPreferences();
  private state: GameState | null = null;
  private places: AtlasPlace[] = [];
  private filtered: AtlasPlace[] = [];
  private selectedId = 'objective';
  private dropped: AtlasPlace | null = null;
  private active: { place: AtlasPlace; domain: AtlasDomain } | null = null;
  private preview: AtlasRoute | null = null;
  private activePlan: AtlasRoute | null = null;
  private activePlanKey = '';
  private activePlanAt = -Infinity;
  private activePlanOrigin: Vec2 | null = null;
  private domain: AtlasDomain = 'mainland';
  private views = new Map<AtlasDomain, AtlasMapView>();
  private view: AtlasMapView | null = null;
  private visible = false;
  private hits: MapHit[] = [];
  private pointers = new Map<number, Pointer>();
  private gestureMoved = false;
  private width = 800;
  private height = 600;
  private rowsShown = 24;
  private nativeRoute: Vec2[] = [];
  private nativeSelection?: string;
  private listSignature = '';
  private cardSignature = '';
  private catalogueAge = 1;
  private catalogueContext = '';
  private weather?: Weather;
  private previewKey = '';
  private storageWarning = false;
  private hudSignature = '';
  private lastPadTime = 0;
  private lastAnnouncedCue = '';
  private hover: Vec2 | null = null;

  constructor(root: HTMLElement, private callbacks: AtlasCallbacks, private config: { browseOnly?: boolean } = {}) {
    this.panel = root.querySelector<HTMLElement>('#map-screen')!;
    this.panel.classList.add('atlas-panel');
    this.canvas = root.querySelector<HTMLCanvasElement>('#full-map')!;
    this.frame = this.canvas.parentElement!;
    const layout = this.panel.querySelector<HTMLElement>('.full-map-layout')!;
    const oldAside = layout.querySelector<HTMLElement>('aside')!;
    const records = document.createElement('details'); records.className = 'atlas-records';
    const summary = document.createElement('summary'); summary.textContent = 'Mission journal & city directories';
    records.append(summary, oldAside); layout.after(records);
    this.index = document.createElement('section'); this.index.className = 'atlas-index';
    this.index.setAttribute('aria-label', 'Destination finder');
    this.index.innerHTML = `<div class="atlas-index-heading"><span>VESPER SURVEY & TRAVEL</span><b>Destination index</b></div>
      <label class="atlas-search">${sign('map-search')}<input type="search" maxlength="80" placeholder="Place, service or district" aria-label="Search destinations" autocomplete="off" spellcheck="false"><kbd>/</kbd></label>
      <div class="atlas-filters" role="group" aria-label="Destination categories"><button type="button" data-atlas-category="all">All places</button>${Object.entries(CATEGORY).map(([id, item]) => `<button type="button" data-atlas-category="${id}">${sign(item.icon)}${item.label}</button>`).join('')}<button type="button" data-atlas-category="saved">${sign('star')}Saved</button></div>
      <div class="atlas-results-heading"><span class="atlas-count"></span><span>NEAREST FIRST</span></div>
      <div class="atlas-results" aria-label="Matching destinations"></div><section class="atlas-detail" aria-label="Selected destination"></section>`;
    layout.prepend(this.index);
    this.search = this.index.querySelector('input')!;
    this.results = this.index.querySelector('.atlas-results')!;
    this.detail = this.index.querySelector('.atlas-detail')!;
    this.count = this.index.querySelector('.atlas-count')!;
    this.frame.classList.add('atlas-map-frame');
    this.canvas.tabIndex = 0; this.canvas.dataset.atlasMap = '';
    this.canvas.setAttribute('role', 'application');
    this.canvas.setAttribute('aria-describedby', 'atlas-map-help');
    const tools = document.createElement('div'); tools.className = 'atlas-tools'; tools.setAttribute('aria-label', 'Map controls');
    tools.innerHTML = `<button type="button" data-atlas-tool="center" title="Center on player (Home)">${sign('locate')}<span>You</span></button><button type="button" data-atlas-tool="fit" title="Show all accessible regions (End)">${sign('map')}<span>World</span></button><button type="button" data-atlas-tool="route" title="Fit the selected route">${sign('itinerary')}<span>Route</span></button><button type="button" data-atlas-tool="key" aria-expanded="false" aria-controls="atlas-legend" title="Show the map key">${sign('map-key')}<span>Key</span></button><span class="atlas-tool-gap"></span><button type="button" data-atlas-tool="out" aria-label="Zoom out">−</button><button type="button" data-atlas-tool="in" aria-label="Zoom in">+</button>`;
    this.caption = text('div', 'atlas-map-caption');
    this.tooltip = text('div', 'atlas-tooltip'); this.tooltip.hidden = true;
    this.scale = text('div', 'atlas-distance-scale');
    const center = document.createElement('button'); center.type = 'button'; center.className = 'atlas-pin-center'; center.dataset.atlasTool = 'pin';
    center.innerHTML = `${sign('pin')}<span>Pin map center</span>`;
    this.legend = document.createElement('section'); this.legend.className = 'atlas-legend'; this.legend.id = 'atlas-legend'; this.legend.hidden = true;
    this.legend.setAttribute('aria-label', 'Map key'); this.legend.tabIndex = 0; this.legend.dataset.scrollPanel = '';
    this.refreshLegend();
    const strip = document.createElement('div'); strip.className = 'atlas-toolstrip';
    const north = this.frame.querySelector<HTMLElement>('.map-north')!;
    strip.append(north, tools);
    const sheetWindow = document.createElement('div'); sheetWindow.className = 'atlas-sheet-window';
    sheetWindow.append(this.canvas, this.legend, this.tooltip);
    const footer = document.createElement('div'); footer.className = 'atlas-folio';
    footer.append(this.caption, this.scale, center);
    this.frame.append(strip, sheetWindow, footer);
    if (config.browseOnly) {
      const origin = tools.querySelector<HTMLButtonElement>('[data-atlas-tool="center"]')!;
      origin.querySelector('span')!.textContent = 'Origin'; origin.title = 'Center on the visitor starting point';
    }
    const help = text('p', 'atlas-help'); help.id = 'atlas-map-help';
    help.innerHTML = '<span><b>Explore</b> Drag or arrows · wheel / pinch / + − to zoom · click a place or drop a pin</span><span><b>Controller</b> D-pad browse · right stick pan · LB/RB zoom · X pin · Y center</span>';
    layout.after(help);
    this.status = text('p', 'atlas-sr-only'); this.status.setAttribute('role', 'status'); this.status.setAttribute('aria-live', 'polite');
    this.panel.append(this.status);
    this.hud = document.createElement('section'); this.hud.className = 'navigation-slip'; this.hud.hidden = true;
    this.hud.setAttribute('aria-label', 'Navigation guidance');
    this.hud.innerHTML = `<span class="navigation-arrow" aria-hidden="true"></span><div><span class="navigation-instruction"></span><strong class="navigation-distance"></strong><small class="navigation-destination"></small></div><button type="button" data-action="map" aria-label="Open atlas">${sign('map')}</button>`;
    root.querySelector('.map-cluster')!.prepend(this.hud);
    const options = { signal: this.abort.signal };
    this.search.addEventListener('input', () => { this.rowsShown = 24; this.refreshIndex(); this.render(); }, options);
    this.index.addEventListener('click', event => {
      const button = (event.target as Element).closest<HTMLButtonElement>('button'); if (!button) return;
      if (button.dataset.atlasCategory) {
        this.preferences.category = button.dataset.atlasCategory as AtlasPreferences['category']; this.rowsShown = 24;
        this.persist(); this.refreshIndex(); this.render();
      } else if (button.dataset.atlasSelect) this.select(button.dataset.atlasSelect, true);
      else if (button.dataset.atlasAction === 'more') { this.rowsShown += 24; this.refreshIndex(); }
      else if (button.dataset.atlasAction === 'save') this.saveSelected();
      else if (button.dataset.atlasAction === 'remove') this.removeSelected();
      else if (button.dataset.atlasAction === 'follow') this.followSelected();
      else if (button.dataset.atlasAction === 'clear') this.clearRoute(true);
      else if (button.dataset.atlasAction === 'reset') { this.search.value = ''; this.preferences.category = 'all'; this.refreshIndex(); this.render(); }
    }, options);
    this.frame.addEventListener('click', event => {
      const tool = (event.target as Element).closest<HTMLButtonElement>('[data-atlas-tool]')?.dataset.atlasTool;
      if (!tool) return;
      if (tool === 'center') this.centerPlayer();
      if (tool === 'fit') this.fitWorld();
      if (tool === 'route') this.fitRoute();
      if (tool === 'in' || tool === 'out') this.zoom(tool === 'in' ? 1.5 : 1 / 1.5);
      if (tool === 'pin' && this.view) this.dropPin(this.view.center);
      if (tool === 'key') {
        this.legend.hidden = !this.legend.hidden;
        tools.querySelector('[data-atlas-tool="key"]')!.setAttribute('aria-expanded', String(!this.legend.hidden));
      }
    }, options);
    this.canvas.addEventListener('wheel', event => {
      if (!this.visible) return;
      event.preventDefault(); const rect = this.canvas.getBoundingClientRect();
      this.zoom(Math.exp(-Math.max(-200, Math.min(200, event.deltaY)) * .0025), { x: event.clientX - rect.left, y: event.clientY - rect.top });
    }, { ...options, passive: false });
    this.canvas.addEventListener('pointerdown', event => this.pointerDown(event), options);
    this.canvas.addEventListener('pointermove', event => this.pointerMove(event), options);
    this.canvas.addEventListener('pointerup', event => this.pointerUp(event), options);
    this.canvas.addEventListener('pointercancel', event => { this.pointers.delete(event.pointerId); this.gestureMoved = true; }, options);
    this.canvas.addEventListener('lostpointercapture', event => { this.pointers.delete(event.pointerId); }, options);
    this.canvas.addEventListener('pointerleave', () => { this.tooltip.hidden = true; this.hover = null; this.refreshReadout(); }, options);
    this.canvas.addEventListener('contextmenu', event => event.preventDefault(), options);
    this.canvas.addEventListener('focus', () => this.render(), options);
    this.canvas.addEventListener('blur', () => this.render(), options);
    this.panel.addEventListener('keydown', event => this.keydown(event), options);
    this.resize = new ResizeObserver(() => { if (this.visible) this.resizeCanvas(); }); this.resize.observe(this.canvas);
  }

  private refreshLegend(): void {
    const terrain = SURVEY_KEYS[this.domain].map(entry =>
      `<li><i aria-hidden="true" class="chart-key chart-key-${entry.kind}${entry.dashed ? ' is-dashed' : ''}${entry.texture ? ' chart-key-' + entry.texture : ''}" style="--key:${entry.color};--key-edge:${entry.edge ?? 'transparent'}"></i>${entry.label}</li>`
    ).join('');
    const journey = this.domain === 'mainland'
      ? `<li><i class="chart-key chart-key-line is-dashed" style="--key:${CHART_INK.route}"></i>Water route</li><li><i class="chart-key chart-key-line is-dashed" style="--key:${CHART_INK.transfer}"></i>Walk after transfer</li>` : '';
    this.legend.innerHTML = `<h4>${sign('map-key')} Map key</h4><ul>${terrain}</ul>
      <h4>Navigation</h4><ul>
        <li>${sign('heading')} Your position</li><li><i class="chart-key-cluster" aria-hidden="true">2</i> Group of places</li>
        <li><i class="chart-key chart-key-line" style="--key:${CHART_INK.route}"></i> Route</li>${journey}</ul>
      ${this.domain === 'mainland' ? '<p>Match a place card’s square to the letters and numbers on the map edge.</p>' : ''}`;
  }

  private persist(): void {
    if (!writeAtlasPreferences(this.preferences) && !this.storageWarning) {
      this.storageWarning = true; this.announce('Browser storage is unavailable. Saved places will last for this session.');
      this.callbacks.notify('Browser storage is unavailable. Your atlas notebook will last for this session.');
    }
  }
  private announce(value: string): void { if (this.status.textContent !== value) this.status.textContent = value; }
  get selected(): AtlasPlace | null { return this.dropped?.id === this.selectedId ? this.dropped : this.places.find(place => place.id === this.selectedId) ?? null; }
  get routeSelection(): AtlasPlace | null {
    if (this.config.browseOnly || !this.state || !this.active || this.active.domain !== this.domain || atlasNavigationReason(this.state)) return null;
    const place = this.places.find(item => item.id === this.active!.place.id) ?? (this.active.place.id === 'custom-pin' ? this.active.place : null);
    return place?.available ? place : null;
  }
  navigationPlan(state: GameState): AtlasRoute | null {
    const place = this.routeSelection;
    if (!place) return null;
    const position = atlasPosition(state);
    const key = `${this.domain}:${place.id}:${place.position.x}:${place.position.z}:${state.player.vehicleId}:${!!state.player.swimming}`;
    if (!this.activePlan || this.activePlanKey !== key || state.time - this.activePlanAt > 1.25
      || !this.activePlanOrigin || distance(position, this.activePlanOrigin) > 7) {
      this.activePlan = buildAtlasRoute(state, place); this.activePlanKey = key;
      this.activePlanAt = state.time; this.activePlanOrigin = { ...position };
      this.callbacks.changed();
    }
    return this.activePlan;
  }

  /** Called by existing route buttons so selecting an older directory is still unambiguous. */
  clearRoute(announce = false): void {
    if (!this.active) return;
    this.active = null; this.activePlan = null; this.activePlanKey = ''; this.callbacks.changed(); this.cardSignature = '';
    if (announce) this.announce('Personal route cleared. Previous navigation restored.');
    if (this.visible) { this.refreshCard(); this.render(); }
  }
  reset(): void { this.clearRoute(); this.preview = null; this.previewKey = ''; this.dropped = null; this.selectedId = 'objective'; }

  setWeather(weather: Weather): void {
    if (this.weather === weather) return;
    this.weather = weather; this.catalogueAge = 1;
  }

  /** Catalog work is bounded and runs at most once a second, not once per rendered frame. */
  update(state: GameState, dt: number, visible: boolean): void {
    const changedState = this.state !== state;
    if (this.state && changedState) this.reset();
    this.state = state;
    const nextDomain = atlasMapDomain(state), domainChanged = nextDomain !== this.domain;
    if (domainChanged) {
      if (this.view) this.views.set(this.domain, this.view);
      this.domain = nextDomain; this.refreshLegend(); this.view = this.views.get(nextDomain) ?? null;
      this.selectedId = 'objective'; this.dropped = null; this.previewKey = ''; this.preview = null;
    }
    this.catalogueAge += dt;
    const context = `${state.player.vehicleId}:${state.protagonists.active}:${!!state.venue}:${!!state.safehouse.inside}:${!!state.rail?.ride}`;
    if (changedState || domainChanged || this.catalogueAge >= 1 || context !== this.catalogueContext || visible && !this.visible) {
      this.catalogueContext = context; this.catalogueAge = 0;
      this.places = atlasPlaces(state, [...this.preferences.favorites, ...(this.active?.domain === this.domain ? [this.active.place.id] : [])], this.weather);
      const bounds = atlasMapBounds(state);
      for (const pin of this.preferences.pins) {
        if (pin.domain !== this.domain || pin.position.x < bounds.minX || pin.position.x > bounds.maxX || pin.position.z < bounds.minZ || pin.position.z > bounds.maxZ || !atlasPointInDomain(state, pin.position)) continue;
        this.places.push({ id: pin.id, name: pin.name, category: 'personal', position: pin.position,
          description: 'A place in your travel notebook. Choose a route to return here.', district: 'Your notebook', icon: 'pin', available: true, status: 'Saved pin' });
      }
      if (this.active) {
        const live = this.places.find(place => place.id === this.active!.place.id);
        if (live) this.active.place = live;
      }
      if (visible) { if (!this.visible || domainChanged || changedState) this.previewKey = ''; this.refreshIndex(); }
    }
    const opening = visible && !this.visible, closing = !visible && this.visible; this.visible = visible;
    if (opening) { this.resizeCanvas(); this.refreshIndex(); this.render(); }
    else if (!visible) { this.tooltip.hidden = true; this.pointers.clear(); if (closing) releaseMainlandChart(); }
  }

  show(state: GameState, route: Vec2[], selection?: string): void {
    this.nativeRoute = route; this.nativeSelection = selection;
    this.update(state, 1, true);
    // A directory button previews its requested place without replacing an active route.
    if (selection) {
      const match = this.places.find(place => place.id === selection || place.id === `weapon:${selection}` || place.id === `clothing:${selection}` || place.id === `helipad:${selection}` || place.id === `marina:${selection}` || selection === 'personal-workshop' && place.id === 'workshop');
      if (match) {
        if (match.id.startsWith('nightlife:')) { this.select(match.id, true); return; }
        this.selectedId = match.id;
      }
    } else if (this.active?.domain === this.domain) this.selectedId = this.active.place.id;
    this.refreshIndex(); this.refreshPreview(); this.render();
  }

  draw(state: GameState, route: Vec2[], selection?: string): void {
    this.nativeRoute = route; this.nativeSelection = selection;
    if (!this.visible) return;
    this.refreshPreview(); this.refreshCard(); this.render();
  }

  private resizeCanvas(): void {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10 || !this.state) return;
    this.width = rect.width; this.height = rect.height;
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    const width = Math.round(this.width * ratio), height = Math.round(this.height * ratio);
    if (this.canvas.width !== width) this.canvas.width = width;
    if (this.canvas.height !== height) this.canvas.height = height;
    if (!this.view) {
      this.view = fitAtlasMap(atlasMapBounds(this.state), this.width, this.height);
      if (this.domain === 'mainland') this.view = { center: { ...atlasPosition(this.state) }, scale: Math.max(this.view.scale, .8), hidePlaces: true };
    }
    this.constrain(); this.render();
  }
  private constrain(): void {
    if (!this.view || !this.state) return;
    const bounds = atlasMapBounds(this.state), fitted = fitAtlasMap(bounds, this.width, this.height);
    this.view.scale = Math.min(this.domain === 'mainland' ? 10 : 24, Math.max(fitted.scale * .8, this.view.scale));
    this.view = clampAtlasMap({ ...this.view, hidePlaces: true }, bounds, this.width, this.height);
    this.views.set(this.domain, this.view);
  }
  private refreshIndex(): void {
    if (!this.state) return;
    const query = this.search.value.trim().toLocaleLowerCase(), category = this.preferences.category;
    const position = atlasPosition(this.state), saved = new Set(this.preferences.favorites);
    this.filtered = this.places.filter(place =>
      (category === 'all' || category === 'saved' && (saved.has(place.id) || place.id.startsWith('pin-')) || category === place.category)
      && (!query || `${place.name} ${place.description} ${place.district} ${CATEGORY[place.category].label} ${place.status ?? ''}`.toLocaleLowerCase().includes(query)))
      .sort((a, b) => Number(b.id === 'objective') - Number(a.id === 'objective') || distance(position, a.position) - distance(position, b.position) || a.name.localeCompare(b.name));
    this.count.textContent = `${this.filtered.length} ${this.filtered.length === 1 ? 'place' : 'places'}`;
    for (const button of this.index.querySelectorAll<HTMLButtonElement>('[data-atlas-category]')) {
      button.setAttribute('aria-pressed', String(button.dataset.atlasCategory === category));
    }
    const rows = this.filtered.slice(0, this.rowsShown);
    const signature = `${category}|${query}|${this.selectedId}|${this.rowsShown}|${rows.map(place => `${place.id}:${place.name}:${place.icon}:${place.available}:${saved.has(place.id)}:${Math.round(distance(position, place.position) / 10)}`).join('|')}`;
    if (signature !== this.listSignature) {
      const previous = this.results.querySelector<HTMLButtonElement>(':focus')?.dataset.atlasSelect;
      this.listSignature = signature;
      const children: HTMLElement[] = rows.map(place => {
        const button = document.createElement('button'); button.type = 'button'; button.className = 'atlas-place'; button.dataset.atlasSelect = place.id;
        button.setAttribute('aria-pressed', String(place.id === this.selectedId));
        const icon = text('span', 'atlas-place-icon'); icon.innerHTML = sign(place.icon); icon.setAttribute('aria-hidden', 'true');
        const copy = text('span', 'atlas-place-copy'); copy.append(text('strong', '', place.name), text('small', '', place.district));
        const meta = text('span', 'atlas-place-meta'); meta.append(text('span', '', meters(distance(position, place.position))), text('small', '', saved.has(place.id) || place.id.startsWith('pin-') ? 'SAVED' : !place.available ? 'CLOSED' : CATEGORY[place.category].label));
        button.append(icon, copy, meta); return button;
      });
      if (!rows.length) {
        const empty = text('div', 'atlas-empty'); empty.append(text('strong', '', category === 'saved' && !query ? 'Keep a few good addresses.' : 'No matching places.'), text('p', '', category === 'saved' && !query ? 'Choose any place and save it, or drop a pin on the map.' : 'Try a place name, a district, or another category.'));
        const reset = text('button', '', 'Show all places') as HTMLButtonElement; reset.type = 'button'; reset.dataset.atlasAction = 'reset'; empty.append(reset); children.push(empty);
      }
      if (this.filtered.length > rows.length) {
        const more = text('button', 'atlas-more', `Show ${Math.min(24, this.filtered.length - rows.length)} more places`) as HTMLButtonElement;
        more.type = 'button'; more.dataset.atlasAction = 'more'; children.push(more);
      }
      this.results.replaceChildren(...children);
      if (previous) [...this.results.querySelectorAll<HTMLButtonElement>('button')].find(button => button.dataset.atlasSelect === previous)?.focus({ preventScroll: true });
    }
    this.refreshPreview(); this.refreshCard();
  }

  private refreshPreview(): void {
    const place = this.selected;
    if (!this.state || !place) { this.preview = null; this.previewKey = ''; return; }
    const p = atlasPosition(this.state);
    const key = `${this.domain}:${place.id}:${place.position.x}:${place.position.z}:${Math.round(p.x / 5)}:${Math.round(p.z / 5)}:${this.state.player.vehicleId}:${this.state.player.swimming ? 1 : 0}:${place.available}:${place.unavailableReason}:${this.catalogueContext}:${this.state.recoveryTimer > 0}`;
    if (key === this.previewKey) return;
    this.previewKey = key; this.preview = buildAtlasRoute(this.state, place); this.cardSignature = '';
  }
  private refreshCard(): void {
    if (!this.state) return;
    const place = this.selected, plan = this.preview, reason = atlasNavigationReason(this.state);
    const signature = `${place?.id}:${place?.name}:${place?.description}:${place?.status}:${place?.available}:${reason}:${this.active?.place.id}:${this.activePlan?.error}:${!!this.routeSelection}:${this.preferences.favorites.join(',')}:${this.previewKey}:${plan?.error}:${this.storageWarning}`;
    if (signature === this.cardSignature) return; this.cardSignature = signature;
    const focused = document.activeElement instanceof HTMLElement && this.detail.contains(document.activeElement) ? document.activeElement : null;
    const focusedAction = focused?.dataset.atlasAction;
    const editingPin = focused instanceof HTMLInputElement;
    const editedLabel = editingPin ? focused.value : undefined;
    const selectionStart = editingPin ? focused.selectionStart : null, selectionEnd = editingPin ? focused.selectionEnd : null;
    this.detail.replaceChildren();
    if (!place) {
      this.detail.append(text('span', 'atlas-card-eyebrow', 'YOUR NEXT STOP'), text('h3', '', 'Choose a destination'), text('p', '', 'Choose a place from the index, select a map symbol, or click an unmarked spot to drop a pin.'));
    } else {
      const saved = this.preferences.favorites.includes(place.id) || place.id.startsWith('pin-');
      const square = this.domain === 'mainland' ? sheetReference(place.position) : '';
      this.detail.append(text('span', 'atlas-card-eyebrow', `${CATEGORY[place.category].label} / ${place.district}${square ? ` · ${square}` : ''}`), text('h3', '', place.name), text('p', 'atlas-description', place.description));
      if (place.status) this.detail.append(text('span', 'atlas-place-status', place.status));
      const stats = text('div', 'atlas-route-stats');
      const mode = plan?.mode ?? 'walk';
      stats.append(text('strong', '', plan?.path.length ? meters(length(plan.path) + length(plan.finalWalk ?? [])) : '—'), text('span', '', mode === 'air' ? 'FLIGHT BEARING' : mode === 'water' ? 'WATER ROUTE' : mode === 'road' ? 'ROAD ROUTE' : 'WALKING ROUTE'));
      this.detail.append(stats);
      const message = !place.available ? place.unavailableReason ?? 'This destination is currently unavailable.' : plan?.error ?? (this.config.browseOnly ? `${plan?.note ?? 'Route preview.'} Estimate from the visitor starting point.` : reason ?? plan?.note ?? 'Route preview ready.');
      const note = text('p', 'atlas-route-note', message); note.classList.toggle('is-blocked', !place.available || !!plan?.error || !!reason); this.detail.append(note);
      if (place.id === 'custom-pin' || place.id.startsWith('pin-')) {
        const label = text('label', 'atlas-pin-name', 'Notebook label');
        const input = document.createElement('input'); input.type = 'text'; input.maxLength = 42; input.value = place.name === 'Dropped pin' ? '' : place.name; input.placeholder = 'Give this place a name'; input.setAttribute('aria-label', 'Name this saved pin'); label.append(input); this.detail.append(label);
      }
      const actions = text('div', 'atlas-card-actions');
      const follow = text('button', 'atlas-follow', place.id === 'objective' ? 'Follow objective' : this.active?.place.id === place.id ? 'Continue route' : 'Set route') as HTMLButtonElement;
      follow.type = 'button'; follow.dataset.atlasAction = 'follow';
      follow.disabled = place.id !== 'objective' && (!place.available || !!plan?.error || !!reason || !plan?.path.length);
      if (this.config.browseOnly) { follow.textContent = 'Browse only'; follow.disabled = true; }
      follow.insertAdjacentHTML('afterbegin', sign('itinerary'));
      const save = text('button', 'atlas-save', place.id.startsWith('pin-') ? 'Save label' : saved ? 'Saved' : 'Save') as HTMLButtonElement;
      save.insertAdjacentHTML('afterbegin', sign(place.id.startsWith('pin-') ? 'pin' : 'star'));
      if (!place.id.startsWith('pin-')) save.setAttribute('aria-pressed', String(saved));
      save.type = 'button'; save.dataset.atlasAction = 'save'; save.setAttribute('aria-label', place.id.startsWith('pin-') ? `Save label for ${place.name}` : saved ? `Unsave ${place.name}` : `Save ${place.name}`);
      if (place.id === 'objective' || place.id === 'custom-pin' && !place.available) save.disabled = true;
      actions.append(follow, save);
      if (place.id.startsWith('open-file:') && !this.config.browseOnly) {
        const dossier = text('button', 'atlas-save', 'Open dossier') as HTMLButtonElement;
        dossier.type = 'button'; dossier.dataset.action = 'open-file';
        dossier.insertAdjacentHTML('afterbegin', sign('case-file'));
        actions.append(dossier);
      }
      this.detail.append(actions);
      if (place.id.startsWith('pin-')) {
        const remove = text('button', 'atlas-remove', 'Remove saved pin') as HTMLButtonElement; remove.type = 'button'; remove.dataset.atlasAction = 'remove'; this.detail.append(remove);
      }
    }
    if (this.active) {
      const active = text('div', 'atlas-active-route'); active.append(text('span', '', `${!this.routeSelection || this.activePlan?.error ? 'ON HOLD' : 'FOLLOWING'} · ${this.active.place.name}`));
      const clear = text('button', '', 'Clear personal route') as HTMLButtonElement; clear.type = 'button'; clear.dataset.atlasAction = 'clear'; active.append(clear); this.detail.append(active);
    }
    if (editingPin) {
      const input = this.detail.querySelector<HTMLInputElement>('.atlas-pin-name input');
      if (input) { input.value = editedLabel ?? ''; input.focus({ preventScroll: true }); input.setSelectionRange(selectionStart, selectionEnd); }
    } else if (focusedAction) this.detail.querySelector<HTMLElement>(`[data-atlas-action="${focusedAction}"]`)?.focus({ preventScroll: true });
  }

  private select(id: string, center = false): void {
    this.selectedId = id; this.previewKey = ''; this.refreshIndex();
    const place = this.selected;
    if (place && center && this.view) {
      this.view.center = { ...place.position };
      this.view.scale = Math.max(this.view.scale, this.domain === 'mainland' ? 1.25 : 5); this.constrain();
    }
    if (place) this.announce(`${place.name}. ${place.status ?? place.description}`);
    this.render();
    if (place && window.matchMedia('(max-width: 700px)').matches) this.detail.scrollIntoView({ block: 'nearest', behavior: 'auto' });
  }
  private dropPin(position: Vec2): void {
    const point = { x: Math.round(position.x * 10) / 10, z: Math.round(position.z * 10) / 10 };
    const available = !!this.state && atlasPointInDomain(this.state, point);
    this.dropped = { id: 'custom-pin', name: 'Dropped pin', category: 'personal', position: point, district: 'Your map', icon: 'pin', available,
      unavailableReason: available ? undefined : 'Choose open ground or harbor water in an accessible region to save or follow this pin.',
      description: 'Your chosen spot. Preview the way there, or save it to your travel notebook.' };
    this.select('custom-pin');
  }
  private saveSelected(): void {
    const place = this.selected; if (!place || place.id === 'objective') return;
    if (place.id === 'custom-pin' && !place.available) { this.announce(place.unavailableReason ?? 'Choose an accessible spot before saving this pin.'); return; }
    if (place.id === 'custom-pin' || place.id.startsWith('pin-')) {
      const name = this.detail.querySelector<HTMLInputElement>('.atlas-pin-name input')?.value.trim().slice(0, 42) || (place.id === 'custom-pin' ? `Saved place ${this.preferences.pins.length + 1}` : place.name);
      if (place.id === 'custom-pin') {
        if (this.preferences.pins.length >= ATLAS_PIN_LIMIT) { this.announce(`Your notebook holds ${ATLAS_PIN_LIMIT} pins. Remove one before saving another.`); this.callbacks.notify(`Your notebook holds ${ATLAS_PIN_LIMIT} pins. Remove a saved pin to make room.`); return; }
        const id = `pin-${Date.now().toString(36)}-${Math.floor(Math.random() * 0xffffff).toString(36)}`;
        this.preferences.pins.push({ id, name, position: { ...place.position }, domain: this.domain });
        const saved = { ...place, id, name, status: 'Saved pin' };
        this.places.push(saved); if (this.active?.place.id === place.id) this.active.place = saved;
        this.dropped = null; this.selectedId = id;
      } else {
        const pin = this.preferences.pins.find(pin => pin.id === place.id); if (pin) pin.name = name; place.name = name;
      }
    } else {
      const existing = this.preferences.favorites.indexOf(place.id);
      if (existing >= 0) this.preferences.favorites.splice(existing, 1);
      else { if (this.preferences.favorites.length >= 80) this.preferences.favorites.shift(); this.preferences.favorites.push(place.id); }
    }
    this.persist(); this.cardSignature = ''; this.refreshIndex(); this.render(); this.announce('Travel notebook updated.');
  }
  private removeSelected(): void {
    const place = this.selected; if (!place?.id.startsWith('pin-')) return;
    this.preferences.pins = this.preferences.pins.filter(pin => pin.id !== place.id);
    this.places = this.places.filter(item => item.id !== place.id); if (this.active?.place.id === place.id) this.clearRoute();
    this.selectedId = 'objective'; this.persist(); this.cardSignature = ''; this.refreshIndex(); this.render(); this.announce('Saved pin removed.');
  }
  private followSelected(): void {
    if (this.config.browseOnly) return;
    const place = this.selected;
    if (!this.state || !place) return;
    if (place.id === 'objective') { this.clearRoute(); this.callbacks.follow(true); return; }
    else {
      if (!place.available || this.preview?.error || !this.preview?.path.length) return;
      const reason = atlasNavigationReason(this.state); if (reason) { this.announce(reason); return; }
      this.active = { place: { ...place, position: { ...place.position } }, domain: this.domain }; this.activePlan = this.preview;
      this.callbacks.changed();
    }
    this.callbacks.notify(place.id === 'objective' ? 'Current objective navigation restored.' : `${place.name} · ${this.preview?.note ?? 'Route selected.'}`);
    this.callbacks.follow(false);
  }

  /** Called with the same route that the minimap and world marker use. */
  updateGuidance(state: GameState, route: Vec2[], mode: NavigationMode, target: Vec2 | undefined, destination: string, visible: boolean, plan?: AtlasRoute | null): void {
    const show = visible && !!target && !state.venue && !state.safehouse.inside && !state.yard && !state.rail?.ride;
    this.hud.hidden = !show; if (!show) return;
    const vehicle = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId);
    const guidance = getNavigationGuidance(atlasPosition(state), route, mode, { heading: vehicle?.heading ?? state.player.heading, destination: target });
    const cue = guidance.cue;
    const transfer = !!plan && distance(plan.target, plan.destination) > 3;
    const instruction = guidance.arrived && transfer ? plan?.finalWalk?.length
      ? mode === 'water' ? 'Land, then continue on foot' : 'Park, then continue on foot'
      : 'Board a boat to continue' : guidance.instruction;
    const remaining = guidance.remainingDistance == null ? null : guidance.remainingDistance + length(plan?.finalWalk ?? []);
    const signature = `${cue}:${instruction}:${meters(guidance.distanceToTurn)}:${meters(remaining)}:${destination}:${transfer}`;
    if (signature === this.hudSignature) return; this.hudSignature = signature;
    if (this.hud.dataset.cue !== cue) {
      this.hud.dataset.cue = cue;
      this.hud.querySelector('.navigation-arrow')!.innerHTML = sign(maneuverSign[cue]);
    }
    this.hud.querySelector('.navigation-instruction')!.textContent = instruction;
    this.hud.querySelector('.navigation-distance')!.textContent = guidance.arrived ? transfer ? 'TRANSFER HERE' : mode === 'air' ? 'OVER DESTINATION' : 'YOU ARE HERE' : meters(guidance.distanceToTurn);
    this.hud.querySelector('.navigation-destination')!.textContent = `${destination} · ${meters(remaining)} ${transfer && !plan?.finalWalk?.length ? 'to transfer' : 'remaining'}`;
    const announcement = `${cue}:${guidance.maneuverPoint?.x}:${guidance.maneuverPoint?.z}:${destination}`;
    if (announcement !== this.lastAnnouncedCue) { this.lastAnnouncedCue = announcement; this.hud.setAttribute('aria-label', `${instruction}. ${meters(guidance.distanceToTurn)}. ${destination}.`); }
  }

  private keydown(event: KeyboardEvent): void {
    if (!this.visible || event.ctrlKey || event.metaKey || event.altKey) return;
    const typing = (event.target as Element).matches('input,textarea,select,[contenteditable="true"]');
    if (!typing && event.key === '/') { event.preventDefault(); this.search.focus(); return; }
    if (event.target !== this.canvas || !this.view) return;
    const directions: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const direction = directions[event.key];
    if (direction) { event.preventDefault(); this.pan(direction[0] * (event.shiftKey ? 120 : 45), direction[1] * (event.shiftKey ? 120 : 45)); }
    else if (['+', '=', '-', '_'].includes(event.key)) { event.preventDefault(); this.zoom(event.key === '-' || event.key === '_' ? 1 / 1.3 : 1.3); }
    else if (event.key === 'Home') { event.preventDefault(); this.centerPlayer(); }
    else if (event.key === 'End') { event.preventDefault(); this.fitWorld(); }
    else if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); this.dropPin(this.view.center); }
  }
  gamepad(panX: number, panY: number, zoom: number, center: boolean, pin: boolean): boolean {
    if (!this.visible) { this.lastPadTime = 0; return false; }
    const now = performance.now(), dt = this.lastPadTime ? Math.min(.05, (now - this.lastPadTime) / 1000) : 1 / 60; this.lastPadTime = now;
    if (Math.abs(panX) + Math.abs(panY) > .05) this.pan(panX * dt * 460, panY * dt * 460);
    if (zoom) this.zoom(zoom > 0 ? 1.5 : 1 / 1.5);
    if (center) this.centerPlayer();
    if (pin && this.view) this.dropPin(this.view.center);
    return true;
  }
  private pan(x: number, y: number): void {
    if (!this.view) return;
    this.view.center = { x: this.view.center.x + x / this.view.scale, z: this.view.center.z + y / this.view.scale }; this.constrain(); this.render();
  }
  private zoom(factor: number, anchor = { x: this.width / 2, y: this.height / 2 }): void {
    if (!this.view) return;
    const before = atlasUnproject(anchor, this.view, this.width, this.height);
    this.view.scale *= factor; this.constrain();
    const after = atlasUnproject(anchor, this.view, this.width, this.height);
    this.view.center = { x: this.view.center.x + before.x - after.x, z: this.view.center.z + before.z - after.z }; this.constrain(); this.render();
  }
  private centerPlayer(): void {
    if (!this.state || !this.view) return;
    this.view.center = { ...atlasPosition(this.state) }; this.view.scale = Math.max(this.view.scale, this.domain === 'mainland' ? 1 : 5); this.constrain(); this.render(); this.announce(this.config.browseOnly ? 'Map centered on the visitor starting point.' : 'Map centered on you.');
  }
  private fitWorld(): void {
    if (!this.state) return; this.view = { ...fitAtlasMap(atlasMapBounds(this.state), this.width, this.height), hidePlaces: true }; this.constrain(); this.render(); this.announce('Showing all accessible regions.');
  }
  private fitRoute(): void {
    const route = this.selected ? [...(this.preview?.path ?? []), ...(this.preview?.finalWalk ?? [])] : this.nativeRoute;
    if (!route.length) return;
    const bounds = { minX: Math.min(...route.map(p => p.x)) - 20, maxX: Math.max(...route.map(p => p.x)) + 20, minZ: Math.min(...route.map(p => p.z)) - 20, maxZ: Math.max(...route.map(p => p.z)) + 20 };
    this.view = { ...fitAtlasMap(bounds, this.width, this.height, 64), hidePlaces: true }; this.constrain(); this.render();
  }
  private pointerDown(event: PointerEvent): void {
    if (event.button > 0 || !this.visible) return;
    event.preventDefault(); this.canvas.focus({ preventScroll: true }); this.canvas.setPointerCapture(event.pointerId);
    this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY });
    if (this.pointers.size === 1) this.gestureMoved = false; else this.gestureMoved = true;
    this.tooltip.hidden = true;
  }
  private pointerMove(event: PointerEvent): void {
    const pointer = this.pointers.get(event.pointerId), rect = this.canvas.getBoundingClientRect();
    if (!pointer) {
      if (this.view && event.pointerType === 'mouse') { this.hover = atlasUnproject({ x: event.clientX - rect.left, y: event.clientY - rect.top }, this.view, this.width, this.height); this.refreshReadout(); }
      const hit = this.hit(event.clientX - rect.left, event.clientY - rect.top);
      this.canvas.style.cursor = hit ? 'pointer' : 'crosshair'; this.tooltip.hidden = !hit;
      if (hit) { this.tooltip.textContent = hit.places.length > 1 ? `${hit.places.length} places · zoom in` : hit.places[0].name;
        this.tooltip.style.left = `${Math.max(8, Math.min(this.width - 220, event.clientX - rect.left + 14))}px`;
        this.tooltip.style.top = `${Math.max(56, Math.min(this.height - 54, event.clientY - rect.top - 30))}px`; }
      return;
    }
    const before = [...this.pointers.values()].map(p => ({ x: p.x, y: p.y }));
    if (Math.hypot(event.clientX - pointer.startX, event.clientY - pointer.startY) > 5) this.gestureMoved = true;
    const dx = event.clientX - pointer.x, dy = event.clientY - pointer.y; pointer.x = event.clientX; pointer.y = event.clientY;
    const after = [...this.pointers.values()];
    if (after.length === 2) {
      const oldSpan = Math.hypot(before[0].x - before[1].x, before[0].y - before[1].y), newSpan = Math.hypot(after[0].x - after[1].x, after[0].y - after[1].y);
      const center = { x: (after[0].x + after[1].x) / 2 - rect.left, y: (after[0].y + after[1].y) / 2 - rect.top };
      this.pan(-dx / 2, -dy / 2); if (oldSpan > 10 && newSpan > 10) this.zoom(newSpan / oldSpan, center);
    } else if (after.length === 1 && this.gestureMoved) this.pan(-dx, -dy);
  }
  private pointerUp(event: PointerEvent): void {
    if (!this.pointers.has(event.pointerId)) return;
    const click = !this.gestureMoved && this.pointers.size === 1;
    this.pointers.delete(event.pointerId);
    if (this.canvas.hasPointerCapture(event.pointerId)) this.canvas.releasePointerCapture(event.pointerId);
    if (!click || !this.view) return;
    const rect = this.canvas.getBoundingClientRect(), point = { x: event.clientX - rect.left, y: event.clientY - rect.top }, hit = this.hit(point.x, point.y);
    if (hit?.places.length === 1) this.select(hit.places[0].id);
    else if (hit) {
      this.view.center = { x: hit.places.reduce((sum, place) => sum + place.position.x, 0) / hit.places.length, z: hit.places.reduce((sum, place) => sum + place.position.z, 0) / hit.places.length };
      this.zoom(2); this.announce(`${hit.places.length} places. Zoomed in.`);
    } else this.dropPin(atlasUnproject(point, this.view, this.width, this.height));
  }
  private hit(x: number, y: number): MapHit | undefined { return [...this.hits].reverse().find(hit => Math.hypot(hit.x - x, hit.y - y) < (hit.places.length > 1 ? 19 : 17)); }

  /** Names the ground under the pointer, or under the sheet's center when nothing points. */
  private readout(): string {
    if (!this.state || !this.view || this.domain !== 'mainland') return '';
    const point = this.hover ?? this.view.center, square = sheetReference(point);
    return `${chartPlaceName(point, atlasChartAccess(this.state))}${square ? ` · ${square}` : ''}`;
  }
  private refreshReadout(): void {
    const line = this.caption.querySelector('.atlas-readout'), value = this.readout();
    if (line && line.textContent !== value) line.textContent = value;
  }

  private render(): void {
    if (!this.visible || !this.state || !this.view) return;
    const selected = this.selected, route = selected ? this.preview?.path ?? [] : this.nativeRoute;
    const groups = new Map<string, MapHit>();
    const places = [...this.filtered]; if (selected && !places.some(place => place.id === selected.id)) places.push(selected);
    // Neighbours share a marker by the ground they stand on, in cells that double with each step out.
    // The groups hold while the sheet is dragged and change only when the scale crosses a step.
    const cell = 2 ** (Math.ceil(Math.log2(34 / this.view.scale) * 2) / 2);
    for (const place of places) {
      const point = atlasProject(place.position, this.view, this.width, this.height);
      const key = place.id === selected?.id || place.id === 'objective' ? place.id : `${Math.floor(place.position.x / cell)}:${Math.floor(place.position.z / cell)}`;
      const group = groups.get(key);
      if (group) { const count = group.places.length; group.x = (group.x * count + point.x) / (count + 1); group.y = (group.y * count + point.y) / (count + 1); group.places.push(place); }
      else groups.set(key, { x: point.x, y: point.y, places: [place] });
    }
    const ctx = this.canvas.getContext('2d'); if (!ctx) return;
    const markers = [...groups.values()].filter(marker => marker.x >= -20 && marker.y >= -20 && marker.x <= this.width + 20 && marker.y <= this.height + 20)
      .sort((a, b) => Number(a.places[0].id === selected?.id) - Number(b.places[0].id === selected?.id));
    const markerRadius = (marker: MapHit) => marker.places.length > 1 ? 16 : marker.places[0].id === selected?.id ? 17 : 12;
    const player = atlasProject(atlasPosition(this.state), this.view, this.width, this.height);
    const avoid = markers.map(marker => {
      const r = markerRadius(marker) + 3;
      return { x: marker.x - r, y: marker.y - r, w: r * 2, h: r * 2 };
    });
    const chosenMark = markers.find(marker => marker.places[0].id === selected?.id);
    const labelFont = 'bold 12px Arial, sans-serif';
    const label = chosenMark ? chosenMark.places[0].name : '';
    ctx.font = labelFont;
    const width = Math.min(this.width - 10, Math.ceil(ctx.measureText(label).width) + 20);
    const tag = chosenMark && {
      x: Math.max(5, Math.min(this.width - width - 5, chosenMark.x - width / 2)),
      y: chosenMark.y > 52 ? chosenMark.y - 48 : chosenMark.y + 22,
      w: width, h: 23,
    };
    if (tag) avoid.push(tag);
    avoid.push({ x: player.x - 15, y: player.y - 15, w: 30, h: 30 });
    drawMap(this.canvas, this.state, route, true, selected?.id ?? this.nativeSelection, { ...this.view, avoid });
    const ratio = this.canvas.width / this.width; ctx.save(); ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    if (this.preview?.finalWalk?.length) {
      ctx.save(); ctx.beginPath();
      for (const [index, p] of this.preview.finalWalk.entries()) {
        const point = atlasProject(p, this.view, this.width, this.height);
        if (index) ctx.lineTo(point.x, point.y); else ctx.moveTo(point.x, point.y);
      }
      ctx.lineCap = 'round'; ctx.setLineDash([4, 5]);
      ctx.strokeStyle = CHART_INK.halo; ctx.lineWidth = 4; ctx.stroke();
      ctx.strokeStyle = CHART_INK.transfer; ctx.lineWidth = 2; ctx.stroke(); ctx.restore();
    }
    this.hits = markers;
    for (const marker of markers) {
      const place = marker.places[0], chosen = marker === chosenMark, cluster = marker.places.length > 1;
      const radius = markerRadius(marker);
      ctx.beginPath(); ctx.arc(marker.x, marker.y, radius, 0, Math.PI * 2);
      ctx.fillStyle = cluster ? CHART_INK.stock : chosen ? CHART_INK.selected : CHART_INK.halo;
      ctx.strokeStyle = cluster ? CHART_INK.type : chosen || place.id === 'objective' ? CHART_INK.route : CHART_INK.reference;
      ctx.lineWidth = chosen ? 2.5 : 1.5; ctx.fill();
      if (!cluster && !place.available) ctx.setLineDash([3, 3]);
      ctx.stroke(); ctx.setLineDash([]);
      if (cluster) {
        ctx.font = 'bold 13px "Courier New", monospace'; ctx.fillStyle = CHART_INK.type;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(marker.places.length), marker.x, marker.y);
      } else {
        paintSign(ctx, place.icon, marker.x, marker.y, chosen ? 25 : 18, place.available ? CHART_INK.label : CHART_INK.reference, null);
      }
    }
    if (tag) {
      ctx.fillStyle = CHART_INK.stock; ctx.fillRect(tag.x, tag.y, tag.w, tag.h);
      ctx.fillStyle = CHART_INK.selected; ctx.fillRect(tag.x, tag.y, 3, tag.h);
      ctx.fillStyle = CHART_INK.type; ctx.font = labelFont; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(label, tag.x + tag.w / 2 + 1, tag.y + tag.h / 2, Math.max(1, tag.w - 12));
    }
    if (this.domain === 'mainland') {
      // Evidence stays above destination markers; physical roadblocks and the
      // player stay above evidence. These helpers clip in backing pixels.
      const scale = this.view.scale * ratio, center = this.view.center;
      const x = (value: number) => this.canvas.width / 2 + (value - center.x) * scale;
      const z = (value: number) => this.canvas.height / 2 + (value - center.z) * scale;
      ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0);
      drawPoliceHuntContact(ctx, this.state, x, z, true, ratio);
      drawContainmentMap(ctx, this.state, x, z, scale, true, ratio);
      ctx.restore();
    }
    if (player.x >= 0 && player.x <= this.width && player.y >= 0 && player.y <= this.height) {
      const vehicle = this.state.vehicles.find(vehicle => vehicle.id === this.state!.player.vehicleId);
      const icon = this.domain === 'mainland' && isWatercraft(vehicle) ? 'boat-bearing'
        : this.domain === 'mainland' && vehicle?.flight ? 'aircraft-bearing' : 'heading';
      paintBearing(ctx, icon, player.x, player.y, this.state.lottery.vacation.trip?.heading ?? vehicle?.heading ?? this.state.player.heading, 24);
    }
    if (document.activeElement === this.canvas) {
      ctx.strokeStyle = '#f5efdf99'; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(this.width / 2 - 9, this.height / 2); ctx.lineTo(this.width / 2 + 9, this.height / 2); ctx.moveTo(this.width / 2, this.height / 2 - 9); ctx.lineTo(this.width / 2, this.height / 2 + 9); ctx.stroke();
    }
    ctx.restore();
    const raw = 85 / this.view.scale, power = 10 ** Math.floor(Math.log10(raw)), scaleMeters = [10, 5, 2, 1].map(n => n * power).find(n => n <= raw) ?? raw;
    this.scale.textContent = meters(scaleMeters); this.scale.style.setProperty('--scale-width', `${scaleMeters * this.view.scale}px`);
    this.caption.replaceChildren(text('strong', '', this.domain === 'saltwind' ? 'SALTWIND CAY' : this.domain === 'far-shore' ? 'FAR SHORE' : 'VESPER BAY & BEYOND'), text('span', '', selected ? `${selected.id === this.active?.place.id ? 'ACTIVE ROUTE' : 'ROUTE PREVIEW'} / ${selected.name}` : 'Select a destination'), text('em', 'atlas-readout', this.readout()));
    const huntDescription = this.domain === 'mainland' ? policeHuntMapDescription(this.state) : '';
    this.canvas.setAttribute('aria-label', `Interactive ${this.domain === 'mainland' ? 'world' : this.domain} atlas. ${this.filtered.length} places match. Arrow keys pan; plus and minus zoom; Enter drops a pin. The destination index provides the same places as buttons.${huntDescription}`);
  }

  dispose(): void { this.abort.abort(); this.resize.disconnect(); this.pointers.clear(); this.hud.remove(); }
}
