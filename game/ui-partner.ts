import { partnerView } from './core/partner';
import type { GameState } from './core/types';
import type { PartnerAction, PartnerView } from './partner-types';
import { sign, type Sign } from './ui-art';
import { menuHeading } from './ui-menu-print';
import './partner.css';

const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const distanceLabel = (distance: number): string => !Number.isFinite(distance) ? ''
  : distance < 8 ? 'NEARBY' : distance < 1_000 ? `${Math.round(distance)} M` : `${(distance / 1_000).toFixed(1)} KM`;
const togetherTime = (seconds: number): string => seconds < 3_600 ? `${Math.max(1, Math.floor(seconds / 60))} min`
  : `${Math.floor(seconds / 3_600)} h ${Math.floor(seconds % 3_600 / 60)} min`;
const plural = (count: number, word: string) => `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;
/** Statuses whose detail tells the player what to do next. Routine ones stay off the street HUD. */
const ACTION_NEEDED = new Set(['rendezvous', 'separated', 'waiting', 'boarding', 'downed', 'reviving']);

type Choice = 'invite' | 'summon';
const CHOICES: Record<Choice, { icon: Sign; note: string }> = {
  invite: { icon: 'companion', note: 'Go to them and talk in person.' },
  summon: { icon: 'map', note: 'They take a cab and find you on foot.' },
};
const SEGMENTS: Partial<Record<PartnerAction, Sign>> = { follow: 'walk', hold: 'pin', defensive: 'cover', passive: 'companion' };

const choice = (action: Choice) => `<button type="button" class="partner-option partner-choice" id="partner-command-${action}"
  data-action="partner-command" data-value="${action}" aria-describedby="partner-note-${action}">${sign(CHOICES[action].icon)}
  <span><strong data-partner-label></strong><small id="partner-note-${action}">${CHOICES[action].note}</small></span>${sign('right')}</button>`;
const segment = (action: PartnerAction) => `<button type="button" class="partner-option partner-segment" id="partner-command-${action}"
  data-action="partner-command" data-value="${action}" aria-pressed="false">${sign(SEGMENTS[action]!)}<span data-partner-label></span></button>`;
const link = (action: PartnerAction) => `<button type="button" class="text-button" id="partner-command-${action}"
  data-action="partner-command" data-value="${action}"><span data-partner-label></span></button>`;

export const partnerDialog = `<section id="partner-screen" class="modal partner-panel" role="dialog" aria-modal="true" aria-labelledby="partner-title" hidden>
  ${menuHeading('second-shift', 'partner-title', 'Ride together', 'Mara &amp; Kian / Partner', 'Close Ride Together')}
  <div class="partner-card">
    <div class="partner-card-head">${sign('companion')}<div><strong id="partner-name"></strong><span id="partner-status"></span></div><b id="partner-distance"></b></div>
    <div id="partner-health-section"><div class="condition-label"><span>CONDITION</span><b id="partner-health-value"></b></div>
      <div id="partner-health" class="condition-track" role="meter" aria-label="Partner health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div></div>
    <p id="partner-detail" class="partner-detail"></p>
    <div id="partner-rescue" class="condition-track partner-rescue" role="progressbar" aria-label="Helping your partner" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></div>
  </div>
  <p id="partner-availability" class="partner-availability" role="status" hidden></p>
  <div id="partner-meeting" class="partner-options">${choice('invite')}${choice('summon')}</div>
  <div id="partner-orders">
    <h3 id="partner-movement-heading">MOVEMENT</h3>
    <div class="partner-segments" role="group" aria-labelledby="partner-movement-heading">${segment('follow')}${segment('hold')}</div>
    <h3 id="partner-stance-heading">IF TROUBLE STARTS</h3>
    <div class="partner-segments" role="group" aria-labelledby="partner-stance-heading">${segment('defensive')}${segment('passive')}</div>
    <p id="partner-order-note" class="partner-availability" role="status" hidden></p>
  </div>
  <p id="partner-message" class="partner-message" role="status" aria-live="polite" aria-atomic="true" hidden></p>
  <div id="partner-links" class="partner-links">${link('track')}${link('dismiss')}</div>
  <p id="partner-help" class="fine-print partner-help"></p>
  <p id="partner-record" class="fine-print partner-help" hidden></p>
</section>`;

/** A view of the partner controller. Every button goes through the game's action router. */
export class PartnerUI {
  readonly panel: HTMLElement;
  private readonly hud = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly nodes: Record<string, HTMLElement> = {};
  private readonly vehicleObserver: ResizeObserver | null;
  private readonly buttons = new Map<PartnerAction, { button: HTMLButtonElement; label: HTMLElement }>();
  private readonly touch = window.matchMedia('(pointer: coarse)');
  private lastAnnouncement = '';
  /** Why the last command from the open panel was refused; cleared by any accepted command or by closing. */
  private refusal = '';
  private interactionKey = 'E';
  private commandKey = 'Q';

  constructor(root: HTMLElement) {
    const panel = root.querySelector<HTMLElement>('#partner-screen');
    if (!panel) throw new Error('Ride Together needs partnerDialog in the game markup.');
    this.panel = panel;
    this.hud.className = 'partner-hud';
    this.hud.hidden = true;
    this.hud.setAttribute('aria-label', 'Partner status');
    this.hud.innerHTML = `<button type="button" class="partner-hud-open" data-action="partner" aria-label="Open Ride Together" aria-controls="partner-screen" aria-haspopup="dialog">
      ${sign('companion')}<b id="partner-hud-name"></b><span id="partner-hud-distance"></span>${sign('right')}</button>
      <div class="condition-label"><span id="partner-hud-status"></span><b id="partner-hud-health-value"></b></div>
      <div id="partner-hud-health" class="condition-track" role="meter" aria-label="Partner health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div>
      <p id="partner-hud-detail" class="partner-hud-detail" hidden></p>
      <div id="partner-hud-rescue" class="condition-track partner-rescue" role="progressbar" aria-label="Helping your partner" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></div>
      <div class="partner-hud-actions"><button type="button" id="partner-hud-order" data-action="partner-command" data-value="hold"></button><button type="button" id="partner-hud-track" data-action="partner-command" data-value="track">${sign('pin')}<span id="partner-hud-track-label">Locate</span></button></div>`;
    this.announcement.className = 'partner-announcement';
    this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true');
    const field = root.querySelector<HTMLElement>('.field-console');
    if (field) field.insertBefore(this.hud, field.querySelector('.vehicle-cluster'));
    else root.querySelector('#hud')?.append(this.hud);
    root.append(this.announcement);
    for (const section of [this.panel, this.hud]) {
      section.querySelectorAll<HTMLElement>('[id]').forEach(node => { this.nodes[node.id] = node; });
    }
    for (const button of this.panel.querySelectorAll<HTMLButtonElement>('[data-action="partner-command"]')) {
      this.buttons.set(button.dataset.value as PartnerAction, { button, label: button.querySelector<HTMLElement>('[data-partner-label]')! });
    }
    // The street card sits directly above the vehicle readout and takes its width and edge.
    const vehicle = root.querySelector<HTMLElement>('.vehicle-cluster');
    this.vehicleObserver = vehicle && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(([entry]) => {
      const box = entry.borderBoxSize[0], style = getComputedStyle(vehicle);
      this.hud.style.setProperty('--partner-vehicle-height', `${Math.ceil(box?.blockSize ?? entry.contentRect.height)}px`);
      this.hud.style.setProperty('--partner-vehicle-width', `${Math.ceil(box?.inlineSize ?? entry.contentRect.width)}px`);
      this.hud.style.setProperty('--partner-vehicle-right', style.right);
      this.hud.style.setProperty('--partner-vehicle-bottom', style.bottom);
    }) : null;
    if (vehicle) this.vehicleObserver?.observe(vehicle);
  }

  private set(id: string, value: string): void { text(this.nodes[id], value); }
  private meter(id: string, value: number): void {
    const node = this.nodes[id], amount = Math.round(Math.max(0, Math.min(100, value)));
    if (node.getAttribute('aria-valuenow') !== String(amount)) node.setAttribute('aria-valuenow', String(amount));
    node.querySelector<HTMLElement>('i')!.style.width = `${amount}%`;
  }
  private useKey(): string { return this.touch.matches ? 'USE' : this.interactionKey; }
  private where(view: PartnerView): string {
    return view.active ? distanceLabel(view.distance) : view.pending === 'come' ? `${view.eta} SEC` : '';
  }

  render(state: GameState): void {
    const view = partnerView(state), joined = view.phase === 'together', idle = view.phase === 'idle';
    const downed = view.status === 'downed' || view.status === 'reviving';
    this.panel.dataset.urgent = String(downed);
    this.set('partner-name', view.name);
    this.set('partner-status', view.statusLabel);
    this.set('partner-distance', this.where(view));
    this.nodes['partner-health-section'].hidden = !view.active;
    this.set('partner-health-value', `${Math.ceil(view.health)}%`);
    this.meter('partner-health', view.health);
    // Only the meeting choices depend on availability, so its reason sits right above them, once.
    const reason = idle && !view.pending ? view.unavailableReason : null;
    this.nodes['partner-availability'].hidden = !reason;
    this.set('partner-availability', reason ?? '');
    const detail = downed ? `Get close and hold ${this.useKey()} to help ${view.name} up. Stay still and out of danger.`
      : view.detail && view.detail !== reason ? view.detail
      : idle && !view.pending && !reason ? `${view.name} follows you on foot, rides in your passenger seat and helps in a fight.` : '';
    this.nodes['partner-detail'].hidden = !detail;
    this.set('partner-detail', detail);
    this.nodes['partner-rescue'].hidden = !downed;
    this.meter('partner-rescue', view.rescueProgress * 100);
    this.nodes['partner-meeting'].hidden = !idle || !!view.pending;
    this.nodes['partner-orders'].hidden = !joined || downed;
    let orderNote = '';
    for (const [action, { button, label }] of this.buttons) {
      const command = view.commands.find(item => item.action === action);
      button.hidden = !command || action === 'track' && !view.active;
      if (!command) continue;
      text(label, command.label);
      const selected = action === 'follow' || action === 'hold' ? view.order === action
        : action === 'defensive' || action === 'passive' ? view.stance === action : null;
      // A selected order is the current state, not an unavailable one; the plate shows it.
      button.disabled = command.disabled;
      button.title = selected ? '' : command.reason ?? '';
      if (selected !== null) button.setAttribute('aria-pressed', String(selected));
      if (selected === false && command.disabled && command.reason) orderNote ||= command.reason;
      if (action === 'track') button.setAttribute('aria-pressed', String(view.tracked));
    }
    this.nodes['partner-order-note'].hidden = !orderNote;
    this.set('partner-order-note', orderNote);
    this.nodes['partner-links'].hidden = !view.active && !view.pending;
    this.nodes['partner-message'].hidden = !this.refusal;
    this.set('partner-message', this.refusal);
    const order = this.touch.matches ? 'the FOLLOW / WAIT button' : this.commandKey;
    this.nodes['partner-help'].hidden = downed;
    this.set('partner-help', joined
      ? `On foot, ${order} switches between follow and wait. In a vehicle, stop and sound the horn to call ${view.name} to the door. Switching characters next to ${view.name} trades places.`
      : 'Outings pause for story scenes, jobs and trips, then pick up again when you are back on the street.');
    const stats = view.stats;
    this.nodes['partner-record'].hidden = stats.outings === 0;
    this.set('partner-record', `Together so far: ${plural(stats.outings, 'outing')} · ${togetherTime(stats.togetherSeconds)}`
      + (stats.assists ? ` · ${plural(stats.assists, 'assist')}` : '') + (stats.revives ? ` · ${plural(stats.revives, 'rescue')}` : ''));
  }

  /** Command feedback for the open panel. An empty message clears it. */
  feedback(message: string): void { this.refusal = message; }

  update(state: GameState, screen: string, interactionKey = 'E', commandKey = 'Q'): void {
    this.interactionKey = interactionKey; this.commandKey = commandKey;
    if (screen === 'partner') this.render(state);
    else this.refusal = '';
    // Skip the per-frame view entirely while nothing is arranged.
    const partner = state.partner;
    if (screen !== 'partner' && (!partner || partner.phase === 'idle' && !partner.resume)) {
      if (!this.hud.hidden) { this.hud.hidden = true; this.lastAnnouncement = ''; text(this.announcement, ''); }
      return;
    }
    const view = partnerView(state), downed = view.status === 'downed' || view.status === 'reviving';
    const visible = (view.active || view.pending === 'come') && screen === 'game' && !state.recoveryTimer && !state.yard && !state.lottery.vacation.trip;
    this.hud.hidden = !visible;
    if (!visible) {
      this.lastAnnouncement = '';
      text(this.announcement, '');
      return;
    }
    this.hud.dataset.urgent = String(downed);
    this.set('partner-hud-name', view.name);
    this.set('partner-hud-distance', this.where(view));
    this.set('partner-hud-status', view.statusLabel);
    this.set('partner-hud-health-value', view.active ? `${Math.ceil(view.health)}%` : '');
    this.nodes['partner-hud-health'].hidden = !view.active;
    this.meter('partner-hud-health', view.health);
    const detail = downed ? `Hold ${this.useKey()} beside ${view.name} to help them up.` : ACTION_NEEDED.has(view.status) ? view.detail : '';
    this.nodes['partner-hud-detail'].hidden = !detail;
    this.set('partner-hud-detail', detail);
    this.nodes['partner-hud-rescue'].hidden = !downed;
    this.meter('partner-hud-rescue', view.rescueProgress * 100);
    const order = this.nodes['partner-hud-order'] as HTMLButtonElement;
    const orderAction: PartnerAction = view.order === 'follow' ? 'hold' : 'follow';
    const command = view.commands.find(item => item.action === orderAction);
    order.hidden = view.phase !== 'together' || downed || !view.active;
    order.dataset.value = orderAction;
    order.disabled = !command || command.disabled;
    order.title = command?.reason ?? '';
    const words = orderAction === 'hold' ? 'Wait here' : 'Follow me';
    text(order, this.touch.matches || !!state.player.vehicleId ? words : `${commandKey} · ${words}`);
    const track = this.nodes['partner-hud-track'] as HTMLButtonElement;
    const tracking = view.commands.find(item => item.action === 'track');
    track.disabled = !tracking || tracking.disabled;
    track.hidden = !view.active;
    track.title = tracking?.reason ?? '';
    track.setAttribute('aria-label', tracking?.label ?? 'Locate partner');
    track.setAttribute('aria-pressed', String(view.tracked));
    this.set('partner-hud-track-label', view.tracked ? 'Clear route' : 'Locate');
    const status = `${view.name}: ${view.statusLabel}. ${downed ? 'Get close and hold the interaction button to help.' : ''}`;
    if (status !== this.lastAnnouncement) {
      this.lastAnnouncement = status;
      text(this.announcement, status);
    }
  }

  dispose(): void {
    this.vehicleObserver?.disconnect();
    this.hud.remove(); this.announcement.remove();
  }
}
