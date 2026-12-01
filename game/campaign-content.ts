/** Original Act I text. Mara still has not decoded the Red Book, identified
 * the cassette voice or learned Lark's fate. New missions keep that boundary. */
import type { DialogueLine } from './content';

export type CampaignMissionId = 'M01' | 'M02';

/** Shared interaction pads, all accessible from the existing street grid. */
export const CAMPAIGN_LOCATIONS = {
  workshop: { x: -110, z: 68 }, dockPickup: { x: 95, z: 91 },
  freightPickup: { x: -43, z: -92 }, freightContact: { x: -32, z: -92 }, partner: { x: 90, z: 63 },
  cargoDropoff: { x: 114, z: 67 }, partnerDropoff: { x: 43, z: 45 },
  stranger: { x: -55, z: 35 }, rivalStart: { x: 80, z: 30 },
} as const;

export const CAMPAIGN_RIVAL_ROUTE = [
  { x: 80, z: 30 }, { x: 80, z: 80 }, { x: 0, z: 80 },
  { x: 0, z: 0 }, { x: 80, z: 0 },
] as const;

export interface CampaignMissionDefinition {
  id: CampaignMissionId; title: string; contact: string; summary: string;
  briefing: string; hint: string; baseReward: number; bonus: number;
  cargoTrust?: number; partnerTrust?: number;
}

export const CAMPAIGN_MISSIONS = {
  M01: {
    id: 'M01', title: 'Outstanding Balance', contact: 'TESS BELL',
    summary: 'A stranded customer, an overdue bill, and a stranger asking the wrong questions.',
    briefing: 'Take Tess’s recovery job. Bring her customer’s damaged hatchback from the docks to Rook & Venn, where someone is waiting for an answer.',
    hint: 'The car arrives damaged. The $80 bonus is for avoiding further damage on the return.',
    baseReward: 220, bonus: 80,
  },
  M02: {
    id: 'M02', title: 'Harbor Rate', contact: 'BREAKWATER RUNNER',
    summary: 'A freight run becomes a choice between the extra load and a seat for a stranded partner.',
    briefing: 'Collect the freight van at the north depot. Meet Vince, cross the district, and decide what the harbor rate includes when Lou calls for help.',
    hint: 'Keep the extra load for $120 more, or leave it behind and bring Lou to Mercer. Either completed route pays the $300 base.',
    baseReward: 300, bonus: 120, cargoTrust: 1, partnerTrust: 3,
  },
} as const satisfies Record<CampaignMissionId, CampaignMissionDefinition>;

/** Contacts stand beside pads, leaving room for Mara and the mission vehicles. */
export const CAMPAIGN_CONTACTS = {
  tess: { x: -117, z: 65, color: 0x6d9484, heading: Math.PI / 2 },
  customer: { x: 100, z: 91, color: 0xb99665, heading: -Math.PI / 2 },
  runner: { x: -50, z: -95, color: 0xa7734c, heading: Math.PI },
  vince: { x: -35, z: -95, color: 0x6c8f9f, heading: Math.PI },
  lou: { x: 93, z: 61, color: 0xd2a65b, heading: -Math.PI / 2 },
  stranger: { x: -55, z: 33, color: 0x394650, heading: Math.PI },
  receiver: { x: 121, z: 64, color: 0x8a795a, heading: -Math.PI / 2 },
  louSafe: { x: 49, z: 45, color: 0xd2a65b, heading: -Math.PI / 2 },
} as const;

/** Main consumes each event once. M02 completion dialogue uses its branch event. */
export const CAMPAIGN_DIALOGUE: Readonly<Record<string, readonly DialogueLine[]>> = {
  m01_started: [
    { speaker: 'TESS', text: 'Customer’s stuck by the docks. Little hatchback, more rust than door. Bring it to Rook & Venn.' },
    { speaker: 'MARA', text: 'How much of it?' },
    { speaker: 'TESS', text: 'The part that still runs. Two-twenty. Eighty extra if you don’t add to the damage.' },
    { speaker: 'DENNY / RADIO', text: 'We can put that against what we owe her.' },
    { speaker: 'TESS', text: 'Tell Denny I take money. His optimism doesn’t fit in the register.' },
    { speaker: 'MARA', text: 'I’ll bring the car.' },
  ],
  m01_collected: [
    { speaker: 'CUSTOMER', text: 'Tess sent you? It starts if you don’t ask how it’s feeling.' },
    { speaker: 'MARA', text: 'We have that in common.' },
    { speaker: 'TESS / RADIO', text: 'I know what’s already broken. Bring it back no worse and the extra eighty is yours.' },
  ],
  m01_bonus_lost: [
    { speaker: 'MARA', text: 'That’s new.' },
    { speaker: 'TESS / RADIO', text: 'Base pay still stands. Just get my customer’s car home.' },
  ],
  m01_stranger: [
    { speaker: 'STRANGER', text: 'You brought in a Crown fleet car tonight. I’m helping its owner locate some property.' },
    { speaker: 'MARA', text: 'Then you want the office. There’s a form.' },
    { speaker: 'STRANGER', text: 'Anything left in the back?' },
    { speaker: 'MARA', text: 'Rain. Expensive smell.' },
    { speaker: 'STRANGER', text: 'If that changes, someone will be in touch.' },
    { speaker: 'DENNY', text: 'He didn’t ask where the car was.' },
    { speaker: 'MARA', text: 'No. He didn’t.' },
  ],
  m01_completed: [
    { speaker: 'TESS / RADIO', text: 'Car received. Payment’s with Denny. Bell Auto’s open to you now. Bring anything that still has wheels.' },
    { speaker: 'DENNY', text: 'There’s freight work at the north depot. Ordinary money, for once.' },
    { speaker: 'MARA', text: 'We said that about the sedan.' },
  ],
  m02_started: [
    { speaker: 'BREAKWATER RUNNER', text: 'Inez needs a van across town. Three hundred for the run. Another one-twenty for the extra load.' },
    { speaker: 'MARA', text: 'What’s the catch?' },
    { speaker: 'BREAKWATER RUNNER', text: 'Extra load takes the spare seat. Your call if the night gets complicated.' },
    { speaker: 'VINCE', text: 'Vince Rallo. I take the small jobs, because I have the small car.' },
    { speaker: 'MARA', text: 'Mara. I apparently take the complicated ones.' },
    { speaker: 'VINCE', text: 'You’ll fit right in.' },
  ],
  m02_collected: [
    { speaker: 'VINCE / RADIO', text: 'Main streets get you there quicker. Waterfront’s wider if you need the room.' },
    { speaker: 'MARA', text: 'And if I need neither?' },
    { speaker: 'VINCE / RADIO', text: 'Then you’ve got a better job than me.' },
    { speaker: 'BREAKWATER RUNNER / RADIO', text: 'East-side receiving bay. Keep the marked van running and we’ll settle there.' },
  ],
  m02_pressure: [
    { speaker: 'LOU / RADIO', text: 'Anybody on? I’m by the east quay. Some idiot crowded me off the road. Van’s finished.' },
    { speaker: 'VINCE / RADIO', text: 'Lou, stay by the light. I can get there, but I’m across town.' },
    { speaker: 'MARA', text: 'I’m closer. Only spare seat’s full of the bonus load.' },
    { speaker: 'BREAKWATER RUNNER / RADIO', text: 'Leave the extra load for Lou’s seat and keep the three hundred. Or finish the full shipment for four-twenty. Vince will collect him.' },
    { speaker: 'LOU / RADIO', text: 'Just let me know who I’m waiting for.' },
  ],
  m02_choice_cargo: [
    { speaker: 'MARA', text: 'I’m finishing the load. Vince, can you take Lou?' },
    { speaker: 'VINCE / RADIO', text: 'On my way. Lou, keep complaining so I can find you.' },
    { speaker: 'LOU / RADIO', text: 'Finally, a job I’m qualified for.' },
  ],
  m02_choice_partner: [
    { speaker: 'MARA', text: 'Forget the extra load. Lou, I’m making room. Stay under the light.' },
    { speaker: 'LOU / RADIO', text: 'Not going anywhere. Van made that decision for me.' },
    { speaker: 'BREAKWATER RUNNER / RADIO', text: 'Bring him to Mercer. We’ll take the base delivery there and pay the three hundred.' },
  ],
  m02_partner_rescued: [
    { speaker: 'LOU', text: 'You threw away the bonus for me?' },
    { speaker: 'MARA', text: 'It was that or listen to Vince tell this story for a year.' },
    { speaker: 'LOU', text: 'Bad news. I’m telling it too.' },
  ],
  m02_completed_help: [
    { speaker: 'BREAKWATER RUNNER / RADIO', text: 'Three hundred, as promised. Base delivery’s here. So is Lou.' },
    { speaker: 'LOU', text: 'Coffee’s on me. Not good coffee. I just lost a van.' },
    { speaker: 'VINCE / RADIO', text: 'Inez heard. Says the people who get everybody home tend to get called again.' },
    { speaker: 'MARA', text: 'Tell her to call after the coffee.' },
  ],
  m02_completed_cargo: [
    { speaker: 'BREAKWATER RUNNER / RADIO', text: 'Three hundred, plus the extra one-twenty. Full load delivered.' },
    { speaker: 'MARA', text: 'Lou?' },
    { speaker: 'VINCE / RADIO', text: 'At Mercer. Complaining about the coffee. He’s all right.' },
    { speaker: 'BREAKWATER RUNNER / RADIO', text: 'You kept the arrangement. Inez remembers people she can do business with.' },
    { speaker: 'MARA', text: 'Everybody remembers something.' },
  ],
};
