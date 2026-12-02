/** M05's place, people, timing and original dialogue. Logic lives in core/mission05.ts. */
import type { DialogueLine } from './content';
import { SCENE_TIMES } from './prologue-cues';

export const M05_MISSION = {
  id: 'M05', title: 'Courtesy Call', contact: 'LEONARD MARR',
  summary: 'Captain Marr wants the book back. Hear his offer, refuse it, and get away from the men he brought.',
} as const;

/** The meeting happens under the unfinished flyover that crosses the Dispatch Archive's front lot (archive-overpass.ts). */
export const M05_SITE = {
  /** Marr's unmarked sedan idles at the deck's edge with the heater running and his door open. */
  car: { x: -366, z: -421.5 },
  carHeading: -Math.PI / 2,
  /** Two of his men wait in the shadow of the pillars on either side of him. An attentive player sees them first. */
  officers: [{ x: -353.6, z: -423.3 }, { x: -380.9, z: -423.3 }],
  /** He leaves calmly by the street grid; the car is removed once it is out of the scene. */
  exit: { x: -160, z: -480 },
  labels: { meet: 'MARR · DISPATCH ARCHIVE', talk: 'MARR · UNMARKED SEDAN', escape: 'ANY VEHICLE', pursuit: 'BLUE ROOM PURSUIT', denny: 'DENNY · DISPATCH DESK' },
} as const;

export const MARR_CAR = 'm05-marr';
export const MARR_MODEL = 'detective-unmarked';
export const OFFICER_IDS = ['m05-officer-1', 'm05-officer-2'] as const;

export const COURTESY_RULES = {
  /** The page waits until Mara has left Bell Auto and is nowhere near the archive. */
  pageFromBell: 130, pageFromSite: 140,
  talkRange: 3.6, walkAway: 10,
  /** While Marr talks his men drift in behind her: an attentive player sees the box closing. */
  driftSpeed: 1.3, flankBehind: 2.6, flankSide: 3.4,
  officerHealth: 60, officerSpeed: 5.4,
  /** A telegraphed reach: dodge out of it or strike to break it. */
  reachStart: 1.9, reach: 2.3, windup: .7, grabCooldown: 1.15, grabsToTake: 3, grabDamage: 4,
  /** Any car ends the seizure; on foot she must outrun both men. */
  escapeFromSite: 34, escapeFromOfficers: 24,
  unmarkedTier: 2,
} as const;

const offerTimes = (SCENE_TIMES as Readonly<Record<string, readonly number[]>>).m05_offer;
/** The trap springs once "Okay, kid." has landed. Captions alone run about as long. */
export const OFFER_SECONDS = (offerTimes?.at(-1) ?? 30) + .4;
/** Denny's desk stays his until the pistol scene has played out. */
export const DENNY_SECONDS = (SCENE_TIMES as Readonly<Record<string, readonly number[]>>).m05_denny?.at(-1) ?? 22;
/** "Here." Denny puts his father's pistol in her hand on his fifth line. */
export const DENNY_HANDOFF_SECONDS = (SCENE_TIMES as Readonly<Record<string, readonly number[]>>).m05_denny?.[4] ?? 10.35;
export const NO_GUN_TEXT = 'No gun yet. Strike or dodge when they reach for you.';
export const SIDEARM_TEXT = 'Denny’s father’s pistol. Loaded, with a full box behind it.';

export const M05_DIALOGUE: Readonly<Record<string, readonly DialogueLine[]>> = {
  m05_paged: [
    { speaker: 'PAGER', text: 'KID. DISPATCH ARCHIVE, FRONT LOT. COFFEE’S ON ME. — L.M.' },
    { speaker: 'MARA', text: 'Leonard Marr. He doesn’t page anybody twice.' },
  ],
  m05_offer: [
    { speaker: 'MARR', text: 'There she is. You still got the dispatch jacket, kid? Blue suited you.' },
    { speaker: 'MARA', text: 'I burned it.' },
    { speaker: 'MARR', text: 'Shame. Here’s my offer. The book comes back to me tonight. The sedan never happened, and your partner’s debts get lost in a filing cabinet.' },
    { speaker: 'MARA', text: 'What book?' },
    { speaker: 'MARR', text: 'Kid. I trained you better than that.' },
    { speaker: 'MARA', text: 'You did. That’s why the answer’s no.' },
    { speaker: 'MARR', text: 'You used to be a good girl.' },
    { speaker: 'MARA', text: 'I used to be twenty-two.' },
    { speaker: 'MARR', text: 'Okay, kid.' },
  ],
  m05_seize: [
    { speaker: 'MARR', text: 'Easy. I want her able to talk.' },
    { speaker: 'OFFICER', text: 'Hands on the car, Venn.' },
  ],
  m05_dispatch: [
    { speaker: 'MARR / DISPATCH', text: 'All units, Municipal Core. Mara Venn, wanted for questioning. Box her in.' },
    { speaker: 'MARR / DISPATCH', text: 'And nobody fires. She’s no use to me in a bag.' },
  ],
  m05_clear: [
    { speaker: 'MARR / DISPATCH', text: 'All units, stand down.' },
    { speaker: 'MARR / DISPATCH', text: 'We’ll talk again, kid.' },
  ],
  m05_denny: [
    { speaker: 'DENNY', text: 'You’re late. You’re never late.' },
    { speaker: 'MARA', text: 'Marr wanted a word.' },
    { speaker: 'DENNY', text: 'Fuck. What did he want?' },
    { speaker: 'MARA', text: 'The book. And me, apparently.' },
    { speaker: 'DENNY', text: 'Here. It was my old man’s. He cleaned it every Sunday and never fired it once.' },
    { speaker: 'MARA', text: 'Then what was it for?' },
    { speaker: 'DENNY', text: 'So he could sleep. Take it. I’m not sleeping either.' },
  ],
};
