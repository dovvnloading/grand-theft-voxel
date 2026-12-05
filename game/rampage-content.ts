import type { RampageDefinition, RampageLocation } from './rampage-types';

export const RAMPAGE_LIMIT = 10_000;
export const RAMPAGE_RADIUS = 95;
export const RAMPAGE_RETURN_SECONDS = 8;
export const RAMPAGE_COMBO_WINDOW = 8;
export const RAMPAGE_OFFER_SECONDS = 240;
export const RAMPAGE_OFFER_COUNT = 3;
const location = (id: string, label: string, x: number, z: number): RampageLocation => ({ id, label, position: { x, z } });

/** Curated street edges keep rotating contracts on navigable city ground. */
export const RAMPAGES: readonly RampageDefinition[] = [
  {
    id: 'dockside-debt', title: 'Dockside Debt', district: 'Breakwater', mode: 'kills',
    description: 'A dockside protection crew has sold the same debt twice. Their collector wants the account closed in public.',
    briefing: 'Twelve hostile kills. One life. The fixer pays the blood money and burns the dispatch file.',
    locations: [location('debt-west', 'West freight curb', -314, -70), location('debt-east', 'East Quay service road', 406, 16)],
    timeLimit: 105, kills: 12, streak: 0, wrecks: 0, surviveSeconds: 0, waves: [], heat: 2,
    payout: 1800, bonus: 500, accent: 0xe97758, weapon: 'automatic',
  },
  {
    id: 'no-loose-ends', title: 'No Loose Ends', district: 'Low Ward', mode: 'streak',
    description: 'The bookies are taking bets on how long you can keep the street terrified. Give them a bad night.',
    briefing: 'Chain six hostile kills. Each kill buys eight seconds for the next. Let the chain expire and start it again.',
    locations: [location('ends-canal', 'Canal service lane', -154, -236), location('ends-sutter', 'Sutter east curb', 86, -314)],
    timeLimit: 100, kills: 0, streak: 6, wrecks: 0, surviveSeconds: 0, waves: [], heat: 2,
    payout: 2200, bonus: 650, accent: 0xdd526a, weapon: 'automatic',
  },
  {
    id: 'scrap-dividend', title: 'Scrap Dividend', district: 'Switchyard', mode: 'demolition',
    description: 'Four cars. Four fraudulent policies. A claims adjuster with very dirty hands wants the evidence written off.',
    briefing: 'Wreck the four marked fleet cars and kill four hostile guards. Unrelated traffic does not count.',
    locations: [location('scrap-rail', 'Rail exchange frontage', 326, -234), location('scrap-yard', 'South scrap service road', 486, -314)],
    timeLimit: 130, kills: 4, streak: 0, wrecks: 4, surviveSeconds: 0, waves: [], heat: 2,
    payout: 2600, bonus: 750, accent: 0xe4b25d, weapon: 'heavy-pistol',
  },
  {
    id: 'public-liability', title: 'Public Liability', district: 'Municipal Core', mode: 'survival',
    description: 'Somebody upstairs needs every patrol watching the wrong block. You are the distraction they can deny knowing.',
    briefing: 'Bank sixty seconds at three-star heat or higher and five hostile kills. Stay inside the contract zone and stay alive.',
    locations: [location('liability-west', 'Archive south approach', -314, -474), location('liability-east', 'Radio service street', 86, -474)],
    timeLimit: 125, kills: 5, streak: 0, wrecks: 0, surviveSeconds: 60, waves: [], heat: 3,
    payout: 3000, bonus: 800, accent: 0xb6c8ce, weapon: 'automatic',
  },
  {
    id: 'hostile-takeover', title: 'Hostile Takeover', district: 'Crown Hill', mode: 'waves',
    description: 'The shareholders hired private muscle. A rival board has hired you. Neither side plans to put this in the minutes.',
    briefing: 'Break three waves of hired security: three, four, then five. Every wave gets meaner. No second life.',
    locations: [location('takeover-west', 'Crown west service curb', -314, -634), location('takeover-ridge', 'Ridge access road', 6, -714)],
    timeLimit: 145, kills: 12, streak: 0, wrecks: 0, surviveSeconds: 0, waves: [3, 4, 5], heat: 3,
    payout: 3400, bonus: 950, accent: 0xcab18a, weapon: 'automatic',
  },
  {
    id: 'last-call', title: 'Last Call', district: 'Blackglass', mode: 'shotgun',
    description: 'The club’s old partners brought a collection crew. The owner has one answer: close the fucking tab.',
    briefing: 'Eight kills with the issued Dock Scattergun, on foot. Other weapons do not count. Getting in a vehicle voids the contract.',
    locations: [location('last-call-palace', 'Palace north service lane', 326, -474), location('last-call-lantern', 'Lantern west curb', 486, -634)],
    timeLimit: 110, kills: 8, streak: 0, wrecks: 0, surviveSeconds: 0, waves: [], heat: 2,
    payout: 2400, bonus: 700, accent: 0xce77ac, weapon: 'scattergun',
  },
];
export const rampageDefinition = (id: string): RampageDefinition | undefined => RAMPAGES.find(item => item.id === id);
export const rampageLocation = (id: string): RampageLocation | undefined => RAMPAGES.flatMap(item => item.locations).find(item => item.id === id);
