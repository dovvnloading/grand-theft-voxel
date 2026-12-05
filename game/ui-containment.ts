import type { GameState, Vec2 } from './core/types';
import { containmentStripEnd, type ContainmentBlock } from './police-containment';
import { resolveVehicleModel } from './vehicle-catalog';
import './containment.css';

const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const setText = (node: HTMLElement, text: string) => { if (node.textContent !== text) node.textContent = text; };
const compassNames = ['NORTH', 'NORTHEAST', 'EAST', 'SOUTHEAST', 'SOUTH', 'SOUTHWEST', 'WEST', 'NORTHWEST'];
function compass(x: number, z: number): string {
  return compassNames[(Math.round(Math.atan2(x, -z) / (Math.PI / 4)) + 8) % 8];
}
function gapDirection(block: ContainmentBlock): string {
  return compass(Math.cos(block.heading) * block.bypassSide, Math.sin(block.heading) * block.bypassSide);
}

/** Every entry in this roster has an actual dispatch announcement and physical position. */
function nearbyBlock(state: GameState): ContainmentBlock | undefined {
  const maxDistance = state.player.vehicleId ? 280 : 110;
  return state.containment?.blocks.filter(block => distance(state.player, block.position) <=
    (block.phase === 'withdrawing' ? Math.min(100, maxDistance) : maxDistance))
    .sort((a, b) => Number(a.phase === 'withdrawing') - Number(b.phase === 'withdrawing')
      || distance(state.player, a.position) - distance(state.player, b.position))[0];
}

/** A read-only scanner slip: does not select police targets or expose hidden player tracking. */
export class ContainmentUI {
  private readonly abort = new AbortController();
  private readonly mobile = window.matchMedia('(max-width: 600px)');
  private readonly shortLandscape = window.matchMedia('(max-height: 500px) and (min-width: 601px)');
  private readonly card = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly wanted: HTMLElement;
  private readonly fieldConsole: HTMLElement;
  private readonly bottomCenter: HTMLElement;
  private readonly label: HTMLElement;
  private readonly range: HTMLElement;
  private readonly direction: HTMLElement;
  private readonly detail: HTMLElement;
  private readonly bearing: HTMLElement;
  private lastAnnouncement = '';

  constructor(root: HTMLElement) {
    this.wanted = root.querySelector<HTMLElement>('#wanted')!;
    this.fieldConsole = root.querySelector<HTMLElement>('.field-console')!;
    this.bottomCenter = root.querySelector<HTMLElement>('.bottom-center')!;
    this.card.className = 'containment-card'; this.card.hidden = true;
    this.card.setAttribute('aria-label', 'Nearby police containment');
    this.card.innerHTML = `<div class="containment-heading"><span class="containment-symbol" aria-hidden="true"><svg viewBox="0 0 24 20" fill="none"><path d="M3 7h18v6H3zM5 13v5m14-5v5M7 7l-4 6m10-6-4 6m10-6-4 6M7 3v2m10-2v2"/></svg></span><strong class="containment-label"></strong><span class="containment-range"></span></div>
      <div class="containment-route"><span class="containment-bearing" aria-hidden="true">↑</span><span class="containment-direction"></span><span class="containment-detail"></span></div>`;
    this.label = this.card.querySelector<HTMLElement>('.containment-label')!;
    this.range = this.card.querySelector<HTMLElement>('.containment-range')!;
    this.direction = this.card.querySelector<HTMLElement>('.containment-direction')!;
    this.detail = this.card.querySelector<HTMLElement>('.containment-detail')!;
    this.bearing = this.card.querySelector<HTMLElement>('.containment-bearing')!;
    this.announcement.className = 'containment-announcement';
    this.announcement.setAttribute('role', 'status'); this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true');
    root.querySelector('#hud')!.append(this.announcement);
    this.attach();
    this.mobile.addEventListener('change', () => this.attach(), { signal: this.abort.signal });
    this.shortLandscape.addEventListener('change', () => this.attach(), { signal: this.abort.signal });
  }

  private attach(): void {
    // Mobile's existing console observer reserves this real height for Rampage.
    // Desktop remains inside the wanted rectangle used by cover's placement logic.
    if (this.mobile.matches) this.fieldConsole.prepend(this.card);
    // A shallow landscape window already uses the right column for driving
    // instruments. Share the normal subtitle/interaction flow in that layout.
    else if (this.shortLandscape.matches) this.bottomCenter.prepend(this.card);
    else this.wanted.append(this.card);
    this.card.dataset.placement = this.card.parentElement === this.wanted ? 'wanted' : 'console';
    this.wanted.classList.toggle('has-containment', !this.card.hidden && this.card.parentElement === this.wanted);
  }

  update(state: GameState, playing: boolean): void {
    const block = nearbyBlock(state), car = state.vehicles.find(vehicle => vehicle.id === state.player.vehicleId);
    const visible = playing && !!block && !state.yard && !state.safehouse.inside && !state.venue && !state.rail?.ride
      && !state.lottery.vacation.trip && !state.player.swimming && !car?.flight && !car?.marine
      && state.player.health > 0 && state.recoveryTimer <= 0;
    this.card.hidden = !visible;
    this.wanted.classList.toggle('has-containment', visible && this.card.parentElement === this.wanted);
    if (!visible || !block) { this.lastAnnouncement = ''; return; }
    const withdrawing = block.phase === 'withdrawing', spikes = !!block.spike?.active;
    const forming = block.phase === 'forming';
    const meters = Math.ceil(distance(state.player, block.position) / 5) * 5;
    const title = withdrawing ? 'CORDON WITHDRAWING' : spikes ? 'SPIKE STRIP'
      : forming ? block.spike ? 'SPIKES DEPLOYING' : 'ROADBLOCK FORMING' : 'ROADBLOCK';
    const gap = gapDirection(block);
    const direction = `GAP ${gap}`;
    const detail = withdrawing ? 'Watch departing cars' : block.roadName;
    const status = withdrawing ? 'withdrawing' : spikes ? 'spikes' : 'roadblock';
    this.card.dataset.state = status;
    setText(this.label, title); setText(this.range, meters > 5 ? `${meters} M` : 'HERE');
    setText(this.direction, direction); setText(this.detail, detail);
    // Match the north-up atlas and the written compass direction. This arrow
    // describes the gap's side, not a steering command toward the police car.
    const angle = block.heading + block.bypassSide * Math.PI / 2;
    this.bearing.style.transform = `rotate(${angle.toFixed(3)}rad)`;
    const advice = withdrawing ? 'Watch departing cars.' : spikes ? 'Brake before the line.' : 'Use the marked opening or choose another turn.';
    this.card.setAttribute('aria-label', `${title}, ${meters} metres away at ${block.roadName}. Marked opening on the ${gap.toLowerCase()} side. ${advice}`);
    // Announce a change in the actual obstacle, never every metre of the approach.
    const signature = `${block.id}/${status}/${forming}`;
    if (signature !== this.lastAnnouncement) {
      this.lastAnnouncement = signature;
      this.announcement.textContent = `${title}. ${meters} metres away at ${block.roadName}. Marked opening on the ${gap.toLowerCase()} side. ${advice}`;
    }
  }

  dispose(): void {
    this.abort.abort(); this.wanted.classList.remove('has-containment'); this.card.remove(); this.announcement.remove();
  }
}

/** Draw the actual cross-road footprint, strip and gap, above ordinary street POIs. */
export function drawContainmentMap(ctx: CanvasRenderingContext2D, state: GameState,
  x: (value: number) => number, z: (value: number) => number, scale: number,
  full: boolean, symbolScale: number): void {
  for (const block of state.containment?.blocks ?? []) {
    if (block.phase === 'withdrawing') continue;
    const sx = x(block.position.x), sz = z(block.position.z);
    if (sx < -24 || sz < -24 || sx > ctx.canvas.width + 24 || sz > ctx.canvas.height + 24) continue;
    const right = { x: Math.cos(block.heading), z: Math.sin(block.heading) };
    const side = block.bypassSide, half = block.roadWidth / 2;
    const gapOffset = half - block.bypassWidth / 2;
    const gap = { x: block.position.x + right.x * side * gapOffset, z: block.position.z + right.z * side * gapOffset };
    const spike = block.spike, armed = !!spike?.active, ink = armed ? '#f59caf' : '#dedde3';
    ctx.save(); ctx.lineCap = 'round';
    // The actual bodies move if rammed. The map must not keep drawing a fixed
    // wall across the place where the car used to be.
    for (const id of block.vehicleIds) {
      const car = state.vehicles.find(vehicle => vehicle.id === id);
      if (!car) continue;
      const spec = resolveVehicleModel(car).spec;
      ctx.save(); ctx.translate(x(car.x), z(car.z)); ctx.rotate(car.heading);
      const width = Math.max(2, spec.width * scale), length = Math.max(4, spec.length * scale);
      ctx.fillStyle = '#25232a'; ctx.strokeStyle = ink; ctx.lineWidth = 1.5 * symbolScale;
      ctx.fillRect(-width / 2, -length / 2, width, length);
      ctx.strokeRect(-width / 2, -length / 2, width, length);
      ctx.restore();
    }
    if (spike && (spike.active || spike.extension > 0)) {
      const liveEnd = containmentStripEnd(spike);
      ctx.strokeStyle = '#ee6f82'; ctx.lineWidth = Math.max(2, 1.7 * symbolScale);
      ctx.setLineDash([2.2 * symbolScale, 2.2 * symbolScale]);
      ctx.beginPath(); ctx.moveTo(x(spike.a.x), z(spike.a.z)); ctx.lineTo(x(liveEnd.x), z(liveEnd.z)); ctx.stroke();
      ctx.setLineDash([]);
    }
    // A small opening marker identifies the marked bypass, not an invisible wall.
    ctx.strokeStyle = '#f2f1f3'; ctx.lineWidth = 1.5 * symbolScale;
    const gapSize = Math.max(2.5 * symbolScale, 1.35 * scale);
    ctx.beginPath(); ctx.arc(x(gap.x), z(gap.z), gapSize, 0, Math.PI * 2); ctx.stroke();
    const badge = (full ? 6 : 7) * symbolScale;
    ctx.fillStyle = '#292326'; ctx.strokeStyle = ink; ctx.lineWidth = 1.4 * symbolScale;
    ctx.beginPath(); ctx.moveTo(sx, sz - badge); ctx.lineTo(sx + badge, sz); ctx.lineTo(sx, sz + badge); ctx.lineTo(sx - badge, sz); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = ink; ctx.font = `700 ${Math.round(9 * symbolScale)}px monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(armed ? '!' : '×', sx, sz + .25);
    if (full) {
      const label = `${armed ? 'SPIKES' : 'ROADBLOCK'} · GAP ${gapDirection(block)}`;
      ctx.font = `700 ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'left';
      const width = ctx.measureText(label).width;
      const preferred = sx + 11 * symbolScale;
      const left = Math.max(5, Math.min(ctx.canvas.width - width - 5,
        preferred + width + 5 > ctx.canvas.width ? sx - width - 11 * symbolScale : preferred));
      const top = sz - 7 * symbolScale;
      ctx.fillStyle = '#211e23f0'; ctx.fillRect(left - 4, top, width + 8, 14 * symbolScale);
      ctx.fillStyle = ink; ctx.fillText(label, left, sz);
    }
    ctx.restore();
  }
}
