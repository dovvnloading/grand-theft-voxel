import { CRIME_GANGS, crimeGang } from './city-crime-content';
import { CITY_DISTRICTS, districtAt } from './city-content';
import { openFileActionReason, openFileView } from './core/open-file';
import { OPEN_FILE, OPEN_FILE_DEAL, OPEN_FILE_KIND_LABELS, OPEN_FILE_OUTCOMES, openFileInvestigator, openFileNumber } from './open-file';
import type { OpenFileAction, OpenFileCase, OpenFileRecord, OpenFileView } from './open-file-types';
import { suspectDescriptionLabel } from './police-identification';
import type { GameState, Vec2, WorldDefinition } from './core/types';
import { crewSigns, sign, type Sign } from './ui-art';
import { worldClock } from './world-clock';
import './open-file.css';

const setText = (node: HTMLElement, value: string): void => { if (node.textContent !== value) node.textContent = value; };
const districtName = (id: string): string => CITY_DISTRICTS.find(district => district.id === id)?.name ?? 'Vesper Bay';
const pointDistance = (a: Vec2, b: Vec2): number => Math.hypot(a.x - b.x, a.z - b.z);
const minutes = (seconds: number): string => `${Math.floor(Math.max(0, Math.ceil(seconds)) / 60)}:${String(Math.max(0, Math.ceil(seconds)) % 60).padStart(2, '0')}`;
const distanceLabel = (value: number): string => value < 4 ? 'AT THE ADDRESS' : value < 1000 ? `${Math.round(value)} M AWAY` : `${(value / 1000).toFixed(1)} KM AWAY`;
const cityTime = (value: number): string => worldClock(value).label;
const leadName = (id: string): string => id === 'kian' ? 'Kian' : 'Mara';

export const openFileDialog = `<section id="open-file-screen" class="modal open-file-panel" role="dialog" aria-modal="true" aria-labelledby="open-file-title" hidden>
  <header class="open-file-mast">
    <div class="open-file-imprint"><span>${sign('case-file')} VESPER BAY / MUNICIPAL INVESTIGATIONS</span><button type="button" class="open-file-close" data-action="close" aria-label="Close Open File">${sign('close')}<span>Close</span></button></div>
    <div class="open-file-heading"><h2 id="open-file-title">Open file</h2><p>You lost the tail.<br>The report stayed on somebody’s desk.</p></div>
  </header>
  <div class="open-file-body" data-scroll-panel tabindex="0" aria-label="Investigation, recorded evidence and your options">
    <section id="of-empty" class="open-file-empty" aria-labelledby="of-empty-title">
      <div class="open-file-empty-art" aria-hidden="true">${sign('case-closed')}</div>
      <div><span class="open-file-kicker">THE DESK IS CLEAR</span><h3 id="of-empty-title">A little breathing room.</h3>
        <p id="of-empty-copy">There is no open investigation. A serious street crime can leave a file after a witness reaches a phone or an officer sees what happened. Losing the pursuit ends the chase; the report can remain.</p>
        <p class="open-file-empty-note">Keep driving. If a file opens, its evidence, investigator and your options will be here.</p></div>
    </section>
    <div id="of-workspace" class="open-file-workspace" hidden>
      <article class="open-file-dossier" aria-labelledby="of-case-title">
        <div class="open-file-section-heading"><span>FIELD COPY / CURRENT INVESTIGATION</span><strong id="of-number"></strong></div>
        <div class="open-file-case-heading"><div><span id="of-case-kicker" class="open-file-kicker"></span><h3 id="of-case-title"></h3><p id="of-case-place" class="open-file-case-place"></p></div><div class="open-file-seal" aria-hidden="true">${sign('case-file')}<span>ON RECORD</span></div></div>
        <div class="open-file-status"><strong id="of-phase"></strong><span id="of-followup"></span></div>
        <div class="open-file-investigator"><span class="open-file-investigator-mark" aria-hidden="true">${sign('case-investigator')}</span><div><small id="of-investigator-desk"></small><strong id="of-investigator-name"></strong><p id="of-investigator-motto"></p></div></div>
        <section class="open-file-observed" aria-labelledby="of-observed-title"><h4 id="of-observed-title" class="open-file-subheading">${sign('case-recognition')} What they can identify</h4><ul id="of-known" class="open-file-known" aria-label="People and vehicles actually on record"></ul><p id="of-known-note" class="open-file-observed-note"></p></section>
        <section class="open-file-evidence" aria-labelledby="of-evidence-title"><div class="open-file-evidence-heading"><h4 id="of-evidence-title" class="open-file-subheading">${sign('case-carbon')} How it reached the desk</h4><span id="of-evidence-count"></span></div><ol id="of-evidence" class="open-file-timeline" aria-label="Recent received reports, oldest first"></ol></section>
      </article>
      <aside class="open-file-options" aria-labelledby="of-options-title">
        <div class="open-file-section-heading"><span id="of-options-title">YOUR NEXT MOVE</span></div>
        <p class="open-file-options-intro">The city is still yours to move through. Leave the file alone, follow its paper trail, or give the detective another name.</p>
        <section class="open-file-choice" aria-labelledby="of-quiet-title"><div class="open-file-choice-head">${sign('case-dormant', 'open-file-choice-mark')}<h4 id="of-quiet-title">Let it go cold.</h4></div><p class="open-file-choice-copy">Keep out of fresh trouble. Use a vehicle they have not linked to the case. The follow-up runs out of quiet street time.</p>
          <div class="open-file-clock"><strong id="of-clock"></strong><span id="of-clock-label">QUIET FREE ROAM REMAINING</span></div><div id="of-clock-meter" class="open-file-meter" role="progressbar" aria-label="Progress toward the investigation going cold" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><p id="of-clock-note" class="open-file-clock-note"></p>
        </section>
        <section class="open-file-choice" aria-labelledby="of-trace-title"><div class="open-file-choice-head">${sign('case-transfer', 'open-file-choice-mark')}<h4 id="of-trace-title">Follow the paper.</h4></div><p id="of-trace-copy" class="open-file-choice-copy">Trace the unmarked evidence car. Keep it in sight, reach the field copy at its handoff, then get clear with it.</p>
          <div id="of-field" class="open-file-field" hidden><small id="of-field-kicker"></small><strong id="of-field-title"></strong><p id="of-field-detail"></p></div>
          <ol id="of-steps" class="open-file-steps" aria-label="Evidence transfer progress" hidden><li>${sign('case-carbon')}TRACE</li><li>${sign('case-transfer')}TAIL</li><li>${sign('case-packet')}TAKE</li><li>${sign('incident-exit')}ESCAPE</li></ol>
          <button type="button" id="of-trace" class="open-file-button is-primary" data-action="open-file-command" data-value="trace" aria-describedby="of-trace-note"><span>Trace the transfer</span>${sign('case-transfer')}</button><p id="of-trace-note" class="open-file-action-note"></p>
          <button type="button" id="of-cancel" class="open-file-button is-subtle" data-action="open-file-command" data-value="cancel" aria-describedby="of-cancel-note" hidden><span>Leave this transfer</span>${sign('case-withdrawn')}</button><p id="of-cancel-note" class="open-file-action-note" hidden>The transfer ends. The investigation stays on file.</p>
        </section>
        <section class="open-file-choice" aria-labelledby="of-deal-title"><div class="open-file-choice-head">${sign('case-liaison', 'open-file-choice-mark')}<h4 id="of-deal-title">Give them a name.</h4></div><p id="of-deal-copy" class="open-file-choice-copy">Meet the investigator’s liaison at the Archive steps. Trade intelligence you earned about a street crew for the closure of your own file. The crew will remember.</p>
          <button type="button" id="of-route-deal" class="open-file-button" data-action="open-file-command" data-value="route-deal" aria-describedby="of-route-note" aria-pressed="false"><span>Route to the liaison</span>${sign('case-liaison')}</button><p id="of-route-note" class="open-file-action-note"></p>
          <span id="of-crew-label" class="open-file-crew-label">WHOSE NAME GOES ON THE RECORD?</span><div class="open-file-crew-list" role="group" aria-labelledby="of-crew-label">${CRIME_GANGS.map(gang => `<button type="button" class="open-file-crew" data-of-crew="${gang.id}" aria-pressed="false" aria-controls="of-deal-review" hidden>${sign(crewSigns[gang.id] ?? 'rival-ledger')}<span><strong>${gang.crew}</strong><small data-of-crew-person></small></span><b data-of-crew-intel></b></button>`).join('')}</div>
          <p id="of-crew-empty" class="open-file-crew-empty">You have no identified crew to trade. Learn who is giving the orders in street encounters; their dossier keeps your intelligence.</p>
          <div id="of-deal-review"><button type="button" id="of-review" class="open-file-button" data-of-review aria-controls="of-confirm" aria-expanded="false" aria-describedby="of-inform-note"><span>Review the deal</span>${sign('case-carbon')}</button><p id="of-inform-note" class="open-file-action-note"></p></div>
          <section id="of-confirm" class="open-file-confirm" aria-label="Confirm intelligence handoff" hidden><strong>A NAME YOU CANNOT TAKE BACK.</strong><p id="of-confirm-copy"></p><p id="of-confirm-consequence" class="open-file-confirm-note"></p><div><button type="button" id="of-inform" class="open-file-button is-primary" data-action="open-file-command" aria-describedby="of-confirm-copy of-confirm-consequence"><span>Hand over the intelligence</span>${sign('case-testimony')}</button><button type="button" id="of-keep" class="open-file-button" data-of-keep><span>Keep their name to yourself</span>${sign('close')}</button></div></section>
        </section>
        <p id="of-feedback" class="open-file-feedback" role="status" aria-live="polite" aria-atomic="true" hidden></p>
      </aside>
    </div>
    <section class="open-file-archive" aria-labelledby="of-archive-title"><div class="open-file-archive-heading"><h3 id="of-archive-title">${sign('case-archive')} The record remains.</h3><span id="of-archive-count">NO CLOSED FILES</span></div><ol id="of-history" class="open-file-history" aria-label="Closed investigations, newest first"></ol><p id="of-history-empty" class="open-file-history-empty">Closed investigations stay here. How you got your breathing room becomes part of the city’s history.</p></section>
  </div>
  <footer class="open-file-footer"><span id="of-footer-note" hidden></span><span>GAME PAUSED / <kbd>ESC</kbd> BACK</span></footer>
</section>`;

/** The file presents received evidence. Only the core action router changes it. */
export class OpenFileUI {
  readonly panel: HTMLElement;
  private readonly nodes: Record<string, HTMLElement> = {};
  private readonly crews = new Map<string, HTMLButtonElement>();
  private readonly hud = document.createElement('button');
  private readonly warning = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly abort = new AbortController();
  // The wanted panel caps itself at 115px below 700px. Give a recognition
  // warning the wider interaction column instead of that compact star slot.
  private readonly compact = window.matchMedia('(max-width: 700px), (max-height: 500px)');
  private readonly wanted: HTMLElement | null;
  private readonly bottom: HTMLElement | null;
  private selectedGang = '';
  private lastState: GameState | null = null;
  private caseId: number | null = null;
  private confirmCase: number | null = null;
  private confirmGang = '';
  private evidenceKey = '';
  private knownKey = '';
  private historyKey = '';
  private announcementKey = '';
  private recognitionAnnounced = false;
  private renderedState: GameState | null = null;
  private renderKey = '';

  constructor(root: HTMLElement, private readonly world: WorldDefinition) {
    const panel = root.querySelector<HTMLElement>('#open-file-screen');
    if (!panel) throw new Error('OPEN FILE needs its dossier in the game markup.');
    this.panel = panel;
    panel.querySelectorAll<HTMLElement>('[id]').forEach(node => { this.nodes[node.id] = node; });
    panel.querySelectorAll<HTMLButtonElement>('[data-of-crew]').forEach(button => this.crews.set(button.dataset.ofCrew!, button));
    panel.addEventListener('click', event => {
      const target = event.target instanceof Element ? event.target : null;
      const crew = target?.closest<HTMLElement>('[data-of-crew]');
      if (crew) {
        this.selectedGang = crew.dataset.ofCrew!;
        this.confirm(false);
        if (this.lastState) this.render(this.lastState);
      } else if (target?.closest('[data-of-review]')) this.confirm(this.nodes['of-confirm'].hidden);
      else if (target?.closest('[data-of-keep]')) { this.confirm(false); this.nodes['of-review'].focus({ preventScroll: true }); }
      else if (target?.closest('#of-inform')) this.confirm(false);
    }, { signal: this.abort.signal });

    this.hud.type = 'button'; this.hud.className = 'open-file-hud'; this.hud.hidden = true;
    this.hud.dataset.action = 'open-file'; this.hud.setAttribute('aria-controls', 'open-file-screen'); this.hud.setAttribute('aria-haspopup', 'dialog');
    this.hud.innerHTML = `${sign('case-file')}<span><small>OPEN FILE</small><strong id="of-hud-status"></strong></span>${sign('right')}`;
    this.nodes['of-hud-status'] = this.hud.querySelector<HTMLElement>('#of-hud-status')!;
    root.querySelector('.objective-panel')?.append(this.hud);

    this.warning.className = 'open-file-warning'; this.warning.hidden = true;
    this.warning.setAttribute('aria-label', 'Investigation recognition');
    this.warning.innerHTML = `<strong>${sign('case-recognition')}<span id="of-warning-title">CASE RECOGNITION</span></strong><div id="of-warning-meter" class="open-file-warning-meter" role="progressbar" aria-label="Recognition of an open-case suspect" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div><p id="of-warning-copy"></p>`;
    this.warning.querySelectorAll<HTMLElement>('[id]').forEach(node => { this.nodes[node.id] = node; });
    this.wanted = root.querySelector('#wanted'); this.bottom = root.querySelector('.bottom-center');
    this.placeWarning();
    this.compact.addEventListener('change', () => this.placeWarning(), { signal: this.abort.signal });

    this.announcement.className = 'open-file-announcement'; this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite'); this.announcement.setAttribute('aria-atomic', 'true');
    root.append(this.announcement);
  }

  private set(id: string, value: string): void { setText(this.nodes[id], value); }
  private placeWarning(): void {
    if (this.compact.matches && this.bottom) this.bottom.prepend(this.warning);
    else this.wanted?.append(this.warning);
  }
  private confirm(open: boolean): void {
    const active = this.lastState?.openFile?.active;
    if (open && (!active || !this.selectedGang || !this.lastState ||
      openFileActionReason(this.lastState, this.world, 'inform', this.selectedGang))) return;
    this.nodes['of-confirm'].hidden = !open;
    this.nodes['of-review'].setAttribute('aria-expanded', String(open));
    this.confirmCase = open ? active!.id : null;
    this.confirmGang = open ? this.selectedGang : '';
    if (open) this.nodes['of-keep'].focus({ preventScroll: true });
  }
  private command(id: string, action: OpenFileAction, state: GameState, gangId?: string): string | null {
    const reason = openFileActionReason(state, this.world, action, gangId);
    const button = this.nodes[id] as HTMLButtonElement;
    button.dataset.value = action + (gangId ? `:${gangId}` : '');
    button.disabled = !!reason; button.title = reason ?? '';
    return reason;
  }
  private meter(id: string, percent: number, valueText?: string): void {
    const bounded = Math.max(0, Math.min(100, percent)), node = this.nodes[id];
    node.querySelector<HTMLElement>('i')!.style.transform = `scaleX(${bounded / 100})`;
    node.setAttribute('aria-valuenow', String(Math.round(bounded)));
    if (valueText) node.setAttribute('aria-valuetext', valueText);
  }

  open(state: GameState): void {
    this.lastState = state; this.confirm(false); this.nodes['of-feedback'].hidden = true;
    this.renderKey = '';
    this.render(state);
  }

  render(state: GameState): void {
    this.lastState = state;
    const key = JSON.stringify([this.selectedGang, state.openFile?.revision, state.rivals?.revision,
      state.time, state.player.x, state.player.z, state.player.vehicleId, state.player.health,
      state.protagonists.active, state.wanted.phase, state.recoveryTimer]);
    if (this.renderedState === state && this.renderKey === key) return;
    this.renderedState = state; this.renderKey = key;
    const view = openFileView(state), active = view.active;
    if (this.caseId !== (active?.id ?? null)) {
      this.caseId = active?.id ?? null; this.confirm(false); this.nodes['of-feedback'].hidden = true;
    }
    this.nodes['of-empty'].hidden = !!active; this.nodes['of-workspace'].hidden = !active;
    this.renderHistory(view.archive);
    this.nodes['of-footer-note'].hidden = !active;
    this.set('of-footer-note', active ? `${openFileNumber(active.id)} / ${active.receiptSerial} RECEIVED ${active.receiptSerial === 1 ? 'REPORT' : 'REPORTS'}`
      : '');
    if (!active) {
      this.set('of-empty-copy', view.archive.length
        ? 'There is no open investigation. The city has recorded how the last one ended. New trouble can leave a new file, but the old case cannot keep chasing you.'
        : 'There is no open investigation. A serious street crime can leave a file after a witness reaches a phone or an officer sees what happened. Losing the pursuit ends the chase; the report can remain.');
      this.recoverFocus(); return;
    }
    const first = active.receipts[0], investigator = view.investigator;
    this.panel.dataset.phase = view.phase;
    this.set('of-number', openFileNumber(active.id));
    this.set('of-case-kicker', `OPENED ${cityTime(active.openedAt)} / CITY TIME`);
    this.set('of-case-title', first ? OPEN_FILE_KIND_LABELS[first.kind] : 'An unfinished enquiry');
    this.set('of-case-place', `${districtName(active.district)} · The report’s original location`);
    this.set('of-phase', active.phase === 'pending' ? 'Pursuit still active' : view.operation ? 'Field copy in motion' : 'Investigation open');
    this.set('of-followup', active.renewed ? 'Follow-up already used' : 'One warned follow-up possible');
    this.set('of-investigator-desk', investigator?.title.toUpperCase() ?? 'MUNICIPAL INVESTIGATIONS');
    this.set('of-investigator-name', investigator?.name ?? 'Investigator assigned');
    this.set('of-investigator-motto', investigator ? `“${investigator.motto}”` : 'The desk keeps the report.');
    this.renderKnown(state, active);
    this.renderEvidence(active);
    this.renderOptions(state, view);
    this.recoverFocus();
  }

  private renderKnown(state: GameState, active: OpenFileCase): void {
    const key = JSON.stringify([active.people, active.vehicles, state.player.vehicleId, state.protagonists.active]);
    if (key === this.knownKey) return;
    this.knownKey = key;
    const rows: HTMLElement[] = [];
    for (const person of active.people) rows.push(this.knownRow('case-person', `${leadName(person)} · observed on foot`,
      person === state.protagonists.active ? 'Your current lead is personally identified.' : 'This person was seen. The other lead is not identified by association.'));
    for (const car of active.vehicles) rows.push(this.knownRow('case-plate', suspectDescriptionLabel(car),
      car.vehicleId === state.player.vehicleId ? 'You are driving this recorded vehicle.' : 'This exact vehicle is linked to the file.'));
    if (!rows.length) rows.push(this.knownRow('case-file', 'No confirmed identity', 'The report has no retained personal or vehicle description.'));
    this.nodes['of-known'].replaceChildren(...rows);
    this.set('of-known-note', active.people.length === 0
      ? 'Driver not identified. A vehicle report does not put an unseen person’s name on the file.'
      : 'Only observed people and vehicles appear here. A hidden vehicle change can leave a new car unlinked.');
  }
  private knownRow(icon: Sign, title: string, detail: string): HTMLElement {
    const item = document.createElement('li'), copy = document.createElement('div'), strong = document.createElement('strong'), small = document.createElement('small');
    item.innerHTML = sign(icon); strong.textContent = title; small.textContent = detail; copy.append(strong, small); item.append(copy);
    return item;
  }
  private renderEvidence(active: OpenFileCase): void {
    const key = JSON.stringify([active.id, active.receipts]);
    this.set('of-evidence-count', active.receiptSerial > active.receipts.length
      ? `LATEST ${active.receipts.length} OF ${active.receiptSerial}` : `${active.receipts.length} ${active.receipts.length === 1 ? 'REPORT' : 'REPORTS'}`);
    if (key === this.evidenceKey) return;
    this.evidenceKey = key;
    this.nodes['of-evidence'].replaceChildren(...active.receipts.map(receipt => {
      const item = document.createElement('li'), stamp = document.createElement('small'), title = document.createElement('strong'), detail = document.createElement('p');
      const observation = receipt.observation, place = districtAt(observation.at.x, observation.at.z);
      stamp.textContent = `${receipt.source === 'witness' ? 'WITNESS REPORT' : 'POLICE OBSERVATION'} / ${cityTime(observation.observedAt)} CITY TIME`;
      title.textContent = OPEN_FILE_KIND_LABELS[receipt.kind];
      detail.textContent = `${suspectDescriptionLabel(observation.subject)}. ${place?.name ?? 'Vesper Bay'}; the location and description belong to this sighting.`;
      item.innerHTML = sign(receipt.source === 'witness' ? 'case-witness' : 'case-investigator');
      item.append(stamp, title, detail); return item;
    }));
  }

  private renderOptions(state: GameState, view: OpenFileView): void {
    const active = view.active!, operation = view.operation;
    this.set('of-clock', minutes(view.quietRemaining));
    this.set('of-clock-label', active.phase === 'pending' ? 'BEGINS AFTER THE CHASE' : 'QUIET FREE ROAM REMAINING');
    this.meter('of-clock-meter', (1 - view.quietRemaining / OPEN_FILE.quietSeconds) * 100,
      `${minutes(view.quietRemaining)} of quiet free roam remaining`);
    this.set('of-clock-note', active.phase === 'pending'
      ? 'Clear the current pursuit first. Missions, other activities and menus do not run this clock.'
      : 'Pursuits, activities and menus pause this clock. Fresh reported serious crime restarts the quiet time.');
    this.set('of-trace-copy', operation ? view.detail
      : 'Trace the unmarked evidence car. Keep it in sight, reach the field copy at its handoff, then get clear with it.');
    this.nodes['of-field'].hidden = !operation; this.nodes['of-steps'].hidden = !operation;
    this.nodes['of-trace'].hidden = !!operation;
    const traceReason = this.command('of-trace', 'trace', state);
    this.set('of-trace-note', operation ? 'The marked transfer is an opportunity. Leaving it keeps your investigation open.'
      : traceReason ?? 'Marks the starting address. The transfer uses real roads; its destination is learned by following it.');
    this.nodes['of-cancel'].hidden = !operation; this.nodes['of-cancel-note'].hidden = !operation;
    this.command('of-cancel', 'cancel', state);
    if (operation) {
      const stage = { marked: 0, tailing: 1, handoff: 2, carried: 3 }[operation.phase];
      [...this.nodes['of-steps'].children].forEach((item, index) => {
        item.classList.toggle('is-current', index === stage); item.classList.toggle('is-complete', index < stage);
        if (index === stage) item.setAttribute('aria-current', 'step'); else item.removeAttribute('aria-current');
      });
      this.set('of-field-kicker', operation.phase === 'marked' ? 'TRANSFER TRACED' : operation.phase === 'tailing' ? 'KEEP THE CAR IN SIGHT'
        : operation.phase === 'handoff' ? 'FIELD COPY AT THE CURB' : 'FIELD COPY CARRIED');
      this.set('of-field-title', view.title);
      const at = state.vehicles.find(car => car.id === state.player.vehicleId) ?? state.player;
      this.set('of-field-detail', view.target ? `${distanceLabel(pointDistance(at, view.target))}. ${view.detail}` : view.detail);
    }

    const routeReason = this.command('of-route-deal', 'route-deal', state);
    this.nodes['of-route-deal'].setAttribute('aria-pressed', String(state.openFile?.tracked === 'deal'));
    this.set('of-route-note', routeReason ?? `${OPEN_FILE_DEAL.place}. Arrive on foot and out of pursuit. Choosing a route does not give anyone up.`);
    const known = CRIME_GANGS.filter(gang => state.rivals?.crews[gang.id]?.captain.discovered);
    if (!known.some(gang => gang.id === this.selectedGang)) this.selectedGang =
      known.find(gang => state.rivals.crews[gang.id].intel >= OPEN_FILE.informIntel)?.id ?? known[0]?.id ?? '';
    this.nodes['of-crew-empty'].hidden = known.length > 0;
    this.nodes['of-crew-label'].hidden = known.length === 0;
    for (const gang of CRIME_GANGS) {
      const button = this.crews.get(gang.id)!, crew = state.rivals?.crews[gang.id], identified = !!crew?.captain.discovered;
      button.hidden = !identified;
      button.setAttribute('aria-pressed', String(gang.id === this.selectedGang));
      if (!identified) continue;
      setText(button.querySelector<HTMLElement>('[data-of-crew-person]')!, `${crew.captain.name} · ${crew.intel >= OPEN_FILE.informIntel ? 'Enough intelligence to make a deal' : 'More street intelligence needed'}`);
      setText(button.querySelector<HTMLElement>('[data-of-crew-intel]')!, `${crew.intel} / ${OPEN_FILE.informIntel}`);
      button.setAttribute('aria-label', `${gang.crew}. ${crew.captain.name}. ${crew.intel} intelligence held; ${OPEN_FILE.informIntel} required.`);
    }
    const informReason = this.command('of-inform', 'inform', state, this.selectedGang || undefined);
    const review = this.nodes['of-review'] as HTMLButtonElement;
    review.disabled = !!informReason || !this.selectedGang; review.title = informReason ?? '';
    this.set('of-inform-note', !this.selectedGang ? `Identify a crew and earn ${OPEN_FILE.informIntel} intelligence through its street encounters.`
      : informReason ?? `You can make the deal here. Review the exact cost before handing over ${OPEN_FILE.informIntel} intelligence.`);
    const gang = crimeGang(this.selectedGang);
    const selectedCrew = this.selectedGang ? state.rivals.crews[this.selectedGang] : undefined;
    const powerChange = selectedCrew ? Math.min(OPEN_FILE.informPower, selectedCrew.power) : OPEN_FILE.informPower;
    const grudgeChange = selectedCrew ? Math.min(OPEN_FILE.informGrudge, 100 - selectedCrew.captain.grudge) : OPEN_FILE.informGrudge;
    this.set('of-confirm-copy', gang
      ? `Give the liaison ${OPEN_FILE.informIntel} intelligence about ${gang.crew} for ${view.investigator?.name ?? 'the investigator'}? Your current file closes. Their crew loses ${powerChange} power, and its street activity is suppressed for at least ${OPEN_FILE.informSuppression / 60} minutes of played time.`
      : 'Choose a known crew before reviewing a deal.');
    this.set('of-confirm-consequence', gang
      ? `Their grudge rises by ${grudgeChange}. The intelligence is spent and the betrayal stays in both records. There is no cash payment.` : '');
    if (this.confirmCase !== null && (this.confirmCase !== active.id || this.confirmGang !== this.selectedGang || !!informReason)) this.confirm(false);
  }

  private renderHistory(archive: readonly OpenFileRecord[]): void {
    const key = JSON.stringify(archive);
    this.set('of-archive-count', archive.length ? `${archive.length} CLOSED ${archive.length === 1 ? 'FILE' : 'FILES'}` : 'NO CLOSED FILES');
    this.nodes['of-history-empty'].hidden = archive.length > 0;
    if (key === this.historyKey) return;
    this.historyKey = key;
    this.nodes['of-history'].replaceChildren(...[...archive].reverse().map(record => {
      const item = document.createElement('li'), heading = document.createElement('div'), title = document.createElement('small'), stamp = document.createElement('span'), copy = document.createElement('p');
      const outcome = OPEN_FILE_OUTCOMES[record.outcome], gang = record.gangId ? crimeGang(record.gangId) : undefined;
      title.textContent = outcome.title.toUpperCase();
      stamp.textContent = `${openFileNumber(record.id)} / ${cityTime(record.closedAt)}`;
      const investigator = openFileInvestigator(record.investigator)?.name ?? 'The investigator';
      copy.textContent = `${districtName(record.district)}. ${record.outcome === 'informed' && gang
        ? `${investigator} took your intelligence on ${gang.crew}. Your file closed; their crew remembers who supplied the name.` : outcome.detail}`;
      title.insertAdjacentHTML('afterbegin', sign(record.outcome === 'cold' ? 'case-hourglass' : record.outcome === 'informed' ? 'case-testimony' : record.outcome === 'intercepted' ? 'case-packet' : 'case-closed'));
      heading.append(title, stamp); item.append(heading, copy); return item;
    }));
  }

  private recoverFocus(): void {
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && this.panel.contains(focused) && (focused.matches(':disabled') || focused.closest('[hidden]')))
      this.panel.querySelector<HTMLButtonElement>('.open-file-close')?.focus({ preventScroll: true });
  }

  feedback(text: string): void {
    this.set('of-feedback', text); this.nodes['of-feedback'].hidden = !text;
  }

  update(state: GameState, screen: string): void {
    this.lastState = state;
    if (screen === 'open-file') this.render(state);
    const view = openFileView(state), active = view.active;
    const playing = screen === 'game' && state.recoveryTimer <= 0 && state.player.health > 0 && !state.yard
      && !state.safehouse.inside && !state.venue && !state.lottery.vacation.trip;
    this.hud.hidden = !playing || !active;
    this.warning.hidden = !playing || !active || view.recognition <= 0;
    if (!active) {
      this.announcementKey = ''; this.recognitionAnnounced = false; setText(this.announcement, ''); return;
    }
    const status = active.phase === 'pending' ? 'A report will remain after this chase'
      : view.operation ? view.title : `${minutes(view.quietRemaining)} quiet street time · View case`;
    this.set('of-hud-status', status);
    this.hud.setAttribute('aria-label', `${openFileNumber(active.id)}. ${status}. Open investigation dossier.`);
    const key = `${active.id}/${active.phase}/${view.operation?.phase ?? 'none'}/${active.renewed}`;
    if (!this.hud.hidden && key !== this.announcementKey) {
      this.announcementKey = key;
      setText(this.announcement, `Open file. ${status}. ${active.renewed ? 'This file has used its follow-up.' : ''}`);
    }
    if (!this.warning.hidden) {
      this.set('of-warning-title', `CASE RECOGNITION · ${Math.round(view.recognition * 100)}%`);
      this.set('of-warning-copy', view.warning || 'A real observer is matching you to the file. Break their line of sight.');
      this.meter('of-warning-meter', view.recognition * 100);
      if (!this.recognitionAnnounced) {
        this.recognitionAnnounced = true;
        setText(this.announcement, view.warning || 'Case recognition. An observer is matching you to an open investigation. Break line of sight.');
      }
    } else this.recognitionAnnounced = false;
  }

  dispose(): void {
    this.abort.abort(); this.hud.remove(); this.warning.remove(); this.announcement.remove();
  }
}
