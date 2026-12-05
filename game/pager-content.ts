import { CITY_LANDMARKS } from './city-content';
import type { PagerCallLine, PagerLead, PagerPlace, PagerPriority } from './pager-types';

/**
 * Pacing and offer terms. These are the implementation’s starting values, kept in one
 * place so the owner can tune them; none of them was set by the owner.
 * Times are seconds. "Quiet" seconds only pass while no mission, chase or activity is running.
 */
export const PAGER_TUNING = Object.freeze({
  /** First sandbox page after the prologue, on the quiet clock. */
  firstPage: [150, 240] as const,
  /** Between sandbox pages, on the quiet clock. */
  interval: [240, 420] as const,
  /** No new sandbox page while this many are still open on the device: no backlog. */
  openLimit: 4,
  /** Device memory per lead, like the hardware’s message slots. */
  memory: 20,
  /** One city hour is 120 seconds of play time. */
  cityHour: 120,
  /** A meeting window, and the delay before a missed meeting is offered again. */
  meetWindow: 360,
  meetRetryDelay: 120,
  /** Unanswered business and workshop offers, and accepted holds, last one city day. */
  offerWindow: 2880,
  /** Rampage directions add this much time to the contract once the call is made. */
  fixerExtension: 300,
  /** The contract must have this long left to be worth a page. */
  fixerMinimumLeft: 150,
  /** Pages are not sent about places the lead is already standing beside. */
  nearbyRadius: 150,
  /** Workshop offer discount, applied at the Bell Auto counter. */
  workshopDiscount: .3,
  /** A regular’s envelope, as a share of the next open shift’s payout. */
  regularTipShare: .2,
  regularTipMinimum: 10,
  /** A rescued resident’s thank-you, by what Mara saved. */
  favorGift: { mugging: 60, carjacking: 120 } as Readonly<Record<'mugging' | 'carjacking', number>>,
  /** Per-source cooldowns after a page, on the quiet clock. */
  cooldown: {
    dispatch: 600, business: 900, workshop: 1500, favor: 1200, fixer: 600,
    personal: [1080, 1800] as const, acquaintance: 2400, ambient: 1500, retry: 1800,
  },
  /** Relative odds when several sources have something to say. */
  weight: { dispatch: 3, business: 3, workshop: 2, favor: 3, fixer: 2, personal: 2, rare: 4, acquaintance: 1, ambient: 1 },
});

/** Pager text is capitals in short lines, like the period hardware. */
export const PAGER_LINE = 22;

export interface PagerContact { id: string; sender: string; phone: string; owner?: PagerLead }

/** The 555-0100 to 555-0199 block is reserved for fiction. */
export const PAGER_ROSTER: Readonly<Record<string, PagerContact>> = Object.freeze({
  denny: { id: 'denny', sender: 'DENNY', phone: '555-0148' },
  tess: { id: 'tess', sender: 'TESS', phone: '555-0162' },
  taxi: { id: 'taxi', sender: 'MINA · CROSS TOWN', phone: '555-0115' },
  medical: { id: 'medical', sender: 'LEN · BEACON', phone: '555-0127' },
  recovery: { id: 'recovery', sender: 'JO · PATCHWORK', phone: '555-0136' },
  courier: { id: 'courier', sender: 'ADA · HARBOR PARCEL', phone: '555-0191' },
  fixer: { id: 'fixer', sender: 'NO NAME', phone: '555-0199' },
  kian: { id: 'kian', sender: 'KIAN', phone: '555-0173', owner: 'kian' },
  mara: { id: 'mara', sender: 'MARA', phone: '555-0184', owner: 'mara' },
  augie: { id: 'augie', sender: 'AUGIE', phone: '555-0157' },
  t: { id: 't', sender: 'T', phone: '555-0110' },
  marr: { id: 'marr', sender: 'L.M.', phone: '555-0133' },
  roz: { id: 'roz', sender: 'ROZ', phone: '555-0122' },
});

const RESERVED = new Set(Object.values(PAGER_ROSTER).map(contact => contact.phone));
const POOL = Array.from({ length: 100 }, (_, i) => `555-01${String(i).padStart(2, '0')}`).filter(phone => !RESERVED.has(phone));

/** A stable number for anyone outside the roster: residents, acquaintances and wrong numbers. */
export function pagerPhone(key: string): string {
  let hash = 2166136261;
  for (const char of key) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0;
  return POOL[hash % POOL.length];
}

export function pagerWrap(text: string, width = PAGER_LINE, limit = 8): string[] {
  const words = text.toUpperCase().replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const piece = word.length > width ? word.slice(0, width) : word;
    if (!line) line = piece;
    else if (line.length + 1 + piece.length <= width) line += ' ' + piece;
    else { lines.push(line); line = piece; }
  }
  if (line) lines.push(line);
  return lines.slice(0, limit);
}

const landmark = (id: string) => CITY_LANDMARKS.find(site => site.id === id)!;
const place = (id: string, label: string, radius = 11): PagerPlace => ({ ...landmark(id).position, label, radius });

/** Public places people choose for a meeting. The diner is the default. */
export const PAGER_PLACES = Object.freeze({
  diner: place('mercer-diner', 'MERCER DINER'),
  market: place('canal-market', 'CANAL ST MARKET'),
  memorial: place('long-night-memorial', 'LONG NIGHT MEMORIAL'),
  civic: place('civic-hall', 'CIVIC HALL STEPS'),
  sutter: place('sutter-court', 'SUTTER COURT'),
  arcade: place('blue-hour-arcade', 'BLUE HOUR ARCADE'),
});

export const pick = <T>(items: readonly T[], roll: number): T => items[Math.min(items.length - 1, Math.floor(roll * items.length))];
const phone = (speaker: string) => `${speaker.toUpperCase()} · PHONE`;
const line = (speaker: string, text: string): PagerCallLine => ({ speaker: phone(speaker), text });
const you = (lead: PagerLead, text: string): PagerCallLine => ({ speaker: lead.toUpperCase(), text });

export interface PagerPage { sender: string; phone: string; priority: PagerPriority; lines: string[]; alone?: boolean }

// ——— Denny and the dispatch desk ———————————————————————————————————————————

export function dispatchPage(clerk: string, variant: number): PagerPage {
  const denny = clerk === 'Denny';
  const contact = denny ? PAGER_ROSTER.denny : PAGER_ROSTER.tess;
  // The first slip uses the design mockup word for word.
  const bodies = denny
    ? [['CALL WHEN ALONE'], ['SLIP ON THE BENCH', 'CALL WHEN ALONE'], ['CAR TO BRING IN', 'PAYS TONIGHT', 'CALL ME']]
    : [['SLIP AT THE COUNTER', 'CALL WHEN ALONE'], ['RECOVERY JOB', 'PAYING. CALL']];
  return { sender: contact.sender, phone: contact.phone, priority: 'URGENT', lines: bodies[variant % bodies.length], alone: true };
}

export function dispatchCall(lead: PagerLead, clerk: string, office: string, model: string, district: string, variant: number): PagerCallLine[] {
  if (clerk !== 'Denny') return [
    line('Tess', `Bell Auto. Oh, it’s you. There’s a ${model} in ${district} with three missed payments behind it.`),
    line('Tess', `Slip’s on my counter. Same rate as Denny paid, and I don’t make you wait for it.`),
    you(lead, 'I’ll come by.'),
  ];
  return [
    line('Denny', pick([
      `Took you long enough. There’s a ${model} sitting in ${district}. Owner stopped paying in August.`,
      `It’s me. ${model}, parked in ${district} like it’s paid for. It isn’t.`,
      `You alone? Good. ${model} in ${district}. The bank wants it back before the weekend.`,
    ], (variant * .37) % 1)),
    line('Denny', `Slip’s on the bench at ${office}. Pays the usual.`),
    you(lead, 'And if the owner’s home?'),
    line('Denny', pick([
      'Then you smile and keep walking. Nobody needs to hear about it.',
      'Then you were never there. Bring it in clean.',
      'Then you come back tomorrow. I don’t pay for broken noses.',
    ], (variant * .61) % 1)),
  ];
}

// ——— Owned businesses: regulars asking for Mara by name ——————————————————————

export type RegularBusiness = 'taxi' | 'medical' | 'recovery' | 'courier';

export function regularPage(business: RegularBusiness, regular: string, again: boolean, variant: number): PagerPage {
  const first = regular.split(' ')[0].toUpperCase();
  const bodies: Record<RegularBusiness, string[][]> = {
    taxi: [[again ? 'NEED A RIDE AGAIN' : 'NEED A RIDE SOON', 'ASKED MINA FOR YOU'], [`${first} HERE`, 'SAME DRIVER PLEASE']],
    medical: [['FOLLOW-UP VISIT', 'SAME CREW PLEASE'], [`${first} HERE`, 'THANK YOUR CREW']],
    recovery: [[again ? 'BROKE DOWN AGAIN' : 'CAR TROUBLE', 'JO GAVE ME YOUR NO.'], [`${first} HERE`, 'IT’S MAKING THE NOISE']],
    courier: [['PARCELS THIS WEEK', 'ASKING FOR YOU'], [`${first} HERE`, 'SAME COURIER PLEASE']],
  };
  return { sender: regular.toUpperCase(), phone: pagerPhone(`regular:${regular}`), priority: 'ROUTINE', lines: bodies[business][variant % 2] };
}

export function regularCall(lead: PagerLead, business: RegularBusiness, regular: string, contact: string, company: string, tip: number): PagerCallLine[] {
  const first = regular.split(' ')[0];
  const boss = contact.split(' ')[0];
  const opening: Record<RegularBusiness, string> = {
    taxi: `It’s ${first}. You drove me once and I’ve been ruined for other cabs ever since.`,
    medical: `It’s ${first}. You drove me home from the hospital. I wanted the same crew for the follow-up.`,
    recovery: `It’s ${first}. The car you got running is making the noise again. Jo says you’ll know the one.`,
    courier: `It’s ${first}. You’re the courier who doesn’t leave my parcels in the rain.`,
  };
  return [
    line(first, opening[business]),
    line(first, `I can’t book a person, only ${company}. So I left something with ${boss} for whoever takes the next open shift, and I asked for you.`),
    you(lead, 'What did you leave?'),
    line(first, `Enough to say thank you. About $${tip}. Don’t let ${boss} spend it on coffee.`),
  ];
}

// ——— Tess and Bell Auto ———————————————————————————————————————————————————

export function workshopPage(model: string, variant: number): PagerPage {
  const bodies = [`FOUND A CHEAP ENGINE PART FOR THE ${model}. HOLDING IT. CALL`, `CHEAP ENGINE PART. FITS YOUR ${model}. WON’T LAST. CALL BELL AUTO`];
  return { sender: PAGER_ROSTER.tess.sender, phone: PAGER_ROSTER.tess.phone, priority: 'ROUTINE', lines: pagerWrap(bodies[variant % bodies.length]) };
}

export function workshopCall(lead: PagerLead, part: string, model: string, price: number, full: number, until: string): PagerCallLine[] {
  return [
    line('Tess', `Bell Auto. Yeah, I paged. Guy towed in a write-off and the gearing in it is better than the car was.`),
    line('Tess', `${part}. It fits your ${model}. $${price} fitted, instead of $${full}.`),
    you(lead, 'What’s wrong with it?'),
    line('Tess', `Nothing. That’s what makes me nervous. I’ll hold it till ${until}. After that it goes on somebody else’s car.`),
  ];
}

// ——— People Mara helped on the street ————————————————————————————————————————

export function favorPage(name: string, deed: 'mugging' | 'carjacking', variant: number): PagerPage {
  const bodies = deed === 'mugging'
    ? [['STILL HAVE MY PAY', 'BECAUSE OF YOU', 'LET ME SAY THANKS'], ['YOU HELPED ME', 'THAT NIGHT. PLEASE', 'CALL. I OWE YOU']]
    : [['GOT MY CAR BACK', 'BECAUSE OF YOU', 'LET ME THANK YOU'], ['THE CAR. THAT NIGHT', 'I OWE YOU. CALL']];
  return { sender: name.toUpperCase(), phone: pagerPhone(`resident:${name}`), priority: 'PERSONAL', lines: bodies[variant % bodies.length] };
}

export function favorCall(lead: PagerLead, name: string, deed: 'mugging' | 'carjacking', where: string, until: string): PagerCallLine[] {
  const first = name.split(' ')[0];
  return [
    line(first, deed === 'mugging'
      ? `You don’t know my name. That night outside, with the envelope? That was me.`
      : `It’s ${first}. You stopped a man from driving off in my car, and I never said thank you.`),
    line(first, `I asked around until somebody gave me this number. Can I buy you a coffee? I’ll be at ${where} until ${until}.`),
    you(lead, 'You don’t owe me anything.'),
    line(first, 'Let me be the judge of that.'),
  ];
}

export function favorMeeting(lead: PagerLead, name: string, deed: 'mugging' | 'carjacking', gift: number): PagerCallLine[] {
  const first = name.split(' ')[0];
  return [
    { speaker: first.toUpperCase(), text: deed === 'mugging'
      ? `You came. I keep my pay in my shoe now. My sister thinks that’s funny.`
      : `You came. The car still smells like his cigarettes. I don’t care. It’s mine.` },
    { speaker: first.toUpperCase(), text: `It isn’t much. $${gift}. Take it before I lose my nerve.` },
    you(lead, 'Thank you.'),
    { speaker: first.toUpperCase(), text: 'No. Thank you. If you ever need anything, you have my number now.' },
  ];
}

export function acquaintancePage(name: string, variant: number): PagerPage {
  const bodies = [['COFFEE AT MERCER?', 'IF YOU HAVE TIME'], ['AT THE DINER LATER', 'COME SAY HELLO'], ['MISS YOUR FACE', 'MERCER DINER?']];
  return { sender: name.toUpperCase(), phone: pagerPhone(`resident:${name}`), priority: 'PERSONAL', lines: bodies[variant % bodies.length] };
}

export function acquaintanceCall(lead: PagerLead, name: string, until: string): PagerCallLine[] {
  const first = name.split(' ')[0];
  return [
    line(first, `Hi. It’s ${first}. No trouble, I promise. I just thought you might want a coffee with somebody who isn’t working.`),
    line(first, `I’m at Mercer Diner until ${until}. Booth by the window.`),
  ];
}

export function acquaintanceMeeting(lead: PagerLead, name: string, tip: string | null, variant: number): PagerCallLine[] {
  const speaker = name.split(' ')[0].toUpperCase();
  const talk = pick([
    ['They raised the coffee to sixty-five cents. Sixty-five. For this.', 'I told my landlord about you. He doesn’t believe me either.'],
    ['I started walking home the long way. The lit way. Because of you.', 'Do you ever sleep? You look like a person who doesn’t.'],
    ['My kid asked what you do. I said you find things people lost.', 'That’s close enough, isn’t it?'],
  ], (variant * .43) % 1);
  return [
    { speaker, text: talk[0] },
    { speaker, text: talk[1] },
    ...(tip ? [{ speaker, text: tip }] : []),
    you(lead, 'Thanks for the coffee.'),
  ];
}

// ——— Criminal contact ————————————————————————————————————————————————————

export function fixerPage(variant: number): PagerPage {
  const bodies = [['WORK TONIGHT', 'CASH ON COMPLETION', 'CALL WHEN ALONE'], ['HAVE SOMETHING', 'FOR YOU. CASH', 'CALL WHEN ALONE'], ['0800 2 CALL', 'ALONE']];
  return { sender: PAGER_ROSTER.fixer.sender, phone: PAGER_ROSTER.fixer.phone, priority: 'URGENT', lines: bodies[variant % bodies.length], alone: true };
}

export function fixerCall(lead: PagerLead, title: string, district: string, where: string): PagerCallLine[] {
  return [
    line('Voice', 'Don’t say your name. I know who picked up.'),
    line('Voice', `There’s work in ${district}. They call it “${title}”. Go and look at ${where}. You’ll understand.`),
    you(lead, 'Who is this?'),
    line('Voice', 'Somebody who pays on completion. It won’t wait long.'),
  ];
}

export function fixerDeadLine(): PagerCallLine[] {
  return [{ speaker: 'RECORDING', text: 'We’re sorry. The number you have reached is not in service. Please check the number and dial again.' }];
}

// ——— Mara and Kian ———————————————————————————————————————————————————————

export function personalPage(from: PagerLead, district: string, night: boolean, variant: number): PagerPage {
  const contact = PAGER_ROSTER[from];
  const where = district.toUpperCase();
  const bodies = from === 'kian'
    ? [[`IN ${where}`.slice(0, PAGER_LINE), 'CAR RUNS. YOU OK?', '-K'], [night ? 'STILL UP?' : 'ATE YET?', 'CALL IF YOU WANT', '-K'], ['NOTHING WRONG', 'JUST CALL ME', '-K']]
    : [[`IN ${where}`.slice(0, PAGER_LINE), 'ALL GOOD HERE', '-M'], [night ? 'DON’T WAIT UP' : 'EAT SOMETHING', 'CALL WHEN FREE', '-M'], ['NOTHING WRONG', 'CALL ME', '-M']];
  return { sender: contact.sender, phone: contact.phone, priority: 'PERSONAL', lines: bodies[variant % bodies.length] };
}

export function personalCall(lead: PagerLead, from: PagerLead, district: string, night: boolean, variant: number): PagerCallLine[] {
  const them = from === 'kian' ? 'Kian' : 'Mara';
  const kian = from === 'kian';
  const scripts: PagerCallLine[][] = kian ? [
    [line(them, `Hey. Nothing’s wrong. I just wanted to hear a voice that isn’t a dispatcher.`),
      you(lead, `Where are you?`),
      line(them, `${district}. ${night ? 'It’s quiet. Too quiet for this neighborhood.' : 'Somebody’s cooking something good and it isn’t me.'}`),
      line(them, 'Call me if you need a driver.')],
    [line(them, `You paged back. You never page back.`),
      you(lead, `You said nothing was wrong. That’s what people say when something is.`),
      line(them, `Not this time. I’m in ${district}. I ate. I’m fine. Go do your thing.`)],
    [line(them, night ? 'Couldn’t sleep. You?' : 'You eating today, or just drinking coffee at people?'),
      you(lead, 'Coffee counts.'),
      line(them, 'It doesn’t. I’ll be around. Page me.')],
  ] : [
    [line(them, `It’s me. I’m in ${district}. Everything’s fine.`),
      you(lead, 'You paged me to say everything’s fine?'),
      line(them, 'Somebody should say it once in a while.')],
    [line(them, night ? 'Go to bed, Kian.' : 'Did you eat?'),
      you(lead, night ? 'You first.' : 'Did you?'),
      line(them, 'That’s not an answer. I’ll see you later.')],
    [line(them, `Just checking you’re still breathing. Denny’s been a nightmare all day.`),
      you(lead, 'Still breathing.'),
      line(them, 'Good. Keep doing that.')],
  ];
  return scripts[variant % scripts.length];
}

// ——— Rare-event acquaintances ———————————————————————————————————————————————

export function rarePage(contact: string, location: string, variant: number): PagerPage {
  const name = contact.split(' · ')[0];
  const where = location.split(' · ')[0].toUpperCase();
  const bodies = [['ABOUT LAST TIME', 'CAN YOU COME BY?', where.slice(0, PAGER_LINE)], ['STILL THINKING ABOUT', 'WHAT HAPPENED', `${where}`.slice(0, PAGER_LINE)]];
  return { sender: name.toUpperCase().slice(0, PAGER_LINE), phone: pagerPhone(`rare:${contact}`), priority: 'PERSONAL', lines: bodies[variant % bodies.length] };
}

export function rareCall(contact: string, title: string, location: string, phase: string): PagerCallLine[] {
  const name = contact.split(' · ')[0];
  return [
    line(name, `It’s ${name}. About ${title.replace(/^The /, 'the ')}. I didn’t know who else to call.`),
    line(name, `Could you come back to ${location.split(' · ')[0]}? No rush. I’ll be around.`),
    ...(phase ? [{ speaker: 'PAGER NOTE', text: phase }] : []),
  ];
}

// ——— Pages that lead nowhere in particular ——————————————————————————————————

export interface AmbientPage { lines: string[]; sender: string; answer: 'person' | 'machine' | 'disconnected' | 'busy'; call: PagerCallLine[] }

export const AMBIENT_PAGES: readonly AmbientPage[] = Object.freeze([
  { lines: ['143'], sender: '', answer: 'person', call: [
    line('Stranger', 'Eddie? Eddie, did you get my—'),
    line('Stranger', 'Oh. Oh, you’re not Eddie. I’m so sorry. I must have the wrong pager. Have a good night.')] },
  { lines: ['CALL KVSR 1290', 'WIN CONCERT TIX'], sender: 'KVSR', answer: 'busy', call: [
    { speaker: 'LINE', text: 'The line is busy. Half the city is trying to win the same two tickets.' }] },
  { lines: ['YOUR TAPES ARE', 'OVERDUE', '-VIDEO VAULT'], sender: 'VIDEO VAULT', answer: 'machine', call: [
    line('Video Vault', 'You’ve reached Video Vault on Harbor Road. We’re open until two. Please rewind your tapes.')] },
  { lines: ['07734'], sender: '', answer: 'disconnected', call: fixerDeadLine() },
  { lines: ['MOM SAYS', 'CALL HOME'], sender: '', answer: 'person', call: [
    line('Woman', 'Sweetheart? Your father wants to know if—'),
    line('Woman', 'Oh. Oh dear. Wrong number. You sound like a nice person, though. Call your mother.')] },
  { lines: ['DINNER @ 8?'], sender: '', answer: 'machine', call: [
    { speaker: 'LINE', text: 'It rings out. Nobody answers, and there’s no machine.' }] },
  { lines: ['CAR WASH SPECIAL', '$4.99 TUESDAYS'], sender: 'SUDS-N-GO', answer: 'machine', call: [
    line('Suds-n-Go', 'Thank you for calling Suds-n-Go. Tuesday special, four ninety-nine. Wax is extra. Beep.')] },
]);

// ——— Device copy ——————————————————————————————————————————————————————————

export const PAGER_NOTES = Object.freeze({
  dispatchTaken: 'SLIP TAKEN',
  dispatchGone: 'SLIP CANCELLED',
  regularPaid: (tip: number) => `ENVELOPE · $${tip}`,
  regularLapsed: 'BOOKED ANOTHER CAB',
  holdFitted: 'FITTED AT BELL AUTO',
  holdLapsed: 'SOLD TO SOMEONE ELSE',
  favorMet: (gift: number) => `THANKED YOU · $${gift}`,
  met: 'MET UP',
  missedOnce: 'MISSED · ASKED AGAIN',
  missedTwice: 'MISSED · NO HARM DONE',
  fixerFound: 'CONTRACT FOUND',
  fixerGone: 'LINE WENT QUIET',
  rareArrived: 'WENT BACK',
  rareSettled: 'SETTLED',
  storyAnswered: 'ANSWERED',
  disconnected: 'NUMBER DISCONNECTED',
  called: 'CALLED BACK',
  noAnswer: 'NO ANSWER',
});

/**
 * What the lead thinks when a page lands: one line to themselves, no reply from anyone.
 * Keyed by contact first, then by source. Story pages carry their own scenes and get none.
 * Each line is recorded once per lead as `audio/pager/thoughts/<lead>-<key>-<n>.ogg`.
 */
export const PAGER_THOUGHTS: Readonly<Record<string, readonly string[]>> = Object.freeze({
  denny: ['Denny. Urgent means he wants something, or he owes somebody.', 'Denny again. Alone, he says. It’s always alone with him.'],
  tess: ['Tess found something. Tess always finds something.', 'If Tess is paging, an engine fell off a truck somewhere.'],
  kian: ['Kian. Of course it’s late.', 'Kian only pages when he can’t say it out loud.'],
  mara: ['Mara. She wouldn’t page this late for nothing.', 'Mara. Better call before she starts to worry.'],
  dispatch: ['A fare asking for me by name. Somebody remembered.', 'Work, if I want it. Money’s money.'],
  business: ['A regular. That’s how a business stays a business.', 'Same customer twice. Maybe I’m doing something right.'],
  workshop: ['Parts talk. Cheap parts talk louder.'],
  favor: ['I know that number. Somebody I pulled out of a bad night.', 'Didn’t expect anyone to remember. Nice when they do.'],
  fixer: ['No name. Nobody honest pages without a name.', 'That number again. Whatever it is, it isn’t clean.'],
  personal: ['Someone who knows this number. Not many do.', 'Somebody wants a minute of my night.'],
  acquaintance: ['Coffee at Mercer’s. I could use the company.', 'Someone wants to sit across a table. Been a while.'],
  rare: ['That again. Thought I’d left it behind.', 'Some things don’t let go of you.'],
  ambient: ['Wrong number. Somebody’s night is going worse than mine.', 'Nobody I know. Let it ring somewhere else.'],
});

/** The lead's thought for a page, with the ID of its recording. */
export function pagerThought(m: { id: number; lead: string; contact: string; source: string }): { id: string; text: string } | null {
  if (m.source === 'story') return null;
  const key = PAGER_THOUGHTS[m.contact] ? m.contact : m.source, lines = PAGER_THOUGHTS[key];
  if (!lines?.length) return null;
  const n = m.id % lines.length;
  return { id: `${m.lead}-${key}-${n}`, text: lines[n] };
}
