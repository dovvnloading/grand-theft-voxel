# Traffic controls and roadside enforcement

The road authority is shared by the street furniture, NPC drivers, player instruments, and police observations. A visible red light and the law that applies at that stop bar use the same junction, approach, and simulation clock.

## Driving rules

Vesper Bay's arterial intersections have signals. Neighborhood intersections use all-way stops. County and regional controls come from actual shared road vertices, including angled T junctions. Short private approaches, dead ends, and bridge decks do not acquire invented junctions. County approaches end at their real upstream bend; the city grid does not extend indefinitely into the expanded map.

| Rule | Behavior |
| --- | --- |
| Signal cycle | Each axis receives 22 seconds of green and 3.2 seconds of amber, followed by 2.4 seconds of all-red clearance before the conflicting axis receives green. |
| Amber | NPC drivers stop when comfortable braking permits. A driver too close to stop may proceed only with enough amber remaining to reach the bar and a clear, lawful movement. An unused permission is revoked if the vehicle stops before entry or the signal turns red. |
| Left turns | A circular green yields to approaching traffic in the opposing through/right-turn lane. Opposing left turns use stable priority, and traffic already inside is allowed to clear. |
| Stop signs | A complete stop requires one second at no more than 0.35 m/s near the stop bar. |
| Stop priority | Earlier arrivals proceed first. Simultaneous arrivals yield to the right, with a stable tie-break for a complete four-way tie. |
| Intersection clearance | NPCs wait for conflicting traffic already inside, and avoid entering when the intended exit is blocked. A stop-sign reservation lasts until the actual vehicle clears in any exit direction. |
| Speed limits | City and urban regional arterials: 50 km/h. Local roads: 40 km/h. County 8: 60 km/h. |

Approach distances account for the leading edge of the vehicle's rotated footprint. A bus therefore stops with its front behind the same bar as a small car. The integrator uses actual weather and damaged-brake performance when approaching a held bar, with a final 12 cm bumper margin that prevents the next forward step from overshooting. Scheduled buses use a precise low-speed controller instead of coasting through a requested stop. Vehicles already across the line continue clearing the intersection; collision response and the player's driving remain physical.

Legal waits propagate through the snapshotted leader chain, including queues longer than an individual driver's signal lookahead. They suppress overtaking, queue horns, and stuck/reverse recovery. Existing immediate collision and pedestrian avoidance still applies.

Routine traffic patrols drive ordinary circuits with the same road authority. An assigned unit responding to a traffic violation uses its emergency signal and follows the subject with physical vehicle avoidance.

## Witnessed violations

There are no invisible traffic cameras or global automatic fines. A living city or county officer must actually see the driving behavior through the existing police range, field of view, and line-of-sight rules.

| Offence | Evidence | Fine |
| --- | --- | ---: |
| Red light | The leading bodywork crosses the stop bar while that approach is red. | $180 |
| Stop sign | The vehicle crosses without completing the full stop. | $120 |
| Speeding | The same patrol observes more than 3 m/s over the limit for 2.5 seconds. | $90 plus $35 per started 10 km/h of excess, capped at $350 |
| Wrong-way driving | Sustained movement against the signed road direction on the wrong side, observed for 2.5 seconds. Junction turns are excluded. | $150 |

Red-light observation interpolates the crossing time within the simulation tick. Entering on amber or clearing an intersection after a lawful entry does not become a red-light offence. Changing vehicles, restoring a checkpoint, or a discontinuous pose resets the crossing observer. A narrow collision grace prevents a stationary, non-accelerating driver from being ticketed merely for being pushed over a line.

A stop can collect up to four witnessed offences while the player is pulling over. Continuous speeding and wrong-way behavior do not repeatedly add the same offence to one citation.

## Stop, citation, and escalation

1. **Pull over.** The witnessing patrol signals and follows. The player has 35 seconds to clear the intersection and pull to the right-hand curb, a lay-by, or a parking area. The interface explains an unsafe stopping place or a blocked approach.
2. **Officer contact.** The driver remains still while the patrol stops and an officer leaves through a clear physical door. The officer walks to the player; a ticket cannot be settled remotely through a wall. The player can leave the vehicle and remain nearby, or re-enter the original vehicle to reposition it.
3. **Review the citation.** The live card lists each offence, the total fine, and available cash. Normal movement remains available, so leaving is an actual gameplay choice.
4. **Pay and leave.** Payment validates the stop, officer contact, and available balance, deducts the exact amount once, releases the driver, and requests persistence of the receipt.
5. **Custody if unpaid or refused.** Refusal or inability to pay gives an explicit custody notice. The player can surrender, or remain still for the ten-second custody grace to finish. Arrest requires a physically usable extraction door and uses the game's existing checkpoint recovery.
6. **Criminal pursuit if the player flees or fights.** Continued flight escalates to the existing wanted system. The report retains the last observed location; it does not reveal an unseen destination. Violence continues through the existing crime, arrest, and armed-response rules.

The civil stop itself has no wanted stars and does not invoke the ordinary tackle, arrest-timer, or firearm behavior. A temporarily blocked or out-of-view patrol cannot turn a stationary driver's compliance into a failure-to-yield charge. Simply holding a weapon is still governed by the existing police threat rules.

| Action | Keyboard | Controller | Touch / pointer |
| --- | --- | --- | --- |
| Pay the displayed citation | Interact, E by default | Y | USE or Pay button |
| Refuse payment | Command, Q by default | X | Refuse fine button |
| Surrender during custody | Interact, E by default | Y | USE or Surrender button |

The card follows remapped keyboard bindings. During citation selection, controller X refuses instead of also changing the radio. The interaction and command pulses are consumed before companion or hold-up actions. The card moves into the lower console on compact screens, and phase changes receive an accessible live announcement.

## Integration and state

The law applies to eligible ordinary road travel. Scripted missions, active races, interiors, boats, aircraft, and special chapter choreography retain their existing directors. Beginning another activity, shopping through a paused service menu, capturing a travel checkpoint, or switching protagonists cannot bypass an active stop.

Ambient patrol streaming replaces an unseen civilian traffic slot, retaining the fleet ceiling. It protects owned vehicles, scheduled buses, and the other protagonist's transport. Up to two registered patrols are sought in the nearby area. Visible or assigned units remain physical; distant units retire through the existing police cleanup, and stale route registrations are removed.

Paid fines update checkpoint cash and the matching reward ledger before the payment event is persisted. If browser storage fails, the existing save-retry behavior retains the paid state in the live session. The traffic stop, assigned officer, observation history, and ambient patrol routes are transient; checkpoint recovery and save restoration rebuild them from a fresh game state. No save-format migration is required.

## Code ownership and tuning

| File | Responsibility |
| --- | --- |
| `game/traffic-controls.ts` | Shared junction catalogue, finite road segments, approach geometry, speed zones, and signal clock. |
| `game/core/traffic-controls.ts` | Per-tick vehicle snapshots, braking limits, full-stop dwell, conflict checks, and junction reservations. |
| `game/core/traffic.ts` and `traffic-perception.ts` | Applies the road authority to the existing driver personalities and collision perception. |
| `game/core/traffic-law.ts` | Witness evidence, civil stop phases, citation prices, payment, custody, and escalation. |
| `game/core/simulation.ts` and `police-pursuit.ts` | Ambient patrols, physical following and officer contact, player actions, checkpoint gates, and criminal handoff. |
| `game/render/traffic-controls.ts` | Instanced signal fixtures, phase-matched practical lights, signs, stop bars, street lettering, and speed signs. |
| `game/render/traffic-signal-materials.ts` | HDR lens optics, depth-tested halos, pavement spill, and weather/daylight tuning. |
| `game/ui-traffic-law.ts` and `traffic-law.css` | Road instruments, itemized citation, controls, responsive placement, and announcements. |

Signal duration and stop requirements are exported constants in the shared module. Prices, observation durations, and stop grace periods are in the law module. Keep render timing and enforcement linked to those definitions when changing the rules.

Traffic furniture uses shared geometries and a single lettering atlas, batched into spatial chunks. Steel masts, mounting hardware, recessed optics, visors and curb repeaters distinguish the fixtures at street level. True green, orange amber and red lenses retain HDR radiance until the existing bloom and tone-mapping pass. The lamp positions remain distinct when colors are difficult to distinguish.

Lens and spill instance colors update when their phase changes. Depth-tested optical halos stay behind opaque scenery, while pavement spill responds to darkness, wetness and snow cover. Wet-road reflections come from the existing scene color/depth pass, so they share the current lamp state and its visibility limits. Nearby signals register with the existing two-light environmental pool rather than allocating lights or shadow maps per intersection. The renderer updates signal sources before selecting the practical lights for that frame.

World changes rebuild the catalogue and furniture, interiors use their own scenes, and disposal releases instance resources and unregisters practical sources. Posts are visual street furniture; physical pole destruction is outside this implementation.

### Stop-light polish validation

The December 5, 2026 update was reviewed through the controller, integrator, route follower, rendering and lighting-pool callers. It adds no tests, audit scripts or CI jobs. In accordance with `AGENTS.md`, no local/headless checks or game/browser session were started. The existing push-to-main Pages workflow remains the production compilation and publication gate. Rendered appearance, frame time and live traffic scenarios require a separately authorized game session; source review does not certify an AAA visual quality level.

## Verification record

The repository's existing checks and manual source review are used for this change. No test cases, assertions, audit scripts, or CI jobs were added or expanded.

- Production TypeScript, Vite, and corresponding-source package build passed after integrating current main at `2e5b04d`.
- The broad existing input, simulation, vehicle integration, vehicle save, traffic, and rendering selection completed with 113 passes and four failures. All four failures reproduce on untouched base commit `63629e636f82085242a44117a58b57b2f95bfe09`: two roof-layout expectations, the Quay forklift material budget, and the seeded moving-vehicle population expectation.
- A focused rerun passed all 22 existing input cases and all 11 selected deterministic simulation, patrol, sightline, escalation, and save/recovery cases.
- After correcting intersection reservation release, the existing traffic-loop case fails its old requirement that the ferry bus change four waypoints within 60 seconds. Manual simulation observation of that same fixture showed the existing route variation expanding the circuit from 74 to 234 metres wide. With lawful red and stop-sign waits, waypoint changes occurred at 3.35, 22.38, 72.83, and 100.62 seconds. At 120 seconds both vehicles retained 100 health, the parked vehicle was unmoved, and the bus had resumed driving after its next green. This is a changed timing expectation, not an observed permanent stall; the test was left unchanged.
- A manual simulation rehearsal staged an eligible player and staffed patrol at the real junction `(-320, -320)`, with the full world geometry and nearby civilian vehicles removed to isolate the encounter. Ordinary throttle, steering, braking, and interaction ticks produced a red-light violation, patrol following and parking, officer dismount and doorway approach, and a citation with wanted state still clear. No enforcement phase was manually set.
- Paying that reached $180 citation changed cash from $250 to $70, committed checkpoint cash $70, released the stop, and rejected repeated payment. A save/restore retained $70 and rebuilt empty transient stop/patrol state. Forks of the reached citation observed unaffordable payment entering custody, physical surrender and arrest without injury, refusal preserving cash, flight escalating to tier-two pursuit, and an obstructed extraction door preserving custody without teleporting the player out. These were simulation observations, not a rendered browser playthrough.

The available visible browser cannot initialize WebGL 2: the existing public build displays its graphics-support message. Consequently, an in-game visual and controller playthrough could not be completed in this environment. Source review and a successful production build do not establish a visual certification or an AAA production-quality claim.
