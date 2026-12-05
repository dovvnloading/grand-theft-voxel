# LE06 — Right of Way

[Collection and shared rules](../README.md)

**Implemented.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. Mara · Switchyard · three chapters of **11 + 12 + 12 = 35 active minutes**. Schedule each return after 5 eligible minutes and a meaningful departure. All pacing, cash and population numbers are unmeasured proposals.

## Promise and place

Mara untangles a shared loading lane and accidentally makes it valuable enough for someone to sell. The player knows each driver's needs because she made their first working route. The later conflict asks whose time and consent disappear when a useful arrangement becomes a private privilege.

| New adult character | Role and contradiction |
| --- | --- |
| Rhea Toller | Freight dispatcher; wants everyone through but has paid private collectors before to keep a shift running. |
| Pascal Nott | Independent owner-driver; insists on fairness until sharing costs him his most profitable slot. |
| Willem Eames | Spur Dogs access broker; wants a respectable service business while treating other people's inconvenience as his inventory. |

Primary reference: **freight-exchange / Vesper Freight Exchange, (360, -335)**. A secondary demonstration delivery can use **union-garage, (200, -255)**, both from [city-content.ts](../../../game/city-content.ts). New chalk bays, dispatch board, portable barriers and parking offsets require gameplay placement. Lease one bounded freight apron and two safe waiting bays; reserve the next event-vehicle movement, never the entire public lane. Last Shift, county travel, business work and campaign traffic must remain mutually exclusive at conflicting footprints. This event does not reuse the freight crank or trapped-worker rescue.

## Discovery and eligibility

Two drivers keep courteously waving each other forward, then discovering the same parked trailer blocks both turns. Rhea has erased her timetable so often the board is gray. Offer to peaceful Mara after the shared rare eligibility gate. An event van is available, so owning a suitable vehicle is unnecessary. Ignoring the scene cannot ruin a worker's livelihood. The clock starts only when the player agrees to run a limited loading trial.

## Chapter 1 — Let somebody through, 11 minutes

Walk both approaches with Rhea. Inspect the actual turning footprints, ask Pascal where his load needs to end, and move an authorized event van into a waiting bay. Choose a two-step order on the board, then drive the first vehicle through it. The second driver follows only after explicitly acknowledging a clear route. If the plan fails, stop the next departure, reposition the portable board and retry without resetting successful deliveries.

The player must accommodate three different needs: a long turn, a short unloading stop and a pedestrian crossing. The differences come from actual footprints and stopping positions rather than colored keys. A short run to Union Garage demonstrates that access includes getting out again. Driving the loop with Pascal supplies a conversation about unpaid waiting that remains readable in the notebook.

At settlement, Willem offers to watch the bays while Rhea eats. He adds numbered tokens to the board. Pascal quietly keeps token one. Their practical appeal foreshadows the problem. Finish with a working arrangement the player can recognize on returning.

## Chapter 2 — A number becomes a price, 12 minutes

The same tokens now buy priority. Rhea claims Willem is only collecting for lost time; Pascal's token still works while another driver's has been crossed out. Willem asks Mara to demonstrate a premium lane using her successful layout as advertising.

Reconstruct who agreed to what. The player compares the board with two drivers' stated needs, rides one delayed trip and discovers that the “idle” waiting bay is someone else's loading position. Rework the physical layout and propose a schedule with explicit tradeoffs. Pascal can refuse a poorer slot; a consenting alternate or a revised order is required. Threats cannot stand in for agreement.

Three coherent arrangements emerge: a disclosed paid-access service, a shared rota that distributes waiting, or an exclusive contract that sacrifices one crew's convenient slot. Rhea admits she accepted an earlier payment. There is no magical villain confession that excuses everyone else. Lock the proposed arrangement only after each represented driver has accepted or visibly withdrawn. The final practical trial becomes the promised return visit.

## Chapter 3 — Prove the arrangement, 12 minutes

After the first delivery reaches its safe bay and stops, Willem drives the already staged obstruction vehicle into the merge position **out of the agreed order**. Its movement interrupts the next departure. The displaced driver remains stationary and names the lost slot; the board shows scheduled and actual order. Willem uses one of the existing three vehicles, not a newly spawned antagonist or simultaneous collision trap.

Resolve the conflict physically. **Stop and replan:** signal a hold from the safe dispatch pad, wait for Willem to reach the merge bay, obtain the affected driver's consent to a revised sequence, then reposition the authorized event van so Willem can clear it. **Accept paid priority:** inspect Willem's stated $50 event-funded priority fee, name the displaced driver and lost slot, and explicitly accept or refuse. That driver chooses a later slot or withdrawal, never silently consenting. The $50 settles within the event account; it is not an extra player payout. **Use the safe alternate:** obtain the waiting driver's agreement to the longer rear approach, drive its first segment to demonstrate clearance, and release their vehicle only once Mara stops clear. Every route preserves the pedestrian gap and uses verified turning space.

A menu selection cannot make Willem retreat: vehicles must reach their assigned safe positions, the agreed route must open, and the affected driver must actually depart or withdraw. The pressure is visible lost working time, with no hidden global timer. Final arrangements retain the established consent requirements. Refusing Willem cannot summon repeated enemies; threats and pursuit use ordinary law and suspension behavior.

Finish with the last willing driver clearing the apron. The remaining person waits for Mara to erase or preserve their name on the board. That visible name and the next visit's queue provide the ending.

## Outcomes and consequences

| Canonical key | Cash and cost | Physical, social and useful memory |
| --- | --- | --- |
| shared_rota | $320 once; all crews accept some waiting. | Handwritten rota, shared chalk bays and alternating familiar vans. Rhea offers one event-local loading reservation. Pascal's thanks admits what he gave up. |
| paid_access | $400 once; fees and priority are disclosed before final consent. | Willem's booth and printed times. Some drivers leave voluntarily; their absence persists. One prepaid reservation for Mara, never a toll on ordinary city roads. |
| exclusive_contract | $480 once; explicitly choose which crew loses its preferred place. | One immaculate bay and an unused chalk outline. The favored crew greets Mara; the displaced driver uses a less convenient authored bay. No campaign employer or essential business is disabled. |

The notebook records the final timetable, dissent, consent and any unauthorized alteration. Optional $50 compensation can be offered only with an affordability prompt and the driver's acceptance. It changes their response, not whether the exclusive arrangement harmed them. Aftermath is a brief encounter, not chapter four.

## Interruption and state

Suspend only after the moving event vehicle reaches a safe waiting bay; keep the pending request and consent. Explicit withdrawal freezes no public road: vehicles clear to authored refuges, unsettled work is named and no bonus is awarded. Injury/recovery retains completed movements and damage. A disabled vehicle receives an acknowledged substitute with equivalent space needs, not a fresh completed delivery. Lost cargo remains lost. A destroyed private player vehicle is handled through ordinary recovery.

Weapons, collisions and wanted state follow existing law. Pursuit stops new departures and releases civilians to safety. Incapacitated participants cannot consent. Confirmed principal death closes as casualty with surviving arrangements described accurately. Moving every vehicle to the destination early cannot bypass the required job identity, accepted schedule and unloading steps.

Persist LE06: chapter, stageId, actorStatus, proposedLayout, acceptedSchedule, requests, driverConsents, vehicleIds, vehicleCondition, completedMoves, cargoStatus, pendingDeparture, priorityAlteration, priorityIntrusionStarted, priorityIntrusionPosition, affectedDriverId, conflictResolution, alternateRouteConsent, priorityFeeSettled, compensationPaid, terminalOutcome, aftercare and effects. Full three-chapter completion uses rare_pay_le06_2 once; early terminal closure follows the reached-chapter rule below. Typed effects record compensation, the event-funded priority fee and the consumed reservation separately. Commit schedule, settlements and appearance together. Restoration cannot repeat Willem's intrusion, credit $50 twice, replay a completed movement or change who was excluded.

Normally completed chapters one and two receive zero-cash receipts rare_pay_le06_0 and rare_pay_le06_1. Full three-chapter completion awards its authored payout through rare_pay_le06_2. Terminal withdrawal or casualty during active chapter index i settles only that reached chapter with the receipt for that existing index (0, 1 or 2), paying zero. Commit an immutable terminal outcome at the same time; unvisited chapters receive no settlement or receipt and cannot start. If closure occurs between visits, preserve existing receipts without creating one for the unstarted appointment. Never fabricate completion of unplayed chapters to satisfy receipt ordering.

## Production and caption beats

Reuse freight geography, vehicle motion, boarding, combat and captions. New work: a small authored movement scheduler, valid bay choices, consent-aware dispatch, one adversarial merge and three aftermath boards. Budget: six actors—Rhea, Pascal, Willem, two crew drivers and one adult crossing participant—and ten props. Declared exception: three event vehicles, because the long-turn vehicle, short-stop van and staged obstruction must coexist. Willem reuses the obstruction vehicle. Keep only one event vehicle moving at once, including Mara's route demonstration; the others remain parked. Retire a delivered vehicle before staging a replacement, never exceeding three. Caption the unauthorized merge, displaced driver's refusal, disclosed $50 offer, alternate-route agreement and actual clearance, alongside the earlier story beats. No conclusion depends on VO.

## Behavioral acceptance examples

- A geometrically impossible turn leaves the vehicle waiting and explains the conflict without teleporting it.
- A driver who refuses a changed slot is never recorded as consenting after reload.
- Keeping the pedestrian crossing clear matters to the actual route, not an invisible morality meter.
- Lost cargo remains absent from delivery and payment claims.
- Zero money and no personal van permit the shared-rota outcome.
- A pursuit releases the public lane and resumes only from an acknowledged safe movement state.
- Willem's intrusion starts after the first delivery stops, uses an existing vehicle and does not restart after reload; choosing a resolution cannot itself count as clearing the lane.
