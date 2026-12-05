import { CRIME_GANGS, crimeGang } from './city-crime-content';
import { CITY_DISTRICTS } from './city-content';
import { RIVAL_EXPOSE, RIVAL_FENCE, RIVAL_LIMITS, RIVAL_METHODS, RIVAL_RANKS, rivalMeeting } from './rival-content';
import { rivalActionReason } from './core/rivals';
import type { GameState, Vec2, WorldDefinition } from './core/types';
import type { RivalAction, RivalCaptain, RivalRecord } from './rival-types';
import { interfaceArt, paintSign, setSign, sign, type Sign } from './ui-art';
import { menuHeading } from './ui-menu-print';
import './rivals.css';

const setText = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const money = (value: number) => '$' + Math.round(value).toLocaleString('en-US');
const districtName = (id: string) => CITY_DISTRICTS.find(district => district.id === id)?.name ?? 'Vesper Bay';
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const distanceLabel = (value: number) => value < 4 ? 'AT THE HANDOFF' : value < 1_000 ? `${Math.round(value)} M AWAY` : `${(value / 1_000).toFixed(1)} KM AWAY`;
const remaining = (until: number, now: number) => `${Math.max(1, Math.ceil((until - now) / 60))} MIN`;
const recordLabels: Record<RivalRecord['kind'], string> = {
  identified: 'NAME ON FILE', survived: 'A SCORE UNSETTLED', defeated: 'SETBACK', killed: 'EMPTY CHAIR',
  promoted: 'MOVING UP', marked: 'COLLECTION MARKED', stolen: 'BOOKS TAKEN', sold: 'PAID IN CASH', exposed: 'RACKET EXPOSED', lost: 'OPERATION LOST',
};

const crewSigns: Record<string, Sign> = {
  hookline: 'crew-hookline', 'velvet-ledger': 'crew-velvet', 'spur-dogs': 'crew-spur',
  'gilt-security': 'crew-security', 'after-hours': 'crew-after-hours', cutwater: 'crew-cutwater',
};

export const rivalsDialog = `<section id="rivals-screen" class="modal rivals-panel" role="dialog" aria-modal="true" aria-labelledby="rivals-title" hidden>
  ${menuHeading('crew-files', 'rivals-title', 'Underworld Rivals', 'Vesper Bay / Crew files', 'Close Underworld Rivals')}
  <div class="rivals-pages" data-scroll-panel tabindex="0" aria-label="Crew files, rival history and collection operation">
    <nav class="rivals-index" aria-label="Choose a crew dossier">
      <div class="rivals-section-label"><span>CREW INDEX</span><b id="rivals-known-count">0 / 6</b></div>
      <div class="rivals-roster">${CRIME_GANGS.map(gang => `<button type="button" class="rivals-crew" data-rivals-select="${gang.id}" aria-pressed="false" aria-controls="rivals-dossier" data-known="false">${sign(crewSigns[gang.id] ?? 'rival-ledger', 'rivals-crew-mark')}<span class="rivals-crew-copy"><small>${gang.crew}</small><strong data-rivals-crew-name>Not identified</strong><span data-rivals-crew-status>Find them on the street</span></span></button>`).join('')}</div>
      <p class="rivals-index-note">Meet a captain to identify them. Former captains stay in the crew’s history.</p>
    </nav>
    <article id="rivals-dossier" class="rivals-dossier" aria-labelledby="rivals-name">
      <div class="rivals-file-heading"><span id="rivals-file-number">FILE 01</span><strong id="rivals-crew-name"></strong></div>
      <div class="rivals-identity"><figure class="rivals-portrait" aria-hidden="true">${sign('rival-sealed', 'rivals-seal')}<img id="rivals-crew-print" alt="" loading="lazy" hidden><figcaption id="rivals-portrait-id" class="rivals-portrait-id">UNIDENTIFIED</figcaption></figure><div class="rivals-identity-copy"><span id="rivals-epithet" class="rivals-alias">A NAME TO FIND</span><h3 id="rivals-name">Not identified</h3><div class="rivals-rank"><span id="rivals-rank-pips" class="rivals-rank-pips" aria-hidden="true"><i></i><i></i><i></i><i></i></span><span id="rivals-rank">Rank unknown</span></div><p id="rivals-scars"></p></div></div>
      <div class="rivals-statusline"><span id="rivals-status" class="rivals-status"></span><span id="rivals-encounters"></span></div>
      <div class="rivals-measures">
        <div><div class="rivals-measure-title"><span>CREW GRIP</span><strong id="rivals-power-value">—</strong></div><div id="rivals-power" class="rivals-meter" role="meter" aria-label="Crew power" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><p id="rivals-power-note"></p></div>
        <div><div class="rivals-measure-title"><span>STREET INTEL</span><strong id="rivals-intel-value">0 / ${RIVAL_LIMITS.intel}</strong></div><div id="rivals-intel" class="rivals-intel" role="meter" aria-label="Street intelligence" aria-valuemin="0" aria-valuemax="${RIVAL_LIMITS.intel}" aria-valuenow="0">${Array.from({length:RIVAL_LIMITS.intel}, () => '<i></i>').join('')}</div><p id="rivals-intel-note">${RIVAL_LIMITS.operationIntel} intel locates a collection.</p></div>
      </div>
      <section class="rivals-tactic" aria-labelledby="rivals-tactic-title"><span>${sign('witness')}<b id="rivals-tactic-title">WHAT THEY REMEMBER</b></span><p id="rivals-tactic"></p></section>
      <p id="rivals-background" class="rivals-background"></p>
      <section class="rivals-memory" aria-labelledby="rivals-memory-heading"><h4 id="rivals-memory-heading">Encounter history</h4><p id="rivals-memory-empty" class="rivals-memory-empty"></p><ol id="rivals-memory-list" class="rivals-memory-list" aria-label="Recent encounters with this crew, newest first"></ol></section>
      <details id="rivals-archive" class="rivals-history"><summary>THE EMPTY CHAIRS <span id="rivals-archive-count">0</span></summary><ol id="rivals-archive-list" aria-label="Former captains"></ol></details>
    </article>
    <aside class="rivals-operation" aria-labelledby="rivals-operation-title">
      <div class="rivals-section-label"><span>COLLECTION</span><b id="rivals-operation-state">YOUR MOVE</b></div>
      <div class="rivals-operation-heading">${sign('rival-ledger')}<h3 id="rivals-operation-title">Take their books.</h3></div>
      <p id="rivals-operation-detail" class="rivals-operation-deck"></p>
      <div class="rivals-operation-place"><small id="rivals-place-kicker">COLLECTION MEETING</small><strong id="rivals-place-name"></strong><p id="rivals-place-detail"></p><span id="rivals-place-distance"></span></div>
      <button type="button" id="rivals-mark" class="rivals-primary" data-action="rival-command" aria-describedby="rivals-mark-note"><span>Mark the collection</span>${sign('right')}</button><p id="rivals-mark-note" class="rivals-action-note"></p>
      <ol id="rivals-steps" class="rivals-operation-steps" aria-label="Collection operation progress"><li><b>${sign('locate')}</b>LOCATE</li><li><b>${sign('rival-ledger')}</b>LIFT</li><li><b>${sign('incident-exit')}</b>GET CLEAR</li><li><b>${sign('itinerary')}</b>DECIDE</li></ol>
      <section id="rivals-settlement" class="rivals-settlement" aria-label="Choose what happens to the stolen ledger">
        <div class="rivals-section-label"><span>LEDGER HANDOFF</span></div><p id="rivals-choice-intro"></p>
        <div class="rivals-decision"><div class="rivals-decision-heading"><span>${sign('rival-buyer')}SELL</span><strong id="rivals-price">${money(RIVAL_LIMITS.payout)}</strong></div><p id="rivals-sell-copy"></p><button type="button" id="rivals-route-sell" data-action="rival-command"><span>Route to the buyer</span>${sign('heading')}</button><button type="button" id="rivals-sell" data-action="rival-command" aria-describedby="rivals-sell-note"><span>Sell the ledger</span>${sign('right')}</button><p id="rivals-sell-note"></p></div>
        <div class="rivals-decision"><div class="rivals-decision-heading"><span>${sign('rival-radio')}EXPOSE</span><strong>BREAK THE RACKET</strong></div><p id="rivals-expose-copy"></p><button type="button" id="rivals-route-expose" data-action="rival-command"><span>Route to the radio</span>${sign('heading')}</button><button type="button" id="rivals-expose" data-action="rival-command" aria-describedby="rivals-expose-note"><span>Expose the ledger</span>${sign('right')}</button><p id="rivals-expose-note"></p></div>
        <p id="rivals-settle-reason" class="rivals-settle-reason"></p>
      </section>
      <p id="rivals-message" class="rivals-message" role="status" aria-live="polite" aria-atomic="true" hidden></p>
      <button type="button" id="rivals-leave" class="rivals-leave" data-rivals-confirm aria-controls="rivals-confirm" aria-expanded="false"><span>Abandon this collection</span>${sign('close')}</button>
      <div id="rivals-confirm" class="rivals-confirm" hidden><p id="rivals-confirm-copy"></p><div><button type="button" id="rivals-cancel" data-action="rival-command">Abandon</button><button type="button" data-rivals-stay>Keep going</button></div></div>
    </aside>
  </div>
  <footer class="rivals-footer"><span id="rivals-footer-note"></span><span>GAME PAUSED &nbsp;/&nbsp; <kbd>ESC</kbd> BACK</span></footer>
</section>`;

/** Presentation only. Lasting changes pass through the game's action router. */
export class RivalsUI {
  readonly panel: HTMLElement;
  private readonly nodes: Record<string, HTMLElement> = {};
  private readonly roster = new Map<string, HTMLButtonElement>();
  private readonly hud = document.createElement('button');
  private readonly announcement = document.createElement('span');
  private readonly abort = new AbortController();
  private selected = '';
  private lastState: GameState | null = null;
  private memoryKey = '';
  private archiveKey = '';
  private messageKey = '';
  private announcementKey = '';
  private operationId: number | null = null;
  private renderedState: GameState | null = null;
  private renderKey = '';

  constructor(root: HTMLElement, private readonly world: WorldDefinition) {
    const panel = root.querySelector<HTMLElement>('#rivals-screen');
    if (!panel) throw new Error('Underworld Rivals needs its dossier in the game markup.');
    this.panel = panel;
    panel.querySelectorAll<HTMLElement>('[id]').forEach(node => { this.nodes[node.id] = node; });
    panel.querySelectorAll<HTMLButtonElement>('[data-rivals-select]').forEach(button => this.roster.set(button.dataset.rivalsSelect!, button));
    panel.addEventListener('click', event => {
      const element = event.target instanceof Element ? event.target : null;
      const selected = element?.closest<HTMLElement>('[data-rivals-select]');
      if (selected) {
        this.selected = selected.dataset.rivalsSelect!; this.confirm(false);
        if (this.lastState) this.render(this.lastState);
      } else if (element?.closest('[data-rivals-confirm]')) this.confirm(this.nodes['rivals-confirm'].hidden);
      else if (element?.closest('[data-rivals-stay]')) { this.confirm(false); this.nodes['rivals-leave'].focus(); }
      else if (element?.closest('#rivals-cancel')) this.confirm(false);
    }, {signal:this.abort.signal});
    this.hud.type = 'button'; this.hud.className = 'rivals-hud'; this.hud.hidden = true;
    this.hud.dataset.action = 'rivals'; this.hud.setAttribute('aria-controls', 'rivals-screen'); this.hud.setAttribute('aria-haspopup', 'dialog');
    this.hud.innerHTML = `<span id="rivals-hud-mark" aria-hidden="true"></span><span class="rivals-hud-copy"><small>UNDERWORLD RIVALS</small><strong id="rivals-hud-status"></strong></span>${sign('right')}`;
    this.nodes['rivals-hud-mark'] = this.hud.querySelector<HTMLElement>('#rivals-hud-mark')!;
    this.nodes['rivals-hud-status'] = this.hud.querySelector<HTMLElement>('#rivals-hud-status')!;
    root.querySelector('.objective-panel')?.append(this.hud);
    this.announcement.className = 'rivals-announcement'; this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite'); this.announcement.setAttribute('aria-atomic', 'true'); root.append(this.announcement);
  }

  private set(id: string, value: string): void { setText(this.nodes[id], value); }
  private confirm(open: boolean): void {
    this.nodes['rivals-confirm'].hidden = !open; this.nodes['rivals-leave'].setAttribute('aria-expanded', String(open));
    if (open) this.nodes['rivals-cancel'].focus();
  }
  private command(action: RivalAction, gangId: string, reason: string | null): void {
    const button = this.nodes[`rivals-${action}`] as HTMLButtonElement;
    button.dataset.value = `${action}:${gangId}`; button.disabled = !!reason; button.title = reason ?? '';
  }
  private status(captain: RivalCaptain, time: number): string {
    return !captain.discovered ? 'Not identified' : captain.status === 'dead' ? 'Dead · chair vacant'
      : captain.status === 'recovering' && captain.recoverUntil > time ? `Recovering · ${remaining(captain.recoverUntil, time)}` : 'Working the streets';
  }
  open(state: GameState): void {
    if (state.rivals?.operation) this.selected = state.rivals.operation.gangId;
    this.renderKey = ''; this.confirm(false); this.render(state);
  }

  render(state: GameState): void {
    this.lastState = state;
    const rivals = state.rivals;
    if (!rivals) return;
    if (!this.selected || !rivals.crews[this.selected]) this.selected = rivals.operation?.gangId
      ?? CRIME_GANGS.find(gang => rivals.crews[gang.id]?.captain.discovered)?.id ?? CRIME_GANGS[0].id;
    const key = JSON.stringify([this.selected, rivals.revision, state.time, state.player.x, state.player.z,
      state.player.health, state.player.cash, state.player.vehicleId, state.wanted.phase, state.recoveryTimer]);
    if (this.renderedState === state && this.renderKey === key) return;
    this.renderedState = state; this.renderKey = key;
    const op = rivals.operation;
    if (this.operationId !== (op?.id ?? null)) { this.operationId = op?.id ?? null; this.confirm(false); }
    const crew = rivals.crews[this.selected], captain = crew.captain, gang = crimeGang(this.selected)!;
    const known = captain.discovered, crewKnown = known || rivals.archive.some(item => item.gangId === gang.id && item.discovered);
    const index = CRIME_GANGS.findIndex(item => item.id === gang.id);
    const at = state.vehicles.find(car => car.id === state.player.vehicleId) ?? state.player;
    const identified = Object.values(rivals.crews).filter(item => item.captain.discovered).length;
    this.panel.dataset.known = String(known);
    const print = this.nodes['rivals-crew-print'] as HTMLImageElement;
    print.hidden = !known;
    if (known) {
      const source = interfaceArt('display/rivals/' + gang.id + '.webp');
      if (print.getAttribute('src') !== source) print.src = source;
    }
    this.set('rivals-known-count', `${identified} / ${CRIME_GANGS.length}`);
    for (const item of CRIME_GANGS) {
      const rival = rivals.crews[item.id]?.captain, button = this.roster.get(item.id)!;
      button.setAttribute('aria-pressed', String(this.selected === item.id)); button.dataset.known = String(!!rival?.discovered);
      setText(button.querySelector<HTMLElement>('[data-rivals-crew-name]')!, rival?.discovered ? rival.name : 'Not identified');
      setText(button.querySelector<HTMLElement>('[data-rivals-crew-status]')!, op?.gangId === item.id ? 'COLLECTION IN PLAY'
        : rival?.discovered ? this.status(rival, state.time) : 'Find them on the street');
    }
    this.set('rivals-file-number', `FILE ${String(index + 1).padStart(2, '0')} / ${gang.districts.map(districtName).slice(0, 2).join(' · ').toUpperCase()}`);
    this.set('rivals-crew-name', gang.crew.toUpperCase());
    this.set('rivals-epithet', known ? `“${captain.epithet}”` : 'A NAME TO FIND');
    this.set('rivals-name', known ? captain.name : 'Not identified');
    this.set('rivals-portrait-id', known ? `VB-${String(index + 1).padStart(2, '0')}/${String(captain.generation + 1).padStart(2, '0')}` : 'FILE SEALED');
    this.set('rivals-rank', known ? RIVAL_RANKS[captain.rank] ?? RIVAL_RANKS[0] : 'Rank unknown');
    [...this.nodes['rivals-rank-pips'].children].forEach((pip, i) => pip.classList.toggle('is-filled', known && i <= captain.rank));
    this.set('rivals-scars', known ? captain.scars.length ? captain.scars.join(' · ') : 'No recorded injuries.' : 'See who is giving the orders.');
    this.set('rivals-status', this.status(captain, state.time));
    this.set('rivals-encounters', known ? `${captain.encounters} ENCOUNTER${captain.encounters === 1 ? '' : 'S'} · ${captain.defeats} SETBACK${captain.defeats === 1 ? '' : 'S'}` : 'NO PERSONAL RECORD');
    this.set('rivals-power-value', crewKnown ? `${Math.round(crew.power)} / 100` : '—');
    const power = this.nodes['rivals-power'];
    power.setAttribute('aria-valuenow', String(crewKnown ? Math.round(crew.power) : 0));
    power.setAttribute('aria-valuetext', crewKnown ? `${Math.round(crew.power)} out of 100` : 'Not yet known');
    power.querySelector<HTMLElement>('i')!.style.width = `${crewKnown ? Math.max(0, Math.min(100, crew.power)) : 0}%`;
    this.set('rivals-power-note', crew.suppressedUntil > state.time ? `Exposed. Street activity reduced for ${remaining(crew.suppressedUntil, state.time).toLowerCase()}.`
      : crewKnown ? 'Their grip changes with what happens on the street.' : 'Meet the crew to build a picture.');
    this.set('rivals-intel-value', `${crew.intel} / ${RIVAL_LIMITS.intel}`);
    const intel = this.nodes['rivals-intel']; intel.setAttribute('aria-valuenow', String(crew.intel));
    [...intel.children].forEach((pip, i) => pip.classList.toggle('is-filled', i < crew.intel));
    this.set('rivals-intel-note', `${RIVAL_LIMITS.operationIntel} intel locates a collection. Encounters build the record.`);
    const method = known && captain.method ? RIVAL_METHODS[captain.method] : null;
    this.set('rivals-tactic-title', method?.title.toUpperCase() ?? (known ? 'WHAT THEY REMEMBER' : 'NO READ ON THEM YET'));
    this.set('rivals-tactic', method?.detail ?? (known ? captain.lastMemory : 'A crew name is not a face. Get close enough to witness their street activity.'));
    this.set('rivals-background', gang.description);
    this.renderHistory(state, gang.id);
    this.renderOperation(state, gang.id, crewKnown, at);
    this.set('rivals-footer-note', `${identified} KNOWN ${identified === 1 ? 'FACE' : 'FACES'} / ${rivals.archive.filter(item => item.discovered).length} EMPTY CHAIRS`);
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.panel.contains(focused) &&
      (focused.matches(':disabled') || focused.closest('[hidden]'))) {
      const mark = this.nodes['rivals-mark'] as HTMLButtonElement;
      (mark.hidden || mark.disabled ? this.roster.get(gang.id)! : mark).focus({preventScroll:true});
    }
  }

  private renderHistory(state: GameState, gangId: string): void {
    const rivals = state.rivals, records = rivals.history.filter(record => record.gangId === gangId).slice(-6).reverse();
    const memoryKey = JSON.stringify([gangId, records]);
    if (memoryKey !== this.memoryKey) {
      this.memoryKey = memoryKey;
      this.nodes['rivals-memory-list'].replaceChildren(...records.map(record => {
        const item = document.createElement('li'), label = document.createElement('small'), copy = document.createElement('p');
        label.textContent = recordLabels[record.kind]; copy.textContent = record.text; item.append(label, copy); return item;
      }));
    }
    this.nodes['rivals-memory-empty'].hidden = records.length > 0;
    this.set('rivals-memory-empty', 'No shared history yet. What happens next is written on the street.');
    const archive = rivals.archive.filter(item => item.gangId === gangId && item.discovered).slice().reverse();
    this.nodes['rivals-archive'].hidden = !archive.length; this.set('rivals-archive-count', String(archive.length));
    const archiveKey = JSON.stringify([gangId, archive]);
    if (archiveKey !== this.archiveKey) {
      this.archiveKey = archiveKey;
      this.nodes['rivals-archive-list'].replaceChildren(...archive.map(former => {
        const item = document.createElement('li'), title = document.createElement('strong'), status = document.createElement('span'), detail = document.createElement('p');
        title.textContent = former.name; status.textContent = `${RIVAL_RANKS[former.rank] ?? RIVAL_RANKS[0]} · DEAD · ${former.encounters} ENCOUNTERS`;
        detail.textContent = former.lastMemory; item.append(title, status, detail); return item;
      }));
    }
  }

  private renderOperation(state: GameState, selectedGang: string, crewKnown: boolean, at: Vec2): void {
    const rivals = state.rivals, op = rivals.operation, crew = rivals.crews[selectedGang];
    // Browsing another file never changes the owner or route of an active job.
    const gangId = op?.gangId ?? selectedGang, gang = crimeGang(gangId)!;
    const meet = rivalMeeting(gangId), carried = op?.phase === 'carried';
    const phase = !op ? 'YOUR MOVE' : op.phase === 'marked' ? 'MARKED' : op.phase === 'meeting' ? 'COLLECTION LIVE' : op.secured ? 'YOUR CHOICE' : 'GET CLEAR';
    this.set('rivals-operation-state', phase);
    this.set('rivals-operation-title', !op ? 'Take their books.' : carried ? op.secured ? 'Make it count.' : 'Get out with it.' : 'The collection is on.');
    this.set('rivals-operation-detail', !op ? 'Learn the crew’s routine. Find the collection. Leave with something they cannot afford to lose.'
      : carried ? op.secured ? `${gang.crew} wants the ledger back. Sell it to the buyer or put its accounts on the air.`
        : 'The ledger is in your hands. Break contact and lose the police before either handoff.'
      : `${gang.crew} is counting its take. Reach the meeting and take the ledger on foot. You choose how to get close.`);
    this.set('rivals-place-kicker', carried ? 'TWO PHYSICAL HANDOFFS' : 'COLLECTION MEETING');
    this.set('rivals-place-name', carried ? `${RIVAL_FENCE.name} / ${RIVAL_EXPOSE.name}` : op ? meet?.name ?? 'Marked collection'
      : crew.intel >= RIVAL_LIMITS.operationIntel && crewKnown ? meet?.name ?? 'Collection meeting' : 'Address not established');
    this.set('rivals-place-detail', carried ? 'The ledger leaves your hands only when you choose a handoff in person.'
      : op ? `${districtName(op.district)} · Approach from the next block. The collection assembles out of sight.`
      : `Spend ${RIVAL_LIMITS.operationIntel} intel to locate the crew’s collection. The scene waits for your approach.`);
    this.set('rivals-place-distance', op && !carried ? distanceLabel(distance(at, op.meeting))
      : carried ? `BUYER ${Math.round(distance(at, RIVAL_FENCE.at))} M / RADIO ${Math.round(distance(at, RIVAL_EXPOSE.at))} M` : '');
    this.nodes['rivals-mark'].hidden = !!op;
    const markReason = rivalActionReason(state, this.world, selectedGang, 'mark');
    this.command('mark', selectedGang, markReason);
    this.set('rivals-mark-note', op ? 'This collection stays with its original crew until you finish or abandon it.'
      : markReason ?? `Costs ${RIVAL_LIMITS.operationIntel} intel. The objective and atlas will mark the meeting.`);
    const stage = !op ? -1 : op.phase === 'marked' ? 0 : op.phase === 'meeting' ? 1 : op.secured ? 3 : 2;
    this.nodes['rivals-steps'].hidden = !op;
    [...this.nodes['rivals-steps'].children].forEach((item, i) => {
      item.classList.toggle('is-current', i === stage); item.classList.toggle('is-complete', i < stage);
      if (i === stage) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
    });
    this.set('rivals-choice-intro', carried ? 'Choose a route, then arrive on foot and out of pursuit. Routing does not commit your choice.' : 'Get the ledger out. Then choose what it is worth to you.');
    this.set('rivals-sell-copy', `${RIVAL_FENCE.name} at ${RIVAL_FENCE.place}. Get paid. Crew grip falls by 10; its street business continues.`);
    this.set('rivals-expose-copy', `${RIVAL_EXPOSE.place}. No payday. Crew grip falls by 30; street activity is sharply reduced for ${RIVAL_LIMITS.suppression / 60} minutes.`);
    const sellReason = rivalActionReason(state, this.world, gangId, 'sell'), exposeReason = rivalActionReason(state, this.world, gangId, 'expose');
    this.command('sell', gangId, sellReason); this.command('expose', gangId, exposeReason);
    this.command('route-sell', gangId, rivalActionReason(state, this.world, gangId, 'route-sell'));
    this.command('route-expose', gangId, rivalActionReason(state, this.world, gangId, 'route-expose'));
    this.nodes['rivals-route-sell'].hidden = !carried; this.nodes['rivals-route-expose'].hidden = !carried;
    this.nodes['rivals-route-sell'].setAttribute('aria-pressed', String(carried && op?.handoff === 'sell'));
    this.nodes['rivals-route-expose'].setAttribute('aria-pressed', String(carried && op?.handoff === 'expose'));
    this.set('rivals-sell-note', sellReason ?? 'You are at the buyer. This handoff sells the ledger.');
    this.set('rivals-expose-note', exposeReason ?? 'You are at the letter slot. This handoff exposes the crew.');
    this.set('rivals-settle-reason', carried ? op.secured ? 'A handoff settles the ledger once. Its outcome stays on the record.' : 'Pursuit must clear before the books can change hands.'
      : 'The choice becomes available after you take the physical ledger and get clear.');
    this.nodes['rivals-leave'].hidden = !op;
    this.command('cancel', gangId, rivalActionReason(state, this.world, gangId, 'cancel'));
    this.set('rivals-confirm-copy', carried ? 'Abandon the ledger? You lose this take. Spent intel, injuries and the crew’s memories remain.' : 'Leave this collection? Its spent intel and the crew’s memories stay on the record.');
    if (!op) this.confirm(false);
    const latest = rivals.history.at(-1), messageKey = latest ? `${latest.id}/${latest.text}` : '';
    if (messageKey !== this.messageKey) {
      this.messageKey = messageKey; this.set('rivals-message', latest?.text ?? ''); this.nodes['rivals-message'].hidden = !latest;
    }
  }

  update(state: GameState, screen: string): void {
    this.lastState = state;
    if (screen === 'rivals') this.render(state);
    const op = state.rivals?.operation;
    this.hud.hidden = !op || screen !== 'game' || state.recoveryTimer > 0 || !!state.yard || !!state.safehouse.inside || !!state.venue || !!state.lottery.vacation.trip;
    if (!op) { this.announcementKey = ''; setText(this.announcement, ''); return; }
    const phase = op.phase === 'marked' ? 'Collection marked · Open dossier' : op.phase === 'meeting' ? 'Take the ledger · Open dossier'
      : op.secured ? 'Sell or expose · Choose your handoff' : 'Ledger in hand · Lose the police';
    if (!this.hud.hidden) {
      const mark = op.phase === 'carried' && op.secured ? (op.handoff === 'sell' ? 'rival-buyer' : 'rival-radio') : 'rival-ledger';
      setSign(this.nodes['rivals-hud-mark'], mark);
    }
    this.set('rivals-hud-status', phase); this.hud.setAttribute('aria-label', `${phase}. Open Underworld Rivals.`);
    const key = `${op.id}/${op.phase}/${op.secured}`;
    if (!this.hud.hidden && key !== this.announcementKey) {
      this.announcementKey = key; setText(this.announcement, `${crimeGang(op.gangId)?.crew ?? 'Crew'} collection. ${phase}.`);
    }
  }

  dispose(): void { this.abort.abort(); this.hud.remove(); this.announcement.remove(); }
}

/** Accepted collections reveal their address; a map never reveals unknown faces. */
export function drawRivalsMap(ctx: CanvasRenderingContext2D, state: GameState, x: (n: number) => number,
  z: (n: number) => number, full: boolean, scale = 1): void {
  const op = state.rivals?.operation;
  if (!op || state.safehouse.inside || state.venue) return;
  const markers = op.phase === 'carried' ? [
    { at:RIVAL_FENCE.at, label:'SELL LEDGER', icon:'rival-buyer' as const, selected:op.handoff === 'sell' },
    { at:RIVAL_EXPOSE.at, label:'EXPOSE LEDGER', icon:'rival-radio' as const, selected:op.handoff === 'expose' },
  ] : [{ at:op.meeting, label:'CREW COLLECTION', icon:'rival-ledger' as const, selected:true }];
  for (const marker of markers) {
    const sx = x(marker.at.x), sz = z(marker.at.z);
    ctx.save(); ctx.strokeStyle = marker.selected ? '#df98ac' : '#a996a4'; ctx.fillStyle = '#28232bf0'; ctx.lineWidth = (marker.selected ? 2 : 1) * scale;
    ctx.beginPath(); ctx.rect(sx - 12 * scale, sz - 12 * scale, 24 * scale, 24 * scale); ctx.fill(); ctx.stroke();
    paintSign(ctx, marker.icon, sx, sz, 18 * scale, marker.selected ? '#f0c2d0' : '#beacb8');
    if (full) {
      ctx.font = `600 ${Math.round(9 * scale)}px monospace`; ctx.textAlign = 'left'; const width = ctx.measureText(marker.label).width;
      ctx.fillStyle = '#28232bf0'; ctx.fillRect(sx + 14 * scale, sz - 9 * scale, width + 8 * scale, 16 * scale);
      ctx.fillStyle = '#e8bdca'; ctx.fillText(marker.label, sx + 18 * scale, sz + 2 * scale);
    }
    ctx.restore();
  }
}

export function rivalsMapDescription(state: GameState): string {
  const op = state.rivals?.operation;
  return !op ? '' : op.phase === 'carried' ? ' The hand holding a banknote marks the ledger buyer. The microphone marks the public letter slot. Reach either on foot to choose the ledger’s outcome.'
    : ' The ledger marks the selected crew’s collection meeting.';
}
