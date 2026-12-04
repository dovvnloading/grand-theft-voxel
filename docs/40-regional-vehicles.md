# Local traffic and working farm vehicles

## Scope

This pass covers the two existing maps: **Vesper Bay** and **Bellwether County**. Vesper's industrial, civic, wealthy and nightlife districts now have additional local vehicles; Bellwether has dedicated road, village and farm duties. No new map or campaign gate is introduced. The original opening fleet retains its seeded selection and vehicle identities.

Progression is geographical. A visit to Switchyard finds working trucks; Municipal Core adds a newer family estate; Crown Hill offers an executive saloon and a rarer fast grand tourer; Blackglass supplies more conspicuous performance cars. Crossing into Bellwether introduces farm pickups, two distinct working tractors and a full-size combine. A vehicle can still be taken anywhere after the player acquires it.

## Availability and routes

### Vesper Bay

Each listed district has three renewable traffic slots. These are moving, enterable vehicles driven by the existing traffic controller, with ordinary perception, braking, collision and driver personality. New vehicles do not enter the unrestricted starter-map lottery.

| District | Model | Local traffic weight | Character and driving trade-off |
| --- | --- | ---: | --- |
| Switchyard | Ironwood Millrunner | 1.50 | Three-axle timber and materials flatbed. Heavy, deliberate and durable; its seven-metre body needs room at turns. |
| Municipal Core | Meridian Avenue | 1.20 | Newer five-seat estate with roof rails, comfortable acceleration and strong road grip. |
| Crown Hill | Sterling Regency | 0.85 | Long executive saloon with restrained chrome, a soft visual stance and substantial mass. |
| Crown Hill | Kestrel GTS | 0.30 | Less common two-seat grand tourer; the fastest new road model, with stronger brakes and higher grip. |
| Blackglass | Radian Turbo | 0.70 | Tuned coupe with visible cooling hardware, wing endplates and a sharper power delivery. |
| Blackglass | Mariner Club | 0.45 | Open two-seat sports car with a fully dressed cabin and a lighter, grippier chassis. |

Weights are relative within a district, not guaranteed counts in any one visit. The Crown Hill GTS has approximately a 26% share of that new local model pool; existing city traffic still surrounds these additions.

The director builds circuits from the map's actual road grid, keeps their lane centres and half-widths inside the home district, and rejects obstructed route segments. The existing AI rounds corners and checks the complete rotated body. Routine circuit variation also checks the model's permitted districts before extending a route. An angry driver's temporary pursuit remains ordinary gameplay and can cross a district boundary.

### Bellwether County

Farm equipment receives authored routes with its own width and turning needs. It is never selected as generic city traffic. The county's existing haulers, dairy deliveries, village cars, public coach and commercial work remain present.

| Vehicle | Moving duty | Location and path | Base cruise speed |
| --- | --- | --- | ---: |
| Bramble Farmstead | `bw-drove-pickup` | Drove Lane and its County 8 return circuit; farm delivery traffic. | 9.0 m/s |
| Fieldhand Rowcrop | `bw-rowcrop-round` | Hay-field headland west of Front Gate, X 1125–1170 / Z −272–−221. Its loop goes around the central bale area. | 3.8 m/s |
| Fieldhand Orchard | `bw-orchard-round` | Packing-house apron east of Wren Orchard's apple rows, X 912–934 / Z −606–−576. | 2.8 m/s |
| Threshing King | `bw-oilseed-harvest` | Broad oilseed parcel east of Front Gate, X 1210–1274 / Z −297–−237. Its header stays out of the narrow county lanes. | 3.1 m/s |

Actual speeds remain constrained by vehicle handling, corners, hazards and the county's smaller driver-personality variation. The existing Fieldhand Tractor continues its Lower Hay Meadows cutting circuit.

Parked working equipment has also been mapped deliberately:

| Place | Authored vehicle ID | Model |
| --- | --- | --- |
| Three Elms machinery yard, X 1220 / Z −130.8 | `bw-elms-tractor` | Fieldhand Rowcrop |
| Baler staging area, X 1052 / Z −390 | `bw-baler-tractor` | Fieldhand Rowcrop |
| Wren Orchard packing house, X 929 / Z −615 | `bw-orchard-tractor` | Fieldhand Orchard |
| Three Elms stock yard, X 1249 / Z −110 | `bw-stock-pickup` | Bramble Farmstead |

The combine is a circulating working machine in its oilseed field. The farmstead pickup also keeps the county's authored cargo when a specific load is assigned, avoiding a second decorative load inside it.

County duties carry explicit `bellwether-roads`, `bellwether-village` or `bellwether-farms` identities. New regional models must be eligible for that duty's zone before first waking. Existing authored reserves retain their explicit placement paths.

## Rolling availability and continuity

The catalogue's optional `availability.regional` map stores absolute traffic and parked weights by named zone. An unknown zone or a request without a zone excludes a regional model. The new models have zero legacy ambient weights. A city query cannot accidentally include a tractor or combine, and a generic query cannot put a Crown Hill car in the opening delivery scene.

The seven regional road models also have empty generic mission lists. Global recovery, freight and construction contracts cannot use those tags to introduce regional stock into Breakwater or another starter district. The explicit `regional-traffic` event remains available for authored placement. Farm machinery retains its county-only `farm` assignment, and vehicles the player already owns remain usable in ordinary play.

The city director uses its own deterministic hash of the game seed, duty slot and generation. It does not consume the story or original population random stream. It attempts at most one successful allocation every 0.75 simulation seconds. A roadworthy anonymous commuter becomes eligible for turnover after 120–210 seconds, and the replacement only arrives after both the old and new positions meet the visibility rules. Ordinary scratches do not freeze a duty permanently: an unclaimed car above 35% condition may retire after cooling down and returning to a calm driver state. It is never repaired or changed in front of the player.

New placement requires distance from the player, the real camera bounds plus an 18-metre footprint margin, a clear road circuit, spacing from existing cars, and the usual exact collision and pedestrian checks. A hidden replacement is allocated successfully before its predecessor is removed; failed placement leaves the existing car intact. Turnover does not repaint or mutate a live vehicle.

The twelve city duties use fresh generation IDs in the normal `traffic-N` namespace, starting at 10000 to stay separate from the original population. Taking or retaining a car releases its duty to a new identity. The director checks live cars, garage contents, player and companion rides, both protagonists, work vehicles, rare-activity vehicles and checkpoint snapshots before allocating an ID. Nested checkpoint garage, county and rare-activity snapshots are included, even when the current shift has moved on. A saved car returning later cannot create a second copy with the same identity.

Cars at 35% condition or below, hot or burning cars, visible cars and active driver incidents remain in place. Player acquisitions consume ordinary world capacity, and the director preserves twelve slots of world capacity for other activity. Bellwether's active fleet limit rises from 23 to 26 for its three new working circuits. Its proximity pool retains sleeping cars' paint, damage, model identity and driver state as well as health and route phase. Both protagonists' retained vehicles and active business/story transports are now protected from county streaming.

Save parsing accepts the exact old and new model pairs for the five county duties whose stock changed: the Drove pickup, Three Elms tractor, baler tractor, orchard tractor and stock-yard pickup. An older save retains the vehicle it actually recorded; it is not silently converted to the new model when loaded.

## Vehicle detail and critique passes

The models reuse the existing voxel materials, wheel presentation, glazing, lamps and damage integration. Their construction work is recorded below separately from rendered review; source and footprint review alone do not establish how a vehicle looks in a running game.

| Model | Detail beyond the silhouette | Construction critique and correction |
| --- | --- | --- |
| Ironwood Millrunner | Cab protector; stepped timber ends; load straps and ratchets; stake hardware; underbed lockers; climb treads; mudflaps; side reflectors and underride bar. | Corrected floating and reversed load straps so they meet the timber and securing hardware. Kept the cab protector clear of the exhaust. |
| Meridian Avenue | Roof rails; rear wiper; tall split rear lamps; high brake lamp; smoked sunroof and lower cladding. | Seated the lamp lenses, wiper and sunroof on their supporting body surfaces. |
| Sterling Regency | Vertical chrome grille; hood and boot crests; fine coach line; pillar badges; sunroof; framed rear lamps and fog housings. | Kept ornament restrained so the long executive body retains a distinct period character. |
| Kestrel GTS | Paired bonnet extractors; quarter vents; chin intake; diffuser fins and twin exhausts. | Moved the intake ahead of the inherited bumper so the opening remains visible. |
| Radian Turbo | Intercooler; offset scoop and louvres; side skirts; signature stripe; wing endplates and a large exhaust. | Attached the scoop aperture to the bonnet and moved cooling slats forward of the stock bumper. |
| Mariner Club | Open cabin; door cards; headrests; instruments; steering rim; gear lever; twin roll hoops; wind deflector and high brake lamp. | Kept roll hoops behind the seat backs and instruments on the dashboard, clear of the occupant. |
| Bramble Farmstead | Rear-window guard; steps; bull bar; mudflaps; hitch; lockable toolbox and bound straw bales. | Moved the guard behind the glazing and suppressed decorative cargo whenever the county assigns an actual load. |
| Fieldhand Tractor, refreshed | Open driving station; seat, pedals and levers; rollover frame; radiator louvres; split counterweights; shielded exhaust and intake; three-point hitch, couplers and hydraulic hardware. | Scaled the detailed assembly to its existing footprint and cleared the rear tyre envelope around the floor and rollover frame. |
| Fieldhand Rowcrop | Larger working chassis; supported sun canopy with diagonal braces and roof seams; deep tyre tread and hub bolts; rear fenders; toolbox; serrated steps; exposed controls and rear linkage. | Corrected tyre/floor intersections and gave the open station a distinct canopy. Moved its ambient duty off public roads to a separate farm headland matching its farms-only availability. |
| Fieldhand Orchard | Narrow glazed cab; window framing and wiper; HVAC grille; mirrors; front mudguards and rear hose reel. | Narrowed the cab around the tyres and kept equipment within its defined width. Its route avoids the apple trunks and parked packing lorry. |
| Threshing King | Feeder throat and lift cylinders; cutter guards; six-bat reel with individual tines; separate auger flights; high cab and interior; grain-tank walls; folded unloading auger; engine grilles; rear discharge vanes; service stairs and platform. | Corrected header overhang, separated reel and auger rotation envelopes, raised and narrowed the rear frame for steering, moved the cab inward from the front tyres, repositioned the stairs and added support for the work lamps. Its broad field loop has its own headland. |

### Rendered critique

The final production-mesh review sheets cover all ten additions and the rebuilt original tractor: [front](reviews/regional-vehicles/front.png), [rear](reviews/regional-vehicles/rear.png), [side](reviews/regional-vehicles/side.png) and [overhead](reviews/regional-vehicles/overhead.png). These are offline geometry renders, not gameplay screenshots.

![Final front views of the regional fleet](reviews/regional-vehicles/front.png)

The seven regional road models received two manual reviews of offline images generated from the production meshes. The first pass examined all 28 front, rear, side and overhead views at 600 × 380 pixels. After correcting the visible issues, a second pass examined 19 regenerated views chosen to expose the altered parts and surrounding detail. These are static geometry and attachment reviews; running-game appearance, animation and public deployment remain separate verification steps.

The low coupe views exposed unsupported inherited mirror housings. Short stems were added to all seven regional detail kits, joining each housing to the body without changing its position.

| Model | First rendered pass and correction | Second rendered pass |
| --- | --- | --- |
| Ironwood Millrunner | Timber ends, straps, ratchets, stakes and underbed equipment read clearly across the four views. The corrected load straps meet the timber and securing hardware; the cab protector stays separate from the exhaust. Added the common mirror stems. | Front and rear views confirm connected mirrors, supported straps and readable timber ends. Cab protector, exhaust, lockers, steps and rear bar remain distinct. |
| Meridian Avenue | Rear lamp sections, wiper, high brake lamp and roof lip were seated and visible. The overhead view exposed the sunroof beneath the front transverse rack bar. Moved the aperture to the roof centre between the bars and added mirror stems. | All four views confirm the complete sunroof aperture clears both rack crossbars. Mirrors connect to the body; rear lamps, reverse sections, wiper and high brake lamp remain seated. |
| Sterling Regency | Grille bars, fine coach line, pillar crests, sunroof surround and framed rear lenses remained distinct in all four views. No separate model-specific attachment fault was found. Added the common mirror stems. | Front and rear views confirm attached mirrors, a continuous coach line, seated sunroof surround, distinct grille bars and properly framed rear lamps. |
| Kestrel GTS | Chin intake, slatted bonnet extractors, quarter vents, spoiler supports, diffuser fins and twin exhausts were legible. Front and side views exposed the gap below the mirror housings; added physical mounting stems. | Front and side views confirm visible mirror-to-body attachments. Bonnet extractors, quarter vents, chin intake and spoiler supports retain their definition. |
| Radian Turbo | Intercooler rows, scoop opening, bonnet louvres, side indicators, wing endplates and exhaust read clearly. The mirrors showed the same unsupported gap as the GTS; added mounting stems. | Front and side views confirm connected mirrors. The intercooler, scoop mouth, louvres, wing supports and endplates remain clear. |
| Mariner Club | All four views showed the furnished cabin: door cards, instruments, steering rim, console, gear lever, headrests, roll hoops and wind blocker. Hoops were supported behind the seats. Added the common mirror stems. | Front, rear and overhead views confirm attached mirrors without interference with the cabin. Steering rim, console, gear lever, seat details, roll hoops and wind blocker remain distinct. |
| Bramble Farmstead | Rear screen guard, toolbox, separate bales, steps, mudflaps and hitch read clearly. The bull bar was buried behind the front body surface, and bale bands stopped on the top faces. Moved the bar ahead of the fascia, added bumper mounting brackets and continued each binding down the bale sides. | All four views confirm the bull bar stands ahead of the fascia with supported uprights. Bindings visibly wrap down the bale sides; toolbox, screen guard, cargo separation, steps and hitch remain coherent. |

The four farm machines received two exterior passes, each covering all 16 front, rear, side and overhead views. Occupied front and side views then checked the seating, controls, cab space and floor clearance. After those corrections, all eight occupied views were regenerated and inspected. The ordinary exterior sheets deliberately use an empty-seat pose; the occupied review enables the actual production rider rig. Orchard and combine windows were hidden only in the separate interior review images so opaque glazing could not conceal an intersecting body panel.

| Farm model | Exterior critique and correction | Occupied review and final correction |
| --- | --- | --- |
| Fieldhand Tractor, refreshed | Bright square hub plates overwhelmed the tyre outline. Replaced them with rounded stepped discs, recessed centres, caps and bolt detail. Preserved the smaller front wheels, large rear drive wheels, open rollover frame, exposed controls and original footprint. | Front and side views show the driver seated beneath the rollover bar with hands at the controls. Raised the boots and shortened the posed lower legs so footwear clears the operator floor. |
| Fieldhand Rowcrop | Its initial silhouette was too close to the smaller Fieldhand. Added a sun canopy with a visible underframe, diagonal supports, folded edges and roof seams. Removed the unsupported duplicate lightbar and retained one mounted beacon. | The occupied views confirm a visible operator, clear headroom beneath the supported canopy and readable controls. The common lower-leg and boot correction removes floor penetration. |
| Fieldhand Orchard | Retained the narrow cab, wiper, mirrors, HVAC grille, front mudguards and rear hose reel. Removed the duplicate roof lightbar; the single beacon is supported on the roof. Rounded hubs leave the tyres visually distinct from the cab and fenders. | The interior view exposed marginal clearance between the operator's cap and the roof. Adjusted the seated operator's scale to leave headroom while preserving the seat and control positions. Boots now clear the floor. |
| Threshing King | Header guards, individual reel tines, auger flights, feeder supports, grain tank, folded unloading tube, service stairs, radiator and discharge vanes remain legible. Large front drive wheels and smaller rear steering wheels retain their distinct roles. Removed the duplicate lightbar and extended the beacon pedestal to meet the cab roof directly. | The occupied cutaway exposed the upper thresher housing intruding into the rear half of the cab. Moved its front face behind the cab and supplied a separate low support beneath the operator floor. Regenerated front and side views confirm a clear seated operator, controls and foot space. |

All four machines now have one supported amber beacon, with its lens divided into two adjacent physical halves using separate animated materials. This preserves alternating operation and the existing steady reduced-flash mode without adding another lightbar. The original Fieldhand's catalogue now declares the amber equipment that its model carries.

The final geometry optimisation retains every visible box face, tread block, reel tine, cutter guard and service detail. Opaque boxes share eight indexed corner vertices instead of repeating each corner for three faces. Flat face shading preserves the voxel appearance through the existing merged and skinned body path. Glass and animated lamps retain their standard geometry layout, preserving pane damage and lamp handling. Each model owns its disposable geometry and materials.

| Farm model | Final total vertices | Material batches |
| --- | ---: | ---: |
| Fieldhand Tractor | 3,120 | 7 |
| Fieldhand Rowcrop | 3,184 | 7 |
| Fieldhand Orchard | 3,560 | 8 |
| Threshing King | 5,688 | 8 |

These totals include the glass and lamp meshes. Every machine stays below the existing 8,000-vertex limit and within the eight-batch allowance for vehicles with service beacons. The static review establishes geometry, attachment and occupied-space corrections; it does not replace the release owner's running-game and public deployment verification.

### Harvester contact

The Threshing King's working header follows occupied, healthy forward travel. Stationary, reversing, empty or destroyed machines do not produce a working-header strike. Contact uses the existing swept pedestrian collision and checks the front cutting face; a side or rear tyre impact remains ordinary vehicle contact. Scripted actors and ambient pedestrians share the same treatment.

Header impacts stay on the established injury/event path for witnesses, pursuit and body lifetime, with a machinery-specific presentation cue. The existing blood-intensity controls remain authoritative. The reel and auger are separate moving assemblies rather than a static grille.

A fatal header contact also receives a transient **0.55-second intake pose**: the visible body moves into the feeder and is then hidden. Reduced motion skips that movement and hides the consumed body directly. The capture belongs to the current actor object and, for pooled pedestrians, its current crowd generation. Recovery, crowd-slot reuse or a time reset invalidates a stale capture; the presentation is not saved as an actor identity.

County effects use the expanded county bounds and the local field, gravel or road surface height. This keeps impact marks inside Bellwether's actual world extent and on the receiving ground. Blood intensity, reduced motion and reduced flashes continue to use the existing presentation controls.

## Verification record

| Review or existing check | Observed result |
| --- | --- |
| Regional source and lifecycle critique | Corrected Municipal Core route exclusion caused by an excessive diagonal district margin; retained exact physical placement checks. Preserved weighted rarity and independent population RNG. Reviewed protected identities and atomic replacement against the simulation hook, including nested checkpoint snapshots. Allowed cool, roadworthy scratched traffic to turn over while preserving critical damage, active incidents and visible vehicles. |
| County source and placement critique | Separated the tractor and combine field circuits; checked generated land use and obstacle positions when choosing their paths; kept the header out of narrow public roads. Added explicit duty zones and preservation of sleeping damage/model state. |
| Existing vehicle tests | **55 passed.** This records the completed vehicle test run; it is separate from the full vehicle QA workflow below. |
| Existing `tests/render-models.test.ts` | **12/12 passed** after correcting the existing authored body-family count from 29 to 30 for the combine. No cases were added. The suite verifies finite geometry, physical footprints, ground contact, vertex and material budgets, lamp behavior, resource ownership, occupied rider visibility and articulated envelopes. |
| Existing crowd, combat, violence and county-life tests | **87 passed.** |
| Existing `tests/county-motor-pool.test.ts` | **5/5 passed** after the final field-route and zone-policy edits. This suite checks actual oriented parked footprints, every county route at two-metre intervals, parked/moving separation, tractor ownership through save/restore, freight/recovery and coach continuity. |
| Existing vehicle QA, completed stages | Completed all **187 road**, **561 wall**, **1,496 entry/exit** and **1,312 explicit reserved-placement** cases. A total vehicle QA pass is **not** claimed: the legacy city audit is currently incompatible, and adapting it awaits repository-owner approval. |
| Existing TypeScript and production build | Passed after integrating the latest `main` at `e30f9c1`, including the concurrent street-surface and public-interior work. Vite emits its existing large-chunk warning; the production assets and corresponding source archive are generated. |
| Manual static rendered review | Completed the seven-road-model first pass and targeted second pass, plus two exterior passes for all four farm machines and occupied front/side correction reviews. Regenerated images confirm the road-model attachment fixes, rounded farm hubs, supported Rowcrop canopy, single mounted beacons, clear operator floors, Orchard headroom and unobstructed combine cab. Final farm totals are 3,120 / 3,184 / 3,560 / 5,688 vertices. |
| Local running-game review | Unavailable because the managed preview relay returned `No such file or directory`; the visible browser could not reach the local preview. Static meshes and simulation checks do not establish GPU appearance or a complete live harvester encounter. |
| Public deployment | Deployment status and visible public-game verification are recorded in the release PR. The repository's normal GitHub Pages workflow remains unchanged. |

No new tests, assertions, audit suites or workflow triggers were added. The existing body-family count assertion was corrected from 29 to 30 to include the combine. The existing manual checks remain manual.

## Implementation map

| File | Responsibility |
| --- | --- |
| [`vehicle-types.ts`](../game/vehicle-types.ts), [`vehicle-catalog.ts`](../game/vehicle-catalog.ts) | Explicit regional availability and fail-closed selection. |
| [`regional-vehicle-roster.ts`](../game/regional-vehicle-roster.ts), [`farm-vehicle-roster.ts`](../game/farm-vehicle-roster.ts) | Model identity, dimensions, handling and local weights. |
| [`core/regional-traffic.ts`](../game/core/regional-traffic.ts) | Bounded rolling city duties, home-district routes, visibility and ownership continuity. |
| [`core/traffic.ts`](../game/core/traffic.ts) | Existing traffic behavior with a home-district check for routine circuit expansion. |
| [`core/county-vehicles.ts`](../game/core/county-vehicles.ts), [`county-businesses.ts`](../game/county-businesses.ts) | Authored rural circuits, local parking and persistent sleeping vehicles. |
| [`core/save.ts`](../game/core/save.ts) | Exact legacy/current county model pairs, preserving vehicles acquired before the stock changed. |
| [`render/regional-vehicle-details.ts`](../game/render/regional-vehicle-details.ts), [`render/farm-vehicles.ts`](../game/render/farm-vehicles.ts) | Model-specific construction and moving machinery assemblies. |
| [`render/models.ts`](../game/render/models.ts) | Shared material batching, indexed farm geometry with flat faces, articulated wheel/header/rider rigs and service-lamp behavior. |
| [`core/farm-machinery.ts`](../game/core/farm-machinery.ts) | Working-header conditions, front-face swept contact and transient intake capture scoped to the current actor life. |
| [`render/renderer.ts`](../game/render/renderer.ts), [`render/street-life.ts`](../game/render/street-life.ts) | Authored-actor and ambient-crowd intake presentation with reduced-motion handling. |
| [`render/violence-effects.ts`](../game/render/violence-effects.ts) | Machinery impact presentation, existing effects preferences and county extent/surface placement. |
| [`core/simulation.ts`](../game/core/simulation.ts) | Normal traffic construction, exact placement and the per-frame director hook. |
