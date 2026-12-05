# LE07 — The People's Property

[Collection and shared rules](../README.md)

**Implemented.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. Mara · Municipal Core · three chapters of **11 + 12 + 12 = 35 active minutes**. Returns require 6 eligible free-roam minutes and leaving the scene. Timings and quantities below are design targets, not measured results.

## Promise and cast

A lost-property sale becomes several contested reunions. Mara sorts objects that seem worthless until their owners explain them. The clerk has broken rules to keep the shelves full; a persuasive dealer calls that corruption while preparing to buy everything cheaply. The emotional centerpiece is a cassette player and the tape inside it: two people can truthfully call the same parcel theirs.

| New adult character | Role and contradiction |
| --- | --- |
| Miriam Keswick | Lost-property clerk; quietly diverted storage fees to prevent disposal and now needs the sale to hide the shortfall. |
| Otto Brenn | Repair worker claiming a cassette player he rebuilt; its condition matters more than its market price. |
| Agnes Tolliver | Claims the tape inside, containing an ordinary family conversation; she distrusts a process that treats it as an accessory. |
| Lyle Dray | Dealer buying unclaimed lots; understands the paperwork and uses that expertise selectively. |

Reference anchor: **civic-hall / Vesper Civic Hall, (-200, -495)**; optional records desk approach **dispatch-archive, (-360, -415)**, from [city-content.ts](../../../game/city-content.ts). Use a new covered pop-up counter on the Civic Hall forecourt, outside existing interior transitions. Proposed shelf, claim table, three parcel bays and sale bell need local placement review. Lease their working space, not public queues, Sleeping Car's curb or campaign pads. Fictional sale terms are game rules, not real legal advice.

## Discovery and eligibility

Mara hears a sale bell followed by Miriam apologizing for ringing it too early. A carefully labelled lunch tin sits among cheap appliances. The invitation offers temporary sorting work and says nothing will be sold until the return appointment. Standard owner, peaceful-play and footprint gates apply. Ignoring it causes no unseen disposal. Acceptance fixes three parcel identities and their histories.

## Chapter 1 — Everything has a label, 11 minutes

Carry three bounded parcels from the trolley to labelled shelf positions: the cassette player, a tool roll and a hand-painted folding sign. Read labels, inspect physical wear and ask how each reached the store. One label describes an object by color although the color has been painted over. The player can correct observed descriptions but cannot infer an owner from a random success roll.

Otto demonstrates the player's repaired handle with a gentle movement; Agnes recognizes the tape's handwritten side label. Let them explain separately. Listening to the family recording is optional and never required to surrender privacy. A transcript card confirms only the permitted identifying detail. Mara can isolate the tape from its player with explicit consent from both claimants; until then, hold the combined parcel.

Lyle offers to buy the lot unopened. Miriam urges Mara to keep its contents together. Finish by choosing which parcels need further claims and physically placing them in a held bay. An empty shelf outline shows what immediate sale would have removed.

## Chapter 2 — What keeping things costs, 12 minutes

Miriam's storage-fee account does not cover the objects she preserved. She admits using one day's fees to prevent another day's disposal. That does not prove Otto or Agnes own everything they claim. At the archive approach, read the limited intake summaries Miriam supplies; they clarify custody, not the entire campaign's corruption.

Return and let the claimants demonstrate the objects' distinctive uses. Otto can identify a repaired latch and Agnes can identify the tape without playing its private content. The tool roll has an indisputable separate owner, represented by a signed pickup authorization. The folding sign remains genuinely disputed: its former owner gave it away, but disputes whether that included the painted design. The notebook preserves this uncertainty instead of awarding a false “truth found” stamp.

Lyle proposes a bulk purchase that would clear Miriam's shortage while including contested property. Decide whether to organize an open return counter, negotiate private releases, or allow a reduced sale containing only items whose disposition is explicitly settled. Fix consent and custody before scheduling the sale meeting.

## Chapter 3 — Ring the bell for somebody, 12 minutes

Set the final counter layout and walk claimants through it. For public returns, distribute the uncontested tools, separate the cassette player and tape with recorded agreement, and designate the disputed sign as held or jointly released. For private settlements, get each affected person's acceptance, settle displayed amounts from the event fund and hand objects to their actual recipients. For sale, remove excluded parcels from Lyle's loading space before he pays.

Miriam asks Mara to leave one small intake shelf standing even if the counter closes. Lyle offers a last premium to include the disputed sign; the choice names who has not agreed. Taking it is a knowingly compromised disposition, not a lucky bid. End with Agnes placing the tape in her own bag, Otto carrying a now-silent player, or the accurate alternate outcomes if those transfers were refused. The bell marks the conclusion; it never triggers ownership by itself.

## Outcomes and memory

| Canonical key | Settlement | Persistent result |
| --- | --- | --- |
| open_returns | $300 once; event proceeds cover the basic shortfall and held items remain held. | Staffed return shelf, corrected descriptions and an empty outline for the separated cassette parcel. One free event-local parcel-holding favor. Miriam greets Mara by name. |
| private_settlements | $360 once; disclosed finite settlements and consents, no mandatory player cash. | Small numbered appointment shelf; claimants' reactions reflect their actual agreements. Otto offers one cosmetic repair to an event souvenir. |
| bulk_sale | $460 once; record exactly what sold, including any knowingly disputed item. | Mostly empty shelves and Lyle's cart. Miriam's account closes but unresolved claimants remain dissatisfied. No universal goodwill gain. |

An optional $40 contribution is displayed, affordable and recorded before debit; it cannot buy another person's consent. Notebook entries distinguish object ownership, contents, custody, uncertainty and the player's decision. A return visit is optional aftermath, not chapter four.

## Interruption, casualties and persistence

Suspend at the held shelf; retain object custody and agreements. Abandoning leaves a truthful unresolved inventory, not an offscreen auction. Recovery preserves every completed handover and spent contribution. A damaged event trolley or van provides a replacement container while retaining contents' actual condition. Destroyed objects stay destroyed. No missing object returns because its owner was sympathetic.

Weapons or pursuit close the counter under ordinary law; civilians withdraw. A claimant's incapacitation cannot become permission to sell. Confirmed death records casualty and held estate property without inventing an heir. Visiting the archive early provides no unearned conclusion. Handing a parcel to the wrong person is reversible only before that person accepts departure; afterward it is a recorded misdelivery with an explicit recovery opportunity or unresolved closure.

Persist LE07: chapter, stageId, actorStatus, parcelIds, containerContents, condition, custody, observedClues, claimStatements, certaintyByClaim, consentByTransfer, completedTransfers, settlementAmounts, contributionPaid, saleContents, terminalOutcome, aftercare and effects. Full three-chapter completion uses rare_pay_le07_2 once; separate receipts identify each transfer and contribution. Atomically commit recipient, money and shelf state. A loaded combined parcel cannot also exist as two separate items.

Normally completed chapters one and two receive zero-cash receipts rare_pay_le07_0 and rare_pay_le07_1. Full three-chapter completion awards its authored payout through rare_pay_le07_2. Terminal withdrawal or casualty during active chapter index i settles only that reached chapter with the receipt for that existing index (0, 1 or 2), paying zero. Commit an immutable terminal outcome at the same time; unvisited chapters receive no settlement or receipt and cannot start. If closure occurs between visits, preserve existing receipts without creating one for the unstarted appointment. Never fabricate completion of unplayed chapters to satisfy receipt ordering.

## Production and text-only beats

Reuse forecourts, inspection prompts, carrying, UI choices and journal. New assets: three recognizable parcels, removable tape representation, held shelf and sale desk. New behavior: container/custody state with explicit consent and authored placement; no general auction economy. Budget: six actors, one trolley/van and twelve props. Caption the wrong bell, label corrections, two valid claims, privacy refusal, Miriam's admission, disputed design, bulk offer, handovers and return recognition. Private recording playback remains optional, with non-VO identification available.

## Behavioral acceptance examples

- Otto and Agnes can both be right; separate ownership survives saving and loading.
- Declining to play a private tape does not block its identification or return.
- The disputed sign remains disputed unless a recorded agreement actually settles it.
- A dead, absent or refusing claimant cannot grant consent through another person's dialogue.
- Selling an item prevents the same item appearing on a returned-property shelf.
- Reload during final transfers preserves the exact inventory and one settlement payment.
