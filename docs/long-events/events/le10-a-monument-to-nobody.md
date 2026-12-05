# LE10 — A Monument to Nobody

[Collection and shared rules](../README.md)

**Implemented.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. Mara · Crown Hill · three chapters of **12 + 12 + 13 = 37 active minutes**. Each later visit follows 6 eligible free-roam minutes plus departure and return. Durations, budgets and prices remain unmeasured proposals.

## Promise and cast

A sculpture celebrates the dignity of work using tools seized from people still doing it. Mara has already learned to move the awkward object carefully when its materials acquire names. The ending changes the thing she transported: grand and dishonest, smaller and useful, or openly compromised with restitution attached.

| New adult character | Role and contradiction |
| --- | --- |
| Veda Hask | Sculptor; believed the salvage story and fears dismantling her first substantial commission. |
| Grant Orsell | Patron; wants a monument to ordinary workers with no ordinary worker controlling its meaning. |
| Tavian Fen | Toolmaker whose gauge is clamped into the sculpture; wants it usable, not his name on a plaque. |

Reference destination: **crown-headquarters / Crown Development, (-200, -655)**. Staging uses **title-office / Crown Title Office, (40, -655)**, from [city-content.ts](../../../game/city-content.ts). New plinth, load envelope, loading bay and safe stopping offsets require placement review. Reserve the event bay, next movement segment and display corner; preserve roads and existing interactions. Components use removable clamps and an armature: melted tools cannot magically be restored.

## Discovery and eligibility

Veda and Grant argue about whether the sculpture is “transportable” while its widest arm projects beyond a flatbed. Offer a delivery with a rehearsal and later unveiling. Apply shared Mara eligibility, quiet cadence and site leases. Supply a harbor-flatbed and a no-cash route. Passing cannot make the load fall or injure a worker offscreen.

## Chapter 1 — Something worth protecting, 12 minutes

Walk around the load, inspect three protrusions and select one of two authored orientations. Preview its explicit footprint and stage the flatbed. Veda identifies removable parts but asks Mara not to treat it as scrap. She is a collaborator, not an inventory dispenser.

Drive a supervised proving route with two safe stops. The load uses a fixed collision envelope and conservative speed condition, not free-swinging physics, cranes or generalized tie-down simulation. Choose a longer generous turn or authorize Veda to fold a predesigned arm. A scrape changes a visible edge and the patron's response rather than resetting the journey.

Position the loaded vehicle beside the proposed plinth without unloading. Under fresh paint, a tool bears a worn owner's mark. Grant calls it texture; Veda takes a rubbing. Finish with the sculpture on the vehicle, larger than its surroundings and already familiar to the player.

## Chapter 2 — The things inside it, 12 minutes

Tavian identifies his gauge by a repaired handle. It was seized during a private collection action, never sold. Track three component histories: Tavian's recoverable gauge, another worker's claimed tool held for collection, and genuinely donated scrap. Ownership is authored, not randomized.

Inspect the named pieces with Veda, compare the patron's broad salvage description with their specific custody, and try the authored removable configuration. Taking tools out reduces the monument but exposes Veda's elegant original frame. Tavian demonstrates the gauge on a safe bench fixture. One functional action makes its value concrete without a technical repair tutorial.

Grant offers full pay if the piece stays intact. Veda proposes the smaller sculpture and tool returns. Tavian can accept disclosed replacement/restitution, but refuses to call it a donation. Choose an unveiling proposal, determine custody and record approved wording. This local dispute cannot create campaign flood evidence or topple Crown leadership.

## Chapter 3 — Put a name on it, 13 minutes

Move the chosen configuration to its plinth. Its fixed footprint makes the smaller version physically easier to deliver. Returning tools requires the correct components on the handover bench and recipient acknowledgement; an empty flatbed cannot satisfy delivery.

Grant tries replacing the agreed plaque with “A Gift from the People.” Read it, select the approved text or knowingly accept the substitution, then position the plaque. Veda chooses whether to stand beside her work; Tavian chooses whether to attend. Their presence follows consent instead of serving as a reward animation.

Finish with the object Mara protected in chapter one. It now lacks the familiar tool, declares its contested origin, or conceals that origin behind a larger plaque. The actual configuration and surviving components remain at the site.

## Outcomes and memory

| Canonical key | Cash and cost | Physical, social and useful result |
| --- | --- | --- |
| tools_returned | $300 once; reduced commission, smaller frame. | Open armature, correct absent-tool silhouettes and truthful plaque. Tavian offers one event-local condition repair; Veda recognizes another form of success. |
| restitution_monument | $380 once; authored patron-funded settlements with consenting claimants. | Full or reduced sculpture with explicit provenance and settlement text. Claimants retain their opinions. One workshop inspection favor, no global buff. |
| patron_commission | $500 once; knowingly complete the intact piece and patron's public story. | Polished monument; Tavian's bench remains without its gauge. Veda's presence reflects her choice. One event-local vehicle-storage favor. |

The notebook separates custody, condition, compensation and plaque claims. Destroyed tools cannot count as returned; restitution must name their loss. A later inspection is aftermath, not chapter four. No mandatory personal spending is required; optional compensation would need a separately displayed, accepted transaction before any debit.

## Interruption and state contract

Suspend in a safe load bay, keeping configuration and condition. Departure before acceptance leaves no dangerous road load. Withdrawal preserves surviving components' last valid custody and records the unfinished commission. Injury/recovery retains damage. A disabled flatbed transfers the same surviving load to an acknowledged replacement at a safe bay; it cannot restore a destroyed component. Personal vehicles remain outside the commission.

Weapons, collisions and pursuit use normal law; danger disperses the unveiling. Incapacitating Grant neither pays nor establishes agreement. A confirmed principal death closes as casualty with surviving property held accurately. Driving to the plinth early cannot choose an ending. A component can be removed only from its actual current container.

Persist LE10: chapter, stageId, actorStatus, flatbedId, flatbedCondition, loadConfiguration, componentIds, componentCondition, componentCustody, inspectedMarks, approvedProposal, compensationConsents, approvedPlaque, placedPlaque, attendeeConsents, terminalOutcome, aftercare and effects. Full three-chapter completion uses rare_pay_le10_2 once and stable component-transfer, compensation and favor receipts. Commit final custody, plaque, payment and display together. Restore the chosen fixed mesh variant rather than replaying dismantling actions.

Normally completed chapters one and two receive zero-cash receipts rare_pay_le10_0 and rare_pay_le10_1. Full three-chapter completion awards its authored payout through rare_pay_le10_2. Terminal withdrawal or casualty during active chapter index i settles only that reached chapter with the receipt for that existing index (0, 1 or 2), paying zero. Commit an immutable terminal outcome at the same time; unvisited chapters receive no settlement or receipt and cannot start. If closure occurs between visits, preserve existing receipts without creating one for the unstarted appointment. Never fabricate completion of unplayed chapters to satisfy receipt ordering.

## Production and text-only beats

Reuse the flatbed, roads, driving, inspection, captions and crew appearance. New assets: three modular configurations, identifiable tools, plinth and plaques. New behavior: bounded fixed load envelope, authored folding and component custody. Peak proposal: six actors, one flatbed, nine props. No general physics or miniature-building editor. Caption the width argument, artist's attachment, worn mark, tool demonstration, reduced shape, pay offer, plaque substitution and returns. VO is deferred without obscuring provenance.

## Behavioral acceptance examples

- The fixed collision envelope agrees with the visible configuration at each turn.
- A destroyed gauge cannot become an intact returned tool after recovery.
- A smaller accepted sculpture completes without requiring the higher-paying commission.
- A plaque cannot truthfully claim donation from a refusing claimant; knowingly false text is recorded as such.
- Reload preserves each component's custody and one commission payment.
- An absent or dead artist cannot appear beside the plinth as unharmed and consenting.
