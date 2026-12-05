import { LOTTERY_RETAILERS, type LotteryRetailer } from './lottery-retailers';
import type { VenueDefinition, VenueInteraction, VenueProp, VenueResident } from './venue-types';

const P = (kind: VenueProp['kind'], x: number, z: number, w: number, d: number, h: number,
  extras: Partial<VenueProp> = {}): VenueProp => ({ kind, x, z, w, d, h, ...extras });
const I = (id: string, label: string, x: number, z: number, text: string): VenueInteraction =>
  ({ id, label, x, z, kind: 'inspect', text });
const R = (name: string, role: VenueResident['role'], x: number, z: number, color: number,
  extras: Partial<VenueResident> = {}): VenueResident => ({ name, role, x, z, heading: 0, color, ...extras });
const wall = { solid: false };

interface RetailRoom {
  description: string;
  floor: number;
  wall: number;
  props: VenueProp[];
  interactions: VenueInteraction[];
  residents: VenueResident[];
}

/** A familiar counter anchors six different rooms; every stock aisle has a usable walking gap. */
const ROOMS: Record<string, RetailRoom> = {
  'west-quay-fuel': {
    description: 'Sea-green tiles and worn brass edging surround a little station shop. Work gloves and road supplies occupy the left aisle; a dedicated lottery desk faces the clear central walkway.',
    floor: 0x83938a, wall: 0xc1c5ad,
    props: [
      P('rack', -6.2, -2.7, 6.4, 1.25, 1.9, { label: 'ROAD MAPS / WORK GLOVES / TORCHES' }),
      P('display', -5.6, 2.5, 6.8, 1.8, 1.05, { label: 'PACKED SANDWICHES / EARLY SHIFT' }),
      P('table', -7.7, 7.2, 4.1, 1.2, .85, { label: 'WEST QUAY / COFFEE LEDGE', color: 0x8c7955 }),
      P('chair', -10.4, 7.2, .8, .8, .9, { rotation: Math.PI / 2, color: 0xa38858 }),
      P('noticeboard', -7.5, 9.65, 5.2, .12, 2.2, { ...wall, rotation: Math.PI, label: 'NIGHT SHIFT / LEAVE A MESSAGE' }),
      P('planter', 10.8, 7.8, 1.1, 1.1, 1.4),
    ],
    interactions: [
      I('shift-board', 'Read the night-shift notices', -6.6, 6.1, 'A tide table, a tow-truck number and a note asking whoever borrowed the brass kettle to bring it back. Vince has underlined “with the lid.”'),
      I('road-stock', 'Browse the roadside shelves', -5.7, -.9, 'Maps with the bridge repairs marked in pencil. Work gloves in three sizes. Beside the receipt printer, a sign points prize-car winners to the marked delivery bay outside.'),
    ],
    residents: [R('Harbor electrician', 'patron', -10.4, 7.2, 0xb39165, { pose: 'seated', heading: Math.PI / 2 }),
      R('Early-shift driver', 'patron', -8.7, .6, 0x77948a)],
  },
  'harbor-light-service': {
    description: 'A terracotta floor, cream enamel cooler doors and ferry timetables make Rosa’s station feel like a tiny travelers’ waiting room. Hot-drink cups sit beside the chart table; the Commission terminal has its own brass-framed desk.',
    floor: 0x9a7963, wall: 0xd1bfa2,
    props: [
      P('rack', -6.6, -3.0, 5.5, 1.2, 1.85, { label: 'BATTERIES / WEATHERPROOFS / CHARTS' }),
      P('display', -7.4, 1.2, 4.4, 1.7, 1.02, { label: 'PACKED FERRY LUNCHES' }),
      P('table', -5.4, 6.1, 5.5, 2.2, .85, { label: 'HARBOR CHART / SOUTH CROSSING', color: 0x917450 }),
      P('chair', -9.1, 6.1, .85, .9, .95, { rotation: Math.PI / 2 }),
      P('chair', -2, 6.1, .85, .9, .95, { rotation: -Math.PI / 2 }),
      P('luggage', 9.8, 6.6, 2.8, 1.5, 1.1, { color: 0x8f765b }),
      P('noticeboard', -5.3, 9.65, 6, .12, 2.4, { ...wall, rotation: Math.PI, label: 'SOUTH FERRY / PACK LIGHT' }),
    ],
    interactions: [
      I('chart', 'Trace the offshore route', -5.4, 4.3, 'Saltwind Cay lies beyond the working harbor: a lighthouse, a few bungalows, one small pier. Rosa has circled the South Ferry ticket window. “They’ll get you there. And back.”'),
      I('travelers', 'Read Rosa’s travel advice', 8.3, 5.4, 'Comfortable shoes. Something for the breeze. Nothing that beeps at you. A final line reads: RETURN CROSSING INCLUDED. Rosa has checked that one twice.'),
    ],
    residents: [R('Ferry mechanic', 'patron', -9.1, 6.1, 0x78938e, { pose: 'seated', heading: Math.PI / 2 }),
      R('Passenger with a paperback', 'patron', -2, 6.1, 0xa78b6b, { pose: 'seated', heading: -Math.PI / 2 })],
  },
  'blackglass-motors': {
    description: 'Violet fascia light catches the black-and-cream floor. The service station keeps records of its customers’ favorite night drives, a little waiting bench, and a bright lottery desk beneath the old inspection clock.',
    floor: 0x777385, wall: 0xb3aab9,
    props: [
      P('rack', -6.4, -2.6, 6.3, 1.3, 1.9, { label: 'LATE SHIFT / ROAD SUPPLIES' }),
      P('display', -6.4, 2.4, 6.3, 1.7, 1.05, { label: 'PACKED NIGHT-DRIVE SNACKS' }),
      P('bench', -6.6, 7.4, 5.6, 1.1, .7, { rotation: Math.PI, color: 0x7b6388 }),
      P('table', -6.6, 5.5, 3.6, 1.1, .65, { color: 0x9a8168 }),
      P('noticeboard', -7.1, 9.65, 6.5, .12, 2.3, { ...wall, rotation: Math.PI, label: 'AFTER THE ENCORE / OPEN ALL NIGHT' }),
      P('record-bin', 8.7, 6.8, 3.5, 1.4, 1.05, { label: 'EDDIE’S DRIVING TAPES' }),
    ],
    interactions: [
      I('night-drive', 'Read the night-drive suggestions', -6.6, 4.2, 'The long way along the quay. The hill just before dawn. Eddie’s list ends with: “A clean windshield helps more than a fast engine.”'),
      I('tapes', 'Look through Eddie’s driving tapes', 8.7, 4.9, 'Every cardboard sleeve has a road scribbled on it. The one marked OFFSHORE is blank. “Quiet’s a soundtrack too,” says Eddie.'),
    ],
    residents: [R('Theater electrician', 'patron', -7.6, 7.4, 0x9c927a, { pose: 'seated', heading: Math.PI }),
      R('Late cab driver', 'patron', -4.9, .2, 0x89739c, { nightOnly: true })],
  },
  'canal-corner': {
    description: 'Warm shelves, green cooler doors, flour sacks and a generous central aisle fill Amal’s corner shop. A neighborhood notice wall shares space with the Commission’s neat blue paperwork and a surprisingly sunny island poster.',
    floor: 0xa18c6f, wall: 0xc8b99b,
    props: [
      P('shelf', -6.0, -2.6, 6.6, 1.3, 1.9, { label: 'TEA / TINS / THE USEFUL THINGS' }),
      P('shelf', -6.0, 2.1, 6.6, 1.3, 1.9, { label: 'BREAD / BISCUITS / BREAKFAST' }),
      P('display', -7.4, 6.9, 4.3, 1.8, .95, { label: 'PRODUCE / LOCAL GROWERS' }),
      P('noticeboard', -6.7, 9.65, 6.3, .12, 2.5, { ...wall, rotation: Math.PI, label: 'CANAL NEIGHBORS / HELP WANTED' }),
      P('bench', 9.2, 6.8, 3.5, 1.05, .7, { rotation: Math.PI, color: 0x7a8b6c }),
      P('planter', 11.7, 7.7, .85, .85, 1.4),
    ],
    interactions: [
      I('neighbors', 'Read the neighborhood board', -5.8, 5.3, 'Someone needs a ladder. Someone found a ring. The handwriting on the lottery notice says: “When the court says open, we open. Until then, please stop asking Amal.”'),
      I('corner-stock', 'Browse the corner-shop shelves', -6, -.15, 'The expensive tea is on the low shelf, away from the sun. The inexpensive tea is beside it. Amal says a good cup should not require a winning ticket.'),
    ],
    residents: [R('Canal neighbor', 'patron', -9.8, 4.9, 0x9e7d64),
      R('Retired bus driver', 'patron', 9.2, 6.8, 0x6f8d83, { pose: 'seated', heading: Math.PI })],
  },
  'civic-late-shop': {
    description: 'Sage paint and cream tile give this narrow-hours shop a patient municipal neatness. Theo keeps commuters supplied, forms in a labeled tray, and the lottery paperwork straight behind a quiet little terminal desk.',
    floor: 0xa0ac9d, wall: 0xc5ceba,
    props: [
      P('shelf', -6.0, -2.5, 6.7, 1.3, 1.8, { label: 'STATIONERY / EVERYDAY ESSENTIALS' }),
      P('display', -6.0, 2.0, 6.7, 1.6, 1.0, { label: 'PACKED COMMUTER LUNCHES' }),
      P('rack', -8.7, 6.8, 3.2, 1.25, 1.6, { label: 'MORNING EDITION / EVENING EDITION' }),
      P('table', 8.6, 6.7, 4.4, 1.4, .85, { label: 'FORMS / PLEASE RETURN THE PEN', color: 0x8e947d }),
      P('noticeboard', -6.2, 9.65, 6.3, .12, 2.35, { ...wall, rotation: Math.PI, label: 'FIRST BUS / LAST BUS / STILL OPEN' }),
      P('chair', 11.4, 6.7, .85, .85, .95, { rotation: -Math.PI / 2 }),
    ],
    interactions: [
      I('paper', 'Read the Commission clipping', -8.7, 4.9, 'A clipped headline follows the procurement-fraud case. The terminal contract was frozen; an independent audit must certify it before sales resume. Theo has kept every correction, too.'),
      I('forms', 'Inspect the customer forms', 8.6, 4.9, 'A complaint form. A lost-property form. A travel brochure with no form at all. Somebody has written “this one” on the brochure.'),
    ],
    residents: [R('Early office worker', 'patron', -3.6, 4.6, 0x81978c),
      R('Night archivist', 'patron', 11.4, 6.7, 0x9c9276, { pose: 'seated', heading: -Math.PI / 2 })],
  },
  'marquee-mini-mart': {
    description: 'Dusty rose trim, milk-glass lamps and two orderly aisles keep a late-night corner warm. Playbills crowd the door, a cooler hums by the back wall, and Lena’s lottery desk sits beside a rack of postcard-sized dreams.',
    floor: 0x97858a, wall: 0xcab2ac,
    props: [
      P('shelf', -6.1, -2.6, 6.4, 1.3, 1.85, { label: 'TEA / TINS / VERY LATE SUPPERS' }),
      P('display', -6.1, 2.1, 6.4, 1.7, 1.05, { label: 'PACKED INTERVAL SNACKS' }),
      P('rack', -7.7, 7.0, 4.5, 1.2, 1.5, { label: 'LOCAL PAPERS / HOUSE PROGRAMS' }),
      P('table', 7.8, 6.6, 3.5, 1.5, .83, { color: 0x9b795c }),
      P('chair', 10.2, 6.6, .85, .85, .95, { rotation: -Math.PI / 2 }),
      P('noticeboard', -6.6, 9.65, 6.4, .12, 2.5, { ...wall, rotation: Math.PI, label: 'LOCAL SHOWS / LOCAL PEOPLE' }),
    ],
    interactions: [
      I('playbills', 'Read the neighborhood playbills', -7.7, 5.1, 'A comedy, a benefit, a student matinee. Below them: SALTWIND CAY — NOTHING SCHEDULED, EXCEPT YOUR RETURN. Lena says it is her favorite show on the wall.'),
      I('late-cup', 'Read the note beside the kettle', 7.8, 4.8, '“We keep the light on because someone always misses the last bus.” Beneath it, a smaller note: “The lottery does not pay the rent. Please make good plans.”'),
    ],
    residents: [R('Palace usher', 'patron', 10.2, 6.6, 0xa88d74, { pose: 'seated', heading: -Math.PI / 2, nightOnly: true }),
      R('Neighbor collecting a paper', 'patron', -10.1, 4.2, 0x997a8c)],
  },
};

function venue(shop: LotteryRetailer): VenueDefinition {
  const room = ROOMS[shop.id];
  return {
    id: shop.id, name: shop.name, districtId: shop.districtId, buildingId: shop.buildingId, doorOffset: 0,
    address: shop.address, subtitle: shop.tagline, style: 'grocer', width: 26, depth: 20, floor: 'tile',
    description: room.description, entry: { x: 0, z: 8.6 },
    palette: { wall: room.wall, floor: room.floor, trim: shop.color, accent: shop.accent, light: 0xffdcab },
    props: [
      P('desk', 5.8, -4.2, 4.2, 1.5, 1.13, { color: shop.color, label: 'STATE OF FORTUNE / LICENSED COUNTER' }),
      P('screen', 5.8, -4.35, 1.5, .24, .83, { ...wall, label: 'STATE OF FORTUNE' }),
      P('counter', 10.3, -4.2, 3.5, 1.5, 1.13, { label: 'PAY HERE / KEEP YOUR RECEIPT', color: shop.color }),
      P('rack', 2.4, -4.2, 1.6, 1.2, 1.7, { label: 'FORTUNE / ESCAPES', color: shop.accent }),
      P('shelf', 7.4, -8.9, 10.0, .8, 2.3, { label: 'THE COUNTER COLLECTION' }),
      P('fridge', -9.0, -8.3, 5.5, 2, 2.6, { label: 'COLD DRINKS / FRESH MILK' }),
      P('shelf', -3.9, -8.8, 3.6, .8, 2.2, { label: 'HOUSE COFFEE / TEA' }),
      P('shelf', -11.8, -.5, .8, 8.1, 2.25, { label: 'EVERYDAY STOCK' }),
      P('noticeboard', -12.7, -5.8, 3.8, .12, 2.65, { ...wall, rotation: Math.PI / 2, label: 'COMMISSION NOTICE / INDEPENDENT AUDIT' }),
      P('noticeboard', 8.5, -9.65, 6, .12, 2.8, { ...wall, label: 'SALTWIND CAY / RETURN INCLUDED' }),
      P('noticeboard', -1.1, -9.65, 5.2, .12, 2.6, { ...wall, label: 'ONE RECEIPT / ONE RESULT' }),
      P('rug', 5.8, -2.1, 4, 2.1, .025, { ...wall, color: shop.accent }),
      P('rug', 0, 8.3, 3.5, 1.7, .025, { ...wall, color: shop.color }),
      ...room.props,
    ],
    interactions: [
      I('lottery-terminal', 'Use the state lottery terminal', shop.terminal.x, shop.terminal.z,
        'State of Fortune and Saltwind Escapes. Published odds, a printed receipt, and a holiday with the journey home included.'),
      I('lottery-notice', 'Read the lottery licensing notice', -10.8, -5.8,
        'STATE LOTTERY COMMISSION: the terminal procurement contract remains subject to an independent audit and court injunction. The appeals court must clear the audited contract before terminals can accept money. The terminal displays the current certification status.'),
      ...room.interactions,
    ],
    residents: [R(shop.clerk, 'staff', 5.8, -5.9, shop.color, { pose: 'working', heading: Math.PI }), ...room.residents],
  };
}

export const LOTTERY_VENUES: readonly VenueDefinition[] = LOTTERY_RETAILERS.map(venue);
