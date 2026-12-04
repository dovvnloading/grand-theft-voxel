# Street Surface Craft

## 1. Direction and quality threshold

The road, curb and sidewalk should feel constructed, maintained and used. They occupy much of the player's view and must carry the same care as the buildings and vehicles. The target is premium environment craft within the game's voxel language: convincing materials, deliberate composition, readable infrastructure and evidence of daily life. Adding objects is useful only when the resulting street becomes more convincing.

This document records the plan and first source prototype, beginning from `bab39835229b568d06bb74fe2b6c67b502443700`. It follows [Lived-in Streets](39-lived-in-streets.md), whose revision already demonstrated that large piece counts can hide repetition, weak visibility and unsupported fittings. It does not claim that AAA quality has been achieved. That threshold requires an inspected production frame, stable appearance in motion, coherent use of space and acceptable performance on specified hardware.

The immediate scope is city carriageways, their curbs and sidewalks, and detail attached to existing street utilities. County expansion, new activities and wholesale furniture replacement are later work. The first implementation concentrates effort on surfaces that remain visible throughout ordinary play.

The [production camera](../game/render/renderer.ts) uses a walking view height of 51 world units multiplied by zoom. The driving view starts at 77 units and widens with speed. The [north-up camera](../game/render/camera.ts) looks from positive Z. Design accordingly:

| Viewing distance | What must carry the image |
| --- | --- |
| Driving | Clear carriageway, curb separation, crossing rhythm, broad maintenance history and distinct districts. |
| Normal walking | Slab courses, cast hardware, repair edges, plausible traffic wear and small composed groups. |
| Detail zoom | Aggregate, recessed joints, chipped paint, screw heads, seams and individual fragments. |

The image must improve at the first two distances. Detail zoom is useful for inspecting craftsmanship; it cannot compensate for an unconvincing normal view. Quiet areas are part of the composition. Avoid a uniform carpet of cracks, stains or litter.

## 2. Existing foundation and specific gaps

The current city already has continuous asphalt ownership, segmented curbs, pedestrian landings, tactile pads, driveway cutouts and connected railway approaches. [Street details](../game/render/street-details.ts) include drain castings and access covers. [Street wear](../game/render/street-wear.ts) anchors litter and snowbanks to real inlets. [Street grain](../game/render/street-grain.ts) provides district-specific pavement compositions and attached service equipment. These systems are the foundation for this work.

| Source gap at the starting revision | Planned response |
| --- | --- |
| Every carriageway starts with the same color and finish. | Separate the visual effects of traffic, aging, repairs and edge accumulation without making lanes look striped. |
| Asphalt uses broad value-noise layers with limited dry material differentiation. | Add restrained aggregate and distinct roughness for running surfaces, repairs and compacted edges. |
| Sidewalk courses are globally aligned and use one wear vocabulary. | Make street orientation, slab variation and local use legible. Preserve the existing geometry ownership. |
| Curbs alternate two flat paint colors. | Give curb units mineral character, an intelligible face, a worn upper edge and sparse maintenance variation. |
| Gutters are long, uniform dark strips. | Use broken sediment and dampness patterns with convincing transitions into asphalt and drains. |
| Three hundred arbitrary short asphalt strips suggest repairs without explaining them. | Replace this scatter with deterministic maintenance compositions tied to actual road segments. |
| Existing detail can be smaller than a pixel at normal zoom. | Spend geometry on silhouette and broad group shape; let material response carry smaller texture. |

Relevant owners are [street-network.ts](../game/render/street-network.ts), [city-surfaces.ts](../game/render/city-surfaces.ts), [street-maintenance.ts](../game/render/street-maintenance.ts) and [city.ts](../game/render/city.ts). The existing weather, lighting and instancing systems remain shared. A second unrelated puddle or lighting system would undermine continuity.

## 3. Material and construction specification

### Asphalt

Use three scales. Broad, low-contrast variation establishes resurfacing age and traffic use. Medium-scale patches and seals explain maintenance. Fine aggregate supplies roughness and relief without turning the road into sparkling noise.

Wheel corridors should differ subtly from the less compacted road edge. Their strongest signal should be material response, followed by restrained value change. Intersections need blended turning and braking wear rather than four straight patterns crossing visibly. Suppress street-only effects on unrelated asphalt yards where their logic would be wrong.

Repair families should include a service trench, a partial-lane reinstatement, a bounded patch and a restrained sealed fracture. Each needs a readable footprint, an edge treatment and a related aggregate change. A few repairs can overlap older work; every road segment should not display every family. Paint must sit consistently above its receiver. A fresh repair may replace an old marking only where deliberately authored.

Filter fine procedural detail against pixel footprint. Grain should average into the surface with distance, while broad maintenance shapes survive. Keep the existing [standing-water field](../game/render/weather-surfaces.ts) authoritative for color, reflection and contact behavior. Wetness should reveal material differences without making dry asphalt metallic or making the entire street a mirror.

### Curbs and drainage

Preserve the 50 cm curb footprint, openings and landing heights. Improve the visible upper edge and street-facing plane with a dedicated mineral treatment, sparse scuffs, mild tonal variation and restrained base staining. Bevels should catch light without making the voxel construction appear inflated. Keep the curb's silhouette continuous around working ramps and rail approaches.

Gutter accumulation should gather near an inlet or another plausible source, taper along the curb and break into quiet stretches. The dark band should read as a shallow drainage edge rather than an outline drawn around every road. The existing [shared drain plan](../game/street-plan.ts) also supports tire audio: visual changes must not imply that a drain moved when its contact location did not.

### Sidewalks

Concrete should communicate laid courses, individual slab variation and selected replacement work. Keep contrast low enough for shoes, vehicles and interactive markers to remain clear. Use recessed joints, sparse corner chips and occasional cracks. Avoid an identical diagonal crack in every aged slab.

The walking strip can be gently polished; curb and frontage edges can retain more dust or moisture. Sheltered green growth belongs in selected joints near appropriate planting or damp surfaces. It should not grow uniformly through active crossings. Replacement slabs need credible joints and must not float over the original surface.

Tactile pads need an ordered material identity distinct from ordinary paving. Preserve the existing accessible landing and ramp geometry. Utility panels should have an iron casting, a surrounding construction seam and wear appropriate to foot traffic. Small hardware is subordinate to the panel's broad shape.

## 4. Six district vocabularies

| District | Material and maintenance story | Concentrated evidence of use |
| --- | --- | --- |
| Breakwater | Salt-weathered concrete, coarse asphalt repairs, faded edge paint and dull iron. | Mineral residue near drainage, rust-colored runoff near real metal, truck wear at working entrances and paper caught at inlets. |
| Low Ward | Mixed-age concrete, small reinstatements and long-maintained infrastructure. | Rubbed thresholds, replacement slabs, localized leaf/paper groups and restrained repair seams. |
| Switchyard | Robust industrial paving, service cuts and heavy wheel loading. | Turning scrub at actual workshop approaches, machinery stains within service areas, functional covers and cable-related traces. |
| Municipal Core | Consistent courses, clean crossings and deliberate municipal maintenance. | Neat replacement panels, subtle survey marks, well-defined accessible landings and very limited litter. |
| Crown Hill | Warm mineral surfaces and careful garden-edge upkeep. | Irrigation access, light soil washout beside planting, sheltered joint growth and leaf deposits near actual trees. |
| Blackglass | Polished pedestrian routes and repeated nightlife/service activity. | Taxi curb wear, localized print residue near venues, loading scuffs and colored reflections broken by rough wet surfaces. |

District identity should emerge from use and maintenance, not a strong color filter. Neighboring districts must meet naturally. Tidy streets still have history; heavily used streets still contain maintained and recently swept spaces.

## 5. Detail inventory and placement logic

These are an art inventory, not a promise that every item belongs in the first prototype. Favor existing receivers and furniture footprints before introducing new standing objects.

| Detail family | Anchor and composition rule |
| --- | --- |
| Access cover | Retain its existing location; add coherent casting, collar, seam and one restrained maintenance mark. |
| Drain inlet | Keep the opening visible; place sediment and a few trapped fragments beside it, with a trailing damp shape. |
| Road reinstatement | Fit an eligible road segment; use plausible cut direction, sealed edges and a different material age. |
| Curb repair | Replace or alter a sparse unit; never close an opening or imply a new barrier. |
| Sidewalk service panel | Align to the footway; maintain the walking strip and surrounding slab logic. |
| Refuse cluster | Use an existing bin footprint; add dragged wear, one carton or a localized stain instead of a random litter halo. |
| Café cluster | Attach chair scuffs, one napkin or a swept boundary to an actual table arrangement. |
| Bicycle cluster | Ground tires and supports; a small contact or chain-oil trace stays near the bicycle. |
| Market/work stock | Keep packing fragments, dust and handling marks beside existing crates or equipment. |
| Garden edge | Use an actual planter or planting boundary; restrict soil, pollen and leaves to plausible deposits. |
| Venue frontage | Place print residue and pedestrian wear near a real entrance, clear of the threshold and interaction area. |
| Small wall fitting | Attach to an observed wall face with complete mounts; respect openings, trim and camera visibility. |

Each group needs a dominant shape, a secondary clue and a little empty space. Deterministic address-derived variation should change spacing, orientation, age and sometimes absence. Mirroring one elaborate object at every block end remains visible repetition. Avoid creating faux text from dozens of tiny boxes when it cannot be read in play.

## 6. Placement and support risks

Use the existing shared topology and exclusions: `STREET_ENTRANCES`, `drivewayAt()`, `railwayAt()`, actual fixtures and world obstacles. Check the whole rotated footprint of a proposed group, not merely its center. A rejected position should be omitted rather than shifted into a doorway or crossing.

The ordinary road top is `.053`, sidewalk top `.18`, curb top `.20`, and crossing landing top `.075`. These values come from [street-network.ts](../game/render/street-network.ts). Ramps, railway panels, service aprons, courts and custom yards can differ. Receiver height must be observed or supplied; a generic sidewalk height is unsafe on those surfaces.

Particular risks are coplanar flicker, thin floating layers, exposed seams at batch boundaries, repairs crossing lane markings unintentionally, patterns changing orientation at intersections, and prop corners entering an open route. New standing geometry needs collision or must remain inside an existing solid's footprint. Flat traces must remain visibly shallow.

Do not infer a wall from a parcel or collider alone. Cut corners, recessed doors and projecting trim change the actual receiver. Drain openings, railway flangeways, garage entries, tactile landings, supplies, mission starts and public-space approaches retain priority. Seasonal deposits should cover coherent surfaces without swallowing important navigation cues.

Material changes also need temporal care. Unfiltered noise, hard shader thresholds and very thin contrasting marks can shimmer at driving speed. Wetness, snow and reflections must use compatible coordinates and masks. Fine detail should fade gracefully before it becomes unstable.

## 7. Staged implementation and performance goals

**Stage 1: source prototype.** Improve shared ground finishes, curb construction and existing utility context. Replace generic repair scatter with structured maintenance compositions. Keep the scope concentrated enough to evaluate cause and effect. This stage is implemented in the source described below; source completion alone does not close art acceptance.

**Stage 2: establish a representative street.** Inspect Breakwater recovery street and Low Ward ordinary blocks using the existing [production city review](../tools/city-review.html). Compare matching viewpoints at normal walking and driving framing, then use detail zoom to inspect joins. The road/curb/sidewalk relationship must improve before expanding the prop inventory.

**Stage 3: weather and motion.** Use the existing review controls for clear and wet conditions, seasonal coverage, high/performance settings and moving traffic. Look for stable grain, readable crossings and physically coherent material transitions. A dramatic still frame is insufficient if it breaks during movement.

**Stage 4: district refinement.** Apply the vocabulary above to ordinary streets and occupied destinations. Tune frequency and omissions before adding more families. Additional bespoke props, imported texture atlases and county treatment remain future scope until the core streets pass visual review.

**Stage 5: release.** Integrate latest `main`, preserve concurrent work, use the repository's existing relevant checks, and follow its GitHub Pages workflow through publication. Inspect the public game when a working production browser is available. Do not add or expand automated tests, audits or CI for this art pass.

Existing construction limits remain unchanged: **four shared city box materials and no more than 240 geometry batches**, as enforced by the existing [city-world tests](../tests/city-world.test.ts). The prior document's 239-batch record leaves little room; actual current counts must be reported separately. Reuse spatial batches, keep shallow ground detail out of shadow casting, and avoid per-frame placement, per-prop materials or new local lights. More instances and more fragment work still cost time even when draw calls remain constant.

Candidate production goals are **60 fps at 1920 × 1080 on a selected high-quality reference device** and a useful **30 fps performance tier** on a selected lower tier. These are proposed, unmeasured goals; reference hardware has not been selected here. A useful initial comparison is no more than a 10% increase in representative frame time against a matched baseline. This is a discussion target, not a new automated gate or a measured result. Shader cost, memory, motion stability and scene readability must be assessed together.

## 8. Initial source pass and remaining acceptance

The visible in-app browser available during this work reports **WebGL 2 unavailable**. It cannot provide a valid production gameplay frame. No blank frame or simplified offline render should be presented as proof of material quality. The source prototype can be reviewed and validated structurally while production visual acceptance remains open.

| Item | Actual status |
| --- | --- |
| Shared material prototype | Implemented in `city-surfaces.ts`: filtered asphalt grain, finite street-aware wheel wear, street-aligned concrete, separate tar repairs, mineral curb and cast-iron finishes, and distinct dry roughness/metalness. |
| Structured maintenance | `street-maintenance.ts` constructs 45 service cuts connected to actual access covers and 38 repairs beside actual loading entrances, containing 251 shallow pieces. Replaces the former random strips; downstream seeded art retains its random sequence. |
| Curbs and utility context | `street-network.ts` retains existing geometry and openings while adding mineral curb finishes, restrained district stone palettes and textured gutters. `street-details.ts` supplies hollow drain frames, recessed wells, retained fasteners, repaired access collars and sparse survey ticks. |
| Existing TypeScript/build verification | `npm run build` passed, including TypeScript, Vite and the corresponding-source archive. The existing large-bundle warning remains; build success does not compile WebGL shaders or measure frame time. |
| Existing relevant geometry verification | 39 existing tests passed across `city-world`, `street-network`, `render-street-details`, `render-climate` and `render-architecture`. The roof-only repair caller in `narrow-buildings.ts` retains a roofing finish after the road material split. No tests, assertions, scripts or CI jobs were added or expanded. |
| Initial source-pass materials, batches and instances | Four shared box materials; 239 geometry batches; 132,164 box instances. The matched starting revision contains 129,654 instances: +2,510, approximately 1.94%. Sign texture count remains 21. These counts precede the bounded implementation below. |
| Limited offline geometry comparison | The unchanged CPU review rendered and both images were inspected for the Rook & Venn driveway view. Entry, curb and crossing geometry remains legible and open in that view; this is not material, weather, gameplay or GPU evidence. |
| Normal-camera production appearance and motion | Blocked by unavailable WebGL 2 in the visible review browser. |
| Representative-device frame times | Unmeasured. |
| Release status | Source prototype retained on a review branch. Final visual acceptance is open, so it is not a completed release and has not been published through Pages. The current public game remains https://dovvnloading.github.io/grand-theft-voxel/. |

The [offline geometry evidence](reviews/street-surface-craft-geometry.zip) contains the matched before/after driveway images, their existing gallery pages and source-hashed metadata. Its captions explicitly identify the omitted WebGL shaders and gameplay. The before source is `bab3983`; the after metadata records the modified source tree before its commit. This narrow view is useful for construction continuity, not for judging the main material changes or all districts.

The review branch incorporates the concurrent `main` character-identity update at `e897ad4c18d4659dc244cb640da2ed82569e1965`. Its street construction is unchanged by that update; the existing city/street/climate checks and production build also passed after integration.

The broader inventory in Section 5, garden-edge growth and additional bespoke props remain outside this pass. The bounded implementation below adds tactile paving, intersection turning wear and four contextual furniture families. It does not claim that every proposed prop family or district composition has been completed.

The quality threshold stays open until the rendered streets are convincing at gameplay scale. Completion must distinguish the source prototype, verified construction behavior and remaining art/performance work. Neither a larger prop inventory nor a successful build establishes the requested visual standard.

## 9. Bounded implementation build

The requested implementation endpoint is one integrated street-detail build, saved to the existing review branch. This pass implements the following source changes and stops there; it does not expand into engine work, frame-rate investigation or another inventory phase.

- **Contextual furniture:** `street-context.ts` adds four deterministic families to actual existing objects. Café chairs acquire paired drag traces, occasional draped cardigans and folded napkins. Planters receive supported drip lines, emitters and nursery labels, with sparse soil deposits beside the vessel. Bicycles receive a closed U-lock, a repair band, contact wear and occasional chain-oil traces. Market crates receive tied flattened packing in the open notch between crates, local handling marks and an occasional splinter. Some sites remain clear.
- **Construction:** existing curb stones have a gently battered street face, with the rear edge still meeting the pavement after profile packing. Three fitted tactile tiles replace each generic pad and its oversized ribs, with physical joints, restrained color variation and a dedicated warning-dome finish.
- **Materials:** actual junctions receive restrained turning and braking wear. Sidewalks have subtly polished walking strips and quieter edge deposits, with corner landings excluded. Tactile tiles have a 15 cm local lattice, worn heads and a nonmetal mineral response. These finishes continue through the existing weather and lighting treatment.

Raised furniture additions fit inside the existing rotated furniture footprint. Ground traces use the actual `.07` court surface and reject nearby obstacles, driveways and rails; pavement wear is omitted on lawn receivers. Planter equipment rests on the existing soil bed and clothing meets the existing chair back. The implementation reuses the city's existing materials, geometry batches and disposal path.

**Build and verification:** `npm run build` passed, including TypeScript, the production Vite build and `dist/low-water-source.tar.gz`. Nineteen existing tests passed across `city-world`, `street-network`, `render-street-details`, `render-climate` and `city-dressing-render`. No tests, checks, audits or CI were added or expanded. Source review covered the new furniture support, rotated footprints, tactile lattice and curb joins.

**Delivery boundary:** implementation and the production build are complete for this bounded pass. The review browser's previously observed WebGL 2 limitation still prevents production visual sign-off; this build is retained in PR #36 and has not been deployed to the public game. No frame-rate claim is made. Further art work is outside this build's endpoint.
