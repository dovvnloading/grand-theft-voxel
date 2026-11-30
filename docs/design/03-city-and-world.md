# 03 — Port Mercy: City & World
**Version:** 0.1 | **Status:** Proposed world layout | **Spoilers:** Moderate

## 1. Setting

Port Mercy occupies a bend of a fictional Great Lakes shoreline and the mouth of the Blackwater River. It grew around steel, grain, freight and rail. The steelworks have closed; containers, casinos, call centers, private security and redevelopment are supposed to replace them. Autumn 1998 is damp, gray and cold. Payphones work; pagers chirp; dial-up connections scream; a cheap car is a necessity. The city's optimism is printed on vinyl banners covering boarded windows.

The place must feel like a city built for people before it was built for the player. Every district has an ordinary economy, landmarks, workers and leisure as well as criminal opportunities. North American industrial architecture informs an original layout; no reproduction of a real city, no copied GTA map.

## 2. Proposed geography

North is lakeward. This is a conceptual diagram, not a measured map.

    ~~~~~~~~~~~~~~~~~~~~~~~~~ LAKE MERCY ~~~~~~~~~~~~~~~~~~~~~~~~~
    [01 BREAKWATER]==== freight pier =======[08 GOLD COAST]
    | ship canal         |                    | bluff roads
    [02 FURNACE ROW]----[06 CIVIC CORE]-----[07 ST AGNES HEIGHTS]
    | rail viaduct        | civic bridge      | elevated freeway
    |         BLACKWATER RIVER ~~~~~~~~~~~~~~~|~~~~~~~~~~~
    [03 LOWBANK]--------[04 CROWN WARD]-----[05 NEON MILE]
    | flood wall          | market loops       | casino quay
    ================= south beltway / regional exits ===============

Eight compact districts, grouped into a west industrial, south residential/nightlife and northeast civic/wealth region. Target playable surface around 2.0–3.0 km², dense enough to cross a district in 45–90 seconds at ordinary gameplay driving speed; full-city cross-town trip target 3–5 minutes, validate in graybox. Shore, rail yards and limited freeway edges form natural boundaries. All critical paths have at least two plausible street routes except authored chase funnels with visible exits. A bridge closure should create a detour, not a loading screen or a permanent lockout.

Starting region: Lowbank, Crown Ward and accessible western Furnace Row. Act II opens Breakwater, Neon Mile and the Heights; Civic Core public roads become accessible. Gold Coast access and civic restricted interiors open in Acts IV–V. Physical barriers, construction and contract gates justify early limits; no inexplicable instant wanted level for crossing a street. Full sandbox after M16 except mission-specific closures and late secured areas.

## 3. District cards

| District | Identity and ordinary life | Landmarks | Driving / encounters | Faction emphasis |
| --- | --- | --- | --- | --- |
| **01 Breakwater** | Container terminals, fish market, union bars, night-shift freight workers | Pier 9, Salt Hall, Mercy Ferry, red lighthouse, drydock | Long straights, forklifts as low-speed vehicles, heavy truck turns, freight tracks, restricted terminal yards | Salt Union |
| **02 Furnace Row** | Closed steel plant, salvage yards, cheap machine shops, working industrial pockets | Blast Furnace 6, Oz's Salvage, rail viaduct, records annex ruins | Tight scrap lanes, wide empty lots, service ramps, industrial arenas | Salt / independents / Saints encroachment |
| **03 Lowbank** | Flood-damaged row houses, recovery businesses, diners, laundromats, apartments | Saye Recovery, Vale flat, Blackwater Memorial, Agnes's Diner, pump station exterior | Narrow alleys, steep floodwall ramps, blind intersections, tow jobs | Independent starting hub, contested |
| **04 Crown Ward** | Markets, auto garages, basketball courts, carryouts, bus depot | Crown Garage, bus terminal, Checkerboard Market, looping underpass | Dense traffic, fast alternate routes, drift corners, street races | Crown Street |
| **05 Neon Mile** | Adult nightlife, motels, theaters, late food, casino boat, apartments | The Afterimage club, WPMR studio, Silver Current casino quay, Moonlight Motel | One-way strips, crowded foot routes, neon reflections, rear courts, time-of-night density changes | Night Shift |
| **06 Civic Core** | Courthouse, public offices, bus exchange, banks, offices, protest squares | Meridian Tower, City Hall, courthouse, Election Plaza, civil records building | Wide boulevards, pedestrian plazas, controlled gates, parking ramps, final pursuit routes | Civic Compact / regular police |
| **07 Saint Agnes Heights** | Aging middle-class houses, church halls, schools implied off-map, appliance stores, private patrols | St. Agnes Hall, elevated interchange, Saints Depot, mall | Hill roads, hairpins, multiple ramp layers, checkpoint encounters | Glass Saints |
| **08 Gold Coast** | Wealthy bluff mansions, marina, private clubs, service workers, galleries | Sable estate, yacht basin, Lakeview Country Club, Mercy Tomorrow pavilion | Curving waterfront, broad roads, discreet service entrances, protected lots | Meridian / private security |

District transitions use architecture and sound rather than loading gates: train whistles turn to bass bleed, tree canopies give way to smokestacks. Color is identification, not the only navigational cue.

### Landmark payoffs

- Saye Recovery is warm and safe early, permanently shuttered after M23. The map icon changes to a memorial rather than becoming a shop that contradicts the plot.
- Blackwater Memorial: initial names and flood height marker; optional survivor conversation; after Exposure, flowers and reporters.
- County annex ruins: visible in Act I, meaningful after M19, optional S11 nearby. Not a loot dungeon.
- WPMR: radio heard everywhere before first visit; after M36-E, its sign is dark temporarily but voices still appear from an alternate studio.
- Meridian Tower: skyline visible from many streets; a late mission brings the player into its public frontage and civic broadcast suite, not every floor.
- Winter Lights Festival: ordinary October/early-November seasonal event; first seen as workers set up; M28 conflict uses existing stalls, then aftermath and cleanup.
- The bus terminal: opening and closing visual rhyme. Preserve the exact camera setup in final scene.

## 4. Navigational grammar

Each district has one major road loop, one recognizably different arterial and several smaller connector loops. Make wrong turns recoverable. Use visible rail lines, waterfront, signs, building silhouette and road markings. Major intersections are named; pager directions can say "east of the furnace" and be playable without a minimap. Accessibility mode adds explicit waypoint arrows and street labels; minimap rotation optional.

Verticality: road ramps, raised rail, bridges, parking levels and a few roofs reached by authored routes. The top-down view cannot hide active threats under arbitrary roof layers. Tag overlapping navigation layers; camera tracks active elevation and fades obstructive upper structures. Do not implement full skyscraper interiors for the first release. Building interiors use selected cutaway rooms, bounded mission spaces and exterior transition doors.

## 5. Time, weather and city activity

A compressed 24-hour ambient cycle drives traffic, businesses, radio and lighting. Story scenes have explicit authored time/weather overrides at start. The canonical dates advance at chapter milestones rather than requiring a real-time calendar or forcing players to wait. No invisible quest expiry in ordinary free roam.

| Phase | Activity |
| --- | --- |
| Morning | Delivery vans, bus commuters, diners, shift changes, long shadows |
| Afternoon | Heavier ordinary traffic, freight jobs, shops, street vendors |
| Evening | Office departures, nightlife queues, races, golden/blue light |
| Late night | Taxis, security patrols, fewer pedestrians, freight workers, club crowds |

Weather pool: overcast, lake fog, light rain, heavy rain, early sleet. Rain is a readable driving modifier (slightly longer stopping and different friction; no punishing random spin-outs), puddle reflections and audio. Avoid visually obscuring roads or opponents. Accessibility toggle reduces intense flashes, particles, and high-contrast weather effects. Scripted weather cannot soft-lock a mission.

Traffic population is bounded and deterministic per region: lane-following, traffic lights, yield, emergency response, obstacle reroute, panic with recovery. Crowds are local and simulated only nearby. No promise of a unique simulated daily life for every citizen. Named NPCs have small authored schedules and phase-specific availability.

## 6. Public services and ordinary businesses

- Garages: repair, repaint/cosmetic selection, vehicle storage, dispatch. Repairs are affordable after ordinary failures; no real-time timers or pay-to-skip.
- Diners: health recovery, ambient conversations, meeting sites.
- Payphones: job contacts, optional hints, calls to allies. Pager receives short text; phone contacts are listed in journal.
- Clinics and hospital exterior: recovery spawn and scenes, not a medical simulation.
- Race garages: legal test circuits and illicit race contracts.
- Pawn / equipment shops: original equipment categories, UI-driven purchase, limited stock tied to phase.
- Apartments and yards: save, clothing, radio, narrative scenes, storage. No base-building voxel mining.
- Radio stations: local identity and reaction; no real tracks without license.
- Casino quay: fictional gambling flavor; if minigame exists, in-game currency only, no monetized gambling, optional and scope-gated.

Every accessible interior needs at least one gameplay or narrative purpose. Core target: 20–30 reusable authored interiors across 8 districts, not enterable versions of every facade.

## 7. City state and environmental storytelling

World state is composed from chapter phase, selected ending, district influence bands and recent public disturbance. Author the obvious visible changes:

| Phase | Environment changes |
| --- | --- |
| I | Saye garage operating; Compact ads; early construction fences; player unknown |
| II | Independent yard opens; union and Crown jobs; Night Shift venue lively; posters proliferate |
| III | Saye shop shuttered; false crime headlines; some contacts withdraw; targeted pressure in civic areas |
| IV | Yard expansion; signs of player-backed businesses; festival setup/damage/cleanup; visible faction disputes |
| V | Election-day traffic, campaign signs, barricades limited to event sites; special news segments |
| Epilogue | Ending-specific signage, patrols, active assets, public interviews, friend/rival calls |

At least one environmental vignette per district should communicate life not centered on crime: workers eating lunch, a store owner sweeping a stoop, an adult community choir rehearsal, a couple arguing over rent, a bus driver returning a lost bag. Specific historical lore is found in objects that existed for a reason: flood maps, claims letters, old union photos, station tapes, repair invoices. Journal stores short summaries with source/date rather than giant exposition dumps.

## 8. Content placement plan

Each district needs: a primary landmark, a safe stop, 2+ alternate traversal links, a repeatable job pickup, an optional authored story, a vehicle challenge, a distinctive pedestrian/traffic pattern, and at least one midgame state change. No collectible checklist unless collecting serves a fantasy (lost recordings, restoration parts, race medals). Critical missions should revisit familiar streets under new constraints, not introduce a unique level for every ten-minute job.

| District | Signature missions | Optional hooks |
| --- | --- | --- |
| Breakwater | M08, M10, M25 | S06, dock convoy contracts |
| Furnace Row | M04, M17, M27 | S08, salvage circuit |
| Lowbank | M01–M05, M20–M23 | S03, S04, S11, S13 |
| Crown Ward | M06, M07, M14, M24 | S05, vehicle recovery |
| Neon Mile | M09, M13, M18, M28 | S07, S10, S15 |
| Civic Core | M16, M19, M31, M33–M36 | S12, courier jobs |
| Saint Agnes Heights | M12, M26 | S14, hill races |
| Gold Coast | M15, M30, M32, M34 | S09, luxury vehicle contracts |

## 9. Free-roam restrictions and identity

Use fictional businesses, vehicles, music and branding. No exact replicas of contemporary crime locations. Named principals are available in scenes and protected hub interactions, not randomly spawned kill targets. Ambient mayhem remains possible: steal cars, fight, crash, flee, damage objects. Violence has local systemic consequences; no gameplay reward for exploiting vulnerable people. Mission NPCs never spawn inside solid vehicles or unreadable occlusion. Serious harm is acknowledged through world reaction, not a lecture after every collision.

## 10. World acceptance targets

- A first-time player can drive from Lowbank to Crown Ward using two distinct routes and identify their destination from skyline or signage.
- At normal zoom, roads, sidewalks, barriers, car front/back and traversable entrances read under all supported lighting.
- A pursuit can cross district boundaries without reset, duplicate units, invisible walls or broken police behavior.
- Critical route closures still allow mission completion and a safe return to an accessible garage.
- Returning to Saye Recovery after M23 visibly reflects the story; after any ending, civic district traffic, broadcasts and accessible properties match the chosen outcome.
- The dense first district proves the city before expansion. Map area is a target, not a requirement to fill empty land.
