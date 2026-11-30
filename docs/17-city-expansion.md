# Vesper Bay city expansion — v0.4.0

## Purpose

The v0.3.0 build had a 424 × 244 metre mission slice. Extra streets alone would have produced empty outskirts: traffic was fixed at eight cars in the original four blocks, street routes rebuilt a full graph on demand, and foot routing connected corners across the entire world. This pass expands geography, activities, atmosphere, navigation and persistence together.

## Implemented city

| Item | v0.4.0 |
| --- | --- |
| Bounds | X −452 to 612; Z −772 to 112 |
| Playable extent | 1,064 × 884 m; 940,576 m²; approximately 9.1× previous area |
| Districts | Breakwater, Low Ward, Switchyard, Municipal Core, Crown Hill, Blackglass |
| Streets | 13 north–south and 11 east–west; 143 intersections |
| Added blocks | 144 |
| Buildings / collision footprints | 306 / 573 |
| Landmarks | 20 total; 18 new accessible forecourts |
| City contracts | 12; three each of courier, taxi, circuit and salvage |
| Street finds / paid services | 12 / 6 |
| Ambient vehicles | 54 moving traffic cars and 30 additional parked cars, plus original mission and parked vehicles |

All original mission collision footprints and locations remain unchanged. The old harbor nightlife frontage remains usable, while the main Blackglass district extends northeast. East Quay is a Breakwater subarea. District metadata, forecourts and activity coordinates are shared by the renderer, interactions and atlas.

New architecture includes tenements with courts and fire escapes, workshops, scrap and freight yards, civic stone, pale terraces, theaters and hotels. Detail includes dumpsters, barriers, awnings, public phones, hydrants, litter, puddles, roof tanks, market stalls, a flood memorial, gardens, basketball and laundry, a radio mast, service rails, nine piers and four cranes. Street crowds use clearance-tested sidewalks and a bounded visible instance budget; they react to nearby fast vehicles and strikes without replacing the physical M03 actors.

## Play loop

**Explore Vesper Bay** starts an independent city shift with a working car and the first pickup marked. The atlas chooses a route; acceptance still requires reaching the contact and interacting. Story jobs remain on their original campaign track.

Courier and taxi tickets retain their original vehicle. Couriers deliver one or multiple stops, taxi fares require stopped handoffs and fail after excessive damage, circuits require each gate in order, and salvage requires leaving the vehicle at collection and return. Each has a deadline, base pay and a time or condition bonus. Abandonment, timeouts and wrecks produce a retryable outcome. Services charge the stated amount. Repairs restore vehicle health without erasing damage already recorded against a contract's condition bonus or taxi fare.

Street finds are on-foot interactions with one-time payments and local descriptions. District discovery, finds, completions and earnings appear in the atlas. Police pursuit and physical vehicle damage remain part of the simulation.

## Persistence

City progress is additive to version 1 saves. Legacy campaigns receive empty city progress, preserving story milestones and money. The city shift uses `low-water:city-shift:` slots independently of `low-water:checkpoint:` and `low-water:chapter-m03:`.

A city checkpoint preserves the next stop, elapsed time, required car, damage and attachment, on-foot or in-car position, completions, finds, discovery and tracked pickup. Validation checks identifiers, bounds, state consistency and reward-ledger agreement. Repeat runs have distinct payment IDs; recovery cannot repeat a committed payment.

## Performance structure

Static collision uses a spatial index. Deeply frozen authored geometry reuses its index; mutable worlds invalidate caches when geometry or road inputs change. Street graphs connect adjacent intersections and cache their static portion. Pursuit spawning attempts at most 24 candidate routes per pass. Foot routing uses local visibility regions and streets for long trips, retaining the M03 shelter's actual doors and gates. Vehicle contacts use spatial buckets, and idle parked vehicles skip unnecessary integration.

City art uses 160-metre spatial chunks, instance colors and four shared box materials. Signs are texture-cached; soft lighting uses instances. Structural tests measured 110,573 voxel boxes in 182 batches and 65 sign textures. Landmark-view frustum checks see 16–34 geometry batches. These describe scene structure and culling, not a browser frame-rate guarantee. Detailed car models update only near the camera. Crowds share one bounded animated box batch.

## PR disposition

- **PR #1 — Port Mercy creative bible:** superseded by LOW WATER/Vesper Bay on main. It uses a different protagonist, city, flood history, act structure and mission IDs, and GitHub reports conflicts. Close as superseded while preserving its history; it contains no playable implementation to merge.
- **PR #2 — playable implementation:** the correct baseline. It descends from the current canon, contains the engine and P00–M03, and had passing CI before this expansion. This expansion extends it; review the complete implementation before merging.

PR #2 carries the playable implementation into the production branch. The existing GitHub Pages address must publish the compiled `dist/` game through GitHub Actions; publishing the design-only branch with Jekyll rendered the README instead of launching the game.

## Verification and limits

All **114 automated tests pass**. They cover the original P00 and M03 input-driven playthroughs, campaign branches and persistence, guards and companion boarding, vehicle physics and pursuit, all activity pad access, physical city delivery, sequential gates, on-foot salvage, failures and retries, payment integrity, legacy saves and city-slot isolation. The production build passes TypeScript, compiles Vite assets and packages corresponding source.

The workspace's managed preview relay is unavailable, so local rendered browser QA cannot be claimed. The implementation PR records hosted browser observations after publication. Simulation and geometry checks do not establish performance on the user's device.

## Remaining scope

This pass supplies a larger, playable city and optional work. It does not claim the remaining story chapters, general interiors, firearms, property ownership, persistent civilian lives or a finished production game. Taxi occupants are attached visual passengers; the M03 worker retains the more detailed physical follow/wait/board/exit system.
