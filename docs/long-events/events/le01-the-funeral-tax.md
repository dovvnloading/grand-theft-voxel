# LE01 — The Funeral Tax

[Collection and shared rules](../README.md)

**Implemented.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. Mara · Breakwater · three chapters of **11 + 12 + 13 = 36 active minutes**. Each return is ready after 5 eligible free-roam minutes plus departure and return; no standing wait. Durations and budgets are unmeasured starting targets.

## Promise and place

Mara helps a family give a retired dock worker the send-off he requested: a slow procession of ordinary cars and a meal beside the water. The sponsor has already paid the bill. Only after Mara has met the passengers and made their procession work does she learn that the payment buys the adult son's future labor. The choice concerns arrangements she helped make.

| New adult character | Role and contradiction |
| --- | --- |
| Lenora Vey | The widow organizing the gathering; wants independence but refuses to call the sponsor's earlier kindness imaginary. |
| Jonah Vey | Her adult son, a crane apprentice; volunteered before understanding how much future labor the sponsor expected. |
| Garin Halden | Hookline's funeral sponsor; remembers the dead man's jokes and expects affection to justify his terms. |

Reference anchor: **ship-repair / Brine Ship Repair, (440, 65)**. The concluding gathering uses **ferry-terminal / South Ferry Terminal, (-360, 65)**. Both are public forecourts in [city-content.ts](../../../game/city-content.ts). A photograph stand, chairs, envelope board and procession bays are **new proposed offsets**, awaiting collision and visibility review. Reserve the active apron, arrival bay and next convoy segment; never the ferry boarding pad, an entire public road, or essential service. No coffin-driving stunt or body cargo is involved.

## Discovery and eligibility

Lenora ties identical cream ribbons to mismatched cars. One driver refuses the front position and moves a chair instead. Offer after the shared eligibility gate, with Mara on foot and no competing activity using the forecourt. The invitation explains three visits and supplies a loaner. Passing creates no missed funeral. The procession begins only after explicit final-visit acceptance; real-world time cannot run it without the player.

## Chapter 1 — Make room, 11 minutes

Inspect the photograph and handwritten route, meet the principals, and stage two borrowed cars. Lenora wants workmates first; Garin wants his immaculate sedan behind the photograph. Jonah wants his father's coat visible on an empty chair. Assign available passenger seats and parking positions through reversible choices, then physically move cars into validated bays. Nobody boards a moving vehicle; refusing a seat exposes another arrangement.

Drive a rehearsal with two consenting drivers. Stop at a regroup point, let an ordinary delivery through, then return the cars with their existing damage. Losing the group makes it wait at the next safe bay. The longer route gives Lenora a waterfront view; the shorter suits a tired passenger. Neither is the moral answer.

Garin removes his company name from a ribbon and puts it on the envelope board. Jonah signs an apparently modest acknowledgement. Its wording is readable now: foreshadowing does not require a hidden collectible. Finish with the empty chair and coat still between the working cars.

## Chapter 2 — What was paid for, 12 minutes

Jonah is washing Garin's sedan instead of helping Lenora. His acknowledgement makes future callouts payment for the funeral advance. He says he agreed; Lenora says one shift is not every shift. Garin offers a bigger gathering if Mara persuades them to keep his banner.

Compare three clearly labelled commitments, let each principal speak without interruption, and move sponsor chairs and cars out of the plan if the family prefers something smaller. The interaction is **renegotiating a physical procession and its obligations**, not discovering a receipt that makes the problem disappear. Garin's earlier contribution and his present demand remain true.

Ask whether the family prefers a quiet settlement, an independent gathering, or open sponsorship. Lenora and Jonah must both consent; a refusal exposes a revision. Their fund covers baseline costs. An optional Mara contribution is exactly $60, displayed before commitment and never required. **Settle the actual money and family obligations here**, atomically with the agreed terms and consent; only Mara's fixed completion fee waits for the final visit. Place the agreed route card in the lead car. The return is promised without another random draw or a second round of bargaining.

## Chapter 3 — The people behind you, 13 minutes

Reassemble the agreed vehicles, board consenting passengers and load the actual photograph, folding chair and coat. Drive to South Ferry. At two regroup points, account for the cars and their passengers; normal traffic can separate the procession, requiring a safe hold or the rehearsed alternate approach. Garin drives in his already agreed place. Wait, signal and reposition authorized event cars without forcing an emergency stop. There is no perfect-driving score or timer that kills a mourner.

**No one reopens the financial bargain.** The climax is bringing these particular people and belongings together. At arrival, identify which car holds the chair, unload it and let Lenora choose which of two validated positions faces the water. Jonah brings the same coat, with any actual damage or loss acknowledged. Place the photograph, release the drivers and leave the empty chair among the occupied ones. If Mara lost the group, resolve who arrived and who still waits before claiming completion. The fixed terms stand; payment cannot change where Lenora chooses to sit. Allow departure without a compulsory eulogy.

## Outcomes and persistent memory

| Canonical key | Settlement | Observable result |
| --- | --- | --- |
| quiet_settlement | Family accepts a disclosed finite obligation; Mara receives $300 once. Optional $60 contribution reduces that obligation. | Modest gathering without banner; Jonah names when his obligation ends. A later chair bears only his father's name. |
| independent_procession | Return sponsor assets and accept a smaller gathering; $260 once. | Borrowed chairs and the chosen car order appear in a small anniversary display. Jonah greets Mara without checking Garin. One free event-vehicle recovery favor. |
| sponsored_procession | Family explicitly accepts Garin's larger arrangement; $420 once. | Better chairs and Hookline sponsor plate persist. One event-local parking favor; Jonah acknowledges its price. No wanted immunity or campaign protection. |

The notebook records consent, contributions, obligations and the route actually completed. A brief return interaction is aftermath, not chapter four. Violent or unresolved closures cannot produce smiling reunited mourners.

## Interruption and persisted contract

Suspend at staging, regroup or the agreement table; retain seats, vehicle condition and contributions. Departure before commitment releases the footprint. Explicit abandonment records withdrawal and returns unspent event funds; it does not secretly hold the funeral. Injury/recovery resumes at the last safe bay with observed injuries retained. A wrecked loaner gets one replacement arrangement with the loss acknowledged; repeated deliberate destruction closes the visit. Never confiscate the player's vehicle.

Threats, gunfire and witnessed collisions use ordinary crime/wanted rules. Pursuit disperses the gathering to safe waiting states. Incapacitating Garin does not erase the obligation or count as negotiation. A principal's confirmed death closes as casualty; survivors describe witnessed facts. Reaching the ferry alone cannot finish or pay.

Persist LE01: chapter, beat, accepted, actorStatus, chosenRoute, convoyVehicleIds, vehicleCondition, seatAssignments, arrangement, familyConsent, contributionPaid, funeralTermsSettled, chairCustody, coatCustody, photographCustody, chosenChairPosition, regroupIndex, terminalOutcome, callbackVariant and claimedEffects. Financial terms and family consent commit in chapter two with their effect receipts. Full completion pays rare_pay_le01_2 once and commits actual arrivals and callback together; LE01:recovery-favor remains a separate effect. Reload cannot reopen settled terms, restore lost belongings, duplicate a loaner or pay another ending.

Normally completed chapters one and two receive zero-cash receipts rare_pay_le01_0 and rare_pay_le01_1. Full three-chapter completion awards its authored payout through rare_pay_le01_2. Terminal withdrawal or casualty during active chapter index i settles only that reached chapter with the receipt for that existing index (0, 1 or 2), paying zero. Commit an immutable terminal outcome at the same time; unvisited chapters receive no settlement or receipt and cannot start. If closure occurs between visits, preserve existing receipts without creating one for the unstarted appointment. Never fabricate completion of unplayed chapters to satisfy receipt ordering.

## Production and text-only beats

Reuse vehicles, passenger boarding, navigation, combat, captions and crew wardrobe. New work: two-car convoy control, safe regroup bays, agreement board, custody of three memorial objects and three aftermath arrangements. Peak proposal: six owned actors and twelve small props. Declared exception: three vehicles support Mara's lead car and two followers; parked setup reuses those identities. Stage movement between validated regroup bays instead of simulating another background procession. Callbacks use two residents and static dressing. Caption invitation, chair explanation, seat refusal, advance revealed, chapter-two settlement, actual regroup, chair/coat arrival, Lenora's placement choice, withdrawal and each return. There is no final-offer cue. Future VO is optional for comprehension.

## Behavioral acceptance examples

- Inspecting the acknowledgement early changes later recognition, never its undisclosed terms.
- A separated convoy waits safely without inventing a crash or delivered passenger.
- Zero cash and no owned car permit every family-approved outcome.
- Reloading after a contribution retains its value and never charges it twice.
- A dead or incapacitated principal cannot provide retrospective consent or celebratory dialogue.
- Crossing the end marker alone requires a truthful partial closure, not full payment.
