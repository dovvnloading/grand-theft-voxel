import { CITY_LANDMARKS } from './city-content';
import { STREET_TESTIMONY_TURNS } from './street-job-takes';
import type { Vec2 } from './core/types';

export type NightPropKind =
  | 'shutter'
  | 'cashbox'
  | 'stretcher'
  | 'crate'
  | 'palletjack' | 'provisionrack' | 'countersign'
  | 'bell'
  | 'console'
  | 'tape'
  | 'press'
  | 'locker'
  | 'gate'
  | 'phone'
  | 'lamp'
  | 'dispatchroom' | 'citymodel' | 'dinner' | 'carbon' | 'broadcastcase' | 'contact' | 'chair' | 'invoice' | 'griddle' | 'coatrack' | 'cups' | 'keytray' | 'bellcard' | 'wheelcard' | 'anchorcard';
export interface NightProp {
  id: string;
  kind: NightPropKind;
  label: string;
  x: number;
  z: number;
}
export interface NightCast {
  slot: string;
  name: string;
  x: number;
  z: number;
  behavior: 'local' | 'bruiser' | 'quick' | 'runner';
  hp: number;
  color: number;
}
export interface NightPay {
  outcome: string;
  payout: number;
}
export interface NightStage {
  title: string;
  detail: string;
  action: 'use' | 'search' | 'fight' | 'escort' | 'pulse' | 'broadcast' | 'intercept' | 'gate' | 'choose' | 'carry';
  targets: string[];
  cast?: NightCast[];
  people?: string[];
  correct?: string;
  wrong?: string;
  seconds?: number;
  strokes?: number;
  foley?: boolean;
  choices?: Record<string, NightPay>;
  route?: Vec2[];
  alarm?: NightCast;
  cargo?: string;
}
export interface NightJob {
  id: string;
  title: string;
  site: string;
  contact: string;
  line: string;
  accent: number;
  props: NightProp[];
  stages: NightStage[];
  pay: NightPay;
  deadline?: number;
  bareKnuckle?: boolean;
}
const prop = (id: string, kind: NightPropKind, label: string, x: number, z = 5): NightProp => ({ id, kind, label, x, z });
const cast = (
  slot: string,
  name: string,
  behavior: NightCast['behavior'],
  x: number,
  hp: number,
  color: number,
  z = 6,
): NightCast => ({ slot, name, behavior, x, z, hp, color });
const pay = (outcome: string, payout: number): NightPay => ({ outcome, payout });
const sites = new Map(CITY_LANDMARKS.map((site) => [site.id, site.position]));
export function nightPoint(job: NightJob, offset: Vec2): Vec2 {
  const origin = sites.get(job.site)!;
  return { x: origin.x + offset.x, z: origin.z + offset.z };
}
export const nightSite = (job: NightJob): Vec2 => nightPoint(job, { x: -14, z: 6 });

export const NIGHT_JOBS: readonly NightJob[] = [
  {
    id: 'last-boat',
    title: 'Last Boat',
    site: 'ferry-terminal',
    contact: 'Edie',
    accent: 0xdb985c,
    line: 'That shutter sticks. My brother’s still out there.',
    props: [prop('shutter', 'shutter', 'Ferry shutter', -7), prop('exit', 'gate', 'Boarding gate', 18)],
    stages: [
      {
        action: 'pulse',
        title: 'Free the ferry shutter',
        detail: 'Stand at the shutter. Work its handle twice when the latch shows READY.',
        targets: ['shutter'],
        strokes: 2,
        foley: true,
        cast: [
          cast('len', 'Len', 'local', -3, 78, 0x6e9aa3),
          cast('collector', 'Pier collector', 'bruiser', 13, 48, 0x865756),
        ],
      },
      {
        action: 'escort',
        title: 'Get Len onto the boat',
        detail: 'Stay within earshot to guide Len east. The second collector is coming for him.',
        targets: ['exit'],
        people: ['len'],
        cast: [cast('debt', 'Ticket shark', 'quick', 16, 38, 0x976a48)],
      },
    ],
    pay: pay('Len boarded the last ferry', 185),
  },
  {
    id: 'red-tag',
    title: 'Red Tag',
    site: 'low-ward-clinic',
    contact: 'Lena',
    accent: 0xe37a6c,
    line: 'Red tags are insulin. The rest is glass.',
    deadline: 55,
    props: [
      prop('blue', 'crate', 'Blue tag · glass', -6),
      prop('red', 'crate', 'Red tag · cold stock', -21),
      prop('cart', 'stretcher', 'Treatment cart', 27),
    ],
    stages: [
      {
        action: 'search',
        title: 'Find the cold stock',
        detail: 'Read the tags on the clinic iceboxes. Every wrong lid costs eight seconds of cold time.',
        targets: ['blue', 'red'],
        correct: 'red',
        wrong: 'Broken ampoules. Eight seconds of cold time lost.',
        foley: true,
      },
      {
        action: 'fight',
        title: 'Clear the treatment bay',
        detail: 'The strip crew is blocking the cart. Put them down before the stock warms.',
        targets: [],
        cast: [
          cast('strip', 'Strip boss', 'bruiser', 15, 55, 0x875c46),
          cast('picker', 'Case picker', 'quick', 9, 34, 0xa8795d),
        ],
      },
      {
        action: 'carry',
        title: 'Get the insulin on ice',
        detail:
          'Lift the red case and walk it to Lena’s cart. Sprinting, fighting or taking a hit drops it. Pick it back up before the ice goes.',
        targets: ['cart'],
        cargo: 'red',
      },
    ],
    pay: pay('Clinic stock reached the ice cart', 245),
  },
  {
    id: 'house-rule',
    title: 'House Rule',
    site: 'sutter-court',
    contact: 'Mick',
    accent: 0xf2b866,
    line: 'Bell rings, we fight. Gun comes out, everybody walks.',
    bareKnuckle: true,
    props: [
      prop('bell', 'bell', 'Ringside bell', -6),
      prop('purse', 'cashbox', 'Take the purse · $300', 8),
      prop('corner', 'crate', 'Split with the corner · $150', -10),
    ],
    stages: [
      {
        action: 'use',
        title: 'Answer the bell',
        detail: 'Put everything away. Ring the bell when you are ready to fight on foot.',
        targets: ['bell'],
        foley: true,
      },
      {
        action: 'fight',
        title: 'Round one · Pocket Ray',
        detail: 'Ray is quick. Watch his shoulders, dodge, then answer with your fists.',
        targets: [],
        cast: [cast('ray', 'Pocket Ray', 'quick', 6, 55, 0xa04f44)],
      },
      {
        action: 'fight',
        title: 'Round two · Big Dot',
        detail: 'Dot hits harder and takes longer to wind up. The purse is on this round.',
        targets: [],
        cast: [cast('dot', 'Big Dot', 'bruiser', 15, 92, 0x42677b)],
      },
      {
        action: 'choose',
        title: 'Collect your purse',
        detail: 'The cash tin holds the full purse. Walk to the blue corner to split it with the fighters.',
        targets: ['purse', 'corner'],
        choices: { purse: pay('Took the full fight purse', 300), corner: pay('Split the purse with the corner', 150) },
      },
    ],
    pay: pay('Won the Sutter purse', 300),
  },
  {
    id: 'carbon-copy',
    title: 'Carbon Copy',
    site: 'dispatch-archive',
    contact: 'Nessa',
    accent: 0xb5c6a5,
    line: 'They paid him twice. I kept both carbons.',
    props: [
      prop('white', 'press', 'Claims stamp · original', -23),
      prop('pink', 'locker', 'Returns drawer · duplicate', 22),
      prop('deposit', 'gate', 'Night deposit', 32, -24),
    ],
    stages: [
      {
        action: 'use',
        title: 'Pull both pension carbons',
        detail: 'Get the claims stamp and the pink returns copy in either order. The fixer has spotted you.',
        targets: ['white', 'pink'],
        foley: true,
        cast: [cast('fixer', 'Claims fixer', 'quick', 17, 44, 0x885955)],
      },
      {
        action: 'escort',
        title: 'Walk Nessa to the night deposit',
        detail: 'Nessa has both copies. Get back to her, keep her close, and stop the bailiff from reaching her.',
        targets: ['deposit'],
        people: ['contact'],
        cast: [cast('bailiff', 'Private bailiff', 'bruiser', -3, 58, 0x685e73)],
      },
    ],
    pay: pay('Both pension copies entered the archive', 225),
  },
  {
    id: 'dead-air',
    title: 'Dead Air',
    site: 'vesper-radio',
    contact: 'June',
    accent: 0x77c4bc,
    line: 'Whatever happens, keep my voice on that dial.',
    props: [prop('dial', 'console', 'Frequency dial', -6), prop('mic', 'phone', 'Street microphone', 10)],
    stages: [
      {
        action: 'pulse',
        title: 'Lock the pirate frequency',
        detail: 'At the dial, catch two READY windows to lock the drifting signal.',
        targets: ['dial'],
        strokes: 2,
        foley: true,
      },
      {
        action: 'use',
        title: 'Open the street microphone',
        detail: 'Patch June through the curbside mic. Once it goes live, the collectors will hear her.',
        targets: ['mic'],
      },
      {
        action: 'broadcast',
        title: 'Keep June on the air',
        detail:
          'Stay near the microphone. A collector inside the mic circle drowns June out. Keep the signal clear until her last word goes on tape.',
        targets: ['mic'],
        seconds: Math.ceil((STREET_TESTIMONY_TURNS.at(-1)?.end ?? 0) + 0.15),
        cast: [
          cast('plug', 'Line puller', 'quick', -8, 46, 0x846476),
          cast('muscle', 'Station muscle', 'bruiser', 17, 64, 0x765444),
        ],
      },
    ],
    pay: pay('June’s testimony aired on the night dial', 265),
  },
  {
    id: 'night-audit',
    title: 'Night Audit',
    site: 'blue-hour-arcade',
    contact: 'Ivo',
    accent: 0xb398df,
    line: 'Room twelve paid cash. Somebody kept the tape.',
    props: [
      prop('four', 'locker', 'Locker 04', -6),
      prop('twelve', 'locker', 'Locker 12', 3),
      prop('escape', 'gate', 'Service alley', 48, 57),
      prop('clerk', 'tape', 'Return tape · $210', -10),
      prop('buyer', 'cashbox', 'Sell tape · $335', 23),
    ],
    stages: [
      {
        action: 'search',
        title: 'Match the hotel receipt',
        detail: 'Use the locker carrying the cash guest’s room number. A false drawer trips the house bell.',
        targets: ['four', 'twelve'],
        correct: 'twelve',
        wrong: 'Room four. The bell brought the house detective.',
        alarm: cast('detective', 'House detective', 'bruiser', 7, 65, 0x705c52),
      },
      {
        action: 'intercept',
        title: 'Catch the tape runner',
        detail:
          'The porter is cutting across the intersection. Grab him within reach or stop him before the service alley.',
        targets: ['escape'],
        people: ['porter'],
        foley: true,
        route: [
          { x: 32, z: 7 },
          { x: 48, z: 20 },
        ],
        cast: [cast('porter', 'Night porter', 'runner', 20, 40, 0x916681)],
      },
      {
        action: 'choose',
        title: 'Settle the night audit',
        detail: 'Leave the tape for Ivo or sell the only copy to the guest’s buyer.',
        targets: ['clerk', 'buyer'],
        choices: {
          clerk: pay('Returned the room twelve recording', 210),
          buyer: pay('Sold the guest his own tape', 335),
        },
      },
    ],
    pay: pay('Recovered the hotel tape', 210),
  },
  {
    id: 'short-count',
    title: 'Short Count',
    site: 'canal-market',
    contact: 'Kit',
    accent: 0xd5af68,
    line: 'That tin is light. Count it yourself.',
    props: [
      prop('fish', 'cashbox', 'Fish stall · $38', -24),
      prop('fruit', 'cashbox', 'Fruit stall · $42', 22),
      prop('twenty', 'press', 'File a $20 claim', -3),
      prop('forty', 'press', 'File a $40 claim', 8),
      prop('till', 'crate', 'Return wages · $190', -12),
      prop('coat', 'locker', 'Pocket the shortage · $285', 15),
    ],
    stages: [
      {
        action: 'use',
        title: 'Count the stallholders’ tins',
        detail: 'Check both tills against Kit’s one-hundred-dollar receipt. The collector has kept the difference.',
        targets: ['fish', 'fruit'],
        foley: true,
      },
      {
        action: 'search',
        title: 'File the shortage',
        detail:
          'Kit signed for $100. The tills held $38 and $42. Use the stamp for the difference. The collector calls his brother over a false claim.',
        targets: ['twenty', 'forty'],
        correct: 'twenty',
        wrong: 'Kit shakes her head. The collector’s brother steps in.',
        alarm: cast('brother', 'Small Change', 'quick', -5, 42, 0x787456),
      },
      {
        action: 'fight',
        title: 'Call the collector on the shortage',
        detail: 'He put twenty in his coat. Now he wants the rest of the tins.',
        targets: [],
        cast: [cast('boss', 'Coat Check', 'bruiser', 10, 70, 0xa56e49)],
      },
      {
        action: 'choose',
        title: 'Close the market books',
        detail: 'Give the short money back to Kit at the crate, or empty the collector’s coat for yourself.',
        targets: ['till', 'coat'],
        choices: { till: pay('Made the stallholders whole', 190), coat: pay('Kept the collector’s cut', 285) },
      },
    ],
    pay: pay('Recovered the market tins', 190),
  },
  {
    id: 'last-shift',
    title: 'Last Shift',
    site: 'freight-exchange',
    contact: 'Bo',
    accent: 0xe6a955,
    line: 'My crew’s inside. That gate stays up.',
    props: [
      prop('release', 'console', 'Freight release', -8),
      prop('crank', 'gate', 'Lift crank', 5),
      prop('clock', 'bell', 'Shift clock', 17),
    ],
    stages: [
      {
        action: 'use',
        title: 'Throw the freight release',
        detail: 'Unlock the freight lift at the yellow control box. Bo’s crew is waiting behind the gate.',
        targets: ['release'],
      },
      {
        action: 'gate',
        title: 'Work the lift for both loaders',
        detail:
          'Engage the crank, then stay close to keep the gate up. Leaving it drains lift. Keep both loaders alive until they reach the clock.',
        targets: ['crank', 'clock'],
        people: ['mac', 'ren'],
        foley: true,
        cast: [
          cast('mac', 'Mac', 'local', -5, 72, 0x648f98),
          cast('ren', 'Ren', 'local', -9, 64, 0xb09354),
          cast('foreman', 'Lockout foreman', 'bruiser', 17, 65, 0xac724c),
        ],
      },
    ],
    pay: pay('Both loaders clocked in', 280),
  },
  {
    id: 'white-glove',
    title: 'White Glove',
    site: 'title-office',
    contact: 'Vi',
    accent: 0xe3cc9f,
    line: 'I wore those pearls to my own eviction.',
    props: [
      prop('case', 'locker', 'Velvet appraisal case', -6),
      prop('corner', 'lamp', 'Buyer’s corner', 32, -55),
      prop('vi', 'cashbox', 'Vi’s pawn ticket · $160', -12),
      prop('agent', 'phone', 'Buyer’s offer · $380', 32, -23),
    ],
    stages: [
      {
        action: 'use',
        title: 'Check the appraisal case',
        detail: 'Open the velvet case at the title office. Vi says the clasp has her initials.',
        targets: ['case'],
        foley: true,
      },
      {
        action: 'intercept',
        title: 'Stop the pearl runner',
        detail:
          'The broker hooks north up the title office side street. Cut inside his minder and catch him before the lamp.',
        targets: ['corner'],
        people: ['broker'],
        route: [
          { x: 32, z: 7 },
          { x: 32, z: -20 },
        ],
        cast: [
          cast('broker', 'Pearl broker', 'runner', 12, 46, 0x8797a4),
          cast('minder', 'White Glove', 'quick', -2, 50, 0x6d677c),
        ],
      },
      {
        action: 'choose',
        title: 'Price the pearls',
        detail: 'Redeem Vi’s ticket or take the buyer’s offer at the phone. You only have the one string.',
        targets: ['vi', 'agent'],
        choices: { vi: pay('Put the pearls back in Vi’s hands', 160), agent: pay('Sold Vi’s pearls to the buyer', 380) },
      },
    ],
    pay: pay('Recovered the pawned pearls', 160),
  },
  {
    id: 'cold-type',
    title: 'Cold Type',
    site: 'union-garage',
    contact: 'Sal',
    accent: 0x8eb1b1,
    line: 'They broke my fingers. You run the press.',
    props: [
      prop('type', 'crate', 'Box of lead type', -6),
      prop('platen', 'press', 'Hand platen', 3),
      prop('rack', 'crate', 'Distribution rack', 16),
    ],
    stages: [
      {
        action: 'use',
        title: 'Load Sal’s last forme',
        detail: 'Take the locked type from the crate to start the night edition.',
        targets: ['type'],
      },
      {
        action: 'pulse',
        title: 'Pull three clean impressions',
        detail: 'Work the platen on READY. Miss a stroke and that sheet slips. The wreckers are coming through the yard.',
        targets: ['platen'],
        strokes: 3,
        foley: true,
        cast: [
          cast('heel', 'Press wrecker', 'quick', 15, 47, 0x855d51),
          cast('hand', 'Hired hand', 'bruiser', -12, 54, 0x786c51),
        ],
      },
      {
        action: 'use',
        title: 'Get the edition onto the street',
        detail: 'Release the fresh sheets at the distribution rack. Whoever holds the yard next, the names are out.',
        targets: ['rack'],
      },
    ],
    pay: pay('The eviction edition went to print', 240),
  },
];
