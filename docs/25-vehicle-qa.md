# 25 — Vehicle review repairs and QA

This records the repair and QA follow-up for [PR #3](https://github.com/dovvnloading/grand-theft-voxel/pull/3), following the [review of the first implementation](https://github.com/dovvnloading/grand-theft-voxel/pull/3#pullrequestreview-6117428528). That revision contained 177 models, including 105 traffic-eligible and 72 reserved models. The measurements below describe that historical revision. The current [catalogue](vehicle-roster.md) contains 187 models across 30 body families; the ten subsequent local models and their review are covered in the [regional-vehicle record](40-regional-vehicles.md).

## Reviewed defects and repairs

| Finding | Reproduction | Repair and regression coverage |
| --- | --- | --- |
| Legacy Crown saves rejected at a legitimate 1% recovery floor | JSON emitted by the original serializer at `8a5502f898bfe5019e1732af85206ed57cf62a1f` restores on that version but fails on the initial fleet branch. Player, city-courier and companion snapshots use 1 while the Crown target retains live condition 0.5. | Normalize only documented historical recovery-floor differences before comparing shared snapshots. Preserve strict checks for identity, model, pose, paint and other contradictions. Keep real old-serializer fixtures, including the established 35% case. |
| Accepted stationary placements pushed into scenery | A Quay Forklift placed one metre inside the left boundary is initially clear. A fixed 2.5 m minimum boundary radius moves it into a neighboring wall by 0.125 m on the next tick. | Placement and runtime use the rotated body. Padded broad-phase bounds include rotation. Bounded, indexed world-contact repair also runs after pair separation, including stationary vehicles; a previously clear pose provides a safe fallback for conflicting constraints. |
| Freight unlock retains an ineligible recovery car | Complete P00 through M02 with the default seed: an Aster Hatch remains the pending freight vehicle, while reloading selects a van. The old one-step seed mixer also repeats the same models across the first twelve tickets. | Reconcile pending tickets with the correct pool, protect occupied/attached vehicles, and mix the world seed, ticket count and pool deterministically. Exercise the actual mission transition and reload, plus multi-ticket diversity. |
| Fresh M03 chapter restores legacy vehicle models | New chapter snapshots omit model IDs and overwrite the authored models during restoration. | Explicitly author `crown-fleet`, `tess-hatch` and `breakwater-freight`, plus the starter model. Verify identities, derived properties, briefing, checkpoint retries and round trips. Actual older snapshots still use legacy migration. |

## Additional defects found during QA

### Animated tires clipped through the road

Bind-pose geometry tests did not cover rotating square tires. An articulated sweep found tires reaching 0.270 m below the road on a monster truck and 0.238 m below it on a tractor. Steering could also extend the monster's front wheel 0.443 m beyond its declared half-width.

Tires now use five stepped voxel bands bounded by their rolling radius. Front-wheel placement reserves the steering envelope. The regression evaluates every transformed vertex across all 177 models and 18 steering/rotation combinations per model, checking finite geometry, ground clearance, physical footprint tolerance and cached culling bounds. Existing draw/material budgets remain intact. Resource ownership, repeated disposal, visible occupants and service-lamp phases are exercised across the full applicable fleet.

### Repeatable ticket identity did not persist independently

A repeatable recovery/freight ticket previously stored only the completion count in a checkpoint. A collected car left behind while driving another vehicle could therefore lose its active ticket and saved model/pose on reload. The repair adds optional ticket and vehicle snapshots while retaining version-one compatibility. Validation treats the ticket, any shared player/city/companion vehicle, and the reward ledger as one consistent state. Reloading does not reissue a collected car or pay the same ticket twice.

### Curbside parking obstructed moving traffic

Measuring distance alone hid cars repeatedly reversing along the same blocked street. The stronger route-progress audit exposed the problem: only 41 of 51 traffic vehicles advanced a waypoint in the final minute for seed 1, and 43 of 52 for seed 1998. Removing the parked cars, or moving them two metres toward the curb, restored progress in controlled runs.

Parking previously placed vehicle centres 5.1 m from the road axis while moving traffic used a 3 m lane offset. That left only 2.1 m of lateral separation, inside the AI's stopping envelope for several real model pairs. Parking now anchors the inner body edge beyond the widest civilian vehicle's lane and corner-settling clearance, then offsets the centre by the parked model's actual half-width. Every final placement is checked against scenery, other cars and world bounds. The driving AI and waypoint acceptance radius are unchanged.

The regression uses the actual Union Panel, Ferry Connector and Aster Hatch on their seeded street loops. Each must pass the parked car, complete a loop within 60 simulated seconds, retain full condition and avoid pushing the parked vehicle aside. The regression fails against the preceding parking implementation. The six-seed soak now requires actual movement and waypoint advancement together.

### Mission acceptance could exceed the vehicle population cap

Filling the public reserved-vehicle API to the 100-vehicle limit and then accepting M01 previously created vehicle 101. M02 could similarly add its freight, rival and partner without reserving three slots together.

Mission acceptance now preflights the entire encounter. Only generated ambient vehicles more than 70 m from the player can yield a slot, with the farthest selected first. Player and checkpoint vehicles, ticket and city-contract vehicles, passenger attachments, story vehicles and authored reserved units remain protected. If insufficient eligible slots exist, the offer stays available and displays a capacity notice; no cars, mission state, checkpoint, player motion, cash or rewards are changed. Tests fill the real API to capacity, exercise both successful allocations and atomic rejection, and confirm the same offer succeeds after space becomes available.

### Patrol recovery interrupted an arrest in progress

The complete compatibility suite exposed another model-dependent failure after the parking repair changed the seeded patrol selection. A Vesper Patrol entered the yard correctly and approached the stationary player, but its generic recovery reversed after 2.4 seconds of low speed. This interrupted the required 3.2-second arrest hold. The Regent Interceptor selected by the preceding random sequence happened to complete the arrest despite the same conflicting timers. Controlled runs exchanged only the random state and removed all generated curb parking to separate model selection from a physical route obstruction.

Patrol AI now shares an arrest-hold predicate with the pursuit timer: the target must be slow, in range, visible and physically reachable across the intervening segment. A valid hold applies the brake and resets recovery timers. A low fence or sight-blocking barrier prevents the hold and retains ordinary navigation recovery. The original yard-route and arrest assertion remains unchanged; added regressions exercise every model in the routine tier-one/tier-two police pools and both barrier cases. Tactical and military vehicles are not added to routine dispatch.

## Repeatable road and city audit

To run the extended vehicle audit locally, use the following command.

```sh
npm run vehicles:qa -- --json artifacts/vehicle-qa-report.json
```

`vehicles:qa` returns a nonzero exit status for a failed case and writes a machine-readable report when `--json` is supplied. To generate the report on GitHub, select `vehicle-audit` in the Manual game QA workflow. Download the `vehicle-audit` artifact from that run. [Manual game QA](https://github.com/dovvnloading/grand-theft-voxel/actions/workflows/manual-game-qa.yml)

| Audit | Cases | What is exercised |
| --- | ---: | --- |
| Driving behavior | 177 models | Eight seconds of acceleration; bounded straight-line speed; braking to rest; reverse; stopped creep; correct forward/reverse steering; paired handbrake/coasting and handbrake/normal-turn comparisons. These use the real simulation at 60 Hz. |
| Entry and exit | 1,416 pairs | Actual interaction calls at eight headings per model, checking attachment and full-body clearance. |
| Controlled wall impacts | 531 | Frontal and two oblique impacts per model; normalized damage, finite state, and a body clear of the wall after every simulated tick. |
| Reserved edge placements | 1,152 | Every reserved model at four headings near all four world edges, with nearby scenery; accepted cars must remain stationary and clear over three actual ticks. |
| City soak | 6 seeds × 180 seconds | 64,800 simulated ticks. Finite state, normalized condition, speed/velocity consistency, identity uniqueness, population budget and ambient restrictions on every tick; complete body/world/scenery checks every half second. |
| Deterministic replay | 1 additional 180-second run | Repeat seed 1998 with identical inputs and compare a SHA-256 fingerprint of the complete final simulation state. |
| Animated geometry | 3,186 model poses | All 177 models at 18 steering/rotation combinations, including ground clearance and culling bounds. Part of `npm test`. |
| Police containment | Every routine tier-one/tier-two model | Hold a stopped target for the original arrest duration without reversing or repeated collision damage; retain recovery and prevent arrest through low or sight-blocking fences. Part of `npm test`. |

The city seeds are `1`, `42`, `1998`, `2026`, `2147483647`, and `4294967295`. The soak leaves the player stationary while the real civilian AI runs. It requires at least 40 traffic vehicles initially and retains at least 90% of that population. Among the final live traffic IDs, at least 90% must travel more than 20 m during the run, and at least 90% must travel more than 15 m and advance a route waypoint in the final minute. Travel is measured from observed position changes, not an integrated speed estimate; retired IDs cannot inflate the passing count. This allows local queues while detecting widespread inactivity or oscillation. It is not a per-district throughput guarantee. The report records those counts, model diversity, peak population and deterministic fingerprints.

The regular suite also checks every model's player checkpoint at critical, damaged and full condition, unattended critical courier vehicles across repeated reloads, applicable passenger attachments, and each recovery/freight ticket model. Historical migration uses four JSON fixtures emitted by the original serializer, with provenance in [the fixture README](../tests/fixtures/vehicle-save-v1/README.md), and five emitted by the later dispatch-desk serializer ([README](../tests/fixtures/dispatch-save-v1/README.md)). Collision regressions cover every model at three edge/corner headings over 60 actual ticks and a mixed tank/coach/forklift pileup.

### Recorded extended-audit result

Final local validation passed **178 of 178 automated tests**, with no failures, skips or cancellations. The production build passed TypeScript checking, Vite compilation and corresponding-source packaging. The PR records GitHub Actions results for the pushed repair commit separately.

The repaired implementation completed all 177 road cases, 531 wall impacts, 1,416 entry/exit pairs and 1,152 reserved edge placements with zero failures. The six primary city runs checked 183,960 complete body poses across 64,800 ticks. The additional seed-1998 replay reproduced the complete final-state fingerprint exactly.

| City seed | Live civilian vehicles | Advancing in the final minute | Peak total vehicles | Distinct live models |
| --- | ---: | ---: | ---: | ---: |
| 1 | 51 | 51 | 84 / 100 | 57 |
| 42 | 53 | 52 | 85 / 100 | 53 |
| 1998 | 52 | 52 | 85 / 100 | 56 |
| 2026 | 51 | 51 | 85 / 100 | 59 |
| 2147483647 | 53 | 53 | 86 / 100 | 57 |
| 4294967295 | 53 | 53 | 86 / 100 | 60 |

All live civilian vehicles travelled more than 20 m over their primary run. The one locally queued vehicle in seed 42 remains visible in the report; the audit does not claim every street stays unobstructed at every moment.

## Integration with the voiced campaign (`main` at `aa7dadb`)

While this branch was in review, `main` shipped the voiced opening (phone, signed ticket, debrief), Denny's on-foot dispatch desk, on-foot contact acceptance for M01/M02 and city work, delivery-car persistence and Siren Test (M04). Both branches had independently added a `sideVehicle` checkpoint field with different meanings. The merge keeps both histories and reconciles them semantically:

| Area | Resolution |
| --- | --- |
| Repeatable tickets | Keep `main`'s dispatch-desk acceptance; boarding no longer activates a ticket. Keep this branch's issued-ticket model, pose and `sideJob` persistence. Denny issues a slip only against a placed, drivable ticket vehicle. |
| Dispatch-era saves | `main` wrote an accepted ticket as a model-less `sideVehicle` with no `sideJob`. Restoration migrates exactly that shape into an active ticket; a model-aware `sideVehicle` without ticket state still rejects. |
| Exclusivity | Only an *accepted* ticket counts as a job for city-contract and Siren Test overlap checks. An issued, uncollected ticket may coexist with either. |
| Recovery floors | One floor rule covers every copy of a vehicle, extended with `main`'s Aster delivery car, retained Crown and active ticket floors. The dispatch-era 1% pose-less Crown record migrates like the original 35% and 1% cases. |
| Siren Test | Tess's coupe (`m04-bell`) is authored as `vandal-gt`, protected from ambient disposal and the reserved-placement API, validated on restore, and preflighted for capacity before acceptance, like M01 and M02. |
| City work | Keep `main`'s on-foot selection of a nearby vehicle; a taxi fare is assigned to the nearest car that can actually seat the passenger. |

Branch tests that drove the old flows (enter-to-accept tickets, car-based M01/M02 acceptance, `chooseHarborOutcome`) now perform `main`'s real interactions. No vehicle, pursuit, capacity or save assertion was removed. New regressions cover dispatch-era golden saves (both accepted-ticket shapes, the pose-less Crown floor, the pending signed ticket and an in-progress Siren Test), M04 atomic capacity and reserved-ID protection, on-foot taxi seating, and the dispatch desk's vehicle requirement. Each of those regressions was confirmed to fail when its fix is reverted.

`main`'s input-driven P00 test used a point-chasing bot that cut diagonally along the kerb from the yard exit. On both `main` and this branch it lost time against traffic and the corner of the Union building (2,431 of 3,600 ticks on one leg on `main`; here a bump pinned it nose-first against the wall). The bot now follows each street segment. It completes P00 identically on unmodified `main` and on the integrated branch (125.7 s, no collisions, pursuit escaped), with all of the test's assertions unchanged.

Validation on the integrated revision: clean `npm ci`; **205 of 205 tests**; TypeScript, Vite production build and source archive; and the extended audit with zero failures (177 road models, 531 impacts, 1,416 entry/exit pairs, 1,152 boundary placements, 64,800 city ticks and 183,960 pose samples, with a matching deterministic replay). The six-seed soak table above was reproduced exactly.

## Scope of the evidence

These checks cover actual simulation, interactions, checkpoints, generated geometry, resource disposal and production packaging. The [offline contact sheet](screenshots/vehicle-fleet.svg) is regenerated from the repaired production meshes and inspected separately. It is not a browser screenshot.

The integrated revision was also checked in a desktop Chromium WebGL 2 browser against the Vite dev server. A new game starts the voiced opening with the fleet visible in traffic. The showroom lists 177 of 177 models, renders the Bastion Tank in 5 material batches and the 29-family contact sheet live, and logs no resource errors. Dispatch-era Siren Test and active-ticket saves, injected into isolated local storage, resume with Tess's Vandal GT and the repo Union Panel at their saved pose, condition and cash. The coupe responds to keyboard input. The only console message is the dev server's optional local radio library returning 404 before falling back to the shipped stations.

A complete manual campaign playthrough in the browser, mobile/touch devices and measured frame rates remain unverified. Node audit duration is a test-run measurement and must not be presented as browser frame-rate evidence.
