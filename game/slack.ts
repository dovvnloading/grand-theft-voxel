import { CITY_LANDMARKS } from './city-content';
import { HOME } from './safehouse';
import type { Vec2 } from './core/types';
import type { SlackLedger } from './slack-types';

/* Slack Water (docs/54): ten jobs for Mara and Kian against the money behind Crown's Highwater
 * subscriptions. This file holds the job table, the places and the instruments' content.
 * Every number here is a tuning choice for this feature, not a figure set by the owner. */

const landmark = (id: string, dx = 0, dz = 0): Vec2 => {
  const found = CITY_LANDMARKS.find(item => item.id === id);
  if (!found) throw new Error(`Missing landmark ${id}`);
  return { x: found.position.x + dx, z: found.position.z + dz };
};

export interface SlackJob {
  n: number; title: string; site: string;
  /** Main-story chapter that must be reached (the mission after the one named in docs/54). */
  gate: number;
  take: number;
}
export const SLACK = {
  title: 'Slack Water',
  /** Seconds after a gate opens, or after lying low, before Nettie pages. */
  pageDelay: 60, cool: 150,
  /** Seconds a blown attempt keeps the site hot before the crew can try again. */
  retry: 25,
  jobs: [
    { n: 1, title: 'The Count', site: 'Canal Street Market', gate: 6, take: 9_000 },
    { n: 2, title: 'Party Line', site: 'East Quay Cold Storage', gate: 8, take: 24_000 },
    { n: 3, title: 'Night Batch', site: 'Crown Title Office', gate: 11, take: 40_000 },
    { n: 4, title: 'The Outfall', site: 'South Ferry storm main', gate: 13, take: 65_000 },
    { n: 5, title: 'Test Pattern', site: 'Vesper Civic Hall', gate: 15, take: 110_000 },
    { n: 6, title: 'Sealed Freight', site: 'Vesper Freight Exchange', gate: 18, take: 160_000 },
    { n: 7, title: 'Red Ball', site: 'Lantern Court', gate: 20, take: 0 },
    { n: 8, title: 'The File', site: 'Municipal Dispatch Archive', gate: 24, take: 30_000 },
    { n: 9, title: 'Gaff', site: 'Brine Ship Repair', gate: 26, take: 0 },
    { n: 10, title: 'Slack Water', site: 'Crown Title Office', gate: 30, take: 900_000 },
  ] as readonly SlackJob[],
  cardsSale: 60_000, miloPayoff: 200, emptyRope: 8_000,
} as const;

/** Named places. The runner nudges each onto clear ground the first time it is used. */
export const SLACK_PLACES = {
  phone: landmark('sutter-court', 7, 2),
  /** The stairwell step beside Flat 4's street door, clear of the door's own prompt. */
  home: { x: HOME.door.x + 6, z: HOME.door.z + 4 },
  // 1 · The Count
  market: landmark('canal-market', 0, 6), daleCar: landmark('canal-market', -14, 8),
  door1: landmark('canal-market', 9, 1), door2: landmark('canal-market', 22, 2), door3: landmark('canal-market', 34, 1),
  door4: landmark('canal-market', 46, 2),
  // 2 · Party Line
  pole: landmark('mercer-diner', 38, 14), sentry: landmark('mercer-diner', 54, 20), countDoor: landmark('mercer-diner', 66, 22),
  sentryWalk: landmark('mercer-diner', 60, 12), guardOut: landmark('mercer-diner', 66, -8),
  // 3 · Night Batch
  courierBay: landmark('title-office', 12, 6), dialPhone: landmark('vesper-radio', 8, 3), bay7: landmark('freight-exchange', -16, 10),
  // 4 · The Outfall
  outfall: landmark('ferry-terminal', 22, 8),
  // 5 · Test Pattern
  hatch: landmark('civic-hall', 14, 6), chargeA: landmark('civic-hall', 17, 4), chargeB: landmark('civic-hall', 20, 7),
  chargeC: landmark('civic-hall', 16, 10), safe: landmark('civic-hall', 18, 7),
  // 6 · Sealed Freight
  foreman: landmark('freight-exchange', 14, 8), truck: landmark('freight-exchange', 26, 12), quiet: landmark('scrapworks', -10, 8),
  clinic: landmark('low-ward-clinic', 4, 5),
  // 7 · Red Ball
  redBall: landmark('lantern-court', 4, 6), torch: landmark('scrapworks', 6, 10),
  // 8 · The File
  archive: landmark('dispatch-archive', 0, 4),
  // 9 · Gaff
  fuelDock: landmark('ship-repair', -26, 8), cover: landmark('ship-repair', -52, 4), shed: landmark('ship-repair', 6, 6),
  gaffCar: landmark('ship-repair', -60, 2),
  // 10 · Slack Water
  vaultPole: landmark('title-office', -14, 5), vaultPhone: landmark('title-office', -30, 4), conduit: landmark('title-office', 6, 8),
  gallery: landmark('title-office', 10, 5), vaultCar: landmark('title-office', -8, 12),
  miloDoor: landmark('rook-venn', 16, 4), nettieDoor: landmark('sutter-court', -6, 3), daleDoor: landmark('highwater-gardens', 6, 4),
} satisfies Record<string, Vec2>;
export type SlackPlace = keyof typeof SLACK_PLACES;

/** Room coordinates of the public catalogue terminal just inside the Dispatch Archive door. */
export const ARCHIVE_TERMINAL = { venue: 'dispatch-archive', at: { x: 0, z: 4.2 } } as const;

/** Other people's evenings, heard on the way past their pairs. */
export const TESTER_CHATTER: readonly string[] = [
  '“…no, Ma, he didn’t hit me. He just left. That’s worse, isn’t it…”',
  '“…tell Crown the cheque’s coming. I know what I said last Friday…”',
  '“…what are you wearing? No. Take the dog’s thing off first…”',
  '“…they can’t evict a dead man, can they? Then I’m not telling them he’s dead…”',
  '“…three hundred, and you never saw the van. Four hundred, you never saw me…”',
  '“…it’s two in the morning, Raymond. Either come home or stop calling…”',
  '“…she won’t eat. I put the radio on for her. I don’t know what else you do…”',
  '“…pay the subscription and keep the flat. It’s that or we go to your sister’s…”',
  '“…I’m not crying. It’s the line. It’s a bad line…”',
  '“…you owe Dunn, you don’t owe me. I’d be very fucking careful about the difference…”',
];

export interface TerminalFile { text: readonly string[] | ((ledger: SlackLedger, flags: readonly string[]) => string[]); flag?: string }
export interface TerminalScript {
  number: string; boot: readonly string[]; banner: readonly string[]; user: string; pass: string;
  welcome: readonly string[]; prompt: string; help: readonly string[];
  files: Readonly<Record<string, TerminalFile>>;
  actions: Readonly<Record<string, (arg: string, flags: readonly string[], ledger: SlackLedger) => { say: string[]; flags?: string[] }>>;
  /** Flags that make a closed session count. */
  need: readonly string[];
  /** Share of the trace gained each second once logged in. */
  trace: number;
  /** What the crew knows going in: shown beside the tube. */
  notes: readonly string[];
}

const dollars = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
/** The crew's file, as the people hunting them wrote it. Built from the ledger. */
function crewFile(L: SlackLedger, flags: readonly string[]): string[] {
  const erased = flags.includes('erased') ? L.erased : 0;
  const rows: [number, string, string][] = [
    [1, 'FRI ROUTE SHORT, CANAL ST', L.dale === 'blamed' ? 'COLLECTOR FINCH D. HELD LIABLE. MATTER CLOSED BY DUNN.' : 'COLLECTOR FINCH D. ASSAULTED. FEMALE, 30S, DARK COAT.'],
    [2, 'COUNT ROOM, E QUAY', L.loud.includes(2) ? 'GUARD HOSPITALISED. TWO MALES, ONE FEMALE.' : 'NO FORCED ENTRY. INSIDE KNOWLEDGE ASSUMED.'],
    [3, 'TITLE DESK NIGHT BATCH', L.block === 'taken' ? 'COURIER REROUTED. OPERATOR PRINTED VACANT.LST PAGE 4: VENN.' : 'COURIER REROUTED. OPERATOR ID HLM MISUSED.'],
    [4, 'STORM MAIN, S FERRY', L.miloFate === 'drowned' ? 'FLOAT GONE. ONE MALE RECOVERED FROM MAIN, DECEASED, ABT 19. NO ID.' : 'FLOAT GONE. ROPE AND CAMERA RIG ABANDONED.'],
    [5, 'CIVIC HALL FIRE SAFE', L.cards === 'burned' ? 'SUBSCRIPTION CARDS DESTROYED. 400 ACCOUNTS UNENFORCEABLE.' : 'SUBSCRIPTION CARDS OFFERED FOR SALE. BUYER IDENTIFIED.'],
    [6, 'FREIGHT EXCH, BOX SWAP', L.box === 'freed' ? 'DETAINEE REMOVED ALIVE. WHEREABOUTS UNKNOWN.' : L.box === 'silenced' ? 'DETAINEE FOUND SHOT IN CONTAINER.' : 'DETAINEE FOUND DECEASED IN CONTAINER, DAY 5.'],
    [7, 'LANTERN CT (OURS)', L.miloFate === 'shot' ? 'ONE OF THEIRS KILLED. FOUR OF OURS DOWN.' : 'ONE OF THEIRS WOUNDED. FOUR OF OURS DOWN.'],
  ];
  const out = ['FILE 0611 · "THE TIDE CREW" · OPENED BY S. CRESS', 'SHARED: CROWN SECURITY / VPD INTELLIGENCE', ''];
  for (const [n, what, note] of rows) {
    if (n === erased) { out.push(` ${n}  ** RECORD REMOVED BY OPERATOR **`); continue; }
    out.push(` ${n}  ${what}`, `    ${note}`);
  }
  out.push('', `EST. LOSS TO DATE ${dollars(L.take)}`, `PERSONS DEAD IN CONNECTION: ${L.dead}`,
    'SUBJECT 1: VENN, MARA. FORMER MUNICIPAL DISPATCH RUNNER.', 'SUBJECT 2: MALE, 20S, DOCK WORKER. DRIVES.',
    'SUBJECT 3: ROWE, ANNETTE. EX VESPER TELECOM. SEE SOURCE.FIL');
  return out;
}
function sourceFile(L: SlackLedger): string[] {
  return ['CONFIDENTIAL SOURCE 4471 · HANDLER: DUNN', '',
    'RECRUITED AFTER THE CIVIC HALL JOB. APPROACHED US.',
    L.iggy === 'maimed' ? 'MOTIVE: MEDICAL DEBT. LOST THREE FINGERS, RIGHT HAND, ON THEIR WORK.'
      : L.cards === 'burned' ? 'MOTIVE: MONEY. SAYS THEY BURNED HIS SHARE "FOR STRANGERS".' : 'MOTIVE: DEBT. OWES THE QUARRY LENDERS; WE BOUGHT THE PAPER.',
    'TRADE: BLASTING. KNOWS THEIR ROUTES BEFORE THEY DO.',
    'PAID: $500 WEEKLY. LANTERN COURT ROUTE SUPPLIED BY SOURCE.',
    'NOTE (CRESS): SOURCE IS NOT TO BE PROTECTED IN THE FIELD.',
    'NOTE (DUNN): WHEN FINISHED WITH, BRINE SLIP. THE USUAL.'];
}

export const TERMINALS: Readonly<Record<string, TerminalScript>> = {
  // 3 · Night Batch
  titledesk: {
    number: '555-0142', user: 'HLM', pass: 'CANAL', prompt: 'TD> ', trace: 1 / 95, need: ['routed'],
    boot: ['VESPER TELECOM ACOUSTIC SET · 2400 BAUD', 'LINE READY.', ''],
    banner: ['CROWN TITLE & TRUST · TITLEDESK NIGHT SERVICE', 'AUTHORISED OPERATORS ONLY. ALL SESSIONS LOGGED.'],
    welcome: ['WELCOME BACK H. L. MARSH. LAST SESSION FRIDAY.', 'NIGHT BATCH OPEN. TYPE HELP.'],
    help: ['DIR · READ <FILE> · ROUTE <COURIER> <STOP> · PRINT <FILE> · BYE'],
    notes: ['COUNT BOOK, inside cover:', '  T.DESK 555-0142', '  OPR  HLM', '  “word = first street on the Friday route”',
      'Dale’s Friday route: Canal St, Sutter Ct, Railspur.', 'Dash manifest: courier C-14.'],
    files: {
      'BATCH.TXT': { flag: 'batch', text: ['NIGHT BATCH · DISBURSEMENTS', ' D-0611  CASH FLOAT  $40,000', '         TO: VM (VESPER MUTUAL NIGHT SAFE)', '         BY: COURIER C-14, 02:10', ' D-0612  TITLE TRANSFERS x9, SEE VACANT.LST'] },
      'STOPS.TXT': { text: ['COURIER STOP CODES', ' VM    VESPER MUTUAL NIGHT SAFE', ' DEP   CROWN DEPOT', ' CH    CIVIC HALL COUNTER', ' FX7   FREIGHT EXCH BAY 7 (UNSTAFFED NIGHTS)'] },
      'VACANT.LST': { flag: 'seen', text: ['VACANT POSSESSION · ACCRUED', ' ...', ' OKAFOR B     TENANCY CLOSED 02 SEP 1989  ARREARS', ' PRICE M T    TENANCY CLOSED 30 SEP 1989  ARREARS',
        ' VENN E J     TENANCY CLOSED 14 OCT 1989  DECEASED', '              UNIT RELEASED TO CROWN TITLE 16 OCT 1989', ' WHITLOCK A   TENANCY CLOSED 16 OCT 1989  DECEASED', ' ...', ' 212 UNITS RELEASED WEEK OF 16 OCT 1989'] },
    },
    actions: {
      ROUTE: (arg, flags) => !flags.includes('batch') ? { say: ['NO OPEN DISBURSEMENT SELECTED. READ BATCH.TXT.'] }
        : /^C-?14\s+FX-?7$/.test(arg) ? { say: ['C-14 REROUTED: FX7, 02:10.', 'DRIVER PAGED.'], flags: ['routed'] }
        : /^C-?14\s/.test(arg) ? { say: ['STOP IS STAFFED. REROUTE REQUIRES SUPERVISOR.'] } : { say: ['UNKNOWN COURIER OR STOP.'] },
      PRINT: arg => arg === 'VACANT.LST' ? { say: ['SPOOLING PAGE 4 TO LOCAL DEVICE...', 'DONE.'], flags: ['printed', 'seen'] } : { say: ['NOTHING TO PRINT.'] },
    },
  },
  // 8 · The File
  dispatch: {
    number: '555-0199', user: 'RUNNER7', pass: 'ELI', prompt: 'MDA> ', trace: 1 / 80, need: ['read', 'source'],
    boot: ['MUNICIPAL DISPATCH ARCHIVE · PUBLIC CATALOGUE', 'THIS SET ALSO REACHES THE SHARED INDEX. DIAL OUT.', ''],
    banner: ['VPD / CONTRACT SECURITY SHARED INDEX', 'DISPATCH STAFF LOGINS ACCEPTED (LEGACY).'],
    welcome: ['RUNNER7 · VENN M · LAST LOGIN 14 OCT 1989 23:52', 'YOU HAVE 1 UNREAD FILE NAMING YOU. TYPE HELP.'],
    help: ['DIR · READ <FILE> · ERASE <ENTRY 1-7> (ONE EDIT PER SESSION) · BYE'],
    notes: ['Index line: 555-0199.', 'Your runner login, 1989: RUNNER7.', 'You were nineteen. The password was your brother’s name.'],
    files: {
      'CREW.FIL': { flag: 'read', text: crewFile },
      'SOURCE.FIL': { flag: 'source', text: sourceFile },
      'VENN.FIL': { text: ['VENN, MARA · RUNNER 7 · MUNICIPAL DISPATCH 1988-89', 'SIGNED OUT RADIO CAR 14 OCT 1989 23:52.', 'DID NOT REPORT 15 OCT. NEXT OF KIN VENN E J: DECEASED 14 OCT.', 'NO FURTHER ENTRIES UNTIL FILE 0611.'] },
    },
    actions: {
      ERASE: (arg, flags, ledger) => {
        const n = Number(arg);
        if (flags.includes('erased')) return { say: ['ONE EDIT PER SESSION.'] };
        if (!flags.includes('read')) return { say: ['READ CREW.FIL FIRST.'] };
        if (!Number.isInteger(n) || n < 1 || n > 7) return { say: ['ENTRY 1-7.'] };
        ledger.erased = n;
        return { say: [`ENTRY ${n} REMOVED. EDIT LOGGED TO RUNNER7.`], flags: ['erased'] };
      },
    },
  },
  // 10 · Slack Water
  vault: {
    number: '555-0142', user: 'DUNN', pass: 'BRINE', prompt: 'TD> ', trace: 1 / 60, need: ['posted'],
    boot: ['VESPER TELECOM ACOUSTIC SET · 2400 BAUD', 'LINE READY.', ''],
    banner: ['CROWN TITLE & TRUST · TITLEDESK NIGHT SERVICE', 'FOUNDERS’ EVE: SKELETON STAFF. ALL SESSIONS LOGGED.'],
    welcome: ['WELCOME MR DUNN.', 'VAULT GALLERY WATCH: 1 GUARD, POSTED. TYPE HELP.'],
    help: ['DIR · READ <FILE> · POST <GUARD> <STOP> · BYE'],
    notes: ['Same line as the Night Batch: 555-0142.', 'SOURCE.FIL was signed by its handler: DUNN.', 'His note said where he finishes people: the BRINE slip.'],
    files: {
      'WATCH.TXT': { flag: 'watch', text: ['VAULT GALLERY WATCH · FOUNDERS’ EVE', ' G-2  GALLERY DOOR, 22:00-06:00', ' RELIEF: NONE (SKELETON STAFF)', ' SLUICE: AUTO AT HIGH WATER 04:40'] },
      'STOPS.TXT': { text: ['POSTING CODES', ' GAL   VAULT GALLERY', ' DEP   CROWN DEPOT', ' FND   FOUNDERS’ STAND, CROWD DUTY'] },
    },
    actions: {
      POST: (arg, flags) => !flags.includes('watch') ? { say: ['READ WATCH.TXT.'] }
        : /^G-?2\s+(FND|DEP)$/.test(arg) ? { say: ['G-2 REPOSTED. GALLERY UNATTENDED UNTIL 06:00.'], flags: ['posted'] } : { say: ['UNKNOWN GUARD OR CODE.'] },
    },
  },
};

/** The storm main under South Ferry. 'S' the outfall, 'G' a grate, 'B' Crown's strongbox. */
export const OUTFALL_MAP: readonly string[] = [
  '###########',
  '#B..G....##',
  '###.####.##',
  '#...#..#.##',
  '#.###.##..#',
  '#.#...###.#',
  '#.#.#####.#',
  '#...G.....#',
  '#####S#####',
];
/** Crown Title's service conduit. Tighter, with less time. */
export const CONDUIT_MAP: readonly string[] = [
  '#############',
  '#..G...#...B#',
  '#.####.#.####',
  '#.#..#.#....#',
  '#.#.##.####.#',
  '#.#....#..G.#',
  '#.######.##.#',
  '#........#..#',
  '####S########',
];

export const money = (n: number) => '$' + Math.round(n).toLocaleString('en-US');
