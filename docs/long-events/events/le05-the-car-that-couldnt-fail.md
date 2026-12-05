# LE05 — The Car That Couldn't Fail

**Implemented · Mara · Switchyard · Three chapters · 31–42 active minutes.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. [Plan index](../README.md) · [Implementation](../implementation-plan.md) · [VO preparation](../vo-and-dialogue.md). Timing, economy and budgets are proposals.

## The story the player remembers

A workshop's future is represented by a ridiculous car with three colors of bodywork. Mara helps make it useful. The person most proud of the repair then asks her to destroy it for a sponsor's crooked payout. The betrayal is not that the mechanic never cared. She cares about keeping the workshop alive more than saving one beautiful, ugly machine.

Unlike *Still Listening*, *Honest Appraisal* and *Borrowed Time*, the player establishes a new shared object before choosing its fate. The story does not invent damage from the player's past or authenticate a collector's car.

| New adult character | Want and contradiction |
| --- | --- |
| Petra Lott, independent mechanic | Wants a working shop for her crew. She will sacrifice the car she most enjoyed rebuilding. |
| Mirek Dace, panel donor and driver | Wants his contribution valued. He will not pretend a deliberate wreck was an accident. |
| Alden Saye, sponsor | Wants public credit and a private payout. His generosity depends on the shared car never becoming the community's working asset. |

## Anchor and admission

Use `union-garage`, **(200, -255)**, and a leased demonstration bay toward `freight-exchange`, **(360, -335)**; both are [existing landmarks](../../../game/city-content.ts). The principal car is a dedicated event instance of an existing saloon model, never a garage-owned or remembered player wreck. Panel colors are proposed presentation overrides, not an existing customization capability.

Discovery is a chassis being pushed back out of its bay while everyone argues about the triumphant banner above it. Petra asks for a real road evaluation. Standard rare admission applies; the forecourt excludes conflicting original work and LE06's convoy. Provide the car, supplies and return transport. Exact work-pad offsets require placement review. No buy-in or owned vehicle is necessary.

## Chapter one — Our best parts · 10–14 minutes

Meet donors by inspecting what their parts do, not a row of biography markers. Place a lightweight panel, select a practical seat/load arrangement, and check that doors and cargo space remain usable. Configuration is cosmetic plus one event load choice; it is not a general crafting system.

Drive an evaluation route with three purposes: a controlled stop at a marked bay, a narrow turn using the actual body footprint, and a load handoff requiring a complete stop and intact cargo. Mirek rides only if alive, willing and a seat is available. A ballast variant works if he declines. There is no best-time leaderboard.

Flaws appear honestly: a poor stop damages a marked crate; a wide turn catches a cone; a gentle route lets Mirek explain the borrowed panel. Petra repairs ordinary trial damage once as agreed work, with before/after history recorded. Intentional destruction does not earn a pristine restart.

Choose a visible donor detail—a mismatched door, stencil or plain repaired panel. It survives whenever the component survives. End with the car under a hand-painted “READY” sign, carrying the result of the actual drive.

## Chapter two — Better broken · 10–13 minutes

After **6 eligible minutes and departure**, Alden offers his second deal. The shop gets a larger settlement if the car is taken out of service during a private sponsor demonstration. Petra has already considered it. She wants an **unoccupied, explicitly staged retirement** in a closed work pad, not danger on a public road.

Inspect the pad and its collection cradle, learn the smaller honest offer, and ask Mirek whether he will sign off. He refuses to lie. Keep him informed, remove his donor panel, or exclude him. Each action changes the final car and his later behavior.

Establish the honest route by demonstrating a useful configuration to two possible buyers: loaded handling or reliable neighborhood work. These brief trials require different setups, not repeat races. The result is a modest contract, not a magical offer bigger than the scam.

At the safe break, choose the finale knowingly and return the work pad to ordinary passage. No crash or contract occurs while Mara is away.

## Chapter three — Take the banner down · 11–15 minutes

Ready after **6 eligible minutes and departure**. Perform the commitment in front of people who helped build the car.

| Outcome key | Actual completion and material cost | Persistent result |
| --- | --- | --- |
| `public_workhorse` | Complete a public utility demonstration: loaded route, consented passenger stop where possible, and return. Refuse Alden's extra money. Mara receives **$360 total**; the shop earns a modest work contract. | The same car appears on a bounded work routine with its donor detail and recorded condition. Mirek offers one event vehicle loan with an explicit return rule. |
| `small_honest_sale` | Remove agreed personal components, deliver the actual car to the inspected buyer and take the smaller settlement. Mara receives **$280 total**. The workshop downsizes, but the car remains useful. | A smaller open workbench replaces the banner. Petra provides one repair voucher; the car appears at its buyer's frontage. |
| `sponsor_retirement` | Verify the pad is empty, park in the cradle, exit and explicitly authorize decommissioning. An authored damage/prop transition changes the same car identity. Mara receives **$520 total**. | New workshop equipment surrounds an empty plinth. The donor panel is on the wall or gone. Mirek refuses the loan; Petra never calls this an accident. |

The retirement waits if a person or unrelated vehicle enters the pad. No bonus rewards violence, greater impact or injured witnesses. Sandbox damage outside this sequence remains attributable to the player and cannot be disguised by choosing the sponsor ending.

## Interruptions and honest failure

Preparation suspends with position, health, panel choice, cargo and consent saved. A drive suspends once safely stopped; emergency exit puts passengers in verified safe positions and records condition. Recovery resumes the remaining work, not a newly minted car.

If the car is destroyed before the final choice, close as `workhorse_lost`: retain its recognizable wreck or selected panel and Petra's acknowledgment. Never retroactively award the sponsor payout for arbitrary destruction. Injury or death of a donor changes the public demonstration and accountability text; rehydration cannot conceal it. Petra's confirmed death yields a previously established worker's estate handoff and diminished closure, or closure without handoff if nobody appropriate survives.

Wanted status interrupts the demonstration. Resume after the scene clears, preserving damage and audience state. Keeping the car is an explicit `car_kept` withdrawal: ownership records the theft, the shop refuses payment, and its empty plinth explains why. Visiting the buyer before an offer provides no reward or replacement vehicle.

## State and production work

Persist `carId`, `panelVariant`, `trialResults`, `damageHistory`, `oneRepairUsed`, `mirekInformed`, `panelReturned`, `buyerOffer`, `retirementAuthorized`, `outcome`, role fates and the car snapshot. Final payment, transfer, loan and voucher each have a once-only receipt. Decommissioning is one irreversible identity transition.

Reuse vehicle footprints, damage, boarding, route targets and rare state. Add panel variants, load feedback, demonstration pads, a bounded decommissioned-car presentation and optional work routine. Budget **four actors, one principal car, one parked support vehicle, six pad/bench props**. No insurance simulator, global body-shop editor or free repeat repair service.

The opening motif is an engine catching while people cheer. After sacrifice, the same space has only an electric tool; after an honest outcome, the familiar engine passes again. Captions and vehicle presence carry the meaning without VO. Important conversations happen at safe stops.

## Behavioral acceptance examples

1. The same car and donor detail remain identifiable in each surviving-car ending.
2. No person or occupied/unrelated vehicle can enter the retirement transition.
3. Early destruction cannot unlock the sponsor payment or duplicate replacement.
4. Donor knowledge changes behavior even when cash outcomes match.
5. Recovery and reload preserve identity, damage and completed trials.
6. Honest routes work with no personal car, no cash and an unwilling passenger.

These are desired behavior specifications, not newly added tests or audit machinery.
