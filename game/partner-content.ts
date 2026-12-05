import type { Protagonist } from './rare-types';
import type { PartnerStatus } from './partner-types';

export const PARTNER_TUNING = Object.freeze({
  joinRadius: 3.2, rescueRadius: 2.4, rescueSeconds: 3, revivedHealth: 35,
  walkSpeed: 4.7, jogSpeed: 6.1, runSpeed: 8.6, sneakSpeed: 2.7, separationDistance: 52, commandRange: 48,
  catchUpDistance: 14, comfortNear: 1.2, comfortFar: 4.4, swapRange: 14, hurrySeconds: 8,
  cabSpeed: 14, cabMinSeconds: 12, cabMaxSeconds: 90, driveByMaxSpeed: 16,
  boardSpeed: .65, boardReach: 1.1, threatRange: 26, defendLeash: 22,
  shotDamage: 9, shotInterval: 1.15, magazine: 6, reloadSeconds: 2.8,
  meleeDamage: 14, meleeInterval: .95, recoverySeconds: 120,
  statsLimit: 1_000_000, secondsLimit: 1_000_000_000,
});

export const PARTNER_PEOPLE: Readonly<Record<Protagonist, {
  name: string; invitation: string; joined: string; holding: string; following: string;
  separated: string; rescued: string; dismissed: string; passive: string; defensive: string;
}>> = {
  mara: {
    name: 'Mara', invitation: 'I’m where you left me. Come by when you’re ready.',
    joined: 'You pick the road. I’ll watch the other side.', holding: 'I’ll stay here. Come back for me.',
    following: 'All right. I’m with you.', separated: 'You’ve pulled ahead. I’m stopping here — circle back.',
    rescued: 'Give me a second. Then we move.', dismissed: 'I’ll take it from here. See you around.',
    passive: 'Quiet, then. I’ll keep my hands down.', defensive: 'If someone comes at us, I’ll help.',
  },
  kian: {
    name: 'Kian', invitation: 'Still here. Find me and we’ll head out together.',
    joined: 'Good to have company. Let’s go.', holding: 'Right here. I won’t wander.',
    following: 'Coming. Give me a little room.', separated: 'Too far ahead. I’ll wait here until you come back.',
    rescued: 'Thanks. I can walk. Just give me room.', dismissed: 'All right. Look after yourself.',
    passive: 'I’ll stay out of it. You lead.', defensive: 'I’ve got your back if trouble finds us.',
  },
};

function streetPrompts(name: string) {
  return { meet: `Head out with ${name}`, rescue: `Help ${name} up · hold for ${PARTNER_TUNING.rescueSeconds} seconds` };
}

export const PARTNER_PROMPTS = {
  mara: streetPrompts(PARTNER_PEOPLE.mara.name),
  kian: streetPrompts(PARTNER_PEOPLE.kian.name),
};

export const PARTNER_STATUS: Readonly<Record<PartnerStatus, string>> = {
  idle: 'Between outings', rendezvous: 'Meet up', following: 'With you', holding: 'Holding position',
  boarding: 'Getting in', riding: 'Riding with you', separated: 'Waiting for you', defending: 'Watching your back',
  downed: 'Needs your help', reviving: 'Helping up', waiting: 'Waiting outside',
  travelling: 'On the way', standby: 'Standing by',
};
