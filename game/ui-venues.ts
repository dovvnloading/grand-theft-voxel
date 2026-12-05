import { HOLDUP_TARGETS } from './holdups';
import { lotteryRetailer } from './lottery-retailers';
import { VENUES, venueById, venueEntrance, venueIsLive } from './venues';
import { CITY_DISTRICTS } from './city-content';
import { WORLD } from './world';
import { venueArcadeMeter, venueAccessReason, venueEntryReason } from './core/venues';
import { menuHeading } from './ui-menu-print';
import { sign } from './ui-art';
import { restaurantByVenue, RESTAURANTS } from './food';
import { restaurantSign } from './restaurant-sign';
import { nutritionReadout } from './nutrition';
import type { GameState } from './core/types';
import type { VenueDefinition } from './venue-types';

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const district = (venue: VenueDefinition) => CITY_DISTRICTS.find(item => item.id === venue.districtId)!.name;
const group = (venue: VenueDefinition) => ['club', 'disco', 'pub', 'cocktail'].includes(venue.style) ? 'night'
  : ['diner', 'grocer', 'bakery', 'laundrette', 'barber', 'pawn', 'records', 'arcade'].includes(venue.style) ? 'shops' : 'city';
const tills = new Map(HOLDUP_TARGETS.filter(target => target.venueId).map(target => [target.venueId, target]));
const hours = (venue: VenueDefinition) => venue.liveHours?.map(hour => String(hour).padStart(2, '0') + ':00').join('–');
const menuNote = (venue: VenueDefinition) => {
  const restaurant = restaurantByVenue(venue.id);
  return restaurant ? `<p class="venue-dining-note">${restaurantSign}<span>${restaurant.menu.length} dishes · From $${Math.min(...restaurant.menu.map(food => food.price))}<small>${escape(restaurant.specialty)}</small></span></p>` : '';
};

/** A small plan of the actual room helps distinguish addresses in the directory. */
function plan(venue: VenueDefinition): string {
  const x = venue.width / 2, z = venue.depth / 2;
  return `<svg class="venue-plan" viewBox="${-x - 1} ${-z - 1} ${venue.width + 2} ${venue.depth + 3}" aria-hidden="true">
    <path class="venue-plan-wall" d="M -1 ${z} H ${-x} V ${-z} H ${x} V ${z} H 1"/>
    ${venue.props.filter(prop => prop.solid !== false && !['lamp', 'noticeboard', 'screen', 'mirror'].includes(prop.kind)).map(prop => `<rect x="${prop.x - prop.w / 2}" y="${prop.z - prop.d / 2}" width="${prop.w}" height="${prop.d}" rx=".12"${prop.rotation ? ` transform="rotate(${-prop.rotation * 180 / Math.PI} ${prop.x} ${prop.z})"` : ''}/>`).join('')}
    <path class="venue-plan-entry" d="M 0 ${z + 1.5} V ${z - 1} m -.5 .6 l .5 -.6 .5 .6"/>
  </svg>`;
}

export const venuesDialog = `<section id="venues-screen" class="modal venues-panel" role="dialog" aria-modal="true" aria-labelledby="venues-title" hidden>
  ${menuHeading('open-doors', 'venues-title', 'Open doors', 'Vesper Bay / Places & after hours', 'Close places directory')}
  <div class="venues-intro"><p>${VENUES.length} addresses. ${RESTAURANTS.length} places to eat. Come in from the street.</p><span id="venues-clock"></span></div>
  <nav class="venue-filters" aria-label="Types of places">
    ${([['all', 'All places', 'door'], ['food', 'Restaurants', 'dining'], ['lottery', 'Lottery retailers', 'ticket'], ['night', 'After dark', 'vinyl'], ['shops', 'Shops', 'till'], ['city', 'City life', 'harbor']] as const).map(([id, label, icon]) => `<button data-action="venue-filter" data-value="${id}" aria-pressed="${id === 'all'}">${sign(icon)}${label}</button>`).join('')}
  </nav>
  <div class="venues-list" aria-label="Places to visit">${VENUES.map(venue => `<article class="venue-card" data-venue-group="${group(venue)}" data-venue-food="${!!restaurantByVenue(venue.id)}" data-venue-lottery="${!!lotteryRetailer(venue.id)}" data-venue-id="${venue.id}">
    <div class="venue-card-plan">${sign(restaurantByVenue(venue.id) ? 'dining' : lotteryRetailer(venue.id) ? 'ticket' : group(venue) === 'night' ? 'vinyl' : 'door')}${plan(venue)}</div>
    <div class="venue-card-copy"><span class="venue-district">${escape(district(venue))}</span><h3>${escape(venue.name)}</h3><p class="venue-subtitle">${escape(venue.subtitle)}</p><p class="venue-description">${escape(venue.description)}</p>
    ${menuNote(venue)}<div class="venue-card-meta"><span id="venue-hours-${venue.id}">${venue.liveHours ? 'Live ' + hours(venue) : 'Public room · Open'}</span><span>${escape(venue.address)}</span>${tills.has(venue.id) ? '<span class="venue-till-note">Staffed cash counter / Police response</span>' : ''}</div>
    <button data-action="venue-route" data-value="${venue.id}" id="venue-route-${venue.id}" aria-pressed="false" aria-describedby="venue-route-note"><span id="venue-distance-${venue.id}">Route to entrance</span>${sign('right')}</button></div>
  </article>`).join('')}</div>
  <footer class="venues-footer"><p id="venue-route-note" role="status">Park nearby, walk to the lit doorway, and use the interact control to step inside.</p><button class="text-button" data-action="venue-clear-route" id="venue-clear-route" hidden>Clear place route</button></footer>
</section>`;

export const venueHud = `<aside id="venue-hud" class="venue-hud" aria-label="Inside this venue" hidden>
  <div class="venue-hud-heading"><span id="venue-program"></span><span id="venue-health"></span></div>
  <canvas id="venue-floorplan" width="420" height="250" aria-label="Room plan with your position, interactions and exit"></canvas>
  <p id="venue-room-note"></p><small id="venue-body-condition"></small><small id="venue-plan-legend">○ Explore &nbsp; · &nbsp; EXIT at the south door</small>
</aside>
<div id="venue-arcade" class="venue-arcade" hidden><div><strong>HARBOR RUN</strong><span id="venue-arcade-time"></span></div><p>Stop the needle inside the striped zone.</p><div class="venue-arcade-track" aria-hidden="true"><span id="venue-arcade-target"></span><i id="venue-arcade-needle"></i></div><small id="venue-arcade-instruction"></small></div>`;

export class VenueUI {
  private directoryKey = '';
  private lastPlan = '';
  constructor(private refs: Record<string, HTMLElement>) {}

  filter(value?: string): void {
    if (!['all', 'food', 'lottery', 'night', 'shops', 'city'].includes(value ?? '')) return;
    const root = this.refs['venues-screen'];
    root.querySelectorAll<HTMLElement>('[data-action="venue-filter"]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.value === value)));
    root.querySelectorAll<HTMLElement>('[data-venue-group]').forEach(card => card.hidden = value === 'lottery' ? card.dataset.venueLottery !== 'true' : value === 'food'
      ? card.dataset.venueFood !== 'true' : value !== 'all' && card.dataset.venueGroup !== value);
    root.querySelector('.venues-list')!.scrollTop = 0;
  }

  directory(state: GameState): void {
    const reason = venueAccessReason(state, true);
    const key = `${Math.floor(state.time)}:${Math.round(state.player.x)}:${Math.round(state.player.z)}:${state.venueWaypoint}:${reason}:${state.story.stage}:${state.story.mercer}:${state.rewardLedger.length}`;
    if (key === this.directoryKey) return;
    this.directoryKey = key;
    this.refs['venues-clock'].textContent = `${VENUES.length} places · ${VENUES.filter(venue => !!venue.liveHours && venueIsLive(venue, state.time)).length} live floors`;
    this.refs['venue-route-note'].textContent = reason ?? 'Park nearby, walk to the lit doorway, and use the interact control to step inside. Public rooms stay open; live programs follow the city clock.';
    this.refs['venue-clear-route'].hidden = !state.venueWaypoint;
    for (const venue of VENUES) {
      const entry = venueEntrance(venue, WORLD), selected = state.venueWaypoint === venue.id;
      const entryReason = reason ?? venueEntryReason(state, venue);
      const button = this.refs['venue-route-' + venue.id] as HTMLButtonElement;
      button.disabled = !!entryReason || !entry;
      button.title = entryReason ?? 'Route to ' + venue.name;
      button.setAttribute('aria-pressed', String(selected));
      this.refs['venue-distance-' + venue.id].textContent = venueEntryReason(state, venue) ? 'Shuttered · Mercer moved to East Quay' : selected ? 'Route selected' : entry
        ? `${Math.round(Math.hypot(state.player.x - entry.x, state.player.z - entry.z))} m · Route to entrance` : 'Entrance unavailable';
      this.refs['venue-hours-' + venue.id].textContent = venueEntryReason(state, venue) ? 'Shuttered after relocation' : venue.liveHours
        ? `${venueIsLive(venue, state.time) ? 'Live now' : 'Quiet hours'} · ${hours(venue)}` : 'Public room · Open';
    }
  }

  update(state: GameState, playing: boolean, key: string): void {
    const visit = state.venue, venue = venueById(visit?.venueId);
    this.refs['venue-hud'].hidden = !venue || !playing;
    const meter = venueArcadeMeter(state);
    this.refs['venue-arcade'].hidden = !meter || !playing;
    if (meter) {
      this.refs['venue-arcade-needle'].style.left = `${meter.position * 100}%`;
      this.refs['venue-arcade-target'].style.left = `${meter.targetMin * 100}%`;
      this.refs['venue-arcade-target'].style.width = `${(meter.targetMax - meter.targetMin) * 100}%`;
      this.refs['venue-arcade-time'].textContent = `${meter.secondsLeft.toFixed(1)} s`;
      this.refs['venue-arcade-instruction'].textContent = `${key} / USE to stop · Move to leave`;
    }
    if (!venue || !visit) return;
    this.refs['venue-program'].textContent = venue.liveHours ? venueIsLive(venue, state.time) ? 'LIVE · ' + hours(venue) : 'QUIET HOURS' : 'COME ON IN';
    this.refs['venue-health'].textContent = `${Math.ceil(state.player.health)}% HEALTH`;
    const body = nutritionReadout(state);
    this.refs['venue-body-condition'].textContent = `${body.weightKg.toFixed(1)} kg · ${body.condition} · ${Math.round(body.fullness)}% full`;
    this.refs['venue-room-note'].textContent = visit.activity === 'dance' ? 'On the floor. Move when you’re ready to leave.'
      : visit.activity === 'listen' ? 'Take a moment. Move to keep exploring.' : venue.subtitle;
    const till = tills.get(venue.id), reported = !!till && state.holdups.pending?.targetId === till.id;
    this.refs['venue-plan-legend'].textContent = till ? 'Explore / $ Cash till / EXIT south' : 'Explore / EXIT at the south door';
    const signature = `${venue.id}:${visit.x.toFixed(1)}:${visit.z.toFixed(1)}:${state.player.heading.toFixed(1)}:${reported}`;
    if (signature === this.lastPlan) return;
    this.lastPlan = signature;
    const canvas = this.refs['venue-floorplan'] as HTMLCanvasElement, ctx = canvas.getContext('2d');
    if (!ctx) return;
    const scale = Math.min((canvas.width - 48) / venue.width, (canvas.height - 46) / venue.depth);
    const x = (px: number) => canvas.width / 2 + px * scale, z = (pz: number) => canvas.height / 2 + pz * scale - 8;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.strokeStyle = '#a9a8ac'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x(-1), z(venue.depth / 2)); ctx.lineTo(x(-venue.width / 2), z(venue.depth / 2));
    ctx.lineTo(x(-venue.width / 2), z(-venue.depth / 2)); ctx.lineTo(x(venue.width / 2), z(-venue.depth / 2));
    ctx.lineTo(x(venue.width / 2), z(venue.depth / 2)); ctx.lineTo(x(1), z(venue.depth / 2)); ctx.stroke();
    ctx.fillStyle = '#737276';
    for (const prop of venue.props) {
      if (prop.solid === false) continue;
      ctx.save(); ctx.translate(x(prop.x), z(prop.z)); ctx.rotate(-(prop.rotation ?? 0));
      ctx.fillRect(-prop.w * scale / 2, -prop.d * scale / 2, prop.w * scale, prop.d * scale); ctx.restore();
    }
    ctx.strokeStyle = '#bcbbbf'; ctx.lineWidth = 1.7;
    for (const spot of venue.interactions) { ctx.beginPath(); ctx.arc(x(spot.x), z(spot.z), 4.4, 0, Math.PI * 2); ctx.stroke(); }
    if (till) {
      ctx.fillStyle = reported ? '#ef93a8' : '#bcbbbf'; ctx.font = 'bold 15px monospace'; ctx.textAlign = 'center';
      ctx.fillText('$', x(till.position.x), z(till.position.z) + 5);
    }
    ctx.fillStyle = '#e5e4e8'; ctx.font = 'bold 13px monospace'; ctx.textAlign = 'center';
    ctx.fillText('EXIT', x(venue.entry.x), z(venue.depth / 2) + 19);
    ctx.save(); ctx.translate(x(visit.x), z(visit.z)); ctx.rotate(state.player.heading);
    ctx.fillStyle = '#f7f6fa'; ctx.beginPath(); ctx.moveTo(0, -7); ctx.lineTo(5, 5); ctx.lineTo(0, 2.5); ctx.lineTo(-5, 5); ctx.closePath(); ctx.fill(); ctx.restore();
  }
}
