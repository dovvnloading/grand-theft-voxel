import { BUSINESSES, businessDefinition, businessMission } from './business-content';
import type { BusinessAction, BusinessId, BusinessMission } from './business-types';
import { BUSINESS_INCOME_PERIOD, businessActionReason, businessIncomeRate } from './core/businesses';
import type { GameState, Objective } from './core/types';
import { cityCanStart } from './core/city-life';
import { CITY_DISTRICTS } from './city-content';
import { gridSupplyAt } from './power-grid';
import { vehicleDefinition } from './vehicle-catalog';
import { WORLD } from './world';
import { menuHeading } from './ui-menu-print';
import { sign, type Sign } from './ui-art';

const icons: Record<BusinessId, Sign> = { taxi: 'taxi', medical: 'medic', recovery: 'tow', courier: 'parcel' };
const money = (value: number) => '$' + Math.floor(value).toLocaleString('en-US');
const clock = (value: number) => { const seconds = Math.ceil(Math.max(0, value)); return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`; };
const precision = (value: number) => (Math.ceil(Math.max(0, value) * 10) / 10).toFixed(1).replace(/\.0$/, '');
const text = (element: HTMLElement, value: string) => { if (element.textContent !== value) element.textContent = value; };

export const businessesDialog = `<section id="businesses-screen" class="modal businesses-panel" role="dialog" aria-modal="true" aria-labelledby="businesses-title" hidden>
  ${menuHeading('dispatch', 'businesses-title', 'Local businesses', 'Vesper Bay / Working capital', 'Close businesses')}
  <div class="business-portfolio"><strong id="business-portfolio-summary"></strong><span id="business-portfolio-cash"></span></div>
  <p id="business-last-result" class="business-receipt" role="status" aria-live="polite" hidden></p>
  <div class="business-layout">
    <nav class="business-roster" aria-label="Choose a business">${BUSINESSES.map(business => `<button type="button" data-action="business-select" data-value="${business.id}" aria-pressed="${business.id === 'taxi'}">
      ${sign(icons[business.id])}<span><strong>${business.name}</strong><small id="business-status-${business.id}"></small></span></button>`).join('')}</nav>
    <article id="business-detail" class="business-detail" aria-labelledby="business-name">
      <header class="business-heading"><span id="business-district"></span><h3 id="business-name"></h3><p id="business-contact"></p></header>
      <p id="business-premise" class="business-premise"></p><dl id="business-finances" class="business-finances"></dl>
      <div class="business-treasury"><div><label for="business-treasury-progress">Office safe</label><strong id="business-treasury-status"></strong></div><progress id="business-treasury-progress" value="0" max="1"></progress><p id="business-treasury-note"></p></div>
      <div id="business-office-actions" class="business-office-actions"></div><p id="business-office-note" class="business-note"></p>
      <section class="business-dispatch" aria-labelledby="business-next-title">
        <div class="business-dispatch-heading"><span id="business-next-label"></span><strong id="business-next-pay"></strong></div>
        <h4 id="business-next-title"></h4><p id="business-next-brief"></p><p id="business-next-rules" class="business-rules"></p>
        <div id="business-current-stop" class="business-current-stop" hidden></div>
        <div id="business-service-targets" class="business-service-targets" hidden></div>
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
  private readonly manifest = document.createElement('span');
  constructor(private readonly refs: Record<string, HTMLElement>) {
    this.hud.className = 'business-hud-status'; this.hud.hidden = true;
    this.hud.setAttribute('aria-label', 'Shift progress and service targets');
    this.manifest.className = 'business-hud-manifest';
    this.hud.append(this.bonus, this.serviceTime, this.care, this.manifest);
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
    const supply = gridSupplyAt(state, business.desk.x, business.desk.z);
    const signature = JSON.stringify([business.id, state.businesses.revision, records, active, state.businesses.lastResult,
      state.player.cash, state.player.vehicleId, state.player.x, state.player.z, state.wanted.phase, state.recoveryTimer,
      state.mission.completed, state.mission.stage, state.campaign.stage, state.story.stage, state.night.active?.id, state.rare.active?.id, supply]);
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
    text(this.refs['business-district'], CITY_DISTRICTS.find(district => district.id === business.districtId)?.name ?? 'Vesper Bay');
    text(this.refs['business-name'], business.name);
    text(this.refs['business-contact'], `${business.contact} · ${vehicleDefinition(business.modelId)?.name ?? 'Company vehicle'}`);
    text(this.refs['business-premise'], business.premise);
    const rate = businessIncomeRate(business, record);
    const figures: [string, string][] = [[record.owned ? 'Invested' : 'Purchase price', money(business.price)], ['Office balance', money(record.treasury)],
      ['Income / 5 minutes', rate ? supply > 0 ? money(rate * supply) : 'Paused · blackout' : 'Opens at chapter 3'], ['Work earned', money(Math.max(0, record.totalEarned - record.incomeCollected))]];
    this.refs['business-finances'].replaceChildren(...figures.map(([label, amount]) => {
      const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd');
      dt.textContent = label; dd.textContent = amount; row.append(dt, dd); return row;
    }));
    const safe = this.refs['business-treasury-progress'] as HTMLProgressElement;
    safe.max = business.incomeCap; safe.value = record.treasury;
    text(this.refs['business-treasury-status'], `${money(record.treasury)} / ${money(business.incomeCap)}`);
    text(this.refs['business-treasury-note'], !rate ? 'Finish chapter 3 to start contract income.'
      : record.treasury >= business.incomeCap ? 'The safe is full. Collect at the office to restart the income clock.'
        : supply <= 0 ? 'District blackout: contract income is paused. Restore the local grid to resume. The office balance and progress toward the next deposit are safe; dispatched jobs still pay in full.'
          : `Next deposit ${money(Math.min(rate, business.incomeCap - record.treasury))} in ${clock((BUSINESS_INCOME_PERIOD - record.incomeSeconds) / supply)} of active play. ${supply < .99 ? `District power at ${Math.round(supply * 100)}% slows contract income. Dispatched jobs still pay in full.` : record.chapter < business.missions.length ? 'Finish the business chapters to reach the full rate.' : 'Your staff keep the contracts running while you explore.'}`);
    const office = this.refs['business-office-actions']; office.replaceChildren();
    this.addAction(office, state, business.id, 'route', state.businesses.trackedId === business.id && (!active || active.businessId === business.id && active.suspended) ? 'Route to office selected' : 'Route to office');
    if (!record.owned) this.addAction(office, state, business.id, 'buy', `Purchase for ${money(business.price)}`, true);
    else this.addAction(office, state, business.id, 'collect', `Collect ${money(record.treasury)}`, record.treasury > 0);
    text(this.refs['business-office-note'], !record.owned ? 'The purchase includes the premises and a company vehicle for dispatched work. Visit the office on foot to invest.'
      : `Meet ${business.contact} at the office to take work or collect income. A company vehicle is supplied for each shift.`);
    const next = run ? businessMission(business.id, run.missionId)! : business.missions[record.chapter] ?? business.repeatable[record.repeats % business.repeatable.length];
    this.renderDispatch(next, state, business.id);
    const actions = this.refs['business-dispatch-actions']; actions.replaceChildren();
    if (run) {
      if (run.suspended) this.addAction(actions, state, business.id, 'retry', 'Free replacement · resume stop', true);
      else this.addAction(actions, state, business.id, 'resume', 'Back to shift', true);
      this.addAction(actions, state, business.id, 'abandon', 'Leave unfinished shift');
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
      status.textContent = done ? record.chapterBonuses.includes(index) ? 'Complete + service bonus' : 'Complete' : current ? 'Next chapter' : 'Later';
      if (current) li.setAttribute('aria-current', 'step');
      description.textContent = done ? mission.completion : mission.briefing;
      const unlock = index === 0 ? 'Unlocks regular shifts' : index === 2 ? 'Unlocks contract income' : index === business.missions.length - 1 ? 'Unlocks full contract income' : '';
      if (unlock && !done) description.textContent += ` ${unlock}.`;
      heading.append(title, status); li.append(heading, description); return li;
    }));
    text(this.refs['business-income-note'], `At full district power, contracts earn ${money(Math.floor(business.incomePerPeriod / 2))} every five minutes of play after chapter 3, or ${money(business.incomePerPeriod)} after chapter 5. Reduced power slows this income; a blackout pauses it. The office holds up to ${money(business.incomeCap)}; collect it in person. Pausing or closing the game stops the income clock. Income collected: ${money(record.incomeCollected)}.`);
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
    text(this.refs['business-next-pay'], `${money(mission.payout)} base + ${money(mission.bonus)} service bonus`);
    text(this.refs['business-next-title'], mission.title);
    text(this.refs['business-next-brief'], mission.briefing);
    text(this.refs['business-next-rules'], `Finish within ${clock(mission.parSeconds)} with no more than ${mission.cleanDamage} vehicle damage to earn the optional service bonus. Completing the route always pays ${money(mission.payout)}. Each confirmed handoff is saved.`);
    const current = this.refs['business-current-stop'], targets = this.refs['business-service-targets'];
    current.hidden = targets.hidden = !run; current.replaceChildren(); targets.replaceChildren();
    if (run) {
      const step = mission.steps[run.step], heading = document.createElement('strong'), detail = document.createElement('p');
      heading.textContent = run.suspended ? `Stop ${run.step + 1} saved · free replacement available` : `Current stop ${run.step + 1} of ${mission.steps.length} · ${step.label}`;
      detail.textContent = run.suspended ? `Return on foot to ${business.contact} at the office. Completed handoffs remain saved; the replacement forfeits the optional service bonus. Leaving this unfinished shift resets its route.` : step.message;
      current.append(heading, detail);
      if (!run.suspended && step.event && run.announcedStep === run.step) {
        const event = document.createElement('p'), title = document.createElement('strong');
        event.className = 'business-event'; title.textContent = step.event.title + '. ';
        event.append(title, document.createTextNode(step.event.detail)); current.append(event);
      }
      const onTime = run.elapsed <= mission.parSeconds, careful = run.damageTaken <= mission.cleanDamage;
      const rows: [string, string, boolean][] = [
        ['Handoffs saved', `${run.step} / ${mission.steps.length}`, true],
        ['Service time', `${clock(run.elapsed)} / ${clock(mission.parSeconds)}`, onTime],
        ['Vehicle damage', `${precision(run.damageTaken)} / ${mission.cleanDamage}`, careful],
      ];
      for (const [label, value, eligible] of rows) {
        const item = document.createElement('div'), name = document.createElement('span'), amount = document.createElement('strong');
        name.textContent = label; amount.textContent = value; item.classList.toggle('business-target-missed', !eligible);
        if (!eligible) { const note = document.createElement('small'); note.textContent = 'Bonus target missed'; item.append(note); }
        item.prepend(name, amount); targets.append(item);
      }
    }
    this.refs['business-route-steps'].replaceChildren(...mission.steps.map((step, index) => {
      const li = document.createElement('li'), label = document.createElement('strong'), instruction = document.createElement('span'), detail = document.createElement('p');
      const done = !!run && index < run.step, present = !!run && index === run.step;
      li.className = done ? 'business-stop-done' : present ? 'business-stop-current' : '';
      if (present) li.setAttribute('aria-current', 'step');
      label.textContent = `${done ? 'Completed · ' : ''}${step.label}`;
      detail.textContent = done ? step.completion ?? 'Handoff confirmed and saved.' : step.subject ?? step.message;
      instruction.textContent = done ? 'Saved to this shift' : `${step.onFoot ? 'Company vehicle within 14 m · on foot' : 'Assigned vehicle · fully stopped'}${step.holdSeconds ? ` · ${step.holdSeconds}s handoff` : ''} · interact to confirm.`;
      li.append(label, detail, instruction); return li;
    }));
  }

  private addAction(parent: HTMLElement, state: GameState, id: BusinessId, action: BusinessAction | 'route' | 'resume', label: string, primary = false): void {
    const group = document.createElement('div'), button = document.createElement('button');
    button.type = 'button'; button.dataset.action = action === 'resume' ? 'resume' : 'business-' + action; button.dataset.value = id;
    button.className = primary ? 'primary-button business-action' : 'business-action'; button.textContent = label;
    const run = state.businesses.active;
    const reason = action === 'resume' ? null : action === 'route'
      ? state.city.active || !cityCanStart(state, true) || run && (run.businessId !== id || !run.suspended)
        ? 'Finish or leave the current activity before routing to an office.' : null
      : businessActionReason(state, WORLD, id, action);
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
    const step = mission.steps[run.step];
    text(this.manifest, run.suspended ? 'Completed stops saved · free replacement at the office' : step.subject ?? step.label);
    text(this.bonus, onTime && careful ? `${money(mission.payout)} base · ${money(mission.bonus)} service bonus available` : `${money(mission.payout)} base pay on completion`);
    text(this.serviceTime, onTime ? `Time remaining ${clock(mission.parSeconds - run.elapsed)}` : 'Service time exceeded');
    text(this.care, careful ? `Damage ${precision(run.damageTaken)} / ${mission.cleanDamage}` : `Damage ${precision(run.damageTaken)} · target exceeded`);
    this.hud.classList.toggle('business-bonus-missed', !onTime || !careful);
  }
  dispose(): void { this.hud.remove(); }
}
