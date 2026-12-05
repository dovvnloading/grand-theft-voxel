import { sign } from './ui-art';
import type { GameState, Vec2 } from './core/types';
import type { EmergencyIncident } from './emergency-response';
import './emergency-response.css';

const gap = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
const ink = (call: EmergencyIncident) => call.service === 'medical' ? '#b5d9ce' : '#edb78d';
const setText = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
function phaseLabel(call: EmergencyIncident): string {
  if (call.outcome === 'unsafe') return 'SCENE UNSAFE';
  if (call.outcome === 'blocked') return 'ACCESS BLOCKED';
  if (call.phase === 'reported') return 'DISPATCH PENDING';
  if (call.phase === 'responding') return 'ON THE WAY';
  if (call.phase === 'working') {
    if (call.progress <= 0) return 'CREW ON SCENE';
    if (call.service === 'medical') return call.crew.some(member => member.action === 'treat') ? 'PATIENT CARE' : 'CASUALTY ASSESSMENT';
    return call.crew.some(member => member.action === 'spray') ? 'FIRE SUPPRESSION' : 'SCENE INSPECTION';
  }
  if (call.phase === 'returning') return 'CREW RETURNING';
  if (call.phase === 'departing') return 'SCENE RELEASED';
  return 'RESPONSE WITHDRAWN';
}

/** An ambient dispatch instrument. The player's current job remains the objective. */
export class EmergencyResponseUI {
  private readonly abort = new AbortController();
  private readonly compact = window.matchMedia('(max-width: 600px), (max-height: 500px)');
  private readonly card = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly title: HTMLElement;
  private readonly distance: HTMLElement;
  private readonly phase: HTMLElement;
  private readonly detail: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly wanted: HTMLElement;
  private readonly bottom: HTMLElement;
  private signature = '';

  constructor(root: HTMLElement) {
    this.wanted = root.querySelector<HTMLElement>('#wanted')!;
    this.bottom = root.querySelector<HTMLElement>('.bottom-center')!;
    this.card.className = 'emergency-card'; this.card.hidden = true;
    this.card.innerHTML = `<div class="emergency-heading"><span class="emergency-badge" aria-hidden="true">${sign('emergency')}</span><strong class="emergency-title"></strong><span class="emergency-distance"></span></div>
      <div class="emergency-phase"></div><p class="emergency-detail"></p>
      <div class="emergency-progress" role="progressbar" aria-label="On-scene assistance" aria-valuemin="0" aria-valuemax="100" hidden><i></i></div>`;
    this.title = this.card.querySelector('.emergency-title')!;
    this.distance = this.card.querySelector('.emergency-distance')!;
    this.phase = this.card.querySelector('.emergency-phase')!;
    this.detail = this.card.querySelector('.emergency-detail')!;
    this.progress = this.card.querySelector('.emergency-progress')!;
    this.fill = this.progress.querySelector('i')!;
    this.announcement.className = 'emergency-announcement';
    this.announcement.setAttribute('role', 'status');
    this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true');
    root.querySelector('#hud')!.append(this.announcement);
    this.attach();
    this.compact.addEventListener('change', () => this.attach(), { signal: this.abort.signal });
  }

  private attach(): void {
    if (this.compact.matches) this.bottom.prepend(this.card);
    else this.wanted.append(this.card);
    this.card.dataset.placement = this.compact.matches ? 'console' : 'wanted';
    this.wanted.classList.toggle('has-emergency', !this.compact.matches && !this.card.hidden);
  }

  update(state: GameState, playing: boolean): void {
    const call = state.emergency?.incidents.filter(call => gap(call.position, state.player) < 130
      && (call.phase !== 'withdrawn' || state.time < call.noticeUntil))
      .sort((a, b) => Number(!!a.outcome) - Number(!!b.outcome) || gap(a.position, state.player) - gap(b.position, state.player))[0];
    const visible = playing && !!call && !state.trafficLaw?.stop && !state.safehouse.inside && !state.venue && !state.yard
      && !state.rail?.ride && !state.county.ride && !state.lottery.vacation.trip && state.recoveryTimer <= 0 && state.player.health > 0;
    this.card.hidden = !visible;
    this.wanted.classList.toggle('has-emergency', visible && !this.compact.matches);
    if (!visible || !call) { this.signature = ''; return; }
    const title = call.service === 'medical' ? 'MEDICAL RESPONSE' : 'FIRE & RESCUE';
    const phase = phaseLabel(call);
    const metres = Math.ceil(gap(call.position, state.player) / 5) * 5;
    this.card.style.setProperty('--service-ink', ink(call));
    setText(this.card.querySelector<HTMLElement>('.emergency-badge')!, call.service === 'medical' ? '+' : 'F');
    setText(this.title, title); setText(this.distance, metres <= 5 ? 'HERE' : `${metres} M`);
    setText(this.phase, phase); setText(this.detail, call.status);
    this.progress.hidden = call.phase !== 'working' || call.progress <= 0;
    if (!this.progress.hidden) {
      const percent = Math.min(100, Math.round(call.progress / Math.max(.1, call.treatmentSeconds) * 100));
      this.fill.style.transform = `scaleX(${percent / 100})`;
      this.progress.setAttribute('aria-valuenow', String(percent));
    }
    this.card.setAttribute('aria-label', `${title}. ${phase}. ${metres} metres. ${call.status}`);
    const signature = `${call.id}/${phase}/${call.outcome ?? ''}`;
    if (signature !== this.signature) {
      this.signature = signature;
      this.announcement.textContent = `${title}. ${phase}. ${call.status}`;
    }
  }

  dispose(): void {
    this.abort.abort(); this.wanted.classList.remove('has-emergency'); this.card.remove(); this.announcement.remove();
  }
}

/** Only real calls and their physically dispatched unit appear on the atlas. */
export function drawEmergencyMap(ctx: CanvasRenderingContext2D, state: GameState,
  x: (n: number) => number, z: (n: number) => number, full: boolean, symbolScale: number): void {
  for (const call of state.emergency?.incidents ?? []) {
    if (call.phase === 'withdrawn' || call.phase === 'departing') continue;
    const px = x(call.position.x), pz = z(call.position.z), size = (full ? 7 : 8) * symbolScale;
    if (px < -24 || pz < -24 || px > ctx.canvas.width + 24 || pz > ctx.canvas.height + 24) continue;
    const color = ink(call);
    ctx.save(); ctx.fillStyle = '#1b2426'; ctx.strokeStyle = color; ctx.lineWidth = 1.6 * symbolScale;
    ctx.beginPath(); ctx.arc(px, pz, size, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.font = `700 ${Math.round(11 * symbolScale)}px monospace`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = color;
    ctx.fillText(call.service === 'medical' ? '+' : 'F', px, pz + .5);
    const car = state.vehicles.find(car => car.id === call.vehicleId);
    if (car && car.driver === 'emergency' && gap(car, call.position) > 12) {
      const cx = x(car.x), cz = z(car.z);
      if (full) {
        ctx.globalAlpha = .4; ctx.setLineDash([3 * symbolScale, 4 * symbolScale]);
        ctx.beginPath(); ctx.moveTo(cx, cz); ctx.lineTo(px, pz); ctx.stroke();
        ctx.setLineDash([]); ctx.globalAlpha = 1;
      }
      ctx.save(); ctx.translate(cx, cz); ctx.rotate(car.heading);
      ctx.fillStyle = '#1b2426';
      ctx.beginPath(); ctx.moveTo(0, -7 * symbolScale); ctx.lineTo(4 * symbolScale, 5 * symbolScale);
      ctx.lineTo(-4 * symbolScale, 5 * symbolScale); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    }
    if (full) {
      const text = `${call.service === 'medical' ? 'MEDICAL' : 'FIRE'} · ${phaseLabel(call)}`;
      ctx.font = `700 ${Math.round(9 * symbolScale)}px monospace`; ctx.textAlign = 'left';
      const width = ctx.measureText(text).width;
      ctx.fillStyle = '#172023ed'; ctx.fillRect(px + size + 4, pz - 10 * symbolScale, width + 10, 20 * symbolScale);
      ctx.fillStyle = color; ctx.fillText(text, px + size + 9, pz);
    }
    ctx.restore();
  }
}
