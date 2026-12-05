import { CITY_LANDMARKS } from './city-content';
import { HOME } from './safehouse';
import { STAGES, type StoryStage } from './people-like-us';
import type { GameState, Vec2 } from './core/types';

/* "The Late Drop": the one-time Vesper Mutual job. Tally pages after the first Crown
 * Armored haul reaches Augie, but only once Kian is on call (after M06). Mara walks in
 * wearing Benny Ruiz's Route Nine badge; Kian keeps the engine running. Tuning values are
 * choices for this feature, not figures set by the owner. */

const landmark = (id: string): Vec2 => {
  const found = CITY_LANDMARKS.find(item => item.id === id);
  if (!found) throw new Error(`Missing landmark ${id}`);
  return { ...found.position };
};

export const HEIST = {
  title: 'The Late Drop',
  bank: 'Vesper Mutual · Crown Hill',
  /** The payphone outside Canal Street Market, among the families the money was meant for. */
  payphone: { x: landmark('canal-market').x + 6, z: landmark('canal-market').z } as Vec2,
  /** Mara parks anywhere within sight of the bank and hands Kian the wheel. */
  bankFront: landmark('title-office'),
  rallyRadius: 46,
  /** The cold car waits in the overpass shadow by the Dispatch Archive. */
  coldCar: { x: -357, z: -428, heading: Math.PI / 2, modelId: 'marlow-four', color: 0x8d9089, name: 'Marlow Four · cold plates' },
  stash: { x: HOME.bay.x, z: HOME.bay.z } as Vec2,
  pageDelay: 75,
  /** Silent alarm to the first patrol at the door, in seconds. */
  eta: 80, pedalBonus: 25,
  duffels: 6, duffelValue: 290_000, fillSeconds: 6, cartFillSeconds: 4.5,
  /** Clean teller-drawer money Mara keeps on the night. */
  drawers: 60_000,
  /** Tally's share for the wash, and the dead drops that pay out the rest. */
  tallyCut: .35, drops: 8, dropGap: 270,
  refusalFee: 20_000,
  getawayTier: 4,
} as const;

export interface HeistDropSpot { name: string; place: string; at: Vec2 }
const spot = (id: string, place: string, dx = 3, dz = 0): HeistDropSpot => {
  const at = landmark(id);
  const found = CITY_LANDMARKS.find(item => item.id === id)!;
  return { name: found.name, place, at: { x: at.x + dx, z: at.z + dz } };
};
export const HEIST_DROP_SPOTS: readonly HeistDropSpot[] = [
  spot('long-night-memorial', 'taped under the third bench at the Long Night Memorial'),
  spot('ferry-terminal', 'in the lost-property bin at South Ferry'),
  spot('highwater-gardens', 'behind the show-home planter at Highwater Gardens'),
  spot('blue-hour-arcade', 'in the coin-return of the dead machine outside Blue Hour'),
  spot('union-garage', 'inside a retread tire stacked at Union Garage'),
  spot('lantern-court', 'in the noodle-crate stack at Lantern Court'),
  spot('mercer-diner', 'in the phone book of the booth on Mercer’s corner', -3),
  spot('civic-hall', 'under the loose step at Civic Hall', 4, 2),
];

/** Safe-deposit valuables arrive with some drops instead of part of the cash. */
export const HEIST_ITEMS: readonly { id: string; quantity: number; note: string; value: number }[] = [
  { id: 'armor-kit', quantity: 2, value: 0, note: 'Two armor kits and a note in Tally’s hand: “For next time. There is no next time.”' },
  { id: 'revolver', quantity: 18, value: 0, note: 'Gordon Pell’s desk revolver, still in its velvet bag. He never reported it.' },
  { id: 'medkit', quantity: 3, value: 0, note: 'Three medkits, because Tally reads the papers and saw who got shot.' },
  { id: 'none', quantity: 0, value: 42_000, note: 'Box 1121, rented by G. A. Pell: a Valcourt chronograph and a bundle of letters to Darlene. Augie paid well for the watch.' },
  { id: 'none', quantity: 0, value: 65_000, note: 'Box 0412: uncut stones in a cigar tube. A jeweler on Lantern Court asked no questions.' },
];

/** Standing points in the Vesper Mutual floorplan (venues.ts): the guard's podium, the lobby, the
 * manager's desk, the dual-control pad, the strongroom doorway, the loading door and the casing spots. */
export const BANK_LAYOUT = {
  badge: { x: 1.2, z: 6.6 }, room: { x: 0, z: 1 }, key: { x: 8, z: -.3 },
  code: { x: 6.5, z: -5.3 }, fill: { x: 5, z: -6.3 }, loading: { x: 11, z: -8.6 },
  camera: { x: -5.8, z: -7.6 }, pedal: { x: -7.4, z: -2.2 }, cart: { x: 2.3, z: -4 },
} as const;

const ORDER = Object.keys(STAGES) as StoryStage[];
/** Kian is a playable partner from M07 onward, or in developer free roam. */
export function kianOnCall(s: GameState): boolean {
  if (s.city.freeRoam) return true;
  const at = ORDER.indexOf(s.story.stage), unlocked = ORDER.indexOf('m07_offer');
  return at >= 0 && unlocked >= 0 && at >= unlocked;
}

export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
