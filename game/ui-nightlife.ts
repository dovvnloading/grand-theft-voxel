import type { GameState } from './core/types';
import type { Weather } from './climate';
import { atlasNavigationReason } from './atlas-routing';
import { venueNightlifeEnabled, venueNightlifeReason } from './core/venues';
import { playableWorld } from './bellwether';
import { inOpenLand } from './regions/world';
import { WORLD } from './world';
import { venueById } from './venues';
import { CITY_DAY_SECONDS, worldClock } from './world-clock';
import { NIGHTLIFE_CYCLE, nightlifeFrame, nightlifeHoursLabel, type NightlifeEventFrame, type NightlifeSpotFrame } from './nightlife-events';
import { sign, type Sign } from './ui-art';

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const nightlifeSpotSigns: Record<NightlifeSpotFrame['kind'], Sign> = {
  boardwalk: 'pier', music: 'vinyl', dance: 'vinyl', food: 'dining', social: 'companion', arcade: 'ticket',
};

export const nightlifeEventSigns: Record<NightlifeEventFrame['kind'], Sign> = {
  'live-music': 'vinyl', 'night-market': 'till', dance: 'vinyl', cinema: 'ticket', fireworks: 'star', supper: 'dining', records: 'static-record',
};

export function nightlifeEventStatus(event: NightlifeEventFrame): string {
  return ({ upcoming: 'Later tonight', live: 'Happening now', ending: 'Final moments', finished: 'Finished tonight', 'weather-hold': 'Weather hold' })[event.phase];
}

export function nightlifeSpotStatus(spot: NightlifeSpotFrame): string {
  if (spot.outdoors && spot.phase === 'lively' && spot.energy < .12) return 'Taking shelter';
  return ({ quiet: 'Quiet hours', arriving: 'People arriving', lively: 'In full swing', 'last-call': 'Winding down' })[spot.phase];
}

export function nightlifeSpotClosedReason(state: GameState, spot: NightlifeSpotFrame): string | null {
  const venue = venueById(spot.venueId);
  if (venue) return venueNightlifeReason(state, venue);
  return inOpenLand(playableWorld(state, WORLD), spot) ? null
    : 'Palace Strand opens when Saltmere becomes accessible through the story. You can also choose the independent boardwalk visit from the title screen.';
}

export function nightlifeVenueStatus(state: GameState, venueId: string, weather?: Weather): string | undefined {
  const spot = nightlifeFrame(state.time, weather).spots.find(item => item.venueId === venueId);
  if (!spot) return;
  const reason = nightlifeSpotClosedReason(state, spot);
  if (reason) return reason;
  if (!venueNightlifeEnabled(state)) return 'Night program paused';
  const event = spot.event;
  return event && event.phase !== 'finished' && event.phase !== 'upcoming'
    ? `${nightlifeEventStatus(event)} · ${event.title}`
    : `${nightlifeSpotStatus(spot)} · Night crowd ${nightlifeHoursLabel(spot.hours)}`;
}

/** The same public threshold is used by the card, atlas and the real doorway. */
function routeButton(spot: NightlifeSpotFrame, state: GameState, reason: string | null): string {
  const venue = venueById(spot.venueId);
  const blocked = venue ? reason ?? nightlifeSpotClosedReason(state, spot)
    : nightlifeSpotClosedReason(state, spot) ?? atlasNavigationReason(state);
  const selected = venue && state.venueWaypoint === venue.id;
  const action = venue ? 'venue-route' : 'nightlife-route';
  const value = venue?.id ?? spot.id;
  const meters = Math.round(Math.hypot(state.player.x - spot.x, state.player.z - spot.z));
  return `<button type="button" class="nightlife-route" data-action="${action}" data-value="${escape(value)}"${blocked ? ` disabled title="${escape(blocked)}"` : ''}${venue ? ` aria-pressed="${!!selected}"` : ''}>${sign(venue ? 'door' : 'map')}<span>${selected ? 'Route selected' : venue ? 'Route to entrance' : 'Find on atlas'}</span><small>${meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`}</small>${sign('right')}</button>`;
}

/** A schedule is public information. Reading it never starts or rerolls a night. */
export function nightlifeDirectory(state: GameState, weather: Weather | undefined, accessReason: string | null): string {
  const frame = nightlifeFrame(state.time, weather);
  const enabled = venueNightlifeEnabled(state);
  const available = (spot: NightlifeSpotFrame) => !nightlifeSpotClosedReason(state, spot);
  const busy = enabled ? frame.spots.filter(spot => spot.phase !== 'quiet' && spot.energy > .12 && available(spot)) : [];
  const eventRank = { live: 0, ending: 1, upcoming: 2, 'weather-hold': 3, finished: 4 };
  const events = enabled ? frame.events.filter(event => available(frame.spots.find(spot => spot.id === event.spotId)!))
    .sort((a, b) => eventRank[a.phase] - eventRank[b.phase] || a.hours[0] - b.hours[0]) : [];
  const live = events.filter(event => event.phase === 'live' || event.phase === 'ending');
  const current = live[0] ?? events.find(event => event.phase === 'upcoming');
  const spotlight = current ? frame.spots.find(spot => spot.id === current.spotId) : [...busy].sort((a, b) => b.energy - a.energy)[0];
  const clock = worldClock(state.time).label;
  const lead = !enabled ? 'Late crowds and special events return when this chapter gives way to the open city.' : frame.hour >= 18 || frame.hour < 6
    ? 'Follow the crowd from supper to the last record. Different corners keep different hours.'
    : 'The night starts with supper and stretches toward the first shift. See where the city will gather.';
  const weatherNote = weather === 'superstorm' || weather === 'blizzard' || weather === 'storm'
    ? 'Rough weather moves the night indoors. Outdoor programs may be held while the front passes.'
    : 'Outdoor events follow the weather. Kitchens, listening rooms and dance floors keep their own hours.';
  let next: { nights: number; title: string; place: string; hours: string } | undefined;
  for (let nights = 1; enabled && nights <= NIGHTLIFE_CYCLE && !next; nights++) {
    const future = nightlifeFrame(state.time + nights * CITY_DAY_SECONDS);
    const event = future.events.find(event => available(future.spots.find(spot => spot.id === event.spotId)!));
    if (event) next = { nights, title: event.title, place: future.spots.find(spot => spot.id === event.spotId)?.name ?? '', hours: nightlifeHoursLabel(event.hours) };
  }
  const spotRank = { lively: 0, arriving: 1, 'last-call': 2, quiet: 3 };
  const spots = [...frame.spots].sort((a, b) => Number(!available(a)) - Number(!available(b)) || spotRank[a.phase] - spotRank[b.phase] || b.energy - a.energy);
  return `<div class="nightlife-masthead"><div><span class="nightlife-eyebrow">VESPER AFTER HOURS${enabled ? ` / NIGHT ${frame.night + 1}` : ''}</span><h3>Tonight in the city</h3><p>${lead}</p></div><div class="nightlife-clock"><strong>${enabled ? clock : 'Quiet city'}</strong><span>${enabled ? 'City time' : 'Chapter time'}</span></div></div>
    <div class="nightlife-pulse">${enabled ? `<span><b>${busy.length}</b> lively destinations</span><span><b>${live.length}</b> events happening now</span><span>Food · Music · Waterfront</span>` : '<span>Night programs are paused during this chapter.</span>'}</div>
    ${spotlight ? `<article class="nightlife-spotlight"><div class="nightlife-spotlight-mark">${sign(current ? nightlifeEventSigns[current.kind] : nightlifeSpotSigns[spotlight.kind])}</div><div><span class="nightlife-eyebrow">${current ? nightlifeEventStatus(current) : 'Follow the lights'}</span><h4>${escape(current?.title ?? spotlight.name)}</h4><p>${escape(current?.description ?? spotlight.description)}</p><span class="nightlife-address">${escape(spotlight.name)} · ${nightlifeHoursLabel(current?.hours ?? spotlight.hours)}</span>${routeButton(spotlight, state, accessReason)}</div></article>` : ''}
    <div class="nightlife-section-heading"><h4>On the bill</h4><span>Occasional nights</span></div>
    ${events.length ? `<div class="nightlife-events">${events.map(event => {
      const spot = frame.spots.find(item => item.id === event.spotId)!;
      return `<article class="nightlife-event nightlife-event-${event.phase}"><div class="nightlife-event-heading">${sign(nightlifeEventSigns[event.kind])}<span>${nightlifeEventStatus(event)}</span><time>${nightlifeHoursLabel(event.hours)}</time></div><h5>${escape(event.title)}</h5><p>${escape(event.description)}</p><span class="nightlife-address">${escape(spot.name)} · ${escape(spot.district)}</span>${event.phase === 'weather-hold' ? '<p class="nightlife-weather-note">The outdoor program is on hold. Nearby indoor places are listed below.</p>' : ''}${routeButton(spot, state, accessReason)}</article>`;
    }).join('')}</div>` : enabled ? '<div class="nightlife-quiet-night"><strong>A local kind of night.</strong><p>No special event at an available address tonight. The places below keep their regular hours.</p></div>' : '<div class="nightlife-quiet-night"><strong>The night is on pause.</strong><p>You can browse the late addresses below. Their usual night programs resume in open-city time.</p></div>'}
    ${next ? `<p class="nightlife-next">${sign('time')}<span><b>${next.nights === 1 ? 'Tomorrow night' : `In ${next.nights} nights`}</b> · ${escape(next.title)}<small>${escape(next.place)} · ${next.hours}</small></span></p>` : ''}
    <div class="nightlife-section-heading"><h4>${enabled ? 'Keep the night going' : 'Late addresses'}</h4><span>Everyday after hours</span></div>
    <div class="nightlife-places">${spots.map(spot => {
      const closed = nightlifeSpotClosedReason(state, spot);
      return `<article class="nightlife-place${closed || !enabled || spot.phase === 'quiet' ? ' nightlife-place-quiet' : ''}"><div class="nightlife-place-icon">${sign(nightlifeSpotSigns[spot.kind])}</div><div><span class="nightlife-eyebrow">${escape(spot.district)}</span><h5>${escape(spot.name)}</h5><p>${escape(closed ?? spot.description)}</p><div class="nightlife-place-meta"><span class="nightlife-status nightlife-status-${closed || !enabled ? 'quiet' : spot.phase}">${closed ? spot.venueId ? 'Currently closed' : 'Region not yet open' : enabled ? nightlifeSpotStatus(spot) : 'Night program paused'}</span>${closed ? '' : `<time>${nightlifeHoursLabel(spot.hours)}</time>`}</div>${routeButton(spot, state, accessReason)}</div></article>`;
    }).join('')}</div>
    <p class="nightlife-weather">${sign(enabled ? 'squall' : 'time')}<span>${enabled ? `${weatherNote} Special events rotate; a new night brings a new bill.` : 'Night programs follow the open-city clock. Public rooms retain their usual access rules during this chapter.'}</span></p>`;
}
