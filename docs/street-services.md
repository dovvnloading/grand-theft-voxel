# Street services: design, implementation, and critique

## Intent

Vesper Bay should continue working while the player passes through it. A truck must collect something, a technician must restore a control, an officer must finish a stop, and a fire crew must put out a fire. Arrival, work, outcome, and departure are all part of the event. The work can be interrupted by the physical world and must not complete merely because a timer expires.

The design favors ordinary recurring work with occasional urgency. Services use the existing vehicle roster, street navigation, collision sensing, character rigs, and recorded audio. They do not introduce dialogue generation, a second wanted system, or another competing building-fire director.

This document distinguishes the proposed experience from source findings and completed revisions. It does not claim that visual or audio quality has been observed in a running build.

## Existing systems retained

`game/core/world-incidents.ts` already stages collision, breakdown, and shop-fire scenes. It dispatches physical responders, supports optional player help, and clears people and vehicles outside the camera. `game/core/emergency-response.ts` handles organic vehicle fires and injured residents. Those systems remain responsible for their existing incidents.

The new civic director supplies sanitation, signal repair, NPC traffic stops, and ambulance transit. Its quiet work sites and the existing incident sites avoid one another. Mission actors, player vehicle ownership, pursuit officers, and saved progress keep their existing authorities.

## Seven event plots

### 1. Municipal refuse collection

**Read:** A heavy municipal truck slows at a curb collection point, with warning lights and workers in visible work clothing.

**Sequence:** Drive in along a valid road route; stop at the collection stand; wait for a safe crew exit; walk to a refuse pile; lift one bag; carry it to the rear hopper; load it; operate the compactor; collect the remaining bags; board; continue to the next stop; drive away.

**Outcome:** A lifted bag moves from the collection point into the worker's hands. A successful load removes it from that pickup and increments the truck's loaded total at the hopper. An interrupted pickup transfers the bag to a physical dropped position without counting it as collected. The route cannot complete while a bag is still being carried or a worker remains outside.

**Interruption:** A moving or unavailable truck, a blocked approach, an injured worker, theft, and player interference halt the appropriate work step. Collected refuse is not simulated as a destroyed street prop; collecting it should not trigger breakage debris or impact audio.

**Presentation:** The heavy diesel, loading movement, bag handling, hopper mechanism, compaction pause, and empty collection point communicate distinct steps. A short round with multiple stops reads as a working service rather than a parked prop.

### 2. Traffic-signal outage and repair

**Read:** An established junction changes to its outage behavior. A utility vehicle and crew arrive, and cones mark the cabinet work space.

**Sequence:** Establish an outage at a real signal junction; route traffic through the fallback stop procedure; dispatch the service vehicle; park clear of the junction; deploy a technician; perform attended cabinet work; enter a restoration clearance period; restore normal phases; reboard and depart.

**Outcome:** The junction returns to its regular coordinated plan only after the repair work and clearance interval. The lights, driver decisions, traffic-law observation, and road readout use the same state.

**Interruption:** Technician work pauses while the actor is absent or incapacitated. A blocked work position cannot be repaired remotely. Outage fallback and restoration must never release conflicting approaches simultaneously or create normal red-light citations for a failed signal.

**Presentation:** Repair actions and their small tool sounds are local. The restoration is visible in the actual signals, rather than conveyed only by a notification.

### 3. Routine stop of an NPC driver

**Read:** A short patrol chirp and flashing lights precede a civilian car and patrol stopping together at the curb.

**Sequence:** Select an eligible ambient driver; reserve a safe stopping place; guide the civilian and dedicated patrol there; hold both vehicles; deploy the officer through a clear door; approach the civilian's curbside window; make contact; return to the patrol to check details; approach again; finish the contact; reboard; release the civilian; depart after separation.

**Outcome:** The civilian resumes ordinary traffic with its original route and driver state. The patrol finishes its own event. Neither completion nor observation creates a player citation, player pursuit, or cash reward.

**Interruption:** Player-owned and authored vehicles are excluded. The event does not take an active pursuit unit. A taken vehicle is relinquished. Violence or a disabled vehicle stops the routine procedure. The civilian remains stopped while the officer is exposed next to the car.

**Presentation:** Window-side contact, a return to the patrol, a short records pause, and safe release distinguish the event from two cars parked beside an idle NPC. The patrol's role does not enroll it into the wanted-response roster.

### 4. Urgent ambulance transit

**Read:** An approaching recorded siren becomes audible before a medical vehicle passes through the player's area.

**Sequence:** Select a clear offscreen entry and viable road route; travel with emergency lights and siren; respond to cars and pedestrians; cross the nearby district; continue out of view; retire once safely unseen.

**Outcome:** A medical unit passes through the world without requiring a player interaction. Existing collision and emergency systems still handle patients at actual incidents.

**Interruption:** Emergency priority does not permit driving through people or cars. A blocked route results in braking or a bounded recovery. Theft ends the service's control over the vehicle.

**Presentation:** Faster purposeful travel, the existing ambulance tone, visible lights, and natural distance attenuation provide the event. Frequent map alerts or compulsory interactions would undermine its ambient purpose.

### 5. Shop fire and fire-service response

**Read:** An eligible storefront has several visible fire patches, an alarmed shopkeeper, a customer, and a person overcome by smoke. A pumper may already be approaching when the player notices it.

**Sequence:** Report the fire; dispatch the pumper; drive to the curb stand; stop and silence the siren while keeping scene lights; wait for safe exits; move a firefighter to the casualty and another to a nozzle position; connect the hose to the engine; suppress individual patches; check for hot spots after the flames are out; reboard and leave.

**Outcome:** Patch heat falls only while a capable firefighter has a clear nozzle line and a valid hose connection to a stationary usable pumper. The hose and stream visible to the renderer are the same active work that reduces heat. A seven-second attended inspection follows knockdown before the normal service conclusion.

**Interruption:** A stunned, hit-reacting, fleeing, dead, or riding firefighter cannot suppress. Cars and scenery can block the water line or hose route. A damaged or moving pumper cannot supply the stream. A stolen unit is released to player ownership; surviving crew exits through real clear space.

**Player involvement:** Existing evacuation, extinguisher assistance, theft, and goodwill behavior remain available. Player extinguisher effects retain their existing handling, with an added obstruction check before they remove storefront heat. Firefighters' repeated extinguisher-particle events are replaced by continuous service equipment presentation.

### 6. Breakdown and roadside assistance

**Read:** A car with a visibly damaged engine stops at the curb. Its driver waits, looks under the hood, or seeks help.

**Sequence:** Existing roadside service arrives, exits, approaches the engine, repairs it, returns to its vehicle, and departs. The stranded driver returns to the repaired car and drives away. The player can still offer repair assistance or a lift.

**Outcome:** Existing engine condition changes and ordinary departure remain the meaningful result. There is no duplicate new breakdown event.

**Refinement:** Safe-exit handling applies to these responders too. A lift is paid and completed only after the passenger can actually leave the player's car at the destination.

### 7. Minor collision, medical attendance, and recovery

**Read:** Two damaged cars, an argument, a passenger at the curb, and an obstructed lane establish a local problem.

**Sequence:** Existing medical service treats and transports the passenger; a recovery unit connects to and physically tows the damaged car; the other driver leaves; the lane reopens.

**Outcome:** Treatment, cleared traffic space, and actual towing remain the resolution. Existing player help and exploitation choices remain intact.

**Refinement:** Responder vehicle roles now identify medical/fire units consistently with the rest of the city's emergency presentation, while their established dedicated driver remains in control.

## Shared implementation principles

### Space and timing

New events use their own deterministic random stream and recent-service memory. Ordinary work has a quieter cadence than the existing emergency/crime directors. Busy mission and pursuit states take precedence. Sites avoid the other incident systems instead of staging independent scenes on the same curb.

An offscreen staging point does not justify an invalid route. Full vehicle size, approach heading, safe working space, boarding, and departure remain part of planning. Participants stay physical until unseen retirement is safe. There is no routine reward for watching services do their work.

### Ownership and reset

Each director controls explicit actor and vehicle IDs. Borrowed civilian traffic must be returned to its ordinary behavior. Taking a service vehicle transfers control; cleanup may not reclaim a car in use by the player, companions, a saved protagonist pose, a garage, or the workshop.

The civic director's progress can persist while its transient casts and routes are reconstructed safely. Existing world incidents continue to save director progress, history, and outcomes rather than unfinished fire hose geometry.

### Work and presentation

Gameplay state drives appearance and sound. A bag is shown as carried because a worker owns it. A water stream appears because a firefighter is reducing heat. A signal is failed because traffic is using its failure procedure. Work audio is attached to the actual action and position.

The prototype uses the repository's existing vehicle models and sound recordings. No new voices or recorded dialogue are part of this change. Existing service and world-incident actors keep their normal collision and damage behavior. New work clothing and equipment use the repository's permitted palette.

### Reused audio

| Action | Existing source | Treatment |
| --- | --- | --- |
| Lift refuse | `fdbk-pickup` | Quiet close handling cue, 20 m reach |
| Load hopper | `car-hit-curbside-bin` | Reduced level and slightly lower pitch, 30 m reach |
| Compact load | `loc-shipyard-chain` | Short excerpt at lower pitch, 34 m reach |
| Work on controller | `loc-garage-tools` | Local tool cue, 24 m reach |
| Test/restore power | `car-cabin-controls-switch` | Distinct quiet switch cues, 16–20 m reach |
| Check driver details | `loc-title-forms` | Close paperwork cue, 13 m reach |
| Service crew doors | `car-door` | Local entry/exit cue, 28 m reach |
| Signal NPC driver | `car-patrol-siren` | 0.85-second chirp, independent of the player's wanted state |
| Emergency transit | Existing ambulance/fire tones | Preloaded service tones with normal distance attenuation |
| Building fire | `car-fire`, with `wpn-flame` fallback | Existing nearby fire layer follows real fire heat |
| Firefighter suppression | `wpn-spray` | Continuous local layer only while a valid `cast.spray` exists |

## Iteration record

### Initial source critique

The baseline already implemented fires, breakdowns, and collisions, so duplicating them would create competing event owners. The missing experiences were quiet municipal work, failed signals that affect traffic, routine NPC stops, and ambulances passing through independently of the player.

The baseline shop-fire code also had an unreachable intended post-fire delay: it attempted to wait four seconds before boarding, but resolved the scene immediately on knockdown. Resolution recalled the crew in that same frame. Firefighter suppression subtracted heat without a persistent equipment connection or an explicit hit-reaction gate. Dismounting fell back to a blocked exit when no clear option existed. Medical/fire world responders were spawned with generic mission roles, which excluded their engines from normal nearby emergency traffic audio sampling.

### Prototype revision: physical fire work and safe exits

Implemented an attended overhaul accumulator, supplied only by a capable firefighter physically inspecting the frontage. Added a transient `IncidentCast.spray` contract containing a target and a fully validated hose path. The hose begins at the pumper's side outlet, reaches a clear shoulder, and follows an obstacle-checked route of bounded length to the operator. Heat reduction and continuous presentation share this contract.

Removed the blocked-exit fallback. Crews waiting to deploy retry after doors clear. Player claims validate every occupant's exit before moving anyone, including incapacitated or dead occupants. Failed or cancelled lifts preserve a pending exit until a door becomes available; a successful drop-off does not pay before the passenger exits.

Medical and fire units now use the emergency role while keeping their existing world-incident driver controller. Cleanup retention includes the workshop, garage, companion drivers, and saved protagonist poses. Existing world-incident site selection avoids civic scene origins.

### Follow-up source critique

Changing exit behavior required following all callers, not only the fire engine: lift completion, cancellation, stolen responders, arrival retries, and teardown all use the same helper. Those paths were adjusted so a failed exit is neither treated as a completed drop-off nor forgotten during scene retirement.

The initial suppression revision also required clearing stale work poses on every scene tick. A firefighter who becomes incapacitated must lose both the water stream and the work pose immediately. Knockdown clears all streams before inspection begins.

An independent performance critique found that an obstructed hose could otherwise request two foot routes every fixed tick per operator. Hose routes are now cached by live actor and engine identity. Obstructed routes retry at a 0.55-second cadence, with replanning for materially moved endpoints. Every active route still revalidates scenery and vehicle obstruction each frame, so this optimization does not permit spraying through a newly arrived car.

A second behavior critique found that sorting fire patches by heat every frame could repeatedly swap equal-temperature targets, sending operators back and forth after each small reduction in heat. Firefighters now keep an exclusive patch assignment until it is extinguished or they become unable to work. The first available firefighter retains rescue priority. Nozzle positions have separate lateral offsets, and assignment moves to another unclaimed patch rather than following changes in sort order.

The signal integration received an independent source review covering the failed all-way-stop mode, all-red testing mode, authored-cycle restoration, stop-bar guard, player enforcement, dashboard readout, and lens/light-pool rendering. No actionable defect was identified in those focused changes. The later civic lifecycle review below covers the event owner that changes that shared state.

The presentation pass found several small causal mismatches and revised them: only the selected ground bag is replaced by a carried instance, disposal waits for the simulated load, the bag arcs into the hopper during loading, and the packer moves only during compaction. Service engine audio includes parked vehicles with work lights. Hose water uses the exterior audio bus, preserving cabin muffling independently of the player's extinguisher. Trimmed siren and chain excerpts have short envelope fades. Equipment uses bounded instance pools, distance culling, and explicit disposal. These are source-reviewed changes, not claims of observed visual or audio results.

### Independent civic lifecycle review

The first NPC-stop prototype required its target to be at least 43 metres from any crossing. Source inspection of the road catalogue found that city crossings are 80 metres apart, so an interior position can be at most 40 metres from a crossing. That condition prevented routine stops from staging. The revised plan uses a 14-metre pull-over and jointly reserves the civilian's start, final stop, and the patrol's entry. It also limits targets to passenger-size vehicles no longer than six metres. The resulting placement band fits the actual block geometry; this is a source-level feasibility finding, not a claim that every street or approach was driven successfully.

The interrupted-signal path also needed an explicit fallback. A crew abandoning a restart now returns the junction from all-red testing to failed-signal stop control. It cannot leave permanent red lamps waiting for technicians who have already departed. The accumulated clearance interval now resets whenever the truck moves, deployment fails, or crew attendance becomes ineligible, preserving the requirement for a continuous clear restart interval.

Borrowed-driver release, safe reboarding, player claims, and disposal were traced separately. Normal completion restores the civilian's saved circuit only after the officer is aboard, then holds the patrol for a three-second separation. Claims validate all required exits before changing riders or vehicle ownership. Later scene cleanup preserves the new owner's chosen siren and lights. Borrowed civilian vehicles are released rather than deleted as service-owned actors.

### Second presentation critique and revision

The first interruption path cleared the carrying flag while the bag was still counted at the curb, which would redraw a carried bag back at its original pile. Interrupted lifts now transfer one bag to an explicit dropped position without increasing the truck's loaded total. Dropped bags participate in visibility-aware cleanup. The compactor is reset on interruption and its rendered stroke requires an uninterrupted working phase and a stationary truck.

The cabinet initially opened as soon as the truck parked, before the technician arrived. An explicit attended opening state now controls the door and toolbox. Source geometry also showed that the original arm pose could not reach the panel from the planned stand. The revised technician uses a validated 1.05-metre stand with a tighter arrival tolerance and a fixed-length two-segment arm solve to place the screwdriver at the cabinet face. Only the wrist twist supplies the tool motion. Lift, load, and compactor animations share their durations with the simulation tuning rather than duplicating constants.

### Integration critique

Ground-only simulation returns would allow a dedicated service vehicle to move while leaving its crew, work state, or failed junction frozen when the player flew, sailed, or swam away. Civic progression now runs with the advanced simulation time outside those ground-only returns. Existing world incidents are advanced in the non-ground branch only when a scene is already active, so departing the road does not freeze a fire crew or create a new incident beneath an aircraft.

Player-attributed damage to service crew now reaches the civic interruption/report path through the existing damage emitter. Scene teardown, save retention, and driver-control precedence were traced with the other directors so that saving near a parked service apparatus does not silently claim it and taking it does not leave a second controller active. Integration preserves the latest boarding and activity-clock changes from `main`; automatic road-contract selection also excludes service-owned apparatus until the player actually claims it.

### Adversarial QA and repair pass

The follow-up QA deliberately challenged the first release's assumptions. Fire, civic logic, presentation, and simulation integration were reviewed separately, then the logic reviewers examined each other's repairs. The findings below are source-demonstrable failures, not claims of observed playtest results.

| Area | Failure found | Repair and resulting behavior |
| --- | --- | --- |
| Firefighter recovery | Incident-local stun timers expired without changing `mode`. The capability gate rejected the stale mode before walking could recover it. | An expired stun recovers only after active stun, reaction and damage cooldown gates clear. Temporary injury no longer permanently disables suppression. |
| Fire work placement | A permitted shallow storefront could put the fixed nozzle stand inside the pumper's footprint. | A bounded, cached search requires a body-clear work position, reachable foot route and unobstructed stream. Inspection uses the same physical placement rule. |
| Hose routing | Static foot routing could choose a diagonal through the pumper's rear corner despite usable space around it. | Hose plans include real front/rear corner routes around the apparatus, retaining segment obstruction checks, length limits and bounded retries. |
| Extinguisher obstruction | Range and aim alone allowed the player's extinguisher to remove storefront heat through a vehicle or wall. | Player suppression now checks the same physical stream obstruction used by the crew. |
| Smoke damage | The smoke floor expression could raise a separately injured customer's health back to 25. | Smoke only reduces health while it is above its floor; it never heals unrelated injuries. |
| Fire unit withdrawal | Burning apparatus or an entirely unavailable crew could remain recorded as on scene until timeout. | Such units enter the existing loss lifecycle. Recoverable stuns remain recoverable. |
| Fire boarding | Proximity and an offscreen fallback could board an incapacitated worker or skip a blocked final approach. | Fire boarding requires a stationary unit, a capable worker and a clear approach. Blocked late workers leave on foot; an empty pumper does not drive itself away. |
| Fire outcome | A watched but unfinished fire could receive the generic successful service-clearance outcome. | Service clearance requires knockdown and attended overhaul. Unresolved timeouts are not recorded as successful firefighting. |
| Vehicle ownership | Claimed apparatus could be put back on cleanup lists, controlled by a historical ID prefix, or deleted during a later transition. | A successful claim permanently relinquishes service ownership. Route input, stray cleanup, teardown and transition cleanup honor that handoff. |
| Occupied exits | Dead riders were skipped by claim validation and by the pending-exit retry. | Atomic claims include all occupants. Dead occupants leave in the downed state; pending exits are processed before the living-actor work gate. |
| Population allocation | Lottery delivery could evict a borrowed NPC-stop subject because its generated traffic ID still matched the disposable-vehicle filter. | Active street-service ownership protects the borrowed subject in that allocation path. |
| Arrival | A path projection could reach its end while the vehicle remained away from the actual curb stand, permanently latching arrival. | Arrival requires physical endpoint proximity. Displaced arrivals rejoin a bounded road approach instead of parking remotely. |
| Reverse recovery | Service recovery checked a straight rear sweep while applying steering, and did not publish the maneuver to the newer shared traffic reservation system. | Recovery centers the wheels at rest, reserves a fixed straight sweep, allows same-tick priority to settle, and rechecks obstruction/preemption while backing. Completion, cancellation, parking, route replacement and claims release the reservation. |
| Patrol pull-in | With a long eligible civilian car, the last patrol bends could be only 0.1 m apart longitudinally while shifting 1.1 m sideways. | The cruiser begins its curb transition earlier and has longitudinal room to complete the approach. |
| Signal restart | The central crossing box could be empty while a driver already past its stop bar was still committed to entering. A control transfer could also erase that approach memory. | Restart checks the authority's committed/entered vehicles and live lane occupation. Ordinary queues behind their bars do not prevent clearance. |
| Abandoned outage | Ordinary scene cleanup could restore an interrupted outage without any all-red clearance. | Unseen retirement uses the same 2.4-second clear interval without service credit. An occupied 12-second hold returns to failed all-way-stop control and retries. |
| Police evidence | The service-report adapter used an authored-chase helper that erased an existing identity and hunt. | Reports use the evidence-aware dispatch path. Recorded observation time and appearance are retained; an urgent radio report can expedite dispatch without inventing a patrol sighting. |
| Witness memory | A later crew member could see an old impact location and infer the player's current identity; conversely, the hit's own stun could prevent its conscious victim from remembering an observed assault. | Capture actual witnesses and the suspect at the action. Damage records consciousness before applying its reaction. Only those surviving witnesses can report, and reporting waits until they recover. A witnessed vehicle entry records that exact car. |
| Dynamic scenery | Service work and some mission-role service driving used the base world rather than the active physical world. | Work, route sensing and claim exits now include active gates, barriers and other dynamic collision geometry. |
| Refuse loading | The truck's solid rear face concealed the bag and packer; scene-only props could retain a culled vehicle's old transform. | An open loading recess and shared hopper dimensions align the truck and load trajectory. Equipment follows the actual vehicle chassis and visibility. |
| Refuse continuity | A completed load disappeared before the compactor had visibly taken it in. | The loaded bag remains in the hopper during the packer's intake stroke. |
| Ground contact | Hose, bags, cabinet bases and feet assumed the simulation's flat plane although rendered roads, sidewalks and ramps have different heights. | Service presentation samples those supporting surfaces. Lift and work poses use the model's actual sole/leg geometry; hose spans follow elevation changes. |
| Equipment contact | The nozzle's supporting hand, open cabinet door and toolbox lid were positioned independently of their physical connections. | Fixed-length arms place both hands on the nozzle. Door and lid centers derive from their hinge positions and opening angles. |

The load path now enters through the rear opening, with the loader aligned behind it. The blade and hydraulic rods belong to the vehicle skeleton, so a retained truck keeps its mechanism after the service scene ends. Reduced motion holds the packer at rest rather than snapping to half stroke. The fixed hose pool accommodates both bounded routes after surface subdivision; water and mist remain bounded independently.

These findings also narrow the confidence of the earlier reviews: checking the signal's lamp state alone did not establish safe restart ownership, and matching an animation timer did not establish that the vehicle mesh left the action visible. The repaired code is reviewed at those boundaries, rather than treating a locally consistent state machine as sufficient evidence of the whole event.

## Validation status and limits

This work follows the repository's approval rules: no game instance, browser session, headless task, new test, expanded assertion, or new CI job was started as part of the source design and critique passes. The existing Pages release workflow is the repository's explicitly exempt release route.

Source inspection can establish control ownership, state transitions, gating, cleanup, and whether rendered equipment is tied to real work. It cannot establish perceived normal-zoom readability, the final mix of reused audio against traffic, or street-level visual clearance in a rendered frame. Those observations should be reported as unverified until a permitted live review takes place.
