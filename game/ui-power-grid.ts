import type { GameState } from './core/types';
import { CITY_DISTRICTS, type CityDistrictId } from './city-content';
import { GRID, POWER_NODES, gridNodeView, gridOverview, gridRoutePreview, type PowerGridCommand } from './power-grid';
import { sign } from './ui-art';
import './power-grid.css';

const svgNS = 'http://www.w3.org/2000/svg';
const number = (n: number) => Math.round(Math.max(0, n));
const percentage = (n: number) => number(Math.min(1, n) * 100) + '%';
const text = (node: Element, value: string): void => { if (node.textContent !== value) node.textContent = value; };
const districtName = (id: string) => CITY_DISTRICTS.find(district => district.id === id)?.name ?? id;
const coordinates: Readonly<Record<string, readonly [number, number]>> = {
  'crown-hill': [29, 16], blackglass: [74, 16],
  'municipal-core': [29, 45], switchyard: [74, 60],
  'low-ward': [29, 73], breakwater: [74, 88],
};
const statusWords = { online: 'SUPPLY ON', brownout: 'BROWNOUT', blackout: 'NO SUPPLY' };

export const powerGridDialog = `<section id="power-grid-screen" class="modal power-grid-panel" role="dialog" aria-modal="true" aria-labelledby="power-grid-title" hidden>
  <header class="power-grid-masthead">
    <div class="power-grid-seal" aria-hidden="true"><span>V</span><i></i><b>P&amp;L</b></div>
    <div class="power-grid-brand"><p>VESPER POWER &amp; LIGHT / FIELD OPERATIONS</p><h2 id="power-grid-title">LIFELINE</h2><span>ONE CITY. SIX CIRCUITS. EVERY SWITCH MATTERS.</span></div>
    <div class="power-grid-system"><span>NETWORK CONDITION</span><strong id="power-grid-health">SUPPLY AVAILABLE</strong></div>
    <button type="button" class="power-grid-close" data-action="close" aria-label="Close Lifeline dispatch board">${sign('close')}<span>CLOSE</span></button>
  </header>
  <div class="power-grid-strip"><span><i class="power-grid-status-lamp" aria-hidden="true"></i><strong id="power-grid-mode">CITY DISPATCH BOARD</strong></span><span id="power-grid-total">SIX DISTRICT CIRCUITS</span><span class="power-grid-sheet-number">SERVICE SHEET 06 / 98</span></div>
  <div class="power-grid-scroll" data-scroll-panel tabindex="0" role="region" aria-label="Power network and selected substation">
    <div class="power-grid-layout">
      <section class="power-grid-map-section" aria-labelledby="power-grid-map-title">
        <div class="power-grid-section-heading"><h3 id="power-grid-map-title">The city is connected.</h3><span>SELECT A DISTRICT</span></div>
        <p class="power-grid-map-intro">Trace the supply. Read the load. Decide what stays lit.</p>
        <div class="power-grid-map" id="power-grid-map">
          <svg id="power-grid-lines" class="power-grid-lines" viewBox="0 0 600 560" preserveAspectRatio="none" aria-hidden="true"><defs><pattern id="power-grid-ruling" width="30" height="28" patternUnits="userSpaceOnUse"><path d="M 30 0 L 0 0 0 28" fill="none" stroke="currentColor" stroke-width=".5"/></pattern></defs><rect width="600" height="560" fill="url(#power-grid-ruling)"/><path class="power-grid-waterline" d="M0 537 C80 520 108 549 170 535 S265 522 325 540 S422 525 480 540 S555 530 600 542" fill="none"/><g id="power-grid-connections"></g></svg>
          <span class="power-grid-north" aria-hidden="true">N <b>↑</b></span><span class="power-grid-harbor" aria-hidden="true">VESPER BAY / SOUTH SHORE</span>
          <div id="power-grid-nodes" class="power-grid-nodes" aria-label="District substations"></div>
        </div>
        <div class="power-grid-legend" aria-label="Network diagram legend"><span><i class="power-grid-key-online"></i>Supply on</span><span><i class="power-grid-key-brownout"></i>Reduced supply</span><span><i class="power-grid-key-blackout"></i>No supply</span><span><b></b>Backup link</span></div>
        <div class="power-grid-rule-note"><strong>THE LOAD HAS TO GO SOMEWHERE.</strong><p>A neighboring feed can carry a dark district. Push it beyond its capacity and its protection can trip too. Read the receiving circuit before you close a link.</p></div>
      </section>
      <section class="power-grid-detail" aria-labelledby="power-grid-node-name">
        <div class="power-grid-ticket-head"><span>SUBSTATION / FIELD COPY</span><strong id="power-grid-node-number">01</strong></div>
        <div class="power-grid-detail-body">
          <div class="power-grid-node-heading"><p id="power-grid-district"></p><span id="power-grid-node-status" class="power-grid-status-tag"></span></div>
          <h3 id="power-grid-node-name">Choose a circuit.</h3><p id="power-grid-node-detail" class="power-grid-node-detail"></p>
          <div class="power-grid-readings"><div><span>DISTRICT SUPPLY</span><strong id="power-grid-supply">—</strong></div><div><span>EQUIPMENT CONDITION</span><strong id="power-grid-condition">—</strong></div></div>
          <div class="power-grid-load-heading"><span>FEEDER LOAD / CAPACITY</span><strong id="power-grid-load">—</strong></div><div class="power-grid-load-track" id="power-grid-load-track" role="meter" aria-label="Feeder load" aria-valuemin="0" aria-valuemax="200" aria-valuenow="0"><i id="power-grid-load-fill"></i><b aria-hidden="true"></b></div>
          <p id="power-grid-source" class="power-grid-source"></p>
          <p id="power-grid-warning" class="power-grid-warning" hidden></p>
          <div class="power-grid-access"><strong id="power-grid-access-title">AT THE CABINET</strong><p id="power-grid-access-note"></p><button type="button" id="power-grid-route" data-action="power-grid-route">${sign('pin')}<span>Route to this substation</span>${sign('right')}</button></div>
          <div class="power-grid-controls"><div class="power-grid-control-heading"><h4>Local switchgear</h4><span>OPERATE ON FOOT</span></div><div class="power-grid-primary-controls"><button type="button" id="power-grid-isolate" data-action="power-grid-command" data-value="isolate"><span class="power-grid-switch-icon" aria-hidden="true">○</span><span>Isolate district<small>Open the local supply</small></span></button><button type="button" id="power-grid-restore" data-action="power-grid-command" data-value="restore"><span class="power-grid-switch-icon" aria-hidden="true">●</span><span>Restore local feed<small>Return to normal supply</small></span></button></div><button type="button" id="power-grid-conserve" class="power-grid-conserve" data-action="power-grid-command" data-value="conserve" aria-pressed="false"><span>Essential supply only</span><b id="power-grid-conserve-state">OFF</b></button><p class="power-grid-control-note">Reduce the district’s demand by dimming nonessential supply.</p><button type="button" id="power-grid-repair" class="power-grid-repair" data-action="power-grid-command" data-value="repair">${sign('repair')}<span>Service the equipment</span><b>ON SITE</b></button><p id="power-grid-repair-note" class="power-grid-control-note"></p></div>
          <div class="power-grid-backfeeds"><div class="power-grid-control-heading"><h4>Borrow a neighboring feed</h4><span>BACKUP LINKS</span></div><div id="power-grid-route-options"></div><p class="power-grid-control-note">A backup feed shares its source’s capacity. Each district keeps its own demand.</p></div>
          <p id="power-grid-receipt" class="power-grid-receipt" role="status" aria-live="polite" hidden></p>
        </div>
      </section>
    </div>
    <section class="power-grid-bottom"><div class="power-grid-log"><div class="power-grid-control-heading"><h3>Dispatch record</h3><span>LAST REPORTED CHANGES</span></div><ol id="power-grid-history"></ol></div><aside class="power-grid-field-note"><span>KEEP THIS IN THE CAB</span><h3>Darkness changes the street.</h3><p>Dead signals become all-way stops. At night, an unlit street shortens police sight—but close contact, headlights and fresh crimes still matter.</p><p>Restore a feed or service its cabinet to bring the district back. Automatic restoration keeps an abandoned outage from stranding the city.</p></aside></section>
  </div>
  <footer class="power-grid-footer"><span>READ ANYWHERE · OPERATE AT THE SUBSTATION</span><span><kbd>ESC</kbd> CLOSE <i></i><kbd>TAB</kbd> BROWSE</span></footer>
  <p id="power-grid-announcement" class="power-grid-announcement" aria-live="polite" aria-atomic="true"></p>
</section>`;

interface NodeElements { button: HTMLButtonElement; name: HTMLElement; status: HTMLElement; supply: HTMLElement }
interface RouteElements { row: HTMLElement; button: HTMLButtonElement; name: HTMLElement; status: HTMLElement; load: HTMLElement; note: HTMLElement }

/** Every switch request goes through the application's simulation dispatcher. */
export class PowerGridView {
  selected: CityDistrictId = 'breakwater';
  private readonly nodes = new Map<string, NodeElements>();
  private readonly routes = new Map<string, RouteElements>();
  private readonly connections = new Map<string, SVGPathElement>();
  private historyKey = '';
  private announcement = '';
  private lastState?: GameState;
  private renderSignature = '';

  constructor(private readonly refs: Record<string, HTMLElement>) { this.build(); }
  private el(id: string): HTMLElement { return this.refs['power-grid-' + id]; }

  open(state: GameState, selectedId?: string): void {
    const nearby = POWER_NODES.find(node => !gridNodeView(state, node.id).accessReason);
    const requested = POWER_NODES.find(node => node.id === selectedId);
    this.selected = requested?.id ?? nearby?.id ?? this.selected;
    this.renderSignature = ''; this.el('receipt').hidden = true; this.render(state);
    this.el('screen').querySelector<HTMLElement>('.power-grid-scroll')!.scrollTop = 0;
  }

  select(id: string, state: GameState): void {
    const node = POWER_NODES.find(node => node.id === id); if (!node) return;
    this.selected = node.id; this.el('receipt').hidden = true; this.render(state);
  }

  command(value: string): PowerGridCommand | undefined {
    if (value === 'isolate' || value === 'restore' || value === 'repair' || value === 'conserve') return { type: value, node: this.selected };
    if (value.startsWith('route:')) {
      const source = POWER_NODES.find(node => node.id === value.slice(6));
      if (source && POWER_NODES.find(node => node.id === this.selected)?.neighbors.includes(source.id)) return { type: 'route', node: this.selected, source: source.id };
    }
  }

  receipt(message: string, ok = true): void {
    const receipt = this.el('receipt'); receipt.dataset.result = ok ? 'accepted' : 'declined';
    text(receipt, message); receipt.hidden = false;
  }

  render(state: GameState): void {
    // Menus pause simulation. Reuse the circuit sheet until a command, a new
    // selection or one second of played time changes something it displays.
    const signature = `${this.selected}/${state.powerGrid?.revision ?? 0}/${Math.floor(state.time)}/${state.powerGrid?.work?.node ?? ''}`;
    if (state === this.lastState && signature === this.renderSignature) return;
    this.lastState = state; this.renderSignature = signature;
    const overview = gridOverview(state), views = POWER_NODES.map(node => ({ definition: node, view: gridNodeView(state, node.id) }));
    const selected = views.find(node => node.definition.id === this.selected)!;
    const dark = views.filter(node => node.view.status === 'blackout').length;
    const reduced = views.filter(node => node.view.status === 'brownout').length;
    const nominal = views.length - dark - reduced;
    this.el('screen').dataset.condition = dark ? 'blackout' : reduced ? 'brownout' : 'online';
    text(this.el('health'), !dark && !reduced ? 'ALL CIRCUITS SUPPLIED' : `${dark ? `${dark} DARK` : ''}${dark && reduced ? ' / ' : ''}${reduced ? `${reduced} REDUCED` : ''}`);
    text(this.el('total'), `${nominal} NORMAL / ${views.length} CIRCUITS`);
    text(this.el('mode'), selected.view.accessReason ? 'DISPATCH / READ ONLY' : 'LOCAL SWITCHGEAR / CONNECTED');
    for (const { definition, view } of views) {
      const elements = this.nodes.get(definition.id)!;
      elements.button.dataset.status = view.status;
      elements.button.setAttribute('aria-pressed', String(definition.id === this.selected));
      elements.button.setAttribute('aria-label', `${districtName(definition.district)}. ${statusWords[view.status]}. ${percentage(view.supply)} supply. ${definition.name}.`);
      text(elements.name, districtName(definition.district)); text(elements.status, statusWords[view.status]); text(elements.supply, percentage(view.supply));
    }
    for (const [key, path] of this.connections) {
      const [a, b] = key.split('|'), left = views.find(node => node.definition.id === a)!.view, right = views.find(node => node.definition.id === b)!.view;
      const active = left.source === b || right.source === a;
      path.dataset.active = String(active); path.dataset.selected = String(a === this.selected || b === this.selected);
      path.dataset.powered = String(active && left.supply > 0 && right.supply > 0);
    }
    const { definition, view } = selected;
    text(this.el('node-number'), String(POWER_NODES.findIndex(node => node.id === this.selected) + 1).padStart(2, '0'));
    text(this.el('district'), districtName(definition.district).toUpperCase()); text(this.el('node-name'), definition.name);
    const status = this.el('node-status'); status.dataset.status = view.status; text(status, statusWords[view.status]);
    text(this.el('node-detail'), definition.serves);
    text(this.el('supply'), percentage(view.supply)); text(this.el('condition'), percentage(view.condition));
    text(this.el('load'), `${number(view.load)} / ${number(view.capacity)} UNITS`);
    const load = view.capacity > 0 ? view.load / view.capacity : view.load > 0 ? 2 : 0;
    const track = this.el('load-track'); track.dataset.overloaded = String(load > 1);
    track.setAttribute('aria-valuenow', String(number(Math.min(load, 2) * 100)));
    track.setAttribute('aria-valuetext', `${number(view.load)} units of load, ${number(view.capacity)} units capacity${load > 1 ? ', overloaded' : ''}`);
    this.el('load-fill').style.transform = `scaleX(${Math.min(1, Math.max(0, load / 2))})`;
    text(this.el('source'), view.mode === 'tripped' ? 'PROTECTION OPEN / BREAKER COOLING'
      : view.isolated ? 'BREAKER OPEN / LOCAL SUPPLY ISOLATED'
        : view.source && view.source !== definition.id ? `${view.supply > 0 ? 'SUPPLIED FROM' : 'NO SUPPLY THROUGH'} ${districtName(view.source).toUpperCase()}`
          : view.source === definition.id ? view.supply > 0 ? 'SUPPLIED FROM THE LOCAL FEEDER' : 'LOCAL MAINS / NO SUPPLY' : 'NO ACTIVE SUPPLY PATH');
    const warnings: string[] = [];
    if (view.overloadSeconds > 0) warnings.push(`Overload protection: ${Math.ceil(view.overloadSeconds)}s until the feed trips.`);
    if (view.recoverySeconds > 0) warnings.push(`Automatic restoration in about ${Math.ceil(view.recoverySeconds)}s of active play.`);
    if (view.status === 'blackout') warnings.push('Street lighting and traffic signals have lost their supply.');
    this.el('warning').hidden = !warnings.length; text(this.el('warning'), warnings.join(' '));
    this.renderControls(state);
    const events = overview.history.slice(0, 6), clock = state.powerGrid?.clock ?? 0;
    const key = events.map(event => `${event.at}:${event.text}:${Math.floor((clock - event.at) / 60)}`).join('|');
    if (key !== this.historyKey || !this.el('history').childElementCount) {
      this.historyKey = key; this.el('history').replaceChildren();
      if (!events.length) {
        const empty = document.createElement('li'); empty.className = 'power-grid-log-empty';
        text(empty, 'No outages reported. The network is ready for the night shift.'); this.el('history').append(empty);
      }
      for (const event of events) {
        const row = document.createElement('li'), stamp = document.createElement('span'), message = document.createElement('p');
        const age = Math.max(0, Math.floor((clock - event.at) / 60));
        text(stamp, age ? `${age}M AGO` : 'THIS SHIFT'); text(message, event.text); row.append(stamp, message); this.el('history').append(row);
      }
    }
    const announce = `${districtName(definition.district)}. ${statusWords[view.status]}. ${view.accessReason ?? 'Local controls available.'}`;
    if (announce !== this.announcement) { this.announcement = announce; text(this.el('announcement'), announce); }
  }

  private build(): void {
    for (const [index, node] of POWER_NODES.entries()) {
      const button = document.createElement('button'); button.type = 'button'; button.className = 'power-grid-node';
      button.dataset.action = 'power-grid-select'; button.dataset.value = node.id;
      const position = coordinates[node.district]; button.style.left = `${position[0]}%`; button.style.top = `${position[1]}%`;
      const ordinal = document.createElement('span'); ordinal.className = 'power-grid-node-ordinal'; text(ordinal, `0${index + 1}`);
      const name = document.createElement('strong'), status = document.createElement('span'), supply = document.createElement('span');
      status.className = 'power-grid-node-state'; supply.className = 'power-grid-node-supply';
      button.append(ordinal, name, status, supply); this.el('nodes').append(button); this.nodes.set(node.id, { button, name, status, supply });
    }
    for (const node of POWER_NODES) for (const neighbor of node.neighbors) {
      const other = POWER_NODES.find(candidate => candidate.id === neighbor); if (!other) continue;
      const key = [node.id, other.id].sort().join('|'); if (this.connections.has(key)) continue;
      const a = coordinates[node.district], b = coordinates[other.district];
      const path = document.createElementNS(svgNS, 'path');
      const x1 = a[0] * 6, y1 = a[1] * 5.6, x2 = b[0] * 6, y2 = b[1] * 5.6;
      path.setAttribute('d', `M${x1},${y1} L${x1},${(y1 + y2) / 2} L${x2},${(y1 + y2) / 2} L${x2},${y2}`);
      path.setAttribute('fill', 'none'); path.setAttribute('vector-effect', 'non-scaling-stroke');
      this.el('connections').append(path); this.connections.set(key, path);
    }
  }

  private renderControls(state: GameState): void {
    const definition = POWER_NODES.find(node => node.id === this.selected)!, node = gridNodeView(state, definition.id);
    const available = node.accessReason === null;
    text(this.el('access-title'), available ? 'YOU ARE AT THE CONTROL CABINET' : 'LOCAL CONTROL REQUIRED');
    text(this.el('access-note'), node.accessReason ?? 'The cabinet is within reach. Your switch changes take effect in the city.');
    const route = this.el('route') as HTMLButtonElement; route.dataset.value = definition.id; route.disabled = available;
    const isolate = this.el('isolate') as HTMLButtonElement, restore = this.el('restore') as HTMLButtonElement;
    const repair = this.el('repair') as HTMLButtonElement, conserve = this.el('conserve') as HTMLButtonElement;
    const busy = !!state.powerGrid?.work, needsService = node.condition < .995 || node.mode === 'tripped' || node.heat >= .1;
    isolate.disabled = !available || node.isolated || busy;
    restore.disabled = !available || node.source === definition.id || node.condition < GRID.minimumCondition || node.mode === 'tripped' || busy;
    repair.disabled = !available || !needsService || !node.isolated || busy || state.wanted.phase !== 'clear';
    conserve.disabled = !available || busy; conserve.setAttribute('aria-pressed', String(node.conserved)); text(this.el('conserve-state'), node.conserved ? 'ON' : 'OFF');
    text(this.el('repair-note'), busy ? 'Service is underway. Return to the street and stay still to finish the work.'
      : !needsService ? 'Equipment condition is sound.'
        : !node.isolated ? 'Isolate this cabinet first. Repairs require the local breaker to be open.'
          : state.wanted.phase !== 'clear' ? 'Lose the pursuit before beginning a repair.' : `Stay still for ${GRID.repairSeconds} seconds. Then reconnect local mains to restore supply.`);
    repair.setAttribute('aria-describedby', 'power-grid-repair-note');
    restore.title = node.condition < GRID.minimumCondition ? 'Repair damaged mains before reconnecting.'
      : node.mode === 'tripped' ? 'Protection is cooling. Isolate and repair, or wait for reclosure.' : 'Reconnect the local mains feed.';
    for (const [id, elements] of this.routes) elements.row.hidden = !definition.neighbors.includes(id as CityDistrictId);
    for (const id of definition.neighbors) {
      const neighbor = gridNodeView(state, id), preview = gridRoutePreview(state, definition.id, id);
      let elements = this.routes.get(id);
      if (!elements) {
        const row = document.createElement('div'); row.className = 'power-grid-route-option';
        const button = document.createElement('button'); button.type = 'button'; button.dataset.action = 'power-grid-command'; button.dataset.value = 'route:' + id;
        const name = document.createElement('strong'), status = document.createElement('span'), load = document.createElement('b'), note = document.createElement('p');
        status.className = 'power-grid-feed-status'; load.className = 'power-grid-feed-load'; note.className = 'power-grid-feed-note';
        button.append(name, status, load); row.append(button, note); this.el('route-options').append(row);
        elements = { row, button, name, status, load, note }; this.routes.set(id, elements);
      }
      const current = node.source === id; elements.row.hidden = false;
      elements.button.disabled = !available || current || neighbor.supply <= 0 || node.mode === 'tripped' || busy;
      elements.button.setAttribute('aria-pressed', String(current)); elements.button.dataset.status = neighbor.status;
      text(elements.name, districtName(id)); text(elements.status, current ? 'CURRENT FEED' : statusWords[neighbor.status]);
      text(elements.load, `${number(neighbor.load)} / ${number(neighbor.capacity)}`);
      text(elements.note, preview.detail); elements.note.dataset.warning = String(!preview.safe);
    }
  }

  close(): void { this.el('receipt').hidden = true; }
  dispose(): void { this.nodes.clear(); this.routes.clear(); this.connections.clear(); this.lastState = undefined; }
}
