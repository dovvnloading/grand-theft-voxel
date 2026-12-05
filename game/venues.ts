import { worldClock } from './world-clock';
import type { Vec2, WorldDefinition } from './core/types';
import type { VenueDefinition, VenueInteraction, VenueProp, VenueResident } from './venue-types';
import type { Collider } from './world';
import { LOTTERY_VENUES } from './lottery-venues';

const P = (kind: VenueProp['kind'], x: number, z: number, w: number, d: number, h: number,
  extras: Partial<VenueProp> = {}): VenueProp => ({ kind, x, z, w, d, h, ...extras });
const I = (id: string, label: string, kind: VenueInteraction['kind'], x: number, z: number, text: string,
  extras: Partial<VenueInteraction> = {}): VenueInteraction => ({ id, label, kind, x, z, text, ...extras });
const R = (name: string, role: VenueResident['role'], x: number, z: number, heading: number, color: number,
  extras: Partial<VenueResident> = {}): VenueResident => ({ name, role, x, z, heading, color, ...extras });
const wall = { solid: false };
const halfTurn = Math.PI, quarterTurn = Math.PI / 2;

/** Authored floorplans: the circulation and working zones belong to each address. */
export const VENUES: readonly VenueDefinition[] = [
  {
    id: 'mercer-diner', name: 'Mercer Diner', districtId: 'breakwater', buildingId: 'mercer',
    address: '12 Harbor Road', subtitle: 'Coffee on. Kitchen open.', style: 'diner', width: 24, depth: 16, floor: 'tile',
    description: 'Red booths face a long enamel counter. Behind the pass, the night shift keeps supper warm for the harbor.',
    palette: { wall: 0xc4ba9b, floor: 0xafa791, trim: 0x527b71, accent: 0xb65d48, light: 0xffd49a }, entry: { x: 0, z: 6.6 },
    props: [
      P('counter', 5.4, -2.1, 9.4, 1.4, 1.1, { color: 0xc3c1ab, label: 'MERCER / OPEN ALL NIGHT' }),
      P('stove', 6, -6.2, 4.4, 1.4, 1.25), P('fridge', 10.2, -6.3, 1.8, 2, 2.4),
      P('shelf', 1.7, -7.4, 3.5, .8, 2.5, { label: 'HOUSE COFFEE' }), P('workbench', 1.6, -5.8, 3.4, 1.3, .95),
      ...[-4.9, -.2, 4.5].map(z => P('booth', -8.4, z, 4, 2.6, 1.3, { color: 0xa84f40, rotation: quarterTurn })),
      ...[2.2, 4.6, 7, 9.4].map(x => P('chair', x, .3, .68, .7, .82, { color: 0xb9674a, rotation: halfTurn })),
      P('noticeboard', -3.2, -7.58, 3.4, .15, 2.2, { ...wall, label: 'PIE / COFFEE / NO CREDIT' }),
      P('table', 7.8, 4.8, 3.2, 1.6, .85), P('chair', 5.6, 4.8, .8, .8, 1, { rotation: quarterTurn }),
      P('chair', 10, 4.8, .8, .8, 1, { rotation: -quarterTurn }), P('planter', -3.5, 6.8, .9, .9, 1.25),
    ],
    interactions: [
      I('supper', 'Browse Mae’s kitchen menu', 'food', 4.5, -.7, 'Mae slides over the menu and a folded napkin. “Sit as long as you need.”', { cost: 9, heal: 28 }),
      I('coffee', 'Browse the coffee-counter menu', 'coffee', 8.6, -.7, 'The new pot is stronger than the last one. Mae calls that consistency.', { cost: 3, heal: 8 }),
      I('board', 'Read the grease-pencil menu', 'inspect', -3.2, -5.9, 'The fish special is crossed out. Under it: ASK ABOUT THE PIE. Someone has added: DO NOT ASK ABOUT THE OWNER.'),
      I('booths', 'Read the harbor notice', 'inspect', -5.5, 3.9, 'A handwritten card asks night workers to check on the upstairs tenant at number 18. Two names have already signed up.'),
    ],
    residents: [R('Mae Mercer', 'staff', 5.3, -4.1, halfTurn, 0xd3c6a6, { pose: 'working' }), R('Owen', 'staff', 6, -4.9, 0, 0xeee0bb, { pose: 'working' }),
      R('Dockworker', 'patron', -8.92, -.2, quarterTurn, 0x697b83, { pose: 'seated' }), R('Late driver', 'patron', 9.4, .3, 0, 0x9a7150, { pose: 'seated' })],
  },
  {
    id: 'saint-electric', name: 'Saint Electric', districtId: 'breakwater', buildingId: 'saint-electric',
    address: '9 Breakwater Avenue', subtitle: 'Low ceilings. Long nights.', style: 'club', width: 24, depth: 20, floor: 'concrete', liveHours: [20, 5],
    description: 'A converted harbor room with a violet dance floor, an industrial DJ booth, a long side bar and a quiet coat-check lounge.',
    palette: { wall: 0x373745, floor: 0x4c4b58, trim: 0x242a35, accent: 0xb78dcc, light: 0xbd91ff }, entry: { x: 0, z: 8.6 },
    props: [
      P('rug', 0, -1.4, 9.8, 10.2, .035, { ...wall, color: 0x66627e, label: 'SAINT ELECTRIC' }),
      P('stage', 0, -7.9, 10.3, 2.8, .4), P('dj-booth', 0, -7.45, 6.8, 1.3, 1.3, { label: 'SE / RESIDENT SELECTORS' }),
      P('speaker', -6.9, -7.75, 1.8, 1.4, 3), P('speaker', 6.9, -7.75, 1.8, 1.4, 3),
      P('counter', -9.2, -1.5, 8.2, 1.4, 1.15, { rotation: quarterTurn, color: 0x68617a, label: 'WATER / COFFEE / BAR' }),
      P('shelf', -11.25, -1.5, 8.3, .7, 2.7, { rotation: quarterTurn }),
      P('sofa', 9.1, -.8, 5.1, 1.6, 1.25, { rotation: -quarterTurn, color: 0x765377 }),
      P('table', 6.9, -.8, 1.1, 2.2, .63), P('sofa', 8.1, 6.5, 5.1, 1.5, 1.2, { color: 0x765377, rotation: halfTurn }),
      P('table', 8.1, 4.7, 2.3, .9, .62), P('reception', -7.8, 6.9, 4.3, 1.2, 1.1, { label: 'COAT CHECK' }),
      P('rack', -9.2, 8.8, 4, .7, 2.1), P('lamp', 10.8, 8.7, .45, .45, 2.3, { color: 0xd4a26f }),
      P('noticeboard', 0, -9.72, 7.5, .12, 2.7, { ...wall, label: 'SAINT ELECTRIC / 20:00-05:00' }), P('planter', 3.5, 8.6, 1.1, 1.1, 1.4),
    ],
    interactions: [
      I('floor', 'Join the dance floor', 'dance', 0, -.7, 'The kick settles into the floorboards. Stay a while; moving again takes you off the floor.'),
      I('water', 'Get water at the bar', 'coffee', -7.7, .5, 'The bartender fills a clean glass from the water jug. “Take your time.”', { heal: 0 }),
      I('set', 'Listen beside the booth', 'listen', 3.9, -5.1, 'The resident selector lets the bass line breathe before bringing in the next record.'),
      I('check', 'Read tonight’s coat-check ticket', 'inspect', -6, 5.2, 'A brass clip holds ticket 044. Below the price list: NO ONE GOES HOME WITHOUT THEIR COAT.'),
    ],
    residents: [R('Rae', 'staff', -10.5, -1, -quarterTurn, 0xb4a7b7, { pose: 'working' }), R('Resident selector', 'musician', 0, -8.7, halfTurn, 0x8a749c), R('Door host', 'staff', -6.1, 8.3, quarterTurn, 0x353442),
      R('Dancer in rust', 'dancer', -2.5, -2.8, .6, 0xb46b54, { nightOnly: true }), R('Dancer in silver', 'dancer', .6, -3.5, -1.1, 0xa3b6b8, { nightOnly: true }),
      R('Dancer in blue', 'dancer', 2.5, -.2, 2.1, 0x5e789c, { nightOnly: true }), R('Dancer in ochre', 'dancer', -2.2, 2, -.7, 0xc6a76a, { nightOnly: true }),
      R('Quiet conversation', 'patron', 8.1, 6.5, 0, 0xb89b80, { pose: 'seated', nightOnly: true })],
  },
  {
    id: 'blue-hour', name: 'Blue Hour', districtId: 'breakwater', buildingId: 'blue-hour',
    address: '15 Breakwater Avenue', subtitle: 'Records, conversation, one more hour.', style: 'cocktail', width: 16, depth: 18, floor: 'wood', liveHours: [18, 4],
    description: 'Bottle-green joinery, amber bottles and low booths surround a small listening corner. The music never has to shout.',
    palette: { wall: 0x626c62, floor: 0x81644e, trim: 0x374b45, accent: 0xc49c66, light: 0xffc486 }, entry: { x: 0, z: 7.6 },
    props: [
      P('counter', 1, -5.4, 10.6, 1.4, 1.15, { color: 0x704f3e, label: 'BLUE HOUR' }), P('shelf', 1, -8.3, 11.2, .8, 2.7), P('mirror', 1, -8.74, 6, .1, 2.5, wall),
      P('booth', -5.2, -.7, 3.9, 2.8, 1.3, { color: 0x4d675c, rotation: quarterTurn }), P('booth', -5.2, 4.4, 3.9, 2.8, 1.3, { color: 0x4d675c, rotation: quarterTurn }),
      P('turntable', 5.9, -1.3, 2.1, 1.4, .95, { label: 'THE LISTENING CORNER' }), P('record-bin', 6, 2.1, 2.6, 1.2, 1.1),
      P('sofa', 5.1, 6, 3.5, 1.4, 1.2, { color: 0x79604f, rotation: halfTurn }), P('table', 5.1, 4.1, 1.8, .8, .65), P('lamp', 7.1, 7.6, .5, .5, 2.1), P('planter', -7, -7.2, 1.2, 1.2, 1.6),
      ...[-2.6, .2, 3, 5.7].map(x => P('chair', x, -2.9, .7, .7, .9, { color: 0x857552, rotation: halfTurn })),
      P('noticeboard', -5.5, -8.7, 2.5, .12, 2.2, { ...wall, label: 'TONIGHT / SIDE B' }),
    ],
    interactions: [
      I('bar', 'Order the house ginger cordial', 'coffee', 1, -4, 'Nico sets down ginger, lime and ice. The glass is heavy enough to stay put when a ship passes.', { cost: 5, heal: 10 }),
      I('listen', 'Listen to the record', 'listen', 4.2, -.9, 'A brushed snare and a slow bass line fill the corner. The sleeve says the band recorded upstairs in one rainy afternoon.'),
      I('sleeves', 'Browse the borrowed sleeves', 'inspect', 4.1, 2, 'Every sleeve has a name pencilled inside. The lending rule is simple: return it before somebody misses it.'),
      I('booth', 'Read the old harbor photograph', 'inspect', -2.6, 4.4, 'The same waterfront, forty years earlier. Someone has circled the Blue Hour window and written STILL HERE.'),
    ],
    residents: [R('Nico', 'staff', 1.8, -7.1, halfTurn, 0xb9ad91, { pose: 'working' }), R('Record keeper', 'patron', 6, -.1, 0, 0x7c9a90),
      R('Old friends', 'patron', -5.76, -.7, quarterTurn, 0xa9886c, { pose: 'seated', nightOnly: true }), R('Night editor', 'patron', 5.1, 6, 0, 0x7f7e91, { pose: 'seated' })],
  },
  {
    id: 'palace-dancehall', name: 'The Palace', districtId: 'breakwater', buildingId: 'east-theatre',
    address: '24 Quay Street', subtitle: 'The old ballroom keeps its pulse.', style: 'disco', width: 24, depth: 22, floor: 'wood', liveHours: [20, 5],
    description: 'A former ballroom with a brass-framed dance floor, teal banquettes, a raised selector stage and a separate front lounge.',
    palette: { wall: 0x54635f, floor: 0x8e7759, trim: 0x385650, accent: 0xd7ad6c, light: 0x91d7c5 }, entry: { x: 0, z: 9.6 },
    props: [
      P('rug', -1.6, -1.6, 10.3, 10.8, .03, { ...wall, color: 0x95775c, label: 'THE PALACE' }), P('stage', -1, -8.9, 13.4, 2.8, .45),
      P('dj-booth', -1, -8.4, 7.5, 1.2, 1.3, { color: 0x74614d, label: 'PALACE / LATE SESSION' }),
      P('speaker', -9.8, -8.9, 1.6, 1.8, 2.9), P('speaker', 7.9, -8.9, 1.6, 1.8, 2.9),
      P('counter', 9, -1.9, 8.4, 1.4, 1.15, { rotation: -quarterTurn, color: 0x3f6960 }), P('shelf', 11.3, -2, 8.4, .65, 2.4, { rotation: -quarterTurn }),
      P('sofa', -10.1, -.9, 6.2, 1.5, 1.25, { rotation: quarterTurn, color: 0x508075 }), P('table', -7.9, -.9, .9, 2.4, .7),
      P('sofa', -6.7, 8.1, 5.6, 1.5, 1.2, { color: 0x508075, rotation: halfTurn }), P('sofa', 7.1, 8.1, 5.6, 1.5, 1.2, { color: 0x508075, rotation: halfTurn }),
      P('table', -6.7, 6.2, 2.5, .85, .65), P('table', 7.1, 6.2, 2.5, .85, .65),
      P('partition', -7.5, 4.5, 6.6, .22, 1.45, { color: 0x547067 }), P('partition', 7.5, 4.5, 6.6, .22, 1.45, { color: 0x547067 }),
      P('noticeboard', -1, -10.75, 10.5, .15, 3, { ...wall, label: 'THE PALACE / EVERYBODY DANCES' }), P('planter', -10.4, 9.5, 1.2, 1.2, 1.6), P('planter', 10.4, 9.5, 1.2, 1.2, 1.6),
    ],
    interactions: [
      I('dance', 'Step onto the ballroom floor', 'dance', -1.7, -.1, 'A familiar four-beat rhythm rolls under the old plaster ceiling. There is room to make it your own.'),
      I('selector', 'Listen to the ballroom set', 'listen', 3.8, -5.8, 'The selector brings a warm disco break into a looping piano phrase. The room answers before the next downbeat.'),
      I('water', 'Take a glass of water', 'coffee', 7.3, -.1, 'Water, a slice of citrus, and a nod from the bar. No charge.', { heal: 0 }),
      I('history', 'Read the ballroom dance card', 'inspect', -3.4, 7.8, 'Waltz. Foxtrot. Saturday social. A newer card underneath reads: SAME FLOOR, DIFFERENT FOOTWORK.'),
    ],
    residents: [R('Lena', 'staff', 10.5, -.5, quarterTurn, 0xddd0b0, { pose: 'working' }), R('Palace selector', 'musician', -1, -9.6, halfTurn, 0xd2b483), R('Hall host', 'staff', -3, 9.4, -quarterTurn, 0x6f7d72),
      R('Dancer in teal', 'dancer', -4, -3, .8, 0x5f9d94, { nightOnly: true }), R('Dancer in cream', 'dancer', -.3, -4.3, -1.3, 0xddc5a0, { nightOnly: true }),
      R('Dancer in red', 'dancer', 2, -.9, 2.4, 0xa85f55, { nightOnly: true }), R('Dancer in gold', 'dancer', -3.9, 2.2, -.6, 0xb99855, { nightOnly: true }),
      R('Taking a break', 'patron', 7.1, 8.1, 0, 0x8979a0, { pose: 'seated', nightOnly: true })],
  },
  {
    id: 'harbor-hotel', name: 'Harbor Hotel', districtId: 'breakwater', buildingId: 'north-hotel',
    address: '42 North Harbor Road', subtitle: 'A room above the working city.', style: 'hotel', width: 24, depth: 18, floor: 'carpet',
    description: 'A patient night porter watches a worn lobby, its key cubbies, a residents’ sitting room and luggage waiting for the first ferry.',
    palette: { wall: 0xa69c82, floor: 0x806b60, trim: 0x605249, accent: 0xb49a66, light: 0xffd29c }, entry: { x: 0, z: 7.6 },
    props: [
      P('reception', -6.5, -4.8, 8, 1.6, 1.2, { label: 'HARBOR HOTEL / RECEPTION' }), P('shelf', -6.5, -8.25, 8.3, .75, 2.7, { label: 'ROOM KEYS' }), P('desk', -6.2, -6.8, 2.3, 1.1, .95),
      P('rug', 1, .6, 9, 8.2, .035, { ...wall, color: 0x8a6260 }), P('sofa', 8.8, -.9, 5.8, 1.6, 1.25, { rotation: -quarterTurn, color: 0x6b8272 }),
      P('sofa', 4.6, -5, 5.7, 1.5, 1.25, { color: 0x6b8272 }), P('table', 5.8, -1.5, 3.6, 1.8, .67), P('lamp', 10.8, -7.6, .55, .55, 2.35),
      P('luggage', -8.4, 4.6, 3, 1.8, 1.3), P('bench', -6.7, .8, 4.5, 1.1, .9), P('partition', 2.2, -6.9, .22, 3.6, 2.8),
      P('noticeboard', 5.9, -8.7, 5.8, .12, 2.45, { ...wall, label: 'RESIDENTS / QUIET AFTER TEN' }),
      P('planter', -10.7, 7.5, 1.3, 1.3, 1.7), P('planter', 10.7, 7.5, 1.3, 1.3, 1.7), P('table', 8.2, 5.8, 3.2, 1.2, .9),
    ],
    interactions: [
      I('porter', 'Ask the porter about the hotel', 'inspect', -5.9, -3.1, '“Some people stay a night. Some stay until the harbor changes its mind.” The porter keeps both kinds of keys on the same board.'),
      I('tea', 'Take tea in the residents’ lounge', 'coffee', 8.1, 4.3, 'The pot is still warm. A small card asks you to leave a cup for the morning porter.', { cost: 3, heal: 8 }),
      I('register', 'Read the old guest register', 'inspect', -9.4, -2.9, 'Its first pages are full of sailors. Later pages hold builders, stage crews, and families waiting for repairs to finish.'),
      I('luggage', 'Read the luggage labels', 'inspect', -6.2, 4.6, 'Two trunks, three paper tags, one battered case marked FRAGILE. The destination is crossed out and rewritten as HOME.'),
    ],
    residents: [R('Night porter', 'staff', -9, -6.5, halfTurn, 0x6f7669, { pose: 'working' }), R('Returning resident', 'patron', -3.3, 1.2, 1.1, 0x9b7c64),
      R('Ferry passenger', 'patron', 8.8, -1, -quarterTurn, 0x7d889b, { pose: 'seated' }), R('Crossword regular', 'patron', 4.6, -5, halfTurn, 0xb4976f, { pose: 'seated' })],
  },
  {
    id: 'quay-fish-market', name: 'Quay Fish Market', districtId: 'breakwater', buildingId: 'east-fishmarket',
    address: '31 East Quay', subtitle: 'From the water to the counter.', style: 'grocer', width: 22, depth: 20, floor: 'tile',
    description: 'A tiled fish hall with chilled displays, working scales, dry-goods stock and a small packing area behind the counter.',
    palette: { wall: 0xb3bca7, floor: 0x909f95, trim: 0x506f66, accent: 0xc8ad70, light: 0xe0e4bc }, entry: { x: 0, z: 8.6 },
    props: [
      P('display', -4.4, -5.5, 8.7, 2.1, 1.1, { color: 0xa9c2bd, label: 'TODAY’S LANDING' }), P('counter', 5.8, -5.5, 6.1, 1.6, 1.1, { label: 'WEIGH / WRAP / PAY' }),
      P('fridge', -8.7, -8.5, 2.4, 1.7, 2.6), P('fridge', -5.7, -8.5, 2.4, 1.7, 2.6), P('workbench', 3.3, -8.5, 6.3, 1.2, .95), P('shelf', 8.8, -8.4, 2.4, .85, 2.3),
      P('shelf', -8.8, .1, 1.2, 6.7, 2.1, { label: 'DRY GOODS' }), P('display', -4.2, .4, 3, 5.4, 1.1, { label: 'PRODUCE' }),
      P('display', 5.3, .4, 3.6, 5.4, 1.05, { label: 'PACKED FOR THE CROSSING' }), P('rack', 9.5, 1.1, .9, 6, 2), P('luggage', -8.6, 7.4, 2.6, 2, 1, { color: 0x927653 }),
      P('noticeboard', 1, -9.7, 4.6, .12, 2.5, { ...wall, label: 'ASK WHAT CAME IN TODAY' }), P('bench', 6.8, 8.5, 4, .8, .6),
    ],
    interactions: [
      I('lunch', 'Browse the fish-market kitchen', 'food', 5.8, -3.8, 'Mina points out the grilled catch and the hot fry. “Light lunch or a long shift?”', { cost: 8, heal: 25 }),
      I('landing', 'Ask about today’s landing', 'inspect', -3.9, -3.7, '“Depends what the water gives us.” The chalk board lists the boat beside every price.'),
      I('produce', 'Read the farm labels', 'inspect', -1.7, .4, 'Bellwether onions, county apples and the last of the greenhouse tomatoes. Somebody has written the growers’ first names on each crate.'),
      I('wrapping', 'Read the old scale plate', 'inspect', 8.8, -3.9, 'The scale was last calibrated the week the flood came. A newer inspection sticker covers the waterline but not the date.'),
    ],
    residents: [R('Mina', 'staff', 5.3, -7.1, halfTurn, 0xb8c8c0, { pose: 'working' }), R('Packer', 'staff', -2.8, -7.5, .2, 0x7a9c91, { pose: 'working' }),
      R('Early cook', 'patron', -6.6, 3.2, -.4, 0xa88a60), R('Neighbor with a list', 'patron', 2.3, 2, 1.4, 0x9a6c5d)],
  },
  {
    id: 'union-taproom', name: 'Union Taproom', districtId: 'breakwater', buildingId: 'union-annex',
    address: '6 Foundry Lane', subtitle: 'One narrow room. Half the harbor.', style: 'pub', width: 8, depth: 18, floor: 'wood', liveHours: [17, 3],
    description: 'A small timber-lined taproom beside the union hall. Slow-cooked suppers come over the long bar; regulars share the tucked-away tables and scarred pool room.',
    palette: { wall: 0x8b846b, floor: 0x7c6047, trim: 0x4d4639, accent: 0xb99c5d, light: 0xffc27b }, entry: { x: 0, z: 7.6 },
    props: [
      P('counter', -2.8, -.4, 6.6, 1.15, 1.1, { rotation: quarterTurn, color: 0x79543c, label: 'UNION TAPROOM' }), P('shelf', -3.65, -.4, 6.6, .45, 2.3, { rotation: quarterTurn }),
      P('pool-table', .3, -6.2, 1.49, 2.63, .9, { color: 0x2d6236 }), P('rack', 3.5, -6.2, .45, 3.4, 1.9),
      P('table', 2.55, -.6, 1.45, 1.3, .85), P('chair', 2.55, 1, .65, .65, .98, { rotation: halfTurn }), P('table', 2.55, 4.6, 1.45, 1.3, .85),
      P('chair', 2.55, 3, .65, .65, .98), P('chair', 2.55, 6.2, .65, .65, .98, { rotation: halfTurn }), P('bench', -2.8, 6, 2, .85, .8, { rotation: quarterTurn }),
      P('noticeboard', 0, -8.75, 4.4, .12, 2.3, { ...wall, label: 'POOL LEAGUE / WEDNESDAY' }), P('lamp', 3.45, 7.8, .4, .4, 2),
      P('stove', -2.9, -6.55, 1.5, 1.2, 1.05), P('fridge', -2.85, -8.15, 1.4, 1, 2.1),
    ],
    interactions: [
      I('bar', 'Browse Sol’s supper menu', 'coffee', -1.2, -.5, '“The pie takes its time,” says Sol. “You’re welcome to do the same.”', { cost: 4, heal: 10 }),
      I('cue-rack', 'Pick up a cue', 'pool', 2.55, -6.2, 'The house cues are straight, mostly. Somebody has left fresh chalk on the rail.'),
      I('league', 'Read the pool league scores', 'inspect', .2, -3.7, 'The night crew is two frames ahead. Someone has added a disputed win, then carefully erased it.'),
      I('history', 'Ask about the old union photograph', 'inspect', .3, 3.2, 'Sol points to the youngest face in the picture. “That was my dad. Never once got here before last orders.”'),
    ],
    residents: [R('Sol', 'staff', -3.35, -4.3, halfTurn, 0xa89975), R('Shift foreman', 'patron', 2.55, 3, halfTurn, 0x9b7756, { pose: 'seated' })],
  },
  {
    id: 'union-hall', name: 'Breakwater Union Hall', districtId: 'breakwater', buildingId: 'union',
    address: '4 Foundry Lane', subtitle: 'The lights stay on for the late shift.', style: 'union', width: 24, depth: 20, floor: 'wood',
    description: 'An assembly room with folding tables, a committee platform, working noticeboards and a tea station stocked by the members.',
    palette: { wall: 0xa9a08a, floor: 0x8a7255, trim: 0x51645a, accent: 0xc09a66, light: 0xffd5a0 }, entry: { x: 0, z: 8.6 },
    props: [
      P('stage', 0, -8.1, 13, 3, .32), P('table', 0, -7.7, 8.4, 1.5, .85, { label: 'BREAKWATER / MEMBERS’ COMMITTEE' }),
      ...[-6.6, 6.6].flatMap(x => [-1.5, 3.8].flatMap(z => [P('table', x, z, 5.4, 1.8, .85), P('bench', x, z - 1.6, 5.2, .75, .55), P('bench', x, z + 1.6, 5.2, .75, .55, { rotation: halfTurn })])),
      P('counter', -9.4, -6.4, 3.4, 1.2, 1.05, { label: 'TEA / MEMBERS’ FUND' }), P('shelf', -9.4, -8.8, 3.4, .8, 2), P('filing', 9.7, -8.1, 2.5, 2.3, 2.2),
      P('noticeboard', -6.2, -9.7, 4.3, .12, 2.4, { ...wall, label: 'SHIFT NOTICES' }), P('noticeboard', 5.4, -9.7, 5.5, .12, 2.4, { ...wall, label: 'NOBODY LEFT BEHIND' }), P('rug', 0, 1.8, 3.2, 12.2, .025, { ...wall, color: 0x7d8a70 }),
    ],
    interactions: [
      I('notices', 'Read the shift notices', 'inspect', -6.4, -5.4, 'A repair rota, a lost thermos, an appeal for a family upstairs. Half the notices have a name written beneath them already.'),
      I('tea', 'Make a cup of union tea', 'coffee', -9.2, -4.8, 'A tin beside the urn says PAY WHAT YOU CAN. Someone has left a whole packet of biscuits.', { heal: 0 }),
      I('minutes', 'Read the last meeting’s minutes', 'inspect', 0, -5.5, 'Motion carried: the hardship fund stays open through winter. Motion deferred: fixing the clock. The clock is still wrong.'),
      I('banner', 'Look at the repaired banner', 'inspect', 9.3, -5.4, 'New stitches follow the old lettering. The cloth is patched in three colors; the message has never changed.'),
    ],
    residents: [R('Jo', 'staff', -10.1, -7.4, halfTurn, 0xb5a581), R('Committee secretary', 'staff', 0, -9.2, halfTurn, 0x7b8980),
      R('Night-shift member', 'patron', -6.6, 2.2, halfTurn, 0xa46c52, { pose: 'seated' }), R('Checking the rota', 'patron', 6.6, .1, 0, 0x6d8898, { pose: 'seated' })],
  },
  {
    id: 'harbor-master', name: 'Harbor Master’s Office', districtId: 'breakwater', buildingId: 'dock-office',
    address: '1 South Quay', subtitle: 'Tides, traffic and a working radio.', style: 'office', width: 22, depth: 12, floor: 'wood',
    description: 'A shallow waterfront office lined with charts, shipping ledgers and a radio desk facing the harbor windows.',
    palette: { wall: 0x9eaca0, floor: 0x92785c, trim: 0x42675d, accent: 0xb7a16d, light: 0xe8d3a5 }, entry: { x: 0, z: 4.6 },
    props: [
      P('desk', -6.5, -3.6, 6.5, 1.6, .95, { label: 'PORT CONTROL / CHANNEL 12' }), P('screen', -7.8, -3.8, 1.25, .7, 1.35, wall), P('chair', -6.5, -5, .8, .8, 1.1),
      P('table', 4.9, -2.4, 5.4, 3, .95, { label: 'HARBOR CHART' }), P('filing', 9.6, -3.8, 1.5, 2.4, 2.4), P('shelf', .2, -5.45, 4.5, .75, 2.5),
      P('bench', -7.6, 3.6, 4.5, 1, .8, { rotation: halfTurn }), P('counter', 7.8, 3.4, 3.7, 1.1, 1.05),
      P('noticeboard', 4.7, -5.75, 5.2, .12, 2.4, { ...wall, label: 'TIDES / MOVEMENTS / WEATHER' }), P('noticeboard', -5.8, -5.75, 5.6, .12, 2.5, { ...wall, label: 'VESPER BAY PORT CONTROL' }), P('planter', -10.2, .8, 1.1, 1.1, 1.5),
    ],
    interactions: [
      I('radio', 'Inspect the harbor radio', 'inspect', -5.8, -1.9, 'A frequency card is taped beside the receiver. The watch log tracks berth calls in pencil, with the last arrival underlined twice.'),
      I('chart', 'Study the harbor chart', 'inspect', 4.9, .2, 'Grease-pencil arrows mark the deep channel. A small red cross marks a shoal that did not appear on last year’s print.'),
      I('tides', 'Read the tide notices', 'inspect', 8.5, -.8, 'The water gets the final vote. A fresh warning asks smaller boats to use the inner basin after midnight.'),
      I('visitor', 'Read the visitors’ log', 'inspect', 7.8, 1.9, 'Every arrival is written in the same square hand. The longest entry is a rescue boat’s crew list.'),
    ],
    residents: [R('Harbor watch', 'staff', -6.5, -5, halfTurn, 0x506f72, { pose: 'seated' }), R('Chart officer', 'staff', 1.3, -2.2, quarterTurn, 0xa99f7f), R('Waiting skipper', 'patron', -7.6, 3.6, 0, 0x796b53, { pose: 'seated' })],
  },
  {
    id: 'south-ferry', name: 'South Ferry Terminal', districtId: 'breakwater', buildingId: 'city-ferry-terminal',
    address: '2 Ferry Road', subtitle: 'The last crossing is never the last story.', style: 'ferry', width: 26, depth: 18, floor: 'tile',
    description: 'An airy public hall with a ticket desk, timetable, luggage racks and rows of hard-wearing benches facing the departure gates.',
    palette: { wall: 0xb4bba8, floor: 0x9dada0, trim: 0x477b73, accent: 0xd2b671, light: 0xe4dfba }, entry: { x: 0, z: 7.6 },
    props: [
      P('counter', -7.3, -5.3, 8.6, 1.6, 1.2, { label: 'TICKETS / INFORMATION' }), P('shelf', -7.3, -8.25, 8.7, .75, 2.5), P('screen', 5.5, -8.15, 8, .5, 3, { ...wall, label: 'DEPARTURES / SOUTH FERRY' }),
      ...[-2.9, 1.3, 5.5].map(z => P('bench', 6.2, z, 8.4, 1.1, .95, { rotation: halfTurn, color: 0x577c71 })),
      P('luggage', -9.6, 4.8, 2.5, 2.4, 1.5), P('rack', -11.6, .1, .9, 4.7, 2.3), P('ticket-gate', 5.3, -5.7, 6.6, 1.1, 1.1), P('planter', 11.5, -6.8, 1.3, 1.3, 1.8),
      P('noticeboard', -.3, -8.7, 3, .12, 2.4, { ...wall, label: 'BOARDING / QUAYSIDE' }), P('table', -6.5, 1.6, 3.3, 1.6, .9), P('lamp', -3.6, -7.5, .5, .5, 2.3),
    ],
    interactions: [
      I('desk', 'Ask about the next crossing', 'inspect', -7, -3.5, '“Check the board on the quay when you are ready to travel.” The clerk straightens a stack of folded timetables.'),
      I('departures', 'Read the departure board', 'inspect', .3, -5.5, 'The overnight service runs light. A paper notice says the public boarding point is outside, beyond the forecourt.'),
      I('stories', 'Read the passengers’ noticeboard', 'inspect', -6.5, -.1, 'A room to let. A lift to Mill Row. A drawing of a lost dog, now stamped FOUND in bright green ink.'),
      I('luggage', 'Look at the left-luggage tags', 'inspect', -7.6, 4.8, 'Some tags have destinations. One says PLEASE KEEP DRY — THE BAND NEEDS THIS TONIGHT.'),
    ],
    residents: [R('Ticket clerk', 'staff', -7, -7, halfTurn, 0x577b70, { pose: 'working' }), R('Deckhand', 'staff', 10.6, -4.5, -quarterTurn, 0xa48c59),
      R('Passenger with a newspaper', 'patron', 4.8, 1.3, 0, 0x7e8396, { pose: 'seated' }), R('Morning commuter', 'patron', 8.6, 5.5, 0, 0x997660, { pose: 'seated' })],
  },
  {
    id: 'canal-kitchen', name: 'Canal Kitchen', districtId: 'low-ward', buildingId: 'city-canal-market',
    address: '14 Canal Street Market', subtitle: 'A good meal belongs to everybody.', style: 'bakery', width: 18, depth: 12, floor: 'tile',
    description: 'Sage-green booths, a warm oven and a long serving counter behind the market stalls. Vegetables come through the back door; neighbors come through the front.',
    palette: { wall: 0xc2b995, floor: 0xb3aa8e, trim: 0x53705c, accent: 0xbc985e, light: 0xffd7a3 }, entry: { x: 0, z: 4.6 },
    props: [
      P('counter', 3.8, -1.6, 8.2, 1.4, 1.08, { color: 0xbca47b, label: 'CANAL KITCHEN / ORDER HERE' }),
      P('shelf', 4.9, -5.45, 6, .7, 2.3, { label: 'LOCAL GROWERS / EVERY DAY' }),
      P('stove', 7.35, -4.4, 2, 1.3, 1.2), P('fridge', -.9, -4.8, 1.7, 1.7, 2.4),
      P('workbench', 2.3, -4.25, 4.1, 1.1, .95, { label: 'MARKET PREP' }),
      ...[-2.7, 2.7].map(z => P('booth', -6.3, z, 3.8, 2.3, 1.22, { color: 0x718569, rotation: quarterTurn })),
      P('table', 6, 3.4, 3, 1.5, .85, { color: 0xaa9069, label: 'SUPPER TABLE' }),
      P('chair', 4, 3.4, .7, .7, 1, { rotation: quarterTurn, color: 0x7f8d70 }),
      P('chair', 8, 3.4, .7, .7, 1, { rotation: -quarterTurn, color: 0x7f8d70 }),
      P('noticeboard', -3.8, -5.75, 3.3, .12, 2.2, { ...wall, label: 'GROWN NEARBY / COOKED HERE' }),
      P('planter', -2.6, 5, 1, 1, 1.35), P('lamp', 8.3, .6, .5, .5, 2.3),
    ],
    interactions: [
      I('kitchen', 'Browse the Canal Kitchen menu', 'food', 3.2, .1, '“The soup is ready,” says Lina. “Everything else is worth the short wait.”', { cost: 5, heal: 16 }),
      I('growers', 'Read the growers’ board', 'inspect', -3.8, -4.5, 'Bellwether apples, Mill Row potatoes, herbs from the window. Every grower has a name, and every empty crate goes back.'),
      I('neighbors', 'Read the booth’s little note', 'inspect', -4.2, 2.7, 'A card tucked behind the salt reads: IF YOU FIND A LUNCH BAG OUTSIDE, PLEASE BRING IT IN. MRS. BELL WILL COME BACK FOR IT.'),
    ],
    residents: [R('Lina Sutter', 'staff', 3.7, -3, halfTurn, 0xbba379, { pose: 'working' }),
      R('Kitchen helper', 'staff', 5.6, -3.2, 0, 0xd2c6a6, { pose: 'working' }),
      R('Market regular', 'patron', -6.8, -2.7, quarterTurn, 0x9b7859, { pose: 'seated' }),
      R('Off-duty nurse', 'patron', 8, 3.4, -quarterTurn, 0x7f9a8f, { pose: 'seated' })],
  },
  {
    id: 'low-ward-clinic', name: 'Low Ward Clinic', districtId: 'low-ward', buildingId: 'city-low-ward-clinic',
    address: '18 Canal Row', subtitle: 'Care close to home.', style: 'clinic', width: 24, depth: 18, floor: 'tile',
    description: 'A neighborhood waiting room opens onto reception and a screened treatment bay. Every chair and cabinet is kept useful.',
    palette: { wall: 0xbac8b5, floor: 0xa7b5a6, trim: 0x618b7d, accent: 0xd4c091, light: 0xe9e7ca }, entry: { x: 0, z: 7.6 },
    props: [
      P('reception', -5.6, -4.8, 9.4, 1.5, 1.15, { label: 'LOW WARD / RECEPTION' }), P('filing', -8.7, -7.7, 3.8, 1.3, 2.4), P('desk', -4.6, -7.2, 3.6, 1.2, .9),
      P('partition', 1.6, -5.3, .22, 6.5, 2.5), P('partition', 8.8, -1.8, 5.5, .22, 2.3), P('examination', 6.9, -5.6, 2.2, 4.1, .9), P('shelf', 10.5, -6.1, 1.2, 4.6, 2.4),
      P('counter', 4.3, -8.2, 3.5, 1, 1), P('mirror', 4.4, -8.7, 2, .1, 2.2, wall), P('bench', -7, .6, 5.1, 1.1, .85, { color: 0x6e9385 }),
      P('bench', -7, 5.3, 5.1, 1.1, .85, { color: 0x6e9385, rotation: halfTurn }), P('table', -7, 3, 2.7, 1.3, .6), P('bench', 7.8, 5.5, 5.1, 1.1, .85, { color: 0x6e9385, rotation: halfTurn }),
      P('planter', 10.5, 7.4, 1.2, 1.2, 1.7), P('noticeboard', -2.5, -8.7, 3.2, .12, 2.2, { ...wall, label: 'EVERYBODY WELCOME' }),
    ],
    interactions: [
      I('care', 'Ask for first aid', 'care', -4.8, -3.1, 'A clean dressing, fresh water, and a quiet check that you can stand steadily again.', { cost: 30, heal: 65 }),
      I('notice', 'Read the community care notices', 'inspect', -10.1, -2, 'Evening appointments, a volunteer driver rota, and a reminder to check on the neighbors during cold weather.'),
      I('books', 'Browse the waiting-room books', 'inspect', -4.8, 3, 'The covers are soft from use. A child has slipped a drawing of the clinic staff inside the newest one.'),
      I('bay', 'Read the treatment-bay card', 'inspect', 4.3, -.3, 'Please ask at reception before entering. Someone has added: YOU ARE NOT A BOTHER.'),
    ],
    residents: [R('Miri', 'staff', -1.8, -6.7, halfTurn, 0xa9c9b8, { pose: 'working' }), R('Clinic nurse', 'staff', 4.7, -5.5, quarterTurn, 0xe0e3cd),
      R('Waiting neighbor', 'patron', -7, 5.3, 0, 0xa58b6f, { pose: 'seated' }), R('Volunteer driver', 'patron', 7.8, 5.5, 0, 0x708495, { pose: 'seated' })],
  },
  {
    id: 'sutter-washhouse', name: 'Sutter Washhouse', districtId: 'low-ward', buildingId: 'city-sutter-court',
    address: 'Ground floor, Sutter Court', subtitle: 'Warm machines. Neighborhood news.', style: 'laundrette', width: 24, depth: 10, floor: 'tile',
    description: 'The court’s shallow ground-floor washhouse has a long bank of machines, two folding islands and notices pinned by the door.',
    palette: { wall: 0xc3bc9d, floor: 0x9ba89c, trim: 0x669088, accent: 0xc7ad6d, light: 0xe7dfad }, entry: { x: 0, z: 3.6 },
    props: [
      ...[-9, -6, -3, 0, 3, 6, 9].map((x, i) => P('washer', x, -3.65, 2.25, 1.65, i % 3 === 0 ? 2.5 : 1.35, { label: String(i + 1).padStart(2, '0') })),
      P('table', -6.5, .3, 5, 1.6, .9, { label: 'FOLD / SORT' }), P('table', 6.5, .3, 5, 1.6, .9, { label: 'PLEASE TAKE ALL YOUR SOCKS' }),
      P('bench', -8.6, 3.8, 4.1, .7, .65, { rotation: halfTurn }), P('bench', 8.6, 3.8, 4.1, .7, .65, { rotation: halfTurn }), P('shelf', -11.3, -.2, .6, 3.5, 2, { label: 'SOAP / REPAIRS' }),
      P('noticeboard', 0, -4.75, 3.8, .12, 2.3, { ...wall, label: 'SUTTER / WASH / DRY / TALK' }),
      P('noticeboard', -10, 4.66, 2.5, .12, 1.8, { ...wall, label: 'NEIGHBORHOOD NOTICES', rotation: halfTurn }), P('display', 11.2, .4, .8, 2.8, 1.1, { label: 'LOST & FOUND' }),
    ],
    interactions: [
      I('machine', 'Read the machine’s handwritten note', 'inspect', -2.9, -1.6, 'Number 03 runs a little long. A small note says it is the best machine for winter blankets.'),
      I('folding', 'Read the folding-table message', 'inspect', -6.4, 1.8, 'A strip of tape divides the table: YOURS / MINE / ANYONE WHO NEEDS IT. The last space holds two neatly folded coats.'),
      I('lost', 'Look through the lost-and-found labels', 'inspect', 9.6, .4, 'One mitten, a school scarf, and a small card: IF THIS IS YOUR DAD’S WORK SHIRT, IT’S IN THE OFFICE.'),
    ],
    residents: [R('Washhouse keeper', 'staff', -10.2, -1.4, quarterTurn, 0xa1b59d, { pose: 'working' }), R('Folding neighbor', 'patron', -6.5, -1.2, halfTurn, 0xa77763, { pose: 'working' }),
      R('Between shifts', 'patron', 8.6, 3.8, 0, 0x75879b, { pose: 'seated' }), R('Waiting for number five', 'patron', 3, -1.5, 0, 0xb49c74)],
  },
  {
    id: 'union-garage', name: 'Union Garage', districtId: 'switchyard', buildingId: 'city-union-garage',
    address: '20 Railspur Avenue', subtitle: 'Independent mechanics. Shared knowledge.', style: 'garage', width: 24, depth: 20, floor: 'concrete',
    description: 'A broad work bay opens between engine benches, a stocked tool wall and a customer corner that smells faintly of strong tea.',
    palette: { wall: 0x829289, floor: 0x7a8178, trim: 0x465a55, accent: 0xc6a65c, light: 0xd9e7cb }, entry: { x: 0, z: 8.6 },
    props: [
      P('workbench', -6.7, -6.8, 7.3, 2.1, 1.15, { label: 'BENCH 01 / REBUILD' }), P('workbench', 6.6, -6.8, 7.3, 2.1, 1.15, { label: 'BENCH 02 / ELECTRICAL' }),
      P('tool-rack', -6.7, -9.2, 8.3, .7, 2.6), P('tool-rack', 6.6, -9.2, 8.3, .7, 2.6),
      P('display', -6, -.7, 5.4, 3.6, 1.3, { color: 0x64776e, label: 'REBUILT / READY TO FIT' }), P('rack', -10.7, 1, 1.3, 8, 2.4),
      P('workbench', 6.8, -.5, 4.3, 2.5, 1, { label: 'SMALL PARTS' }), P('shelf', 10.8, -.7, 1.1, 7.2, 2.5),
      P('counter', -7.6, 6.5, 5.8, 1.3, 1.05, { label: 'ASK A MECHANIC' }), P('bench', 7.8, 7.3, 5.6, 1.1, .85, { rotation: halfTurn }),
      P('table', 7.8, 4.9, 3.1, 1.3, .7), P('noticeboard', 0, -9.7, 3.5, .12, 2.5, { ...wall, label: 'KEEP THE BAY CLEAR' }),
      P('rug', 0, -1.4, 3.2, 13.9, .025, { ...wall, color: 0x998a5d }), P('lamp', 3.6, -8.9, .5, .5, 2.5),
    ],
    interactions: [
      I('bench', 'Ask about the engine rebuild', 'inspect', -5.8, 1.9, '“The block is sound. Everything around it is a negotiation.” Three carefully labelled trays keep the old fasteners in order.'),
      I('tools', 'Read the shared tool board', 'inspect', -6.7, -4.9, 'Every tool has an outline. Every missing tool has a name beside it. The only permanent note says BRING IT BACK CLEAN.'),
      I('electrics', 'Look at the electrical workbench', 'inspect', 6.5, -4.8, 'A stripped loom has been laid out like a street map. Each junction carries a tiny paper flag.'),
      I('tea', 'Share the mechanics’ tea', 'coffee', 7.8, 3.3, 'The mug says WORLD’S BEST DRIVER. Its owner has crossed out DRIVER and written LISTENER.', { cost: 2, heal: 6 }),
    ],
    residents: [R('Eli', 'staff', -6.8, -4.4, 0, 0x799086, { pose: 'working' }), R('Electrical mechanic', 'staff', 6.7, -4.7, 0, 0xa68c60, { pose: 'working' }),
      R('Parts runner', 'staff', -9.7, 4.5, quarterTurn, 0x9d7660), R('Customer', 'patron', 7.8, 7.3, 0, 0x72859a, { pose: 'seated' })],
  },
  {
    id: 'freight-exchange', name: 'Vesper Freight Exchange', districtId: 'switchyard', buildingId: 'city-freight-exchange',
    address: '74 Freight Road', subtitle: 'A city changes hands by the pallet.', style: 'freight', width: 24, depth: 18, floor: 'concrete',
    description: 'Route desks and parcel racks keep the city moving. Beside the shift board, Jo serves working lunches from the Dispatch Canteen’s small hot-food counter.',
    palette: { wall: 0xa2a492, floor: 0x80867a, trim: 0x52625b, accent: 0xd1aa65, light: 0xe8ddb2 }, entry: { x: 0, z: 7.6 },
    props: [
      P('counter', -5.8, -4.6, 9.4, 1.6, 1.2, { label: 'DISPATCH / RECEIPTS / RETURNS' }), P('desk', -7.6, -7, 4, 1.2, .95), P('desk', -2.4, -7, 4, 1.2, .95),
      P('rack', 6.5, -4.8, 7.2, 1.6, 2.7, { label: 'SIGNED / WAITING / HOLD' }), P('rack', 10.5, .5, 1.2, 7.4, 2.6),
      P('luggage', 5.7, -.4, 4.8, 3.2, 1.4, { color: 0xa5895e }), P('partition', 2, -4.6, .22, 6.6, 2.1),
      P('table', -6.6, 3.2, 5.1, 2, .9, { label: 'CREW TABLE' }), P('bench', -6.6, 5, 4.9, .8, .7, { rotation: halfTurn }), P('bench', -6.6, 1.4, 4.9, .8, .7),
      P('filing', -10.7, -7.3, 1.3, 2.1, 2.4), P('noticeboard', -4.7, -8.7, 9.4, .12, 2.6, { ...wall, label: 'DESTINATION / DRIVER / SIGNED' }),
      P('noticeboard', 7, -8.7, 6.8, .12, 2.6, { ...wall, label: 'A SIGNATURE IS A PROMISE' }),
      P('counter', 7.7, 6, 4.7, 1.2, 1, { label: 'DISPATCH CANTEEN / HOT FOOD', rotation: halfTurn }),
      P('stove', 5.5, 7.9, 2.2, 1.2, 1.05), P('fridge', 10.8, 7.8, 1.5, 1.4, 2),
    ],
    interactions: [
      I('manifest', 'Read the dispatch manifest', 'inspect', -4.4, -2.8, 'Machine parts, clinic linen, stage lamps. The city’s ordinary work fits into a remarkably small set of boxes.'),
      I('parcels', 'Look at the held freight labels', 'inspect', 2.6, .1, 'RETURN TO SENDER. ADDRESS FLOODED. CALL BEFORE DELIVERY. Every delay has somebody waiting at the other end.'),
      I('shift', 'Read the break-room shift card', 'inspect', -3.4, 3.2, 'A pencilled swap covers tomorrow’s early run. Under it: THANKS. I OWE YOU ONE.'),
      I('coffee', 'Browse the Dispatch Canteen menu', 'coffee', 7.7, 4.5, 'Jo moves the thermos aside and opens the lunch board. “You’ve got time to eat.”', { cost: 2, heal: 6 }),
    ],
    residents: [R('Dispatch supervisor', 'staff', -4.9, -6.4, halfTurn, 0xb49b6a, { pose: 'working' }), R('Route clerk', 'staff', -7.6, -8.1, halfTurn, 0x7d9a8a),
      R('Parcel handler', 'staff', 8.7, -1.2, -quarterTurn, 0xa37b55, { pose: 'working' }), R('Resting driver', 'patron', -6.6, 5, 0, 0x738196, { pose: 'seated' }),
      R('Jo Bell', 'staff', 7.7, 7.55, 0, 0xc2b18f, { pose: 'working' })],
  },
  {
    id: 'dispatch-archive', name: 'Municipal Dispatch Archive', districtId: 'municipal-core', buildingId: 'city-dispatch-archive',
    address: '14 Record Street', subtitle: 'The city keeps a paper memory.', style: 'archive', width: 24, depth: 20, floor: 'wood',
    description: 'Tall stacks frame a quiet reading room. A records desk, map cabinet and patient archivist keep old decisions within reach.',
    palette: { wall: 0xaeb5a0, floor: 0x8c785e, trim: 0x637b6b, accent: 0xc2b17b, light: 0xebddb4 }, entry: { x: 0, z: 8.6 },
    props: [
      ...[-9, -5].map(x => P('shelf', x, -2.9, 1.5, 10.8, 2.8, { label: x < -7 ? 'PORT / WORKS / 1952—1979' : 'STREETS / DRAINS / 1980—1999' })),
      P('shelf', 3.2, -9.2, 13, .8, 2.8, { label: 'THE PUBLIC RECORD' }),
      P('table', 5.2, -4.7, 6.3, 2, .95, { label: 'READING TABLE / NO INK' }), P('table', 5.2, 1.2, 6.3, 2, .95),
      ...[-4.7, 1.2].flatMap(z => [P('chair', 3.5, z + 1.75, .8, .8, 1.05, { rotation: halfTurn }), P('chair', 7, z - 1.75, .8, .8, 1.05)]),
      P('reception', -6.8, 6.3, 6.4, 1.3, 1.1, { label: 'REQUESTS / RECORD DESK' }), P('filing', 10.6, 2.4, 1.2, 7, 2.1),
      P('desk', 6.8, 7.1, 6.7, 1.4, .95, { label: 'MAP CABINET' }), P('lamp', 10.5, -7.9, .5, .5, 2.2),
      P('noticeboard', -6.2, -9.7, 8.4, .12, 2.5, { ...wall, label: 'REMEMBERING IS PUBLIC WORK' }),
    ],
    interactions: [
      I('request', 'Ask the archivist about the stacks', 'inspect', -6.2, 4.7, '“Start with a street name. Follow the cross-references. Most of the truth is in the margins.”'),
      I('reading', 'Read the harbor repair ledger', 'inspect', 5.1, -3.1, 'Requests, estimates, revised estimates. A school crossing waited six years for a signature and two days for a crew.'),
      I('maps', 'Study the old flood maps', 'inspect', 6.8, 5.4, 'The oldest map calls Low Ward the future of the city. Each newer edition raises the printed flood line.'),
      I('stacks', 'Read the shelf index', 'inspect', -2.9, -3, 'Street names change. The index preserves the old names in brackets, as if refusing to lose track of anyone.'),
    ],
    residents: [R('Archivist Wen', 'staff', -6.8, 7.6, 0, 0xa99d76, { pose: 'working' }), R('Reader', 'patron', 3.5, -2.95, 0, 0x7a8a8c, { pose: 'seated' }),
      R('Researcher', 'patron', 7, -.55, halfTurn, 0x9f7a69, { pose: 'seated' }), R('Records assistant', 'staff', -7.1, -6.3, quarterTurn, 0x739986)],
  },
  {
    id: 'civic-hall', name: 'Vesper Civic Hall', districtId: 'municipal-core', buildingId: 'city-civic-hall',
    address: '1 Civic Square', subtitle: 'Public doors. Public business.', style: 'civic', width: 26, depth: 20, floor: 'tile',
    description: 'A public service hall with numbered counters, queue benches, form stands and a petition table beneath the city seal.',
    palette: { wall: 0xc2bfa6, floor: 0xafa994, trim: 0x627b70, accent: 0xbca471, light: 0xeee0bc }, entry: { x: 0, z: 8.6 },
    props: [
      ...[-8.4, -1.8, 4.8].map((x, index) => P('counter', x, -5.5, 5.6, 1.7, 1.2, { label: ['01 / PUBLIC WORKS', '02 / HOUSING', '03 / GENERAL'][index] })),
      ...[-8.4, -1.8, 4.8].map(x => P('desk', x, -8, 4.7, 1.2, .95)), P('filing', 11.2, -6.8, 1.4, 3.7, 2.6),
      ...[-.3, 4.3].flatMap(z => [P('bench', -7.4, z, 6.5, 1.05, .9, { rotation: halfTurn, color: 0x647f70 }), P('bench', 6.9, z, 6.5, 1.05, .9, { rotation: halfTurn, color: 0x647f70 })]),
      P('display', -11.6, 3, 1.3, 3.8, 1.3, { label: 'FORMS / TAKE ONE' }), P('table', 8.2, 8.3, 5, 1, .95, { label: 'PUBLIC PETITIONS' }),
      P('noticeboard', -2, -9.72, 10.7, .12, 2.9, { ...wall, label: 'VESPER BAY / PUBLIC SERVICE' }), P('noticeboard', 8.4, -9.7, 4.6, .12, 2.6, { ...wall, label: 'OPEN RECORDS' }),
      P('planter', -11.5, 8.5, 1.3, 1.3, 1.8), P('rug', 0, 1.6, 3.7, 12, .025, { ...wall, color: 0x9caa92 }),
    ],
    interactions: [
      I('counter', 'Read the public works counter notice', 'inspect', -8.4, -3.6, 'For urgent repairs, give a street and the nearest landmark. A second notice adds: “It has always been like that” is not a reason to leave it broken.'),
      I('housing', 'Read the housing information', 'inspect', -1.8, -3.6, 'A stack of plain-language leaflets explains the form beside it. Somebody has replaced the long words with shorter ones by hand.'),
      I('petition', 'Read the neighbors’ petition', 'inspect', 8.2, 6.8, 'A safer crossing at Canal Row. Three pages of names, several careful thumbprints, and a child’s drawing of a zebra.'),
      I('forms', 'Browse the public forms', 'inspect', -10.1, 2.8, 'Repair request. Meeting notice. Open-records application. Each tray has a pencil tied to it with string.'),
    ],
    residents: [R('Public works clerk', 'staff', -8.4, -6.9, halfTurn, 0x849a8b, { pose: 'working' }), R('Housing clerk', 'staff', -1.8, -6.9, halfTurn, 0xb1a184, { pose: 'working' }),
      R('Waiting resident', 'patron', -7.4, 4.3, 0, 0x9b7b6c, { pose: 'seated' }), R('Community organizer', 'patron', 6.9, -.3, 0, 0x6e879a, { pose: 'seated' })],
  },
  {
    id: 'vesper-radio', name: 'Vesper Community Radio', districtId: 'municipal-core', buildingId: 'city-vesper-radio',
    address: '8 Signal Street', subtitle: 'A room still taking calls.', style: 'radio', width: 24, depth: 18, floor: 'carpet',
    description: 'A control room and glazed broadcast booth share a wall with records, guest chairs and a noticeboard full of handwritten requests.',
    palette: { wall: 0x90958c, floor: 0x666a64, trim: 0x4d635c, accent: 0xc98f65, light: 0xf0cf9b }, entry: { x: 0, z: 7.6 },
    props: [
      P('desk', -6.5, -4.3, 7.8, 2, 1, { label: 'CONTROL / VESPER COMMUNITY RADIO' }), P('turntable', -8.3, -6.9, 3.7, 1.3, .95), P('shelf', -4.1, -8.25, 6.3, .8, 2.6, { label: 'PROGRAM ARCHIVE' }),
      P('partition', 1.2, -4.9, .2, 7.4, 1.15), P('mirror', 1.2, -4.9, 7.4, .09, 2.6, { ...wall, rotation: quarterTurn }),
      P('desk', 6.5, -5.3, 6, 2.5, .9, { label: 'ON AIR / VCR' }), P('chair', 6.5, -7.4, .9, .9, 1.1), P('chair', 6.5, -3.1, .9, .9, 1.1, { rotation: halfTurn }),
      P('speaker', 10.5, -7.6, 1, 1, 2.2), P('speaker', 3, -7.6, 1, 1, 2.2), P('record-bin', -8.4, 1.2, 4.5, 1.5, 1.1),
      P('sofa', -7.3, 6, 6, 1.5, 1.25, { color: 0x8e7363, rotation: halfTurn }), P('table', -7.3, 3.9, 3.7, 1.1, .65),
      P('counter', 7.2, 5.5, 6, 1.3, 1.05, { label: 'REQUESTS / VISITORS' }), P('noticeboard', 6.5, -8.72, 7.6, .12, 2.6, { ...wall, label: 'YOUR CITY / YOUR FREQUENCY' }),
      P('noticeboard', -6.5, -8.72, 7.5, .12, 2.6, { ...wall, label: 'CALLS / REQUESTS / REMINDERS' }),
    ],
    interactions: [
      I('control', 'Listen at the control-room desk', 'listen', -6.5, -2.5, 'A muted monitor carries the city’s overnight program. Between records, the presenter checks a new handwritten request.'),
      I('records', 'Browse the station record library', 'inspect', -8.3, -.3, 'Local singles sit beside worn import sleeves. Every record has a date, a pronunciation note, and someone’s recommendation.'),
      I('requests', 'Read the request cards', 'inspect', 7.2, 3.9, 'For the night nurses. For the ferry crew. For a daughter coming home. Nobody asks for a dedication to themselves.'),
      I('booth', 'Read the studio reminder', 'inspect', 3, -1, 'Smile before you open the microphone. People can hear it. Leave room for the next voice.'),
    ],
    residents: [R('Control operator', 'staff', -5, -6.3, halfTurn, 0x8d9f92, { pose: 'working' }), R('Presenter', 'musician', 6.5, -7.4, halfTurn, 0xba9971, { pose: 'seated' }),
      R('Volunteer librarian', 'staff', -5.3, 1.2, quarterTurn, 0x9d7e7b), R('Waiting guest', 'patron', -7.3, 6, 0, 0x76929d, { pose: 'seated' })],
  },
  {
    id: 'crown-lobby', name: 'Crown Development Lobby', districtId: 'crown-hill', buildingId: 'city-crown-headquarters',
    address: '1 Highwater Terrace', subtitle: 'A carefully arranged version of the city.', style: 'office', width: 24, depth: 20, floor: 'marble',
    description: 'A formal stone lobby arranged around a development model, a polished reception desk and a lounge insulated from waterfront noise.',
    palette: { wall: 0xd1c9af, floor: 0xc2baa4, trim: 0x6b7469, accent: 0xc8b06b, light: 0xffe1b0 }, entry: { x: 0, z: 8.6 },
    props: [
      P('reception', 6.4, -5.7, 8.2, 1.7, 1.3, { color: 0xbbb49e, label: 'CROWN DEVELOPMENT' }), P('shelf', 6.4, -8.9, 8.5, .7, 2.6),
      P('display', -5.5, -3.4, 7.6, 5, 1, { color: 0xc1b99e, label: 'THE WATERFRONT / A NEW CHAPTER' }),
      P('rug', 4.1, 3.1, 9.8, 7.6, .025, { ...wall, color: 0x979c8b }), P('sofa', 8.9, 3.3, 5.5, 1.6, 1.3, { rotation: -quarterTurn, color: 0x7f8b79 }),
      P('sofa', 3.3, 6.6, 5.9, 1.6, 1.3, { color: 0x7f8b79, rotation: halfTurn }), P('table', 4.6, 3.1, 3.8, 2, .68, { color: 0xb6a98c }),
      P('planter', -10.5, -8.4, 1.4, 1.4, 2), P('planter', 10.5, 8.3, 1.4, 1.4, 2),
      P('bench', -7.9, 5.5, 4.9, 1.2, .8, { rotation: halfTurn }), P('noticeboard', -5.8, -9.7, 8.5, .12, 2.8, { ...wall, label: 'BUILDING TOMORROW' }),
      P('noticeboard', 6.1, -9.7, 7.9, .12, 2.8, { ...wall, label: 'CROWN / ESTABLISHED 1968' }), P('lamp', -.3, -7.8, .5, .5, 2.7),
    ],
    interactions: [
      I('model', 'Study the waterfront model', 'inspect', -5.5, .1, 'Perfect towers, clipped trees, no loading bays. The tiny model has a waterfront without anyone working on it.'),
      I('reception', 'Read the visitor information', 'inspect', 6.4, -3.9, 'All appointments must be confirmed upstairs. The receptionist’s smile is practiced; the stack of messages beside them is not small.'),
      I('brochure', 'Read the development brochure', 'inspect', 1.8, 3, 'The first page promises connection. The second shows gates. The third has a photograph of the harbor taken from very far away.'),
      I('history', 'Read the company history panel', 'inspect', -9, -7, 'A timeline of acquisitions and openings. Whole neighborhoods are represented by the year somebody bought them.'),
    ],
    residents: [R('Receptionist', 'staff', 6.4, -7.3, halfTurn, 0x9c9c87, { pose: 'working' }), R('Lobby attendant', 'staff', -2.6, 8.1, quarterTurn, 0x5d6b65),
      R('Visiting consultant', 'patron', 8.9, 3.3, -quarterTurn, 0x818a91, { pose: 'seated' }), R('Waiting resident', 'patron', -7.9, 5.5, 0, 0xa38a6b, { pose: 'seated' })],
  },
  {
    // The Late Drop takes place here; BANK_LAYOUT in heist.ts names the job's standing points in this plan.
    id: 'vesper-mutual', name: 'Vesper Mutual', districtId: 'crown-hill', buildingId: 'city-title-office',
    address: 'Ground floor · Crown Title Building', subtitle: 'Savings, loans and safe deposit since 1911.', style: 'civic', width: 24, depth: 20, floor: 'marble',
    description: 'A family savings bank under the title office: a teller line, the manager’s railed office, a strongroom door and a guard who knows every regular by name.',
    palette: { wall: 0xcfc8bc, floor: 0xb9b2a6, trim: 0x4a3b33, accent: 0x7d2f35, light: 0xf4efe6 }, entry: { x: 0, z: 8.6 },
    props: [
      P('counter', -8.9, -2, 8.5, 1.2, 1.15, { rotation: quarterTurn, color: 0x5e4237, label: 'TELLERS' }),
      P('filing', -11.55, -5.4, 2.2, .7, 1.3, { rotation: quarterTurn, color: 0x6b6f6c }),
      P('reception', 2.8, 6.4, 1.6, .8, 1.15, { color: 0x4a3b33, label: 'SECURITY' }),
      P('vault', 6.6, -8.6, 6, 2.8, 3), P('cash-cart', 2.3, -5.2, .9, 1.4, 1.05),
      P('partition', 9.6, -4.6, 4.8, .18, 1.2, { color: 0x6b5a50 }), P('partition', 9.6, 3.4, 4.8, .18, 1.2, { color: 0x6b5a50 }),
      P('partition', 7.2, -3.25, 2.7, .18, 1.2, { rotation: -quarterTurn, color: 0x6b5a50 }),
      P('partition', 7.2, 2.35, 2.1, .18, 1.2, { rotation: -quarterTurn, color: 0x6b5a50, label: 'G. A. PELL · MANAGER' }),
      P('desk', 9.4, -.3, 2.6, 1.1, .9, { rotation: -quarterTurn, color: 0x5e4237 }), P('chair', 10.6, -.3, .8, .8, 1.05, { rotation: -quarterTurn, color: 0x4a3b33 }),
      P('filing', 11.55, 2.1, 1.6, .7, 1.3, { rotation: -quarterTurn, color: 0x6b6f6c }), P('lamp', 11.3, -3.8, .45, .45, 1.6, { color: 0x7d2f35 }),
      P('table', -2.6, 2.2, 2.6, 1, 1.05, { color: 0x5e4237, label: 'DEPOSIT · WITHDRAWAL' }),
      P('display', 5.2, 7.6, 2.2, .9, 1.4, { color: 0x7d2f35, label: 'HIGHWATER GARDENS' }),
      P('noticeboard', -2.4, -9.72, 6.4, .12, 2.4, { ...wall, label: 'SAVINGS · LOANS · SAFE DEPOSIT' }),
      P('noticeboard', -11.9, 5.6, 2, .12, 1.7, { ...wall, rotation: quarterTurn, label: 'AMBROSE PELL · 1911' }),
      P('rug', 0, 4.6, 3.2, 8.4, .025, { ...wall, color: 0x6e2a30 }), P('planter', -11, 8.9, 1.2, 1.2, 1.8), P('planter', 11, 8.9, 1.2, 1.2, 1.8),
    ],
    interactions: [
      I('portrait', 'Read the founder’s portrait', 'inspect', -10.6, 5.6, 'AMBROSE PELL · FOUNDER · 1911. He lent fishing crews money against next season’s catch. His grandson Gordon runs the branch now, and lends Crown money against the fishing crews.'),
      I('rates', 'Read the rate board', 'inspect', -2.4, -8.4, 'Passbook savings 4.10%. Christmas Club 3.75%. Under the rates, a new plaque thanks the Highwater Fund’s founding depositor: Crown Development.'),
      I('brochure', 'Read the Highwater Gardens brochure', 'inspect', 5.2, 6.4, 'RISE ABOVE THE WATERLINE. Relocation mortgages for Low Ward families, approved in-branch. In the fine print, the payments triple in year three.'),
      I('nameplate', 'Read the manager’s nameplate', 'inspect', 6.6, 2.4, 'GORDON A. PELL · BRANCH MANAGER. A pink message slip is tucked under it: “Your wife called. Twice. —D.”'),
    ],
    residents: [R('Otis Bramwell', 'staff', 2.8, 5.4, halfTurn, 0x3d4652), R('Darlene Voss', 'staff', -10.4, -2.2, quarterTurn, 0x8e6f7e, { pose: 'working' }),
      R('Marcus Fry', 'staff', -10.4, 1, quarterTurn, 0x5f7690, { pose: 'working' }), R('Gordon Pell', 'staff', 10.6, -.3, -quarterTurn, 0x4a4f5a, { pose: 'seated' }),
      R('Lorraine Hatch', 'staff', 6.5, -6.5, halfTurn, 0x7a5a64), R('Mrs. Abernathy', 'patron', -2.6, 3.2, 0, 0x8a7a6a),
      R('Courier', 'patron', -7.4, 1, -quarterTurn, 0x6a6f5a)],
  },
  {
    id: 'lantern-noodle-bar', name: 'Lantern Noodle Bar', districtId: 'blackglass', buildingId: 'city-lantern-court',
    address: '8 Lantern Court', subtitle: 'Follow the steam. Stay for supper.', style: 'diner', width: 18, depth: 12, floor: 'tile',
    description: 'An amber-lit kitchen behind the violet market awnings. Broth pots line the open pass, paper lanterns hang over the shared table, and the bowls keep coming.',
    palette: { wall: 0xb39d83, floor: 0x927d69, trim: 0x584c46, accent: 0xb75c46, light: 0xffc48a }, entry: { x: 0, z: 4.6 },
    props: [
      P('counter', 1.4, -1.9, 11.4, 1.3, 1.1, { color: 0x9c6d4e, label: 'LANTERN / ORDER AT THE PASS' }),
      P('stove', 4.8, -4.8, 4.5, 1.5, 1.15), P('fridge', -7.4, -4.7, 1.8, 1.8, 2.3),
      P('workbench', -2.8, -4.9, 5, 1.1, 1.02, { label: 'BROTH / GREENS / NOODLES' }),
      P('table', -5.4, 2.4, 4.2, 1.5, .86, { color: 0x9c7753, label: 'SHARED TABLE' }),
      P('bench', -5.4, .4, 4.3, .7, .9, { color: 0x8c5340 }),
      P('bench', -5.4, 4.4, 4.3, .7, .9, { rotation: halfTurn, color: 0x8c5340 }),
      P('booth', 6, 2.1, 4, 2.4, 1.2, { rotation: -quarterTurn, color: 0x98664f }),
      P('noticeboard', -.2, -5.75, 5.5, .12, 2.7, { ...wall, label: 'STOCK ON AT SIX / BOWLS ALL NIGHT' }),
      P('shelf', 8.35, -3.6, .7, 3.8, 2.2, { label: 'HOUSE SAUCES' }),
      P('planter', 2.6, 5, .9, .9, 1.2),
    ],
    interactions: [
      I('noodles', 'Browse the Lantern Noodle Bar menu', 'food', 1.4, -.25, 'Ren sets a clean bowl beside the menu. “Broth, noodles, or the crispy box?”', { cost: 10, heal: 32 }),
      I('tickets', 'Read the kitchen’s order rail', 'inspect', -5, -3, 'A row of numbered tickets waits above the pass. One says EXTRA GREENS. Another says FOR THE DRIVER — LID ON TIGHT.'),
      I('table', 'Read the shared-table invitation', 'inspect', -2.6, 2.4, 'MAKE ROOM, READS THE LITTLE CARD. A second hand has added: THERE IS ALWAYS ANOTHER CHAIR.'),
    ],
    residents: [R('Ren Lau', 'staff', 2.2, -3.3, halfTurn, 0xd0b48e, { pose: 'working' }),
      R('Stock cook', 'staff', 4.3, -3.5, 0, 0xc6b991, { pose: 'working' }),
      R('Stage electrician', 'patron', -5.4, 4.4, 0, 0x74898b, { pose: 'seated' }),
      R('Night-market trader', 'patron', 6.55, 2.1, -quarterTurn, 0x9f7b63, { pose: 'seated' })],
  },
  {
    id: 'grand-palace', name: 'Grand Palace', districtId: 'blackglass', buildingId: 'city-blackglass-palace',
    address: '40 Marquee Street', subtitle: 'The house lights are still burning.', style: 'theater', width: 26, depth: 22, floor: 'carpet', liveHours: [18, 1],
    description: 'A restored foyer opens onto a small performance room, velvet chairs, a concession counter and posters for shows the city remembers.',
    palette: { wall: 0xaa9e87, floor: 0x855e58, trim: 0x694a48, accent: 0xc7a76d, light: 0xffce90 }, entry: { x: 0, z: 9.6 },
    props: [
      P('stage', 0, -8.3, 15.2, 4.4, .48, { color: 0x806043 }), P('speaker', -10.1, -8.8, 1.8, 1.7, 2.7), P('speaker', 10.1, -8.8, 1.8, 1.7, 2.7),
      P('noticeboard', 0, -10.72, 13, .12, 3.2, { ...wall, label: 'THE GRAND PALACE / VESPER BAY' }),
      // Two banks of four seats: a broad center aisle and a 2 m cross aisle divide the four rows.
      ...[-4.65, -2.9, .05, 1.8].flatMap(z => [-9, -7, -5, -3, 3, 5, 7, 9].map(x => P('chair', x, z, 1.25, .95, 1.45, { color: 0x9a5757, rotation: halfTurn }))),
      P('rug', 0, -1.2, 3.5, 11.7, .025, { ...wall, color: 0xb18a68 }),
      P('partition', -7.4, 3.3, 8.4, .25, 1.35), P('partition', 7.4, 3.3, 8.4, .25, 1.35),
      P('counter', 8, 7.3, 7.6, 1.4, 1.1, { label: 'INTERVAL / CONCESSIONS', rotation: halfTurn }), P('shelf', 8, 9.8, 7.6, .7, 1.15, { rotation: halfTurn }),
      P('sofa', -7.5, 7.9, 6.4, 1.5, 1.2, { color: 0xa46e64, rotation: halfTurn }), P('table', -7.5, 5.7, 3.7, 1.1, .65),
      P('display', -11.5, 5.2, 1.1, 3, 1.5, { label: 'HOUSE PROGRAMS' }), P('planter', -11.5, 9.4, 1.2, 1.2, 1.7),
      P('lamp', 3.5, -9.4, .5, .5, 2.5), P('bench', -1.4, -9.5, 4.5, .85, .6),
    ],
    interactions: [
      I('performance', 'Listen from the front of the house', 'listen', 0, -4.6, 'A few careful notes carry from the stage. Even during rehearsal, the old room knows how to hold a quiet audience.'),
      I('program', 'Read the house program', 'inspect', -9.7, 5.2, 'The program thanks the ushers, electricians and cleaners before it thanks the sponsors. A pencilled star marks tonight’s local performer.'),
      I('concession', 'Browse the Palace Interval menu', 'food', 7.7, 5.6, 'The attendant turns the menu toward you. “The soup’s hot. The second act can wait a moment.”', { cost: 6, heal: 18 }),
      I('poster', 'Look through the old playbills', 'inspect', -3.7, 6.7, 'A flood benefit, a touring comedy, a school concert. The dates change; the theater’s red lettering does not.'),
    ],
    residents: [R('House musician', 'musician', 0, -8, halfTurn, 0xc0a06f, { nightOnly: true }), R('Stage hand', 'staff', -5.7, -9.4, quarterTurn, 0x6b7e78),
      R('Concession attendant', 'staff', 8.1, 8.8, 0, 0xb49a78, { pose: 'working' }), R('Usher', 'staff', 2.4, 6.4, -quarterTurn, 0x815c60),
      R('Audience member', 'patron', -5, .05, 0, 0x849a91, { pose: 'seated', nightOnly: true }),
      R('Theater regular', 'patron', -7, -4.65, 0, 0xa18b76, { pose: 'seated', nightOnly: true }),
      R('Off-duty electrician', 'patron', 7, -2.9, 0, 0x718b8f, { pose: 'seated', nightOnly: true }),
      R('Student', 'patron', 5, .05, 0, 0x99765d, { pose: 'seated', nightOnly: true }),
      R('Late ticket holder', 'patron', -9, 1.8, 0, 0x856e97, { pose: 'seated', nightOnly: true }),
      R('Early arrival', 'patron', -7.5, 7.9, 0, 0x977c6e, { pose: 'seated' })],
  },
  {
    id: 'blue-hour-arcade', name: 'Blue Hour Arcade & Records', districtId: 'blackglass', buildingId: 'city-blue-hour-arcade',
    address: '22 Marquee Street', subtitle: 'One more credit. One more side.', style: 'arcade', width: 26, depth: 20, floor: 'tile', liveHours: [17, 4],
    description: 'Glowing cabinets, a pinball row and crates of records divide a deep late-night shop into games, listening and a staffed exchange counter.',
    palette: { wall: 0x6c6976, floor: 0x777b83, trim: 0x444b5d, accent: 0xb397c7, light: 0xb8c7ef }, entry: { x: 0, z: 8.6 },
    props: [
      ...[-9.6, -6.1, -2.6, .9].map((x, index) => P('arcade', x, -7.9, 2.3, 1.9, 2.6, { color: [0x997263, 0x648b88, 0x8c76a3, 0x9f9162][index], label: ['QUAY RUNNER', 'NIGHT SIGNAL', 'HARBOR RUN', 'STAR HARBOR'][index] })),
      ...[-5.9, -1.8, 2.3].map((z, index) => P('pinball', 9.5, z, 2.2, 3, 1.8, { rotation: -quarterTurn, label: ['TIDE BREAKER', 'HIGH WATER', 'AFTER HOURS'][index] })),
      P('record-bin', -8.3, -.5, 6.4, 1.7, 1.15, { label: 'LOCAL / IMPORTS / SECOND HAND' }), P('record-bin', -8.3, 3.7, 6.4, 1.7, 1.15, { label: 'LISTEN BEFORE YOU BUY' }),
      P('turntable', -9.2, 7.5, 4.6, 1.3, 1, { label: 'LISTENING STATION' }), P('shelf', -11.9, 2, .7, 9, 2.4),
      P('counter', 5.4, 7.3, 6, 1.4, 1.15, { label: 'RECORDS / EXCHANGE / CHANGE', rotation: halfTurn }), P('shelf', 5.6, 9.3, 7, .7, 1.2, { rotation: halfTurn }),
      P('sofa', 4.8, -.2, 3.5, 1.3, 1.15, { rotation: -quarterTurn, color: 0x776b88 }),
      P('noticeboard', -4.2, -9.7, 10.9, .12, 2.8, { ...wall, label: 'BLUE HOUR / KEEP YOUR HIGH SCORE' }), P('noticeboard', 8, -9.7, 6.8, .12, 2.7, { ...wall, label: 'RECORD FAIR / FIRST SUNDAY' }),
      P('rug', 0, .8, 3.1, 11.8, .025, { ...wall, color: 0x8e819f }), P('planter', 11.7, 8.6, 1, 1, 1.6),
    ],
    interactions: [
      I('cabinet', 'Play Harbor Run', 'arcade', -2.6, -5.8, 'Watch the moving marker and stop it inside the gold window. The cabinet is on free play.'),
      I('pinball', 'Read the pinball challenge card', 'inspect', 6.8, -5.9, 'TIDE BREAKER: keep it in play, mind the left drain. The weekly score is written beside a photograph of the winner holding an empty coffee cup.'),
      I('listen', 'Try the record listening station', 'listen', -8.8, 5.8, 'The needle finds the groove. A handwritten sleeve note says: PLAY LOUD ENOUGH TO HEAR THE ROOM, QUIET ENOUGH TO KEEP IT.'),
      I('records', 'Browse the local record crates', 'inspect', -4.2, -.4, 'Small runs, hand-stamped sleeves, three copies of somebody’s first single. The divider marked VESPER BAY is the most worn.'),
    ],
    residents: [R('Jules', 'staff', 5.4, 8.5, 0, 0xa392b1, { pose: 'working' }), R('Record browser', 'patron', -8.3, 1.5, 0, 0xaf8b6c),
      R('Cabinet regular', 'patron', -6.1, -5.9, 0, 0x6b9c92, { nightOnly: true }), R('Pinball regular', 'patron', 7, -1.8, quarterTurn, 0xb49c68, { nightOnly: true }),
      R('Listening together', 'patron', 4.8, -.2, -quarterTurn, 0x927d9c, { pose: 'seated' })],
  },
  ...LOTTERY_VENUES,
];

export function venueById(id?: string | null): VenueDefinition | undefined {
  return VENUES.find(venue => venue.id === id);
}

/** Public rooms never close around a visitor; live music/dancing follows the city clock. */
export function venueIsLive(venue: VenueDefinition, time: number): boolean {
  if (!venue.liveHours) return true;
  const [open, close] = venue.liveHours, hour = worldClock(time).hour;
  return open < close ? hour >= open && hour < close : hour >= open || hour < close;
}

const facadeCache = new WeakMap<WorldDefinition['obstacles'], Map<string, Vec2 | undefined>>();

/** Match the authored named-building doorway without coupling data to the renderer.
 * Worlds have stable obstacle arrays, so the HUD never rescans the city for every door. */
export function venueDoor(venue: VenueDefinition, world: WorldDefinition): Vec2 | undefined {
  let doors = facadeCache.get(world.obstacles);
  if (!doors) { doors = new Map(); facadeCache.set(world.obstacles, doors); }
  if (doors.has(venue.id)) return doors.get(venue.id);
  const building = world.obstacles.find(item => item.id === venue.buildingId) as Collider | undefined;
  if (!building) { doors.set(venue.id, undefined); return; }
  const offset = venue.doorOffset ?? (building.id === 'city-crown-headquarters' ? -1.8
    : building.kind === 'garage' ? building.id.startsWith('city-') ? 0 : building.width * .37
    : building.kind === 'warehouse' ? building.width * .32 : 0);
  const door = { x: building.x + offset, z: building.z + building.depth / 2 };
  doors.set(venue.id, door);
  return door;
}

/** The standing point stays outside the solid facade and on its pedestrian threshold. */
export function venueEntrance(venue: VenueDefinition, world: WorldDefinition): Vec2 | undefined {
  const door = venueDoor(venue, world);
  return door ? { x: door.x, z: door.z + 1.85 } : undefined;
}
