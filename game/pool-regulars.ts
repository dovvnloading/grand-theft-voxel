import type { GameState } from './core/types';
import type { StreetWardrobe } from './render/models';
import { activeProtagonist } from './protagonists';
import { worldClock } from './world-clock';
import { poolRecord, type NightlifeProgress } from './nightlife';
import type { PoolRegularId } from './pool-types';

/** How a regular plays. Aim error is the standard deviation of the stroke angle in radians. */
export interface PoolProfile {
  aim: number;
  power: number;
  spin: number;
  /** Weight on leaving a next shot, 0–1. */
  position: number;
  /** Plays a safety when no pot reaches this success estimate. Zero never plays safe. */
  safety: number;
  /** Preference for difficult, showy pots, 0–1. */
  flair: number;
  banks: boolean;
  /** Multiplier on the chosen speed. */
  powerBias: number;
  think: readonly [number, number];
  breakPower: number;
  /** Cue-ball offset from the centre line for the break, table metres. */
  breakOffset: number;
  /** Stroke variants evaluated per candidate, 1–9. */
  variants: number;
}

export type PoolLineKey = 'accept' | 'breakSelf' | 'potSelf' | 'missSelf' | 'foulSelf' | 'safetySelf' | 'potPlayer' | 'missPlayer'
  | 'foulPlayer' | 'winSelf' | 'loseSelf' | 'eightPlayer' | 'concede' | 'rematch';

export interface PoolRegular {
  id: PoolRegularId;
  name: string;
  /** Short line under the name on the Back Room panel. */
  role: string;
  /** Playing style in one sentence. */
  style: string;
  hours: readonly [number, number];
  /** 0 is a friendly rack. */
  stakes: readonly number[];
  defaultStake: number;
  look: { wardrobe: StreetWardrobe; color: number; skin: number };
  profile: PoolProfile;
  serious?: PoolProfile;
  lines: Record<PoolLineKey, readonly string[]>;
  seriousLines?: Partial<Record<PoolLineKey, readonly string[]>>;
}

export const POOL_REGULARS: readonly PoolRegular[] = [
  {
    id: 'clive', name: 'Clive Dunmore', role: '“The Wrist.” Self-appointed.',
    style: 'Goes for the hardest pot on the table, hits it too hard and never plays safe.',
    hours: [17, 1], stakes: [0, 10, 20], defaultStake: 20,
    look: { wardrobe: 'bomber', color: 0x7f3a33, skin: 0xd6aa89 },
    profile: { aim: .0165, power: .12, spin: .12, position: .12, safety: 0, flair: .85, banks: true, powerBias: 1.35, think: [1, 1.8], breakPower: 1, breakOffset: 0, variants: 2 },
    lines: {
      accept: ['Rack ’em. Mind the lean on this table. It favours me.', 'You break. I like to see what I’m dealing with.', 'Twenty says you’ll tell people about this.'],
      breakSelf: ['Stand back. The Wrist is breaking.', 'Watch the follow-through. That’s where the magic lives.'],
      potSelf: ['That’s the Foundry Lane Special. Write it down.', 'All wrist.', 'You don’t learn that. You’re born with it.', 'Textbook. My textbook.', 'Called it. In my head. Loudly.'],
      missSelf: ['Chalk’s damp.', 'This table’s got a lean. Everybody knows that.', 'Somebody breathed.', 'I was playing position. On a different ball.', 'That’s the harbour air in the cloth.'],
      foulSelf: ['That’s a foul? Since when?', 'I meant to give you that. Sportsmanship.', 'The cue ball’s got a mind of its own tonight.'],
      safetySelf: ['That was a safety. I invented the safety.'],
      potPlayer: ['Lucky. Very lucky. But lucky.', 'I taught somebody that shot once. Might have been you.', 'Fine. Fine. Good, even.'],
      missPlayer: ['Happens to everyone. Except me, mostly.', 'Want a tip? Wrist.', 'You were thinking about it. Don’t think. Wrist.'],
      foulPlayer: ['Ball in hand. Watch and learn.', 'I’ll take that, thank you.'],
      winSelf: ['And that’s why they call me The Wrist.', 'Put it on the league board, Sol. In pen.', 'Never in doubt. Mostly never.'],
      loseSelf: ['You got the good end of the table.', 'Best of three? Best of five? I’m only warming up.', 'I let you have that one. Morale.'],
      eightPlayer: ['Don’t choke. I’m saying that kindly.', 'Big moment. Bigger than you, maybe.'],
      concede: ['Wise. I’d have made it painful.'],
      rematch: ['Again? Good. I was about to find my rhythm.'],
    },
  },
  {
    id: 'irene', name: 'Irene Szabo', role: 'Plays for money. Only for money.',
    style: 'Loose, chatty and a little unlucky with the house cue. That changes.',
    hours: [21, 3], stakes: [25, 50, 100], defaultStake: 25,
    look: { wardrobe: 'suit', color: 0x2c2a33, skin: 0xc69a79 },
    profile: { aim: .0105, power: .07, spin: .08, position: .25, safety: 0, flair: .2, banks: false, powerBias: 1, think: [1.6, 2.4], breakPower: .82, breakOffset: .12, variants: 3 },
    serious: { aim: .0032, power: .035, spin: .04, position: 1, safety: .38, flair: 0, banks: true, powerBias: 1, think: [1.8, 3], breakPower: .96, breakOffset: .16, variants: 9 },
    lines: {
      accept: ['House cue’s fine. I’m only here for the company.', 'Twenty-five a rack keeps it friendly. Friendly enough.'],
      breakSelf: ['Here goes nothing. Well, twenty-five of something.'],
      potSelf: ['Well. That one went.', 'Even a stopped clock.', 'Oh, I’ll take it.'],
      missSelf: ['Oh, dear.', 'I’m out of practice.', 'That’s what I get for talking.', 'Ugh. House cue.'],
      foulSelf: ['My mistake. Your ball.', 'Clumsy. Go on.'],
      safetySelf: ['Was that clever? It felt clever.'],
      potPlayer: ['Nice.', 'You’ve done this before.', 'Mm. Pretty.'],
      missPlayer: ['Unlucky.', 'That’s a shame.', 'Close, though.'],
      foulPlayer: ['Ball in hand, I think.', 'I’ll put it somewhere nice.'],
      winSelf: ['Beginner’s luck. Mine, I mean.', 'Would you look at that.'],
      loseSelf: ['You’re better than you look. That’s a compliment.', 'Fair’s fair.'],
      eightPlayer: ['Breathe out before you hit it.'],
      concede: ['I’ll take that.'],
      rematch: ['Again? You’re a good sport.'],
    },
    seriousLines: {
      accept: ['There we are. Now we’re playing.', 'My own cue. You understand.'],
      breakSelf: ['Stand clear.'],
      potSelf: ['Next.', 'Position.', 'Mm.', 'Sol, another of those, please.'],
      missSelf: ['Hm.', 'That one owed me.'],
      foulSelf: ['Careless. Yours.'],
      safetySelf: ['Your shot.', 'Take your time.'],
      winSelf: ['Pleasure doing business.', 'Thank you for the game.'],
      loseSelf: ['Well played. Genuinely.', 'Take it. You earned it.'],
      eightPlayer: ['Don’t rush it now.'],
      concede: ['Sensible.'],
      rematch: ['Rack them.'],
    },
  },
  {
    id: 'teo', name: 'Teo Okafor', role: 'Night dispatcher, Vesper Freight Exchange.',
    style: 'Methodical. Plans two shots ahead and leaves you nothing when the pot isn’t there.',
    hours: [19.5, 2.5], stakes: [0, 10, 20], defaultStake: 10,
    look: { wardrobe: 'coat', color: 0x43506a, skin: 0x815b43 },
    profile: { aim: .0062, power: .05, spin: .06, position: .75, safety: .45, flair: 0, banks: false, powerBias: .95, think: [2.4, 3.8], breakPower: .88, breakOffset: .14, variants: 6 },
    lines: {
      accept: ['Every ball has a destination. Most of them don’t know it yet.', 'Ten a rack. I’m saving for a car that starts.', 'Right. Loading bay’s open.'],
      breakSelf: ['First drop of the night.'],
      potSelf: ['Delivered.', 'Signed for.', 'On schedule.', 'Right bay.'],
      missSelf: ['Wrong bay.', 'Held at the depot.', 'Return to sender.'],
      foulSelf: ['Damaged in transit. Your ball.', 'That one’s on me. Ball in hand.'],
      safetySelf: ['Holding that one at the dock.', 'Not tonight’s delivery.', 'Let’s see you route around that.'],
      potPlayer: ['Clean handoff.', 'That’s how a route should run.'],
      missPlayer: ['Delays happen.', 'Traffic.'],
      foulPlayer: ['Ball in hand. Sign here.'],
      winSelf: ['Manifest complete.', 'Everything where it was meant to go.'],
      loseSelf: ['You ran a tidy route.', 'I’ll tell the board I lost to somebody worth losing to.'],
      eightPlayer: ['Last drop of the night.'],
      concede: ['Noted on the manifest.'],
      rematch: ['One more load.'],
    },
  },
  {
    id: 'lou', name: 'Lou', role: 'Drives a union van, when he has one.',
    style: 'Plays for coffee and conversation. Tries the ambitious shot when the story needs it.',
    hours: [18, 23.5], stakes: [0, 5], defaultStake: 0,
    look: { wardrobe: 'coat', color: 0x8f6a4e, skin: 0xbe9978 },
    profile: { aim: .0088, power: .08, spin: .08, position: .35, safety: .2, flair: .35, banks: true, powerBias: 1.05, think: [1.4, 2.4], breakPower: .9, breakOffset: .05, variants: 3 },
    lines: {
      accept: ['Loser gets the coffees. Not good coffee.', 'Rack ’em. I’ll try to make it interesting.'],
      breakSelf: ['Here we go. Nobody stand behind me.'],
      potSelf: ['Look at that!', 'Even I’m surprised.', 'Somebody tell Sol.'],
      missSelf: ['Story of my life.', 'Not going anywhere. Table made that decision for me.', 'Finally, a shot I’m qualified for. Missed it anyway.'],
      foulSelf: ['Ball in hand. Don’t tell the union.', 'That’s a foul. I’m reporting myself.'],
      safetySelf: ['I’m told that was a safety.'],
      potPlayer: ['You drive like that too.', 'Clean.'],
      missPlayer: ['Happens.', 'Table’s got opinions tonight.'],
      foulPlayer: ['I’ll put it somewhere useful. Probably.'],
      winSelf: ['I won? Somebody write it on the board before Clive sees.', 'Coffee’s on you. Bad coffee.'],
      loseSelf: ['Fair’s fair. Coffee’s on me.', 'Good game. I’d shake your hand, but I’m holding a cue and a grudge.'],
      eightPlayer: ['Easy now.'],
      concede: ['No shame in it.'],
      rematch: ['Go on, then. One more.'],
    },
  },
];

export const poolRegular = (id: PoolRegularId | null | undefined): PoolRegular | undefined => POOL_REGULARS.find(regular => regular.id === id);

const inHours = (hours: readonly [number, number], hour: number) => hours[0] < hours[1] ? hour >= hours[0] && hour < hours[1] : hour >= hours[0] || hour < hours[1];
export const regularPresent = (regular: PoolRegular, time: number): boolean => inHours(regular.hours, worldClock(time).hour);
export function regularHours(regular: PoolRegular): string {
  const clock = (hour: number) => `${String(Math.floor(hour) % 24).padStart(2, '0')}:${String(Math.round(hour % 1 * 60)).padStart(2, '0')}`;
  return `${clock(regular.hours[0])}–${clock(regular.hours[1])}`;
}

/** Irene plays her real game once the player has seen her own cue. */
export const ireneSerious = (progress: NightlifeProgress): boolean => progress.pool.ireneSerious;
export function regularProfile(regular: PoolRegular, serious: boolean): PoolProfile {
  return serious && regular.serious ? regular.serious : regular.profile;
}
export function regularStakes(regular: PoolRegular, progress: NightlifeProgress): readonly number[] {
  return regular.id === 'irene' && progress.pool.ireneSerious ? [50, 100] : regular.stakes;
}
export function regularDefaultStake(regular: PoolRegular, progress: NightlifeProgress): number {
  return regular.id === 'irene' && progress.pool.ireneSerious ? 50 : regular.defaultStake;
}

/** What Lou remembers about the person in front of him. */
export function louMemory(s: GameState): string {
  const mara = activeProtagonist(s) === 'mara', c = s.campaign;
  if (!c.m02Complete) return mara
    ? 'Lou. I drive for the union when I’ve got a van. Tonight I’ve got a cue.'
    : 'Lou. I drive for the union when they give me a van. Pull up a stool.';
  if (!mara) return 'You’re with Mara, right? The one with the engine. Tell her the coffee offer stands. Not good coffee.';
  const vinceGone = s.story.stage !== 'm06_offer';
  const settled = s.rewardLedger.includes('m06_pay');
  const lane = settled && s.story.mercer === 'protected' ? ' You stood at the Cold Storage shutter with me, too. Pool’s the least I can do.'
    : settled && s.story.mercer === 'moved' ? ' You took the Palace job that night. I’m not saying anything. I’m just playing pool.' : '';
  if (c.partnerRescued || c.m02Choice === 'partner') return 'Mara. You left a bonus load on the quay to give me a seat. I’m still telling that story. Still telling it badly.'
    + (vinceGone ? ' Vince used to stand right where you are and call every shot wrong. I miss that.' : ' Rack ’em. I still owe you a coffee.') + lane;
  return 'You’re the driver who kept the load that night. Vince came and got me. Said you made the call he’d have made.'
    + (vinceGone ? ' He’d have liked watching you play.' : ' No hard feelings. Mostly.') + lane;
}

/** Lou's table talk follows the same memory as his greeting. Other lines come from his usual set. */
export function louTableLine(s: GameState, key: PoolLineKey): string | null {
  if (key !== 'accept' && key !== 'loseSelf' || !s.campaign.m02Complete) return null;
  if (activeProtagonist(s) !== 'mara') return key === 'accept' ? 'Loser buys the coffees. Tell Mara she’s next.' : 'Tell Mara you beat me. She’ll enjoy that.';
  const partner = s.campaign.partnerRescued || s.campaign.m02Choice === 'partner';
  if (key === 'accept') return partner ? 'Loser gets the coffees. I still owe you one from the quay.' : 'Loser gets the coffees. You can cover it. You kept the bonus.';
  return partner ? 'That’s two coffees I owe you now. I’m keeping count.' : 'Fair’s fair. Coffee’s on me, this time.';
}

/** Greeting on the Back Room panel; it also opens the first rack of a visit. */
export function regularGreeting(regular: PoolRegular, s: GameState): string {
  const record = poolRecord(s.nightlife, regular.id), returning = record.racks > 0;
  if (regular.id === 'lou') return louMemory(s);
  if (regular.id === 'irene') {
    if (s.nightlife.pool.ireneSerious) return 'You’ve seen the real cue now. No sense pretending. Fifty or a hundred?';
    return returning ? 'You came back. People usually do. Twenty-five?' : 'I don’t play for fun, sweetheart. Fun is free. Money on the rail or no game.';
  }
  if (regular.id === 'clive') return returning
    ? `Back for another lesson? The Wrist respects that.${record.won > record.racks / 2 ? ' You’ve been lucky. Statistically.' : ''}`
    : 'Clive Dunmore. They call me The Wrist. Well, I do, and it’s catching on.';
  const kitHome = s.story.fares >= 2 || s.story.first === 'kit' && s.story.fares >= 1;
  if (kitHome) return 'Kit’s back on the floor at the exchange. Says somebody got them home when it counted. Rack ’em.';
  return returning ? 'Back on the manifest. Rack ’em.'
    : 'Teo. I run the night board at the Freight Exchange. Swapped my early run to be here. Wrote “I owe you one” on the card, so now I owe somebody one.';
}

/** Irene's counter-offer once the loose rack is over. */
export const IRENE_OFFER = 'That was fun. Again? Let’s make it worth getting out of the chair: a hundred. I’ll use my own cue, if you don’t mind.';
