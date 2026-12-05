import type { RareDefinition } from '../../rare-types';
import { l, notice, type Script } from '../lines';

/** LE08 — An Honest Accident. Mara clears two damaged cars from the Civic Hall frontage and has to live with what moving them erased. */
export const LE08: RareDefinition = {
  id: 'LE08', owner: 'mara', region: 'city', title: 'An Honest Accident', location: 'Vesper Civic Hall · bus-bay frontage',
  at: { x: -180, z: -489.5 }, radius: 55, episodes: 3, accent: 0x9a5f7a, contact: 'Rhea Tern · municipal claims clerk',
  cue: 'Hazard lights click on the Civic Hall frontage. A tired driver is waving traffic round two stopped cars.',
  invitation: 'Clear the two cars for Rhea',
  directions: 'Look before you move anything if you want to. Then put each car in its marked lay-by and open the lane.',
  long: {
    revision: 1, followup: 300,
    cast: {
      rhea: { name: 'Rhea Tern', role: 'clerk', color: 0x5b5f73, wardrobe: 'coat' },
      orla: { name: 'Orla Flint', role: 'witness', color: 0x7e6a52, wardrobe: 'slicker' },
      galen: { name: 'Galen Voss', role: 'driver', color: 0x4e5a66, wardrobe: 'overalls' },
      fixer: { name: 'The intermediary', role: 'intermediary', color: 0x3c3a40, wardrobe: 'suit' },
    },
    chapters: [
      { title: 'Clear the road', place: 'Civic Hall bus bay', at: { x: -180, z: -489.5 }, invitation: 'Clear the two cars for Rhea',
        directions: 'Look before you move anything if you want to. Then put each car in its marked lay-by and open the lane.',
        stages: ['scene', 'first', 'offer', 'second', 'settle'] },
      { title: 'What did you actually see?', place: 'Civic Hall forecourt pad', at: { x: -180, z: -492 }, invitation: 'Meet Rhea at the reconstruction pad',
        directions: 'Hear what each of them actually saw, chalk only what you know, and watch the repaired van stop.',
        stages: ['return', 'reconstruct', 'accounts', 'demo', 'terms'] },
      { title: 'The account you can live with', place: 'Civic Hall forecourt pad', at: { x: -180, z: -492 }, invitation: 'Carry out the agreement',
        directions: 'Do what was agreed: say only what is supported at the claims desk, then hand back what each owner releases.',
        stages: ['walkthrough', 'deliver', 'vehicles'] },
    ],
    outcomes: {
      public_account: { title: 'Public account', payout: 260,
        summary: 'A supported account is filed: the lane, the damage, the brakes. Who started it stays marked unknown, because nobody saw.' },
      repair_agreement: { title: 'Repair agreement', payout: 340,
        summary: 'Orla and Galen both signed. Their cars went back to them, the repair was shown to work, and the dispute stays private without pretending it never happened.' },
      clean_story: { title: 'Clean story', payout: 520,
        summary: "The intermediary has a clean form and Mara's sketch. Orla's refusal is on the record next to it." },
      account_incomplete: { title: 'Account incomplete', payout: 0, terminal: true,
        summary: 'Someone died before the account was finished. What was observed is kept; nobody else is allowed to speak for them.' },
      left_unknown: { title: 'Left unknown', payout: 0, terminal: true,
        summary: 'Mara stopped. The cars stay where they were safely cleared, and the notebook lists exactly what is still unknown.' },
    },
  },
};

export const LE08_SCRIPT: Script = {
  'le08.v1.notice': [l('Galen', 'Is she all right? The lady with the cart. Is she all right? Never mind the van.')],
  'le08.v1.accept': [l('Rhea', "Sixty for clearing it, paid when the lane's open. That's for the work. It isn't a verdict on anybody.")],
  'le08.v1.see-van': [notice('Observed', 'Delivery van: front bumper split, left lamp out, stopped a metre into the lane, nose against the hatchback.')],
  'le08.v1.see-hatch': [notice('Observed', 'Parked hatchback: rear quarter pushed in, hazards clicking, both near-side wheels against the kerb.')],
  'le08.v1.see-marker': [notice('Observed · reported · unknown', 'Observed: the street marker is flat. Reported: Galen says it was down already. Unknown: when it fell.')],
  'le08.v1.marked': [notice('Chalk marks', 'Four marks on the road, one at each wheel that touched. Anyone can read them from the pavement.')],
  'le08.v1.offer': [l('Intermediary', "Tidy work. There's extra in it if the second one goes where the form says it was. Nobody's asking you to lie. Just to be tidy.")],
  'le08.v1.recovery': [notice('Scene worker', 'The wreck will not drive. With its lay-by clear, the scene worker rolls it in on skates, slowly, waiting for every gap.')],

  'le08.v2.return': [l('Orla', "Before anybody chalks anything. I heard it, and then I turned round."),
    l('Orla', "I know where the glass stopped. I didn't see where it started.")],
  'le08.v2.admission': [l('Galen', 'I knew it needed work. The pedal went soft last week. I booked it in for Friday.')],
  'le08.v2.overlay-orla': [notice("Orla's account", 'Heard the impact while sweeping. Turned. Saw the van already stopped. Did not see it move.')],
  'le08.v2.overlay-galen': [notice("Galen's account", 'Braking from walking pace. Pedal soft. The van slid the last metre into the hatchback.')],
  'le08.v2.contradiction': [notice('Where the accounts differ', "Orla's account starts after the impact. Galen's starts before it. They do not contradict each other; they cover different seconds.")],
  'le08.v2.demo-fail': [notice('Galen', "It's pulling. It isn't right yet. Don't write down that it's fixed.")],
  'le08.v2.repair': [l('Galen', "I'll pay for her panel and the day she lost. If she wants that. I'm not deciding it for her.")],
  'le08.v2.clean': [l('Intermediary', 'Or: one clean version, one signature, and everybody is paid properly. Your choice entirely.')],

  'le08.v3.recap': [l('Rhea', "What we know, what we don't, and what somebody would like us to say. Three piles. Keep them apart.")],

  'le08.end.public_account': [l('Rhea', "Supported facts only. It'll stand up when somebody leans on it.")],
  'le08.end.repair_agreement': [l('Galen', "Her panel's booked. My brakes get looked at every month now. Thank you.")],
  'le08.end.clean_story': [l('Intermediary', "Clean as a whistle. You'll find I don't forget a favor.")],
  'le08.end.account_incomplete': [notice('Claims file', 'Incomplete. Observed facts kept as written. No one else may speak for the dead.')],
  'le08.end.left_unknown': [l('Rhea', "Then the cars stay where you put them, and I write down what we still don't know. It's a long list.")],
  'le08.return.public_account': [notice('Orla', "Planted something in that bumper. Don't tell Galen. He thinks it was his idea.")],
  'le08.return.repair_agreement': [notice('Galen', "Brakes done. Panel's done. She still won't let me buy her lunch.")],
  'le08.return.clean_story': [notice('Polished notice', "'Single-vehicle fault, fully resolved.' Orla's cart rolls the other way when she sees you.")],
  'le08.return.account_incomplete': [notice('Two old chalk marks', 'Faint, half scrubbed. Nobody has finished the account.')],
  'le08.return.left_unknown': [notice('Claims card', 'Unknown: who started it. Unknown: when the marker fell. Known: the lane is open.')],

  'le08.shared.leave': [l('Rhea', "Go on. What's cleared stays cleared. What we don't know, I'll write down as not known.")],
  'le08.shared.violence': [l('Galen', "Whoa. Put it away. Nobody here's worth that, me least of all.")],
  'le08.shared.casualty': [notice('Claims desk', 'Everything stops. Someone runs for help. What was already written down is kept exactly as it was.')],
  'le08.shared.return-silent': [notice('Kerbside planter', 'A bumper full of soil and two faint chalk marks nobody quite scrubbed away.')],
  'le08.shared.hurt': [notice('Claims desk', 'Hurt people are not asked to perform a statement. What they already said stands; nobody speaks for them.')],
};
