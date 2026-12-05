import type { Vec2 } from './core/types';
import type { IndustrialCast, IndustrialCue, IndustrialLoad, IndustrialMission, IndustrialTarget } from './industrial-types';
import { INDUSTRIAL_CRANE as GANTRY, INDUSTRIAL_POINTS as P } from './industrial-world';

type Performance = readonly [speaker: string, text: string, direction: string];
const cues: IndustrialCue[] = [];
/** These keys are recording identities. Subtitle edits must not rename existing takes. */
function scene(job: string, trigger: string, ...takes: Performance[]): string[] {
  return takes.map(([speaker, text, direction], index) => {
    const id = `ind-${job}-${trigger}-${String(index + 1).padStart(2, '0')}`;
    cues.push({ id, speaker, text, direction, trigger: `${job}:${trigger}` });
    return id;
  });
}
const target = (id: string, label: string, at: Vec2): IndustrialTarget => ({ id, label, ...at });
const offset = (at: Vec2, x: number, z: number): Vec2 => ({ x: at.x + x, z: at.z + z });
const local = (id: string, name: string, at: Vec2, color = 0xc39b56): IndustrialCast => ({ id, name, ...at, behavior: 'local', hp: 100, color });
const heavy = (id: string, name: string, at: Vec2): IndustrialCast => ({ id, name, ...at, behavior: 'bruiser', hp: 88, color: 0x765448 });
const quick = (id: string, name: string, at: Vec2): IndustrialCast => ({ id, name, ...at, behavior: 'quick', hp: 64, color: 0x536774 });
const load = (id: string, label: string, from = GANTRY.pickup as Vec2, to = GANTRY.drop as Vec2, weight = 1.4): IndustrialLoad =>
  ({ id, label, from: { ...from }, to: { ...to }, width: 2.8, depth: 2.2, weight });
const mag = (text: string, direction = 'Dry, practical; working over a quiet yard radio.'): Performance => ['MAGS RUSK', text, direction];
const mara = (text: string, direction = 'Short and exact; no performed toughness.'): Performance => ['MARA VENN', text, direction];
const owen = (text: string, direction = 'A tired checker who trusts a correct count.'): Performance => ['OWEN MARCH', text, direction];
const leah = (text: string, direction = 'Careful, controlled; fear makes her specific.'): Performance => ['LEAH DACRE', text, direction];
const rafe = (text: string, direction = 'Friendly middleman; the threat arrives without a change in volume.'): Performance => ['RAFE SALLOW', text, direction];

/** A separate industrial ledger. The opening campaign and its character fates stay intact. */
export const INDUSTRIAL_MISSIONS: readonly IndustrialMission[] = [
  {
    id: 'first-bell', title: 'First Bell', siteId: 'brine', contact: 'Mags Rusk', payout: 280,
    summary: 'An honest first shift at Brine: inspect the job sheet and rigging, then place two industrial loads with the travelling gantry.',
    briefing: scene('first-bell', 'briefing', mag('You the driver? Mags Rusk. Today you move steel. Nobody needs you to be clever.'), mara('Good. Clever costs extra.'), mag('Read the ticket, check the sling rack, then take the gantry. Two loads. Leave the apron usable.')),
    completion: scene('first-bell', 'completion', mag('Two loads down. Nothing broken. That is a working shift.'), mara('You sound surprised.'), mag('I have employed people before. Your money is on the sheet.')),
    failure: scene('first-bell', 'failure', mag('We stop here. Put yourself back together before you come for another shift.')),
    stages: [
      { id: 'sign-on', action: 'inspect', title: 'Read the ticket and check the rigging', seconds: 2.5,
        detail: 'On foot, use the load ticket and sling inspection point. Stay beside each mark while the inspection completes.',
        targets: [target('load-ticket', 'Load ticket · pump skid and steel casing', P.brineManifest), target('sling-check', 'Sling rack · inspection tags', P.brineMaintenance)],
        completeCues: scene('first-bell', 'inspection', mag('Pump skid first. It is worth more than both our cars. Bring it down level.')) },
      { id: 'first-lifts', action: 'crane', siteId: 'brine', title: 'Land both loads inside their receiving marks',
        detail: 'Use the yellow gantry console. Move the hook over each load, lower and attach it, lift clear, then ease it over the receiving mark. Let the swing settle before lowering and releasing.',
        cues: scene('first-bell', 'crane', mag('The load follows the hook. It does not stop just because you do. Small movements. Let it settle.')),
        loads: [load('pump-skid', 'Bilge-pump skid · 1.4 t'), load('steel-casing', 'Machined steel casing · 1.8 t', { x: 431, z: 56 }, { x: 449, z: 48 }, 1.8)],
        completeCues: scene('first-bell', 'landed', mag('That is the last one. Leave the controls and sign the sheet.')) },
      { id: 'time-sheet', action: 'use', title: 'Sign off the shift', detail: 'Return to the Brine board on foot and collect the recorded shift pay.', targets: [target('shift-sheet', 'First shift · close the work sheet', P.brineBoard)] },
    ],
  },
  {
    id: 'taking-the-strain', title: 'Taking the Strain', siteId: 'brine', contact: 'Mags Rusk', requires: ['first-bell'], payout: 360,
    summary: 'Follow a maintenance round, move a replacement seal kit by hand and land a heavier gearbox. Completing this job opens repeatable legitimate shifts.',
    briefing: scene('taking-the-strain', 'briefing', mag('Gearbox day. Before that, someone has to finish the maintenance sheet.'), mara('Someone being the new person.'), mag('Someone who wants the gearbox to stay above the ground. Yes.')),
    completion: scene('taking-the-strain', 'completion', mag('I can give you regular work. Lift shifts and maintenance rounds. No favors attached.'), mara('Put that last part in writing.'), mag('It is on the board. Read it whenever somebody offers you more.')),
    failure: scene('taking-the-strain', 'failure', mag('The work is stopped. Another attempt starts with the sheet, not with a suspended gearbox.')),
    stages: [
      { id: 'maintenance-round', action: 'inspect', title: 'Complete the three maintenance observations', seconds: 3,
        detail: 'Inspect the console, the service station and the shift log on foot. Each observation needs a few uninterrupted seconds beside its mark.',
        targets: [target('control-check', 'Gantry controls · service inspection', P.brineConsole), target('service-check', 'Service station · leak and wear report', P.brineMaintenance), target('maintenance-log', 'Maintenance log · previous shift notes', P.brineManifest)],
        completeCues: scene('taking-the-strain', 'maintenance', mag('Oil stains are old. That wet edge is new. I will have the fitter deal with it. Bring over the seal kit.')) },
      { id: 'seal-kit', action: 'carry', title: 'Bring the seal kit to the service station',
        detail: 'Pick up the marked case and walk it to the maintenance station. Sprinting, fighting or taking a hit drops it; use the case to recover it.',
        cargo: { id: 'seal-case', label: 'Replacement seal kit', from: offset(P.brineManifest, -4, -2), to: P.brineMaintenance },
        completeCues: scene('taking-the-strain', 'kit', mag('Right kit, right job. Fitter has signed it back to service. Now the heavy one.')) },
      { id: 'gearbox-lift', action: 'crane', siteId: 'brine', title: 'Set the gearbox on its receiving pallet',
        detail: 'Work the gantry from its console. Lift the gearbox clear and take the swing out before placing it fully inside the receiving mark.',
        loads: [load('gearbox', 'Tug reduction gearbox · 2.8 t', GANTRY.pickup, GANTRY.drop, 2.8)],
        completeCues: scene('taking-the-strain', 'gearbox', mag('Good. Leave it there. Somebody else gets to crawl inside that thing.')) },
      { id: 'sign-off', action: 'use', title: 'Close the maintenance sheet', detail: 'Sign out at Brine. Regular crane shifts and maintenance rounds become available alongside the next story job.', targets: [target('maintenance-signoff', 'Close maintenance sheet', P.brineBoard)] },
    ],
  },
  {
    id: 'short-manifest', title: 'Short Manifest', siteId: 'freight', contact: 'Owen March', requires: ['taking-the-strain'], payout: 320,
    summary: 'A freight checker needs an extra set of eyes on a missing load. Compare the receiving records and move his carbon copy to the dispatch handoff.',
    briefing: scene('short-manifest', 'briefing', owen('Mags said you can count without putting your hand out.'), mara('She has only known me two shifts.'), owen('Then make this three. One box left Brine. Freight says two arrived.')),
    completion: scene('short-manifest', 'completion', owen('Same container. Same morning. Somebody got paid twice for something that did not arrive.'), mara('Tell your supervisor.'), owen('His initials are on both copies.', 'Lower, embarrassed by what he has just admitted.')),
    failure: scene('short-manifest', 'failure', owen('I will hold the paperwork. Come back when you can finish it.')),
    stages: [
      { id: 'compare-records', action: 'inspect', title: 'Compare the three receiving records', seconds: 2.5,
        detail: 'Read the clock card, the receiving slip and the dispatch docket. Every record is physically marked on the freight apron.',
        targets: [target('clock-card', 'Clock card · Owen March', P.freightManifest), target('receiving-slip', 'Receiving slip · disputed gross weight', offset(P.freightManifest, 6, 0)), target('dispatch-docket', 'Dispatch docket · duplicate signature', P.freightHandoff)],
        completeCues: scene('short-manifest', 'records', owen('Do not correct the old copy. I need it exactly as he left it.')) },
      { id: 'carbon-copy', action: 'carry', title: 'Move the carbon file to dispatch',
        detail: 'Pick up Owen’s file at the clock-card station and carry it across the apron. Walk; this is the only copy he can still account for.',
        cargo: { id: 'carbon-file', label: 'Owen’s carbon file', from: P.freightManifest, to: P.freightHandoff },
        completeCues: scene('short-manifest', 'copy', owen('I made a second copy for Leah. If they ask, you carried a folder. That is all you know.')) },
      { id: 'freight-payment', action: 'use', title: 'Finish Owen’s shift entry', detail: 'Return to the clock-card station and collect the agreed checking fee.', targets: [target('owen-signoff', 'Owen’s shift entry', P.freightManifest)] },
    ],
  },
  {
    id: 'after-the-whistle', title: 'After the Whistle', siteId: 'brine', contact: 'Rafe Sallow', requires: ['short-manifest'], payout: 780,
    summary: 'Rafe offers cash for an off-book heroin consignment. Taking this assignment means knowingly working for his operation; ordinary legal shifts remain available.',
    briefing: scene('after-the-whistle', 'briefing', rafe('Mags pays you to finish a shift. I pay you to stay ten minutes longer.'), mara('What is in the cases?'), rafe('Heroin. There. Nobody can say I lied to the driver.'), mara('You are buying a lift. You are not buying me.'), rafe('Everybody starts with a sensible distinction.')),
    completion: scene('after-the-whistle', 'completion', rafe('Clean work. Your envelope is heavier than the last one.'), mara('It would need to be.'), rafe('Owen has been bothering people about invoices. Tell him to go home.')),
    failure: scene('after-the-whistle', 'failure', rafe('Work stopped. No receipt, no money. We can discuss another attempt when you are useful.')),
    stages: [
      { id: 'private-ticket', action: 'inspect', title: 'Read Rafe’s private lift ticket', seconds: 2,
        detail: 'Read the off-book order at the manifest desk. The job is criminal; the normal crane and maintenance contracts remain separate.',
        targets: [target('private-lift-ticket', 'Sallow’s off-book lift ticket', P.brineManifest)],
        completeCues: scene('after-the-whistle', 'ticket', mara('No company stamp. Plenty of signatures, though.')) },
      { id: 'bonded-lifts', action: 'crane', siteId: 'brine', title: 'Move Rafe’s two sealed consignments',
        detail: 'Use the gantry to move both sealed cases into their marked receiving areas. The same mass, swing and cargo condition rules apply.',
        loads: [load('sealed-a', 'Sealed contraband consignment A · 1.2 t', GANTRY.pickup, GANTRY.drop, 1.2), load('sealed-b', 'Sealed contraband consignment B · 1.5 t', { x: 432, z: 56 }, { x: 449, z: 47 }, 1.5)],
        cues: scene('after-the-whistle', 'lifts', rafe('Just like your day job. That is the part people find upsetting.')),
        completeCues: scene('after-the-whistle', 'landed', mara('It looks different from down here.')) },
      { id: 'sealed-receipt', action: 'carry', title: 'Carry the sealed receipt to the collection point',
        detail: 'Leave the controls, take the receipt pouch and walk it to the marked service station. Rafe’s own crew takes over the freight.',
        cargo: { id: 'sallow-receipt', label: 'Sealed delivery receipt', from: P.brineManifest, to: P.brineMaintenance } },
      { id: 'cash-envelope', action: 'use', title: 'Collect the off-book payment', detail: 'Meet Rafe at the Brine board and close the job. The industrial ledger records the completed criminal shipment.', targets: [target('sallow-envelope', 'Rafe’s cash envelope', P.brineBoard)] },
    ],
  },
  {
    id: 'dead-weight', title: 'Dead Weight', siteId: 'brine', contact: 'Mags Rusk', requires: ['after-the-whistle'], payout: 520,
    summary: 'Owen has been left under a work tarp. Read the murder scene, preserve his last records and survive the crew sent to take them.',
    briefing: scene('dead-weight', 'briefing', mag('Come to the east apron. Leave the lifting gear alone.', 'No radio manner left; controlled shock.'), mara('Mags?'), mag('It is Owen. Somebody put a work tarp over him like he was a broken motor.')),
    completion: scene('dead-weight', 'completion', mag('He kept a photograph of his daughter inside the clock card. They left him his fucking clock card.', 'Anger arrives after the first sentence; do not shout.'), mara('Leah has his other copy.'), mag('Then find her before they do. I will stay with him.')),
    failure: scene('dead-weight', 'failure', mag('Get clear. We cannot lose somebody else on this apron.')),
    stages: [
      { id: 'owen', action: 'inspect', title: 'Identify the covered body', seconds: 3,
        detail: 'Approach the tarp on foot. Identify Owen without moving him; the marked clock card is beside the body.',
        targets: [target('owen-body', 'Owen March · covered body and clock card', P.brineBody)],
        cues: scene('dead-weight', 'body', mara('That is not a machinery accident.', 'Quiet recognition. No detective flourish.')),
        completeCues: scene('dead-weight', 'identified', mag('No. Somebody hit him until he stopped answering. Then they clocked him out.', 'Flat, struggling to keep the facts in order.')) },
      { id: 'last-records', action: 'inspect', title: 'Recover Owen’s last records', seconds: 2.5,
        detail: 'Read the torn docket near the tarp and the final dispatch entry at the desk. The body stays where it was found.',
        targets: [target('torn-docket', 'Torn docket · Sallow’s collection order', offset(P.brineBody, -3, 3)), target('last-dispatch', 'Final dispatch entry · Leah’s initials', P.brineManifest)],
        completeCues: scene('dead-weight', 'records', mara('They kept the cargo receipt. They missed the carbon underneath.')) },
      { id: 'collection-crew', action: 'fight', title: 'Survive Sallow’s collection crew',
        detail: 'Two men have come for the records. Defend yourself until both attackers are down; ordinary weapons, injury and police consequences still apply.',
        cast: [heavy('collector', 'Sallow’s collector', { x: 446, z: 61 }), quick('runner', 'Sallow’s runner', { x: 455, z: 65 })],
        cues: scene('dead-weight', 'attack', ['COLLECTION CREW', 'Put the papers down. Walk away while you still can.', 'Close, immediate, more impatient than theatrical.'], mara('You already left one person here. That is enough.')),
        completeCues: scene('dead-weight', 'clear', mag('I have called the yard medic. Get the records off this apron.')) },
      { id: 'secure-records', action: 'use', title: 'Secure the records at the shift board', detail: 'Bring the recovered records back to Mags and record Leah’s last known workplace.', targets: [target('owen-records', 'Mags · preserve Owen’s records', P.brineBoard)] },
    ],
  },
  {
    id: 'witness-payroll', title: 'A Witness on the Payroll', siteId: 'freight', contact: 'Leah Dacre', requires: ['dead-weight'], payout: 650,
    summary: 'Reach Owen’s surviving colleague, clear the collection crew and walk her out of the freight apron. Then take her statement to Union Garage.',
    briefing: scene('witness-payroll', 'briefing', leah('Do not say my name across the yard. They have my rota.'), mara('Mags sent me.'), leah('Owen said the same thing about the last driver.')),
    completion: scene('witness-payroll', 'completion', mag('Leah is with our people. She gets to decide when she speaks.'), mara('She already decided. That is her statement.'), mag('Then we keep her alive long enough to give it again.')),
    failure: scene('witness-payroll', 'failure', mag('The route is not clear. We start the handover again when it is.')),
    stages: [
      { id: 'leah-contact', action: 'use', title: 'Find Leah at the receiving point',
        detail: 'Reach Leah on foot at the freight handoff and hear what she saw.', targets: [target('leah-contact', 'Leah Dacre · receiving desk', P.freightHandoff)],
        cast: [local('leah', 'Leah Dacre', offset(P.freightHandoff, 0, -2), 0x73958d)],
        completeCues: scene('witness-payroll', 'testimony', leah('Sallow held his hands. The other one did the hitting. I remember that because I kept looking at the clock.', 'A direct witness account. Let the last detail come reluctantly.'), mara('Stay behind me. We are leaving.')) },
      { id: 'freight-attackers', action: 'fight', title: 'Clear the men blocking the exit',
        detail: 'Defend the receiving apron. Leah remains behind the desk while you deal with the two attackers.',
        cast: [heavy('yard-man', 'Sallow’s yard man', { x: 357, z: -334 }), quick('tally-man', 'Sallow’s tally man', { x: 368, z: -334 })],
        cues: scene('witness-payroll', 'attack', ['COLLECTION CREW', 'She is staying for the next shift.', 'A bad excuse delivered as an order.'], mara('Then put me down as sick.')) },
      { id: 'leah-escape', action: 'escort', title: 'Walk Leah to the safe freight exit',
        detail: 'Stay on foot and within earshot. Leah follows you to the marked street exit and stops if you leave her behind. Mags’s people handle her onward transport.',
        escort: 'leah', destination: target('leah-exit', 'Leah’s safe handover · freight exit', P.freightEscape),
        cast: [local('leah', 'Leah Dacre', P.freightHandoff, 0x73958d)],
        cues: scene('witness-payroll', 'walk', leah('I can walk. Just do not disappear around a corner.'), mara('I am right here.')),
        completeCues: scene('witness-payroll', 'safe', leah('Tell Mags I am not changing what I saw. Not for a new job. Not for anything.')) },
      { id: 'statement-handover', action: 'use', title: 'Take Leah’s statement to Union Garage',
        detail: 'Leah’s escape is complete. Travel to Union Garage by any ordinary route, get out and hand her written statement to Mags.',
        targets: [target('leah-statement', 'Union Garage · Leah’s written statement', P.unionHandoff)],
        completeCues: scene('witness-payroll', 'statement', mara('She wrote it herself. Keep it with Owen’s copies.')) },
    ],
  },
  {
    id: 'pressure-test', title: 'Pressure Test', siteId: 'scrapworks', contact: 'Mags Rusk', requires: ['witness-payroll'], payout: 850,
    summary: 'Sallow’s men are collecting the second ledger at Quinn’s reclamation yard. Break through them and recover the record of the payments.',
    briefing: scene('pressure-test', 'briefing', mag('Owen kept a second ledger at Quinn’s. Collection money, names, everything the office copy left out.'), mara('And Sallow knows.'), mag('His men are there. Quinn’s people have cleared out. Get the book before they take it.')),
    completion: scene('pressure-test', 'completion', mara('The driver’s fee is in here. Mine.'), mag('You wanted the whole book.'), mara('I did. Keep the page.')),
    failure: scene('pressure-test', 'failure', mag('Fall back. The yard is still theirs. We need you alive for another attempt.')),
    stages: [
      { id: 'reclamation-gate', action: 'inspect', title: 'Read the collection notice', seconds: 2,
        detail: 'Inspect the notice at Quinn’s front gate. It identifies the ledger collection and the men waiting inside.',
        targets: [target('collection-notice', 'Quinn’s gate · collection notice', P.scrapGate)],
        completeCues: scene('pressure-test', 'notice', rafe('You had a good arrangement, Mara. You moved a box. You got paid.'), mara('Owen did not get an arrangement.')) },
      { id: 'ledger-crew', action: 'fight', title: 'Break through the ledger crew',
        detail: 'Three attackers hold the open reclamation apron. Defend yourself and clear them before approaching the evidence desk.',
        cast: [heavy('press-man', 'Sallow’s press man', { x: 511, z: -187 }), quick('bookkeeper', 'Sallow’s bookkeeper', { x: 530, z: -185 }), heavy('gate-man', 'Sallow’s gate man', { x: 522, z: -169 })],
        cues: scene('pressure-test', 'fight', ['COLLECTION CREW', 'You brought this to our gate. Finish it here.', 'Breathless anger; no triumphant combat scream.']),
        completeCues: scene('pressure-test', 'clear', mara('The apron is clear. I am going for the book.')) },
      { id: 'duplicate-ledger', action: 'inspect', title: 'Read and recover the duplicate ledger', seconds: 3,
        detail: 'Inspect the evidence desk. Owen’s duplicate links the illegal freight payments, Mara’s lift fee and the men who collected him.',
        targets: [target('duplicate-ledger', 'Evidence desk · Owen’s duplicate ledger', P.scrapLedger)],
        completeCues: scene('pressure-test', 'ledger', mara('Same names on the freight, the cash and the collection. They kept better books than we do.')) },
      { id: 'ledger-delivery', action: 'use', title: 'Bring the ledger to Union Garage', detail: 'Leave Quinn’s yard, travel to Union Garage and hand over the recovered ledger on foot.', targets: [target('ledger-handover', 'Union Garage · recovered payment ledger', P.unionHandoff)] },
    ],
  },
  {
    id: 'last-signature', title: 'Last Signature', siteId: 'union', contact: 'Mags Rusk', requires: ['pressure-test'], payout: 900,
    summary: 'Decide what happens to the ledger: authorize its release, including Mara’s paid drug lift, or sell the original to Sallow for a larger dirty payoff. Leah keeps her own testimony.',
    briefing: scene('last-signature', 'briefing', mag('The paper is ready. Your lift is in it. Nobody is cutting that page out.'), mara('And the other envelope?'), mag('Sallow sent twenty-four hundred. He wants the original back.'), mara('Leah is not part of this deal.'), mag('She never was. Her statement belongs to her. This signature belongs to you.')),
    completion: scene('last-signature', 'completion', mag('The next shift is still coming. There is work on the board when you want it.')),
    failure: scene('last-signature', 'failure', mag('Nothing signed. The decision waits until you come back.')),
    stages: [
      { id: 'read-the-file', action: 'inspect', title: 'Read the complete case file', seconds: 3,
        detail: 'Read the file before choosing. It records the contraband shipment, Owen’s murder, Leah’s statement and Mara’s payment.',
        targets: [target('complete-file', 'Case file · no pages removed', P.unionHandoff)],
        completeCues: scene('last-signature', 'file', mara('I thought the first envelope bought ten minutes.'), mag('It did. Everything after that was interest.')) },
      { id: 'signature', action: 'choice', title: 'Choose what happens to the ledger',
        detail: 'Walk to one of the two marked envelopes and use it. RELEASE records Mara’s involvement and pays $900 from the worker fund. SELL returns the original to Sallow for $2,400. The decision is final for this shift.',
        choices: [
          { id: 'release-ledger', label: 'RELEASE · authorize the complete file · $900', ...offset(P.unionHandoff, -6, 1), payout: 900,
            outcome: 'Released Owen’s complete ledger, including Mara’s contraband lift. Leah’s testimony remains her own. Worker fund paid $900.',
            cues: scene('last-signature', 'release', mara('Send it. My invoice stays in.'), mag('There will be questions.'), mara('For once, they can ask the person who did it.')) },
          { id: 'sell-ledger', label: 'SELL · return the original to Sallow · $2,400', ...offset(P.unionHandoff, 6, 1), payout: 2400,
            outcome: 'Sold Owen’s original ledger back to Sallow for $2,400. Leah kept her testimony; Mara accepted the hush money.',
            cues: scene('last-signature', 'sell', rafe('I knew we could stay professional.'), mara('You bought the paper. Nothing else.'), mag('You can still work here. We just will not mistake it for loyalty.', 'No sermon. Tired disappointment, stated once.')) },
        ] },
    ],
  },
  {
    id: 'crane-shift', title: 'Working the Hook', siteId: 'brine', contact: 'Mags Rusk', requires: ['taking-the-strain'], repeatable: true, payout: 240,
    summary: 'Repeatable legal work: land three ordinary industrial loads. Cargo condition affects the shift pay; the freight has no criminal connection.',
    briefing: scene('crane-shift', 'briefing', mag('Three ordinary loads. Printed ticket, proper pay. The city does still have those.')),
    completion: scene('crane-shift', 'completion', mag('Freight down, sheet closed. There is another shift when you want one.')),
    failure: scene('crane-shift', 'failure', mag('That shift is stopped. Come back when you are ready to finish a whole one.')),
    stages: [
      { id: 'routine-loads', action: 'crane', siteId: 'brine', title: 'Land the three shift loads',
        detail: 'Work from the gantry console. Control the swing, place every load inside its receiving mark and release gently for the best condition payment.',
        loads: [load('motor-pallet', 'Rebuilt motor pallet · 1.7 t', GANTRY.pickup, GANTRY.drop, 1.7), load('pipe-fittings', 'Flanged pipe fittings · 1.1 t', { x: 432, z: 56 }, { x: 448, z: 47 }, 1.1), load('deck-winch', 'Deck winch · 2.2 t', { x: 431, z: 48 }, { x: 448, z: 55 }, 2.2)] },
      { id: 'routine-pay', action: 'use', title: 'Close the crane shift', detail: 'Return to the Brine board and close the completed three-load ticket.', targets: [target('crane-timesheet', 'Crane shift · sign for pay', P.brineBoard)] },
    ],
  },
  {
    id: 'maintenance-round', title: 'Keep It Running', siteId: 'brine', contact: 'Mags Rusk', requires: ['taking-the-strain'], repeatable: true, payout: 170,
    summary: 'Repeatable legal work: inspect the working apron, bring the fitter a service case and finish the maintenance record.',
    briefing: scene('maintenance-round', 'briefing', mag('The glamorous round. Read the notes, check the service points, bring the case. Try not to become management.')),
    completion: scene('maintenance-round', 'completion', mag('Nothing exciting happened. On a maintenance sheet, that is a compliment.')),
    failure: scene('maintenance-round', 'failure', mag('The round is unfinished. We will put it back on the board.')),
    stages: [
      { id: 'routine-inspections', action: 'inspect', title: 'Inspect the three service points', seconds: 3,
        detail: 'Read the shift notes, inspect the controls and check the maintenance station. Stay beside each marked point until its observation is complete.',
        targets: [target('routine-notes', 'Previous shift · maintenance notes', P.brineManifest), target('routine-controls', 'Gantry controls · visual inspection', P.brineConsole), target('routine-service', 'Service station · wear report', P.brineMaintenance)] },
      { id: 'routine-service-case', action: 'carry', title: 'Bring the fitter the service case',
        detail: 'Carry the marked case from the manifest station to the fitter’s receiving mark. Walking keeps the case in hand.',
        cargo: { id: 'service-case', label: 'Fitter’s service case', from: P.brineManifest, to: P.brineMaintenance } },
      { id: 'routine-signoff', action: 'use', title: 'Sign the maintenance record', detail: 'Close the completed service round at the Brine board.', targets: [target('routine-signoff', 'Maintenance round · sign for pay', P.brineBoard)] },
    ],
  },
];

/** Gameplay-triggered pickups share the mission cue catalogue and future asset keys. */
export const INDUSTRIAL_BARKS: Readonly<Record<string, readonly string[]>> = {
  'crane-attached': scene('pickup', 'crane-attached', mag('You have it. Lift clear before you travel.')),
  'crane-settled': scene('pickup', 'crane-settled', mag('On the mark. That one is down.')),
  'crane-sway': scene('pickup', 'crane-sway', mag('Too much swing. Ease off and give it time.')),
  'crane-miss': scene('pickup', 'crane-miss', mag('That is outside the receiving mark. Pick it back up.')),
  'crane-damaged': scene('pickup', 'crane-damaged', mag('I heard that. Check the condition before you move it again.')),
  'crane-exit': scene('pickup', 'crane-exit', mag('Controls are yours when you come back. The job is still open.')),
  'cargo-dropped': scene('pickup', 'cargo-dropped', mara('Dropped it. Give me a second.')),
  'witness-wait': scene('pickup', 'witness-wait', leah('Wait. I cannot see you.')),
  'witness-hurt': scene('pickup', 'witness-hurt', leah('I am hit. Do not leave me here.', 'Pain cuts the breath; do not turn it into an action bark.')),
  'job-abandoned': scene('pickup', 'job-abandoned', mag('All right. I am closing that ticket. No completed shift, no shift pay.')),
};

export const INDUSTRIAL_CUES: readonly IndustrialCue[] = cues;
export function industrialCue(id: string): IndustrialCue | undefined { return INDUSTRIAL_CUES.find(cue => cue.id === id); }
export function industrialMission(id: string): IndustrialMission | undefined { return INDUSTRIAL_MISSIONS.find(mission => mission.id === id); }
