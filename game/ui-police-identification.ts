import type { GameState } from './core/types';
import { policeIdentificationView, type PoliceIdentificationView } from './police-identification';
import './police-identification.css';

const setText = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const setAttribute = (node: HTMLElement, key: string, value: string) => { if (node.getAttribute(key) !== value) node.setAttribute(key, value); };
const vehicleMark = '<svg viewBox="0 0 24 18" fill="none" aria-hidden="true"><path d="M3 8l2-5h14l2 5v7H3zM4 8h16M7 3l-1 5m11-5 1 5M6 11h2m8 0h2M5 15v2m14-2v2" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round" stroke-linecap="square"/></svg>';

function identificationAdvice(view: PoliceIdentificationView, onFoot: boolean): string {
  if (view.recognitionSaturated) return 'Further vehicle changes cannot conceal you during this pursuit. Break contact and stay out of sight.';
  if (view.message) return view.message;
  if (onFoot) return 'You are exposed and recognizable. Keep out of sight.';
  if (view.state === 'known') return 'This vehicle is on record. Break visual contact before changing cars.';
  if (view.observer) return 'Police are checking the driver. Break the sightline.';
  if (view.progress > .01) return 'Recognition is fading. Keep your distance and stay out of sight.';
  if (view.exposed) return 'An open cabin leaves you easier to identify. Keep your distance.';
  if (view.matching) return 'This car resembles a police description. Officers can identify it sooner.';
  return 'This car is unconfirmed. Drive calmly and keep your distance; the search continues.';
}

/** The description and recognition meter reflect evidence already held by police.
 * Drawing this instrument never changes what an officer knows or sees. */
export class PoliceIdentificationUI {
  private readonly abort = new AbortController();
  private readonly mobile = window.matchMedia('(max-width: 600px)');
  private readonly shortLandscape = window.matchMedia('(max-height: 500px) and (min-width: 601px)');
  private readonly card = document.createElement('aside');
  private readonly announcement = document.createElement('span');
  private readonly wanted: HTMLElement;
  private readonly console: HTMLElement;
  private readonly bottomCenter: HTMLElement;
  private readonly status: HTMLElement;
  private readonly description: HTMLElement;
  private readonly record: HTMLElement;
  private readonly recognition: HTMLElement;
  private readonly recognitionLabel: HTMLElement;
  private readonly percentage: HTMLElement;
  private readonly progress: HTMLElement;
  private readonly fill: HTMLElement;
  private readonly advice: HTMLElement;
  private lastAnnouncement = '';
  private lastAnnouncementAt = -Infinity;

  constructor(root: HTMLElement) {
    this.wanted = root.querySelector<HTMLElement>('#wanted')!;
    this.console = root.querySelector<HTMLElement>('.field-console')!;
    this.bottomCenter = root.querySelector<HTMLElement>('.bottom-center')!;
    this.card.className = 'identification-card'; this.card.hidden = true;
    this.card.setAttribute('aria-label', 'Police identification');
    this.card.innerHTML = `<div class="identification-heading"><span class="identification-mark">${vehicleMark}</span><strong class="identification-status"></strong></div>
      <strong class="identification-description"></strong><span class="identification-record"></span>
      <div class="identification-recognition" hidden><div><span class="identification-recognition-label"></span><b class="identification-percentage"></b></div>
        <div class="identification-track" role="progressbar" aria-label="Driver recognition" aria-valuemin="0" aria-valuemax="100"><i></i></div></div>
      <p class="identification-advice"></p>`;
    this.status = this.card.querySelector<HTMLElement>('.identification-status')!;
    this.description = this.card.querySelector<HTMLElement>('.identification-description')!;
    this.record = this.card.querySelector<HTMLElement>('.identification-record')!;
    this.recognition = this.card.querySelector<HTMLElement>('.identification-recognition')!;
    this.recognitionLabel = this.card.querySelector<HTMLElement>('.identification-recognition-label')!;
    this.percentage = this.card.querySelector<HTMLElement>('.identification-percentage')!;
    this.progress = this.card.querySelector<HTMLElement>('.identification-track')!;
    this.fill = this.progress.querySelector<HTMLElement>('i')!;
    this.advice = this.card.querySelector<HTMLElement>('.identification-advice')!;
    this.announcement.className = 'identification-announcement';
    this.announcement.setAttribute('role', 'status'); this.announcement.setAttribute('aria-live', 'polite');
    this.announcement.setAttribute('aria-atomic', 'true');
    root.querySelector('#hud')!.append(this.announcement);
    this.attach();
    this.mobile.addEventListener('change', () => this.attach(), { signal: this.abort.signal });
    this.shortLandscape.addEventListener('change', () => this.attach(), { signal: this.abort.signal });
  }

  private attach(): void {
    if (this.mobile.matches) this.console.prepend(this.card);
    else if (this.shortLandscape.matches) this.bottomCenter.prepend(this.card);
    else this.wanted.insertBefore(this.card, this.wanted.querySelector('.containment-card'));
    this.card.dataset.placement = this.card.parentElement === this.wanted ? 'wanted' : 'console';
    this.wanted.classList.toggle('has-identification', !this.card.hidden && this.card.parentElement === this.wanted);
  }

  update(state: GameState, playing: boolean): void {
    const view = policeIdentificationView(state);
    const visible = playing && !!view && !state.yard && !state.safehouse.inside && !state.venue && !state.rail?.ride
      && !state.lottery.vacation.trip && state.player.health > 0 && state.recoveryTimer <= 0;
    this.card.hidden = !visible;
    this.wanted.classList.toggle('has-identification', visible && this.card.parentElement === this.wanted);
    if (!visible || !view) {
      this.lastAnnouncement = ''; this.lastAnnouncementAt = -Infinity; setText(this.announcement, ''); return;
    }
    const onFoot = !state.player.vehicleId;
    const checking = view.observer !== null && view.state !== 'known';
    const title = view.recognitionSaturated ? 'DISPATCH-WIDE ALERT'
      : onFoot ? state.player.swimming ? 'EXPOSED · RECOGNIZABLE' : 'ON FOOT · RECOGNIZABLE' : view.state === 'known' ? 'VEHICLE REPORTED'
      : checking ? 'DRIVER BEING CHECKED' : 'VEHICLE UNCONFIRMED';
    const record = view.recognitionSaturated || view.state !== 'known' || view.current !== view.description
      ? `LAST REPORT · ${view.description}`
      : onFoot ? 'PERSONAL DESCRIPTION ON RECORD' : `${view.knownVehicles} VEHICLE${view.knownVehicles === 1 ? '' : 'S'} ON RECORD`;
    const advice = identificationAdvice(view, onFoot);
    this.card.dataset.state = onFoot ? 'on-foot' : checking ? 'scrutiny' : view.state === 'known' ? 'known' : 'unconfirmed';
    setText(this.status, title); setText(this.description, view.current); setText(this.record, record); setText(this.advice, advice);
    this.recognition.hidden = view.state === 'known' || view.progress <= .001;
    const percentage = Math.round(view.progress * 100);
    if (!this.recognition.hidden) {
      setText(this.recognitionLabel, checking ? 'DRIVER RECOGNITION' : 'RECOGNITION FADING');
      setText(this.percentage, `${percentage}%`);
      setAttribute(this.progress, 'aria-valuenow', String(percentage));
      setAttribute(this.progress, 'aria-valuetext', `${percentage} percent recognized. ${checking ? 'Police are examining the driver.' : 'Recognition is fading without a clear view.'}`);
      const transform = `scaleX(${(percentage / 100).toFixed(2)})`;
      if (this.fill.style.transform !== transform) this.fill.style.transform = transform;
    }
    setAttribute(this.card, 'aria-label', `${title}. ${view.current}. ${record}. ${advice}`);
    // Sightline edges may alternate on consecutive frames. Announce meaningful
    // state changes at a readable pace, never percentage ticks or observer IDs.
    const signature = `${title}/${view.current}/${view.description}/${view.message}`;
    if (signature !== this.lastAnnouncement && (state.time < this.lastAnnouncementAt || state.time - this.lastAnnouncementAt >= 1.4)) {
      this.lastAnnouncement = signature; this.lastAnnouncementAt = state.time;
      setText(this.announcement, `${title}. ${view.current}. ${record}. ${advice}`);
    }
  }

  dispose(): void {
    this.abort.abort(); this.wanted.classList.remove('has-identification'); this.card.remove(); this.announcement.remove();
  }
}
