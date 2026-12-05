# LE03 — Everything on the Pavement

**Implemented · Mara · Low Ward · Three chapters · 32–41 active minutes.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. All durations, payments and population budgets are starting targets, not measured gameplay. [Plan index](../README.md) · [Implementation](../implementation-plan.md) · [VO preparation](../vo-and-dialogue.md).

## The story the player remembers

At first, this is a removal job. By the end, Mara has physically arranged somebody's idea of home on the pavement—and has decided whether that arrangement is temporary. The signature object is a chair with one repaired arm. It is never a collectible: someone needs to sit in it.

A removal crew has been told a Sutter Court dwelling is empty. Its occupant, Tamsin, is working a night shift. A second applicant has already paid for the same address. Neither resident invented the problem. The temptation is to accept the contractor's generous clearance payment and call the dispute someone else's responsibility.

| New adult character | Want and contradiction |
| --- | --- |
| Tamsin Rell, seamstress | Wants her work and possessions protected; would rather conceal her arrears than accept pity. |
| Omar Pritt, night porter and new applicant | Wants the room he paid for. He is sympathetic to Tamsin but cannot become homeless to prove it. |
| Delia Fane, removal forewoman | Wants her crew paid and off the street. She accepted a suspicious clearance because her last employer never paid her. |

## Place, discovery and admission

Primary anchor: `sutter-court`, **(40, -335)**, from [CITY_LANDMARKS](../../../game/city-content.ts). Use a newly authored exterior household frontage and three furniture pads within the court; this does not commandeer Mara's home, the laundrette entrance, or a campaign dwelling. Exact offsets need ordinary-camera placement review.

Mara sees an unplugged lamp beside a chair and a removal worker carrying a door number. Delia offers a paid inventory-and-move job. The invitation persists without a deadline or offscreen eviction. Apply the shared rare eligibility gate, reserve the frontage, and provide a handcart and event van. Existing *House Rule*, *After Hours*, shop access and pedestrian routes take priority over staging.

Accepting is explicit. Looking at the possessions does not accept the work or make Mara guilty of theft. No personal cash or owned vehicle is required.

## Chapter one — An empty room, allegedly · 10–12 minutes

1. Walk the three bundles with Delia: sewing equipment, ordinary kitchen things, and a chair/plant/personal-photo bundle. Choose what receives the van's protected space; the others remain in covered storage, not deleted by a moral puzzle.
2. Physically position the handcart, clear a passage and load the chosen bundles. The forewoman responds to actual placement and handling. Reckless driving damages a recorded bundle condition rather than inventing an NPC death.
3. Find the contradiction through work: fresh shift clothes, a meal container, and a name on the chair match the purportedly absent tenant. The room is being described as vacant while it is in use.
4. Tamsin returns before the final clearance. The next action is hers: she asks the crew to stop. Delia stops loading and insists that stopping does not pay her crew.

Mara can halt the job, finish only the agreed safe storage, or accept a disclosed **$60 advance** to continue clearing. Pay that advance only when chapter one settles, through `rare_pay_le03_0`; declining it produces a zero-cash receipt instead. It is part of the eventual arc total, never an extra reward. Record exactly what moved and where. End at a stable covered storage arrangement, with all three adults able to leave. The protected personal object becomes the story's visual memory.

## Chapter two — Two keys · 10–14 minutes

The return appointment becomes ready after **5 eligible minutes and departure**. No one must stand waiting for Mara.

Omar arrives with a real paid reservation and a key to the newly supplied lock. He did not hire the removal crew. The playable problem becomes making room for two legitimate needs, not finding the single evil resident.

Mara walks the two applicants through the stored inventory and the contractor's conflicting promises. Move the chair, sewing table and bed bundle between two marked temporary layouts; who can use each arrangement is visible. A fictional housing liaison offers a temporary remedy, not an instant legal verdict. Delia admits the clearance order came through Gilt's subcontractor and that she accepted it without checking occupancy.

The available arrangements depend on what Mara preserved. An intact machine lets Tamsin earn while waiting; a damaged machine requires a shared-bench fallback. Omar accepts temporary lodging only after inspecting it and agreeing to a clear return arrangement without a real-time deadline. Neither person gets into a vehicle merely because the player selected an ending.

The chapter ends when the affected people agree to an actual next arrangement—or Mara openly chooses the paid contractor route. Journal diagrams derive from saved placements; no photography subsystem is required.

## Chapter three — Set it down here · 12–15 minutes

Ready after **5 eligible minutes and departure**. Three distinct playable resolutions follow.

| Outcome key | Player action, cost and immediate result | Durable return |
| --- | --- | --- |
| `room_kept` | Refuse the clearance balance, return Tamsin's belongings, and complete Omar's consented temporary move using the provided van. Delia receives the liaison's limited crew payment. Mara's **arc total is $220**; final payment is $160 if the $60 advance was paid, otherwise $220. This is a local temporary settlement; the wider housing dispute remains open. | The chair returns by Tamsin's door. Omar's forwarding card and occupied temporary frontage remain. One optional mending conversation adds a visible patch to the chair cushion; no clothing durability or retail pricing system is added. |
| `move_agreed` | Let Omar take the address and help Tamsin make her inspected alternative workable. Tamsin chooses her workbench placement and can refuse a damaged replacement. Mara's **arc total is $320**; final payment is $260 with the advance, otherwise $320. The cost is the original home and a relationship that remains polite, not grateful. | Omar leaves a light at the old frontage; Tamsin's chair appears at the new one. Tamsin permits a quiet return conversation without treating the move as a favor she owes Mara. |
| `clearance_sold` | Disclose the choice and complete the contractor's removal. Residents retain possessions already reclaimed; those cannot be sold twice. Mara's **arc total is $480**; final payment is $420 with the advance, otherwise $480. Ordinary crime consequences apply to separately witnessed theft or violence. | A clearance board replaces the friendly chair. Delia has the contract, but Tamsin refuses further work and Omar will not vouch for Mara. No essential shop or housing mechanic is removed. |

Every route requires positioning, consented boarding/unloading where applicable, and a final handoff. A dialogue choice alone never moves furniture. The closing image is the same chair in a different place, or its absence, with the occupant's response to what Mara actually preserved.

## Interruptions, violence and loss

- Preparation and inventory stages suspend with bundle identity, condition, locations and advances saved. A damaged bundle cannot become pristine after reload.
- Leaving an accepted loading operation puts intact bundles in the last agreed covered storage. It does not automatically evict either applicant. Explicit permanent withdrawal closes as `left_in_storage`, pays only a committed advance, and leaves a labeled storage tableau.
- Violence against a contractor follows ordinary crime rules and an authored wary settlement; it does not defeat the lease. Injury suspends a resident's consent scene. Confirmed death yields `household_harmed`, preserves surviving property, and closes the original promise without a grateful substitute.
- Recovery restores the last safe stage and committed facts. A disabled van can be replaced by a neutral mover at no mandatory cash cost; damage and inventory loss remain. Never seize the player's personal car.
- Visiting a later frontage early reveals no completed move. Interactions explain what is missing rather than advancing through proximity.

## State, content and scope

Persist `protectedObject`, `bundleLocations`, `bundleCondition`, `advancePaid`, `tamsinConsent`, `omarConsent`, `clearanceContinued`, `layoutChoice`, `mendingSeen`, `outcome`, and role-specific health/death. Commit inventory movement with the object transaction; settlement and the optional mending callback use stable receipts. Chapter two pays zero through `rare_pay_le03_1`; normal final settlement uses `rare_pay_le03_2` for the selected arc total minus the already-paid advance. Early terminal closure settles only the reached chapter with no additional payout and preserves a prior advance; unvisited chapters receive no receipts. One terminal outcome chooses the frontage dressing and recap.

Reuse walking, vehicles, passenger boarding and rare checkpoints. Add bounded bundle/cart actions, two layout previews, three household bundles, the distinctive chair and frontage dressing. Budget: **three named residents plus at most two workers, one van, six movable/inspectable props**. No enterable apartment, property-law simulator or global furniture system.

Caption-first scenes cover the vacancy contradiction, both people's consent, the advance, the contractor decision and each later response. The chair scrape changes from removal noise to someone pulling it out for a visitor; visible chair movement supplies the same meaning with audio off.

## Behavioral acceptance examples

1. Never accepting leaves an unresolved invitation, not an automatically emptied home.
2. Every protected-object choice is recognizable after settlement and save/load.
3. Both sympathetic outcomes preserve Omar's agency; he cannot be assigned a room he refused.
4. A late pursuit pauses the move at a safe point and preserves property, costs and damage.
5. Reloading cannot pay both an advance and the full unadjusted final amount.
6. All endings work without audio and leave the laundrette, routes and existing stories accessible.

These are proposed behavior requirements, not added test cases or a claim of implementation.
