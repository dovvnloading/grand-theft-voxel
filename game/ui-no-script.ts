import type { NoScriptStatus } from './no-script';
import { setSign, sign, type Sign } from './ui-art';
import './no-script.css';

export interface NoScriptKeys { interact: string; command: string; surrender: string }
const labels: Record<NoScriptStatus['phase'], string> = {
  ready: 'NO SCRIPT', robbery: 'ROBBERY', standoff: 'STANDOFF', escape: 'GET CLEAR', recovering: 'SHOP RECOVERING',
};
const phaseSigns: Record<NoScriptStatus['phase'], Sign> = {
  ready: 'incident-register', robbery: 'incident-takings', standoff: 'incident-standoff',
  escape: 'incident-exit', recovering: 'incident-shutter',
};
const text = (element: HTMLElement, value: string): void => {
  if (element.textContent !== value) element.textContent = value;
};

/** Contextual presentation only: every button feeds the ordinary input router. */
export class NoScriptUI {
  private readonly card = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly nodes: Record<string, HTMLElement> = {};
  private lastAnnouncement = '';

  constructor(root: HTMLElement) {
    this.card.className = 'no-script-hud'; this.card.hidden = true;
    this.card.setAttribute('aria-label', 'Current confrontation');
    this.card.innerHTML = `<header class="no-script-heading"><span class="no-script-phase"><span data-ns="phase-mark" aria-hidden="true"></span><span data-ns="phase">NO SCRIPT</span></span><span data-ns="loot" class="no-script-loot">${sign('incident-takings')}<span data-ns="amount"></span></span></header>
      <strong data-ns="title" class="no-script-title"></strong><p data-ns="detail" class="no-script-detail"></p>
      <p data-ns="hostage" class="no-script-hostage" hidden>${sign('witness')}<span data-ns="hostage-label"></span></p><div class="no-script-actions">
        <button type="button" data-ns="primary" data-drive="interact"><kbd data-ns="primary-key">E</kbd><span data-ns="primary-label"></span></button>
        <button type="button" data-ns="secondary" data-drive="command"><kbd data-ns="secondary-key">Q</kbd><span data-ns="secondary-label"></span></button>
        <button type="button" data-ns="surrender" class="no-script-surrender" data-drive="no-script-surrender">${sign('incident-surrender')}<kbd data-ns="surrender-key">Q + E</kbd><span data-ns="surrender-label">Hold to surrender</span></button></div>`;
    this.card.querySelectorAll<HTMLElement>('[data-ns]').forEach(node => { this.nodes[node.dataset.ns!] = node; });
    this.announcement.className = 'no-script-announcement';
    this.announcement.setAttribute('role', 'status'); this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true');
    const anchor = root.querySelector<HTMLElement>('.field-console .bottom-center')
      ?? root.querySelector<HTMLElement>('.field-console') ?? root.querySelector<HTMLElement>('#hud') ?? root;
    anchor.prepend(this.card); root.append(this.announcement);
  }

  update(status: NoScriptStatus | null, playing: boolean, keys: NoScriptKeys): void {
    this.card.hidden = !playing || !status;
    if (!playing || !status) { this.lastAnnouncement = ''; text(this.announcement, ''); return; }
    this.card.dataset.phase = status.phase;
    const n = this.nodes, phase = labels[status.phase], carried = Math.max(0, Math.floor(status.carried));
    setSign(n['phase-mark'], phaseSigns[status.phase]);
    text(n.phase, phase); text(n.title, status.title);
    text(n.amount, carried > 0 ? `$${carried.toLocaleString('en-US')} HELD` : ''); n.loot.hidden = carried <= 0;
    text(n.detail, status.detail); n.detail.hidden = !status.detail;
    n.hostage.hidden = !status.hostageName;
    text(n['hostage-label'], status.hostageName ? `${status.hostageName} · release available` : '');
    n.primary.hidden = !status.interaction; n.secondary.hidden = !status.command; n.surrender.hidden = !status.canSurrender;
    text(n['primary-label'], status.interaction ?? 'Use'); text(n['secondary-label'], status.command ?? 'Command');
    text(n['primary-key'], keys.interact); text(n['secondary-key'], keys.command); text(n['surrender-key'], keys.surrender);
    n.primary.setAttribute('aria-label', `${status.interaction ?? 'Use'} · ${keys.interact}`);
    n.secondary.setAttribute('aria-label', `${status.command ?? 'Command'} · ${keys.command}`);
    const surrender = Math.max(0, Math.min(1, status.surrenderProgress));
    n.surrender.setAttribute('aria-label', surrender >= 1
      ? 'Surrender offered. Stay still while an officer approaches.' : `Hold ${keys.surrender} to surrender`);
    n.surrender.style.setProperty('--surrender-progress', `${(surrender * 100).toFixed(1)}%`);
    n.surrender.classList.toggle('is-held', surrender > 0);
    text(n['surrender-label'], surrender >= 1 ? 'Hands up · stay still' : surrender > 0 ? 'Keep holding · surrender' : 'Hold to surrender');
    const announcement = `${phase}. ${status.hostageName ? `${status.hostageName} is held. Release is available. ` : ''}${carried > 0 ? `${carried} dollars carried.` : ''}`;
    if (announcement !== this.lastAnnouncement) { this.lastAnnouncement = announcement; text(this.announcement, announcement); }
  }

  dispose(): void { this.card.remove(); this.announcement.remove(); }
}
