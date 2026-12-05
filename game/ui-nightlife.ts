import type { GameState } from './core/types';
import type { Weather } from './climate';
import { atlasNavigationReason } from './atlas-routing';
import { venueNightlifeEnabled, venueNightlifeReason } from './core/venues';
import { playableWorld } from './bellwether';
import { inOpenLand } from './regions/world';
import { WORLD } from './world';
import { venueById } from './venues';
import { worldClock } from './world-clock';
import { NIGHTLIFE_EVENTS, nextNightlifeAppearance, nightlifeClockLabel, nightlifeFrame, nightlifeHoursLabel, type NightlifeEventFrame, type NightlifeMomentKind, type NightlifeSpotFrame } from './nightlife-events';
import { sign, type Sign } from './ui-art';

const escape = (value: string) => value.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export const nightlifeSpotSigns: Record<NightlifeSpotFrame['kind'], Sign> = {
  boardwalk: 'pier', music: 'vinyl', dance: 'vinyl', food: 'dining', social: 'companion', arcade: 'ticket',
};

export const nightlifeEventSigns: Record<NightlifeEventFrame['kind'], Sign> = {
  'live-music': 'vinyl', 'night-market': 'till', dance: 'vinyl', cinema: 'ticket', fireworks: 'star', supper: 'dining', records: 'static-record',
};
const momentSigns: Record<NightlifeMomentKind, Sign> = {
  photograph: 'star', applause: 'star', supper: 'dining', conversation: 'companion',
  queue: 'door', dance: 'vinyl', listening: 'vinyl', departures: 'ferry',
};

export function nightlifeEventStatus(event: NightlifeEventFrame): string {
  if (event.phase === 'live' || event.phase === 'ending') return event.stageLabel;
  return ({ upcoming: 'Later tonight', live: 'Happening now', ending: 'Final moments', finished: 'Finished tonight', 'weather-hold': 'Weather hold' })[event.phase];
}

export function nightlifeSpotStatus(spot: NightlifeSpotFrame): string {
  if (spot.outdoors && spot.phase === 'lively' && spot.energy < .12) return 'Taking shelter';
  if (spot.moment && spot.moment.strength > .15) return spot.moment.label;
  return ({ quiet: 'Quiet hours', arriving: 'People arriving', lively: 'In full swing', 'last-call': 'Winding down' })[spot.phase];
}

export function nightlifeProgramNext(event: NightlifeEventFrame, time: number): string | undefined {
  if (event.phase === 'weather-hold' || event.phase === 'finished' || !event.nextStageLabel || event.nextStageIn === undefined) return;
  return `${event.nextStageLabel} at ${worldClock(time + event.nextStageIn).label}`;
}

function programProgress(event: NightlifeEventFrame, time: number): string {
  const next = nightlifeProgramNext(event, time);
  if (event.phase === 'finished' || event.phase === 'weather-hold') return '';
  const live = event.phase === 'live' || event.phase === 'ending';
  const progress = Math.round(Math.max(0, Math.min(1, event.stageProgress)) * 100);
  return `<div class="nightlife-stage"><div><span>${escape(live ? event.stageLabel : 'Coming up tonight')}</span>${next ? `<small>${escape(next)}</small>` : ''}</div>${live ? `<div class="nightlife-stage-track" role="progressbar" aria-label="${escape(event.stageLabel)}" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${progress}"><i style="width:${progress}%"></i></div>` : ''}</div>`;
}

function runningOrder(event: NightlifeEventFrame): string {
  if (!event.program?.length) return '';
  const current = event.phase === 'weather-hold' ? -1 : event.program.findIndex(cue => cue.stage === event.stage && cue.label === event.stageLabel);
  return `<ol class="nightlife-running-order" aria-label="${escape(event.title)} running order">${event.program.map((cue, index) => `<li${index === current ? ' class="is-current" aria-current="step"' : event.phase === 'finished' || current > index ? ' class="is-past"' : ''}><time>${nightlifeClockLabel(cue.at)}</time><span>${escape(cue.label)}</span>${index === current ? '<b>NOW</b>' : ''}</li>`).join('')}</ol>`;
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

export function nightlifeVenueMoment(state: GameState, venueId: string, weather?: Weather): string | undefined {
  if (!venueNightlifeEnabled(state)) return;
  const spot = nightlifeFrame(state.time, weather).spots.find(item => item.venueId === venueId);
  if (!spot || nightlifeSpotClosedReason(state, spot)) return;
  if (spot.moment && spot.moment.strength > .15) return `${spot.moment.label}. ${spot.moment.description}`;
  return spot.event ? nightlifeProgramNext(spot.event, state.time) : undefined;
}

/** The same public threshold is used by the card, atlas and the real doorway. */
function routeButton(spot: NightlifeSpotFrame, state: GameState, reason: string | null, context = 'place'): string {
  const venue = venueById(spot.venueId);
  const blocked = venue ? reason ?? nightlifeSpotClosedReason(state, spot)
    : nightlifeSpotClosedReason(state, spot) ?? atlasNavigationReason(state);
  const selected = venue && state.venueWaypoint === venue.id;
  const action = venue ? 'venue-route' : 'nightlife-route';
  const value = venue?.id ?? spot.id;
  const meters = Math.round(Math.hypot(state.player.x - spot.x, state.player.z - spot.z));
  return `<button type="button" class="nightlife-route" data-action="${action}" data-value="${escape(value)}" data-nightlife-route="${escape(`${context}:${spot.id}`)}"${blocked ? ` disabled title="${escape(blocked)}"` : ''}${venue ? ` aria-pressed="${!!selected}"` : ''}>${sign(venue ? 'door' : 'map')}<span>${selected ? 'Route selected' : venue ? 'Route to entrance' : 'Find on atlas'}</span><small>${meters < 1000 ? `${meters} m` : `${(meters / 1000).toFixed(1)} km`}</small>${sign('right')}</button>`;
}

function boardwalkInvitation(spot: NightlifeSpotFrame): string {
  const note = spot.id === 'strand-promenade' ? 'At the program board beside the northern takeaway windows, use interact to read tonight’s local program.'
    : spot.energy <= .08 ? undefined : spot.id === 'strand-pavilion'
    ? 'Come on foot and unarmed. Use interact at the pavilion to join the dancing, listen between sets, or watch picture night. Move or interact again to leave.'
    : spot.id === 'strand-pier' ? 'Come on foot and unarmed. Use interact at the pier lookout to watch the bay or tonight’s display. Move or interact again to leave.' : undefined;
  return note ? `<p class="nightlife-invitation">${sign('companion')}<span>${escape(note)}</span></p>` : '';
}

/** A schedule is public information. Reading it never starts or rerolls a night. */
export function nightlifeDirectory(state: GameState, weather: Weather | undefined, accessReason: string | null): string {
  const frame = nightlifeFrame(state.time, weather);
  const enabled = venueNightlifeEnabled(state);
  const closures = new Map(frame.spots.map(spot => [spot.id, nightlifeSpotClosedReason(state, spot)]));
  const available = (spot: NightlifeSpotFrame) => !closures.get(spot.id);
  const busy = enabled ? frame.spots.filter(spot => spot.phase !== 'quiet' && spot.energy > .12 && available(spot)) : [];
  const eventRank = { live: 0, ending: 1, upcoming: 2, 'weather-hold': 3, finished: 4 };
  const events = enabled ? frame.events.filter(event => available(frame.spots.find(spot => spot.id === event.spotId)!))
    .sort((a, b) => eventRank[a.phase] - eventRank[b.phase] || a.hours[0] - b.hours[0]) : [];
  const live = events.filter(event => event.phase === 'live' || event.phase === 'ending');
  const current = live[0] ?? events.find(event => event.phase === 'upcoming');
  const spotlight = current ? frame.spots.find(spot => spot.id === current.spotId) : [...busy].sort((a, b) => b.energy - a.energy)[0];
  const localNow = busy.filter(spot => spot.moment && spot.moment.strength > .15)
    .sort((a, b) => Math.hypot(a.x - state.player.x, a.z - state.player.z) - Math.hypot(b.x - state.player.x, b.z - state.player.z)).slice(0, 4);
  const clock = worldClock(state.time).label;
  const lead = !enabled ? 'Late crowds and special events return when this chapter gives way to the open city.' : frame.hour >= 18 || frame.hour < 6
    ? 'Follow the crowd from supper to the last record. Different corners keep different hours.'
    : 'The night starts with supper and stretches toward the first shift. See where the city will gather.';
  const weatherNote = weather === 'superstorm' || weather === 'blizzard' || weather === 'storm'
    ? 'Rough weather moves the night indoors. Outdoor programs may be held while the front passes.'
    : 'Outdoor events follow the weather. Kitchens, listening rooms and dance floors keep their own hours.';
  const upcoming = enabled ? NIGHTLIFE_EVENTS.flatMap(event => {
    const place = frame.spots.find(spot => spot.id === event.spotId);
    if (!place || !available(place)) return [];
    const next = nextNightlifeAppearance(event, state.time);
    return next.night > frame.night ? [{ event, place, next, nights: next.night - frame.night }] : [];
  }).sort((a, b) => a.next.inSeconds - b.next.inSeconds).slice(0, 3) : [];
  const spotRank = { lively: 0, arriving: 1, 'last-call': 2, quiet: 3 };
  const spots = [...frame.spots].sort((a, b) => Number(!available(a)) - Number(!available(b)) || spotRank[a.phase] - spotRank[b.phase] || b.energy - a.energy);
  return `<div class="nightlife-masthead"><div><span class="nightlife-eyebrow">VESPER AFTER HOURS${enabled ? ` / NIGHT ${frame.night + 1}` : ''}</span><h3>Tonight in the city</h3><p>${lead}</p></div><div class="nightlife-clock"><strong>${enabled ? clock : 'Quiet city'}</strong><span>${enabled ? 'City time' : 'Chapter time'}</span></div></div>
    <div class="nightlife-pulse">${enabled ? `<span><b>${busy.length}</b> lively destinations</span><span><b>${live.length}</b> events happening now</span><span>Food · Music · Waterfront</span>` : '<span>Night programs are paused during this chapter.</span>'}</div>
    ${spotlight ? `<article class="nightlife-spotlight"><div class="nightlife-spotlight-mark">${sign(current ? nightlifeEventSigns[current.kind] : nightlifeSpotSigns[spotlight.kind])}</div><div><span class="nightlife-eyebrow">${current ? escape(nightlifeEventStatus(current)) : 'Follow the lights'}</span><h4>${escape(current?.title ?? spotlight.name)}</h4><p>${escape(current?.description ?? spotlight.moment?.description ?? spotlight.description)}</p><span class="nightlife-address">${escape(spotlight.name)} · ${nightlifeHoursLabel(current?.hours ?? spotlight.hours)}</span>${current ? programProgress(current, state.time) : ''}${routeButton(spotlight, state, accessReason, 'spotlight')}</div></article>` : ''}
    ${localNow.length ? `<div class="nightlife-section-heading"><h4>Around the city now</h4><span>Small scenes · Nearby first</span></div><div class="nightlife-moments">${localNow.map(spot => {
      const moment = spot.moment!;
      return `<article class="nightlife-moment"><div class="nightlife-moment-heading">${sign(momentSigns[moment.kind])}<span>${escape(moment.label)}</span></div><h5>${escape(spot.name)}</h5><p>${escape(moment.description)}</p><span class="nightlife-address">${escape(spot.district)}</span>${routeButton(spot, state, accessReason, 'moment')}</article>`;
    }).join('')}</div>` : ''}
    <div class="nightlife-section-heading"><h4>On the bill</h4><span>Occasional nights</span></div>
    ${events.length ? `<div class="nightlife-events">${events.map(event => {
      const spot = frame.spots.find(item => item.id === event.spotId)!;
      return `<article class="nightlife-event nightlife-event-${event.phase}"><div class="nightlife-event-heading">${sign(nightlifeEventSigns[event.kind])}<span>${escape(nightlifeEventStatus(event))}</span><time>${nightlifeHoursLabel(event.hours)}</time></div><h5>${escape(event.title)}</h5><p>${escape(event.description)}</p><span class="nightlife-address">${escape(spot.name)} · ${escape(spot.district)}</span>${programProgress(event, state.time)}${runningOrder(event)}${event.phase === 'weather-hold' ? '<p class="nightlife-weather-note">The outdoor program is on hold. Nearby indoor places are listed below.</p>' : ''}${routeButton(spot, state, accessReason, `event:${event.id}`)}</article>`;
    }).join('')}</div>` : enabled ? '<div class="nightlife-quiet-night"><strong>A local kind of night.</strong><p>No special event at an available address tonight. The places below keep their regular hours.</p></div>' : '<div class="nightlife-quiet-night"><strong>The night is on pause.</strong><p>You can browse the late addresses below. Their usual night programs resume in open-city time.</p></div>'}
    ${upcoming.length ? `<div class="nightlife-section-heading"><h4>Another night, another plan</h4><span>Next on the calendar</span></div><div class="nightlife-calendar">${upcoming.map(({ event, place, nights }) => `<article><span class="nightlife-eyebrow">${nights === 1 ? 'Tomorrow night' : `In ${nights} nights`}</span><h5>${sign(nightlifeEventSigns[event.kind])}${escape(event.title)}</h5><p>${escape(place.name)}<time>${nightlifeHoursLabel(event.hours)}</time></p>${routeButton(place, state, accessReason, `calendar:${event.id}`)}</article>`).join('')}</div>` : ''}
    <div class="nightlife-section-heading"><h4>${enabled ? 'Keep the night going' : 'Late addresses'}</h4><span>Everyday after hours</span></div>
    <div class="nightlife-places">${spots.map(spot => {
      const closed = closures.get(spot.id), moment = enabled && !closed && spot.moment && spot.moment.strength > .15 ? spot.moment : undefined;
      return `<article class="nightlife-place${closed || !enabled || spot.phase === 'quiet' ? ' nightlife-place-quiet' : ''}"><div class="nightlife-place-icon">${sign(nightlifeSpotSigns[spot.kind])}</div><div><span class="nightlife-eyebrow">${escape(spot.district)}</span><h5>${escape(spot.name)}</h5><p>${escape(closed ?? spot.description)}</p>${moment ? `<p class="nightlife-place-moment">${sign(momentSigns[moment.kind])}<span>${escape(moment.description)}</span></p>` : ''}<div class="nightlife-place-meta"><span class="nightlife-status nightlife-status-${closed || !enabled ? 'quiet' : spot.phase}">${closed ? spot.venueId ? 'Currently closed' : 'Region not yet open' : enabled ? escape(nightlifeSpotStatus(spot)) : 'Night program paused'}</span>${closed ? '' : `<time>${nightlifeHoursLabel(spot.hours)}</time>`}</div>${enabled && !closed ? boardwalkInvitation(spot) : ''}${routeButton(spot, state, accessReason)}</div></article>`;
    }).join('')}</div>
    <p class="nightlife-weather">${sign(enabled ? 'squall' : 'time')}<span>${enabled ? `${weatherNote} Special events rotate; a new night brings a new bill.` : 'Night programs follow the open-city clock. Public rooms retain their usual access rules during this chapter.'}</span></p>`;
}
