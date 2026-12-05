import { partnerView } from './core/partner';
import type { GameState } from './core/types';
import type { PartnerAction } from './partner-types';
import { interfaceArt, sign } from './ui-art';
import './partner.css';

const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const distanceLabel = (distance: number): string => !Number.isFinite(distance) ? '—'
  : distance < 8 ? 'NEARBY' : distance < 1_000 ? `${Math.round(distance)} M AWAY` : `${(distance / 1_000).toFixed(1)} KM AWAY`;
const togetherTime = (seconds: number): string => seconds < 60 ? `${Math.floor(seconds)} SEC`
  : seconds < 3_600 ? `${Math.floor(seconds / 60)} MIN` : `${Math.floor(seconds / 3_600)}H ${Math.floor(seconds % 3_600 / 60)}M`;

const commandCopy: Record<PartnerAction, { icon: Parameters<typeof sign>[0]; detail: string }> = {
  invite: { icon: 'companion', detail: 'Arrange a meeting, then go to your partner and speak in person.' },
  summon: { icon: 'map', detail: 'They take a cab across town and find you on foot. Farther apart takes longer.' },
  follow: { icon: 'walk', detail: 'Stay close on foot. Stop a vehicle with a spare seat to travel together.' },
  hold: { icon: 'pin', detail: 'Keep this position. Come back for your partner when you are ready.' },
  defensive: { icon: 'cover', detail: 'Help against immediate threats, with a clear line of fire.' },
  passive: { icon: 'companion', detail: 'Keep weapons away and concentrate on staying together.' },
  track: { icon: 'map', detail: 'Follow the marker to your partner’s actual position.' },
  dismiss: { icon: 'left', detail: 'End this outing. You can arrange another meeting later.' },
};

function commandMarkup(action: PartnerAction): string {
  const copy = commandCopy[action];
  return `<div class="partner-command" data-partner-option="${action}">
    <button type="button" id="partner-command-${action}" data-action="partner-command" data-value="${action}"
      aria-describedby="partner-command-note-${action}">${sign(copy.icon)}<span data-partner-label></span><i class="partner-choice-mark" aria-hidden="true"></i></button>
    <p id="partner-command-note-${action}" class="partner-command-note">${copy.detail}</p>
  </div>`;
}

export const partnerDialog = `<section id="partner-screen" class="modal partner-panel" role="dialog" aria-modal="true" aria-labelledby="partner-title" hidden>
  <header class="partner-mast">
    <img class="partner-mast-art" src="${interfaceArt('display/menus/second-shift.webp')}" alt="" loading="lazy">
    <div class="partner-imprint"><span>VESPER BAY</span><b>AFTER HOURS / 02</b></div>
    <div class="partner-mast-copy"><span class="partner-kicker">MARA &amp; KIAN</span><h2 id="partner-title">Ride together.</h2><p>Meet up. Watch each other’s back. Make it home.</p></div>
    <button type="button" class="partner-close" data-action="close" aria-label="Close Ride Together">${sign('close')}<span>Close</span></button>
  </header>
  <div class="partner-pages" data-scroll-panel tabindex="0" aria-label="Partner details and commands">
    <aside class="partner-dossier" aria-labelledby="partner-name">
      <div class="partner-id-card">
        <div class="partner-card-top"><span>YOUR PARTNER</span><span id="partner-file-number">02 / K</span></div>
        <div class="partner-identity"><span id="partner-monogram" class="partner-monogram" aria-hidden="true">K</span><div><span id="partner-lead-note" class="partner-lead-note">MARA’S PARTNER</span><h3 id="partner-name">Kian</h3><p id="partner-profile-line">A familiar face in an unfamiliar street.</p></div></div>
        <div class="partner-card-status"><span id="partner-status" class="partner-status"></span><span id="partner-distance" class="partner-distance"></span></div>
        <div id="partner-health-section" class="partner-health-section"><div class="partner-health-heading"><span>PARTNER CONDITION</span><b id="partner-health-value">100%</b></div><div id="partner-health" class="partner-meter" role="meter" aria-label="Partner health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div></div>
        <div id="partner-rescue-section" class="partner-rescue-section" hidden><p id="partner-rescue-text"></p><div id="partner-rescue" class="partner-meter partner-rescue-meter" role="progressbar" aria-label="Helping your partner" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div>
        <p id="partner-detail" class="partner-detail"></p>
      </div>
      <div class="partner-note"><span>THE ARRANGEMENT</span><p id="partner-arrangement">You meet in person. You leave together.</p><i aria-hidden="true">M + K</i></div>
      <section class="partner-record" aria-labelledby="partner-record-title"><h4 id="partner-record-title">Miles become memories.</h4><dl>
        <div><dt>OUTINGS</dt><dd id="partner-record-outings">0</dd></div><div><dt>TIME TOGETHER</dt><dd id="partner-record-time">0 SEC</dd></div>
        <div><dt>COMBAT ASSISTS</dt><dd id="partner-record-assists">0</dd></div><div><dt>PARTNER RESCUES</dt><dd id="partner-record-revives">0</dd></div>
      </dl></section>
    </aside>
    <div class="partner-orders">
      <div class="partner-orders-heading"><span class="partner-sheet-number">01</span><div><h3 id="partner-orders-title">Make a plan.</h3><p id="partner-orders-intro">Bring the other lead along for a night in the city.</p></div></div>
      <p id="partner-availability" class="partner-availability" role="status" hidden></p>
      <section id="partner-meeting" class="partner-command-section"><div class="partner-command-pair">${commandMarkup('invite')}${commandMarkup('summon')}</div></section>
      <section id="partner-movement" class="partner-command-section" aria-labelledby="partner-movement-heading"><h4 id="partner-movement-heading">Where we go</h4><div class="partner-command-pair" role="group" aria-label="Partner movement">${commandMarkup('follow')}${commandMarkup('hold')}</div></section>
      <section id="partner-approach" class="partner-command-section" aria-labelledby="partner-approach-heading"><h4 id="partner-approach-heading">If trouble finds us</h4><div class="partner-command-pair" role="group" aria-label="Partner combat stance">${commandMarkup('defensive')}${commandMarkup('passive')}</div></section>
      <section id="partner-navigation" class="partner-command-section partner-navigation"><div class="partner-command-pair">${commandMarkup('track')}${commandMarkup('dismiss')}</div></section>
      <p id="partner-message" class="partner-message" role="status" aria-live="polite" aria-atomic="true" hidden></p>
      <div class="partner-field-note"><span>${sign('companion')} OUT ON THE STREET</span><p id="partner-field-instructions">Meet your partner on foot and use the interaction prompt to join up.</p><p id="partner-boundary-note">Your partner needs an actual place to stand and a spare seat to ride. If you leave them behind, the marker stays with them.</p></div>
    </div>
  </div>
  <footer class="partner-footer"><span id="partner-footer-status">TWO PEOPLE. ONE CITY.</span><span>GAME PAUSED <i aria-hidden="true">/</i> <kbd>ESC</kbd> BACK</span></footer>
</section>`;

/** A view of the partner controller. Every button goes through the game's action router. */
export class PartnerUI {
  readonly panel: HTMLElement;
  private readonly hud = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly nodes: Record<string, HTMLElement> = {};
  private readonly vehicleObserver: ResizeObserver | null;
  private readonly options = new Map<PartnerAction, { row: HTMLElement; button: HTMLButtonElement; label: HTMLElement; note: HTMLElement }>();
  private readonly touch = window.matchMedia('(pointer: coarse)');
  private lastAnnouncement = '';
  private interactionKey = 'E';
  private commandKey = 'Q';

  constructor(root: HTMLElement) {
    const panel = root.querySelector<HTMLElement>('#partner-screen');
    if (!panel) throw new Error('Ride Together needs partnerDialog in the game markup.');
    this.panel = panel;
    this.hud.className = 'partner-hud';
    this.hud.hidden = true;
    this.hud.setAttribute('aria-label', 'Partner status');
    this.hud.innerHTML = `<button type="button" class="partner-hud-open" data-action="partner" aria-label="Open partner commands" aria-controls="partner-screen" aria-haspopup="dialog">
      <span class="partner-hud-emblem" aria-hidden="true">${sign('companion')}</span><span class="partner-hud-name"><small>RIDE TOGETHER</small><b id="partner-hud-name"></b></span><span id="partner-hud-distance" class="partner-hud-distance"></span><span class="partner-hud-menu" aria-hidden="true">${sign('right')}</span></button>
      <div class="partner-hud-line"><strong id="partner-hud-status"></strong><span id="partner-hud-health-value"></span></div>
      <div id="partner-hud-health" class="partner-meter" role="meter" aria-label="Partner health" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><i></i></div>
      <p id="partner-hud-detail" class="partner-hud-detail"></p>
      <div id="partner-hud-rescue" class="partner-meter partner-rescue-meter" role="progressbar" aria-label="Helping your partner" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" hidden><i></i></div>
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
    for (const action of Object.keys(commandCopy) as PartnerAction[]) {
      const button = this.nodes[`partner-command-${action}`] as HTMLButtonElement;
      this.options.set(action, { row: button.parentElement!, button, label: button.querySelector<HTMLElement>('[data-partner-label]')!, note: this.nodes[`partner-command-note-${action}`] });
    }
    const vehicle = root.querySelector<HTMLElement>('.vehicle-cluster');
    this.vehicleObserver = vehicle && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(([entry]) => {
      const height = entry.borderBoxSize[0]?.blockSize ?? entry.contentRect.height;
      this.hud.style.setProperty('--partner-vehicle-height', `${Math.ceil(height)}px`);
    }) : null;
    if (vehicle) this.vehicleObserver?.observe(vehicle);
  }

  private set(id: string, value: string): void { text(this.nodes[id], value); }
  private meter(id: string, value: number): void {
    const node = this.nodes[id], amount = Math.round(Math.max(0, Math.min(100, value)));
    if (node.getAttribute('aria-valuenow') !== String(amount)) node.setAttribute('aria-valuenow', String(amount));
    node.querySelector<HTMLElement>('i')!.style.width = `${amount}%`;
  }

  render(state: GameState): void {
    const view = partnerView(state), joined = view.phase === 'together';
    const downed = view.status === 'downed' || view.status === 'reviving', pending = view.pending !== null;
    this.panel.dataset.lead = view.lead;
    this.panel.dataset.phase = view.phase;
    this.panel.dataset.urgent = String(downed);
    this.set('partner-file-number', view.lead === 'mara' ? '01 / M' : '02 / K');
    this.set('partner-monogram', view.name.charAt(0).toUpperCase());
    this.set('partner-name', view.name);
    this.set('partner-lead-note', view.lead === 'mara' ? 'KIAN’S PARTNER' : 'MARA’S PARTNER');
    this.set('partner-profile-line', view.lead === 'mara' ? 'She knows these streets. Give her a reason to stay.' : 'You brought him home once. There is a whole city left.');
    this.set('partner-status', view.statusLabel);
    this.set('partner-distance', view.active ? distanceLabel(view.distance) : view.pending === 'come' ? `${view.eta} SEC AWAY` : pending ? 'STANDING BY' : 'OFF DUTY');
    this.set('partner-health-value', downed ? 'NEEDS HELP' : `${Math.ceil(view.health)}%`);
    this.meter('partner-health', view.health);
    this.nodes['partner-health-section'].hidden = !view.active;
    this.nodes['partner-rescue-section'].hidden = !downed;
    this.set('partner-rescue-text', `Get close and hold ${this.touch.matches ? 'USE' : this.interactionKey} to help ${view.name} up. Stay still and out of danger.`);
    this.meter('partner-rescue', view.rescueProgress * 100);
    this.set('partner-detail', view.detail);
    this.set('partner-arrangement', downed ? 'Nobody gets left on the pavement.'
      : view.phase === 'rendezvous' ? 'A meeting is a place, not a promise. Go find each other.'
      : joined && view.order === 'hold' ? '“I’ll stay here. Come back for me.”'
      : joined ? 'One of you at the wheel. Both of you getting home.'
      : 'You meet in person. You leave together.');
    this.set('partner-orders-title', downed ? 'Get them home.' : view.phase === 'rendezvous' ? 'A place to meet.' : joined ? 'Same side. Your call.'
      : view.pending === 'come' ? 'On the way.' : pending ? 'Standing by.' : 'Make a plan.');
    this.set('partner-orders-intro', downed ? 'Your partner is hurt. The marker stays at their position.'
      : view.phase === 'rendezvous' ? `${view.name} is waiting. Meet on foot to start the outing.`
      : view.pending === 'come' ? `${view.name} finds you on foot near wherever you are when the cab arrives.`
      : pending ? `${view.name} rejoins as soon as you are back on the street between jobs.`
      : joined ? 'Give an order here, or use the quick command on the street.'
      : `Ask ${view.name} to spend some time out in the city with you.`);
    const reason = view.unavailableReason;
    this.nodes['partner-availability'].hidden = !reason;
    this.set('partner-availability', reason ?? '');
    // While a cab is coming the availability line already explains why meeting is closed.
    this.nodes['partner-meeting'].hidden = view.phase !== 'idle' || view.pending === 'come';
    this.nodes['partner-movement'].hidden = !joined;
    this.nodes['partner-approach'].hidden = !joined;
    this.nodes['partner-navigation'].hidden = !view.active && !pending;
    for (const [action, node] of this.options) {
      const command = view.commands.find(item => item.action === action);
      node.row.hidden = !command || action === 'track' && !view.active;
      if (!command) continue;
      node.button.disabled = command.disabled;
      node.button.title = command.reason ?? '';
      text(node.label, command.label);
      text(node.note, command.disabled && command.reason ? command.reason : action === 'dismiss' && downed
        ? 'End this outing and give your partner time to recover before meeting again.'
        : action === 'dismiss' && view.pending === 'come' ? `${view.name} heads home instead. You can arrange another outing later.`
        : action === 'dismiss' && pending ? `End the outing instead of waiting for ${view.name} to rejoin.` : commandCopy[action].detail);
      const selected = action === 'follow' || action === 'hold' ? joined && view.order === action
        : action === 'defensive' || action === 'passive' ? joined && view.stance === action
        : action === 'track' ? view.tracked : null;
      if (selected !== null) node.button.setAttribute('aria-pressed', String(selected));
      else node.button.removeAttribute('aria-pressed');
    }
    this.nodes['partner-message'].hidden = !view.lastMessage;
    this.set('partner-message', view.lastMessage);
    this.set('partner-field-instructions', joined
      ? `On foot, ${this.touch.matches ? 'use FOLLOW / WAIT' : `press ${this.commandKey}`} to ask ${view.name} to follow or hold position. In a vehicle, stop and sound the horn to call them to the passenger door.`
      : 'Meet your partner on foot and use the interaction prompt to join up.');
    this.set('partner-boundary-note', 'If you leave your partner behind, their marker stays with them. They wait outside interiors, stand by during jobs and trips, and rejoin afterwards. Switching characters beside them trades places.');
    this.set('partner-record-outings', view.stats.outings.toLocaleString('en-US'));
    this.set('partner-record-time', togetherTime(view.stats.togetherSeconds));
    this.set('partner-record-assists', view.stats.assists.toLocaleString('en-US'));
    this.set('partner-record-revives', view.stats.revives.toLocaleString('en-US'));
    this.set('partner-footer-status', view.active ? `${view.name.toUpperCase()} / ${view.statusLabel.toUpperCase()}` : 'TWO PEOPLE. ONE CITY.');
  }

  update(state: GameState, screen: string, interactionKey = 'E', commandKey = 'Q'): void {
    this.interactionKey = interactionKey; this.commandKey = commandKey;
    if (screen === 'partner') this.render(state);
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
    this.hud.dataset.phase = view.phase;
    this.hud.dataset.status = view.status;
    this.set('partner-hud-name', view.name);
    this.set('partner-hud-distance', view.pending === 'come' ? `${view.eta} SEC` : distanceLabel(view.distance));
    this.set('partner-hud-status', view.statusLabel);
    this.set('partner-hud-health-value', downed ? 'HELP NEEDED' : `${Math.ceil(view.health)}%`);
    this.set('partner-hud-detail', downed
      ? `Hold ${this.touch.matches ? 'USE' : interactionKey} beside ${view.name} to help them up.` : view.detail);
    this.meter('partner-hud-health', view.health);
    this.nodes['partner-hud-rescue'].hidden = !downed;
    this.meter('partner-hud-rescue', view.rescueProgress * 100);
    const order = this.nodes['partner-hud-order'] as HTMLButtonElement;
    const orderAction: PartnerAction = view.order === 'follow' ? 'hold' : 'follow';
    const command = view.commands.find(item => item.action === orderAction);
    order.hidden = view.phase !== 'together' || downed || !view.active;
    order.dataset.value = orderAction;
    order.disabled = !command || command.disabled;
    order.title = command?.reason ?? '';
    text(order, this.touch.matches || !!state.player.vehicleId ? orderAction === 'hold' ? 'Wait here' : 'Follow me'
      : `${commandKey} · ${orderAction === 'hold' ? 'Wait here' : 'Follow me'}`);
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
