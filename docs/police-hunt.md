# Police tracking and coordinated searches

The police hunt extends ordinary, witnessed street pursuits with shared evidence, individual observations and physical search assignments. It works alongside vehicle identification: a unit must both see the subject and identify them before a sighting can update the hunt.

The player can break visual contact, change direction behind cover, or make an unseen vehicle change. Police keep investigating what they actually know. The pursuit still has a finite search clock, and the familiar arrest, vehicle damage, air support and roadblock systems keep their physical rules.

## Reading the pursuit

The wanted panel includes a compact record of the latest report delivered to the responding units. It stays inside the existing pursuit area, ahead of vehicle identification and nearby containment information.

| Readout | Meaning |
| --- | --- |
| **Witness report** | A civilian's observed subject and location have reached dispatch. The age belongs to the observation, including time spent making the call. |
| **Last seen** | The latest delivered police sighting. Its position is fixed until new evidence arrives. |
| **Visual contact** | At least one eligible officer currently sees and recognizes the subject. Other units may still be waiting for that officer's report. |
| **Report age** | Simulation time since the actual observation. It is independent of both the search countdown and driver recognition. |
| **Search tactic** | The current response to the evidence: checking a report, following contact, searching nearby approaches or standing down. |

A local sighting and a radio report are separate events. A unit can have visual contact before its information reaches the rest of the response. The HUD keeps the delivered report's real age; it never relabels an older witness report as a live location.

The wanted countdown remains the pursuit's actual countdown. The **Driver Recognition** bar measures whether the current vehicle has been connected to the suspect. Search age, search time and recognition progress describe different things.

## Reading the map

The crosshair marks the location of the latest delivered report. The atlas labels it with its source and age. When contact is lost, a quiet dashed outline shows uncertainty around that report. It remains centered on police evidence as the player moves.

The outline is an estimate of the search area. Crossing it does not clear heat, guarantee concealment or prevent a patrol from seeing the player. Scenery, distance, observer direction and the existing identification rules still decide whether a unit can establish contact.

The new overlay displays no hidden player route, predicted player icon, future ambush position or additional enemy markers. Existing destinations remain visible over the area shading. Physical roadblocks, deployed strips and their actual openings keep their own presentation above the evidence overlay.

## How police remember a sighting

Each accepted sighting records the observed subject, position, observation time and reporting source. Evidence delivered late cannot replace a newer sighting. A witness report continues to describe the person or vehicle seen at the incident, even if the player changes vehicles before the call finishes.

Motion is inferred from consecutive sightings of the same subject. The hunt does not read a concealed vehicle's current velocity to predict its escape. A change of subject, an old observation or an implausible jump cannot supply a fresh movement estimate.

Individual units can act on their own recent observations while dispatch shares information with the rest of the response. Radio delivery has a short delay. A lead unit can keep following what it sees while backup acts on its latest delivered report.

The hunt keeps a bounded recent trail. A substantial change in reported position or subject causes the search assignments to be reconsidered. Uncertainty grows with the age of the evidence and its observed movement, up to a fixed limit. Checking an area changes which assignments remain; it does not turn that area into a permanently safe zone.

## Searching real places

The director gives available units distinct jobs. One unit leads. With sufficient heat and observed vehicle motion, a ground unit can intercept along the observed route while another covers an approach. Other units investigate and search compatible areas. An interception uses recorded motion and actual street geometry.

Search targets come from the last delivered evidence and the world. Road assignments use real city, regional or county roads. Foot searches can check reachable space around nearby building corners. Air and marine units receive compatible search areas when available. Existing physical roadblock crews retain their containment assignment.

Assignments belong to individual units. Ground crews reserve separate inspection positions, including when road and foot waypoints describe the same place. A location becomes checked only after a unit physically arrives and spends time examining it. A distant area cannot be cleared merely because the global search timer advances.

Movement systems report progress. If an assignment is blocked or a unit stops making progress, its claim can be released so the search can continue. A short detour is allowed, but circling or reversing without a closer approach cannot renew the assignment indefinitely. Incompatible or unreachable routes do not grant a successful search result. Losing a unit also releases its unfinished work.

A stopped cruiser can make a short, slow turnaround when a new assignment requires it. The maneuver checks its turning bodywork and the movement of nearby people and traffic before applying reverse power; a person behind the cruiser keeps it stopped.

Nearby gunfire can provide an uncertain lead during an existing hunt. One available responder investigates while the others keep their work. A heard shot does not identify a replacement vehicle, overwrite the confirmed sighting or reset the finite pursuit countdown. A newer confirmed sighting retires older sound leads. Police still need valid visual identification to resume pursuit.

## Reactive behavior

The director and individual assignments use reactive behavior trees. Their conditions are reevaluated from the root, so a fresh sighting can interrupt a search and a blocked route can interrupt travel. The assignment sequence claims a place, travels there, scans and only then reports completion. The movement and combat systems execute those decisions; choosing a behavior does not teleport a unit or invent a successful search.

Foot officers use the same approach for actual engagement. Their priorities cover team spacing, a committed attack, physical cover, recognition, assigned travel and scanning, restraint, aiming, tackling and pursuit. Cover behavior uses existing real cover positions, peeking, withdrawal and flanking. Officers still need physical contact to arrest, and the existing rules decide when they may use firearms.

## Search duration and escape

Systemic hunts have enough time for units to travel and investigate. Their base search times are:

| Wanted level | Search time |
| --- | --- |
| 1 | 24 seconds |
| 2 | 32 seconds |
| 3 | 40 seconds |
| 4 | 48 seconds |
| 5 | 56 seconds |

These times apply to the search phase after contact is lost. A fresh confirmed sighting can resume pursuit, and a fresh witnessed report can renew the search under the existing reporting rules. Search coverage and uncertain sound leads do not secretly extend the countdown. Authored pursuits without the systemic identity record retain their existing timing.

## Dispatch and accessibility

Short **Police Search** notices describe meaningful decisions made by the response. They use the existing notification cue and channel, keeping the pager chirp available for actual incoming pages. Routine search messages yield to story dialogue, an existing arrest warning or another physical hazard notice. Rapid repeats are suppressed, and old orders are not queued to play after the situation has changed.

The HUD uses ordinary language. It displays no behavior-tree node names, probability percentages or internal unit identifiers. Report age can update without producing a new screen reader announcement every second. Contact and meaningful tactic changes receive bounded announcements; map descriptions explain the evidence marker and uncertain search area.

Static shapes and steady colors communicate the state without flashing or pulsing. Narrow and shallow screens use a compact search status inside the existing wanted panel. The map, vehicle controls and handbook use their existing keyboard, controller and touch controls.

## Scope and implementation

The hunt is attached to systemic pursuits with an identity record. An authored pursuit without that record retains its scripted rules. Hunt memory belongs to the current pursuit and does not become a permanent criminal record.

| Responsibility | Source |
| --- | --- |
| Shared evidence, unit, sector and order contracts; presentation projection | `game/police-hunt.ts` |
| Evidence delivery, search coordination and assignment progress | `game/core/police-hunt.ts` |
| Reactive behavior-tree evaluation | `game/core/police-behavior.ts` |
| Systemic search duration and existing response pacing | `game/core/police-response.ts` |
| Observation collection, reported incidents and hunt integration | `game/core/simulation.ts` |
| Foot behavior execution, cover, engagement and arrest | `game/core/police-pursuit.ts` |
| Ground, air, marine and containment execution | `game/core/patrol-search.ts`, `game/core/helicopters.ts`, `game/core/marine-traffic.ts`, `game/core/police-containment.ts` |
| Evidence readout, map drawing and accessible descriptions | `game/ui-police-hunt.ts`, `game/police-hunt.css`, `game/ui.ts`, `game/ui-map.ts`, `game/ui-atlas.ts` |
| Dispatch presentation | `game/main.ts`, `GameUI.notifyPoliceHunt` |

The interface reads the director's projection. It never chooses targets, advances searches, publishes new evidence or changes an officer's behavior.
