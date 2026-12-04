# Traffic drivers

Ambient traffic has stable personalities, predictive driving decisions and short-lived reactions to what happens on the street. Drivers use the same throttle, brakes, tire grip, damage and collision solver as the player.

## What changes on the road

Drivers follow rounded paths, slow before bends, and choose following distances from both speed and temperament. They anticipate slower vehicles, crossing traffic, pedestrians approaching their lane, static obstacles and sounding emergency vehicles. A queue or somebody crossing is an intentional stop; it no longer automatically triggers the old reverse-after-waiting behavior.

When room permits, impatient drivers can attempt a pass around a stopped vehicle or a slower moving leader. A pass must fit on the road, avoid nearby junctions, and pass a prediction of vehicle, pedestrian and obstacle clearance. Recovery reverses also require clear space behind the car. Some city drivers expand their circuit across additional clear blocks after a lap.

A vehicle approaching head-on in the driver's lane is handled separately from a queue. Drivers can make an early, swept-clearance-checked move aside, preferring the right where there is room and considering the other side when that is the clear escape. They remain on asphalt and hold the offset until the opposing vehicle has passed or a safe merge becomes available. This safety response also takes priority over an angry pursuit. A close, stopped head-on obstruction can permit a short checked retreat; ordinary queues still do not trigger reverse recovery.

An assertive driver may follow more closely and accelerate sooner. A cautious driver leaves more room and takes corners slowly. These differences remain visible even when nobody provokes them.

## Stable personalities

The game seed and vehicle ID select a profile and independently vary its traits. This does not consume the random stream used to populate the city or run story systems. The weights describe the population distribution, not an exact quota in every game.

| Profile | Weight | Typical behavior |
| --- | ---: | --- |
| Cautious | 19% | Slower pace, long following distance, gentle acceleration, easily frightened. |
| Relaxed | 18% | Unhurried, patient, generous space and slower reactions. |
| Commuter | 28% | Moderate pace, spacing, patience and confidence. |
| Assertive | 15% | Faster starts, shorter gaps, earlier attempts to pass; can retaliate after sufficient provocation. |
| Hothead | 9% | Fast, impatient and quick to anger; can pursue, briefly brake-check or deliberately bump an offender. |
| Professional | 11% | Measured pace, room for braking, controlled corners and a relatively calm temperament. |

Each driver also has continuous variation in cruise speed, headway, minimum gap, accelerator use, comfortable braking, cornering, reaction time, patience, temper and courage. The vehicle's physical limits still apply.

## Provocation and consequences

Collision blame uses the participants' incoming motion before collision impulses change their velocities. A scraped or struck driver reacts to the actual other vehicle, which may be another NPC. An aggressor's repeated contact with its existing target does not continually renew the grudge.

Repeated honks at a nearby driver and dangerous cutoffs can build irritation. Holding the horn counts as one social event. Horns alone do not start a pursuit. A serious collision, or enough accumulated provocation followed by a direct incident, can push assertive drivers and hotheads into retaliation. Frightened drivers instead increase their pace along their current or return route; they do not plan a separate route away from the threat. Weapon danger can interrupt cooling down to start a bounded escape without rearming anger, and repeated hits do not extend an escape already in progress.

Pursuit is limited by time, distance, visibility, vehicle condition and the availability of the offender. Drivers remember a last observed location, lose an unseen offender after 4.5 seconds, and give up beyond 100 metres. At most three drivers actively pursue at once. An encounter is capped at 28 seconds; repeated incidents do not extend its original deadline. Cooling down prevents an immediate new grudge.

The most aggressive city drivers can briefly brake-check an aligned offender behind them or commit to a short bump against one ahead. These maneuvers have separate cooldowns and avoid junctions. Other cars, pedestrians and buildings still impose braking constraints. The driver returns toward its ordinary circuit after a pursuit ends.

## Horns belong to drivers

Horns follow simulation decisions: impatience in a queue, a collision, fright or an angry pursuit. The sound comes from that car's position. Per-driver cadence and the audio mix's global limit prevent simultaneous reactions from becoming a continuous wall of horns. Expired or competing cues are consumed instead of being replayed later when the player approaches. The former random nearby-witness horn in collision audio has been removed.

## Authored vehicles and saves

The controller is restricted to ordinary `traffic-N` vehicles and the county's authored traffic duties. Police, mission rivals, ambulance arrivals and crime escape vehicles retain their existing controllers. County drivers keep their authored routes and base speeds, with a smaller personality speed range; city circuit expansion, passing and pursuit rerouting do not replace those rural routes.

Driver mood, route decisions, perception and horn timing are transient. Existing vehicle snapshots and the save version remain unchanged. Personality can be reconstructed from the same seed and ID, while active anger does not become a permanent saved grudge. Taking a car removes its NPC driving state; destruction and fire-related driver departure also clear it.

## Implementation and tuning

| Module | Responsibility and useful tuning points |
| --- | --- |
| [`traffic-personality.ts`](../game/core/traffic-personality.ts) | Profile weights and trait variation; normalized incident severity; anger/fear thresholds; incident, episode and horn cooldowns. Headway/reaction/patience use seconds, minimum gap uses metres, comfortable braking uses m/s². |
| [`traffic-routing.ts`](../game/core/traffic-routing.ts) | Rounded path geometry, local path projection, speed lookahead, corner speed and lane-offset street routes. |
| [`traffic-perception.ts`](../game/core/traffic-perception.ts) | Shared pre-movement snapshot, 16-metre spatial cells, bounded lookahead, bumper gaps, crossing priority, pedestrian prediction and swept maneuver clearance. |
| [`traffic.ts`](../game/core/traffic.ts) | Steering/pedal decisions, sensing cadence, passing, checked reverse recovery, attribution, pursuit limits and recovery of the ordinary route. |
| [`simulation.ts`](../game/core/simulation.ts) | Spawn initialization, snapshots before vehicle integration, collision hooks, player weapon attribution and danger/horn input. |
| [`main.ts`](../game/main.ts) and [`city-audio.ts`](../game/city-audio.ts) | Transfer of active horn pulses to positional recorded audio. |

`VehicleState.traffic` exposes the profile, mood, anger, fear and observed offender, plus the controller's current `behavior`, `desiredSpeed` and `blockedBy` diagnostics. This state describes decisions; it is not a second physics engine.

## Validation recorded during implementation

| Existing validation | Result |
| --- | --- |
| `npm run typecheck` | Passed on the integrated traffic implementation. |
| `npm run build` | Passed, including the production bundle and corresponding source archive. |
| Targeted regression selection | 28 existing cases passed. |
| `tests/bellwether-trip.test.ts` | Passed on the latest routing code: the physical Switchyard–Latchford trip, sealed-truck scale work, both county endings and the return journey. One existing case, approximately 56.9 seconds wall time. |
| `tests/people-like-us.test.ts` | All three existing cases passed, including both complete M06–M10 routes. The Palace delivery regression is resolved by checked head-on yielding. |
| `auditCitySoak(1998)` | Passed: 180 simulated seconds / 10,800 ticks, 190 peak vehicles, all 157 traffic vehicles travelled and all 157 still advanced during the final minute; 68,400 body samples. |

The broad existing simulation run completed with 587 cases: 578 passed and nine failed. It exposed two traffic regressions: county waypoint advancement and repeated collisions during the Palace delivery drive. Both were corrected, and the existing Bellwether and Palace playthroughs passed focused reruns.

The other seven failures reproduce on an untouched checkout of `main` at `16281c6`: Courtesy Call's boxed-in capture, the Red Tag and White Glove physical playthroughs, the P00 walking waypoint, on-foot diagonal normalization, fenced-patrol reverse recovery, and prior-collision/first-shot report counting. No test cases, assertions, suites or workflow triggers were added or expanded. Browser and deployment verification are recorded separately in the release pull request.
