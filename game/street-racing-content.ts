import type { StreetRaceDefinition, StreetRivalDefinition } from './street-racing-types';

/** Road-center courses. The closing segment returns to route[0]; no invisible finish shortcut. */
export const STREET_RACES: readonly StreetRaceDefinition[] = [
  {
    id: 'last-ferry', title: 'Last Ferry', district: 'Breakwater',
    description: 'The late shift has gone home. Four cars, one dockside lap, cash on the hood.',
    meet: { x: 400, z: 0 }, start: { x: 400, z: 0 }, heading: -Math.PI / 2,
    route: [{ x: 400, z: 0 }, { x: 320, z: 0 }, { x: 320, z: -160 }, { x: 480, z: -160 }, { x: 480, z: 0 }],
    laps: 1, buyIn: 75, purse: [225, 60, 15, 0], timeLimit: 180, parTime: 55, accent: 0xd8a15c,
  },
  {
    id: 'shift-change', title: 'Shift Change', district: 'Switchyard',
    description: 'A long pull past the freight yards. The crew with the stopwatches knows every dent.',
    meet: { x: 400, z: -320 }, start: { x: 400, z: -320 }, heading: Math.PI / 2,
    route: [{ x: 400, z: -320 }, { x: 560, z: -320 }, { x: 560, z: -160 }, { x: 240, z: -160 }, { x: 240, z: -320 }],
    laps: 1, buyIn: 125, purse: [375, 100, 25, 0], timeLimit: 220, parTime: 76, accent: 0xdb785d,
  },
  {
    id: 'afterimage', title: 'Afterimage', district: 'Blackglass',
    description: 'Club lights in the rear-view. Two long straights, blind cross streets, expensive mistakes.',
    meet: { x: 400, z: -480 }, start: { x: 400, z: -480 }, heading: Math.PI / 2,
    route: [{ x: 400, z: -480 }, { x: 560, z: -480 }, { x: 560, z: -720 }, { x: 160, z: -720 }, { x: 160, z: -480 }],
    laps: 1, buyIn: 200, purse: [600, 160, 40, 0], timeLimit: 280, parTime: 102, accent: 0x6dc3b8,
  },
];

export function streetRaceDefinition(id: string): StreetRaceDefinition | undefined {
  return STREET_RACES.find(race => race.id === id);
}

/** Temper governs how quickly a driver takes contact personally; courage governs retaliation. */
export const STREET_RIVALS: readonly StreetRivalDefinition[] = [
  { id: 'switch', name: 'June “Switch” Serrano', modelId: 'vandal-circuit', color: 0x6bafa4,
    pace: 1, temper: .38, courage: .64, style: 'Patient on entry. Merciless on exit.' },
  { id: 'dime', name: 'Cal “Dime” Dyer', modelId: 'kestrel-endurance', color: 0xd5b56e,
    pace: .95, temper: .55, courage: .46, style: 'Buys good tires. Wants them back in one piece.' },
  { id: 'fuse', name: 'Len “Fuse” Ward', modelId: 'revere-stock', color: 0xb56960,
    pace: .91, temper: .84, courage: .9, style: 'Heavy car. Short fuse. Longer memory.' },
];

export interface RacingLine {
  /** Stable asset key, independent of translated subtitle text. */
  id: string;
  speaker: string;
  text: string;
  /** Greater values can interrupt a low-priority piece of race chatter. */
  priority: number;
  /** Short opportunities expire rather than arriving after their meaning has changed. */
  lifetime: number;
  voice: 'sal' | 'switch' | 'dime' | 'fuse';
}

const line = (id: string, speaker: string, voice: RacingLine['voice'], text: string, priority = 1, lifetime = 7): RacingLine =>
  ({ id, speaker, voice, text, priority, lifetime });

/** Mature language belongs to a person and a consequence, never a stream of random insults. */
export const RACING_LINES: Readonly<Record<string, readonly RacingLine[]>> = {
  racing_discovered: [line('discovered', 'SAL VEGA', 'sal', 'You here to watch, or put some money down?', 1, 12)],
  racing_grid: [line('grid', 'SAL VEGA', 'sal', 'Hit every marker. Keep the guns out of it. We all drive home.', 2, 10)],
  racing_countdown: [line('countdown', 'SAL VEGA', 'sal', 'Hold it. Wait for the light.', 2, 4)],
  racing_go: [line('go', 'SAL VEGA', 'sal', 'Go! Go!', 3, 1.2)],
  racing_clean_pass: [
    line('clean-pass-switch', 'SWITCH / CB', 'switch', 'All right. That was a clean pass.'),
    line('clean-pass-dime', 'DIME / CB', 'dime', 'Shit. Fair enough. Nice line.'),
  ],
  racing_contact: [
    line('contact-switch', 'SWITCH / CB', 'switch', 'Shit. Hear that crack?', 2, 4),
    line('contact-dime', 'DIME / CB', 'dime', 'Give me some fucking room, darling.', 2, 4),
    line('contact-fuse', 'FUSE / CB', 'fuse', 'Easy, hotshot. Your lane’s over there.', 2, 4),
  ],
  racing_warning: [line('warning', 'FUSE / CB', 'fuse', 'One more. See how far your ass bounces.', 3, 5)],
  racing_dirty: [
    line('dirty-switch', 'SWITCH / CB', 'switch', 'Keep leaning on me. See how much road you get.', 4, 5),
    line('dirty-dime', 'DIME / CB', 'dime', 'I’m done giving you room. Your problem now.', 4, 5),
    line('dirty-fuse', 'FUSE / CB', 'fuse', 'You want to trade metal? All right. Your repair bill.', 4, 5),
  ],
  racing_cut: [line('cut', 'SAL / CB', 'sal', 'Missed the marker. Go back. You don’t get paid for that.', 3, 5)],
  racing_disqualified: [line('disqualified', 'SAL / CB', 'sal', 'You’re out. Purse stays here. Don’t make this worse.', 5, 8)],
  racing_violence: [
    line('violence-dime', 'DIME / CB', 'dime', 'Please. I have a kid asleep at home.', 6, 5),
    line('violence-fuse', 'FUSE / CB', 'fuse', 'Yeah. A gun changes the conversation.', 6, 5),
    line('violence-sal', 'SAL / CB', 'sal', 'Jesus Christ. That’s enough. Everybody get clear.', 6, 6),
  ],
  racing_police: [line('police', 'SAL / CB', 'sal', 'Blue lights. Meet’s over. Find your own way home.', 5, 6)],
  racing_win: [line('win', 'SAL VEGA', 'sal', 'First across. Cash is yours. Try not to spend it on bodywork.', 3, 10)],
  racing_podium: [line('podium', 'SAL VEGA', 'sal', 'In the money. You made them work for it.', 3, 8)],
  racing_loss: [line('loss', 'SAL / CB', 'sal', 'That’s racing. Go home with your car. Try again another night.', 3, 9)],
  racing_clean_bonus: [line('clean-bonus', 'SAL / CB', 'sal', 'Clean run. There’s a little extra in the pot for that.', 2, 8)],
  racing_retire: [line('retire', 'SAL / CB', 'sal', 'That’s your run. Get yourself home in one piece.', 4, 5)],
  racing_rival_retire: [
    line('retire-switch', 'SWITCH / CB', 'switch', 'That’s me done. Don’t stop on my account.', 2, 5),
    line('retire-dime', 'DIME / CB', 'dime', 'I’m pulling off. Car’s had enough.', 2, 5),
    line('retire-fuse', 'FUSE / CB', 'fuse', 'Fuck. I’m out. Keep going.', 2, 5),
  ],
  racing_rival_out: [
    line('out-switch', 'SAL / CB', 'sal', 'Switch is out. Watch for the wreck.', 3, 5),
    line('out-dime', 'SAL / CB', 'sal', 'Dime is out. Give that wreck some room.', 3, 5),
    line('out-fuse', 'SAL / CB', 'sal', 'Fuse is out. Keep clear of his car.', 3, 5),
  ],
  racing_theft: [line('theft', 'SAL / CB', 'sal', 'You stole a crew car? Meet’s over. Get the fuck out of here.', 5, 8)],
  racing_banned: [line('banned', 'SAL VEGA', 'sal', 'After that shit? No. Take some time off.', 4, 8)],
  racing_forgiven: [line('forgiven', 'SAL VEGA', 'sal', 'One more shot. Keep it clean. They remember you.', 2, 8)],
  racing_abandoned: [line('abandoned', 'SAL / CB', 'sal', 'Walking away? All right. Your stake stays in the pot.', 3, 7)],
};

export function racingLine(key: string, variation = 0): RacingLine | undefined {
  const choices = RACING_LINES[key];
  if (!choices?.length) return undefined;
  const index = Number.isFinite(variation) ? Math.abs(Math.trunc(variation)) % choices.length : 0;
  return choices[index];
}
