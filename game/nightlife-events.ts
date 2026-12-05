import type { Weather } from './climate';
import { CITY_DAY_SECONDS, START_MINUTES, worldClock } from './world-clock';

export type NightlifeKind = 'boardwalk' | 'music' | 'dance' | 'food' | 'social' | 'arcade';
export type NightlifeEventKind = 'live-music' | 'night-market' | 'dance' | 'cinema' | 'fireworks' | 'supper' | 'records';
export type NightlifePhase = 'quiet' | 'arriving' | 'lively' | 'last-call';
export type NightlifeEventPhase = 'upcoming' | 'live' | 'ending' | 'finished' | 'weather-hold';
export interface NightlifeSpot {
  readonly id: string; readonly name: string; readonly district: string;
  readonly venueId?: string; readonly buildingId?: string;
  readonly x: number; readonly z: number; readonly kind: NightlifeKind;
  readonly hours: readonly [number, number]; readonly color: number;
  readonly description: string;
  /** Peak additional residents; the director shares the ordinary crowd budget. */
  readonly crowd: number; readonly outdoors?: boolean;
}
export interface NightlifeEvent {
  readonly id: string; readonly spotId: string; readonly title: string; readonly description: string;
  readonly kind: NightlifeEventKind; readonly hours: readonly [number, number]; readonly color: number;
  readonly nights: readonly number[]; readonly outdoors?: boolean;
}
export interface NightlifeEventFrame extends NightlifeEvent {
  x: number; z: number; venueId?: string; phase: NightlifeEventPhase; intensity: number;
  /** Evening's calendar day, held through midnight until 06:00. */
  night: number;
  /** Next performance after the current one, or tonight when it is still upcoming. */
  nextNight: number;
  /** Saved simulation seconds until the next performance. */
  nextStartIn: number;
}
export interface NightlifeSpotFrame extends NightlifeSpot {
  phase: NightlifePhase; energy: number; event?: NightlifeEventFrame;
}
export interface NightlifeFrame {
  night: number; hour: number; phase: 'daytime' | 'evening' | 'late-night' | 'last-call';
  spots: readonly NightlifeSpotFrame[];
  /** Only this evening's bill. Quiet nights intentionally return an empty bill. */
  events: readonly NightlifeEventFrame[];
}
const spot = (definition: NightlifeSpot): Readonly<NightlifeSpot> => Object.freeze(definition);
const show = (definition: NightlifeEvent): Readonly<NightlifeEvent> => Object.freeze(definition);

/** Real forecourts and clear timber, shared by crowds, lamps, the directory and map pins. */
export const NIGHTLIFE_SPOTS: readonly Readonly<NightlifeSpot>[] = Object.freeze([
  spot({ id: 'strand-promenade', name: 'Palace Boardwalk', district: 'Palace Strand', x: 1806, z: 680,
    kind: 'boardwalk', hours: [18, 2.5], color: 0xe6a2bc, crowd: 26, outdoors: true,
    description: 'Takeaway windows, little groups between the shopfronts, and a slow walk beside the water.' }),
  spot({ id: 'strand-pier', name: 'Palace Pleasure Pier', district: 'Palace Strand', x: 1866, z: 762,
    kind: 'boardwalk', hours: [18.5, 2], color: 0x9cacf4, crowd: 24, outdoors: true,
    description: 'The wheel turns above the bay. Couples linger at the rails while the next ride fills.' }),
  spot({ id: 'strand-pavilion', name: 'The Pavilion', district: 'Palace Strand', x: 1816, z: 908,
    kind: 'music', hours: [19, 2], color: 0xbc9be9, crowd: 22, outdoors: true,
    description: 'A small dance under the canopy, a conversation at its edge, and the sea behind the music.' }),
  spot({ id: 'mercer-late', name: 'Mercer Diner', district: 'Breakwater', venueId: 'mercer-diner', buildingId: 'mercer',
    x: 43, z: 41, kind: 'food', hours: [18, 6], color: 0xe7a38e, crowd: 14,
    description: 'The kettle stays on for dock crews, dancers, taxi drivers and anyone between one day and the next.' }),
  spot({ id: 'saint-electric', name: 'Saint Electric', district: 'Breakwater', venueId: 'saint-electric', buildingId: 'saint-electric',
    x: 26, z: -9.7, kind: 'dance', hours: [20, 5], color: 0xd791c9, crowd: 22,
    description: 'The queue shuffles forward, friends rejoin outside, and a few dancers refuse to leave the beat indoors.' }),
  spot({ id: 'blue-hour-late', name: 'Blue Hour', district: 'Breakwater', venueId: 'blue-hour', buildingId: 'blue-hour',
    x: 61, z: -7.1, kind: 'music', hours: [18, 4], color: 0x91ace8, crowd: 12,
    description: 'Record collectors, off-duty musicians and one last conversation beneath the blue sign.' }),
  spot({ id: 'palace-ballroom', name: 'The Palace Ballroom', district: 'Breakwater', venueId: 'palace-dancehall', buildingId: 'east-theatre',
    x: 112, z: -10.8, kind: 'dance', hours: [20, 5], color: 0xdca0ba, crowd: 18,
    description: 'A second wind after midnight: dancing inside, coats over shoulders and goodbyes that take a while.' }),
  spot({ id: 'union-after-hours', name: 'Union Taproom', district: 'Breakwater', venueId: 'union-taproom', buildingId: 'union-annex',
    x: -15, z: -12.3, kind: 'social', hours: [18, 4.5], color: 0xd49e8d, crowd: 10,
    description: 'Pool regulars carry their arguments outside. The kitchen feeds the people coming off the late shift.' }),
  spot({ id: 'quay-supper', name: 'Quay Fish Market', district: 'Breakwater', venueId: 'quay-fish-market', buildingId: 'east-fishmarket',
    x: 111, z: 55.5, kind: 'food', hours: [18, 1.5], color: 0xa0b6e5, crowd: 12,
    description: 'Paper-wrapped suppers, friends sharing the last chips, and the smell of the evening catch.' }),
  spot({ id: 'canal-supper', name: 'Canal Kitchen', district: 'Low Ward', venueId: 'canal-kitchen', buildingId: 'city-canal-market',
    x: -40, z: -175, kind: 'food', hours: [18, 1], color: 0xe0aaa0, crowd: 16,
    description: 'Neighbors meet over warm bowls after the produce stalls pack away. There is always room for another chair.' }),
  spot({ id: 'lantern-late', name: 'Lantern Court', district: 'Blackglass', venueId: 'lantern-noodle-bar', buildingId: 'city-lantern-court',
    x: 520, z: -659, kind: 'food', hours: [19, 5], color: 0xc99bdd, crowd: 22,
    description: 'Broth steam, moving queues and supper after the clubs. The court gets its second rush after midnight.' }),
  spot({ id: 'palace-encore', name: 'Grand Palace', district: 'Blackglass', venueId: 'grand-palace', buildingId: 'city-blackglass-palace',
    x: 280, z: -575, kind: 'music', hours: [19, 1.5], color: 0xe5a3b0, crowd: 16,
    description: 'Audience groups gather beneath the marquee, compare the encore and drift toward a late supper.' }),
  spot({ id: 'arcade-after-hours', name: 'Blue Hour Arcade & Records', district: 'Blackglass', venueId: 'blue-hour-arcade', buildingId: 'city-blue-hour-arcade',
    x: 440, z: -495, kind: 'arcade', hours: [18, 3], color: 0x9ca4e9, crowd: 16,
    description: 'Cabinet regulars take a breather with record sleeves under their arms. Somebody is always waiting for a rematch.' }),
  spot({ id: 'dispatch-supper', name: 'Dispatch Canteen', district: 'Switchyard', venueId: 'freight-exchange', buildingId: 'city-freight-exchange',
    x: 360, z: -335, kind: 'food', hours: [21, 6], color: 0xadbbd4, crowd: 10,
    description: 'Thermos refills and quiet food between arrivals. The working city keeps its own hours.' }),
]);

/** A fortnight has six ordinary nights. No visit, reload or midnight rerolls the bill. */
export const NIGHTLIFE_CYCLE = 14;
export const NIGHTLIFE_EVENTS: readonly Readonly<NightlifeEvent>[] = Object.freeze([
  show({ id: 'pavilion-live', spotId: 'strand-pavilion', title: 'The Tide After Dark', kind: 'live-music', nights: [0],
    hours: [20.5, .5], color: 0xbd9ced, outdoors: true,
    description: 'A local band takes the pavilion. People dance under the canopy, with a quieter listening crowd along the timber.' }),
  show({ id: 'lantern-night-market', spotId: 'lantern-late', title: 'Lantern Night Market', kind: 'night-market', nights: [2],
    hours: [19, 1.5], color: 0xe4a2c7, outdoors: true,
    description: 'The ordinary supper rush grows into a late market: extra cooks, browsing neighbors and an evening that spills into the court.' }),
  show({ id: 'union-open-session', spotId: 'union-after-hours', title: 'Off the Clock', kind: 'live-music', nights: [3],
    hours: [20, 1], color: 0xdaaa9d,
    description: 'The shift crews bring their instruments. An unhurried taproom session, a running pool argument and a kitchen keeping up.' }),
  show({ id: 'saint-guest-selector', spotId: 'saint-electric', title: 'Saint Electric / Guest Selector', kind: 'dance', nights: [5],
    hours: [22, 4], color: 0xd598df,
    description: 'A visiting selector brings a different set. The queue builds late and the pavement catches the room’s pulse.' }),
  show({ id: 'pier-sky-bloom', spotId: 'strand-pier', title: 'Flowers Above the Bay', kind: 'fireworks', nights: [6],
    hours: [23.5, .25], color: 0xb9b6ff, outdoors: true,
    description: 'A short, occasional pier celebration. The crowd turns toward the water as rose, violet and silver blooms rise over the bay.' }),
  show({ id: 'mercer-night-table', spotId: 'mercer-late', title: 'The Long Table', kind: 'supper', nights: [8],
    hours: [21, 3], color: 0xe9aca0,
    description: 'Mae keeps the night-shift table going. Cooks, nurses and harbor workers meet between shifts over supper and fresh coffee.' }),
  show({ id: 'pavilion-picture-night', spotId: 'strand-pavilion', title: 'Pictures on the Pier', kind: 'cinema', nights: [10],
    hours: [21, .5], color: 0xabb8eb, outdoors: true,
    description: 'The pavilion becomes a little open-air picture house. Friends gather for the late reel with the water moving behind them.' }),
  show({ id: 'arcade-sleeve-exchange', spotId: 'arcade-after-hours', title: 'Sleeve Notes', kind: 'records', nights: [11],
    hours: [19.5, .5], color: 0xc6a4ea,
    description: 'Local collectors bring their spare records. Sleeves change hands, a small crowd listens outside, and the cabinets stay busy.' }),
]);

const spotsById = new Map(NIGHTLIFE_SPOTS.map(place => [place.id, place]));
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
const extendedHour = (hour: number) => hour < 6 ? hour + 24 : hour;
const span = (hours: readonly [number, number]): readonly [number, number] =>
  [hours[0], hours[1] <= hours[0] ? hours[1] + 24 : hours[1]];
export const severeNightlifeWeather = (weather?: Weather): boolean => weather === 'storm' || weather === 'superstorm' || weather === 'blizzard';

export function nightlifeClockLabel(hour: number): string {
  const minute = Math.round(((hour % 24 + 24) % 24) * 60) % 1440;
  return `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`;
}
export const nightlifeHoursLabel = (hours: readonly [number, number]): string =>
  `${nightlifeClockLabel(hours[0])}–${nightlifeClockLabel(hours[1])}`;

/** A 01:00 set belongs to yesterday's bill. */
export function nightlifeNight(time: number): number {
  const clock = worldClock(time);
  return clock.day - Number(clock.hour < 6);
}
export function nextNightlifeAppearance(event: NightlifeEvent, time: number): { night: number; inSeconds: number } {
  const elapsed = Number.isFinite(time) ? Math.max(0, time) : 0;
  const current = nightlifeNight(elapsed), hour = extendedHour(worldClock(elapsed).hour);
  for (let ahead = 0; ahead <= NIGHTLIFE_CYCLE; ahead++) {
    const night = current + ahead;
    if (!event.nights.includes(((night % NIGHTLIFE_CYCLE) + NIGHTLIFE_CYCLE) % NIGHTLIFE_CYCLE)) continue;
    if (ahead === 0 && hour >= event.hours[0]) continue;
    const starts = (night * 1440 + event.hours[0] * 60 - START_MINUTES) * CITY_DAY_SECONDS / 1440;
    return { night, inSeconds: Math.max(0, starts - elapsed) };
  }
  return { night: current + NIGHTLIFE_CYCLE, inSeconds: CITY_DAY_SECONDS * NIGHTLIFE_CYCLE };
}

// All consumers share this small frame rather than rebuilding at physics frequency.
let cached: { time: number; weather?: Weather; frame: NightlifeFrame } | undefined;
export function nightlifeFrame(time: number, weather?: Weather): NightlifeFrame {
  const elapsed = Number.isFinite(time) ? Math.max(0, time) : 0, sample = Math.floor(elapsed * 2) / 2;
  if (cached?.time === sample && cached.weather === weather) return cached.frame;
  const clock = worldClock(sample), night = clock.day - Number(clock.hour < 6), hour = extendedHour(clock.hour);
  const cycle = ((night % NIGHTLIFE_CYCLE) + NIGHTLIFE_CYCLE) % NIGHTLIFE_CYCLE;
  const events: NightlifeEventFrame[] = NIGHTLIFE_EVENTS.filter(event => event.nights.includes(cycle)).map(event => {
    const place = spotsById.get(event.spotId)!, [start, end] = span(event.hours);
    const running = hour >= start && hour < end, hold = running && !!event.outdoors && severeNightlifeWeather(weather);
    const phase: NightlifeEventPhase = hour < start ? 'upcoming' : hour >= end ? 'finished' : hold ? 'weather-hold'
      : hour > end - .35 ? 'ending' : 'live';
    const intensity = running && !hold ? smooth((hour - start) / .18) * smooth((end - hour) / .24) : 0;
    const next = nextNightlifeAppearance(event, sample);
    return { ...event, x: place.x, z: place.z, venueId: place.venueId, phase, intensity, night,
      nextNight: next.night, nextStartIn: next.inSeconds };
  });
  const spots: NightlifeSpotFrame[] = NIGHTLIFE_SPOTS.map(place => {
    const [start, end] = span(place.hours), active = hour >= start && hour < end;
    const event = events.find(show => show.spotId === place.id);
    const phase: NightlifePhase = !active ? 'quiet' : hour < start + 1 ? 'arriving' : hour >= end - .75 ? 'last-call' : 'lively';
    const envelope = active ? smooth((hour - start) / 1.2) * smooth((end - hour) / .8) : 0;
    const lateRush = place.kind === 'food' ? .87 + .13 * Math.cos((hour - 25) * .72)
      : place.kind === 'dance' ? .75 + .25 * smooth((hour - 21) / 3) : 1;
    const variation = .86 + .14 * Math.sin((night + 1) * 2.13 + place.x * .021 + place.z * .013) ** 2;
    const weatherScale = place.outdoors && severeNightlifeWeather(weather) ? .08 : weather === 'rain' || weather === 'snow' ? .8 : 1;
    const energy = clamp(envelope * lateRush * variation * weatherScale + (event?.intensity ?? 0) * .3);
    return { ...place, phase, energy, event };
  });
  const frame: NightlifeFrame = { night, hour: clock.hour,
    phase: clock.hour >= 6 && clock.hour < 18 ? 'daytime' : clock.hour >= 18 && clock.hour < 23 ? 'evening'
      : clock.hour >= 3 && clock.hour < 6 ? 'last-call' : 'late-night', spots, events };
  cached = { time: sample, weather, frame }; return frame;
}
export function spotNightlife(id: string, time: number, weather?: Weather): NightlifeSpotFrame | undefined {
  return nightlifeFrame(time, weather).spots.find(place => place.id === id || place.venueId === id);
}
