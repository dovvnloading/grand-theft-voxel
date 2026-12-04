# Brass & Iron — severe QA record

The follow-up QA pass began on `db4bc5e` and integrated the concurrent racing hardening in `eb4607e`. Comparisons against the original store release (`b353241`) and the pre-store world (`52c3df4`) distinguished new regressions from outdated fixtures and older defects. The shared firearm-report fix is retained once, and all racing changes are preserved. The owner's explicit severe-QA request authorized the focused manual coverage below. No CI job, trigger or automatic gate was added.

## Repairs

| Area | Defect found | Correction |
| --- | --- | --- |
| City composition | Store insertion removed 16 surrounding buildings and 11 courts. | Retain neighboring addresses as compatible side wings with real courts, preserving their design identities. |
| County arrival | Pinebreak's direct approach crossed its wall/bollard area. | Use a shared road-to-door waypoint path for paving, planting and directions. |
| Route guidance | Some rural routes left the source store through a wall or doubled back after reaching the forecourt. | Validate local connections at both ends, with physical foot/vehicle clearance. |
| Planting | Generated grass and stones occupied Pinebreak's showroom and approach. | Treat retail reservations as paved/gravel surface during scenery generation. |
| Player visibility | The entrance fascia could obscure the player after the roof disappeared. | Give the canopy an independent entrance cutaway. |
| Freight classification | A store signpost was classified as a freight utility object. | Classify the post as a structural collider. |
| Mission ownership | Store directions could replace an active assignment destination. | Refuse incompatible routing and clear stale store destinations when an assignment starts. |
| Transaction feedback | A purchase receipt did not distinguish a successful purchase from failed browser persistence. | Keep the session transaction coherent and show a persistent save-unavailable notice when storage fails. |
| Focus and browsing | Rebuilt product rows lost keyboard focus and shelf scroll position. | Preserve row identity and return focus safely when a purchase action disappears or becomes disabled. |
| Desktop actions | Buy, equip and resupply controls could sit below the visible inspection area. | Separate the fixed product heading and action dock from scrollable model/details. |
| Small screens | Cash/Leave branding and preview labels could overlap; resizing could retain an unusable scroll position. | Use a narrow header grid, separate caption/rotation zones and reconcile scroll on layout transitions. |
| Preview failure | Late render/resize/context failures could leave a broken preview and allocated resources. | Isolate failures, dispose resources and keep counter service usable with an explicit fallback. |
| Product information | Very short cycle times rounded to zero; some ammunition units and pellet labels were misleading. | Display precise cycle values and equipment-specific quantities and labels. |
| Field-equipment economy | A depleted extinguisher refill could cost $3,750. | Sell 50-charge packs for $30; a full 250-charge refill costs $150. |
| Combat reports | A recent collision could suppress incident bookkeeping for the first shot at a person. | Record the initial trace report once, then coalesce its hit/noise callbacks. |

## World verification

The repaired world retains **265 ordinary buildings and 185 usable courts**, matching the pre-store counts. It produces **921 neighboring roof comparisons** against the unchanged >900 coverage gate, while retaining all profile, attachment, district variety, uniqueness and court-width checks. The initial store insertion had reduced those figures to 249 buildings, 174 courts and 793 roof comparisons.

Physical checks cover all nine advertised branches, their parking and counter aisles, nearby foot and vehicle arrival, all **72 directed routes between different branches**, and **135 normal-camera rays** through entrance aisles. The county check inspects generated grass and stone instances rather than only the reservation predicate. Resource disposal and distance culling are covered.

Restoring the neighbors also restores the unchanged Cold Type, Kian gate and complete M06–M10 palace-route rehearsals. Their failures were traced to changed ambient placement rather than bypassed mission conditions.

## Commerce verification

Focused cases exercise all **53 products**, including purchase, duplicate refusal, equipped-arsenal exclusivity, save reload and checkpoint recovery. Every ammunition-bearing item is tested for an empty fill, a one-unit partial pack, proportional billing and full-capacity refusal. Other cases cover shared reserves, stale cash quotes, canonical prices, story clearance, Flat 4 storage, service pricing, recovery, burning, pursuit, driving, remote/blocked access, racing and active mission destinations.

Fresh ownership is tested against direct slot selection, cycling and free replenishment. Existing saves retain their former catalog, while invalid ownership or ammunition for unowned equipment is rejected.

## Fixture maintenance

Exact menu expectations now include the authored Weapon stores action and the concurrent After hours handbook page. The save-schema assertion includes the ownership field while retaining checks that transient combat state is excluded.

The diagonal-motion case now walks away from the parked starter instead of through it; its 4.5-metre normalization tolerance is unchanged. The fence case checks the current officer-dismount behavior, including the correct side of the physical barrier, zero capture and no remote arrest. P00's rehearsal chooses an actual clear side door in the vehicle's orientation instead of a world-space offset inside the Crown's body. All original P00 completion, time, payout, pursuit, traversal and persistence assertions remain.

Courtesy Call now waits for the actual responding officer's approach and hold instead of assigning the derived HUD capture timer. The night-work controller avoids ambient bystanders as well as mission contacts before swinging. These changes preserve the original mission deadlines, stage sequences, cash/reward checks and save restoration, with every actor and normal collision consequence present.

The M03 and Mercer delivery controllers brake for living pedestrians in their intended direction of travel. A stopped Mercer delivery can choose a bounded, low-speed forecourt bypass, checked against rotated vehicle footprints and pedestrian clearance. Deliberate yielding does not trigger the stuck-car reverse routine. These are rehearsal-input corrections: the original route outcomes and assertions remain, and the production world, crowds and police consequences are unchanged by them. Both complete M06–M10 routes and the continuation/save-compatibility case pass with the final controller (**3/3**).

An additional crowded-door regression reproduces a scripted passenger wedged between two residents. Scripted actors can now take a physically clear backward step after their forward steering choices fail. The check enforces ordinary movement speed, no worsening body overlap, no vehicle clipping, and unchanged resident positions; ambient pedestrians keep their previous steering candidates.

## Integrated verification

The candidate incorporates `eb4607e` without overwriting its racing work. The 13 files changed only by that incoming update are byte-for-byte preserved. The shared simulation file also matches the incoming version; the first-shot incident is recorded once, with its new racing/combat noise distinctions retained.

After integration, the focused combat, arsenal and store suites pass **72/72**, and all **11 night-work playthroughs** pass. The production TypeScript/Vite build succeeds. The detailed release result and published-build acceptance evidence are recorded on the QA pull request; the final live checks below remain separate from these code checks.

## Visible review and performance

The connected review browser successfully renders the public game. Initial live review reached the Night Market counter through ordinary controls and completed a first-aid transaction: cash changed from $250 to $248, health restored to 100, and the checkpoint saved. Desktop and narrow-screen inspection exposed the layout defects recorded above.

The initial High-graphics performance capture at 1920 × 855 measured **1.4 FPS**, a **1000.1 ms median interval**, and a **1016.7 ms 95th percentile**. This is not a passing playability result. Code inspection found no one-second application throttle, but that alone cannot attribute the slowdown to the browser.

The existing local Performance panel now also records mean/95th-percentile game-callback work and visible/focused sample counts. This separates elapsed work through render submission from the interval between animation callbacks. It does **not** measure asynchronous GPU execution, display presentation or certify a hardware performance target. Measurements remain local unless the player explicitly downloads them.

Final acceptance must use the published build: verify the restored street composition, desktop action dock, portrait/landscape layouts, purchase/equip/resupply, save reload, and a new performance capture. Passing code checks alone is not an overall AAA performance approval.
