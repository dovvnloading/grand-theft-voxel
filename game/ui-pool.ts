import { sign, type Sign } from './ui-art';
import type { GameState } from './core/types';
import type { PoolGroup, PoolMatch, PoolRegularId, PoolSide } from './pool-types';
import { POOL_REGULARS, poolRegular, regularDefaultStake, regularGreeting, regularHours, regularPresent, regularStakes } from './pool-regulars';
import { poolRecord } from './nightlife';
import { groupBalls, groupLabel, pocketName } from './pool-table';
import { firstName, poolStartReason } from './core/pool';
import type { PoolController } from './pool-play';

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const money = (value: number) => (value < 0 ? '−$' : '$') + Math.abs(Math.round(value)).toLocaleString('en-US');
const set = (element: Element, value: string) => { if (element.textContent !== value) element.textContent = value; };
const dot = (n: number, down = false) => `<i class="pool-dot${n > 8 ? ' stripe' : ''}${down ? ' down' : ''}">${n}</i>`;

const playerSigns: Record<PoolRegularId, Sign> = { clive: 'ride-standby', irene: 'pool-stake', teo: 'radio', lou: 'key' };

/** The Back Room: choose a regular and a stake, then the match HUD and the result card. */
export class PoolUI {
  readonly panel = document.createElement('section');
  readonly hud = document.createElement('div');
  opponent: PoolRegularId | null = null;
  wager = 0;
  private controller?: PoolController;
  private panelKey = '';
  private hudKey = '';
  private verdictSerial = -1; private verdictUntil = 0;
  private lineSerial = -1; private lineUntil = 0;
  private readonly q = <T extends HTMLElement>(selector: string) => this.hud.querySelector<T>(selector)!;

  constructor(root: HTMLElement) {
    this.panel.id = 'pool-screen'; this.panel.className = 'modal pool-panel'; this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog'); this.panel.setAttribute('aria-modal', 'true'); this.panel.setAttribute('aria-labelledby', 'pool-title');
    this.panel.innerHTML = `<header class="pool-mast"><div><p>${sign('eight-ball')}UNION TAPROOM · THE BACK ROOM</p><h2 id="pool-title">Eight-ball, on the house table.</h2></div>
      <button type="button" class="pool-close" data-action="pool-close" aria-label="Put the cue back">${sign('close')}BACK</button></header>
      <div class="pool-body"><nav class="pool-players" aria-label="Who to play"></nav><article class="pool-pick" aria-live="polite"></article></div>`;
    this.hud.className = 'pool-hud'; this.hud.hidden = true;
    this.hud.innerHTML = `<div class="pool-score">
        <div class="pool-side" data-side="player"><b>YOU</b><span class="pool-group"></span><span class="pool-balls"></span></div>
        <div class="pool-centre">${sign('pool-rack')}<span class="pool-stake"></span><span class="pool-turn"></span></div>
        <div class="pool-side" data-side="opponent"><b class="pool-opponent"></b><span class="pool-group"></span><span class="pool-balls"></span></div>
      </div>
      <p class="pool-verdict" aria-live="polite"></p>
      <p class="pool-line" aria-live="polite"><b></b><span></span></p>
      <div class="pool-controls">
        <label class="pool-power"><span>POWER</span><input type="range" min="0" max="100" step="1" aria-label="Shot power"><i><em></em></i></label>
        <div class="pool-spin" role="slider" aria-label="Cue tip position" tabindex="0"><i></i></div>
        <div class="pool-readout"><p class="pool-hint"></p><p class="pool-call"></p></div>
        <div class="pool-buttons">
          <button type="button" data-action="pool-nudge" data-value="1" aria-label="Nudge aim left">${sign('left')}</button>
          <button type="button" class="pool-strike" data-action="pool-strike">${sign('pool-cue')} STRIKE</button>
          <button type="button" data-action="pool-nudge" data-value="-1" aria-label="Nudge aim right">${sign('right')}</button>
          <button type="button" class="pool-place" data-action="pool-place">${sign('pool-place')} PLACE</button>
          <button type="button" class="pool-pocket" data-action="pool-pocket">${sign('pool-pocket')} POCKET</button>
          <button type="button" data-action="pool-guide">${sign('pool-guide')} GUIDE</button>
          <button type="button" class="pool-concede" data-action="pool-concede">${sign('incident-exit')}<span>CONCEDE</span></button>
        </div>
      </div>
      <section class="pool-result" hidden aria-live="polite"><header class="pool-settlement-head">${sign('work-receipt')}<p class="pool-result-kicker"></p></header><h3></h3><p class="pool-result-detail"></p><p class="pool-offer"></p><p class="pool-session"></p>
        <div><button type="button" data-action="pool-rematch">${sign('pool-rack')} RACK AGAIN</button><button type="button" class="pool-offer-take" data-action="pool-offer">${sign('pool-stake')}<span></span></button><button type="button" data-action="pool-leave">${sign('incident-exit')} STEP AWAY</button></div></section>`;
    (root.querySelector('#modal-backdrop') ?? root).append(this.panel);
    (root.querySelector('#hud') ?? root).append(this.hud);
    const range = this.q<HTMLInputElement>('.pool-power input');
    range.addEventListener('input', () => this.controller?.setPower(Number(range.value) / 100));
    const spin = this.q<HTMLElement>('.pool-spin');
    const aimSpin = (event: PointerEvent) => {
      const box = spin.getBoundingClientRect(), x = (event.clientX - box.left) / box.width * 2 - 1, y = 1 - (event.clientY - box.top) / box.height * 2;
      this.controller?.setSpin(x * .5, y * .5);
    };
    spin.addEventListener('pointerdown', event => { spin.setPointerCapture(event.pointerId); aimSpin(event); });
    spin.addEventListener('pointermove', event => { if (spin.hasPointerCapture(event.pointerId)) aimSpin(event); });
  }

  bind(controller: PoolController): void { this.controller = controller; }

  open(s: GameState): void {
    const here = POOL_REGULARS.find(regular => regularPresent(regular, s.time));
    this.opponent = here?.id ?? null;
    this.wager = here ? regularDefaultStake(here, s.nightlife) : 0;
    this.panelKey = ''; this.updatePanel(s);
  }
  pick(value: string, s: GameState): void {
    const regular = value === 'practice' ? undefined : poolRegular(value as PoolRegularId);
    this.opponent = regular?.id ?? null; this.wager = regular ? regularDefaultStake(regular, s.nightlife) : 0;
    this.panelKey = ''; this.updatePanel(s);
  }
  stake(value: number, s: GameState): void { this.wager = value; this.panelKey = ''; this.updatePanel(s); }
  error(message: string): void { const note = this.panel.querySelector('.pool-error'); if (note) set(note, message); }

  updatePanel(s: GameState): void {
    const key = `${this.opponent}/${this.wager}/${Math.floor(s.time / 60)}/${Math.floor(s.player.cash)}`;
    if (key === this.panelKey) return;
    this.panelKey = key;
    const list = POOL_REGULARS.map(regular => {
      const here = regularPresent(regular, s.time), record = poolRecord(s.nightlife, regular.id);
      return `<button type="button" class="pool-player${this.opponent === regular.id ? ' chosen' : ''}" data-action="pool-pick" data-value="${regular.id}" ${here ? '' : 'disabled'} aria-pressed="${this.opponent === regular.id}">
        ${sign(playerSigns[regular.id], 'pool-player-mark')}<b>${escape(regular.name)}</b><span>${escape(regular.role)}</span><small>${here ? (record.racks ? `${record.won}–${record.racks - record.won} · ${money(record.net)}` : 'Not played yet') : `Usually here ${regularHours(regular)}`}</small></button>`;
    }).join('') + `<button type="button" class="pool-player${this.opponent === null ? ' chosen' : ''}" data-action="pool-pick" data-value="practice" aria-pressed="${this.opponent === null}">
        ${sign('pool-rack', 'pool-player-mark')}<b>Practice rack</b><span>Just you and the table</span><small>${s.nightlife.pool.practice ? `${s.nightlife.pool.practice} cleared` : 'No stakes, no rules but your own'}</small></button>`;
    (this.panel.querySelector('.pool-players') as HTMLElement).innerHTML = list;
    const regular = this.opponent ? poolRegular(this.opponent) : undefined;
    const reason = poolStartReason(s, this.opponent, this.wager, true);
    const stakes = regular ? regularStakes(regular, s.nightlife) : [0];
    (this.panel.querySelector('.pool-pick') as HTMLElement).innerHTML = regular
      ? `<h3>${escape(regular.name)}</h3><p class="pool-greeting">${escape(regularGreeting(regular, s))}</p><p class="pool-style">${escape(regular.style)}</p>
        <p class="pool-label">A RACK FOR</p><div class="pool-stakes" role="group" aria-label="Stake">${stakes.map(value => `<button type="button" data-action="pool-stake" data-value="${value}" aria-pressed="${value === this.wager}" class="${value === this.wager ? 'chosen' : ''}">${sign(value ? 'pool-stake' : 'ride-meet')} ${value ? money(value) : 'Friendly'}</button>`).join('')}</div>
        <p class="pool-rules">Eight-ball. Call the eight. A scratch on the eight loses. Money changes hands at the end of each rack.</p>`
      : `<h3>Practice rack</h3><p class="pool-greeting">The table is yours. Clear it in as few shots as you can.</p><p class="pool-rules">No fouls, no opponent. Step away whenever you like.</p>`;
    (this.panel.querySelector('.pool-pick') as HTMLElement).insertAdjacentHTML('beforeend',
      `<p class="pool-error" role="status">${reason ? escape(reason) : ''}</p><button type="button" class="pool-start" data-action="pool-start" ${reason ? 'disabled' : ''}>${sign('pool-rack')} RACK ’EM</button>`);
  }

  updateHud(s: GameState, visible: boolean, portrait: boolean): void {
    const match = s.venue?.pool, show = visible && !!match;
    if (this.hud.hidden === show) this.hud.hidden = !show;
    document.body.classList.toggle('pool-racking', !!match);
    if (!match || !show) return;
    const c = this.controller, regular = match.opponent ? poolRegular(match.opponent) : undefined;
    const name = regular ? firstName(regular).toUpperCase() : 'PRACTICE';
    const key = `${match.rack}/${match.shots}/${match.phase}/${match.turn}/${match.rules.open}/${match.balls.filter(ball => ball.on).length}/${match.result?.winner}/${match.offer?.stake}`;
    if (key !== this.hudKey) {
      this.hudKey = key;
      const side = (which: PoolSide) => this.hud.querySelector(`.pool-side[data-side="${which}"]`)!;
      for (const which of ['player', 'opponent'] as const) {
        const group: PoolGroup | null = match.rules.groups[which], element = side(which);
        element.classList.toggle('turn', match.turn === which && !match.result);
        element.toggleAttribute('hidden', which === 'opponent' && !regular);
        set(element.querySelector('.pool-group')!, match.rules.open ? 'Open table' : groupLabel(group));
        (element.querySelector('.pool-balls') as HTMLElement).innerHTML = group
          ? groupBalls(group).map(n => dot(n, !match.balls.some(ball => ball.n === n && ball.on))).join('') + dot(8, !match.balls.some(ball => ball.n === 8 && ball.on))
          : '';
      }
      set(this.q('.pool-opponent'), name);
      set(this.q('.pool-stake'), regular ? (match.stake ? `${money(match.stake)} A RACK` : 'FRIENDLY') : `RACK ${match.rack}`);
      set(this.q('.pool-turn'), match.result ? 'RACK OVER' : match.phase === 'rolling' ? 'BALLS ROLLING' : match.turn === 'player' ? 'YOUR SHOT' : `${name}’S SHOT`);
      const result = this.q<HTMLElement>('.pool-result');
      result.hidden = !match.result;
      if (match.result) {
        const won = match.result.winner === 'player';
        set(this.q('.pool-result-kicker'), regular ? `RACK ${match.rack} · ${match.stake ? money(match.stake) : 'FRIENDLY'}` : `PRACTICE · RACK ${match.rack}`);
        set(this.q('.pool-result h3'), regular ? (won ? 'You take the rack.' : `${firstName(regular)} takes the rack.`) : 'Table cleared.');
        set(this.q('.pool-result-detail'), match.result.reason + (match.result.amount ? ` · ${won ? '+' : '−'}${money(Math.abs(match.result.amount))}` : ''));
        set(this.q('.pool-session'), regular ? `Tonight: ${match.session.won} of ${match.session.racks} racks · ${money(match.session.net)}` : '');
        set(this.q('.pool-offer'), match.offer?.text ?? '');
        const take = this.q<HTMLButtonElement>('.pool-offer-take');
        take.hidden = !match.offer; set(take.querySelector('span')!, match.offer ? `PLAY FOR ${money(match.offer.stake)}` : '');
      }
    }
    // Banner and table talk.
    if (match.verdictSerial !== this.verdictSerial) { this.verdictSerial = match.verdictSerial; this.verdictUntil = match.clock + 3.6; set(this.q('.pool-verdict'), match.verdict); }
    this.q('.pool-verdict').classList.toggle('shown', match.clock < this.verdictUntil && !!match.verdict);
    this.q('.pool-verdict').classList.toggle('foul', match.foul);
    if (match.line && match.line.serial !== this.lineSerial) {
      this.lineSerial = match.line.serial; this.lineUntil = match.clock + Math.max(3.5, match.line.text.length * .065);
      set(this.q('.pool-line b'), match.line.speaker.toUpperCase()); set(this.q('.pool-line span'), match.line.text);
    }
    this.q('.pool-line').classList.toggle('shown', match.clock < this.lineUntil);
    if (!c) return;
    const mine = match.turn === 'player' && match.phase === 'aim' && !match.result;
    this.q('.pool-controls').classList.toggle('idle', !mine);
    const range = this.q<HTMLInputElement>('.pool-power input'), power = Math.round(c.power * 100);
    if (document.activeElement !== range && range.value !== String(power)) range.value = String(power);
    this.q<HTMLElement>('.pool-power em').style.transform = `scaleY(${c.power.toFixed(3)})`;
    this.q('.pool-power').classList.toggle('pulling', c.pulling);
    this.q<HTMLElement>('.pool-spin i').style.transform = `translate(${(c.spinX * 2 * 50).toFixed(1)}%, ${(-c.spinY * 2 * 50).toFixed(1)}%)`;
    this.q('.pool-place').toggleAttribute('hidden', !c.placing);
    this.q('.pool-pocket').toggleAttribute('hidden', !c.onEight);
    set(this.q('.pool-concede span'), regular ? 'CONCEDE' : 'PUT CUE BACK');
    set(this.q('.pool-call'), c.onEight ? (c.called === null ? 'Call a pocket for the eight.' : `Eight called: ${pocketName(c.called, portrait)}`) : '');
    set(this.q('.pool-hint'), match.clock < c.noticeUntil ? c.notice : mine ? hint(c, match) : '');
  }
}

function hint(c: PoolController, match: PoolMatch): string {
  if (c.placing) return c.device === 'pad' ? 'Ball in hand · left stick moves it · Y to set it down'
    : c.device === 'touch' ? 'Ball in hand · drag it into place · PLACE' : `Ball in hand${match.inHand === 'kitchen' ? ' behind the line' : ''} · move it · click or E to set it down`;
  if (!c.ready) return 'Getting down on the shot…';
  if (c.device === 'pad') return 'Left stick aims (A fine) · pull the right stick back and flick it forward · LT + stick spin · D-pad right guide';
  if (c.device === 'touch') return 'Drag to aim · set power, then STRIKE · tap the dial for spin';
  if (c.device === 'keys') return 'A/D aim (Shift fine) · W/S power · Space strike · hold C + WASD spin · V guide · X concede';
  return `Hold left and pull back, release to strike · Shift fine · wheel nudges · right-click ${c.locked ? 'unlocks' : 'locks'} aim`;
}
