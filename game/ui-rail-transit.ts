import type { GameState } from './core/types';
import { railBoardingReason, railStationService, railTimeLabel, railTrain } from './core/rail-transit';
import { sampleTransitPose, TRANSIT_ROUTE_LENGTH, TRANSIT_STATIONS } from './rail-transit';

const text = (node: HTMLElement, value: string) => { if (node.textContent !== value) node.textContent = value; };
const routeSampleCount = Math.ceil(TRANSIT_ROUTE_LENGTH / 7);
const routePoints = Array.from({ length: routeSampleCount + 1 }, (_, i) => sampleTransitPose(i * TRANSIT_ROUTE_LENGTH / routeSampleCount));

/** A printed route card and a live departure board, using the same service
 * state as the actual trains. No decorative arrival clocks. */
export class RailUI {
  private readonly hud: HTMLElement;
  private readonly card: HTMLElement;
  private readonly directory: HTMLDetailsElement;
  private readonly refs: Record<string, HTMLElement> = {};
  private lastUpdate = -Infinity;
  private lastScreen = '';

  constructor(root: HTMLElement) {
    this.hud = root.querySelector<HTMLElement>('#hud')!;
    this.card = document.createElement('aside'); this.card.className = 'rail-ticket'; this.card.hidden = true;
    this.card.setAttribute('aria-label', 'Baylink train service');
    this.card.innerHTML = `<header><b class="rail-roundel" aria-hidden="true">C</b><span>BAYLINK<small>VESPER CIRCLE</small></span><strong id="rail-ticket-state">CITY RAIL</strong></header>
      <div class="rail-ticket-body"><span id="rail-ticket-eyebrow" class="rail-eyebrow">NEXT STATION</span><h2 id="rail-ticket-station"></h2>
      <p id="rail-ticket-detail"></p><div class="rail-ticket-readout"><span id="rail-ticket-speed"></span><strong id="rail-ticket-time"></strong></div>
      <ol class="rail-strip" aria-label="Station order">${TRANSIT_STATIONS.map((s, i) => `<li id="rail-strip-${s.id}" title="${s.name}"><i></i><span>${String(i + 1).padStart(2, '0')}</span></li>`).join('')}</ol>
      <button type="button" data-action="rail-use" id="rail-ticket-use"></button><small class="rail-ticket-foot">SIX DISTRICTS. ONE CITY.</small></div>`;
    this.hud.append(this.card);
    this.directory = document.createElement('details'); this.directory.className = 'city-services rail-directory'; this.directory.id = 'rail-directory';
    this.directory.innerHTML = `<summary><b class="rail-roundel" aria-hidden="true">C</b> BAYLINK / VESPER CIRCLE</summary>
      <p class="rail-directory-intro">See Vesper Bay from above the streets. Two three-car trains run a continuous city loop. Free travel between assignments; enter on foot at a signed station lift.</p>
      <div class="rail-directory-meta"><span>${(TRANSIT_ROUTE_LENGTH / 1000).toFixed(2)} KM · SIX STATIONS</span><span>LIVE SERVICE</span></div>
      <p class="rail-directory-note" id="rail-directory-reason"></p><ol class="rail-station-list">${TRANSIT_STATIONS.map((s, i) => `<li style="--station-ink:#${s.color.toString(16).padStart(6, '0')}"><span class="rail-station-number">${String(i + 1).padStart(2, '0')}</span><div><h4>${s.name}</h4><small>${s.subtitle}</small><p id="rail-board-${s.id}" class="rail-departure"></p><button type="button" class="text-button" data-action="rail-route" data-value="${s.id}">Route to station <span aria-hidden="true">→</span></button></div></li>`).join('')}</ol>
      <p class="rail-directory-fine">Times are estimates; curves and signals affect arrivals. Board while the doors are open. Onboard, use the interaction control to request the next stop. Your checkpoint remains safely at street level.</p>
      <button type="button" class="text-button" data-action="rail-clear-route" id="rail-clear-route" hidden>Clear station route</button>`;
    root.querySelector('.helipad-directory')?.before(this.directory);
    for (const parent of [this.card, this.directory]) parent.querySelectorAll<HTMLElement>('[id]').forEach(node => this.refs[node.id] = node);
    const legend = root.querySelector('.atlas-key');
    if (legend) { const entry = document.createElement('span'); entry.innerHTML = '<b class="rail-roundel" aria-hidden="true">C</b> City rail'; legend.append(entry); }
  }

  show(): void {
    this.directory.open = true;
    requestAnimationFrame(() => { this.directory.scrollIntoView({ block: 'nearest' }); this.directory.querySelector<HTMLElement>('summary')?.focus({ preventScroll: true }); });
  }

  update(state: GameState, screen: string, key: string, available = true): void {
    const ride = state.rail?.ride, train = railTrain(state), reason = railBoardingReason(state);
    const nearby = !ride && !reason ? TRANSIT_STATIONS.find(stop => Math.hypot(stop.entrance.x - state.player.x, stop.entrance.z - state.player.z) < 22) : undefined;
    const visible = screen === 'game' && available && !state.recoveryTimer && !!(ride || nearby);
    this.card.hidden = !visible; this.hud.classList.toggle('has-rail-view', visible); this.hud.classList.toggle('riding-rail', !!ride);
    this.refs['rail-clear-route'].hidden = !state.rail?.waypoint;
    if (screen === this.lastScreen && state.time >= this.lastUpdate && state.time - this.lastUpdate < .22) return;
    this.lastUpdate = state.time; this.lastScreen = screen;
    if (visible) {
      const stopped = train?.stationIndex !== null && train?.phase !== 'running';
      const station = train ? TRANSIT_STATIONS[stopped ? train.stationIndex! : train.nextStationIndex] : nearby!;
      const service = nearby && railStationService(state, nearby.id);
      text(this.refs['rail-ticket-state'], ride ? ride.exitRequested ? 'STOP REQUESTED' : 'ON BOARD' : 'DEPARTURES');
      text(this.refs['rail-ticket-eyebrow'], ride ? stopped ? 'AT THE PLATFORM' : 'NEXT STATION' : 'STATION ENTRANCE');
      text(this.refs['rail-ticket-station'], station.name);
      text(this.refs['rail-ticket-detail'], ride ? train?.phase === 'dwelling' ? 'Doors open. Step out or stay for another district.'
        : train?.phase === 'closing' ? 'Stand clear. The doors are closing.'
          : ride.exitRequested ? 'Your stop is requested. You will leave after the doors open.' : station.subtitle
        : service?.boarding ? 'A train is boarding. Approach the illuminated lift entrance.' : 'Wait at the lift. Board when the train doors open.');
      text(this.refs['rail-ticket-speed'], ride ? `${Math.round((train?.speed ?? 0) * 3.6)} KM/H · ${train?.id.endsWith('102') ? '102' : '101'}` : 'NEXT DEPARTURE');
      text(this.refs['rail-ticket-time'], ride ? train?.phase === 'dwelling' ? `DOORS ${Math.ceil(train.dwellRemaining)}s` : train?.phase === 'opening' ? 'ARRIVING' : train?.phase === 'closing' ? 'CLOSING' : 'CIRCLE SERVICE'
        : service?.boarding ? 'BOARDING' : `~${railTimeLabel(service?.seconds ?? 0)}`);
      const button = this.refs['rail-ticket-use'] as HTMLButtonElement;
      button.hidden = !ride;
      text(button, `${key} · ${train?.phase === 'dwelling' ? 'Leave at this station' : ride?.exitRequested ? 'Cancel stop request' : 'Request next stop'}`);
      for (const stop of TRANSIT_STATIONS) this.refs['rail-strip-' + stop.id].classList.toggle('current', stop.id === station.id);
      this.card.dataset.requested = String(!!ride?.exitRequested);
    }
    if (screen === 'map' || screen === 'pause') {
      text(this.refs['rail-directory-reason'], ride ? 'You are aboard. Request a stop to return to the street.' : reason ?? 'Service available. Choose a station to mark its street entrance.');
      for (const stop of TRANSIT_STATIONS) {
        const service = railStationService(state, stop.id);
        text(this.refs['rail-board-' + stop.id], service?.boarding ? 'BOARDING NOW · FREE' : service?.arriving ? 'ARRIVING AT PLATFORM' : `NEXT TRAIN ~${railTimeLabel(service?.seconds ?? 0)}`);
      }
    }
  }
  dispose(): void { this.card.remove(); this.directory.remove(); this.hud.classList.remove('has-rail-view', 'riding-rail'); }
}

export function drawRailMap(ctx: CanvasRenderingContext2D, state: GameState, x: (n: number) => number,
  z: (n: number) => number, full: boolean, symbolScale: number): void {
  ctx.save(); ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.setLineDash([]);
  ctx.beginPath(); routePoints.forEach((p, i) => i ? ctx.lineTo(x(p.x), z(p.z)) : ctx.moveTo(x(p.x), z(p.z)));
  ctx.strokeStyle = '#142e31'; ctx.lineWidth = full ? 6 : 5; ctx.stroke();
  ctx.strokeStyle = '#81c5ba'; ctx.lineWidth = full ? 2.5 : 2; ctx.stroke();
  for (const [index, station] of TRANSIT_STATIONS.entries()) {
    const p = sampleTransitPose(station.distance), selected = state.rail?.waypoint === station.id;
    const radius = (full ? 7 : 6) * symbolScale;
    ctx.beginPath(); ctx.arc(x(p.x), z(p.z), radius, 0, Math.PI * 2);
    ctx.fillStyle = selected ? '#efcb86' : '#163b3d'; ctx.fill(); ctx.strokeStyle = '#bce2d5'; ctx.lineWidth = 1.5; ctx.stroke();
    ctx.fillStyle = selected ? '#153032' : '#eff0d9'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = `bold ${Math.round((full ? 9 : 8) * symbolScale)}px monospace`;
    ctx.fillText(full ? String(index + 1) : 'C', x(p.x), z(p.z) + .5);
  }
  for (const train of state.rail?.trains ?? []) {
    const p = sampleTransitPose(train.distance), size = (full ? 4 : 5) * symbolScale;
    ctx.save(); ctx.translate(x(p.x), z(p.z)); ctx.rotate(p.heading);
    ctx.fillStyle = state.rail?.ride?.trainId === train.id ? '#ffe4a4' : '#f4ead4'; ctx.strokeStyle = '#15383a'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(0, -size * 1.5); ctx.lineTo(size * .8, -size * .5); ctx.lineTo(size * .8, size); ctx.lineTo(-size * .8, size); ctx.lineTo(-size * .8, -size * .5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  ctx.restore();
}
