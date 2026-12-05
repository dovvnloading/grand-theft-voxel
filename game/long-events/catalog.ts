import type { RareDefinition } from '../rare-types';
import { STORY_DEFINITIONS } from './stories';

/**
 * Long events: three-chapter stories run by the rare-encounter director.
 * The director owns discovery and appointments; this catalog owns places, people and outcomes.
 * Payouts are each event's stated totals, paid when the final chapter settles unless the
 * specification names an advance. Accents avoid the protected palette.
 */
const PILOTS: readonly RareDefinition[] = [
  {
    id: 'LE04', owner: 'mara', region: 'city', title: 'The Light We Owe', location: 'Sutter Court · shared courtyard',
    at: { x: 40, z: -338 }, radius: 60, episodes: 3, accent: 0xd27d4f, contact: 'Celia Rusk · caretaker',
    cue: 'Two strings of bulbs over Sutter Court blink out again. Somebody just plugged in a third thing.',
    invitation: 'Help Celia share the generator',
    directions: 'Look at the four boards, then run two at once without tripping the rig.',
    long: {
      revision: 1, followup: 240,
      cast: {
        celia: { name: 'Celia Rusk', role: 'electrician', color: 0x8a5b4a, wardrobe: 'overalls' },
        mads: { name: 'Mads Olven', role: 'operator', color: 0x5d6f86, wardrobe: 'apron' },
        nuri: { name: 'Nuri Pell', role: 'regular', color: 0x7d6a8f, wardrobe: 'coat' },
        collector: { name: 'Hookline collector', role: 'collector', color: 0x3d3f46, wardrobe: 'bomber' },
      },
      chapters: [
        { title: 'Enough for two', place: 'Sutter Court', at: { x: 40, z: -338 }, invitation: 'Help Celia share the generator',
          directions: 'Look at the four boards, then run two at once without tripping the rig.',
          stages: ['walk', 'switch', 'path', 'claim', 'rotation', 'evening'] },
        { title: 'The wrong accusation', place: 'Canal Street Market', at: { x: -40, z: -178 }, settles: { x: 40, z: -338 }, invitation: 'Hear Mads out at the market',
          directions: 'Look at the spare Mads is using, decide who hears Celia, then trial the arrangements back at the court.',
          stages: ['spare', 'account', 'market', 'return', 'trial', 'operators', 'break'] },
        { title: 'Who owns the switch?', place: 'Sutter Court', at: { x: 40, z: -338 }, invitation: 'Settle the switch with the court',
          directions: 'Decide who controls the switch, set the court up for it, and run the evening.',
          stages: ['recap', 'terms', 'arrange', 'operate', 'walk'] },
      ],
      outcomes: {
        shared_rotation: { title: 'Shared rotation', payout: 240,
          summary: 'The spare went back to the court. Two consenting operators run the rotation, and Celia no longer holds the only key.' },
        private_lease: { title: 'Private lease', payout: 360,
          summary: 'The traders fund a steady lease. The cold room holds, and the communal table moved to the smaller light.' },
        capacity_sold: { title: 'Capacity sold', payout: 420,
          summary: 'Mara sold the spare capacity to Hookline and disconnected the public boards after telling their users.' },
        rig_lost: { title: 'Rig lost', payout: 0, terminal: true,
          summary: 'The generator was wrecked. The court strings its bulbs from the stairwell now, when nobody boils a kettle.' },
        court_harmed: { title: 'Court harmed', payout: 0, terminal: true,
          summary: 'Someone from the court was killed. Celia shut the rig down and nobody tried to run an evening after that.' },
        temporary_only: { title: 'Temporary only', payout: 0, terminal: true,
          summary: 'Mara left before anything was settled. The temporary rota stays taped to the board. Nothing is solved.' },
      },
    },
  },
  {
    id: 'LE14', owner: 'kian', region: 'county', title: 'Everybody Gets a Stop', location: 'Latchford · coach bay',
    at: { x: 1546, z: -330 }, radius: 62, episodes: 3, accent: 0x6f8fc4, contact: 'Etta Brill · coach driver',
    cue: 'A coach idles in the Latchford bay with a handwritten extra stop taped to its destination blind.',
    invitation: 'Help Etta run one more circuit',
    directions: 'Meet the passengers, set the stop order, then drive while Etta handles the door.',
    long: {
      revision: 1, followup: 300,
      cast: {
        etta: { name: 'Etta Brill', role: 'driver', color: 0x3f5873, wardrobe: 'coat' },
        bram: { name: 'Bram Coe', role: 'passenger', color: 0x6b5a44, wardrobe: 'bomber' },
        yara: { name: 'Yara Dent', role: 'traveler', color: 0x8c4f5a, wardrobe: 'hood' },
        dot: { name: 'Dot Ainsley', role: 'regular', color: 0x7a8a5c, wardrobe: 'slicker' },
        hollis: { name: 'Hollis Beck', role: 'operator', color: 0x4a4a52, wardrobe: 'suit' },
      },
      chapters: [
        { title: 'One more circuit', place: 'Latchford coach bay', at: { x: 1546, z: -330 }, invitation: 'Help Etta run one more circuit',
          directions: 'Meet the passengers, set the stop order, then drive while Etta handles the door.',
          stages: ['meet', 'order', 'board', 'leg', 'fare', 'demand', 'finish'] },
        { title: 'Count the people, not the seats', place: 'Latchford coach bay', at: { x: 1546, z: -330 }, invitation: 'Look at the routes with Hollis and Etta',
          directions: 'Check the proposed stops, try two arrangements with the people who are actually willing, then settle one plan.',
          stages: ['table', 'pads', 'signs', 'truth', 'trial', 'farebox', 'plan'] },
        { title: 'This stop stays', place: 'Latchford coach bay', at: { x: 1546, z: -330 }, invitation: 'Run the agreed route',
          directions: 'Run the agreed service once, with the people who agreed to it.',
          stages: ['recap', 'board', 'route', 'handover'] },
      ],
      outcomes: {
        limited_public_route: { title: 'Limited public route', payout: 300,
          summary: 'A reduced public route runs with its limits written on the board. The farebox went back. Some journeys are transfers now.' },
        community_lifts: { title: 'Community lifts', payout: 280,
          summary: 'A lift rota of willing drivers replaced the direct loop. The board is handwritten and nobody on it was volunteered.' },
        operator_contract: { title: 'Operator contract', payout: 420,
          summary: "Kian drove Hollis's efficient route and returned the coach. The excluded passengers left by the alternatives they chose." },
        journey_harmed: { title: 'Journey harmed', payout: 0, terminal: true,
          summary: 'A passenger was killed. Etta parked the coach and walked the rest of them to safe stops herself.' },
        last_loop_only: { title: 'Last loop only', payout: 0, terminal: true,
          summary: 'Kian left. Etta finished the loop alone, set everyone down where they agreed, and the route ended there.' },
      },
    },
  },
];

/** Every long event, in story order. */
export const LONG_EVENTS: readonly RareDefinition[] = [...PILOTS, ...STORY_DEFINITIONS].sort((a, b) => a.id.localeCompare(b.id));
