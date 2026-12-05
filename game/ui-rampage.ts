import type { GameState } from './core/types';
import { rampagePrompt, rampageView } from './core/rampage';
import { RAMPAGES, RAMPAGE_COMBO_WINDOW, rampageDefinition } from './rampage-content';
import type { RampageDefinition, RampageResult, RampageView } from './rampage-types';
import { WEAPON_CATALOG } from './weapon-catalog';
import { WORLD } from './world';
import './rampage.css';

const money = (value: number) => '$' + Math.round(Math.max(0, value)).toLocaleString('en-US');
const number = (value: number) => Math.round(value).toLocaleString('en-US');
const hex = (value: number) => '#' + value.toString(16).padStart(6, '0');
const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
function clock(seconds: number): string {
  const value = Math.ceil(Math.max(0, Number.isFinite(seconds) ? seconds : 0));
  return `${Math.floor(value / 60)}:${String(value % 60).padStart(2, '0')}`;
}
function preciseTime(seconds: number): string {
  const value = Math.round(Math.max(0, Number.isFinite(seconds) ? seconds : 0) * 100);
  const remainder = ((value % 6000) / 100).toFixed(2).padStart(5, '0').replace(/\.00$/, '');
  return `${Math.floor(value / 6000)}:${remainder}`;
}
const chainMultiplier = (combo: number) => Math.min(4, 1 + Math.floor(Math.max(0, combo - 1) / 3));
const emblem = '<svg class="rampage-emblem" viewBox="0 0 24 28" aria-hidden="true"><path d="M6 2h12l4 5v11l-4 3v5H6v-5l-4-3V7Z M7 21h10 M9 21v5m6-5v5 M7 10l3 3-3 1m10-4-3 3 3 1m-6 4 1-2 1 2"/></svg>';
const loanName = (definition: RampageDefinition) => WEAPON_CATALOG.find(weapon => weapon.id === definition.weapon)?.name ?? 'Contract weapon';
function rule(definition: RampageDefinition): string {
  switch (definition.mode) {
    case 'streak': return `Chain ${definition.streak} hostile kills. Keep gaps below ${RAMPAGE_COMBO_WINDOW} seconds.`;
    case 'demolition': return `Wreck ${definition.wrecks} marked cars and kill ${definition.kills} hostiles.`;
    case 'survival': return `Bank ${definition.surviveSeconds} seconds at ${definition.heat}+ wanted stars and kill ${definition.kills} hostiles.`;
    case 'waves': return `Clear all ${definition.waves.length} waves of hired muscle.`;
    case 'shotgun': return `Kill ${definition.kills} hostiles on foot with the loaned ${loanName(definition)}.`;
    default: return `Kill ${definition.kills} hostiles before the clock runs out.`;
  }
}
function resultTitle(result: RampageResult): string {
  return result.outcome === 'complete' ? 'Contract paid. Heat erased.' : result.outcome === 'abandoned' ? 'You walked away.' : result.outcome === 'interrupted' ? 'Contract interrupted.' : 'No payout. No favors.';
}

/** Presentation only. Entry, damage credit and settlement belong to the simulation. */
export class RampageUI {
  private readonly abort = new AbortController();
  private readonly touch = window.matchMedia('(pointer: coarse)');
  private readonly hud: HTMLElement;
  private readonly card = document.createElement('aside');
  private readonly countdown = document.createElement('div');
  private readonly announcement = document.createElement('span');
  private readonly urgent = document.createElement('span');
  private readonly pause = document.createElement('section');
  private readonly records = document.createElement('section');
  private readonly consoleObserver: ResizeObserver | null;
  private readonly refs: Record<string, HTMLElement> = {};
  private metricNodes: { row: HTMLLIElement; label: HTMLSpanElement; value: HTMLElement }[] = [];
  private lastDefinition = '';
  private lastRecord = '';
  private lastRun = '';
  private lastAnnouncement = '';
  private lastUrgent = '';
  private lastAnnouncementAt = -Infinity;

  constructor(root: HTMLElement, leave: () => void) {
    this.hud = root.querySelector<HTMLElement>('#hud')!;
    this.card.className = 'rampage-card'; this.card.hidden = true;
    this.card.setAttribute('aria-labelledby', 'rampage-title');
    this.card.innerHTML = `<div class="rampage-masthead"><span class="rampage-brand">${emblem} RAMPAGE</span><span id="rampage-status" class="rampage-status"></span></div>
      <h2 id="rampage-title"></h2><p id="rampage-location" class="rampage-location"></p>
      <div id="rampage-offer"><p id="rampage-description" class="rampage-description"></p>
        <ul class="rampage-terms"><li id="rampage-rule"></li><li>Stay alive in the marked area. Arrest ends the run.</li></ul>
        <dl class="rampage-stakes"><div><dt>TIME LIMIT</dt><dd id="rampage-limit"></dd></div><div><dt>BASE REWARD</dt><dd id="rampage-purse"></dd></div></dl>
        <p class="rampage-instruction"><kbd id="rampage-key"></kbd><span id="rampage-join"></span></p>
        <small id="rampage-loan" class="rampage-condition"></small><small id="rampage-bonus" class="rampage-condition"></small></div>
      <div id="rampage-live" hidden><div class="rampage-clock-row"><div><span id="rampage-clock-label" class="rampage-clock-label">TIME REMAINING</span><strong id="rampage-clock" class="rampage-clock"></strong></div><div class="rampage-counts"><strong id="rampage-kills"></strong><span>DEATHLESS KILLS</span></div></div>
        <ul id="rampage-objectives" class="rampage-objectives" aria-label="Rampage objectives"></ul>
        <div id="rampage-progress" class="rampage-progress" role="progressbar" aria-label="Rampage completion" aria-valuemin="0" aria-valuemax="100"><i id="rampage-progress-fill"></i></div>
        <div class="rampage-streak"><span id="rampage-streak-label"></span><strong id="rampage-streak"></strong></div>
        <div id="rampage-combo" class="rampage-combo-track" role="progressbar" aria-label="Time to continue the kill chain" aria-valuemin="0" aria-valuemax="${RAMPAGE_COMBO_WINDOW}"><i id="rampage-combo-fill"></i></div><p id="rampage-combo-note" class="rampage-combo-note"></p>
        <p id="rampage-warning" class="rampage-warning" hidden></p></div>
      <div id="rampage-result" hidden><p id="rampage-result-stamp" class="rampage-result-stamp"></p><p id="rampage-result-reason" class="rampage-result-reason"></p>
        <dl class="rampage-receipt"><div><dt>Deathless streak</dt><dd id="rampage-result-streak"></dd></div><div><dt>Chaos score</dt><dd id="rampage-result-score"></dd></div><div><dt>Run time</dt><dd id="rampage-result-time"></dd></div><div><dt>Speed + survival bonus</dt><dd id="rampage-result-bonus"></dd></div><div class="rampage-receipt-total"><dt>CASH PAID</dt><dd id="rampage-result-cash"></dd></div></dl></div>
      <p id="rampage-footer" class="rampage-footer"></p>`;
    this.countdown.className = 'rampage-countdown'; this.countdown.hidden = true;
    this.countdown.setAttribute('aria-hidden', 'true');
    this.countdown.innerHTML = '<span>CONTRACT ACCEPTED</span><strong id="rampage-countdown-number"></strong><small>MAKE IT COUNT. MAKE IT BACK.</small>';
    this.announcement.className = this.urgent.className = 'rampage-announcement';
    this.announcement.setAttribute('role', 'status'); this.announcement.setAttribute('aria-live', 'polite'); this.announcement.setAttribute('aria-atomic', 'true');
    this.urgent.setAttribute('role', 'alert'); this.urgent.setAttribute('aria-live', 'assertive'); this.urgent.setAttribute('aria-atomic', 'true');
    this.hud.append(this.card, this.countdown, this.announcement, this.urgent);
    const fieldConsole = root.querySelector<HTMLElement>('.field-console');
    this.consoleObserver = fieldConsole ? new ResizeObserver(([entry]) => {
      const height = entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height;
      this.card.style.setProperty('--rampage-console-height', `${Math.ceil(height)}px`);
    }) : null;
    if (fieldConsole) this.consoleObserver?.observe(fieldConsole);
    this.pause.className = 'rampage-pause'; this.pause.hidden = true; this.pause.setAttribute('aria-label', 'Current Rampage');
    this.pause.innerHTML = '<strong id="rampage-pause-title"></strong><p id="rampage-pause-detail"></p><button id="rampage-leave" type="button" aria-controls="rampage-leave-confirm" aria-expanded="false">Abandon Rampage</button><div id="rampage-leave-confirm" hidden><p>No reward. No wanted clearance. The contract equipment goes back.</p><div class="rampage-confirm-buttons"><button id="rampage-leave-yes" type="button">Abandon contract</button><button id="rampage-leave-no" type="button">Keep fighting</button></div></div>';
    root.querySelector('.shift-links')?.after(this.pause);
    this.records.className = 'rampage-record'; this.records.hidden = true; this.records.setAttribute('aria-labelledby', 'rampage-record-heading');
    this.records.innerHTML = '<h3 id="rampage-record-heading">Rampage / Dirty money</h3><p id="rampage-record-summary"></p><p>Rotating contracts appear across the six city districts. Look for the Rampage marker in the atlas. Every payout buys a clean wanted record; every attempt puts your life on the line.</p><p id="rampage-record-result" class="rampage-record-result"></p><ol id="rampage-record-list"></ol>';
    root.querySelector('#night-record-section')?.after(this.records);
    for (const section of [this.card, this.countdown, this.pause, this.records]) section.querySelectorAll<HTMLElement>('[id]').forEach(node => { this.refs[node.id] = node; });
    this.refs['rampage-leave'].addEventListener('click', () => {
      this.refs['rampage-leave-confirm'].hidden = false; this.refs['rampage-leave'].hidden = true;
      this.refs['rampage-leave'].setAttribute('aria-expanded', 'true'); this.refs['rampage-leave-no'].focus();
    }, { signal: this.abort.signal });
    this.refs['rampage-leave-no'].addEventListener('click', () => { this.resetConfirmation(); this.refs['rampage-leave'].focus(); }, { signal: this.abort.signal });
    this.refs['rampage-leave-yes'].addEventListener('click', () => { this.resetConfirmation(); leave(); }, { signal: this.abort.signal });
  }

  update(state: GameState, screen: string, interactionKey = 'E', available = true): void {
    const view = rampageView(state), run = view?.run;
    const at = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId) ?? state.player;
    const distance = view ? Math.hypot(view.location.position.x - at.x, view.location.position.z - at.z) : Infinity;
    const visible = !!view && (!!run || !!view.result || distance < 32) && available && screen === 'game'
      && !state.safehouse.inside && !state.venue && !state.recoveryTimer;
    this.card.hidden = !visible; this.countdown.hidden = true;
    this.hud.classList.toggle('has-rampage-view', visible);
    this.hud.classList.toggle('rampage-in-progress', visible && !!run);
    this.updateRecords(state, screen);
    if (!visible || !view) { this.hud.classList.remove('rampage-can-accept'); this.lastAnnouncement = this.lastUrgent = ''; text(this.announcement, ''); text(this.urgent, ''); return; }
    const { definition, result } = view;
    this.card.style.setProperty('--rampage-accent', hex(definition.accent));
    const phase = result ? 'result' : run?.phase ?? 'offer';
    if (this.card.dataset.phase !== phase) this.card.scrollTop = 0;
    this.card.dataset.phase = phase;
    this.card.tabIndex = run ? -1 : 0;
    this.card.dataset.outcome = result ? result.outcome === 'complete' ? 'complete' : 'failed' : '';
    this.card.dataset.urgent = String(!!run && definition.timeLimit - run.elapsed <= 15);
    text(this.refs['rampage-title'], definition.title);
    text(this.refs['rampage-location'], `${definition.district.toUpperCase()} / ${view.location.label}`);
    text(this.refs['rampage-status'], result ? result.outcome === 'complete' ? 'SETTLED / PAID' : 'CONTRACT VOID' : run ? run.phase === 'countdown' ? 'LOCKED IN' : `${number(run.score)} CHAOS` : `OFFER / ${clock((view.offer?.expires ?? state.rampage.eligibleTime) - state.rampage.eligibleTime)}`);
    this.refs['rampage-offer'].hidden = !!run || !!result; this.refs['rampage-live'].hidden = !run; this.refs['rampage-result'].hidden = !result;
    let prompt = '';
    if (!run && !result) {
      if (this.lastDefinition !== definition.id) {
        this.lastDefinition = definition.id;
        text(this.refs['rampage-description'], definition.description); text(this.refs['rampage-rule'], rule(definition));
        text(this.refs['rampage-limit'], clock(definition.timeLimit)); text(this.refs['rampage-purse'], money(definition.payout));
        text(this.refs['rampage-loan'], `Loan: ${loanName(definition)} + ammo. Returned after the run.`);
        text(this.refs['rampage-bonus'], `Bonus +${money(definition.bonus)}: finish within ${preciseTime(definition.timeLimit * .75)} with 50%+ health.`);
      }
      const key = interactionKey === 'Y' ? 'Y' : this.touch.matches ? 'USE' : interactionKey;
      prompt = rampagePrompt(state, WORLD) ?? '';
      text(this.refs['rampage-key'], key); this.refs['rampage-key'].hidden = !prompt;
      text(this.refs['rampage-join'], prompt || (state.player.vehicleId ? `Approach on foot · ${Math.round(distance)} m` : `Approach the skull marker · ${Math.round(distance)} m`));
      text(this.refs['rampage-footer'], 'COMPLETE THE CONTRACT · CASH + WANTED LEVEL CLEARED');
    } else if (run) this.updateRun(state, view);
    this.hud.classList.toggle('rampage-can-accept', !!prompt);
    if (result) this.updateResult(result);
    this.announce(state, view, prompt);
  }

  private updateRun(state: GameState, view: RampageView): void {
    const { definition, metrics } = view, run = view.run!;
    const countdown = run.phase === 'countdown';
    text(this.refs['rampage-clock'], countdown ? String(Math.max(1, Math.ceil(run.countdown))).padStart(2, '0') : clock(definition.timeLimit - run.elapsed));
    text(this.refs['rampage-clock-label'], countdown ? 'CONTRACT STARTS IN' : 'TIME REMAINING');
    text(this.refs['rampage-kills'], String(run.kills).padStart(2, '0'));
    if (this.metricNodes.length !== metrics.length) {
      this.metricNodes = metrics.map(() => {
        const row = document.createElement('li'), label = document.createElement('span'), value = document.createElement('strong');
        row.append(label, value); return { row, label, value };
      });
      this.refs['rampage-objectives'].replaceChildren(...this.metricNodes.map(metric => metric.row));
    }
    metrics.forEach((metric, index) => {
      const node = this.metricNodes[index];
      text(node.label, metric.label); text(node.value, `${Math.min(metric.target, Math.floor(metric.current))} / ${metric.target}`);
      node.row.dataset.complete = String(metric.current >= metric.target);
    });
    const progress = Math.max(0, Math.min(100, Math.round(view.progress * 100)));
    this.refs['rampage-progress'].setAttribute('aria-valuenow', String(progress));
    this.refs['rampage-progress-fill'].style.width = progress + '%';
    const multiplier = chainMultiplier(run.combo), chainTime = Math.max(0, Math.round(run.comboTime * 10) / 10);
    text(this.refs['rampage-streak-label'], `${RAMPAGE_COMBO_WINDOW}s KILL CHAIN`);
    text(this.refs['rampage-streak'], `${run.combo} KILLS · ×${multiplier} CHAOS`);
    this.refs['rampage-combo'].setAttribute('aria-valuenow', String(chainTime));
    this.refs['rampage-combo'].setAttribute('aria-valuetext', run.combo ? `${chainTime} seconds to continue a chain of ${run.combo} kills. Chaos multiplier ${multiplier}.` : 'No chain active. The next hostile kill starts the timer.');
    this.refs['rampage-combo-fill'].style.width = `${Math.max(0, Math.min(100, run.comboTime / RAMPAGE_COMBO_WINDOW * 100))}%`;
    text(this.refs['rampage-combo-note'], `${run.combo ? Math.ceil(run.comboTime) + 's to next kill' : 'Chain kills to multiply chaos'} · Deathless best ${Math.max(state.rampage.bestStreak, run.bestStreak)}.`);
    const warning = view.warning ?? (!countdown && definition.timeLimit - run.elapsed <= 15 ? 'Clock is running out. Finish the contract.' : '');
    this.refs['rampage-warning'].hidden = !warning; text(this.refs['rampage-warning'], warning);
    text(this.refs['rampage-footer'], `${money(definition.payout)} BASE + EARNED BONUS · WANTED CLEARED ON COMPLETION`);
    this.countdown.hidden = !countdown;
    if (countdown) text(this.refs['rampage-countdown-number'], String(Math.max(1, Math.ceil(run.countdown))));
  }

  private updateResult(result: RampageResult): void {
    text(this.refs['rampage-result-stamp'], result.outcome === 'complete' ? 'RAMPAGE COMPLETE' : 'RAMPAGE FAILED');
    text(this.refs['rampage-result-reason'], result.reason);
    text(this.refs['rampage-result-streak'], `${result.bestStreak} kills`);
    text(this.refs['rampage-result-score'], number(result.score));
    text(this.refs['rampage-result-time'], preciseTime(result.time));
    text(this.refs['rampage-result-bonus'], result.bonus ? '+' + money(result.bonus) : '—');
    text(this.refs['rampage-result-cash'], money(result.payout));
    text(this.refs['rampage-footer'], resultTitle(result).toUpperCase());
  }

  private announce(state: GameState, view: RampageView, prompt: string): void {
    const { definition, run, result } = view;
    const milestones = run ? view.metrics.map(metric => {
      const step = metric.label.startsWith('SECONDS AT') ? 10 : definition.mode === 'waves' || definition.mode === 'streak' ? 1 : 3;
      return metric.current >= metric.target ? metric.target : Math.floor(metric.current / step) * step;
    }).join('/') : '';
    const chain = run ? run.combo ? `chain/${chainMultiplier(run.combo)}` : run.kills ? 'chain-expired' : 'chain-ready' : '';
    const warning = run?.outsideTime ? 'outside' : view.warning ?? '';
    const key = result ? `result/${result.serial}/${result.outcome}` : run ? `${run.serial}/${run.phase}/${milestones}/${chain}/${warning}` : `offer/${view.offer?.id}/${!!prompt}`;
    if (key !== this.lastAnnouncement && (state.time < this.lastAnnouncementAt || state.time - this.lastAnnouncementAt > 2.5 || !!result || run?.phase === 'countdown')) {
      this.lastAnnouncement = key; this.lastAnnouncementAt = state.time;
      text(this.announcement, result ? `${definition.title}. ${resultTitle(result)} ${result.reason} ${money(result.payout)} paid.`
        : run ? run.phase === 'countdown' ? `Rampage accepted. ${definition.title}. ${rule(definition)} Starts in ${Math.ceil(run.countdown)} seconds.`
          : `${definition.title}. ${run.kills} deathless kills. ${view.metrics.map(metric => `${metric.label}, ${Math.floor(metric.current)} of ${metric.target}`).join('. ')}. ${run.combo ? `Kill chain ${run.combo}. Chaos multiplier ${chainMultiplier(run.combo)}.` : run.kills ? 'Kill chain expired. Chaos multiplier reset.' : ''} ${view.warning ?? ''}`
          : `Rampage. ${definition.title}. ${rule(definition)} ${money(definition.payout)} base reward. ${prompt || 'Approach the skull on foot to accept.'}`);
    }
    const remaining = run ? Math.ceil(definition.timeLimit - run.elapsed) : 0;
    const urgent = run?.outsideTime ? `outside/${run.serial}` : run?.phase === 'active' && remaining <= 10 ? `clock/${run.serial}/${remaining <= 5 ? 5 : 10}` : '';
    if (urgent !== this.lastUrgent) {
      this.lastUrgent = urgent;
      text(this.urgent, !urgent ? '' : run?.outsideTime ? view.warning ?? 'Return to the Rampage area. Leaving forfeits the reward.' : `${remaining} seconds left. Complete the Rampage.`);
    }
  }

  private resetConfirmation(): void {
    this.refs['rampage-leave-confirm'].hidden = true; this.refs['rampage-leave'].hidden = false;
    this.refs['rampage-leave'].setAttribute('aria-expanded', 'false');
  }

  private updateRecords(state: GameState, screen: string): void {
    const rampage = state.rampage, run = rampage?.active, definition = run && rampageDefinition(run.rampageId);
    this.pause.hidden = !run || !definition || screen !== 'pause';
    const runKey = run ? `${run.serial}` : '';
    if (runKey !== this.lastRun) { this.lastRun = runKey; this.resetConfirmation(); }
    if (run && definition) {
      text(this.refs['rampage-pause-title'], `Rampage · ${definition.title}`);
      text(this.refs['rampage-pause-detail'], `${rule(definition)} ${clock(definition.timeLimit - run.elapsed)} remaining. Finish alive to collect ${money(definition.payout)} plus any earned bonus and clear your wanted level.`);
    }
    if (!rampage || screen !== 'campaign') return;
    const key = JSON.stringify([rampage.known, rampage.records, rampage.starts, rampage.wins, rampage.totalEarned, rampage.bestStreak, rampage.lastResult]);
    if (key === this.lastRecord) return;
    this.lastRecord = key; this.records.hidden = !rampage.known.length && !rampage.starts;
    text(this.refs['rampage-record-summary'], `${rampage.wins} completed / ${rampage.starts} attempts · Best deathless streak ${rampage.bestStreak} · ${money(rampage.totalEarned)} earned.`);
    this.refs['rampage-record-result'].hidden = !rampage.lastResult;
    if (rampage.lastResult) text(this.refs['rampage-record-result'], `${rampage.lastResult.title}: ${resultTitle(rampage.lastResult)} ${rampage.lastResult.reason}`);
    this.refs['rampage-record-list'].replaceChildren(...RAMPAGES.filter(item => rampage.known.includes(item.id)).map(item => {
      const record = rampage.records[item.id], row = document.createElement('li'), title = document.createElement('strong'), stats = document.createElement('span'), description = document.createElement('p');
      title.textContent = item.title;
      stats.textContent = record ? `${record.wins}/${record.starts} completed · Best streak ${record.bestStreak} · Best chaos ${number(record.bestScore)}${record.bestTime > 0 ? ' · Fastest ' + preciseTime(record.bestTime) : ''}` : `${item.district} · CONTRACT DISCOVERED`;
      description.textContent = `${rule(item)} Base ${money(item.payout)}. ${item.briefing}`;
      row.append(title, stats, description); return row;
    }));
  }

  dispose(): void {
    this.consoleObserver?.disconnect();
    this.abort.abort(); this.card.remove(); this.countdown.remove(); this.announcement.remove(); this.urgent.remove(); this.pause.remove(); this.records.remove();
    this.hud.classList.remove('has-rampage-view', 'rampage-in-progress', 'rampage-can-accept');
  }
}
