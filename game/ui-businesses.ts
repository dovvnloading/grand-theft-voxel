import { BUSINESSES, businessDefinition, businessMission } from './business-content';
import type { BusinessAction, BusinessId, BusinessMission } from './business-types';
import { businessActionReason, businessIncomeRate } from './core/businesses';
import type { GameState, Objective } from './core/types';
import { CITY_DISTRICTS } from './city-content';
import { vehicleDefinition } from './vehicle-catalog';
import { WORLD } from './world';
import { menuHeading } from './ui-menu-print';
import { sign, type Sign } from './ui-art';
import './businesses.css';

const icons: Record<BusinessId, Sign> = { taxi: 'car', medical: 'clinic', recovery: 'repair', courier: 'case' };
const money = (value: number) => '$' + Math.floor(value).toLocaleString('en-US');
const clock = (value: number) => { const seconds = Math.ceil(Math.max(0, value)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
const ink = (color: number) => '#' + color.toString(16).padStart(6, '0');
const text = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };

export const businessesDialog = `<section id="businesses-screen" class="modal businesses-panel" role="dialog" aria-modal="true" aria-labelledby="businesses-title" hidden>
  ${menuHeading('bag', 'businesses-title', 'Local businesses', 'Vesper Bay / Working capital', 'Close businesses')}
  <div class="business-portfolio"><strong id="business-portfolio-summary"></strong><span id="business-portfolio-cash"></span></div>
  <p id="business-last-result" class="business-receipt" role="status" aria-live="polite" hidden></p>
  <div class="business-layout">
    <nav class="business-roster" aria-label="Choose a business">${BUSINESSES.map(business => `<button type="button" data-action="business-select" data-value="${business.id}" aria-pressed="${business.id === 'taxi'}" style="--business-color:${ink(business.color)}">
      ${sign(icons[business.id])}<span><strong>${business.name}</strong><small id="business-status-${business.id}"></small></span></button>`).join('')}</nav>
    <article id="business-detail" class="business-detail" aria-labelledby="business-name">
      <header class="business-heading"><span id="business-district"></span><h3 id="business-name"></h3><p id="business-contact"></p></header>
      <p id="business-premise" class="business-premise"></p><dl id="business-finances" class="business-finances"></dl>
      <div id="business-office-actions" class="business-office-actions"></div><p id="business-office-note" class="business-note"></p>
      <section class="business-dispatch" aria-labelledby="business-next-title">
        <div class="business-dispatch-heading"><span id="business-next-label"></span><strong id="business-next-pay"></strong></div>
        <h4 id="business-next-title"></h4><p id="business-next-brief"></p><p id="business-next-rules" class="business-rules"></p>
        <ol id="business-route-steps" class="business-route-steps"></ol><div id="business-dispatch-actions" class="business-dispatch-actions"></div>
      </section>
      <section id="business-repeat-section" class="business-repeat" aria-labelledby="business-repeat-title">
        <h4 id="business-repeat-title">Regular dispatch</h4><p id="business-repeat-brief"></p><div id="business-repeat-actions" class="business-dispatch-actions"></div>
      </section>
      <details class="business-arc" open><summary>Business development <span id="business-chapter-count"></span></summary><ol id="business-chapters" class="business-chapters"></ol></details>
      <p id="business-income-note" class="business-note"></p>
    </article>
  </div>
</section>`;

/** Presentation only. Financial and dispatch decisions are rechecked by the simulation. */
export class BusinessesView {
  selected: BusinessId = 'taxi';
  private signature = '';
  private readonly hud = document.createElement('div');
  private readonly bonus = document.createElement('strong');
  private readonly serviceTime = document.createElement('span');
  private readonly care = document.createElement('span');
  constructor(private readonly refs: Record<string, HTMLElement>) {
    this.hud.className = 'business-hud-status'; this.hud.hidden = true;
    this.hud.setAttribute('aria-label', 'Service bonus targets');
    this.hud.append(this.bonus, this.serviceTime, this.care);
    refs['objective-detail'].after(this.hud);
  }
  select(id?: string): void {
    const definition = id ? businessDefinition(id) : undefined;
    if (definition) this.selected = definition.id;
    this.signature = '';
  }
  render(state: GameState): void {
    const business = businessDefinition(this.selected)!;
    const records = state.businesses.records, record = records[business.id], active = state.businesses.active;
    const run = active?.businessId === business.id ? active : null;
    const signature = JSON.stringify([business.id, state.businesses.revision, records, active, state.businesses.lastResult,
      state.player.cash, state.player.vehicleId, state.player.x, state.player.z, state.wanted.phase, state.recoveryTimer,
      state.mission.completed, state.mission.stage, state.campaign.stage, state.story.stage, state.night.active?.id, state.rare.active?.id]);
    if (signature === this.signature) return;
    this.signature = signature;
    const focus = document.activeElement as HTMLElement | null;
    const restoreAction = focus?.closest('#businesses-screen') ? focus.dataset.action : undefined;
    const restoreValue = focus?.dataset.value;
    text(this.refs['business-portfolio-summary'], `${BUSINESSES.filter(b => records[b.id].owned).length} / ${BUSINESSES.length} businesses owned`);
    text(this.refs['business-portfolio-cash'], `Available cash ${money(state.player.cash)}`);
    const result = state.businesses.lastResult;
    this.refs['business-last-result'].hidden = !result;
    text(this.refs['business-last-result'], result ?? '');
    for (const entry of BUSINESSES) {
      const item = records[entry.id];
      const button = this.refs['businesses-screen'].querySelector<HTMLElement>(`[data-action="business-select"][data-value="${entry.id}"]`)!;
      button.setAttribute('aria-pressed', String(entry.id === business.id));
      const status = active?.businessId === entry.id ? active.suspended ? 'Shift interrupted' : 'On shift'
        : !item.owned ? `Investment ${money(entry.price)}` : item.chapter === entry.missions.length ? 'Established' : `Chapter ${item.chapter + 1} of ${entry.missions.length}`;
      text(this.refs['business-status-' + entry.id], status + (item.treasury > 0 ? ` · ${money(item.treasury)} ready` : ''));
    }
    this.refs['business-detail'].style.setProperty('--business-color', ink(business.color));
    text(this.refs['business-district'], CITY_DISTRICTS.find(district => district.id === business.districtId)?.name ?? 'Vesper Bay');
    text(this.refs['business-name'], business.name);
    text(this.refs['business-contact'], `${business.contact} · ${vehicleDefinition(business.modelId)?.name ?? 'Company vehicle'}`);
    text(this.refs['business-premise'], business.premise);
    const rate = businessIncomeRate(business, record);
    const figures: [string, string][] = [[record.owned ? 'Invested' : 'Purchase price', money(business.price)], ['Office balance', money(record.treasury)],
      ['Income / 5 minutes', rate ? money(rate) : 'Opens at chapter 3'], ['Work earned', money(record.totalEarned - record.incomeCollected)]];
    this.refs['business-finances'].replaceChildren(...figures.map(([label, amount]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = amount; row.append(dt, dd); return row;
    }));
    const office = this.refs['business-office-actions']; office.replaceChildren();
    this.addAction(office, state, business.id, 'route', state.businesses.trackedId === business.id ? 'Route to office selected' : 'Route to office');
    if (!record.owned) this.addAction(office, state, business.id, 'buy', `Purchase for ${money(business.price)}`, true);
    else this.addAction(office, state, business.id, 'collect', `Collect ${money(record.treasury)}`, record.treasury > 0);
    text(this.refs['business-office-note'], !record.owned ? 'The purchase includes the premises and a company vehicle for dispatched work. Visit the office on foot to invest.'
      : `Meet ${business.contact} at the office to take work or collect income. A company vehicle is supplied for each shift.`);
    const next = run ? businessMission(business.id, run.missionId)! : business.missions[record.chapter] ?? business.repeatable[record.repeats % business.repeatable.length];
    this.renderDispatch(next, state, business.id);
    const actions = this.refs['business-dispatch-actions']; actions.replaceChildren();
    if (run) {
      if (run.suspended) this.addAction(actions, state, business.id, 'retry', 'Retry unfinished stop', true);
      else this.addAction(actions, state, business.id, 'resume', 'Back to shift', true);
      this.addAction(actions, state, business.id, 'abandon', 'End current shift');
    } else if (record.chapter < business.missions.length) this.addAction(actions, state, business.id, 'start', `Start chapter ${record.chapter + 1}`, true);
    else this.addAction(actions, state, business.id, 'repeat', 'Take the next shift', true);
    const regular = business.repeatable[record.repeats % business.repeatable.length];
    this.refs['business-repeat-section'].hidden = !!run || record.chapter >= business.missions.length;
    text(this.refs['business-repeat-brief'], `${regular.title} · ${money(regular.payout)} + ${money(regular.bonus)} service bonus. ${record.chapter < 1 ? 'Finish the first chapter to open regular dispatch.' : 'Regular shifts rotate through three routes and leave your next chapter available.'}`);
    this.refs['business-repeat-actions'].replaceChildren();
    this.addAction(this.refs['business-repeat-actions'], state, business.id, 'repeat', 'Take a regular shift');
    text(this.refs['business-chapter-count'], `${record.chapter} / ${business.missions.length}`);
    this.refs['business-chapters'].replaceChildren(...business.missions.map((mission, index) => {
      const li = document.createElement('li'), heading = document.createElement('div'), title = document.createElement('strong'), status = document.createElement('span'), description = document.createElement('p');
      const done = index < record.chapter, current = index === record.chapter;
      li.className = done ? 'business-chapter-done' : current ? 'business-chapter-next' : '';
      title.textContent = `${index + 1}. ${mission.title}`;
      status.textContent = done ? record.chapterBonuses.includes(index) ? 'Complete + bonus' : 'Complete' : current ? 'Next chapter' : 'Later';
      description.textContent = done ? mission.completion : mission.briefing;
      heading.append(title, status); li.append(heading, description); return li;
    }));
    text(this.refs['business-income-note'], `After chapter 3, contracts earn ${money(Math.floor(business.incomePerPeriod / 2))} every five minutes of play. After chapter 5, they earn ${money(business.incomePerPeriod)}. The office holds up to ${money(business.incomeCap)}; collect it in person. Pausing or closing the game stops the income clock. Income collected: ${money(record.incomeCollected)}.`);
    if (restoreAction && !focus?.isConnected) {
      const replacement = this.refs['businesses-screen'].querySelector<HTMLButtonElement>(`[data-action="${restoreAction}"][data-value="${restoreValue}"]:not(:disabled)`)
        ?? this.refs['businesses-screen'].querySelector<HTMLButtonElement>(`[data-action="business-route"][data-value="${business.id}"]`);
      replacement?.focus({ preventScroll: true });
    }
  }

  private renderDispatch(mission: BusinessMission, state: GameState, id: BusinessId): void {
    const run = state.businesses.active?.businessId === id ? state.businesses.active : null;
    const business = businessDefinition(id)!, record = state.businesses.records[id];
    text(this.refs['business-next-label'], run ? run.suspended ? 'Interrupted shift' : run.repeat ? 'Regular shift in progress' : `Chapter ${record.chapter + 1} in progress`
      : record.chapter < business.missions.length ? `Next chapter · ${record.chapter + 1} of ${business.missions.length}` : 'Next regular shift');
    text(this.refs['business-next-pay'], `${money(mission.payout)} + ${money(mission.bonus)} bonus`);
    text(this.refs['business-next-title'], mission.title);
    text(this.refs['business-next-brief'], mission.briefing);
    text(this.refs['business-next-rules'], `Optional service bonus: finish within ${clock(mission.parSeconds)} and take no more than ${mission.cleanDamage} points of vehicle damage. The base payment remains available if you miss either target.`);
    this.refs['business-route-steps'].replaceChildren(...mission.steps.map((step, index) => {
      const li = document.createElement('li'), label = document.createElement('strong'), instruction = document.createElement('span');
      li.className = run && index < run.step ? 'business-stop-done' : run && index === run.step ? 'business-stop-current' : '';
      label.textContent = step.label;
      instruction.textContent = `${step.onFoot ? 'Park nearby and step out' : 'Use the company vehicle and stop'}${step.holdSeconds ? ` · wait ${step.holdSeconds}s` : ''} · interact to ${step.action === 'return' ? 'close the shift' : step.action === 'dropoff' ? 'drop off' : step.action}.`;
      li.append(label, instruction); return li;
    }));
  }

  private addAction(parent: HTMLElement, state: GameState, id: BusinessId, action: BusinessAction | 'route' | 'resume', label: string, primary = false): void {
    const group = document.createElement('div'), button = document.createElement('button');
    button.type = 'button'; button.dataset.action = action === 'resume' ? 'resume' : 'business-' + action; button.dataset.value = id;
    button.className = primary ? 'primary-button business-action' : 'business-action'; button.textContent = label;
    const reason = action === 'route' || action === 'resume' ? null : businessActionReason(state, WORLD, id, action);
    button.disabled = !!reason; group.append(button);
    if (reason) {
      const explanation = document.createElement('small'); explanation.id = `${parent.id}-${id}-${action}-reason`;
      explanation.textContent = reason; button.setAttribute('aria-describedby', explanation.id); group.append(explanation);
    }
    parent.append(group);
  }

  updateHud(state: GameState, objective: Objective): void {
    const id = objective.business, business = id && businessDefinition(id);
    const run = business && state.businesses.active?.businessId === business.id ? state.businesses.active : null;
    const mission = run && businessMission(run.businessId, run.missionId);
    this.hud.hidden = !mission || !run;
    if (!business) return;
    const record = state.businesses.records[business.id];
    text(this.refs['objective-id'], business.name.toUpperCase() + (run ? run.repeat ? ' / REGULAR SHIFT' : ` / CHAPTER ${record.chapter + 1}` : ' / OFFICE'));
    text(this.refs['objective-count'], run && mission ? run.suspended ? 'RETRY AVAILABLE' : `STOP ${run.step + 1} / ${mission.steps.length}` : record.owned ? 'OWNED' : money(business.price));
    this.refs['objective-count'].classList.remove('urgent', 'stroke-ready');
    if (!run || !mission) return;
    const onTime = run.elapsed <= mission.parSeconds, careful = run.damageTaken <= mission.cleanDamage;
    text(this.bonus, onTime && careful ? `Service bonus ${money(mission.bonus)}` : `Base pay ${money(mission.payout)}`);
    text(this.serviceTime, onTime ? `Target ${clock(mission.parSeconds - run.elapsed)}` : 'Time bonus missed');
    text(this.care, careful ? `Damage ${Math.ceil(run.damageTaken)} / ${mission.cleanDamage}` : 'Care bonus missed');
    this.hud.classList.toggle('business-bonus-missed', !onTime || !careful);
  }
  dispose(): void { this.hud.remove(); }
}
