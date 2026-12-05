import { setSign } from './ui-art';
import type { GameState } from './core/types';
import { districtAt } from './city-content';
import { districtIn } from './regions/atlas';
import { crossingAt, lowerCounty, regionAt } from './regions/world';
import { policeHuntView } from './police-hunt';
import './police-hunt.css';

type HuntView = NonNullable<ReturnType<typeof policeHuntView>>;
const setText = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const ageOf = (view: HuntView, time: number) => Math.max(0, Math.floor(time - view.lastContact.observedAt));
const contactLabel = (view: HuntView) => view.lastContact.source === 'witness' ? 'WITNESS REPORT' : 'LAST SEEN';
function ageLabel(seconds: number): string {
  return seconds < 60 ? `${seconds} SEC AGO` : `${Math.floor(seconds / 60)} MIN ${seconds % 60} SEC AGO`;
}
function locationLabel(view: HuntView): string {
  const at = view.lastContact.at, region = regionAt(at);
  return crossingAt(at)?.name ?? (region ? districtIn(region, at).name : lowerCounty(at) ? 'Bellwether County'
    : districtAt(at.x, at.z)?.name ?? 'Vesper Bay harbor');
}
function contactDescription(view: HuntView, time: number): string {
  const location = locationLabel(view);
  return `${view.lastContact.source === 'witness' ? 'Witness report' : 'Last police sighting'} of ${view.lastContact.label} in ${location}, ${ageOf(view, time)} seconds ago.`;
}
function searchDescription(view: HuntView): string {
  if (view.contact) return `An officer has visual contact. ${view.tactic}`;
  const radius = Math.max(0, Math.round(view.uncertainty / 5) * 5);
  return `${view.tactic} Approximate search area extends ${radius} metres from the report.`;
}

/** A small part of the existing pursuit instrument, driven only by police evidence. */
export class PoliceHuntUI {
  private readonly card = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly wanted: HTMLElement;
  private readonly contact: HTMLElement;
  private readonly age: HTMLElement;
  private readonly mark: HTMLElement;
  private readonly place: HTMLElement;
  private readonly tactic: HTMLElement;
  private readonly compactTactic: HTMLElement;
  private lastAnnouncement = '';
  private lastAnnouncementAt = -Infinity;
  private hadContact = false;

  constructor(root: HTMLElement) {
    this.wanted = root.querySelector<HTMLElement>('#wanted')!;
    this.card.className = 'hunt-readout'; this.card.hidden = true;
    this.card.innerHTML = `<div class="hunt-contact"><i class="hunt-source-mark" aria-hidden="true"></i><strong></strong><span></span></div>
      <span class="hunt-place"></span><p class="hunt-tactic"></p><p class="hunt-compact-tactic" aria-hidden="true"></p>`;
    this.contact = this.card.querySelector<HTMLElement>('.hunt-contact strong')!;
    this.mark = this.card.querySelector('.hunt-source-mark')!;
    this.age = this.card.querySelector<HTMLElement>('.hunt-contact span')!;
    this.place = this.card.querySelector<HTMLElement>('.hunt-place')!;
    this.tactic = this.card.querySelector<HTMLElement>('.hunt-tactic')!;
    this.compactTactic = this.card.querySelector<HTMLElement>('.hunt-compact-tactic')!;
    this.wanted.insertBefore(this.card, this.wanted.querySelector('.identification-card, .containment-card'));
    this.announcement.className = 'hunt-announcement';
    this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true');
    root.querySelector('#hud')!.append(this.announcement);
  }

  update(state: GameState, playing: boolean): void {
    const view = policeHuntView(state);
    const visible = playing && !!view && !state.yard && !state.safehouse.inside && !state.venue && !state.rail?.ride
      && !state.lottery.vacation.trip && state.player.health > 0 && state.recoveryTimer <= 0;
    this.card.hidden = !visible;
    this.wanted.classList.toggle('has-hunt', visible);
    if (!visible || !view) {
      this.lastAnnouncement = ''; this.lastAnnouncementAt = -Infinity; this.hadContact = false;
      setText(this.announcement, ''); return;
    }
    this.card.dataset.stage = view.stage;
    setSign(this.mark, view.contact ? 'field-observe' : 'field-report');
    setText(this.contact, contactLabel(view));
    // A local sighting can precede its radio report. Never relabel old shared
    // evidence as live simply because one officer currently has visual contact.
    setText(this.age, ageLabel(ageOf(view, state.time)));
    setText(this.place, locationLabel(view));
    setText(this.tactic, view.contact ? `VISUAL CONTACT · ${view.tactic}` : view.tactic);
    setText(this.compactTactic, view.contact ? 'VISUAL CONTACT' : view.stage === 'release' ? 'SEARCH STANDING DOWN'
      : view.stage === 'investigate' ? 'REPORT RECEIVED' : 'AREA SEARCH');
    const description = `${contactDescription(view, state.time)} ${searchDescription(view)}`;
    if (this.card.getAttribute('aria-label') !== description) this.card.setAttribute('aria-label', description);
    // Report age can change every second without becoming a new transmission.
    // Contact changes speak immediately; routine search changes share a quiet pace.
    const signature = `${view.stage}/${view.contact}/${view.lastContact.source}/${locationLabel(view)}/${view.tactic}`;
    if (signature !== this.lastAnnouncement && (view.contact !== this.hadContact || state.time < this.lastAnnouncementAt
      || state.time - this.lastAnnouncementAt >= 4)) {
      this.lastAnnouncement = signature; this.lastAnnouncementAt = state.time;
      setText(this.announcement, description);
    }
    this.hadContact = view.contact;
  }

  dispose(): void {
    this.wanted.classList.remove('has-hunt'); this.card.remove(); this.announcement.remove();
  }
}

/** The outline describes uncertainty around actual evidence, never a hidden player's position. */
export function drawPoliceHuntArea(ctx: CanvasRenderingContext2D, state: GameState,
  x: (value: number) => number, z: (value: number) => number, scale: number, symbolScale: number): void {
  const view = policeHuntView(state);
  if (!view || view.contact || view.uncertainty <= 0) return;
  const sx = x(view.lastContact.at.x), sz = z(view.lastContact.at.z), radius = view.uncertainty * scale;
  if (sx + radius < 0 || sz + radius < 0 || sx - radius > ctx.canvas.width || sz - radius > ctx.canvas.height) return;
  const releasing = view.stage === 'release';
  ctx.save();
  ctx.fillStyle = releasing ? '#c5becb08' : '#e6bac80e';
  ctx.strokeStyle = releasing ? '#c5becb70' : '#e6bac8b3';
  ctx.lineWidth = 1.25 * symbolScale;
  ctx.setLineDash([5 * symbolScale, 4 * symbolScale]);
  ctx.beginPath(); ctx.arc(sx, sz, radius, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.restore();
}

/** Draw fixed evidence above destinations, with physical roadblocks and the player still on top. */
export function drawPoliceHuntContact(ctx: CanvasRenderingContext2D, state: GameState,
  x: (value: number) => number, z: (value: number) => number, full: boolean, symbolScale: number): void {
  const view = policeHuntView(state);
  if (!view) return;
  const sx = x(view.lastContact.at.x), sz = z(view.lastContact.at.z);
  if (sx < -12 || sz < -12 || sx > ctx.canvas.width + 12 || sz > ctx.canvas.height + 12) return;
  const r = (full ? 5 : 7) * symbolScale;
  const ink = view.contact ? '#f4a6b2' : view.stage === 'release' ? '#c5becb' : '#e6bac8';
  ctx.save(); ctx.lineWidth = 1.5 * symbolScale; ctx.strokeStyle = ink; ctx.fillStyle = '#242128';
  ctx.beginPath(); ctx.arc(sx, sz, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.beginPath();
  for (let index = 0; index < 4; index++) {
    const angle = index * Math.PI / 2, dx = Math.cos(angle), dz = Math.sin(angle);
    ctx.moveTo(sx + dx * (r + 2 * symbolScale), sz + dz * (r + 2 * symbolScale));
    ctx.lineTo(sx + dx * (r + 5 * symbolScale), sz + dz * (r + 5 * symbolScale));
  }
  ctx.stroke();
  if (full) {
    const label = `${contactLabel(view)} · ${ageLabel(ageOf(view, state.time))}`;
    ctx.font = `700 ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    const width = ctx.measureText(label).width, padding = 5 * symbolScale;
    const left = Math.max(padding, Math.min(ctx.canvas.width - width - padding, sx + r + 9 * symbolScale));
    const top = Math.max(9 * symbolScale, Math.min(ctx.canvas.height - 9 * symbolScale, sz - r - 10 * symbolScale));
    ctx.fillStyle = '#242128f2'; ctx.fillRect(left - padding, top - 8 * symbolScale, width + padding * 2, 16 * symbolScale);
    ctx.fillStyle = ink; ctx.fillText(label, left, top);
  }
  ctx.restore();
}

export function policeHuntMapDescription(state: GameState): string {
  const view = policeHuntView(state);
  return view ? ` ${contactDescription(view, state.time)} ${view.contact
    ? 'A crosshair marks the last received report. An officer currently has visual contact.'
    : 'A crosshair marks the report. The dashed outline shows the approximate search area; it is not a safe boundary.'}` : '';
}
