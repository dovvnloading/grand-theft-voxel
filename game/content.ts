/**
 * LOW WATER — P00: The Wrong Car.
 * Runtime text for the first playable. Campaign facts follow the repository's
 * v0.3 narrative bible; new lines are original implementation text.
 */

export const HARBOR_PHONE = { x: -70, z: 94 };
export const DENNY_DESK = { x: -54, z: 31 };
export const PROLOGUE_STAGES = ['offer', 'delivery', 'ticket', 'collect', 'escape', 'return', 'debrief', 'complete'] as const;
export type MissionBeatId = typeof PROLOGUE_STAGES[number];

export interface DialogueLine {
  speaker: string;
  text: string;
}

export interface MissionBeat {
  eyebrow: string;
  title: string;
  description: string;
  dialogue: readonly DialogueLine[];
  hint: string;
}

export const MISSION_BEATS: Record<MissionBeatId, MissionBeat> = {
  offer: {
    eyebrow: 'BREAKWATER / HARBOR MASTER', title: 'The harbor phone is ringing',
    description: 'A payphone rings across the pull-off. Step out and pick it up.',
    dialogue: [], hint: 'Stop the car and use the handset on foot.',
  },
  delivery: {
    eyebrow: 'P00 / THE WRONG CAR',
    title: 'One last delivery',
    description: 'Bring the ordinary repo car back to Rook & Venn. Park in the marked delivery bay.',
    dialogue: [
      { speaker: 'DENNY / PAYPHONE', text: 'Mara? You see that little yellow Aster across the street?' },
      { speaker: 'MARA', text: 'I’m looking at it.' },
      { speaker: 'DENNY', text: 'Bring it through the west gate. Eighty on the desk. I’d like to pay the light bill before I have to read it in the dark.' },
    ],
    hint: 'W / S accelerate and brake · A / D steer · SPACE handbrake',
  },
  ticket: {
    eyebrow: 'ROOK & VENN / DISPATCH', title: 'See Denny at the desk',
    description: 'The Aster is in. Denny has a second ticket at the garage workbench.',
    dialogue: [{ speaker: 'DENNY', text: 'There’s your eighty. Come here. I want another set of eyes on this ticket.' }],
    hint: 'Leave the car and take the carbon copy from Denny.',
  },
  collect: {
    eyebrow: 'P00 / FINAL REPO TICKET',
    title: 'Take the Crown sedan',
    description: 'Find the Crown fleet sedan at the Grand Palace loading court in Blackglass.',
    dialogue: [
      { speaker: 'DENNY', text: 'Crown Regent. Grand Palace loading court, Blackglass. Four-fifty on the carbon.' },
      { speaker: 'MARA', text: 'Customer didn’t sign the carbon.' },
      { speaker: 'DENNY', text: 'They never press hard enough. Take the Aster. I’ll keep the bay open.' },
    ],
    hint: 'Stop beside the marked sedan. E exits your car; E again enters the nearest vehicle.',
  },
  debrief: {
    eyebrow: 'ROOK & VENN / GARAGE', title: 'Open the satchel with Denny',
    description: 'The satchel is on the workbench. Open it with Denny.',
    dialogue: [{ speaker: 'DENNY', text: 'Get the bag under the light. Look at the name on that clasp.' }],
    hint: 'Approach the workbench on foot.',
  },
  escape: {
    eyebrow: 'P00 / TICKET CANCELED',
    title: 'Lose the tail',
    description: 'The ticket was canceled. So was your quiet night. Break contact and let the search clear.',
    dialogue: [
      { speaker: 'PAGER / DENNY', text: 'NOT THAT FUCKING CAR.' },
      { speaker: 'DENNY', text: 'Mara. The ticket just got pulled. Get out of there!' },
      { speaker: 'MARA', text: 'Bit late.' },
    ],
    hint: 'Make distance and break sight around buildings. The waterfront is a wider way home.',
  },
  return: {
    eyebrow: 'P00 / THE YARD IS CLEAR',
    title: 'Bring it home',
    description: 'Return to Rook & Venn. Get the Crown sedan into the delivery bay.',
    dialogue: [
      { speaker: 'DENNY', text: 'That you, or the entire city?' },
      { speaker: 'MARA', text: 'Just me now. Open the garage.' },
    ],
    hint: 'Follow the home marker and slow to a stop in the delivery bay.',
  },
  complete: {
    eyebrow: 'P00 / COMPLETE',
    title: 'The wrong car',
    description: 'A named satchel. A red ledger. A voice asking an empty line to answer. Vesper Bay owes somebody.',
    dialogue: [
      { speaker: 'MARA', text: 'Edwin Lark. Stamped right into the leather.' },
      { speaker: 'DENNY', text: 'That on the ticket?' },
      { speaker: 'MARA', text: 'Red book. Names. Payouts dated the night the levee broke. There’s a tape in here.' },
      { speaker: 'CASSETTE / UNKNOWN WOMAN', text: 'Edwin, pick up. Please. Call me back.' },
      { speaker: 'DENNY', text: 'So what is it?' },
      { speaker: 'MARA', text: "Something somebody can't afford to lose." },
    ],
    hint: 'Tess is at Bell Auto. Denny keeps extra dispatch slips at the workbench.',
  },
};

/** Ambient text belongs to P00's knowledge state, before Ada is identified. */
export const radioLines: readonly DialogueLine[] = [
  { speaker: 'BLUE HOUR 90.5', text: 'For the people who keep the lights on. And the people behind on the bill.' },
  { speaker: 'BLUE HOUR 90.5', text: 'Vesper Bay. Another long night pretending tomorrow starts at midnight.' },
  { speaker: 'BLUE HOUR 90.5', text: 'Rain through morning. Like we needed a forecast.' },
  { speaker: 'BLUE HOUR 90.5', text: 'If you are still working, this next one is yours. Everybody else can borrow it.' },
  { speaker: 'BLUE HOUR 90.5', text: 'The harbor never sleeps. It just changes shifts.' },
  { speaker: 'BLUE HOUR 90.5', text: 'Leave a light on. Somebody is still finding their way home.' },
];

/** Short reactive lines. Trigger once or behind an appropriate cooldown. */
import { HOME_CALL } from './safehouse';
export const EVENT_DIALOGUE: Readonly<Record<string, readonly DialogueLine[]>> = {
  home_call: HOME_CALL,
  pursuit_searching: [
    { speaker: 'DENNY', text: "Don't bring that noise back here." },
    { speaker: 'MARA', text: 'I’m working on it.' },
  ],
  target_wrecked: [
    { speaker: 'MARA', text: 'Satchel in the back. I’m taking it.' },
    { speaker: 'DENNY', text: 'Then move. The car’s done.' },
  ],
  checkpoint_recovered: [
    { speaker: 'PAGER', text: 'Checkpoint restored. Your cash and story items are safe.' },
  ],
  vehicle_repaired: [
    { speaker: 'DENNY', text: 'It is almost a car again. Try to keep it that way.' },
  ],
  courier_started: [
    { speaker: 'DENNY', text: 'Another recovery ticket. Bring it back in one piece.' },
    { speaker: 'MARA', text: 'How many pieces does it have now?' },
  ],
  courier_completed: [
    { speaker: 'DENNY', text: 'Money is on the bench. Minus the part we owe.' },
    { speaker: 'MARA', text: 'So, on the bench in spirit.' },
  ],
  freight_started: [
    { speaker: 'BREAKWATER RUNNER', text: 'Another local load. Rook & Venn’s taking this one. One-seventy-five when it gets there.' },
    { speaker: 'MARA', text: 'A job with the rate up front. I could get used to that.' },
  ],
  freight_completed: [
    { speaker: 'BREAKWATER RUNNER', text: 'Load received. Payment’s yours. We’ll keep your number on the board.' },
    { speaker: 'MARA', text: 'Put it somewhere Denny can’t charge rent.' },
  ],
};

export const REPEATABLE_CONTRACT = {
  id: 'REPO-01',
  eyebrow: 'ROOK & VENN / RECOVERY CONTRACT',
  title: 'Night work',
  description: 'Recover the marked vehicle and return it to the yard. The yard pays $175 for a completed recovery.',
  hint: 'Recovery contracts are optional. Follow Tess’s story job after P00; freight work opens after Harbor Rate.',
} as const;
