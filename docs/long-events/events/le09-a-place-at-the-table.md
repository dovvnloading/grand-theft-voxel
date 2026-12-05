# LE09 — A Place at the Table

[Collection and shared rules](../README.md)

**Implemented.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. Mara · Crown Hill · three chapters of **11 + 12 + 13 = 36 active minutes**. Each promised return requires 5 eligible minutes plus departure and return. These are unmeasured pacing and budget proposals.

## Promise and cast

Service cars and folding furniture turn a corner of Highwater Gardens into a secret staff banquet. Mara makes it possible. A wealthy widow arrives early and asks to stay. When a contractor demands the money that paid for supper, the player already knows who would lose their place. The kindness is real; so is the money taken without permission.

| New adult character | Role and contradiction |
| --- | --- |
| Esther Mott | Staff organizer; diverted an envelope against withheld wages and refuses another employer's performance of generosity. |
| Sabine Merrit | Wealthy widow; lonely enough to ask for a seat, implicated in the office that approved delaying staff pay. |
| Arlo Cates | Gilt contractor; must recover the envelope and keep the dispute quiet, but can accept an actual settlement. |

Reference anchor: **highwater-gardens / Highwater Gardens, (-360, -575)** from [city-content.ts](../../../game/city-content.ts). The table, chairs, service-car bays and supper counter are new offsets awaiting gameplay review. Reserve one garden-edge apron and its access path. Leave the fountain, through path, roads and campaign entrances usable. No mansion interior, infiltration system or permanent public-access restriction is required.

## Discovery and eligibility

Esther tries to fit a table into a car whose owner insists it scratches the upholstery. Somebody rehearses an absurdly formal seating announcement. Apply shared Mara peaceful-play, rare-cadence and footprint gates. Explain that the banquet happens on the agreed final visit, not when a hidden real-time clock expires. Passing the invitation does not cancel anyone's meal.

## Chapter 1 — The chairs are the invitation, 11 minutes

Place folding furniture, park two authorized service cars and create an accessible walking gap. A loaner handles transport; money and a cargo vehicle are unnecessary. Physically test arrivals by driving one car through, then walking with Esther carrying a tray. Revise an obstructed arrangement; there is no invisible decoration score.

Choose seats by stated needs rather than status. One worker wants to face the city; another wants to sit beside the person whose shift they always cover. Esther keeps the head position empty. Mara can take a place or keep working. Both affect a later invitation, never a mandatory reward.

Esther pays a supplier from an event envelope, turning its monogram toward the table. She says the staff already earned it. Record that claim and the actual $180 expenditure. Finish with a rehearsal supper: imperfect furniture, one good tablecloth, and a view the staff normally see only while serving.

## Chapter 2 — An unexpected guest, 12 minutes

Sabine arrives early, mistakes Mara for the organizer and asks to sit. Esther decides whether to admit her; Mara can explain, advocate or respect refusal. Admission is not required to complete the story. A refused Sabine speaks from the public path without occupying a staff chair.

Serve a practice meal while hearing both accounts. Sabine approved “temporary adjustments” to household expenses; Esther names the unpaid hours. The envelope belongs to Sabine's office, and its remaining balance is held. Esther admits taking it. Sabine's loneliness neither absolves her nor prevents a changed arrangement.

Arlo arrives for the funds. Pause the meal and place the disclosed ledger on the table, privately return the remaining envelope, or hear a hush-up offer. Staff choose whether their names may be public; Sabine can accept accountability or a limited private resolution. Nobody must make a public confession. **Settle wages, envelope funds, reimbursements and consent in this chapter**, recording actual transactions together. Only Mara's fixed completion fee remains reserved. Agree what the evening will be; Arlo cannot reopen the bargain at the meal.

## Chapter 3 — Sit down, 13 minutes

Run the evening under the chosen terms. Bring guests through the staged parking route, distribute the meal and seat consenting participants. A late arrival requires a meaningful revision: move Mara's chair, add a borrowed one or leave Sabine on the edge. Seating is not a test of social worth.

The late arrival is a staff driver who has finally finished the shift everyone else is celebrating. They need a real chair and will not eat standing behind the guests. Ask the affected people before revising seats, fetch the authorized spare chair or give up Mara's place, then clear the service car out of the view. The worker physically joins or declines the revised table; a prompt cannot stand in for arrival.

Arlo supplies only the already agreed receipt, with no new offer. **Esther decides whom to welcome.** She can invite Mara, invite Sabine, preserve a previous refusal or keep the spare place for a colleague. Her stated wishes and actual promises kept or broken control those responses, never the amount paid. Threatened or publicly exposed staff cannot be treated as reconciled. An offered chair can be declined without undoing settlement. End with the actual occupied and empty places; payment buys neither welcome nor absolution. Let the player remain for a short optional meal without declaring the city's class conflict solved.

## Outcomes and memory

| Canonical key | Cash and compromise | Persistent result |
| --- | --- | --- |
| collective_settlement | $340 once. Disclosed wages and envelope spending reconcile in the event account; staff choose public wording. | Shared table and staff-written notice. Sabine's place exists only if invited. One meal token; Esther recognizes Mara's actual role. |
| private_restitution | $300 once. Return the balance and settle spending from an agreed event fund; record the private wage agreement. | Smaller table without employer plaque. Sabine and Esther retain different accounts. One meal token; unresolved workplace tensions stay named. |
| quiet_sponsorship | $420 once. Staff explicitly accept paid quiet and its publicity limit. | Better furniture and sponsor card. Some workers decline attendance; empty places persist. Arlo recognizes reliability without granting immunity. |

Optional contribution is $40, displayed before spending, and cannot purchase agreement. The notebook records expenses, reimbursement, wages actually settled, publicity consent and attendance. Revisiting the table is aftermath, not a fourth chapter.

## Interruptions and durable facts

Suspend during setup or after a completed serving/settlement step. Keep consent, money and seats. Withdrawal releases the public path and records the interrupted banquet; it cannot cause unseen reconciliation. Injury/recovery retains spending and damage. A lost event car receives an acknowledged replacement; destroyed food or furniture reduces the setting instead of returning as a perfect party.

Weapons, assault and pursuit follow normal law; endangered guests withdraw. Harming Arlo does not settle the envelope. Incapacitated or dead guests cannot consent, attend or deliver warm return lines. A principal death produces casualty closure with remaining funds held accurately. Starting the meal before chapter three gives no finale. A stolen chair cannot count as an arrived guest.

Persist LE09: chapter, stageId, actorStatus, layout, vehicleIds, guestInvitations, invitationResponses, seatAssignments, envelopeBalance, expensePaid, wageSettlement, publicityConsent, contributionPaid, financesSettled, lateDriverArrived, seatingRevisionConsents, estherWelcomeDecisions, attendance, terminalOutcome, aftercare and effects. Commit wage/envelope settlement and consent in chapter two. Full completion pays rare_pay_le09_2 once and commits actual attendance and table dressing, with separate contribution and meal-token receipts. Reload cannot reimburse $180 twice, reopen the deal or recreate an excluded guest.

Normally completed chapters one and two receive zero-cash receipts rare_pay_le09_0 and rare_pay_le09_1. Full three-chapter completion awards its authored payout through rare_pay_le09_2. Terminal withdrawal or casualty during active chapter index i settles only that reached chapter with the receipt for that existing index (0, 1 or 2), paying zero. Commit an immutable terminal outcome at the same time; unvisited chapters receive no settlement or receipt and cannot start. If closure occurs between visits, preserve existing receipts without creating one for the unstarted appointment. Never fabricate completion of unplayed chapters to satisfy receipt ordering.

## Production and text-only beats

Reuse vehicles, boarding, prop positioning, food presentation, captions and wanted responses. New assets: folding table, place settings, envelope and three notices. New behavior: invitation/seat consent and a finite event account. Declared exception: seven actors—Esther, Sabine, Arlo, three seated adult staff and the late-arriving staff driver—plus two cars and sixteen props. The seventh person makes the seating revision real without replacing an established guest. At most two actors move simultaneously; no extra simulated audience is needed. Aftermath uses two residents. Caption the table argument, envelope claim, Sabine's request, delayed wages, chapter-two settlement, actual late arrival, requested seat revision and Esther's independent welcome/refusal. No chapter-three bargaining or last-offer cue remains. Muted audio must retain the full story.

## Behavioral acceptance examples

- Refusing Sabine a seat preserves a complete settlement route.
- Changing publicity terms requires affected living staff to agree again.
- Destroyed food reduces the setting and cannot be reported as served.
- No money or owned car is needed to host and settle the event.
- Reload preserves envelope spending, attendance and the single meal token.
- Violent closure contains no fabricated reconciliation or falsely occupied seat.
