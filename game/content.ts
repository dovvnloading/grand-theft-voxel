/**
 * LOW WATER — P00: The Wrong Car.
 * Runtime text for the first playable. Campaign facts follow the repository's
 * v0.3 narrative bible; new lines are original implementation text.
 */

export type MissionBeatId = 'delivery' | 'collect' | 'escape' | 'return' | 'complete';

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
  delivery: {
    eyebrow: 'P00 / THE WRONG CAR',
    title: 'One last delivery',
    description: 'Bring the ordinary repo car back to Rook & Venn. Park in the marked delivery bay.',
    dialogue: [
      { speaker: 'DENNY', text: 'Last delivery. Bring the little car home before they cut our lights.' },
      { speaker: 'MARA', text: 'You paying the bill or making an atmosphere?' },
      { speaker: 'DENNY', text: 'Depends what they offer for the atmosphere.' },
    ],
    hint: 'W / S accelerate and brake · A / D steer · SPACE handbrake',
  },
  collect: {
    eyebrow: 'P00 / FINAL REPO TICKET',
    title: 'Take the Crown sedan',
    description: 'One more job. Find the Crown fleet sedan outside Saint Electric in Blackglass.',
    dialogue: [
      { speaker: 'DENNY', text: 'Eighty dollars. Most of it even belongs to us.' },
      { speaker: 'MARA', text: 'Put it against the electricity. I like seeing what I hit.' },
      { speaker: 'DENNY', text: 'One more. Crown fleet sedan. Blackglass. Ticket is on your pager.' },
    ],
    hint: 'Stop beside the marked sedan. E exits your car; E again enters the nearest vehicle.',
  },
  escape: {
    eyebrow: 'P00 / TICKET CANCELED',
    title: 'Lose the tail',
    description: 'The ticket was canceled. So was your quiet night. Break contact and let the search clear.',
    dialogue: [
      { speaker: 'PAGER / DENNY', text: 'NOT THAT FUCKING CAR.' },
      { speaker: 'DENNY', text: 'Mara. The ticket just got pulled. Get out of there.' },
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
      { speaker: 'MARA', text: 'Satchel in the back. Edwin Lark.' },
      { speaker: 'DENNY', text: 'That on the ticket?' },
      { speaker: 'MARA', text: 'Red book. Names. Figures. And a cassette.' },
      { speaker: 'CASSETTE / UNKNOWN WOMAN', text: 'Edwin, pick up. Please. Call me back.' },
      { speaker: 'DENNY', text: 'So what is it?' },
      { speaker: 'MARA', text: "Something somebody can't afford to lose." },
    ],
    hint: 'The city is yours to explore. Collect the marked recovery vehicle and bring it back to the yard.',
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
export const EVENT_DIALOGUE: Readonly<Record<string, readonly DialogueLine[]>> = {
  pursuit_searching: [
    { speaker: 'DENNY', text: "Don't bring that noise back here." },
    { speaker: 'MARA', text: 'Working on it.' },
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

/** Spoiler-safe journal recaps also describe what a restored save represents. */
export const CHECKPOINT_LOG: Record<MissionBeatId, string> = {
  delivery: 'Mara Venn is finishing an ordinary repossession shift in Breakwater. Return the car to Rook & Venn.',
  collect: 'The first car is delivered. Denny has sent one last ordinary repo ticket: a Crown fleet sedan in Blackglass.',
  escape: 'The Crown ticket was canceled after Mara took the sedan. A low-tier pursuit is underway. Denny does not know why the car matters.',
  return: 'Mara has cleared the pursuit. The next step is to bring the Crown sedan back to the garage.',
  complete: 'P00 complete. Mara owns Edwin Lark’s satchel, the Red Book (E1), and a callback cassette from an unidentified woman. The ledger’s meaning, the woman’s identity, and Lark’s whereabouts are not yet known to Mara.',
};

export const REPEATABLE_CONTRACT = {
  id: 'REPO-01',
  eyebrow: 'ROOK & VENN / RECOVERY CONTRACT',
  title: 'Night work',
  description: 'Recover the marked vehicle and return it to the yard. The yard pays $175 for a completed recovery.',
  hint: 'Recovery contracts are optional. Follow Tess’s story job after P00; freight work opens after Harbor Rate.',
} as const;
