import type { Weather } from './climate';
import type { StreetActivity } from './core/crowd-venues';
import { CITY_DAY_SECONDS, START_MINUTES, worldClock } from './world-clock';

export type NightlifeKind = 'boardwalk' | 'music' | 'dance' | 'food' | 'social' | 'arcade';
export type NightlifeEventKind = 'live-music' | 'night-market' | 'dance' | 'cinema' | 'fireworks' | 'supper' | 'records';
export type NightlifePhase = 'quiet' | 'arriving' | 'lively' | 'last-call';
export type NightlifeEventPhase = 'upcoming' | 'live' | 'ending' | 'finished' | 'weather-hold';
export type NightlifeEventStage = 'announced' | 'doors' | 'first-set' | 'interval' | 'second-set' | 'encore'
  | 'last-orders' | 'closing' | 'finished' | 'weather-hold';
export type NightlifeMomentKind = 'photograph' | 'applause' | 'supper' | 'conversation' | 'queue' | 'dance' | 'listening' | 'departures';
export interface NightlifeProgramCue {
  /** City clock hour; hours after midnight still belong to the evening's bill. */
  readonly at: number;
  readonly stage: Exclude<NightlifeEventStage, 'announced' | 'finished' | 'weather-hold'>;
  readonly label: string;
}
export interface NightlifeMoment {
  /** Includes the evening and short scene window, so reactions fire once. */
  readonly id: string; readonly kind: NightlifeMomentKind;
  readonly label: string; readonly description: string;
  readonly activity: StreetActivity; readonly strength: number;
}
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
  readonly program?: readonly NightlifeProgramCue[];
}
export interface NightlifeEventFrame extends NightlifeEvent {
  x: number; z: number; venueId?: string; phase: NightlifeEventPhase; intensity: number;
  /** Evening's calendar day, held through midnight until 06:00. */
  night: number;
  /** Next performance after the current one, or tonight when it is still upcoming. */
  nextNight: number;
  /** Saved simulation seconds until the next performance. */
  nextStartIn: number;
  stage: NightlifeEventStage; stageLabel: string; stageProgress: number;
  nextStageLabel?: string;
  /** Saved simulation seconds until the next change in this performance. */
  nextStageIn?: number;
}
export interface NightlifeSpotFrame extends NightlifeSpot {
  phase: NightlifePhase; energy: number; event?: NightlifeEventFrame; moment?: NightlifeMoment;
}
export interface NightlifeFrame {
  night: number; hour: number; phase: 'daytime' | 'evening' | 'late-night' | 'last-call';
  spots: readonly NightlifeSpotFrame[];
  /** Only this evening's bill. Quiet nights intentionally return an empty bill. */
  events: readonly NightlifeEventFrame[];
}
const spot = (definition: NightlifeSpot): Readonly<NightlifeSpot> => Object.freeze(definition);
const show = (definition: NightlifeEvent): Readonly<NightlifeEvent> => Object.freeze(definition);
const cue = (at: number, stage: NightlifeProgramCue['stage'], label: string): NightlifeProgramCue => ({ at, stage, label });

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
  // Append places: the crowd director reserves resident identities by catalog position.
  spot({ id: 'harbor-hotel-late', name: 'Harbor Hotel', district: 'Breakwater', venueId: 'harbor-hotel', buildingId: 'north-hotel',
    x: 42, z: -94.15, kind: 'social', hours: [19, 4], color: 0xc1a0af, crowd: 8,
    description: 'Late arrivals meet the night porter. A pot of tea, a folded newspaper and soft conversation keep the lobby awake.' }),
  spot({ id: 'sutter-night-wash', name: 'Sutter Washhouse', district: 'Low Ward', venueId: 'sutter-washhouse', buildingId: 'city-sutter-court',
    x: 40, z: -375.15, kind: 'social', hours: [18, 2], color: 0xb2a2c7, crowd: 10,
    description: 'The last dryer gives neighbors time to talk. Shift workers share the folding table and trade something good to read.' }),
  spot({ id: 'radio-night-window', name: 'Vesper Community Radio', district: 'Municipal Core', venueId: 'vesper-radio', buildingId: 'city-vesper-radio',
    x: 40, z: -517.15, kind: 'music', hours: [20, 4], color: 0xaaaee2, crowd: 10,
    description: 'Listeners leave requests at the door while volunteers sort the next stack of records. The red light stays on.' }),
  spot({ id: 'ferry-last-light', name: 'South Ferry Terminal', district: 'Breakwater', venueId: 'south-ferry', buildingId: 'city-ferry-terminal',
    x: -360, z: 39.85, kind: 'social', hours: [19, 5], color: 0x9fb3d0, crowd: 12,
    description: 'Crews trade places, travelers share warm cups and a few friends linger after a goodbye beneath the terminal lamps.' }),
]);

/** A fortnight has six ordinary nights. No visit, reload or midnight rerolls the bill. */
export const NIGHTLIFE_CYCLE = 14;
export const NIGHTLIFE_EVENTS: readonly Readonly<NightlifeEvent>[] = Object.freeze([
  show({ id: 'pavilion-live', spotId: 'strand-pavilion', title: 'The Tide After Dark', kind: 'live-music', nights: [0],
    hours: [20.5, .5], color: 0xbd9ced, outdoors: true,
    program: [cue(20.5, 'doors', 'Gathering under the canopy'), cue(20.75, 'first-set', 'The first set'),
      cue(22, 'interval', 'A break beside the water'), cue(22.25, 'second-set', 'The band returns'),
      cue(23.75, 'encore', 'One more for the pier'), cue(.25, 'closing', 'Goodnights along the timber')],
    description: 'A local band takes the pavilion. People dance under the canopy, with a quieter listening crowd along the timber.' }),
  show({ id: 'lantern-night-market', spotId: 'lantern-late', title: 'Lantern Night Market', kind: 'night-market', nights: [2],
    hours: [19, 1.5], color: 0xe4a2c7, outdoors: true,
    program: [cue(19, 'doors', 'The stalls open'), cue(19.5, 'first-set', 'The early supper rush'),
      cue(21.75, 'interval', 'Fresh trays from the kitchens'), cue(22.25, 'second-set', 'The late market'),
      cue(.5, 'last-orders', 'Last bowls at the stalls'), cue(1.25, 'closing', 'Packing the court away')],
    description: 'The ordinary supper rush grows into a late market: extra cooks, browsing neighbors and an evening that spills into the court.' }),
  show({ id: 'union-open-session', spotId: 'union-after-hours', title: 'Off the Clock', kind: 'live-music', nights: [3],
    hours: [20, 1], color: 0xdaaa9d,
    program: [cue(20, 'doors', 'Instruments out, first round in'), cue(20.5, 'first-set', 'The shift crew session'),
      cue(22, 'interval', 'A round and a pool argument'), cue(22.5, 'second-set', 'A few more join the circle'),
      cue(.25, 'encore', 'The song everybody knows'), cue(.75, 'closing', 'Cases shut, coats on')],
    description: 'The shift crews bring their instruments. An unhurried taproom session, a running pool argument and a kitchen keeping up.' }),
  show({ id: 'saint-guest-selector', spotId: 'saint-electric', title: 'Saint Electric / Guest Selector', kind: 'dance', nights: [5],
    hours: [22, 4], color: 0xd598df,
    program: [cue(22, 'doors', 'The warm-up room'), cue(22.5, 'first-set', 'The resident opens'),
      cue(23.75, 'interval', 'The handover'), cue(0, 'second-set', 'The guest takes the room'),
      cue(3, 'encore', 'The last deep stretch'), cue(3.75, 'closing', 'One final record')],
    description: 'A visiting selector brings a different set. The queue builds late and the pavement catches the room’s pulse.' }),
  show({ id: 'pier-sky-bloom', spotId: 'strand-pier', title: 'Flowers Above the Bay', kind: 'fireworks', nights: [6],
    hours: [23.5, .25], color: 0xb9b6ff, outdoors: true,
    program: [cue(23.5, 'doors', 'Finding a place at the rail'), cue(23.75, 'first-set', 'The first blooms'),
      cue(23.9, 'interval', 'A breath above the water'), cue(0, 'second-set', 'Silver over the bay'),
      cue(1 / 12, 'encore', 'The bay lights up together'), cue(.2, 'closing', 'The last sparks settle')],
    description: 'A short, occasional pier celebration. The crowd turns toward the water as rose, violet and silver blooms rise over the bay.' }),
  show({ id: 'mercer-night-table', spotId: 'mercer-late', title: 'The Long Table', kind: 'supper', nights: [8],
    hours: [21, 3], color: 0xe9aca0,
    program: [cue(21, 'doors', 'Coffee on the tables'), cue(21.5, 'first-set', 'The first night-shift sitting'),
      cue(23, 'interval', 'Fresh pots and cleared plates'), cue(23.5, 'second-set', 'The next shift pulls up a chair'),
      cue(2.25, 'last-orders', 'Last bowls, another refill'), cue(2.75, 'closing', 'A slow goodbye at the counter')],
    description: 'Mae keeps the night-shift table going. Cooks, nurses and harbor workers meet between shifts over supper and fresh coffee.' }),
  show({ id: 'pavilion-picture-night', spotId: 'strand-pavilion', title: 'Pictures on the Pier', kind: 'cinema', nights: [10],
    hours: [21, .5], color: 0xabb8eb, outdoors: true,
    program: [cue(21, 'doors', 'Finding a place for the picture'), cue(21.25, 'first-set', 'The opening reel'),
      cue(22.75, 'interval', 'Intermission at the snack window'), cue(23, 'second-set', 'The second reel'),
      cue(.25, 'closing', 'Credits and conversation')],
    description: 'The pavilion becomes a little open-air picture house. Friends gather for the late reel with the water moving behind them.' }),
  show({ id: 'arcade-sleeve-exchange', spotId: 'arcade-after-hours', title: 'Sleeve Notes', kind: 'records', nights: [11],
    hours: [19.5, .5], color: 0xc6a4ea,
    program: [cue(19.5, 'doors', 'Sleeves on the tables'), cue(20, 'first-set', 'The first listening stack'),
      cue(21.75, 'interval', 'Trading sleeves and stories'), cue(22.25, 'second-set', 'The collectors’ selections'),
      cue(23.75, 'encore', 'The record nobody expected'), cue(.25, 'closing', 'A last swap before home')],
    description: 'Local collectors bring their spare records. Sleeves change hands, a small crowd listens outside, and the cabinets stay busy.' }),
  show({ id: 'blue-hour-second-set', spotId: 'blue-hour-late', title: 'The Second Set', kind: 'live-music', nights: [0],
    hours: [22.5, 3], color: 0xa9b9ec,
    program: [cue(22.5, 'doors', 'The late room fills'), cue(23, 'first-set', 'A quieter trio'),
      cue(.25, 'interval', 'A drink between sets'), cue(.5, 'second-set', 'Musicians from the pier sit in'),
      cue(2.25, 'encore', 'The final slow number'), cue(2.75, 'closing', 'Conversation at the blue door')],
    description: 'The Blue Hour leaves space for the musicians finishing across town. A small trio begins; the late set finds its own company.' }),
  show({ id: 'canal-after-market', spotId: 'canal-supper', title: 'Supper After the Stalls', kind: 'supper', nights: [2],
    hours: [19.5, .75], color: 0xe1a69d,
    program: [cue(19.5, 'doors', 'The neighbors arrive'), cue(20, 'first-set', 'The first shared supper'),
      cue(21.75, 'interval', 'Clearing room at the tables'), cue(22.25, 'second-set', 'The market crews sit down'),
      cue(.25, 'last-orders', 'The last warm bowls'), cue(.5, 'closing', 'Returning the borrowed chairs')],
    description: 'Canal Kitchen puts out a supper for the people who feed the city. Neighbors eat early; stall crews join when their work is done.' }),
  show({ id: 'radio-request-window', spotId: 'radio-night-window', title: 'The Request Window', kind: 'records', nights: [3],
    hours: [21, 2], color: 0xb0b7ed,
    program: [cue(21, 'doors', 'The request book opens'), cue(21.5, 'first-set', 'Songs sent across the city'),
      cue(22.75, 'interval', 'A station break and a fresh stack'), cue(23, 'second-set', 'The night workers’ choices'),
      cue(1.25, 'encore', 'One last dedication'), cue(1.75, 'closing', 'Returning records to their sleeves')],
    description: 'Listeners bring a record and a reason for playing it. The night desk gathers requests while volunteers share the next stack by the door.' }),
  show({ id: 'palace-borrowed-shoes', spotId: 'palace-ballroom', title: 'Borrowed Shoes', kind: 'dance', nights: [5],
    hours: [21, 4.5], color: 0xdea6c3,
    program: [cue(21, 'doors', 'Partners find the floor'), cue(21.5, 'first-set', 'An easy first turn'),
      cue(23.25, 'interval', 'Water, air and a change of partner'), cue(23.75, 'second-set', 'The long dance'),
      cue(3.25, 'encore', 'The last waltz keeps going'), cue(4.25, 'closing', 'Shoes in hand on the steps')],
    description: 'Old hands make room for first-timers at the Palace. An early gentle turn becomes a long, friendly ballroom night.' }),
  show({ id: 'ferry-last-boat-table', spotId: 'ferry-last-light', title: 'The Last Boat Table', kind: 'supper', nights: [6],
    hours: [22, 1], color: 0xa7bada,
    program: [cue(22, 'doors', 'The kettle is ready'), cue(22.25, 'first-set', 'Crews share a warm cup'),
      cue(23.5, 'interval', 'A pause by the terminal windows'), cue(.25, 'second-set', 'Back from the lights on the bay'),
      cue(.75, 'closing', 'Cups cleared before the next watch')],
    description: 'The terminal keeps a small crew supper beside its ordinary evening service. Warm cups and shared food carry the talk past the lights on the bay.' }),
  show({ id: 'washhouse-listening-club', spotId: 'sutter-night-wash', title: 'The Washhouse Listening Club', kind: 'records', nights: [8],
    hours: [20, .75], color: 0xc0acd6,
    program: [cue(20, 'doors', 'Laundry in, sleeves out'), cue(20.5, 'first-set', 'A neighbor’s favorite side'),
      cue(22, 'interval', 'Changing loads and choosing sides'), cue(22.5, 'second-set', 'The next listener takes a turn'),
      cue(.25, 'encore', 'One side before the dryers stop'), cue(.5, 'closing', 'Records packed, washing folded')],
    description: 'A few neighbors bring records to the late wash. Loads turn, favorite sides play, and nobody minds waiting for the dryers.' }),
  show({ id: 'hotel-after-picture', spotId: 'harbor-hotel-late', title: 'After the Picture', kind: 'supper', nights: [10],
    hours: [22.5, 2], color: 0xcda9bb,
    program: [cue(22.5, 'doors', 'A fresh pot in the lounge'), cue(23, 'first-set', 'Tea for the early returners'),
      cue(.25, 'interval', 'A fresh pot for the late arrivals'), cue(.75, 'second-set', 'Comparing favorite scenes'),
      cue(1.5, 'last-orders', 'The porter’s last refill'), cue(1.75, 'closing', 'Quiet voices on the way upstairs')],
    description: 'The hotel’s little lounge has tea for people coming home from a picture. Quiet film arguments meet travelers just arriving with their cases.' }),
  show({ id: 'quay-late-landing', spotId: 'quay-supper', title: 'The Late Landing', kind: 'supper', nights: [11],
    hours: [20.5, 1.25], color: 0xb3c0e1,
    program: [cue(20.5, 'doors', 'Paper laid out at the counter'), cue(21, 'first-set', 'The first hot parcels'),
      cue(22.5, 'interval', 'A fresh pan for the late crowd'), cue(23, 'second-set', 'Supper after the record swap'),
      cue(.75, 'last-orders', 'The last chips to share'), cue(1, 'closing', 'The counter wipes down')],
    description: 'The market cooks a late supper for crews and collectors heading home. Paper parcels pass through the window, and friends split the final chips.' }),
]);

const spotsById = new Map(NIGHTLIFE_SPOTS.map(place => [place.id, place]));
const clamp = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => { const t = clamp(value); return t * t * (3 - 2 * t); };
const extendedHour = (hour: number) => hour < 6 ? hour + 24 : hour;
const span = (hours: readonly [number, number]): readonly [number, number] =>
  [hours[0], hours[1] <= hours[0] ? hours[1] + 24 : hours[1]];
export const severeNightlifeWeather = (weather?: Weather): boolean => weather === 'storm' || weather === 'superstorm' || weather === 'blizzard';

type MomentScene = Pick<NightlifeMoment, 'kind' | 'label' | 'description' | 'activity'>;
const scene = (kind: NightlifeMomentKind, activity: StreetActivity, label: string, description: string): MomentScene =>
  ({ kind, activity, label, description });
/** Small scenes are ordinary local habits, not extra nights on the events bill. */
const localScenes: Readonly<Record<string, readonly MomentScene[]>> = {
  'strand-promenade': [
    scene('supper', 'eat', 'Supper by the shutters', 'Friends unwrap something hot from the takeaway windows and share it beside the shopfronts.'),
    scene('photograph', 'photograph', 'One for the album', 'A little group stops for a photograph with the lit wheel behind them, then makes room for the next walkers.'),
    scene('conversation', 'talk', 'A goodbye becomes a conversation', 'People heading in opposite directions stop beneath the lamps. Nobody quite gets around to leaving.'),
    scene('queue', 'queue', 'A fresh batch at the window', 'A short line gathers for the next hot parcels while the people already served step aside.'),
  ],
  'strand-pier': [
    scene('photograph', 'photograph', 'The bay in the frame', 'Visitors take turns at the rail, catching the wheel lights and the long reflection on the water.'),
    scene('conversation', 'talk', 'Between turns on the wheel', 'Riders rejoin their friends and compare what they could see from the top.'),
    scene('supper', 'eat', 'Sharing the last few chips', 'A paper parcel makes its way around a small group while they watch the boats beyond the rail.'),
  ],
  'strand-pavilion': [
    scene('dance', 'dance', 'A turn beneath the canopy', 'A few dancers claim a little space while listeners keep the edges clear.'),
    scene('listening', 'listen', 'The quiet edge of the music', 'People settle along the timber for a song, leaving the center to the dancers.'),
    scene('applause', 'applaud', 'A little appreciation', 'A scattering of hands goes up for the people keeping the pavilion company.'),
  ],
  'mercer-late': [
    scene('supper', 'eat', 'The next shift’s supper', 'Work coats and evening clothes share the same late meal; the counter makes room for both.'),
    scene('conversation', 'talk', 'Coffee that lasts a while', 'Two regulars take their refills outside and finish a story that started before midnight.'),
    scene('queue', 'queue', 'Fresh parcels at the door', 'A few customers wait for takeaway food while the first served check that everyone has a bag.'),
  ],
  'saint-electric': [
    scene('dance', 'dance', 'The beat follows them outside', 'Dancers taking a breather keep a little of the room moving on the pavement.'),
    scene('queue', 'queue', 'Friends find the queue', 'A small group joins the line together, leaving the doorway clear for people coming out.'),
    scene('conversation', 'talk', 'Air between records', 'Coats over shoulders, the crowd at the edge catches up before returning to the floor.'),
  ],
  'blue-hour-late': [
    scene('listening', 'listen', 'Listening at the blue door', 'Collectors pause outside to catch the end of a record before the room changes its mood.'),
    scene('conversation', 'talk', 'Comparing the last set', 'Off-duty musicians trade a few thoughts and let the next arrivals past.'),
    scene('applause', 'applaud', 'A quiet round of hands', 'The small audience acknowledges a finished number, then settles back into conversation.'),
  ],
  'palace-ballroom': [
    scene('dance', 'dance', 'Trying that turn again', 'Partners work through a few steps at the edge before taking them back to the floor.'),
    scene('conversation', 'talk', 'Partners at the doorway', 'Friends exchange partners, advice and coats in a loose circle beside the entrance.'),
    scene('departures', 'talk', 'The long way to goodbye', 'A few dancers have shoes in hand and every intention of going home, after one more story.'),
  ],
  'union-after-hours': [
    scene('conversation', 'talk', 'The pool result is still disputed', 'The same game acquires another version of its final shot as the regulars talk outside.'),
    scene('supper', 'eat', 'Food after the shift', 'A small crew shares a late supper before deciding whether to stay for another round.'),
    scene('listening', 'listen', 'A tune at the edge of the room', 'A few listeners stay near the open door while an unhurried tune carries out.'),
  ],
  'quay-supper': [
    scene('supper', 'eat', 'Hot parcels at the quay', 'Paper opens, steam escapes and the people still working sit with the people just heading home.'),
    scene('queue', 'queue', 'The next pan is nearly ready', 'A short queue reforms at the market, then breaks into pairs as parcels come out.'),
    scene('conversation', 'talk', 'The evening catch', 'A cook has a moment to talk with the crew at the side of the counter.'),
  ],
  'canal-supper': [
    scene('supper', 'eat', 'Another bowl, another neighbor', 'The supper crowd makes room for someone just arriving from work.'),
    scene('conversation', 'talk', 'Borrowed chairs, familiar faces', 'A little circle catches up after the stalls have packed away.'),
    scene('queue', 'queue', 'A warm pot comes through', 'People rise for the next serving, then carry their bowls out of the aisle.'),
  ],
  'lantern-late': [
    scene('supper', 'eat', 'Noodles after the dancing', 'Friends lean over warm bowls while the next small group finds the court.'),
    scene('queue', 'queue', 'The broth gets a second rush', 'The kitchen catches another wave of late arrivals and the line shuffles forward.'),
    scene('conversation', 'talk', 'Deciding where the night goes next', 'A few friends compare plans between the stalls, unhurried now that everyone has eaten.'),
  ],
  'palace-encore': [
    scene('applause', 'applaud', 'A last round beneath the marquee', 'An audience group gives the performers one more thank-you on the way out.'),
    scene('photograph', 'photograph', 'A picture outside the Palace', 'Friends gather beneath the marquee and take turns getting everyone into the photograph.'),
    scene('conversation', 'talk', 'Which was the best part?', 'The evening’s performance continues as a friendly argument on the steps.'),
  ],
  'arcade-after-hours': [
    scene('conversation', 'talk', 'Waiting for the rematch', 'Cabinet regulars compare scores and negotiate who gets the next game.'),
    scene('listening', 'browse', 'A sleeve worth a second look', 'Two collectors stop over a record sleeve while another listener waits to hear their choice.'),
    scene('applause', 'applaud', 'Someone finally beat it', 'A small, brief celebration travels out from the cabinets before everyone wants another turn.'),
  ],
  'dispatch-supper': [
    scene('supper', 'eat', 'A meal between arrivals', 'The crew has time for something warm before the next stretch of the night shift.'),
    scene('conversation', 'talk', 'The handover at the canteen', 'People finishing work pass the night’s small news to the people just starting.'),
    scene('queue', 'queue', 'Thermoses at the counter', 'A few workers line up for refills, then step aside for the next empty flask.'),
  ],
  'harbor-hotel-late': [
    scene('queue', 'queue', 'The next late arrival', 'A traveler waits with their case while the porter finishes helping the person ahead.'),
    scene('conversation', 'talk', 'The crossword has company', 'Two guests compare the stubborn last clue beneath the lobby light.'),
    scene('supper', 'eat', 'Tea before going upstairs', 'A few late returners share a warm cup and a quiet word before turning in.'),
  ],
  'sutter-night-wash': [
    scene('conversation', 'talk', 'One more dryer cycle', 'Neighbors have just enough time for another conversation while the last load turns.'),
    scene('listening', 'browse', 'A book for the wait', 'A worn paperback changes hands at the folding table with a quick recommendation.'),
    scene('departures', 'talk', 'Folded washing, unfinished stories', 'The laundry is ready; the small group takes a little longer to say goodnight.'),
  ],
  'radio-night-window': [
    scene('listening', 'listen', 'A request reaches the air', 'A listener stays by the radio door to hear the record they brought for someone else.'),
    scene('conversation', 'talk', 'Volunteers between stacks', 'The next records are ready. The night desk has a moment for the people who brought them.'),
    scene('queue', 'queue', 'One more name in the request book', 'A few listeners wait their turn while a volunteer writes down the next selection.'),
  ],
  'ferry-last-light': [
    scene('conversation', 'talk', 'A watch changes hands', 'The outgoing crew shares a warm word with the people taking over.'),
    scene('departures', 'talk', 'A goodbye under the terminal lamps', 'Friends linger after a farewell, watching the doors before setting off in different directions.'),
    scene('supper', 'eat', 'Warm cups before the crossing', 'Travelers make a little circle around their last hot drinks, leaving the ticket line clear.'),
  ],
};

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

type ProgramFrame = Pick<NightlifeEventFrame, 'stage' | 'stageLabel' | 'stageProgress' | 'nextStageLabel' | 'nextStageIn'>;
function programFrame(event: NightlifeEvent, hour: number, hold: boolean): ProgramFrame {
  const [start, end] = span(event.hours);
  const program = event.program?.length ? event.program : [cue(start, 'first-set', 'The program is underway')];
  if (hour < start) return { stage: 'announced', stageLabel: 'Later tonight', stageProgress: 0,
    nextStageLabel: program[0].label, nextStageIn: (start - hour) * CITY_DAY_SECONDS / 24 };
  if (hour >= end) return { stage: 'finished', stageLabel: 'Finished for this night', stageProgress: 1 };
  if (hold) return { stage: 'weather-hold', stageLabel: 'Paused for the weather', stageProgress: clamp((hour - start) / (end - start)) };
  const at = (item: NightlifeProgramCue) => item.at < start ? item.at + 24 : item.at;
  let index = 0;
  for (let i = 1; i < program.length; i++) if (hour >= at(program[i])) index = i;
  const current = program[index], next = program[index + 1], boundary = next ? at(next) : end;
  return { stage: current.stage, stageLabel: current.label,
    stageProgress: clamp((hour - at(current)) / Math.max(.001, boundary - at(current))),
    nextStageLabel: next?.label ?? 'The program ends', nextStageIn: Math.max(0, boundary - hour) * CITY_DAY_SECONDS / 24 };
}
function stageEnergy(stage: NightlifeEventStage): number {
  return stage === 'doors' ? .55 : stage === 'interval' ? .35 : stage === 'encore' ? 1.1
    : stage === 'last-orders' ? .65 : stage === 'closing' ? .55 : 1;
}
function eventMoment(event: NightlifeEventFrame, place: NightlifeSpot): NightlifeMoment | undefined {
  if (event.intensity <= .025) return;
  let current: MomentScene | undefined, strength = .72;
  const music = event.kind === 'live-music' || event.kind === 'dance';
  const stageDuration = (event.nextStageIn ?? 0) / Math.max(.001, 1 - event.stageProgress);
  const stageElapsed = stageDuration * event.stageProgress;
  if ((music && (event.stage === 'first-set' || event.stage === 'second-set') && stageElapsed < 7)
    || event.stage === 'encore' && (event.kind === 'fireworks' || music && (stageElapsed < 6 || (event.nextStageIn ?? 0) < 6))) {
    current = scene('applause', 'applaud', event.kind === 'fireworks' ? 'A cheer for the bay' : 'Hands for the next number',
      event.kind === 'fireworks' ? 'The audience gives the brightest part of the display a little celebration of its own.'
        : 'A wave of applause passes through the listeners before the dancing and conversation resume.');
    strength = event.stage === 'encore' ? .95 : .75;
  } else if (event.stage === 'interval') {
    current = scene(event.kind === 'supper' || event.kind === 'night-market' ? 'supper' : 'conversation',
      event.kind === 'supper' || event.kind === 'night-market' ? 'eat' : 'talk',
      event.kind === 'cinema' ? 'Between the reels' : event.kind === 'fireworks' ? 'Waiting for the next bloom' : 'A little room between rounds',
      event.kind === 'cinema' ? 'The picture pauses. Friends stretch, compare the story and find something to share before the next reel.'
        : event.kind === 'fireworks' ? 'The sky rests for a moment. People lower their cameras and make room along the rail.'
          : 'The pace eases for a refill, a conversation and a chance to make room for the people arriving.');
  } else if (event.stage === 'doors' && event.stageProgress < .8) {
    current = scene('queue', 'queue', 'The next arrivals find their place',
      `Small groups arrive for ${event.title}, then settle into the evening at ${place.name}.`);
  } else if (event.stage === 'closing' && event.stageProgress < .8) {
    current = scene('departures', 'talk', 'The goodbyes begin',
      'Coats are gathered, the last opinions are exchanged, and small groups start drifting toward their next stop.');
  } else if (event.stage === 'last-orders') {
    current = scene('supper', 'eat', 'A last warm thing before home',
      'The final servings go around while the people who have finished move aside and say their goodnights.');
  } else if (event.kind === 'fireworks' && (event.stage === 'first-set' || event.stage === 'second-set')) {
    current = scene('photograph', 'photograph', 'Catching the lights on the water',
      'Cameras rise in small groups as the display opens over the bay. Other visitors simply watch.');
    strength = .85;
  }
  return current ? { ...current, id: `${event.id}:${event.night}:${event.stage}`, strength } : undefined;
}
const pictureScenes: readonly MomentScene[] = [
  scene('listening', 'listen', 'The picture holds the crowd', 'The audience settles toward the screen. At the edge, a few late arrivals quietly find a place.'),
  scene('supper', 'eat', 'Something to share during the reel', 'A small paper parcel passes between friends while they keep an eye on the picture.'),
];
function localMoment(place: NightlifeSpot, index: number, night: number, hour: number, energy: number,
  event?: NightlifeEventFrame, weather?: Weather): NightlifeMoment | undefined {
  if (energy < .1 || place.outdoors && severeNightlifeWeather(weather)) return;
  const performance = event && eventMoment(event, place);
  if (performance) return performance;
  // Each place keeps its own short, offset rhythm. Saving, visiting and midnight
  // neither reroll a scene nor synchronize the whole city into the same pose.
  const choices = event?.kind === 'cinema' && (event.phase === 'live' || event.phase === 'ending')
    ? pictureScenes : localScenes[place.id];
  if (!choices?.length) return;
  const period = 68 + index % 5 * 7, duration = 20 + index % 3 * 5;
  const offset = ((night * 23 + index * 17) % period + period) % period;
  const elapsed = (hour - place.hours[0]) * CITY_DAY_SECONDS / 24 + offset;
  const window = Math.floor(elapsed / period), progress = elapsed - window * period;
  if (progress >= duration) return;
  const pick = ((window + night * 5 + index) % choices.length + choices.length) % choices.length;
  const strength = .85 * smooth(progress / 3) * smooth((duration - progress) / 4);
  return { ...choices[pick], id: `${place.id}:${night}:${window}:${pick}`, strength };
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
    const program = programFrame(event, hour, hold);
    const fade = program.stage === 'encore' ? 1 : smooth((end - hour) / .24);
    const intensity = running && !hold ? clamp(smooth((hour - start) / .18) * fade * stageEnergy(program.stage)) : 0;
    const next = nextNightlifeAppearance(event, sample);
    return { ...event, ...program, x: place.x, z: place.z, venueId: place.venueId, phase, intensity, night,
      nextNight: next.night, nextStartIn: next.inSeconds };
  });
  const spots: NightlifeSpotFrame[] = NIGHTLIFE_SPOTS.map((place, index) => {
    const [start, end] = span(place.hours), active = hour >= start && hour < end;
    const event = events.find(show => show.spotId === place.id);
    const phase: NightlifePhase = !active ? 'quiet' : hour < start + 1 ? 'arriving' : hour >= end - .75 ? 'last-call' : 'lively';
    const envelope = active ? smooth((hour - start) / 1.2) * smooth((end - hour) / .8) : 0;
    const lateRush = place.kind === 'food' ? .87 + .13 * Math.cos((hour - 25) * .72)
      : place.kind === 'dance' ? .75 + .25 * smooth((hour - 21) / 3) : 1;
    const variation = .86 + .14 * Math.sin((night + 1) * 2.13 + place.x * .021 + place.z * .013) ** 2;
    const weatherScale = place.outdoors && severeNightlifeWeather(weather) ? .08 : weather === 'rain' || weather === 'snow' ? .8 : 1;
    const energy = clamp(envelope * lateRush * variation * weatherScale + (event?.intensity ?? 0) * .3);
    const moment = localMoment(place, index, night, hour, energy, event, weather);
    return { ...place, phase, energy, event, moment };
  });
  const frame: NightlifeFrame = { night, hour: clock.hour,
    phase: clock.hour >= 6 && clock.hour < 18 ? 'daytime' : clock.hour >= 18 && clock.hour < 23 ? 'evening'
      : clock.hour >= 3 && clock.hour < 6 ? 'last-call' : 'late-night', spots, events };
  cached = { time: sample, weather, frame }; return frame;
}
export function spotNightlife(id: string, time: number, weather?: Weather): NightlifeSpotFrame | undefined {
  return nightlifeFrame(time, weather).spots.find(place => place.id === id || place.venueId === id);
}
