import type { StreetJobTurn } from './street-job-takes';

/* Spoken scenes for Crown Armored and The Late Drop, keyed by the event that plays them.
 * Lines play as timed captions until a master exists; HEIST_TAKES then carries each
 * turn's boundaries on that master's clock. Cast and recording notes: docs/51. */

export interface HeistLine { speaker: string; text: string }

export const HEIST_SCRIPT: Readonly<Record<string, readonly HeistLine[]>> = {
  // Crown Armored: the crew over the truck's loudspeaker, then Augie on the yard phone.
  ca_lockdown: [
    { speaker: 'CROWN GUARD · LOUDSPEAKER', text: 'Wrong truck, genius. These doors are rated for rifle fire.' },
    { speaker: 'CROWN GUARD · LOUDSPEAKER', text: 'Response is rolling. Sit on the curb and maybe they won’t shoot you.' },
  ],
  ca_breached: [
    { speaker: 'CROWN GUARD', text: 'Okay! Okay, take it! Christ, it’s not our money!' },
  ],
  ca_drop_first: [
    { speaker: 'AUGIE · YARD PHONE', text: 'That’s drum six you just fed. The lid’s heavy on purpose.' },
    { speaker: 'AUGIE · YARD PHONE', text: 'Dye washes out. Serial numbers don’t. Thirty points is my end for knowing the difference.' },
    { speaker: 'AUGIE · YARD PHONE', text: 'The rest comes in pieces. Spend it like a nobody, and you stay one.' },
  ],
  // The Late Drop.
  hx_call: [
    { speaker: 'T · PAYPHONE', text: 'Nice work on the Crown truck. Crude. But you didn’t die, and you didn’t go home with dye on your hands.' },
    { speaker: 'MARA', text: 'Who is this?' },
    { speaker: 'T · PAYPHONE', text: 'You know the voice. Bell Auto, the night you brought in the wrong car. I said someone would be in touch.' },
    { speaker: 'MARA', text: 'You’re Crown’s errand boy.' },
    { speaker: 'T · PAYPHONE', text: 'I find what Crown loses. Friday at closing, their late drop parks the Highwater escrow at Vesper Mutual. Money they never wrote down, so they can’t say how much walked.' },
    { speaker: 'T · PAYPHONE', text: 'Benny Ruiz’s badge gets you past the guard. Lorraine has the other half of the vault code. She’ll want it to look real. Make it look real.' },
    { speaker: 'MARA', text: 'And you get what?' },
    { speaker: 'T · PAYPHONE', text: 'A third, for washing it. You get the rest slowly. Sudden money gets people killed. Bring Kian. He drives. You don’t.' },
  ],
  hx_rally: [
    { speaker: 'KIAN', text: 'You’re actually doing this.' },
    { speaker: 'MARA', text: 'Keep it running. Don’t park, don’t smoke, don’t flirt with the traffic cops.' },
    { speaker: 'KIAN', text: 'I don’t flirt with— okay, one time.' },
    { speaker: 'MARA', text: 'If I’m not out when the scanner lights up, you leave.' },
    { speaker: 'KIAN', text: 'Yeah. That’s not happening.' },
  ],
  hx_badge: [
    { speaker: 'OTIS', text: 'Route Nine? Benny’s never been early a day in his life.' },
    { speaker: 'MARA', text: 'Benny’s got the clap. I’ve got his route.' },
    { speaker: 'OTIS', text: 'Lord. Go on through, sweetheart.' },
  ],
  hx_takeover: [
    { speaker: 'MARA', text: 'Everybody look at me! Hands flat, eyes down. This is Crown’s money, not yours. Nobody in this room bleeds for Crown.' },
    { speaker: 'OTIS', text: 'Easy. Easy now. I’m sixty-one, and I am not a hero.' },
  ],
  hx_key: [
    { speaker: 'GORDON PELL', text: 'Take it! Take the damn key. Just leave box eleven twenty-one. Please.' },
    { speaker: 'MARA', text: 'Letters to Darlene, Gordon? Your wife called. Twice.' },
    { speaker: 'LORRAINE', text: 'Over here. And make it hurt. They have to believe it.' },
  ],
  hx_hit: [
    { speaker: 'LORRAINE', text: 'Four. Nine. One. One.' },
    { speaker: 'MARA', text: 'I’m sorry.' },
    { speaker: 'LORRAINE', text: 'Don’t be sorry. Be quick.' },
  ],
  hx_refuse: [
    { speaker: 'MARA', text: 'I’m not hitting you.' },
    { speaker: 'LORRAINE', text: 'Then look away.' },
    { speaker: 'LORRAINE', text: 'Four. Nine. One. One. Tell T he’s buying my new teeth.' },
  ],
  hx_scanner: [
    { speaker: 'KIAN · RADIO', text: 'Mara, it’s on the scanner. Two cars rolling. You’ve got a minute, maybe less!' },
  ],
  hx_handoff: [
    { speaker: 'MARA · RADIO', text: 'Front’s crawling with blue. Loading door. Bring the car around. Now, Kian!' },
    { speaker: 'KIAN', text: 'Coming. Coming! Don’t you dare get shot.' },
  ],
  hx_late: [
    { speaker: 'MARA · RADIO', text: 'Kian! Where the fuck are you?' },
  ],
  hx_pickup: [
    { speaker: 'MARA', text: 'Go! Go!' },
    { speaker: 'KIAN', text: 'Jesus, Mara. How much is in those?' },
    { speaker: 'MARA', text: 'Enough to get us killed. Drive.' },
  ],
  hx_switch: [
    { speaker: 'KIAN', text: 'I liked that car.' },
    { speaker: 'MARA', text: 'Never like the car.' },
  ],
  hx_clear: [
    { speaker: 'KIAN', text: 'I think we lost them.' },
    { speaker: 'MARA', text: 'Speed limit. Signal your turns. We’re two people going home.' },
  ],
  hx_complete: [
    { speaker: 'KIAN', text: 'We robbed a bank.' },
    { speaker: 'MARA', text: 'We robbed Crown. The bank was just holding it for them.' },
    { speaker: 'KIAN', text: 'Are we going to be okay?' },
    { speaker: 'MARA', text: 'Ask me when the last envelope comes.' },
  ],
};

/** Mastered scenes: mono Opus under public/audio/late-drop, one file per scene. */
export const HEIST_TAKES: Readonly<Record<string, readonly StreetJobTurn[]>> = {
  ca_lockdown: [
    { speaker: 'CROWN GUARD · LOUDSPEAKER', text: 'Wrong truck, genius. These doors are rated for rifle fire.', start: 0, end: 4.3 },
    { speaker: 'CROWN GUARD · LOUDSPEAKER', text: 'Response is rolling. Sit on the curb and maybe they won’t shoot you.', start: 4.3, end: 9.217 },
  ],
  ca_breached: [
    { speaker: 'CROWN GUARD', text: 'Okay! Okay, take it! Christ, it’s not our money!', start: 0, end: 5.3 },
  ],
  ca_drop_first: [
    { speaker: 'AUGIE · YARD PHONE', text: 'That’s drum six you just fed. The lid’s heavy on purpose.', start: 0, end: 4.885 },
    { speaker: 'AUGIE · YARD PHONE', text: 'Dye washes out. Serial numbers don’t. Thirty points is my end for knowing the difference.', start: 4.885, end: 11.485 },
    { speaker: 'AUGIE · YARD PHONE', text: 'The rest comes in pieces. Spend it like a nobody, and you stay one.', start: 11.485, end: 16.379 },
  ],
  hx_call: [
    { speaker: 'T · PAYPHONE', text: 'Nice work on the Crown truck. Crude. But you didn’t die, and you didn’t go home with dye on your hands.', start: 0, end: 7.9 },
    { speaker: 'MARA', text: 'Who is this?', start: 7.9, end: 9.275 },
    { speaker: 'T · PAYPHONE', text: 'You know the voice. Bell Auto, the night you brought in the wrong car. I said someone would be in touch.', start: 9.275, end: 16.46 },
    { speaker: 'MARA', text: 'You’re Crown’s errand boy.', start: 16.46, end: 18.565 },
    { speaker: 'T · PAYPHONE', text: 'I find what Crown loses. Friday at closing, their late drop parks the Highwater escrow at Vesper Mutual. Money they never wrote down, so they can’t say how much walked.', start: 18.565, end: 29.68 },
    { speaker: 'T · PAYPHONE', text: 'Benny Ruiz’s badge gets you past the guard. Lorraine has the other half of the vault code. She’ll want it to look real. Make it look real.', start: 29.68, end: 38.21 },
    { speaker: 'MARA', text: 'And you get what?', start: 38.21, end: 39.775 },
    { speaker: 'T · PAYPHONE', text: 'A third, for washing it. You get the rest slowly. Sudden money gets people killed. Bring Kian. He drives. You don’t.', start: 39.775, end: 50.961 },
  ],
  hx_rally: [
    { speaker: 'KIAN', text: 'You’re actually doing this.', start: 0, end: 1.985 },
    { speaker: 'MARA', text: 'Keep it running. Don’t park, don’t smoke, don’t flirt with the traffic cops.', start: 1.985, end: 7.35 },
    { speaker: 'KIAN', text: 'I don’t flirt with— okay, one time.', start: 7.35, end: 11.23 },
    { speaker: 'MARA', text: 'If I’m not out when the scanner lights up, you leave.', start: 11.23, end: 15.46 },
    { speaker: 'KIAN', text: 'Yeah. That’s not happening.', start: 15.46, end: 17.611 },
  ],
  hx_badge: [
    { speaker: 'OTIS', text: 'Route Nine? Benny’s never been early a day in his life.', start: 0, end: 4.35 },
    { speaker: 'MARA', text: 'Benny’s got the clap. I’ve got his route.', start: 4.35, end: 8.12 },
    { speaker: 'OTIS', text: 'Lord. Go on through, sweetheart.', start: 8.12, end: 12.07 },
  ],
  hx_takeover: [
    { speaker: 'MARA', text: 'Everybody look at me! Hands flat, eyes down. This is Crown’s money, not yours. Nobody in this room bleeds for Crown.', start: 0, end: 9.05 },
    { speaker: 'OTIS', text: 'Easy. Easy now. I’m sixty-one, and I am not a hero.', start: 9.05, end: 15.969 },
  ],
  hx_key: [
    { speaker: 'GORDON PELL', text: 'Take it! Take the damn key. Just leave box eleven twenty-one. Please.', start: 0, end: 6.605 },
    { speaker: 'MARA', text: 'Letters to Darlene, Gordon? Your wife called. Twice.', start: 6.605, end: 11.415 },
    { speaker: 'LORRAINE', text: 'Over here. And make it hurt. They have to believe it.', start: 11.415, end: 16.829 },
  ],
  hx_hit: [
    { speaker: 'LORRAINE', text: 'Four. Nine. One. One.', start: 0, end: 4.38 },
    { speaker: 'MARA', text: 'I’m sorry.', start: 4.38, end: 5.795 },
    { speaker: 'LORRAINE', text: 'Don’t be sorry. Be quick.', start: 5.795, end: 7.936 },
  ],
  hx_refuse: [
    { speaker: 'MARA', text: 'I’m not hitting you.', start: 0, end: 1.705 },
    { speaker: 'LORRAINE', text: 'Then look away.', start: 1.705, end: 3.775 },
    { speaker: 'LORRAINE', text: 'Four. Nine. One. One. Tell T he’s buying my new teeth.', start: 3.775, end: 10.238 },
  ],
  hx_scanner: [
    { speaker: 'KIAN · RADIO', text: 'Mara, it’s on the scanner. Two cars rolling. You’ve got a minute, maybe less!', start: 0, end: 5.126 },
  ],
  hx_handoff: [
    { speaker: 'MARA · RADIO', text: 'Front’s crawling with blue. Loading door. Bring the car around. Now, Kian!', start: 0, end: 5.19 },
    { speaker: 'KIAN', text: 'Coming. Coming! Don’t you dare get shot.', start: 5.19, end: 10.3 },
  ],
  hx_late: [
    { speaker: 'MARA · RADIO', text: 'Kian! Where the fuck are you?', start: 0, end: 2.62 },
  ],
  hx_pickup: [
    { speaker: 'MARA', text: 'Go! Go!', start: 0, end: 1.415 },
    { speaker: 'KIAN', text: 'Jesus, Mara. How much is in those?', start: 1.415, end: 4.435 },
    { speaker: 'MARA', text: 'Enough to get us killed. Drive.', start: 4.435, end: 8.16 },
  ],
  hx_switch: [
    { speaker: 'KIAN', text: 'I liked that car.', start: 0, end: 1.47 },
    { speaker: 'MARA', text: 'Never like the car.', start: 1.47, end: 3.119 },
  ],
  hx_clear: [
    { speaker: 'KIAN', text: 'I think we lost them.', start: 0, end: 1.54 },
    { speaker: 'MARA', text: 'Speed limit. Signal your turns. We’re two people going home.', start: 1.54, end: 7.204 },
  ],
  hx_complete: [
    { speaker: 'KIAN', text: 'We robbed a bank.', start: 0, end: 1.785 },
    { speaker: 'MARA', text: 'We robbed Crown. The bank was just holding it for them.', start: 1.785, end: 6.055 },
    { speaker: 'KIAN', text: 'Are we going to be okay?', start: 6.055, end: 7.9 },
    { speaker: 'MARA', text: 'Ask me when the last envelope comes.', start: 7.9, end: 11.326 },
  ],
};

export function heistRecording(scene: string): string { return 'audio/late-drop/' + scene.replace(/_/g, '-') + '.ogg'; }
