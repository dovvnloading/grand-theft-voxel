# LE02 — The Man Who Sold the Pier

[Collection and shared rules](../README.md)

**Implemented.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. Mara · Breakwater · three chapters of **10 + 12 + 13 = 35 active minutes**. Each return becomes eligible after 4 minutes of ordinary eligible play plus departure and return. Timing, prices and budgets are provisional.

## Promise and cast

A charming man sells numbered pitches on a pier he does not own. Mara makes his business look convincing before meeting people who spent their savings on it. The conman also created something useful: workers are sharing customers in an unused corner. The ending decides whether that useful thing survives its dishonest beginning.

| New adult character | Role and contradiction |
| --- | --- |
| Basil Quade | Seller of imaginary pier leases; remembers every customer's ambitions and considers that proof of benevolence. |
| Iona Morren | Mobile repair worker and customer; wants restitution and somewhere to work, which are different needs. |
| Anton Skell | Gilt intermediary; offers to acquire the customer list and collect its fees more efficiently. |

Reference anchor: **ferry-terminal / South Ferry Terminal, (-360, 65)** in [city-content.ts](../../../game/city-content.ts). Use a proposed unused **forecourt corner**, not the platform or water. Bay boards, folding sales desk and three marked work spaces need new offsets and placement review. Reserve that corner and one event-van bay. Ferry circulation, Last Boat and Borrowed Time retain scheduler protection. No outcome grants ownership of the pier or controls ferry access.

## Discovery and eligibility

Basil measures the same patch for two customers while turning his clipboard over. He promises “harbor frontage” without naming its owner. The lease placard is readable before acceptance. Offer in peaceful Mara free roam when the corner is available. Ignoring the invitation leaves an unfinished pitch, not an irreversible loss. Acceptance fixes customers, claims and their needs; reload cannot reroll them.

## Chapter 1 — A convincing address, 10 minutes

Basil hires a demonstrator, not a buyer. Park an event van, move three numbered boards and walk a prospective customer's route from the street. Iona must reach the van with her trolley while another worker passes. The premium bay has the worst turning room. Revising it earns Iona's trust; retaining its misleading sales label earns Basil's approval. Both arrangements must preserve public access.

Conduct two short demonstrations: show the shade, demonstrate a turn and present the posted terms. Mara can say she only demonstrates or repeat Basil's unverified claims. Record her exact representations; no player money moves. Questions expose discrepancies: the sign says permanent, cards say temporary, and Basil claims a public lamp as his installation.

Help Iona unload her workbench into the chosen bay. She repairs Basil's trolley wheel for free. This small act gives the place reality before the fraud is confirmed. Basil delays handing over a key because there is no lock.

## Chapter 2 — The people on the plan, 12 minutes

The boards have moved; two claims bear the same number. Basil asks Mara to keep customers apart until his “permit” arrives. Iona already promised a repair at her new address. Walk the occupied bays, compare visible claims and revisit the demonstration Mara actually gave. The dishonest facts are authored; RNG never chooses which customer deserves belief.

Let workers identify their priorities: recover portable property, keep working temporarily, or settle financially. Move boards, pair compatible work schedules and relocate a claimant's own bench to a safe holding bay. This is **spatial restitution**, not a chain of document pickups. Nobody blocks a ferry passenger.

Anton offers $480 for the customer list and a service-fee arrangement. He admits it does not sell land but wants old deposits treated as introduction fees. Basil wants to disappear; Iona wants him present for the meeting. Choose its terms and place unresolved claims openly on the desk. The final visit is now promised.

## Chapter 3 — Open for business, 13 minutes

Stage the meeting in the space Mara helped sell. Customers arrive with their actual property. For common bays, assign recovered money and possessions correctly, amend the signs and physically demonstrate shared access. For closure, dismantle the frontage and help consenting workers remove their belongings. For Anton's offer, replace ownership claims with disclosed service terms and get each customer's acceptance. Refusing customers keep their tools and are recorded as refusing.

Basil repeats his first pitch, perhaps quoting Mara's earlier words. She can acknowledge her part, truthfully distinguish what she did not promise, or accept the sale. A persuasive speech never manufactures restitution. Settled claims and the physical arrangement determine whether the ending can commit. The final image is the original crooked numbered board being turned around, reused, or covered by a clean Gilt sign.

## Outcomes and memory

| Canonical key | Economics and compromise | Persistent result |
| --- | --- | --- |
| common_bays | Return available deposits; Basil contributes his commission. Mara receives $280 once. Optional $40 contribution, never required. | Temporary shared bays, handwritten rota and Iona's bench. One free event-local repair consultation. Living, consenting Basil returns as a supervised helper. |
| close_and_settle | Return available funds and property; $320 once. Name any unrecovered amount honestly. | Empty numbered outlines and a corrected notice. Iona retains a folded board and recognizes Mara's candor; no business appears magically. |
| sell_the_scheme | Anton pays $480 once; customers accept disclosed service terms or leave. | Gilt fee board and fewer occupied bays. One event-local parking reservation; Iona's response reflects her consent and Mara's actual promises. |

The notebook separates false ownership, real possessions, returned money and promises. Ferry access is public throughout. A return conversation is optional aftermath, not another chapter.

## Recovery, freedom and state

Suspend at a settled bay or meeting table, retaining layout and ownership. Leaving cannot secretly sell the scheme. Explicit withdrawal records unsettled claims and releases the footprint. Injury/recovery retains losses and contributions. Destroyed event transport pauses loading and permits a safe replacement arrangement; player garage and ferry vehicles are never inventory.

Violence follows normal crime/wanted rules and cannot substitute for consent. Pursuit disperses the meeting. Incapacitating Basil leaves his actual money unresolved; killing him cannot produce full restitution. A claimant casualty leaves their property held, never falsely returned. Visiting Anton early, stealing a sign or crossing a marker in the van cannot settle claims or trigger payment.

Persist LE02: chapter, beat, accepted, actorStatus, demonstratedLayout, representationsMade, claimIds, claimAmounts, propertyOwnerIds, propertyLocations, depositsRecovered, contributionPaid, customerConsents, finalLayout, terminalOutcome, callbackVariant and claimedEffects. For full three-chapter completion, use cash receipt rare_pay_le02_2; separate effect receipts are LE02:contribution and LE02:repair-favor. Authored bounded amounts do not create a property economy. Settlement, residual claims and dressing commit atomically; reload restores the same promises and single payment.

Normally completed chapters one and two receive zero-cash receipts rare_pay_le02_0 and rare_pay_le02_1. Full three-chapter completion awards its authored payout through rare_pay_le02_2. Terminal withdrawal or casualty during active chapter index i settles only that reached chapter with the receipt for that existing index (0, 1 or 2), paying zero. Commit an immutable terminal outcome at the same time; unvisited chapters receive no settlement or receipt and cannot start. If closure occurs between visits, preserve existing receipts without creating one for the unstarted appointment. Never fabricate completion of unplayed chapters to satisfy receipt ordering.

## Production and text-only beats

Reuse parking, prop interaction, captions, routing and crew clothing. New assets: numbered boards, frontage, personal workbench and three dressing variants. New behavior: reversible placement at authored valid positions and per-claim settlement. Peak proposal: five actors, one van, fourteen small props; aftermath two actors. Caption the pitch, demonstration, qualified promise, duplicate claim, Iona's need, Anton's offer, refusal, settlement and recognition. Understanding the lie never requires VO.

## Behavioral acceptance examples

- Qualifying Basil's claim prevents a later false accusation that Mara guaranteed ownership.
- Conflicting bay assignments require a resolved schedule or layout before commitment.
- Refusing Anton preserves that claimant's tools and appears in the outcome.
- Zero cash retains a complete route despite optional restitution spending.
- Missing property stays missing in the notebook and cannot reappear on a grateful owner's bench.
- Reload after the sale retains the same customers, fee board and one $480 receipt.
