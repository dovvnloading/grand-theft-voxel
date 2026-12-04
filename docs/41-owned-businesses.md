# Owned businesses: complete design and production plan

Four purchasable establishments add 20 authored chapters and 12 rotating repeat shifts. Beacon is an independent, struggling ambulance contractor serving the hospital; buying it does not buy the hospital. Patchwork performs genuine on-foot inspection and repairs on actual customer cars, without pretend towing. All stories are original and grounded, with no required combat or clinical procedures.

## Official inspiration

- [Rockstar GTA III manual](https://media-rockstargames-com.akamaized.net/rockstargames-newsite/img/manuals/en_us/GTATrilogy_GTAIII_PS2_Manual_M01.pdf): vehicle-specific side jobs.
- [Rockstar Vice City asset progression](https://support.rockstargames.com/articles/1QdvJqnPDQLhcJIEYdvC17/running-out-of-missions-to-do-in-vice-city-for-ios-android): businesses such as Kaufman Cabs have their own authored mission strands.
- [Rockstar Taxi Work introduction](https://www.rockstargames.com/newswire/article/17384a7312771k/take-on-a-new-side-hustle-with-the-taxi-at-the-downtown-cab-co/): recognizable company, vehicle and repeatable work.
- [Rockstar title update 1.68, Salvage Yard section](https://support.rockstargames.com/articles/52mq4lkIYroqlliAhdcSb4/gtav-title-update-1-68-notes-ps5-ps4-xbox-series-x-s-xbox-one-pc): ownership unlocks work and active service supports income. This design borrows business progression rather than robbery missions.

## Acquisitions

| ID / business | Contact / premise | Price | Model / color | Income per 300 active seconds / treasury cap |
| --- | --- | ---: | --- | --- |
| taxi / Cross Town Cabs | Mina Cole needs investment to keep the yard open and win back regulars. | $2400 | regent-cab / 0xe8bd45 | $90 / $450 |
| medical / Beacon Medical Dispatch | Len Ortiz needs help saving an independent ambulance contractor and its hospital agreement. | $3600 | vesper-ambulance / 0xe9e3d3 | $130 / $650 |
| recovery / Patchwork Roadside | Jo Flint needs capital and a driver to turn a small garage into dependable roadside cover. | $3000 | grid-service / 0xd79449 | $110 / $550 |
| courier / Harbor Parcel Co. | Ada Finch needs to clear returned parcels, restore routes and regain commercial customers. | $2000 | parcel-express / 0x64b9a9 | $80 / $400 |

Properties are independently purchasable. Chapter 1 unlocks three repeat shifts in rotation. Chapter 3 starts half-rate income; chapter 5 enables full income. Treasury holds five full-rate periods and accrues only during active simulation. Collect it at the property. Ownership, chapters, rotation, treasury and active jobs persist. Purchase deducts once. Free retries preserve prior chapters. One active job cannot silently replace another mission. A company vehicle is supplied. Death, arrest, destruction or abandonment offers a clear retry. Completion pays and advances once, then saves. Missing a bonus never erases base pay.

## Geometry and route dictionary

| Property | Reserved block x,z | Desk x,z | Fleet bay x,z | District |
| --- | --- | --- | --- | --- |
| Cross Town Cabs | -200,-200 | -200,-175 | -188,-181 | low-ward |
| Beacon Medical Dispatch | -280,-440 | -280,-415 | -268,-421 | municipal-core |
| Patchwork Roadside | 440,-280 | 440,-265 | 452,-269 | switchyard |
| Harbor Parcel Co. | 360,-120 | 360,-95 | 372,-101 | breakwater |
| Vesper General Hospital | -280,-520 | -280,-495 | Not owned | municipal-core |

Fleet heading is Math.PI radians, facing the open southern apron. Patchwork's desk and bay sit north of the siding's clear right of way, leaving its rail corridor unobstructed. Hospital ID: vesper-general. These are separate reserved lots; existing landmark indices stay stable. Routes use accessible forecourts from game/city-content.ts, or business desk coordinates above. The 31 depot-return stages use the **fleet bay**, with an explicit parking instruction; the medical finale finishes at the hospital.

The acquired premises occupy compact parts of their blocks, retaining compatible original neighborhood buildings around them. Cross Town uses a 16 by 20 m garage between the existing houses; Beacon uses a 28 by 22 m garage on the west side; Patchwork uses a 14 by 18 m workshop in the northeast corner; Harbor Parcel uses a 30 by 18 m warehouse at the rear. Vesper General's 28 by 24 m reception building occupies the western portion of its block. Dispatch offices are part of these signed buildings, with the existing outdoor desks, rather than additional freestanding wings.

Retained buildings keep their original IDs, footprints, forms and layouts. Retention requires 2 m separation from the new premises, clear original side courts, and clearance from the dispatch props, fleet bay and direct approach to the south street. A separate pedestrian approach and the hospital handover area remain open. Existing railway setbacks still apply. Removed original footprints remain only in the architectural assignment baseline, so rebuilding these five sites does not redesign unrelated streets.

| Short name | Landmark ID | x,z |
| --- | --- | --- |
| Ferry | ferry-terminal | -360,65 |
| Diner | mercer-diner | 43,45 |
| Shipyard | ship-repair | 440,65 |
| Clinic | low-ward-clinic | -360,-255 |
| Memorial | long-night-memorial | -200,-255 |
| Market | canal-market | -40,-175 |
| Sutter | sutter-court | 40,-335 |
| Union | union-garage | 200,-255 |
| Freight | freight-exchange | 360,-335 |
| Scrapworks | scrapworks | 520,-175 |
| Civic | civic-hall | -200,-495 |
| Archive | dispatch-archive | -360,-415 |
| Radio | vesper-radio | 40,-495 |
| Crown | crown-headquarters | -200,-655 |
| Gardens | highwater-gardens | -360,-575 |
| Title | title-office | 40,-655 |
| Palace | blackglass-palace | 280,-575 |
| Arcade | blue-hour-arcade | 440,-495 |
| Lantern | lantern-court | 520,-655 |
| Hospital | vesper-general | -280,-495 |

## Stage rules

P = passenger pickup, D = passenger drop-off, L = load goods, H = hand over goods, I = inspect customer car, F = fix customer car, R = return. Routes below list exact ordered stages. Each stage has a destination label, world marker, action prompt and contact message. Only the assigned company vehicle counts.

| Action | Requirement | Dwell before explicit interaction |
| --- | --- | ---: |
| P/D | Player inside assigned stopped vehicle at marker. Medical feedback concerns fictional transport quality only. | 2s |
| L/H | Player on foot at goods marker; assigned vehicle parked within 14m. | 3s |
| I | Player on foot beside actual customer car; assigned service pickup within 14m. | 3s |
| F | Player on foot beside actual customer car; assigned pickup within 14m. Moving away interrupts repair. | 6s |
| R | Player inside assigned stopped vehicle at the painted company bay. | 2s |

Inspection/repair pairs use the same spawned car, default mica-lx; Freight/Shipyard use union-panel vans. Repair changes that vehicle's damaged state. No towing. Campaign chapters contain 4–8 stops, target roughly 4–8 minutes at normal pace, and avoid artificial long waits. Par is seconds for a punctuality bonus; Clean is maximum cumulative company-vehicle damage. Both thresholds must hold for the bonus; completed routes always pay the base reward. All monetary values below are dollars.

## Cross Town Cabs

| ID / title | Exact ordered stages | Briefing / completion | Pay + bonus | Par / Clean |
| --- | --- | --- | ---: | --- |
| taxi-1 / Meter Running | P Ferry → D Market → P Sutter → D Diner → R Taxi | Two regulars are giving us another chance. / Both fares asked for our number. Open shifts are on the board. | 220 + 60 | 300 / 24 |
| taxi-2 / The Regulars | P Sutter → D Freight → P Market → D Gardens → P Civic → D Diner → R Taxi | A dock worker, shopper and clerk need reliable rides. / Three repeat bookings. The yard is earning its name back. | 280 + 75 | 360 / 22 |
| taxi-3 / The Scenic Route | P Ferry → D Memorial → P Memorial → D Gardens → P Gardens → D Palace → R Taxi | Let a visitor stretch their legs at the memorial and gardens before the theater. / The ferry desk recommends us. Sightseeing bookings and income begin. | 340 + 90 | 390 / 20 |
| taxi-4 / Shift Change | P Hospital → D Sutter → P Shipyard → D Market → P Arcade → D Civic → R Taxi | The bus missed three shift changes. Their workers need us. / The late shift has a dependable ride. Employers want regular pickups. | 400 + 100 | 420 / 18 |
| taxi-5 / Back in Business | P Ferry → D Crown → P Hospital → D Gardens → P Palace → D Lantern → R Taxi | Our contract trial combines a visitor, neighbor returning home and theater staff. / Contracts signed. Cross Town has full income and steady work. | 500 + 125 | 450 / 18 |
| taxi-repeat-1 / Neighborhood Fares | P Market → D Sutter → P Clinic → D Diner → R Taxi | Shopping bags and a neighbor outside the clinic. / Local round complete. | 180 + 45 | 280 / 22 |
| taxi-repeat-2 / Night Connections | P Arcade → D Lantern → P Palace → D Ferry → R Taxi | The late crowd needs connections across town. / Everyone made their connection. | 220 + 55 | 340 / 20 |
| taxi-repeat-3 / Commuter Circuit | P Sutter → D Freight → P Civic → D Shipyard → P Radio → D Gardens → R Taxi | Three commuters on different shifts. / Tomorrow's bookings are coming in. | 260 + 65 | 390 / 20 |

## Beacon Medical Dispatch

All passengers are stable fictional transport cases. Quality and timeliness affect a bonus, not an implied medical outcome. The hospital is a separate customer and destination.

| ID / title | Exact ordered stages | Briefing / completion | Pay + bonus | Par / Clean |
| --- | --- | --- | ---: | --- |
| medical-1 / Keeping the Lights On | L Clinic → H Medical → P Sutter → D Hospital → R Medical | Your investment keeps our independent dispatch yard open. Collect supplies and cover a transfer. / Supplies on shelves, transfer complete. Open shifts available. | 270 + 60 | 310 / 20 |
| medical-2 / Gentle Hands | P Sutter → D Clinic → P Hospital → D Gardens → R Medical | One appointment and one trip home after discharge. Comfort comes first. / The clinic put us back on its transport list. | 330 + 75 | 340 / 16 |
| medical-3 / Two Calls Holding | P Shipyard → D Hospital → P Gardens → D Hospital → L Clinic → H Medical → R Medical | Two stable patients need transport. Take each to hospital, then restock. / Both calls covered. Contract income begins. | 390 + 90 | 420 / 16 |
| medical-4 / Covering the Event | L Clinic → H Palace → P Palace → D Hospital → L Hospital → H Medical → R Medical | Deliver the event kit, collect its waiting patient and bring replacement supplies home. / The event staff wants Beacon back. | 450 + 100 | 410 / 14 |
| medical-5 / Contract Renewed | L Clinic → H Hospital → P Sutter → D Hospital → P Hospital → D Gardens → P Palace → D Hospital | Our review includes supplies and three scheduled transfers. Let careful work make our case. / Our independent hospital agreement is renewed. Full income begins. | 550 + 125 | 480 / 14 |
| medical-repeat-1 / Appointment Round | P Sutter → D Clinic → P Gardens → D Hospital → R Medical | Two scheduled appointments; calm journeys. / Appointment round complete. | 230 + 55 | 330 / 16 |
| medical-repeat-2 / Supply Cover | L Clinic → H Hospital → L Hospital → H Medical → R Medical | Move prepared supplies between clinic, hospital and our yard. / Supplies delivered, yard restocked. | 210 + 50 | 270 / 18 |
| medical-repeat-3 / Evening Transfers | P Shipyard → D Hospital → P Palace → D Clinic → P Hospital → D Sutter → R Medical | Three stable transfers, one at a time. / The crew can hand over a clear board. | 300 + 70 | 440 / 14 |

## Patchwork Roadside

| ID / title | Exact ordered stages | Briefing / completion | Pay + bonus | Par / Clean |
| --- | --- | --- | ---: | --- |
| recovery-1 / Open Shutters | L Union → I Market → F Market → H Recovery → R Recovery | Collect parts, inspect the stranded market car and repair it on foot. / Driver moving, shelves stocked. Open callouts available. | 245 + 60 | 290 / 26 |
| recovery-2 / Dead Batteries | I Sutter → F Sutter → I Ferry → F Ferry → I Arcade → F Arcade → R Recovery | Inspect and repair three cars that will not start. / Three drivers back on the road. Word is getting around. | 305 + 75 | 390 / 24 |
| recovery-3 / The Right Parts | L Scrapworks → L Union → I Shipyard → F Shipyard → I Freight → F Freight → R Recovery | Collect both replacement kits before servicing two fleet vehicles. / Two finished repairs. Our maintenance account starts paying. | 365 + 90 | 410 / 24 |
| recovery-4 / Fleet Day | L Union → I Freight → F Freight → I Shipyard → F Shipyard → I Civic → F Civic → R Recovery | Load the kit and cover three fleet customers. / The manager wants us on the regular rota. | 425 + 100 | 430 / 22 |
| recovery-5 / Back on the Road | L Union → I Gardens → F Gardens → I Lantern → F Lantern → I Freight → F Freight → R Recovery | A private car, market vehicle and freight van form our final contract trial. / Maintenance contract signed. Full income begins. | 525 + 125 | 480 / 22 |
| recovery-repeat-1 / Local Callouts | I Market → F Market → I Sutter → F Sutter → R Recovery | Two local breakdowns need proper repairs. / Both customers are back on the road. | 205 + 50 | 290 / 24 |
| recovery-repeat-2 / Dockside Maintenance | L Union → I Shipyard → F Shipyard → I Freight → F Freight → R Recovery | Service kits for shipyard and freight vehicles. / The next shift has working vehicles. | 245 + 60 | 340 / 24 |
| recovery-repeat-3 / Across the Bay | I Ferry → F Ferry → I Gardens → F Gardens → I Lantern → F Lantern → R Recovery | Three calls across the city; finish them all. / Nobody was left waiting for another truck. | 285 + 70 | 450 / 22 |

## Harbor Parcel Co.

On-foot goods handovers require the assigned van nearby. Fragile cargo uses the clean-driving bonus; damage does not delete the base reward. Multiple pickup points and returns distinguish parcel work from taxi work.

| ID / title | Exact ordered stages | Briefing / completion | Pay + bonus | Par / Clean |
| --- | --- | --- | ---: | --- |
| courier-1 / Return to Sender | L Courier → H Market → H Sutter → L Sutter → H Civic → R Courier | Two deliveries and a corrected-address parcel for Civic Hall. / Returns pile smaller. Open shifts available. | 200 + 60 | 310 / 24 |
| courier-2 / Handle with Care | L Union → H Gardens → H Palace → H Radio → L Radio → H Courier → R Courier | Fragile workshop pieces; bring the radio station's empty crates home. / Shipments arrived, crates returned. | 260 + 75 | 370 / 16 |
| courier-3 / The Lunch Run | L Diner → L Market → H Shipyard → H Freight → H Radio → R Courier | Collect two orders before serving three workplaces. / Workplaces want weekly routes. Commercial income begins. | 320 + 90 | 390 / 22 |
| courier-4 / A Full Manifest | L Courier → H Clinic → H Archive → H Title → H Arcade → L Arcade → H Freight → R Courier | Four deliveries plus arcade equipment returning through Freight. / Every signature accounted for. Customers trust us with more. | 380 + 100 | 440 / 20 |
| courier-5 / Signed and Delivered | L Freight → H Hospital → H Civic → L Market → H Lantern → H Palace → H Crown → R Courier | Priority supplies, two shop orders and the contract packet. / Commercial agreement signed. Full income begins. | 480 + 125 | 480 / 18 |
| courier-repeat-1 / Local Deliveries | L Courier → H Market → H Sutter → H Diner → R Courier | Load three local parcels and deliver on foot. / Local deliveries signed for. | 160 + 45 | 290 / 24 |
| courier-repeat-2 / Careful Cargo | L Union → H Radio → H Palace → H Gardens → R Courier | Three fragile consignments; take the safe route. / Customers noticed the condition of their goods. | 200 + 55 | 350 / 16 |
| courier-repeat-3 / Return Route | L Courier → H Clinic → L Archive → H Freight → L Shipyard → H Courier → R Courier | One outbound parcel, two return collections. / Nothing left riding around in the van. | 240 + 65 | 400 / 20 |

## Authored customers, manifests and arrival events

`game/business-stories.ts` supplies the current narrative for all 32 routes: **204 subjects, dispatch instructions and handoff acknowledgements**, plus **33 arrival events**. The route tables above retain concise route/economy summaries. The story overlay is authoritative for the fuller briefings, named customers, inspection findings, receiving contacts and conclusions shown in game.

| Business | Authored steps | Arrival events | Continuity |
| --- | ---: | ---: | --- |
| Cross Town Cabs | 50 | 8 | Rosa's market work, Ellis's diner shifts, Ruth's return to the city, shift workers and standing accounts. |
| Beacon Medical Dispatch | 49 | 9 | Stable scheduled transfers, individual receiving handovers, distinct supply manifests, event cover and hospital renewal. |
| Patchwork Roadside | 53 | 8 | Named callers, reported faults, inspection findings, repair acknowledgements and fleet maintenance records. |
| Harbor Parcel Co. | 52 | 8 | Corrected addresses, labelled multi-drop loads, fragile consignments, reusable crates, returns and account paperwork. |

An arrival event is a written dispatch/customer beat revealed within 45 m of the current service target. Roadside events follow the physical customer's car if a collision moves it. `announcedStep` persists the last delivered arrival briefing, preventing replays on save/load. These beats supply context for the existing work; they do not claim additional combat, road closures or simulated medical outcomes.

The live manifest shows the current subject and instructions. Completed route entries show the specific handoff acknowledgement. Dispatch transmissions also enter the existing session dialogue journal so a brief pager toast is not the only way to read them. Mission IDs, ordered step indices, payment amounts, service targets and dwell durations remain compatible with existing progress.

## Premises and service presentation

Cross Town has a passenger shelter, bench and radio/key locker. Beacon has clean-equipment storage, supply cases and a stretcher. Patchwork has a parts bench, tool trolley, spare stock and workshop jack. Harbor Parcel has separate outbound and returns shelves, labelled parcels and a hand truck. Vesper General has a signed patient-transfer area, waiting bench, staff and painted handover bay.

Office boards reflect ownership, chapters, contract tier, dispatch and a full safe. Crew and supplies appear with progress. Equipment stays within the existing cleared desk reservations; the fleet lane and pedestrian approach retain their geometry. Static boxes are merged by visibility group to limit draw calls.

Passenger and cargo presentation derives from confirmed handoffs. Taxi boarding follows the assigned vehicle's passenger door, and a drop-off no longer shows a duplicate waiting customer before arrival. These decorative figures do not create independent actors or alter the mission's authoritative state.

## Production and acceptance

Static geometry lives in `game/business-properties.ts` with `BUSINESS_PROPERTIES` and `VESPER_HOSPITAL`; exact missions and lookups live in `game/business-content.ts`. Shared engine owns purchases, active-job exclusivity, conditions, payouts, income, rotation, save/load and retries. World integration provides company and actual customer vehicles. Presentation provides lots, desks, props, map markers, dispatch board and objective HUD.

The board shows premise, purchase price, fleet vehicle, current chapter, rewards, optional bonus, ownership, treasury and income tier. Explain missing cash, other active jobs, assigned-vehicle requirements and on-foot handovers. Old saves receive empty business progress. Resumed jobs cannot charge or pay twice. Property status and presentation show progression.

Follow AGENTS.md: no added or expanded tests, assertions, audits or CI. Use appropriate existing verification and manual gameplay review. Commit this complete design before production and keep recoverable PR checkpoints. Follow the repository's release instructions after validation, preserving concurrent work on main.

## Implementation and verification record

Implemented in PR #25, opened before production and saved through incremental remote commits. The branch incorporates the traffic behavior changes from main / PR #26. Businesses use the existing input, navigation, vehicle physics, audio, checkpoint, map and objective systems. The portfolio is available in the pause header and Street atlas; physical desks remain authoritative for purchases, dispatch and income collection.

Ownership, sequential chapter payments, repeat receipts, optional bonuses, income balances and active fleet/customer snapshots are validated when loading. Completed handoffs save immediately; active travel saves periodically. A disabled fleet or customer vehicle suspends work, and a free depot retry keeps completed stops while forfeiting the service bonus. Income advances during street play, indoor visits, coach travel and the live yard mission, but not paused menus, recovery waits or offline time. Income-only updates preserve an unrelated story's retry position.

Existing verification performed during implementation:

- TypeScript and the production build passed, including the corresponding-source archive. Vite reports its existing large-bundle advisory.
- A 122-test selection covering save/storage migration, payment replay, campaign progression, city work, vehicles, safehouse, world and railway passed.
- After integrating current main and adjusting the premises, all 39 existing architecture, world, city-world and railway tests passed.
- A final 33-test selection covering the pause menu, city dressing/render details and city activities passed.
- Existing input, vehicle-capacity, traffic and city-audio checks also passed during integration. No test files, assertions or CI workflows were added or changed.

Visible gameplay review was attempted but could not be completed in this environment. The connected browser extension was unavailable; the cloud browser could not reach the local preview and the existing public game displayed its WebGL 2 requirement. No full playthrough of the 32 new routes or visual/audio acceptance is claimed. The design's service time targets remain authored targets, not measured playtest durations.

## Follow-up refinement after PR #25

The follow-up review expands the authored content and premises described above and addresses these concrete integration problems:

- Depot-return stages previously sent the player to the dispatch desk rather than the marked vehicle bay. All 31 depot returns now use their business's bay.
- Death and arrest previously restored the last business checkpoint without committing an interrupted shift. Recovery now preserves completed handoffs, suspends the shift and forfeits its optional service bonus. The depot offers a free replacement from the saved stop.
- Fleet dispatch previously required a spare population slot before retiring its previous unattended vehicle, so replacement could fail at capacity. Placement and available slots are now considered together before anything is removed.
- The fleet retirement filter omitted persistent borrowed-vehicle references, including county parking. Dispatch now preserves protagonist, actor, story, county, city, side-job and rare-event transport. Permanent county and authored vehicles cannot be reclaimed as ambient population slots.
- A business payout could take cash above the save decoder's $10 million maximum. The last handoff now waits with an explicit explanation until the full payment fits; neither the receipt nor chapter progression advances prematurely.
- Abandoned or replaced roadside customers could remain in mission roles. Callouts now release completed/abandoned customer cars, use individual dispatch/inspection identities, and reclaim unreserved historical customers away from the player. A repaired car can be retained without taking the identity needed by the next callout. Original singleton-customer saves remain supported.
- The business stylesheet was imported through a UI module used by the existing Node prologue tests. Moving the stylesheet import to the browser entry point restores that module's portability without changing any tests.

The refinement also reconstructs company/customer vehicle names after load, delivers the final stop's authored acknowledgement, retains dispatch text in the session journal, and explains service targets, saved stops, treasury capacity and contract milestones in the portfolio.

### Verification and limits

- TypeScript and the production build pass, including corresponding-source packaging.
- Existing focused selections covering saves, storage, city activities, vehicles, safehouse, architecture, world, rail, rendering structure, menus and input: **127 passed**.
- The existing prologue suite after the stylesheet fix: **8 passed**.
- Manual in-memory simulation rehearsal completed all **20 chapters and 12 repeat routes**, using the game's simulation and interaction APIs. All **204 handoffs** produced loadable checkpoints; the final state held chapter 5 and three repeat completions for each business. This rehearsal positions vehicles/players at the service stops, so it does **not** validate driving routes, traffic feel, service target times or rendered animation.
- The initial complete existing suite reported **573 passes and 7 failures**. One failure was the stylesheet import fixed above. The remaining six cases reproduce with matching assertions both on merged PR #25 (`c06422b`) and before businesses were introduced (`80c77e9`): Courtesy Call capture, Red Tag's physical playthrough, P00's physical boarding path, diagonal foot displacement, patrol recovery behind a fence, and collision/shot incident accounting. These are existing game/test discrepancies outside the purchased-business changes; the full suite is not claimed green.
- No test files, assertions, suites or CI workflows were added or modified.
- Visual gameplay acceptance is still blocked by the environment: the managed preview relay is unavailable, the connected Browser context is unavailable, and the cloud browser cannot initialize WebGL 2 on the public game. A sustained human playthrough at normal gameplay zoom and measured service timings remain necessary before an AAA quality claim.
