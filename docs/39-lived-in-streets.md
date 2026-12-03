# 39 — Lived-in Streets

**Map the gap. Name the bridge. Build it across the whole outdoor world.**

This expansion gives Vesper Bay and Bellwether County a denser layer of everyday use at street level: repaired paving, working utilities, small possessions, worn fittings, service labels, agricultural residue and the marks left around an occupied address. The scope includes all six city districts, the original harbor mission streets, landmark approaches, narrow edge parcels, every named county settlement and hamlet, the connecting roads, and water and field edges. Interiors are outside the scope.

The source review began at [`e2497aa`](https://github.com/dovvnloading/grand-theft-voxel/commit/e2497aa0621907c2d0d3c8055a8ecfc41ea6988a). This plan was written before the new detail passes were completed. Motifs below describe the intended expansion; the delivery section records implementation and verification separately. Existing art is acknowledged rather than counted again as new work.

![Lived-in Streets outdoor coverage map](maps/lived-in-streets.png)

[Open the editable coverage map](maps/lived-in-streets.svg). The map is a planning diagram derived from world coordinates, not a gameplay screenshot.

## 1. Map the gap

### What the game already has

The city has a coherent street network, six architectural palettes, modeled utility covers and drains, physical district blades, repaired gutters, furnished courts, distinct landmark exteriors and a substantial building-life pass. County geography already has curved lanes, road grain, painted working yards, varied field parcels, hedges, watercourses, barns, domestic frontages, business yards and authored activities. The gap is the consistency of small detail between these major compositions, especially on ordinary lower walls, long pavement stretches and the approaches between rural destinations.

| Existing system | What it establishes | Remaining opportunity |
| --- | --- | --- |
| [City geography](../game/city-content.ts), [world parcels](../game/world.ts), [urban plan](../game/urban-plan.ts) | District identity, buildings, occupied parcels, alleys and landmarks | Give everyday edges within that structure a more specific history of maintenance and use. |
| [Street network](../game/render/street-network.ts), [shared entrances and drains](../game/street-plan.ts) | Continuous roads, sidewalks, dropped crossings, kerb cuts and drainage | Add varied service and repair inlays on safe pavement runs without covering ramps or gates. |
| [Street utility details](../game/render/street-details.ts), [street wear](../game/render/street-wear.ts) | Cast drains, road access covers, lamp-mounted names, gutter accumulation and service-bay wear | Carry infrastructure detail along more of the network with district-specific treatment. |
| [Furniture placement](../game/city-dressing.ts), [furniture rendering](../game/render/city-dressing.ts) | Complete social and work groups, shared collision, original poster designs | Add belongings, fasteners, repairs and residues inside existing furniture footprints. |
| [Building life](../game/render/building-life.ts), [neighborhood buildings](../game/render/neighborhood-buildings.ts) | Curtains, balconies, upper-wall equipment, roof use and supporting building solids | Work down to exposed lower-wall service panels and fittings, respecting the geometry already built. |
| [Landmark life](../game/render/landmark-life.ts), [named frontages](../game/render/named-frontages.ts) | Recognizable authored destinations and protected entrances | Detail existing plinths and nearby pavement while retaining each destination's visual priority. |
| [County ground](../game/render/county-ground.ts), [county materials](../game/render/county-materials.ts) | Land use, worn yards, road grain, parking approaches and water surfaces | Add small physical details whose scale and direction agree with those painted surfaces. |
| [County frontages](../game/render/county-frontages.ts), [hinterland](../game/render/county-hinterland.ts), [workyards](../game/render/county-workyards.ts) | Rural homes, farm work, public buildings, equipment, landings and business scenes | Connect the scenes through roadside maintenance, building fittings and locally appropriate ground traces. |

### Why another scatter pass misses the gap

The original mission area, landmark forecourts and narrow edge parcels are intentionally excluded from procedural furniture placement. The city furniture planner also preserves roads, sidewalks, six-meter cross paths, offset service lanes and rail beds. Those decisions make the world playable; lifting them to increase the prop count would remove useful space. This expansion reaches those areas through surface and attached detail instead. [Placement source](../game/city-dressing.ts)

The same distinction matters in Bellwether. A farm loading apron, a coach stopping place and a quiet field edge should accumulate different marks. A sack pile in a truck turn changes the route. A fastening on an existing shed, wheel-polished patch beside an occupied bay, or flattened grain residue adds detail while preserving working space. [County work and parking source](../game/county-businesses.ts)

## 2. Name the bridge: **Lived-in Streets**

The bridge is a coordinated set of static detail passes attached to existing geography and rendering batches. Its three layers are:

1. **Street fabric.** Utility inlays, repaired seams, service plates, curb-side traces and compact pavement compositions follow the actual road plan. This broad layer reaches city blocks that cannot accept more furniture.
2. **Occupied edges.** Existing benches, tables, bicycles, work stock and bins gain belongings, fixing hardware and wear. Lower-wall fittings attach to real exposed building solids. Named exteriors receive compact plinth detail away from entrances.
3. **Working country.** Rural road segments, building exteriors, hamlet approaches, field margins and shore edges gain different maintenance and work traces. Detail follows each place's use and its existing road or frontage direction.

The art stays within the game's October 1998 setting: paper, enamel, painted steel, timber, cast utility covers, worn masonry and agricultural materials. Small motifs should combine into readable clusters at normal gameplay zoom. Their color contrast and placement matter more than making every screw individually visible. Address- and route-derived variation stays stable between loads.

The bridge names below are art directions for this expansion, not new districts, map markers, missions or interaction prompts.

## 3. City coverage: every district

Bounds and names come from [the public city geography](../game/city-content.ts). Shared borders use `districtAt()` so an intersection has one stable district identity.

| District and extent | Gap at street level | Named bridge | Expansion vocabulary |
| --- | --- | --- | --- |
| **Breakwater** — x −452…612, z −160…112 | Major dock activity is legible; small service details between yards, waterfront and workshops are less continuous. | **Salt and Freight** | Corroded inspection fittings, freight-colored repair plates, service-panel hardware, packing traces on existing work objects, and utility/pavement repairs suggesting heavy use. |
| **Low Ward** — x −452…160, z −400…−160 | Social court groups exist; lower walls and pavement can carry more domestic care, repair and flood history. | **Kept and Mended** | Patched panels, domestic service fittings, repaired furniture, household/paper traces, flood-memory color cues and inexpensive practical finishes. |
| **Switchyard** — x 160…612, z −400…−160 | Rails and large freight stock are strong; maintenance detail can extend to ordinary workshop streets. | **Power and Maintenance** | Electrical service covers, cable and fastening details, machinery-facing plates, worn work surfaces and industrial patches outside the shared rail right of way. |
| **Municipal Core** — x −452…160, z −560…−400 | Civic massing and public destinations read clearly; street edges can show inspection, upkeep and restrained wear. | **Public Works** | Numbered-looking service plates, orderly utility inlays, repaired paving, street-furniture hardware and subdued civic paint. |
| **Crown Hill** — x −452…160, z −772…−560 | Formal gardens and pale terraces establish wealth; repeating clean edges can feel less individually maintained. | **Quiet Upkeep** | Neat irrigation/service fittings, brass-toned detail, controlled paving repairs, carefully kept furniture and planting-related traces. |
| **Blackglass** — x 160…612, z −772…−400 | Venue identity is strong at canopy height; lower walls and service streets can carry more evidence of the preceding night. | **After Closing** | Ticket- and bill-colored traces, venue service panels, worn cafe belongings, fastening/repair detail and dark patches around existing activity. |

### Original streets, landmarks and edge parcels

Coverage follows the road network as well as the generated block list. The original mission rectangle is absent from `CITY_BLOCKS`; narrow parcels and landmarks are skipped by `createCityDressing()`. The street-fabric layer therefore reads `WORLD.roads` and city bounds directly. Attached additions use existing structures. [World generation](../game/world.ts) · [Furniture reservations](../game/city-dressing.ts)

| Outdoor area | Existing emphasis | Gap to bridge and placement approach |
| --- | --- | --- |
| **Rook & Venn, Mercer Diner, Bell Auto, Harbor Master, Saint Electric, North Hotel and the original freight/motel/receiving streets** | Campaign entrances, parking, supplies, contacts and bespoke buildings | Bring street fabric through the harbor grid and use existing plinths/fittings for close detail. Preserve gates, garage approaches, yard exits and the safehouse entrance. |
| **South Ferry Terminal, Brine Ship Repair and East Quay** | Terminal architecture, ship repair, quay and waterfront equipment | Salt-and-freight treatment on safe frontage and paving. Preserve the ferry boarding window, pier access and quay relay apron. |
| **Low Ward Clinic, Long Night Memorial, Canal Street Market and Sutter Court** | Clinic access, memorial, stalls and shared domestic court | Mended street fabric and existing-object detail. Preserve clinic approaches, market loading, court circulation and readable memorial elements. |
| **Union Garage, Vesper Freight Exchange and Quinn Scrapworks** | Working forecourts, freight platforms, stock and rail context | Industrial fittings and repair traces at occupied edges. Keep loading fronts, railway crossings and vehicle approaches clear. |
| **Vesper Civic Hall, Municipal Dispatch Archive and Vesper Community Radio** | Steps, archive frontage, radio identity and overpass | Orderly service detail on lower plinths and nearby pavement. Preserve steps, ramps, story approaches, overpass supports and route visibility. |
| **Crown Development, Highwater Gardens and Crown Title Office** | Formal entrances, planting and controlled civic presentation | Maintained utility inlays and restrained fittings. Keep garden paths, fountains, signs and office approaches readable. |
| **The Grand Palace, Blue Hour Arcade and Lantern Court** | Marquees, record court, market canopies and night circulation | Venue wear at safe lower edges, cafe-object detail and paving repairs. Preserve theater access, Blue Hour busker space and Lantern Court paths. |
| **Bell's weighbridge/test circuit at (−200, 40)** | Driving circuit and scale structure | Surface and attached treatment only. No new prop in the driving course or scale approaches. |
| **Boundary parcels and district seams** | Narrow lots and world-edge architecture with limited furnishing space | Continue street fabric to valid road ends within the actual bounds. Keep stable district identity and omit motifs that do not fit. No fake route beyond the playable boundary. |
| **Harbor edge and waterfront transition** | Seawall, piers, working water and ship silhouettes | Detail attaches to a real support or known land surface. Water and quay heights are not ordinary sidewalk. |

All twenty named city landmarks are represented above. Additions supplement each site's authored geometry; a dense new cluster is not required at every forecourt.

## 4. County coverage: settlements, hamlets and the space between

Bellwether extends east from the city at x=612, crosses the estuary to the east bank at x=724, and has a playable eastern end at x=1732. Its wider rendered land extent is defined separately. Use these boundaries rather than extending the city's orthogonal grid. [County definition](../game/bellwether.ts) · [Land extent and water](../game/county-land.ts)

### Primary settlements and working centers

| Area | Existing composition | Gap → named bridge → planned treatment |
| --- | --- | --- |
| **County 8 bridge and city/county threshold** | Gate, sign, deck, railings and arrival route | Repeated bridge bays need close construction detail → **The Crossing** → shallow expansion/repair cues and fittings on existing supports, keeping the moving gate and deck usable. |
| **Heron Acres** | Houses, domestic parking, yards and flood-survey route | More practical identity at individual homes → **At the Gate** → service fittings and domestic ground traces, preserving parking, the survey stone and culvert approach. |
| **Mill Row and Mill Road** | Worker homes, planted yards and lift stop | Connect homes to the working road → **Shift Change** → mended domestic fittings and shoulder traces, without filling the waiting place or parked-car access. |
| **Latchford Square** | Coach shelter, shops, market, grange, phone and dispatch | Connect its individual scenes through small occupied detail → **Market Day Aftermath** → restrained paper traces, patches and fixtures around town edges. Keep square and coach bay open. |
| **Three Elms and stock pen** | Farm buildings, barn forecourt, grain work, livestock and loading | More handling and maintenance at low level → **The Working Farm** → straw/grain residue, fittings and repair detail on actual structures and safe ground. Preserve collection, stock gates and truck turns. |
| **Latchford co-op, private scales and unload yard** | Silos, conveyors, scales, freight and working vehicles | Reinforce the economic function through small handling detail → **Weight and Measure** → service covers, repair cues and work traces at existing edges; no mass on the deck or delivery path. |
| **North Drain/public scales and East Drain/Drain Board works** | Public scale, sluice and drainage infrastructure | Extend the maintenance story along approaches → **Water and Records** → repaired ground, utility fittings and water-management traces, protecting scale use and public access. |
| **Mill Street and Station Alley** | Garage, clinic, cold store, fire bays and service parking | Tie everyday services together at pedestrian scale → **Service Street** → maintenance panels and worn transitions, preserving receiving doors, parking and emergency bays. |
| **Beck Oil and station forecourt** | Pumps, customer parking, wrecker and service approach | Small repair and handling evidence around a busy working surface → **The Last Fill** → shallow service wear and fittings, clear of pump access, vehicles and the forecourt loop. |

Work anchors and vehicle spaces are defined in [county businesses](../game/county-businesses.ts); survey/public-space anchors and reserved lots are in [county places](../game/county-places.ts). Existing structures live in [county frontages](../game/render/county-frontages.ts) and [county workyards](../game/render/county-workyards.ts).

### All eleven named hamlets

Coordinates are the authored centers in [`COUNTY_HAMLETS`](../game/county-land.ts), not permission to place a solid at each center. They identify coverage; actual additions choose safe receivers nearby.

| Hamlet | Center (x, z) | Gap and named bridge | Local detail vocabulary |
| --- | --- | --- | --- |
| **Wren Orchard** | (912, −618) | Packing activity has major props; broaden smaller handling traces → **Picking Season** | Peel/pruning and packing residue, mended boards and hardware around the packing scene; keep produce desk and delivery access open. |
| **Alder Fen** | (1208, −666) | Wet ground and crossing need close-scale relationships → **Wet Footing** | Driftline, reed/mud traces and low repair detail associated with existing structures; preserve raised path and landing. |
| **Pinebreak Wood** | (1571, −670) | Timber stock establishes use; continue it along the approach → **Cut and Carried** | Sawdust/offcut surface clusters, maintenance patches and work fittings beside existing stock and sheds. |
| **Bracken Mere** | (881, −43) | Fishing landing and pool are strong; enrich evidence of use on the approach → **At the Waterline** | Tackle-related wear and weathered fittings on safe dry support; keep narrow landing and shoreline route open. |
| **Lower Hay Meadows** | (1180, 28) | Hay structures need a more continuous small work layer → **Last Cut** | Hay/twine marks, board repairs, service hardware and track-edge wear following Hay Lane. |
| **East Allotments** | (1583, −120) | Beds already provide density; material and utility edges can be more specific → **Tended Ground** | Soil/seed-label traces, repairs and fittings around existing plots and sheds; preserve paths between beds. |
| **Kiln Bank** | (812, −697) | Limestone and kiln forms are distinct; material traces can strengthen their age → **Fired and Weathered** | Lime/brick chips and restrained repair detail near existing masonry, clear of the draw arch and approach. |
| **East Head Fold** | (1678, 64) | Grazing structures establish use; show repeated handling at ground level → **At the Fold** | Wool/hoof scuffs and fittings on existing farm edges; keep gates, stock routes and Fold Lane endpoint clear. |
| **Rook Beck Dairy** | (1357, −81) | Loading structures define the business; connect them through operational marks → **The Milk Round** | Washdown-colored patches, zinc hardware and service detail near occupied structures; protect milk loading and truck access. |
| **Salt Landing** | (744, −584) | Skiff and tidal setting establish activity; strengthen the working edge → **Tide Work** | Rope/shell fragments, salt/weathered timber tones and attached hardware on safe land. No dry-ground motif in the estuary. |
| **Ridge Exchange** | (1374, −725) | Isolated work destination needs a closer service signature → **End of the Line** | Cable offcuts, electrical fittings and worn inspection surfaces without widening the remote yard footprint. |

These additions extend [county hinterland](../game/render/county-hinterland.ts), [county workyards](../game/render/county-workyards.ts) and [county banks](../game/render/county-banks.ts). Existing ladders, bins, timber stacks, crop beds, landings and bank vegetation remain baseline art, not new deliverables of this pass.

### Every connecting road and track

Road placement and orientation derive from [`COUNTY_ROADS`](../game/bellwether.ts). Coverage includes every named route; clearances may reject a candidate without substituting an unsafe one. Town detail tapers into smaller rural traces appropriate to tracks and lane ends.

| Route | Role in the coverage plan |
| --- | --- |
| **County 8** | Paved spine from the city threshold across the bridge, past Heron and Beck Oil, to Latchford and the co-op. |
| **Mill Road** | Paved loop through worker homes and the public-scale connection; shoulder repair and service detail. |
| **Drove Lane** | Gravel agricultural loop; field-facing wear and work traces follow the lane. |
| **Front gate** | Three Elms connection; preserve loading approach and turning space. |
| **Scale yard** | Short public-scale approach; shallow detail near the active deck. |
| **Co-op yard** | Working paved loop with scale/unloading maneuvers; detail at existing edges. |
| **Square** | Town loop; civic/market street fabric with coach and pedestrian routes preserved. |
| **Orchard Lane** | Wren approach; orchard-handling detail. |
| **Fen track** | Alder Fen approach; wet-ground detail kept off water and the board crossing. |
| **Foresters Lane** | Pinebreak approach; timber and maintenance traces. |
| **Mere Lane** | Bracken Mere approach; dry shore access remains clear. |
| **Hay Lane** | Lower Hay approach; straw and farm-track traces. |
| **Garden track** | Allotment approach; tended-soil and small service detail. |
| **Milk Round** | Dairy loop; service detail without blocking delivery routes. |
| **Fold Lane** | East Head approach; stock and grazing detail along safe edges. |
| **Mill Street** | Latchford service street; door, bay and parking approaches retain priority. |
| **Station Alley** | Narrow town connector; shallow detail instead of new standing objects. |
| **Drain Board Lane** | Drainage works approach; utility/repair detail. |
| **Salt Lane** | Tidal working approach; weathered traces on dry ground. |
| **Kiln Lane** | Historic work-site approach; masonry/earth traces. |
| **Ridge Lane** | Outer connection among wood, fen and exchange; sparse maintenance detail. |
| **Station forecourt** | Beck Oil access loop; preserve parking and pump maneuvers. |

### Field, drain, pool and tidal edges

The outdoor matrix also includes `FIELD_PARCELS`, all three surveyed `DRAINS` systems, four `POOLS`, and the curved `tidalEdge()`. These already have painted ground, reeds, stones, vegetation and authored works. Additions strengthen selected safe edges with material traces and maintenance cues. They must not introduce urban litter throughout every field or invent crossings over water. [Land geography](../game/county-land.ts) · [Ground painting](../game/render/county-ground.ts) · [Bank detail](../game/render/county-banks.ts)

## 5. Build the bridge: implementation sequence

### Stage one — map the actual receivers

Read the existing district, block, road, entrance, rail, building-solid, county-land, work-yard and interaction definitions. Identify what each layer already supplies and where its deliberate exclusions leave the next layer useful. Record the full zone matrix above before increasing density. This stage is a code-derived gap map, not a claim that visual acceptance has passed.

### Stage two — define the vocabulary and limits

Use **Lived-in Streets** as the shared expansion name. Keep three layers distinct enough to author and maintain: street fabric, occupied edges and working country. Assign each district and hamlet a local material vocabulary, then define deterministic placement families for real receivers. Repeated pieces vary in arrangement and finish within their neighborhood identity.

The expansion builds on current voxel primitives and finishes. It does not require per-address textures, random gameplay state or a new persistence format. Most detail uses shallow ground geometry, existing object footprints and wall-attached fittings, rather than increasing the obstacle list just to make the world denser.

### Stage three — integrate the passes

| Work area | Planned implementation and integration |
| --- | --- |
| City street fabric and occupied detail | [street-grain.ts](../game/render/street-grain.ts); consume `CityBox` and actual street/building/furniture data. |
| Neighborhood lower-wall detail | Invoke alongside existing building-life work after gathering the building's real solids. |
| City-wide street and named-exterior detail | Invoke `buildStreetGrain(b)` from `createCity()` before `batch.build(root)`, sharing chunks, materials and disposal. |
| County streets, settlements and landscape | [county-street-grain.ts](../game/render/county-street-grain.ts); use native `CountyBox` and actual county geography. |
| County bridge and entry | Invoke `dressCountyBridgeGrain(box)` before the existing entry flush. |
| Full rural construction | Invoke `dressCountyStreetGrain(box)` inside lazy `buildRural()`, before the existing rural flush. |
| Delivery record | Fill this document's status section with actual measurements and results after integration. |

No workflow, test suite or automation is added. Existing relevant checks are reused under [the repository instructions](../AGENTS.md).

## 6. Placement and geometry rules

### Surfaces meet their receivers

These source heights are not interchangeable defaults:

| Receiver | Current world height | Source |
| --- | ---: | --- |
| City road | 0.053 | [Street network](../game/render/street-network.ts) |
| City sidewalk | 0.180 | [Street network](../game/render/street-network.ts) |
| City curb | 0.200 | [Street network](../game/render/street-network.ts) |
| Lowered city crossing landing | 0.075 | [Street network](../game/render/street-network.ts) |
| County 8 road ribbon | 0.092 | [County renderer](../game/render/bellwether.ts) |
| County Square ribbon | 0.087 | [County renderer](../game/render/bellwether.ts) |
| Other paved county ribbons | 0.082 | [County renderer](../game/render/bellwether.ts) |
| Gravel county ribbons | 0.075 | [County renderer](../game/render/bellwether.ts) |
| Paved county shoulders | 0.039 | [County renderer](../game/render/bellwether.ts) |
| County inland ground | −0.085 | [County ground](../game/render/county-ground.ts) |
| Existing bridge deck top | 0.040 | [County renderer](../game/render/bellwether.ts) |
| Existing bridge side-walkway top | 0.230 | [County renderer](../game/render/bellwether.ts) |

Custom yards, plinths, ramps, banks and landings can have other heights. Each motif must receive its correct surface height or attach to observed geometry. Flat detail sits a small positive distance above its receiver to avoid coplanar flicker. Shallow decoration must not visually turn into a curb, step or traffic obstacle.

### Preserve routes and interactions

The existing city furniture planner reserves eleven meters on each side of street centerlines, six-meter block cross lanes, two meters around authored obstacles, and 0.9 meters around paved service lanes and reclaimed courts. New render detail must respect the purpose of those spaces even when it creates no collider. `drivewayAt()` and `railwayAt()` remain the shared sources for entrance and track exclusions. [Placement](../game/city-dressing.ts) · [Entrances](../game/street-plan.ts) · [Rail geography](../game/rail-network.ts)

Do not place a new standing solid in an open route without corresponding collision. For this pass, standing detail stays within existing solid footprints or tight to verified supporting surfaces; open space receives flat traces. Consider the whole rotated extent when deciding whether a placement fits. A rejected candidate is omitted rather than pushed into a doorway.

Preserve city services, supplies, finds, contract starts/stops, campaign locations, court access, busker space and entrance geometry. Preserve county work anchors, parking footprints, coach stops, stock gates, public/private scales, survey clues, collection/unload points and narrow landings. Shared coordinates are supplied by [city activities](../game/city-activities.ts), [supplies](../game/supplies.ts), [county businesses](../game/county-businesses.ts), [county places](../game/county-places.ts) and [county geography](../game/bellwether.ts).

Lower-wall fixtures use solids actually generated by the building kit. A parcel boundary is not proof of a wall: a cut corner, entrance recess, stair or court can occupy that location. Existing door, window, stair, sign and roof intersections retain priority. A repair on a named building's plinth must stay on that plinth.

### Keep the indoor boundary explicit

New detail is constructed only by outdoor city/county render paths. The safehouse interior has its own rendering path and early return in [the renderer](../game/render/renderer.ts). Interior art, furnishing, audio, navigation and interactions are outside this expansion.

## 7. Rendering and performance limits

Additions are static construction-time geometry. They require no per-frame placement loop, new actors, additional point lights, texture downloads, save records or dynamic collision rebuilds.

The city groups ordinary shadow-casting boxes into 80-meter chunks, flat non-shadow detail into larger 320-meter chunks, and bright emissive detail into 400-meter chunks. It shares four quantized box materials with per-instance colors and finishes. County boxes use 96-meter groups with a shared rural material. Reuse their existing frustum culling and disposal. `CityBox` and `CountyBox` have different argument orders and finish enums; they must not be passed interchangeably. [City batching](../game/render/city.ts) · [County batching](../game/render/bellwether.ts)

Existing city tests enforce four shared box materials, at most 96 sign textures, at most 240 geometry batches, and bounded visible batches at landmark views. Existing furniture/poster tests constrain geometry to collision footprints and keep original print art in a shared atlas. These limits remain unchanged. More instances still add vertex, shadow and upload work even if draw calls remain stable. No frame-rate improvement or target-device certification is assumed. [City limits](../tests/city-world.test.ts) · [Furniture render limits](../tests/city-dressing-render.test.ts)

County construction stays lazy. The renderer creates the entry when appropriate and builds the full rural scene only after the county unlock and existing player-position threshold. Detail in `buildRural()` must not be moved into initial city startup. [County lifecycle](../game/render/bellwether.ts)

## 8. Delivery and verification status

### Implemented coverage

The city implementation adds **676 pavement, named-exterior and cargo detail sites** containing **12,541 box pieces**, enriches **all 480 existing furniture objects** with **3,952 pieces**, and attaches **540 additional neighborhood lower-wall assemblies** to supported surfaces. The wall assemblies contain further geometry beyond those two piece totals. Counts describe construction output, not a claim that every part is visible from every camera position. [City detail implementation](../game/render/street-grain.ts)

| District | Street/exterior sites | Pieces at those sites | Neighborhood wall assemblies | Enriched furniture | Furniture pieces |
| --- | ---: | ---: | ---: | ---: | ---: |
| Breakwater | 248 | 4,339 | 72 | 92 | 731 |
| Low Ward | 97 | 1,537 | 168 | 137 | 1,115 |
| Switchyard | 89 | 1,612 | 46 | 74 | 626 |
| Municipal Core | 66 | 1,383 | 50 | 77 | 647 |
| Crown Hill | 79 | 1,651 | 64 | 70 | 579 |
| Blackglass | 97 | 2,019 | 140 | 30 | 254 |
| **Total** | **676** | **12,541** | **540** | **480** | **3,952** |

County construction adds **4,452 rural pieces** and **210 bridge pieces**. Its **179 road-detail stations** cover **all 22 roads**; service fittings cover **50 existing building frontages**; **all 23 authored location groups** retain geometry after placement exclusions, including every one of the eleven named hamlets. A location is counted when at least one part survives its exclusion mask; the total establishes geographic coverage, not full visibility of every authored fragment. The scene groups are listed in `COUNTY_STREET_GRAIN_PLACES`. [County detail implementation](../game/render/county-street-grain.ts)

Pavement details have a 2.42 × 1.05 m principal form, with smaller hardware and markings subordinate to it. County work traces use 1.3–2.5 m broken stains surrounded by smaller locally appropriate fragments. The street pattern therefore has a readable group shape at ordinary camera scales; individual fasteners are close detail. Normal-zoom visual acceptance remains blocked as recorded below.

Integration stores the existing construction diagnostics in `cityStats.streetGrain`, `cityStats.streetFrontagePanels`, and the county group's `streetGrain`/`bridgeGrain` data. No additional runtime loop is required. Independent source review corrected planter plaques to reach their tapered supporting vessels, seated named-building backplates into their skirts, moved county downpipes and grilles clear of foundation slabs, and verified the county dry-ground exclusion lies beyond the sloping tidal shelf. Memorials and parks receive detail along their bordering streets; their monuments and fountains are existing art.

### Verification record

The plan was committed before implementation. The integrated delivery record is:

| Item | Status |
| --- | --- |
| Code-derived gap map and zone matrix | Completed in this document and its coverage map. |
| Expansion name and implementation approach | **Lived-in Streets**; three-layer static detail expansion. |
| City implementation | Implemented across every district; measured coverage is listed above. |
| County implementation | Implemented across every road and authored location group; measured coverage is listed above. |
| Existing TypeScript check | Passed through the integrated production build. |
| Existing relevant geometry and placement tests | **44 distinct existing tests passed** across six test files; the two furniture-render tests also passed again after the planter-support fix. No tests or assertions added. |
| Production build and source package | Passed locally: TypeScript, Vite production bundle and corresponding-source archive. Vite reports a large-chunk warning; this is not a frame-rate measurement. |
| Visible gameplay review | **Blocked:** the available visible public-game browser reported WebGL 2 unavailable; reloading did not restore rendering. No visual pass is claimed. |
| Existing CPU image review | **Blocked on the unchanged baseline:** `scripts/render-city-review.mjs` fails with `TypeError: ctx.arc is not a function` in `printAtlas` (`game/render/city-dressing.ts`). The review script is not changed by this expansion. No before/after image comparison is available. |
| GitHub Pages publication | Release uses the existing `main` workflow. The deployment outcome is tracked on the merge commit and reported with final delivery. |

Relevant existing verification consists of `npm run typecheck`, `npm run build`, and the existing city-world, city-dressing, city-dressing-render, render-street-details and street-network tests. Existing county geography/life/motor-pool tests are available if final changes affect their covered behavior. The city-world tests supply the canvas methods missing from the separate CPU image tool and remain usable. This document adds no new checks, cases, scripts or CI jobs.

The six executed test files are `city-world.test.ts`, `city-dressing.test.ts`, `city-dressing-render.test.ts`, `render-architecture.test.ts`, `render-street-details.test.ts`, and `street-network.test.ts`. They cover the integrated city construction and its current budgets, furniture containment, structural support, street surfaces, protected entrances and the unchanged world placement. They do not establish the final visual appearance, county rendering performance, or frame times on a representative device.

The existing visible [city review page](../tools/city-review.html) supports normal gameplay zoom and production rendering across all city districts when a working WebGL 2 browser is available. It is development-only and does not itself unlock the county. Blank or failed frames are not visual evidence. [Review implementation](../game/dev/city-review.ts) · [Repository review instructions](../AGENTS.md)

Completed changes ship through [the existing GitHub Pages workflow](../.github/workflows/pages.yml), after integrating latest `main` and preserving concurrent work. The public game is [Rising Tides: Syndicate](https://dovvnloading.github.io/grand-theft-voxel/). Final delivery must distinguish code and workflow results from the blocked visual review; publication success alone does not establish visual acceptance.
