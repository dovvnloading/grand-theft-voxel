import type { RareDefinition } from './rare-types';

/** Optional personal stories. These IDs belong to the rare-event ledger,
 * not the numbered main campaign. The director owns their midgame gate. */
export type AmbitionId = 'M14' | 'K13';
export const isAmbition = (id: string): id is AmbitionId => id === 'M14' || id === 'K13';

export const AMBITIONS: readonly RareDefinition[] = [
  {
    id: 'K13', owner: 'kian', region: 'city', title: 'A Voice for Radio',
    location: 'Vesper Community Radio · recording entrance',
    at: { x: 51, z: -492 }, radius: 54, episodes: 3, accent: 0x829ed4,
    contact: 'Lena · voice casting',
    cue: 'Lena: Heard you on dispatch. Come by Vesper Radio.',
    invitation: 'Try the microphone by the recording table. Just one line.',
    directions: 'Meet Lena outside Vesper Community Radio. The first read is just a tryout.',
  },
  {
    id: 'M14', owner: 'mara', region: 'city', title: 'One Good Room',
    location: 'Saint Electric · stage entrance',
    at: { x: 40, z: -8 }, radius: 54, episodes: 3, accent: 0xbd8db1,
    contact: 'Nia · singer',
    cue: 'Nia: Come to Saint Electric’s stage entrance. Bring that voice.',
    invitation: 'One song by the stage door. See how it feels.',
    directions: 'Meet Nia beside Saint Electric’s stage entrance. No audience for the first rehearsal.',
  },
];

/** Recording-ready scene keys, plus written pager callbacks. Until performances
 * are recorded, spoken scenes are timed captions. Directions: docs/54-ambitions.md. */
export const AMBITION_DIALOGUE: Readonly<Record<string, readonly { speaker: string; text: string }[]>> = {
  amb_k_offer: [
    { speaker: 'LENA', text: 'You ever read an ad?' },
    { speaker: 'KIAN', text: 'Out loud?' },
    { speaker: 'LENA', text: 'That is usually how it works.' },
  ],
  amb_k_audition: [
    { speaker: 'KIAN', text: 'Bellwether Hardware. Still here when the cheap one breaks.' },
    { speaker: 'LENA', text: 'Good. Come back for the paid session.' },
    { speaker: 'KIAN', text: 'My brother’s never going to believe this.' },
  ],
  amb_k_session: [
    { speaker: 'LENA', text: 'One local spot. Ready when you are.' },
    { speaker: 'KIAN', text: 'Yeah. Ready.' },
  ],
  amb_k_take: [
    { speaker: 'LENA', text: 'Don’t sell it. Tell them.' },
    { speaker: 'KIAN', text: 'Bellwether Hardware. Still here when the cheap one breaks.' },
    { speaker: 'LENA', text: 'That’s the one.' },
  ],
  amb_k_paid: [
    { speaker: 'LENA', text: 'One-twenty. They want you for the next spot.' },
    { speaker: 'KIAN', text: 'My brother wants a copy for the car.' },
    { speaker: 'LENA', text: 'Take him the good copy.' },
    { speaker: 'KIAN', text: 'Money for talking. He’s going to be fucking insufferable.' },
  ],
  amb_k_call: [
    { speaker: 'MOTHER / PHONE', text: 'Kian. Your brother’s dead.' },
    { speaker: 'KIAN', text: 'What happened?' },
    { speaker: 'MOTHER / PHONE', text: 'He killed himself. I’m so sorry.' },
    { speaker: 'KIAN', text: 'We just talked.' },
  ],
  amb_k_news: [
    { speaker: 'KIAN', text: 'My older brother’s dead. He killed himself.' },
    { speaker: 'MARA / PHONE', text: 'Where are you?' },
    { speaker: 'KIAN', text: 'Outside the studio. Stay on, will you?' },
    { speaker: 'MARA / PHONE', text: 'I’m here.' },
  ],
  amb_k_cancel: [
    { speaker: 'KIAN', text: 'I can’t do it. Book somebody else.' },
    { speaker: 'LENA', text: 'All right. I’ll call them.' },
    { speaker: 'KIAN', text: 'I just need to get home.' },
  ],
  amb_k_home: [
    { speaker: 'MARA / PHONE', text: 'You home?' },
    { speaker: 'KIAN', text: 'Yeah. His tape’s still in my pocket.' },
    { speaker: 'MARA / PHONE', text: 'I can stay on.' },
    { speaker: 'KIAN', text: 'Please.' },
  ],
  amb_k_memory: [
    { speaker: 'KIAN', text: 'He never heard the good take.' },
  ],
  amb_m_offer: [
    { speaker: 'NIA', text: 'Sing that again.' },
    { speaker: 'MARA', text: 'Thought nobody was listening.' },
    { speaker: 'NIA', text: 'Just us this time. Go on.' },
  ],
  amb_m_rehearsal: [
    { speaker: 'MARA', text: 'If the tide comes in, leave the porch light on.' },
    { speaker: 'NIA', text: 'Again. Same way.' },
    { speaker: 'MARA', text: 'That was the good one.' },
    { speaker: 'NIA', text: 'I know.' },
  ],
  amb_m_session: [
    { speaker: 'NIA', text: 'They’re here for the headliner. You’ve got one song.' },
    { speaker: 'MARA', text: 'One’s enough.' },
  ],
  amb_m_song: [
    { speaker: 'MARA', text: 'If the tide comes in, leave the porch light on.' },
    { speaker: 'MARA', text: 'There’s a long road left, but I know my way home.' },
  ],
  amb_m_paid: [
    { speaker: 'NIA', text: 'Seventy. They want you to open the next show.' },
    { speaker: 'MARA', text: 'They asked for me?' },
    { speaker: 'NIA', text: 'Put your name down.' },
    { speaker: 'MARA', text: 'Mara Venn. Both names.' },
  ],
  amb_m_call: [
    { speaker: 'FATHER / PHONE', text: 'Mara? It’s your father.' },
    { speaker: 'MARA', text: 'You’ve never called me.' },
    { speaker: 'FATHER / PHONE', text: 'Saw your name. Thought you might be doing all right.' },
    { speaker: 'MARA', text: 'You heard me sing?' },
    { speaker: 'FATHER / PHONE', text: 'I need money.' },
  ],
  amb_m_stage: [
    { speaker: 'NIA', text: 'We can cut it to one song.' },
    { speaker: 'MARA', text: 'I can’t find the first word.' },
    { speaker: 'NIA', text: 'Come over here.' },
  ],
  amb_m_cancel: [
    { speaker: 'NIA', text: 'They’ve booked someone else.' },
    { speaker: 'MARA', text: 'They should.' },
    { speaker: 'NIA', text: 'Keep the set list.' },
  ],
  amb_m_home: [
    { speaker: 'KIAN / PHONE', text: 'Want some company?' },
    { speaker: 'MARA', text: 'Just stay on a minute.' },
    { speaker: 'KIAN / PHONE', text: 'Yeah.' },
  ],
  amb_m_memory: [
    { speaker: 'MARA', text: 'I used my real name. That was new.' },
  ],
  // Written appointment messages. These do not need voice recordings.
  amb_k_callback_session: [
    { speaker: 'LENA / PAGER', text: 'Paid session’s ready at Vesper Radio. Bring your normal voice.' },
  ],
  amb_k_callback_next: [
    { speaker: 'LENA / PAGER', text: 'Next spot’s booked. Vesper Radio when you’re ready.' },
  ],
  amb_m_callback_session: [
    { speaker: 'NIA / PAGER', text: 'Your opening slot’s ready. Saint Electric, stage entrance.' },
  ],
  amb_m_callback_next: [
    { speaker: 'NIA / PAGER', text: 'They want you back. Saint Electric when you’re ready.' },
  ],
};
