# City continuity and visual refinement QA

## Scope

This pass repairs the connections between streets, sidewalks, industrial rail, building entrances and the waterfront, then adds detail that follows those structures. It starts from commit `ba1e3110549bf4c992ad4cf2f238baa079fc70b1`.

The existing city retains its six districts, 144 blocks, 20 landmarks, mission locations, seeded addresses, save schema and voxel art direction. This does not add a moving train system or change vehicle handling.

## Findings and changes

| Finding | Change | Regression protection |
| --- | --- | --- |
| Short decorative rails stopped at each block edge and never crossed the roads. | Three continuous sidings join a curved eastern spine. Seventeen crossings have embedded panels, rail heads, flangeways, approach markings and supported warning posts. Five visible terminal buffers have matching collision. | Actual rendered rail coverage is sampled across all 17 carriageways and sidewalks; routes remain drivable. |
| Extending the old tracks would intersect warehouses and cargo. | A shared right of way adjusts 45 generated Switchyard footprints and moves loose yard stock; existing obstacle IDs remain stable. The original mission rectangle is preserved. | Rail clearance samples every route; city routes and traffic audits use the revised collision world. |
| Track decks sat above the vehicle wheel-contact surface. | Rail heads are 0.080 m and crossing panels 0.068 m in traffic lanes, against asphalt at 0.053 m. Half-metre shoulder sections return to yard height in steps of at most 9.6 mm. | Tests check panel elevation, both rails, every shoulder section and unobstructed zebra landings. |
| Gutters ran through intersections; crossing road slabs overlapped at different heights. | Asphalt uses a common elevation and one owner at each junction. Gutters stop at cross streets and access openings. | Coverage checks require exactly one asphalt slab at sampled junction and boundary points. |
| Sidewalks ended before corners, and tall curbs crossed driveways and zebra approaches. | Connected pavement reaches the city limits. Lowered corner landings, gentle transitions, tactile strips and 161 planned access openings connect authored gates and generated alleys. Rail approach paving meets the crossing panels. | Corner, boundary, entrance and rail-side walking continuity checks; generated openings must lead into clear space. |
| Existing lamps and small street props occupied some of the new driveway openings. | Affected lamps move along the same sidewalk with their light pools. Bins, bollards and cabinets keep clear of access corridors. | The production city test inspects actual lamp bases and small furniture instances against the access plan. |
| Small drains sat in the middle of junctions. | Opposed gutter inlets and sparse eight-sided utility covers sit within the asphalt, with shallow collars and inset ironwork. | Geometry stays below 0.09 m and outside rail crossings and driveways. |
| Large shop openings read as oversized door leaves; entrance trim obscured doorways. | Human-scale doors, handles, kickplates, divided sidelights and transoms establish scale. Named garages gain shutter guides and thresholds; Mercer has an unobstructed central entrance; club trim clears the door head. | Entrance geometry tests and the matched geometry views. |
| Roof edges and chimneys lacked convincing terminations. | Gutters, downpipes, narrow coping, loading-bay fittings and dark chimney flues complete the existing architectural forms. | Existing roof-profile, frontage orientation, physical footprint and unique-address tests. |
| The quay and freighter had sparse fittings and floating container bases. | Pier transition plates, cleats, board fasteners, fenders, escape ladders and tide gauges join the existing structures. The ship gains rails, deck bollards, navigation lamps and mast fittings; containers meet the deck. | Matched harbor and freighter geometry inspection; additions remain outside the playable quay boundary. |
| District labels lacked small street-level wayfinding. | Twelve enamel blades attach to existing lamp columns, sharing six new label textures. | Signs must have physical supports and lettering in front of their backing. |

## Evidence and reproducibility

The [matched review gallery](showcase/city-refinement/index.html) contains nine before/after views. The images reconstruct the real `createCity` instance transforms and normalized roof/plan profiles. They use a deterministic CPU depth buffer and simple geometric shadows. Every image is visibly labelled **OFFLINE GEOMETRY REVIEW**.

These are geometry evidence. They omit production WebGL shaders, procedural surface textures, sign artwork, shader water, weather, transparent light pools, vehicles, pedestrians and gameplay. They cannot establish browser frame rates or final lighting quality.

The nine fixed locations cover the rail crossing, Switchyard, Rook & Venn driveway, harbor access, Blackglass, Low Ward, Crown Hill, Municipal Core and freighter. Both versions use the same camera and light. Metadata records source content and renderer SHA-256 digests as well as the source commit, resource counts, selected triangles and omitted meshes.

```bash
npm run city:review -- --output artifacts/city-review
node --import tsx scripts/render-city-review.mjs --source /path/to/baseline --output artifacts/city-before --label Before
```

Alternate checkouts need their dependencies available. `--scene rail-crossing` renders one crop.

### Actual WebGL acceptance

The existing `npm run arsenal:qa` Chromium job also calls `captureCityReview`. Its development-only fixture uses `GameRenderer` and the production city, shaders, signs, climate, water and actors. Nine fixed views exercise both graphics presets, including high-quality rail and harbor views and rainy Blackglass. The fixture records browser/shader errors, framebuffer variation and rendering resource metrics. It writes images and a report beneath `artifacts/arsenal-qa/city/`, inside the existing CI evidence artifact.

The browser supplied in the editing environment could not create a WebGL context, and its managed local preview relay was unavailable. The offline renders and Node tests do not replace this browser acceptance gate. The report distinguishes locally completed verification from CI results.

## Verification

| Check | Result |
| --- | --- |
| Complete Node regression suite | **371 / 371 passed**, no skips or failures. |
| Production build | **Passed**, including TypeScript and corresponding-source packaging. Vite retains its informational large-chunk warning. |
| Vehicle model audit | **177 / 177 models**, 531 wall-impact cases, 1,416 entry/exit pairs and 1,152 reserved placement cases passed. |
| Seeded traffic soak | **6 seeds**, 64,800 simulation ticks and 183,960 body samples passed, with deterministic replay matching. |
| Rail geometry | All 17 road/footway crossings and all 72 curved-track joints covered; buffers face the approaching track. |
| Street geometry | Connected corners and map edges, shared road elevations, access clearance, and ramps checked after the same Int8 profile packing used by production. |
| Visual evidence | **18 images:** nine baseline/refined pairs, with source digests and matching camera/light settings. |
| Static integration checks | `git diff --check` and both new/updated JavaScript runner syntax checks passed. |
| Local WebGL execution | **Blocked by environment:** the available browser could not create a graphics context; managed preview relay unavailable. |
| GitHub Chromium acceptance | Added to the existing PR gate. Check the PR's current Actions result and `arsenal-browser-evidence` artifact for the actual execution status. |

### Rendering resource comparison

| City resource | Before | Refined | Interpretation |
| --- | ---: | ---: | --- |
| Geometry batches | 239 | 239 | Existing bound of 240 retained. |
| Shared box materials | 4 | 4 | The detail pass stays in the existing material system. |
| Box instances | 47,688 | 78,532 | More geometry for connected streets, rail and architectural fittings. |
| Sign textures | 83 | 89 | Six shared district labels; existing bound of 96 retained. |
| Light pools | 603 | 603 | Existing lighting population retained, with four columns moved clear of entrances. |
| Collision footprints | 570 | 575 | Five physical terminal buffers; road crossings remain traversable. |

The additional instances increase geometric work even though batch and material counts are unchanged. Frustum-culling tests remain within the existing per-view limit. These measurements do **not** establish unchanged FPS or a hardware performance improvement.

### Review findings resolved before handoff

The integrated review found and fixed missing sidewalk approach strips beside crossing panels, street furniture inside new driveways, and small gaps on the outside of curved rail joins. A test reconstruction briefly used the wrong scale for roof-profile offsets; the final test and geometry use the production Int8 encoding, normalized decode and shader transform, and verify the actual ramp seams. All reported final counts and images come from the corrected source.

The new development fixtures and offline reviewer are excluded from the shipped game entry. The refinement does not alter controls, combat, mission scripting, save formats or the established vehicle tuning.
