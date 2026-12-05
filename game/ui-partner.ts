import { partnerView } from './core/partner';
import type { GameState } from './core/types';
import type { PartnerAction, PartnerStatus, PartnerView } from './partner-types';
import { setSign, sign, type Sign } from './ui-art';
import { menuHeading } from './ui-menu-print';
import './partner.css';

const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const distanceLabel = (distance: number): string => !Number.isFinite(distance) ? ''
  : distance < 8 ? 'NEARBY' : distance < 1_000 ? `${Math.round(distance)} M` : `${(distance / 1_000).toFixed(1)} KM`;
const togetherTime = (seconds: number): string => seconds < 60 ? '<1 min' : seconds < 3_600 ? `${Math.floor(seconds / 60)} min`
  : `${Math.floor(seconds / 3_600)} h ${Math.floor(seconds % 3_600 / 60)} min`;
const tally = (count: number, word: string) => `${count.toLocaleString('en-US')} ${word}${count === 1 ? '' : 's'}`;
/** Only conditions that need a response add another line to the street card. */
const ACTION_NEEDED = new Set<PartnerStatus>(['rendezvous', 'separated', 'waiting', 'boarding', 'downed', 'reviving']);
const STATUS_SIGNS: Record<PartnerStatus, Sign> = {
  idle: 'ride-crew', rendezvous: 'ride-meet', following: 'ride-follow', holding: 'ride-hold',
  boarding: 'ride-board', riding: 'ride-seat', separated: 'locate', defending: 'ride-guard',
  downed: 'ride-rescue', reviving: 'ride-rescue', waiting: 'ride-standby', travelling: 'ride-cab', standby: 'ride-standby',
};
const COMMAND_SIGNS: Record<PartnerAction, Sign> = {
  invite: 'ride-meet', summon: 'ride-cab', follow: 'ride-follow', hold: 'ride-hold',
  defensive: 'ride-guard', passive: 'ride-quiet', track: 'locate', dismiss: 'ride-part-ways',
};
const meetingNotes = { invite: 'Meet on foot at their location.', summon: 'They take a cab to meet you.' } as const;

const choice = (action: keyof typeof meetingNotes) => `<button type="button" class="partner-option partner-choice" id="partner-command-${action}"
  data-action="partner-command" data-value="${action}" aria-labelledby="partner-choice-label-${action}" aria-describedby="partner-note-${action}">
  <span class="partner-choice-stamp">${sign(COMMAND_SIGNS[action])}</span>
  <span class="partner-choice-copy"><strong id="partner-choice-label-${action}" data-partner-label></strong><small id="partner-note-${action}">${meetingNotes[action]}</small></span>${sign('right')}</button>`;
const segment = (action: 'follow' | 'hold' | 'defensive' | 'passive') => `<button type="button" class="partner-option partner-segment" id="partner-command-${action}"
  data-action="partner-command" data-value="${action}" aria-pressed="false">${sign(COMMAND_SIGNS[action])}<span data-partner-label></span></button>`;
const link = (action: 'track' | 'dismiss') => `<button type="button" class="text-button" id="partner-command-${action}"
  data-action="partner-command" data-value="${action}"><span id="partner-link-${action}" aria-hidden="true" data-sign="${COMMAND_SIGNS[action]}">${sign(COMMAND_SIGNS[action])}</span><span data-partner-label></span></button>`;
const notice = (id: string, icon: Sign) => `<p id="${id}" class="partner-notice" role="status" aria-atomic="true" hidden>${sign(icon)}<span id="${id}-text"></span></p>`;

export const partnerDialog = `<section id="partner-screen" class="modal partner-panel" role="dialog" aria-modal="true" aria-labelledby="partner-title" hidden>
  ${menuHeading('ride-together', 'partner-title', 'Ride Together', 'Mara &amp; Kian / Free roam', 'Close Ride Together')}
  <div class="partner-body">
    <section class="partner-card" aria-labelledby="partner-name">
      <div class="partner-card-head">
        <span id="partner-status-mark" class="partner-stamp" aria-hidden="true"></span>
        <div class="partner-identity"><h3 id="partner-name"></h3><span id="partner-status"></span></div>
        <div class="partner-readout" id="partner-readout" hidden><small id="partner-readout-label"></small><b id="partner-distance"></b></div>
      </div>
      <p id="partner-detail" class="partner-detail"></p>
      <div class="partner-meter" id="partner-health-section" hidden>
        <div class="condition-label"><span>Condition</span><b id="partner-health-value"></b></div>
        <div id="partner-health" class="condition-track" role="meter" aria-label="Partner health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div>
      </div>
      <div class="partner-meter partner-recovery" id="partner-rescue-section" hidden>
        <div class="condition-label"><span>Helping up</span><b id="partner-rescue-value"></b></div>
        <div id="partner-rescue" class="condition-track" role="progressbar" aria-label="Helping your partner" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>
      </div>
    </section>
    ${notice('partner-availability', 'lock')}
    <div id="partner-meeting" class="partner-options">${choice('invite')}${choice('summon')}</div>
    <div id="partner-orders">
      <h3 id="partner-movement-heading">Movement</h3>
      <div class="partner-segments" role="group" aria-labelledby="partner-movement-heading">${segment('follow')}${segment('hold')}</div>
      <h3 id="partner-stance-heading">If trouble starts</h3>
      <div class="partner-segments" role="group" aria-labelledby="partner-stance-heading">${segment('defensive')}${segment('passive')}</div>
      ${notice('partner-order-note', 'alert')}
    </div>
    ${notice('partner-message', 'alert')}
    <div id="partner-links" class="partner-links">${link('track')}${link('dismiss')}</div>
    <p id="partner-help" class="partner-help"></p>
    <p id="partner-record" class="partner-record" hidden>${sign('journal')}<span id="partner-record-text"></span></p>
  </div>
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
  private touchInput = this.touch.matches;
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
    this.hud.innerHTML = `<button type="button" class="partner-hud-open" data-action="partner" aria-label="Open Ride Together" aria-controls="partner-screen" aria-haspopup="dialog" aria-describedby="partner-hud-name partner-hud-status partner-hud-distance">
        <span id="partner-hud-mark" class="partner-stamp" aria-hidden="true"></span><b id="partner-hud-name"></b><span id="partner-hud-distance"></span>${sign('right')}</button>
      <div class="condition-label"><span id="partner-hud-status"></span><b id="partner-hud-health-value"></b></div>
      <div id="partner-hud-health" class="condition-track" role="meter" aria-label="Partner health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div>
      <div id="partner-hud-rescue" class="condition-track partner-recovery" role="progressbar" aria-label="Helping your partner" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></div>
      <p id="partner-hud-detail" class="partner-hud-detail" hidden></p>
      <div class="partner-hud-actions">
        <button type="button" id="partner-hud-order" data-action="partner-command" data-value="hold"><span id="partner-hud-order-sign" aria-hidden="true"></span><span id="partner-hud-order-label"></span></button>
        <button type="button" id="partner-hud-track" data-action="partner-command" data-value="track">${sign('locate')}<span id="partner-hud-track-label">Locate</span></button>
      </div>`;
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
      const box = entry.borderBoxSize?.[0], width = box?.inlineSize ?? entry.contentRect.width;
      // Interior HUDs hide the vehicle readout while the partner may still be waiting outside.
      if (width <= 0) return;
      const style = getComputedStyle(vehicle);
      this.hud.style.setProperty('--partner-vehicle-height', `${Math.ceil(box?.blockSize ?? entry.contentRect.height)}px`);
      this.hud.style.setProperty('--partner-vehicle-width', `${Math.ceil(width)}px`);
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
  get interactionLabel(): string { return this.touchInput ? 'USE' : this.interactionKey; }
  private where(view: PartnerView): string {
    return view.active ? distanceLabel(view.distance) : view.pending === 'come' ? (view.eta > 0 ? `${view.eta} SEC` : 'DUE NOW') : '';
  }

  render(state: GameState): void {
    const view = partnerView(state), joined = view.phase === 'together', idle = view.phase === 'idle';
    const downed = view.status === 'downed' || view.status === 'reviving';
    this.panel.dataset.urgent = String(downed);
    this.set('partner-name', view.name);
    this.set('partner-status', view.statusLabel);
    setSign(this.nodes['partner-status-mark'], STATUS_SIGNS[view.status]);
    const where = this.where(view);
    this.nodes['partner-readout'].hidden = !where;
    this.set('partner-readout-label', view.pending === 'come' ? 'Cab ETA' : 'Distance');
    this.set('partner-distance', where);
    this.nodes['partner-health-section'].hidden = !view.active;
    this.set('partner-health-value', `${Math.ceil(view.health)}%`);
    this.meter('partner-health', view.health);
    // Only the meeting choices depend on availability, so its reason sits right above them, once.
    const reason = idle && !view.pending ? view.unavailableReason : null;
    this.nodes['partner-availability'].hidden = !reason;
    this.set('partner-availability-text', reason ?? '');
    const detail = downed ? `Get close and hold ${this.interactionLabel} to help ${view.name} up. Stay still and out of danger.`
      : view.pending === 'come' ? (state.player.vehicleId ? `Stop on a clear street so ${view.name} can join you.` : `${view.name} will get out nearby and meet you on foot.`)
      : view.detail && view.detail !== reason ? view.detail
      : idle && !view.pending && !reason ? `${view.name} follows you on foot, rides in your passenger seat and helps in a fight.` : '';
    this.nodes['partner-detail'].hidden = !detail;
    this.set('partner-detail', detail);
    this.nodes['partner-rescue-section'].hidden = !downed;
    this.set('partner-rescue-value', `${Math.round(view.rescueProgress * 100)}%`);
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
    this.set('partner-order-note-text', orderNote);
    this.nodes['partner-links'].hidden = !view.active && !view.pending;
    this.nodes['partner-message'].hidden = !this.refusal;
    this.set('partner-message-text', this.refusal);
    setSign(this.nodes['partner-link-dismiss'], downed ? 'medic' : view.pending === 'come' ? 'close' : 'ride-part-ways');
    const order = this.touchInput ? 'the partner button' : this.commandKey;
    this.nodes['partner-help'].hidden = downed || !!view.pending;
    this.set('partner-help', joined
      ? `On foot, ${order} switches between follow and wait. In a vehicle, stop and sound the horn to call ${view.name} to the door. Switching characters next to ${view.name} trades places.`
      : 'Outings pause for story scenes, jobs and trips, then pick up again when you are back on the street.');
    const stats = view.stats;
    this.nodes['partner-record'].hidden = stats.outings === 0;
    if (stats.outings) {
      const record = [tally(stats.outings, 'outing'), togetherTime(stats.togetherSeconds)];
      if (stats.assists) record.push(tally(stats.assists, 'assist'));
      if (stats.revives) record.push(tally(stats.revives, 'rescue'));
      this.set('partner-record-text', 'Together so far · ' + record.join(' · '));
    }
  }

  /** Command feedback for the open panel. An empty message clears it. */
  feedback(message: string): void { this.refusal = message; }

  update(state: GameState, screen: string, interactionKey = 'E', commandKey = 'Q', gamepad = false): void {
    this.touchInput = this.touch.matches && !gamepad;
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
    setSign(this.nodes['partner-hud-mark'], STATUS_SIGNS[view.status]);
    this.set('partner-hud-name', view.name);
    this.set('partner-hud-distance', this.where(view));
    this.set('partner-hud-status', view.statusLabel);
    this.set('partner-hud-health-value', downed ? `Help up ${Math.round(view.rescueProgress * 100)}%` : view.active ? `${Math.ceil(view.health)}%` : '');
    this.nodes['partner-hud-health'].hidden = !view.active || downed;
    this.meter('partner-hud-health', view.health);
    const detail = downed ? `Hold ${this.interactionLabel} beside ${view.name} to help them up.` : ACTION_NEEDED.has(view.status) ? view.detail : '';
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
    setSign(this.nodes['partner-hud-order-sign'], COMMAND_SIGNS[orderAction]);
    this.set('partner-hud-order-label', this.touchInput || !!state.player.vehicleId ? words : `${commandKey} · ${words}`);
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
