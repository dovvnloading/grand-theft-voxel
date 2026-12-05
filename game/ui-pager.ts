import { sign } from './ui-art';
import { otherLead, pagerArrangement, pagerCallReason, pagerCallbacks, pagerMessages, pagerUnread, pagerWaypoint } from './core/pager';
import { nearestPayphone, payphoneBearing } from './payphones';
import { activeProtagonist } from './protagonists';
import type { GameState, Vec2 } from './core/types';
import type { PagerMessage } from './pager-types';

const esc = (value: string) => value.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
const pad = (n: number) => String(n).padStart(2, '0');

export const pagerDialog = `<section id="pager-screen" class="modal pager-screen" role="dialog" aria-modal="true" aria-labelledby="pager-title" hidden>
  <header class="pager-head"><span class="pager-brand">${sign('belt-pager')}<b id="pager-title">PAGER</b><i id="pager-owner">MARA</i></span>
    <button type="button" class="pager-close" data-action="close" aria-label="Close pager">${sign('close')}Close</button></header>
  <div class="pager-body">
    <ol id="pager-list" class="pager-list" aria-label="Messages"></ol>
    <div class="pager-device"><div id="pager-lcd" class="pager-lcd" aria-live="polite"></div><div id="pager-actions" class="pager-actions"></div></div>
  </div>
  <footer id="pager-footer" class="pager-footer"></footer>
</section>`;

export const pagerGlanceMarkup = `<div id="pager-glance" class="pager-glance" role="status" aria-live="polite" hidden></div>`;

/** The device face, laid out exactly as the design mockup. */
export function pagerFace(m: PagerMessage): string {
  return `<p class="lcd-brand">VESPER TELECOM</p>`
    + `<p class="lcd-stamp">${esc(m.clock)} — ${m.status === 'unread' ? 'NEW ' : ''}MESSAGE ${pad(m.number)}</p>`
    + `<p class="lcd-phone">${esc(m.phone)}</p>`
    + `<p class="lcd-from" data-priority="${m.priority}">${m.priority}${m.sender ? ' · ' + esc(m.sender) : ''}</p>`
    + `<div class="lcd-body">${m.lines.map(line => `<p>${esc(line)}</p>`).join('')}</div>`
    + (m.note ? `<p class="lcd-note">${esc(m.note)}</p>` : '');
}

function stateLabel(m: PagerMessage, arranged: boolean): string {
  if (m.status === 'unread') return 'NEW';
  if (m.status === 'resolved') return 'SETTLED';
  if (m.status === 'lapsed') return 'LAPSED';
  if (m.status === 'called') return arranged ? 'ARRANGED' : 'CALLED';
  return m.callback ? 'CALL BACK' : 'READ';
}

export type PagerMode = 'device' | 'phone';

/** Device, dial screen and HUD glance. Buttons use data-action, so the game routes every press. */
export class PagerPanel {
  mode: PagerMode = 'device';
  selected: number | null = null;
  phoneLabel = '';
  flash = '';
  /** A payphone the player asked the device to point at. */
  phoneTarget: (Vec2 & { label: string }) | null = null;
  private glanceUntil = 0;
  private badgeCount = -1;
  /** The keyboard key that opens the pager, kept in step with the bindings. */
  key = 'P';

  private el(id: string): HTMLElement { return document.getElementById(id)!; }
  private now(): number { return performance.now() / 1000; }

  open(mode: PagerMode, phoneLabel = ''): void {
    this.mode = mode; this.phoneLabel = phoneLabel; this.flash = '';
  }

  /** Picks the message the device shows and returns it, so opening the pager reads it. */
  select(state: GameState): number | null {
    const messages = pagerMessages(state);
    if (this.selected === null || !messages.some(m => m.id === this.selected)) this.selected = messages[0]?.id ?? null;
    return this.selected;
  }

  render(state: GameState): void {
    const lead = activeProtagonist(state);
    this.el('pager-title').textContent = this.mode === 'phone' ? 'PAYPHONE' : 'PAGER';
    this.el('pager-owner').textContent = this.mode === 'phone' ? this.phoneLabel.toUpperCase() : `${lead.toUpperCase()}’S PAGER`;
    this.el('pager-screen').dataset.mode = this.mode;
    if (this.mode === 'phone') this.renderPhone(state); else this.renderDevice(state);
  }

  private renderDevice(state: GameState): void {
    const messages = pagerMessages(state);
    this.select(state);
    this.el('pager-list').innerHTML = messages.length ? messages.map(m => `<li><button type="button" class="pager-item" data-action="pager-select" data-value="${m.id}" aria-pressed="${m.id === this.selected}" data-status="${m.status}">`
      + `<span class="pager-number">${pad(m.number)}</span><span class="pager-sender">${esc(m.sender || m.phone)}</span>`
      + `<span class="pager-state">${stateLabel(m, !!pagerArrangement(state, m.id))}</span><time>${esc(m.clock)}</time></button></li>`).join('')
      : '<li class="pager-empty">NO MESSAGES</li>';
    const m = messages.find(item => item.id === this.selected) ?? null;
    this.el('pager-lcd').innerHTML = m ? pagerFace(m) : '<p class="lcd-brand">VESPER TELECOM</p><p class="lcd-stamp">NO MESSAGES</p>';
    const actions: string[] = [];
    if (m) {
      const arrangement = pagerArrangement(state, m.id);
      if (arrangement?.place) actions.push(state.pager.tracked === m.id
        ? `<button type="button" data-action="pager-track" data-value="0">Stop following ${esc(arrangement.place.label)}</button>`
        : `<button type="button" data-action="pager-track" data-value="${m.id}">Follow · ${esc(arrangement.place.label)}</button>`);
      if (m.callback && (m.status === 'unread' || m.status === 'read') && !arrangement)
        actions.push('<button type="button" data-action="pager-nearest">Route to the nearest payphone</button>');
      const storyOpen = m.source === 'story' && m.status !== 'resolved' && m.status !== 'lapsed' && m.data.story !== 'ca';
      if (!arrangement && !storyOpen) actions.push(`<button type="button" data-action="pager-erase" data-value="${m.id}">Erase message</button>`);
    }
    this.el('pager-actions').innerHTML = actions.join('');
    this.el('pager-footer').innerHTML = this.footer(state);
  }

  private renderPhone(state: GameState): void {
    const calls = pagerCallbacks(state);
    this.el('pager-list').innerHTML = calls.length ? calls.map(m => {
      const reason = pagerCallReason(state, m);
      return `<li><button type="button" class="pager-item pager-dial" data-action="pager-call" data-value="${m.id}"${reason ? ' disabled' : ''}>`
        + `<span class="pager-number">${esc(m.phone)}</span><span class="pager-sender">${esc(m.sender || 'UNLISTED')}</span>`
        + `<span class="pager-state">${esc(reason ?? (m.alone ? 'CALL WHEN ALONE' : 'DIAL'))}</span><time>${pad(m.number)}</time></button></li>`;
    }).join('') : '<li class="pager-empty">NOBODY TO CALL BACK</li>';
    const first = calls.find(m => !pagerCallReason(state, m)) ?? calls[0];
    this.el('pager-lcd').innerHTML = first ? pagerFace(first) : '<p class="lcd-brand">VESPER TELECOM</p><p class="lcd-stamp">NO PAGES TO RETURN</p>';
    this.el('pager-actions').innerHTML = '<button type="button" data-action="close">Hang up</button>';
    this.el('pager-footer').innerHTML = this.flash ? `<strong>${esc(this.flash)}</strong>` : '<span>Choose a number to ring back. Calls play out on the street.</span>';
  }

  private footer(state: GameState): string {
    const parts: string[] = [];
    const near = nearestPayphone(state);
    if (near) parts.push(`<span>${sign('phone')} NEAREST PAYPHONE · ${Math.round(near.distance)} M ${payphoneBearing(state.player, near.phone)}</span>`);
    const other = otherLead(state), waiting = pagerUnread(state, other);
    if (waiting) parts.push(`<span>${other.toUpperCase()} · ${waiting} NEW</span>`);
    parts.push('<span>Call back from any payphone on foot. Ignoring a page never costs you anything.</span>');
    return parts.join('');
  }

  routeToNearest(state: GameState): boolean {
    const near = nearestPayphone(state);
    if (!near) return false;
    this.phoneTarget = { x: near.phone.x, z: near.phone.z, label: near.phone.label };
    return true;
  }

  /** The HUD destination: a followed arrangement first, then a payphone the player asked for. */
  target(state: GameState): (Vec2 & { label: string }) | null {
    const place = pagerWaypoint(state);
    if (place) return { x: place.x, z: place.z, label: place.label };
    if (this.phoneTarget && Math.hypot(state.player.x - this.phoneTarget.x, state.player.z - this.phoneTarget.z) < 2.5) this.phoneTarget = null;
    return this.phoneTarget;
  }

  glance(state: GameState, id: number): void {
    const m = state.pager.messages.find(item => item.id === id);
    if (m) this.show(pagerFace(m) + this.hint());
  }

  summary(count: number): void {
    this.show(`<p class="lcd-brand">VESPER TELECOM</p><p class="lcd-stamp">${count} NEW ${count === 1 ? 'MESSAGE' : 'MESSAGES'}</p>` + this.hint());
  }

  private hint(): string { return `<p class="lcd-hint">${esc(this.key)} · HOLD VIEW · OPEN PAGER</p>`; }

  private show(html: string): void {
    const glance = this.el('pager-glance');
    glance.innerHTML = html; glance.hidden = false;
    glance.classList.remove('arrive'); void glance.offsetWidth; glance.classList.add('arrive');
    this.glanceUntil = this.now() + 7;
  }

  hud(state: GameState): void {
    // Runs on every HUD update, so the badge is touched only when the count changes.
    const unread = pagerUnread(state);
    if (unread !== this.badgeCount) {
      const badge = this.el('pager-badge');
      badge.hidden = unread === 0; badge.textContent = String(Math.min(unread, 99));
      this.badgeCount = unread;
    }
    const glance = this.el('pager-glance');
    if (!glance.hidden && this.now() > this.glanceUntil) glance.hidden = true;
  }
}
