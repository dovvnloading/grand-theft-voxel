import { setSign, sign } from './ui-art';
import type { GameState } from './core/types';
import { trafficApproach } from './core/traffic-controls';
import { trafficSignal, trafficSignalOutage, trafficSpeedLimitKph } from './traffic-controls';
import { playableWorld } from './bellwether';
import { WORLD } from './world';
import './traffic-law.css';

const money = (value: number) => '$' + Math.floor(value).toLocaleString('en-US');
const setText = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };

/** The citation remains part of the live street: the player keeps control of the car. */
export class TrafficLawUI {
  private readonly abort = new AbortController();
  private readonly compact = window.matchMedia('(max-width: 600px), (max-height: 500px)');
  private readonly card = document.createElement('aside');
  private readonly road = document.createElement('div');
  private readonly announcement = document.createElement('span');
  private readonly wanted: HTMLElement;
  private readonly console: HTMLElement;
  private readonly title: HTMLElement;
  private readonly phase: HTMLElement;
  private readonly instruction: HTMLElement;
  private readonly amount: HTMLElement;
  private readonly balance: HTMLElement;
  private readonly list: HTMLElement;
  private readonly actions: HTMLElement;
  private readonly pay: HTMLButtonElement;
  private readonly refuse: HTMLButtonElement;
  private readonly surrender: HTMLButtonElement;
  private readonly help: HTMLElement;
  private readonly timer: HTMLElement;
  private readonly timerBar: HTMLElement;
  private readonly limit: HTMLElement;
  private readonly control: HTMLElement;
  private readonly signalMark: HTMLElement;
  private readonly payLabel: HTMLElement;
  private readonly distance: HTMLElement;
  private announcementKey = '';
  private citationKey = '';

  constructor(root: HTMLElement) {
    this.wanted = root.querySelector<HTMLElement>('#wanted')!;
    this.console = root.querySelector<HTMLElement>('.bottom-center')!;
    this.card.className = 'traffic-stop-card'; this.card.hidden = true;
    this.card.setAttribute('aria-label', 'Police traffic stop');
    this.card.innerHTML = `<header><span class="traffic-stop-badge" aria-hidden="true">${sign('citation')}</span><div><span class="traffic-stop-eyebrow">TRAFFIC DIVISION</span><strong class="traffic-stop-title"></strong></div><span class="traffic-stop-phase"></span></header>
      <p class="traffic-stop-instruction"></p><ul class="traffic-stop-violations"></ul>
      <div class="traffic-stop-total"><span>CITATION TOTAL<strong></strong></span><span>YOUR CASH<strong></strong></span></div>
      <div class="traffic-stop-actions"><button type="button" data-action="traffic_pay">${sign('cash')}<span></span></button><button type="button" data-action="traffic_refuse">${sign('close')} Refuse fine</button><button type="button" data-action="traffic_surrender">${sign('incident-surrender')} Surrender</button></div>
      <p class="traffic-stop-help"></p><div class="traffic-stop-timer" role="meter" aria-label="Time to pull over" aria-valuemin="0" aria-valuemax="100"><i></i></div>`;
    this.title = this.card.querySelector('.traffic-stop-title')!;
    this.phase = this.card.querySelector('.traffic-stop-phase')!;
    this.instruction = this.card.querySelector('.traffic-stop-instruction')!;
    this.list = this.card.querySelector('.traffic-stop-violations')!;
    this.amount = this.card.querySelector('.traffic-stop-total > span:first-child > strong')!;
    this.balance = this.card.querySelector('.traffic-stop-total > span:last-child > strong')!;
    this.actions = this.card.querySelector('.traffic-stop-actions')!;
    this.pay = this.card.querySelector('[data-action="traffic_pay"]')!;
    this.payLabel = this.pay.querySelector('span:last-child')!;
    this.refuse = this.card.querySelector('[data-action="traffic_refuse"]')!;
    this.surrender = this.card.querySelector('[data-action="traffic_surrender"]')!;
    this.help = this.card.querySelector('.traffic-stop-help')!;
    this.timer = this.card.querySelector('.traffic-stop-timer')!;
    this.timerBar = this.timer.querySelector('i')!;
    this.road.className = 'traffic-road-status'; this.road.hidden = true;
    this.road.innerHTML = `<span class="traffic-speed-sign" title="Posted speed limit in kilometres per hour"><small>LIMIT</small><b></b></span><span class="traffic-signal-mark" aria-hidden="true" hidden></span><span class="traffic-control-readout"><strong></strong><small></small></span>`;
    this.limit = this.road.querySelector('.traffic-speed-sign b')!;
    this.signalMark = this.road.querySelector('.traffic-signal-mark')!;
    this.control = this.road.querySelector('.traffic-control-readout strong')!;
    this.distance = this.road.querySelector('.traffic-control-readout small')!;
    root.querySelector('.speed-row')!.insertAdjacentElement('afterend', this.road);
    this.announcement.className = 'traffic-stop-announcement';
    this.announcement.setAttribute('role', 'status'); this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true'); root.querySelector('#hud')!.append(this.announcement);
    this.attach();
    this.compact.addEventListener('change', () => this.attach(), { signal: this.abort.signal });
  }

  private attach(): void {
    if (this.compact.matches) this.console.prepend(this.card);
    else this.wanted.append(this.card);
    this.card.dataset.placement = this.compact.matches ? 'console' : 'wanted';
  }

  update(state: GameState, playing: boolean, interactKey: string, refuseKey: string): void {
    const car = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId);
    const outside = !state.yard && !state.safehouse.inside && !state.venue && !state.rail?.ride
      && !state.lottery.vacation.trip && !state.player.swimming && !car?.flight && !car?.marine
      && state.player.health > 0 && state.recoveryTimer <= 0;
    const stop = state.trafficLaw?.stop;
    const visible = playing && outside && !!stop;
    this.card.hidden = !visible;
    this.wanted.classList.toggle('has-traffic-stop', visible);
    this.wanted.classList.toggle('traffic-stop-in-console', visible && this.compact.matches);
    const world = playableWorld(state, WORLD);
    const speedLimit = car && outside ? trafficSpeedLimitKph(car, world) : undefined;
    this.road.hidden = !playing || !car || speedLimit === undefined;
    if (!this.road.hidden && car && speedLimit !== undefined) {
      const next = trafficApproach(car, world, 75);
      const outage = next && trafficSignalOutage(state, next.approach.junction.id);
      const signal = outage === 'testing' ? 'red' : outage === 'failed' ? 'stop' : next?.approach.junction.kind === 'signal'
        ? trafficSignal(next.approach.junction, next.approach.axis, state.time) : next ? 'stop' : 'road';
      this.road.dataset.control = signal;
      this.signalMark.hidden = signal === 'road';
      if (signal !== 'road') setSign(this.signalMark, signal === 'stop' ? 'stop-junction'
        : signal === 'red' ? 'signal-stop' : signal === 'amber' ? 'signal-wait' : 'signal-go');
      this.road.classList.toggle('over-limit', Math.abs(car.speed) * 3.6 > speedLimit + 1);
      setText(this.limit, String(speedLimit));
      setText(this.control, outage ? outage === 'testing' ? 'SIGNAL TEST · RED LIGHT' : 'SIGNAL OUT · ALL-WAY STOP'
        : signal === 'red' ? 'RED LIGHT' : signal === 'amber' ? 'AMBER LIGHT'
        : signal === 'green' ? 'GREEN LIGHT' : signal === 'stop' ? 'ALL-WAY STOP' : 'KEEP RIGHT');
      setText(this.distance, next ? `${Math.max(0, Math.ceil(next.distance))} M TO STOP LINE` : 'KM/H · POSTED LIMIT');
      this.road.setAttribute('aria-label', `Speed limit ${speedLimit} kilometres per hour. ${this.control.textContent}. ${this.distance.textContent}.`);
    }
    if (!visible || !stop) { this.announcementKey = ''; this.citationKey = ''; return; }
    this.card.dataset.phase = stop.phase;
    const citation = stop.phase === 'citation', custody = stop.phase === 'custody', contact = stop.phase === 'contact';
    const canPay = state.player.cash >= stop.fine;
    const label = custody ? 'CUSTODY REQUESTED' : citation ? 'TRAFFIC CITATION' : contact ? 'REMAIN STOPPED' : 'PULL OVER SAFELY';
    setText(this.title, label);
    setText(this.phase, custody ? 'UNPAID' : citation ? 'REVIEW' : contact ? 'OFFICER' : 'POLICE');
    setText(this.instruction, custody
      ? `${stop.reason === 'refused' ? 'You refused the citation.' : 'You cannot cover the fine.'} ${stop.instruction}`
      : citation ? 'Review the witnessed offences. Pay the fine to be released.'
      : stop.instruction);
    const citationKey = stop.violations.map(item => `${item.id}/${item.fine}`).join('|');
    if (citationKey !== this.citationKey) {
      this.citationKey = citationKey; this.list.replaceChildren();
      for (const item of stop.violations) {
        const row = document.createElement('li'), name = document.createElement('span'), fine = document.createElement('b');
        name.textContent = item.label; fine.textContent = money(item.fine); row.append(name, fine); this.list.append(row);
      }
    }
    this.list.hidden = !citation && !custody;
    (this.amount.parentElement!.parentElement as HTMLElement).hidden = !citation && !custody;
    setText(this.amount, money(stop.fine)); setText(this.balance, money(state.player.cash));
    this.balance.classList.toggle('insufficient', !canPay);
    this.actions.hidden = !citation && !custody;
    this.pay.hidden = !citation; this.refuse.hidden = !citation; this.surrender.hidden = !custody;
    setText(this.payLabel, canPay ? `Pay ${money(stop.fine)}` : 'Cannot pay · accept custody');
    setText(this.help, custody ? `${interactKey} · Surrender. Remain still to accept arrest. Arrest restores your checkpoint.`
      : citation ? `${interactKey} · ${canPay ? 'Pay fine' : 'Cannot pay'}   ${refuseKey} · Refuse fine`
      : contact ? 'A traffic citation can be settled without arrest.' : 'Ignoring the stop can lead to pursuit.');
    this.timer.hidden = stop.phase !== 'pull-over';
    if (!this.timer.hidden) {
      const percent = Math.max(0, Math.min(100, (stop.deadline - state.time) / Math.max(1, stop.deadline - stop.startedAt) * 100));
      this.timerBar.style.width = `${percent.toFixed(1)}%`;
      this.timer.setAttribute('aria-valuenow', String(Math.round(percent)));
      this.timer.setAttribute('aria-valuetext', `${Math.max(0, Math.ceil(stop.deadline - state.time))} seconds to pull over`);
    }
    const key = `${stop.startedAt}/${stop.phase}/${citationKey}`;
    if (key !== this.announcementKey) {
      this.announcementKey = key;
      this.announcement.textContent = `${label}. ${this.instruction.textContent} ${citation || custody ? `Fine ${money(stop.fine)}. Available cash ${money(state.player.cash)}. ${this.help.textContent}` : ''}`;
    }
  }

  dispose(): void {
    this.abort.abort(); this.card.remove(); this.road.remove(); this.announcement.remove();
    this.wanted.classList.remove('has-traffic-stop', 'traffic-stop-in-console');
  }
}
