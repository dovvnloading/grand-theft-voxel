import type { RareDefinition } from './rare-types';

/** Optional personal stories. These IDs belong to the rare-event ledger,
 * not the numbered main campaign. The director owns their midgame gate. */
export type AmbitionId = 'M14' | 'K13';
export const isAmbition = (id: string): id is AmbitionId => id === 'M14' || id === 'K13';

export const AMBITIONS: readonly RareDefinition[] = [
  {
    id: 'K13', owner: 'kian', region: 'city', title: 'A Voice for Radio',
    location: 'Vesper Community Radio · portable booth',
    at: { x: 51, z: -492 }, radius: 54, episodes: 3, accent: 0x829ed4,
    contact: 'Corinne · voice casting',
    cue: 'Corinne: Roz gave me your number. Casting a radio spot. Call back.',
    invitation: 'Read for Corinne at Vesper Radio. A local advert, if the client likes it.',
    directions: 'Meet Corinne at the portable recording booth in Vesper Radio’s forecourt.',
  },
  {
    id: 'M14', owner: 'mara', region: 'city', title: 'Both Names',
    location: 'Saint Electric · courtyard set',
    at: { x: 46, z: -10.2 }, radius: 54, episodes: 3, accent: 0xbd8db1,
    contact: 'Nia · singer',
    cue: 'Nia: My courtyard opener quit. There’s seventy in it. Call me.',
    invitation: 'Try Nia’s courtyard microphone. The first rehearsal is just between you.',
    directions: 'Meet Nia at Saint Electric’s courtyard set beside the stage entrance.',
  },
];

/** Written pages. They are text on the pager, never spoken, and need no recording. */
export const AMBITION_LETTERS: Readonly<Record<string, { lead: 'mara' | 'kian'; sender: string; text: string }>> = {
  // Kian's brother exists before the story needs him: the freight set, the tape, the cup replay.
  ash_seed: { lead: 'kian', sender: 'ASH', text: "Roz says you're doing the dispatch voice on the freight set again. Mum wants a tape. Cup replay Sat." },
  ash_heard: { lead: 'kian', sender: 'ASH', text: "Heard your advert. You sound like a shop. Mum made everyone shut up. Side B still mine." },
  mum_service: { lead: 'kian', sender: 'MUM', text: "Service Thursday 11. Carol will drive you. Ash told everyone about your advert." },
  roz_cover: { lead: 'kian', sender: 'ROZ', text: "Shift's covered. Don't call in. Come by when you want to, not before." },
  kian_bill_both: { lead: 'mara', sender: 'KIAN', text: "Walked past Saint Electric. Your name's on the bill. Both of them." },
  kian_bill_first: { lead: 'mara', sender: 'KIAN', text: "Saint Electric bill just says MARA. Very mysterious. Still counts." },
};

/** Kian's read joins the car radio's station spots after the paid session. Captions only until recorded. */
export const AMBITION_RADIO = {
  take: { id: 'amb-k13-take', label: 'Bellwether Hardware · Kian’s read', text: 'Bellwether Hardware. Open Sunday, nine till one.' },
  recast: { id: 'amb-k13-recast', label: 'Bellwether Hardware · a new read', text: 'Bellwether Hardware. Open Sunday, nine till one.' },
} as const;

/** The courtyard bill outside Saint Electric, as the leads see it when they pass. */
export const AMBITION_BILL = {
  both: 'Tonight in the courtyard · MARA VENN, then the house band',
  first: 'Tonight in the courtyard · MARA, then the house band',
  regular: 'Tonight in the courtyard · DEE HOLLOWAY, then the house band',
} as const;

/** Recording-ready scene keys, including calls returned from the pager. Spoken
 * scenes use captions until recorded; the pager's written copy is separate.
 * Delivery and staging directions: docs/54-ambitions.md. */
export const AMBITION_DIALOGUE: Readonly<Record<string, readonly { speaker: string; text: string }[]>> = {
  amb_k_offer: [
    { speaker: 'CORINNE', text: 'You’re the voice on Roz’s freight set?' },
    { speaker: 'KIAN', text: 'Depends who’s complaining.' },
    { speaker: 'CORINNE', text: 'Nobody. I’m casting a local advert. Read this.' },
  ],
  amb_k_audition: [
    { speaker: 'KIAN', text: 'Bellwether Hardware. Open Sunday, nine till one.' },
    { speaker: 'CORINNE', text: 'Good. Client still has to pick it.' },
    { speaker: 'KIAN', text: 'I’ll tell Ash you said “brilliant.”' },
    { speaker: 'CORINNE', text: 'Who’s Ash?' },
    { speaker: 'KIAN', text: 'My big brother. Professionally unimpressed.' },
  ],
  amb_k_session: [
    { speaker: 'CORINNE', text: 'They picked your rough take.' },
    { speaker: 'KIAN', text: 'My normal voice?' },
    { speaker: 'CORINNE', text: 'That’s the one they remember.' },
    { speaker: 'CORINNE', text: 'Just tell them when the shop’s open.' },
  ],
  amb_k_take: [
    { speaker: 'KIAN', text: 'Bellwether Hardware. Open Sunday, nine till one.' },
    { speaker: 'CORINNE', text: 'Keep that.' },
  ],
  amb_k_brother: [
    { speaker: 'KIAN', text: 'They’re paying me. For an advert.' },
    { speaker: 'ASH / PHONE', text: 'Did they hear you first?' },
    { speaker: 'KIAN', text: 'Fuck off. I’m bringing you a tape.' },
    { speaker: 'ASH / PHONE', text: 'Leave side B. Cup replay’s on the radio.' },
    { speaker: 'KIAN', text: 'They’ll lose again.' },
    { speaker: 'ASH / PHONE', text: 'Then don’t tape over them till the whistle.' },
  ],
  amb_k_paid: [
    { speaker: 'CORINNE', text: 'One-twenty. They want you for the rest of the spots.' },
    { speaker: 'KIAN', text: 'Same money?' },
    { speaker: 'CORINNE', text: 'Same rate. Here’s your copy.' },
    { speaker: 'KIAN', text: 'One less Sunday on the fucking forks.' },
  ],
  amb_k_call: [
    { speaker: 'MOTHER / PHONE', text: 'Kian. Ash is dead.' },
    { speaker: 'KIAN', text: 'What happened?' },
    { speaker: 'MOTHER / PHONE', text: 'He killed himself. Your aunt’s here with me.' },
    { speaker: 'KIAN', text: 'We just talked.' },
  ],
  amb_k_news: [
    { speaker: 'KIAN', text: 'It’s Ash. Mum says he’s dead.' },
    { speaker: 'MARA / PHONE', text: 'Where are you?' },
    { speaker: 'KIAN', text: 'By the radio door. I’ve still got his tape.' },
    { speaker: 'MARA / PHONE', text: 'I’m here. You can stay on.' },
  ],
  amb_k_try_again: [
    { speaker: 'KIAN', text: 'Bellwether Hardware. Open—' },
    { speaker: 'CORINNE', text: 'We can stop.' },
    { speaker: 'KIAN', text: 'I know the line.' },
    { speaker: 'CORINNE', text: 'I know.' },
  ],
  amb_k_cancel: [
    { speaker: 'KIAN', text: 'Give the booking to someone else.' },
    { speaker: 'CORINNE', text: 'I can’t hold the rest of the spots.' },
    { speaker: 'KIAN', text: 'Then don’t. Just... don’t erase my first one.' },
  ],
  amb_k_home: [
    { speaker: 'MARA / PHONE', text: 'Want me to keep it?' },
    { speaker: 'KIAN', text: 'No. He asked me to leave side B.' },
    { speaker: 'MARA / PHONE', text: 'All right.' },
    { speaker: 'KIAN', text: 'It’s still blank.' },
  ],
  amb_k_entrust: [
    { speaker: 'KIAN', text: 'Can you keep the tape a while?' },
    { speaker: 'MARA / PHONE', text: 'Leave it on my table.' },
    { speaker: 'KIAN', text: 'Don’t record over it.' },
  ],
  amb_k_memory: [
    { speaker: 'KIAN', text: 'Side B. Still waiting for that match.' },
  ],
  amb_k_memory_entrusted: [
    { speaker: 'KIAN', text: 'She left the other side blank.' },
  ],
  amb_m_offer: [
    { speaker: 'NIA', text: 'The courtyard opener quit. Seventy if this works.' },
    { speaker: 'MARA', text: 'I drive people to these things.' },
    { speaker: 'NIA', text: 'You sang half the ride. I heard you.' },
    { speaker: 'MARA', text: 'Was hoping you wouldn’t.' },
  ],
  amb_m_offer_guarded: [
    { speaker: 'NIA', text: 'This is a paid slot. It doesn’t settle the key.' },
    { speaker: 'MARA', text: 'I know.' },
    { speaker: 'NIA', text: 'Seventy if the rehearsal works.' },
    { speaker: 'MARA', text: 'You still want me singing?' },
    { speaker: 'NIA', text: 'I heard you. Try the mic.' },
  ],
  amb_m_rehearsal: [
    { speaker: 'MARA', text: 'If the tide comes in, leave the porch light on.' },
    { speaker: 'NIA', text: 'Breathe here. I’ll mark it.' },
    { speaker: 'MARA', text: 'Thought those were the easy bits.' },
    { speaker: 'NIA', text: 'Whose song is it?' },
    { speaker: 'MARA', text: 'My brother’s. He wanted to play the bass part.' },
    { speaker: 'NIA', text: 'Then we’ll leave room for it.' },
  ],
  amb_m_session: [
    { speaker: 'NIA', text: 'Mic’s live. Same song. I’ll be by the monitor.' },
    { speaker: 'MARA', text: 'How many people?' },
    { speaker: 'NIA', text: 'Enough to pay you.' },
  ],
  amb_m_song: [
    { speaker: 'MARA', text: 'If the tide comes in, leave the porch light on.' },
    { speaker: 'MARA', text: 'There’s a long road left, but I know my way home.' },
  ],
  amb_m_paid: [
    { speaker: 'NIA', text: 'Seventy. All yours.' },
    { speaker: 'MARA', text: 'No deductions?' },
    { speaker: 'NIA', text: 'No. They want you for the rest of the run.' },
    { speaker: 'MARA', text: 'Give me the pen.' },
    { speaker: 'NIA', text: 'What name for the bill?' },
  ],
  // The player chooses what goes on the Saint Electric bill. Venn is Eli’s name too.
  amb_m_name_both: [
    { speaker: 'MARA', text: 'Mara Venn. Both names.' },
    { speaker: 'NIA', text: 'Underline it?' },
    { speaker: 'MARA', text: 'Twice. One’s his.' },
  ],
  amb_m_name_first: [
    { speaker: 'MARA', text: 'Just Mara.' },
    { speaker: 'NIA', text: 'No surname?' },
    { speaker: 'MARA', text: 'Not on a wall anyone can read.' },
  ],
  // First name only: nobody finds her through the bill, and the short run simply ends.
  amb_m_last: [
    { speaker: 'NIA', text: 'Regular’s back tomorrow. Tonight’s the last of the run.' },
    { speaker: 'MARA', text: 'Same song?' },
    { speaker: 'NIA', text: 'Same song. I left room for the bass.' },
  ],
  amb_m_last_paid: [
    { speaker: 'NIA', text: 'Seventy. That’s the run.' },
    { speaker: 'MARA', text: 'It went quick.' },
    { speaker: 'NIA', text: 'They do. Want the sheet?' },
    { speaker: 'MARA', text: 'It only says Mara.' },
    { speaker: 'NIA', text: 'You sang the rest.' },
  ],
  amb_m_call: [
    { speaker: 'FATHER / PHONE', text: 'Mara? It’s your dad. Saw your name on the bill.' },
    { speaker: 'MARA', text: 'Who gave you this number?' },
    { speaker: 'FATHER / PHONE', text: 'Club’s in the book. You sound just like your mother.' },
    { speaker: 'MARA', text: 'You heard me sing?' },
    { speaker: 'FATHER / PHONE', text: 'I need three hundred. Just till Friday.' },
    { speaker: 'MARA', text: 'You’ve never even spoken to me.' },
    { speaker: 'FATHER / PHONE', text: 'Don’t be like that.' },
    { speaker: 'MARA', text: 'Don’t call here again.' },
  ],
  amb_m_stage: [
    { speaker: 'MARA', text: 'If the tide—' },
    { speaker: 'NIA', text: 'I’ve got your next line.' },
    { speaker: 'MARA', text: 'I know the words. I can’t—' },
    { speaker: 'NIA', text: 'Band on?' },
    { speaker: 'MARA', text: 'Please.' },
  ],
  amb_m_cancel: [
    { speaker: 'NIA', text: 'They’ve given the run to the regular.' },
    { speaker: 'MARA', text: 'Right.' },
    { speaker: 'NIA', text: 'I tried to keep tonight open.' },
    { speaker: 'MARA', text: 'You did.' },
    { speaker: 'NIA', text: 'Want the sheet?' },
    { speaker: 'MARA', text: 'Yeah. Don’t bin it.' },
  ],
  amb_m_home: [
    { speaker: 'KIAN / PHONE', text: 'Want me to keep the sheet?' },
    { speaker: 'MARA', text: 'No. It’s mine.' },
    { speaker: 'KIAN / PHONE', text: 'All right.' },
    { speaker: 'MARA', text: 'I underlined my name twice.' },
  ],
  // With first name only, the sheet was never underlined. Kian's bill page said it still counts.
  amb_m_home_first: [
    { speaker: 'KIAN / PHONE', text: 'Want me to keep the sheet?' },
    { speaker: 'MARA', text: 'No. It’s mine.' },
    { speaker: 'KIAN / PHONE', text: 'All right.' },
    { speaker: 'MARA', text: 'I wrote it small. Still counts.' },
  ],
  amb_m_entrust: [
    { speaker: 'MARA', text: 'Can I leave it on your side?' },
    { speaker: 'KIAN / PHONE', text: 'Yeah.' },
    { speaker: 'MARA', text: 'Don’t fold it through the name.' },
  ],
  amb_m_memory: [
    { speaker: 'MARA', text: 'They went quiet on the second line.' },
  ],
  amb_m_memory_entrusted: [
    { speaker: 'MARA', text: 'He left the name showing.' },
  ],
  // Heard in a car, first time only. Kian's read airs as a station spot after the paid session.
  amb_k_radio_first: [
    { speaker: 'KIAN', text: 'Oh no. That’s me.' },
  ],
  amb_k_radio_after: [
    { speaker: 'KIAN', text: 'He’d have turned it up.' },
  ],
  amb_m_radio_kian: [
    { speaker: 'MARA', text: 'That’s Kian. He’ll be unbearable.' },
  ],
  // Mara alone in a car with the radio switched off, before anyone has offered her a microphone.
  amb_m_hum: [
    { speaker: 'MARA', text: 'If the tide comes in, leave the porch light on.' },
  ],
  // Actual telephone callbacks. Written pager invitations are delivered separately.
  amb_k_callback_offer: [
    { speaker: 'CORINNE / PHONE', text: 'Corinne, Vesper Radio. I need a voice for a local advert. Come read.' },
  ],
  amb_k_callback_session: [
    { speaker: 'CORINNE / PHONE', text: 'Client picked you. Paid session at the radio booth. Bring that voice.' },
  ],
  amb_k_callback_next: [
    { speaker: 'CORINNE / PHONE', text: 'Next spot’s ready at the booth. I’ve kept your marked copy.' },
  ],
  amb_m_callback_offer: [
    { speaker: 'NIA / PHONE', text: 'Meet me at Saint Electric’s courtyard mic. Let’s see what you’ve got.' },
  ],
  amb_m_callback_session: [
    { speaker: 'NIA / PHONE', text: 'You’ve got the courtyard slot. Saint Electric. Bring the sheet.' },
  ],
  amb_m_callback_last: [
    { speaker: 'NIA / PHONE', text: 'Last night of the run. Same courtyard. Same song.' },
  ],
  amb_m_callback_next: [
    { speaker: 'NIA / PHONE', text: 'Your name’s on the next bill. Same courtyard. Same song, if you want.' },
  ],
};
