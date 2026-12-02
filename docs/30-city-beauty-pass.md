# 28 — City beauty pass

This pass makes Vesper Bay feel occupied at the existing overhead game scale. It preserves the six districts' architecture and lighting while giving their open spaces, facades and roofs smaller signs of daily use. The comparison baseline is [`ba1e311`](https://github.com/dovvnloading/grand-theft-voxel/commit/ba1e3110549bf4c992ad4cf2f238baa079fc70b1).

## What changed

**479 furnishings across 71 ordinary blocks** form complete, district-specific groups. Low Ward has shared seating, noticeboards, market crates and cafe tables; Crown Hill has planted seating and parasols; the working districts have timber racks, cable spools and service bins; Blackglass has cafe pockets. Models include cups, folded papers, slatted seats, bicycle rims and baskets, crate contents and workbench vises. A block cannot repeat the same cluster composition.

| District | Furnishings |
| --- | ---: |
| Breakwater | 93 |
| Low Ward | 145 |
| Switchyard | 76 |
| Municipal Core | 77 |
| Crown Hill | 72 |
| Blackglass | 31 |

**5,057 building-detail primitives** attach to actual generated walls and exposed flat roofs. The vocabulary includes individual curtains, balcony planting, shutters, industrial extractors and conduit, civic banners, rooftop condensers and drying laundry. A second pass added 27 more readable rooftop terraces: 17 timber decks in Low Ward and 10 paved terraces on Crown Hill, with planted borders and verified supports.

**Six opening addresses have bespoke additions:** Rook & Venn's recovery jib, Bell Auto's compressor and extraction pipe, Mercer's kitchen extraction and faded awning hems, Harbor Master's rescue ring and anemometer, Saint Electric's stepped lightning blade, and two occupied North Hotel balconies. These add 72 primitives and leave campaign ground clear.

**Eight original neighborhood print designs** share one 1024 × 1024 canvas atlas, one material and spatially culled instance groups. They refer to the local market, ferry, gardens, union, music and fictional radio culture. The artwork uses local code and system fonts, with no downloaded art or fonts.

**Paving now reads at human scale.** The old 5.8 × 4.2 metre paving grid becomes staggered 1.64 × 1.12 metre slabs with quieter seams and broad surface wear. Sidewalk courses are also smaller. Flush service channels, inspection lids, workshop markings and sparse chalk games add detail without obstacles.

## Actual critique and correction passes

1. **Baseline inspection:** the buildings and lighting already carried the city, but broad empty courts and oversized slab joints made many blocks read like architectural displays. This led to occupied edges and finer paving.
2. **First live render:** browser compilation caught a reserved GLSL identifier in the paving shader that TypeScript could not catch. It was corrected before visual acceptance. Fresh-tab checks of the final build report no browser errors.
3. **Composition review:** the first 324 furnishings were too sparse in generous courts. Thirteen new industrial objects also touched the visible sleeper belts. Complete seating, cafe and work groups increased the total to 494, and new dressing now reserves the full rail bed plus clearance. The older authored dumpster and pallet placements remain visible on parts of the rail strips; the new clearance guarantee applies to this pass's furnishings.
4. **Roof and landmark review:** larger supported terrace patches improve overhead legibility, while bespoke opening details establish individual uses without covering signs. Regression checks cover roof and facade lettering, head clearance, pitched roofs and occupied roof surfaces.
5. **Final survey:** inspected all six districts across clear, rain, fog and snow samples; checked detail and driving framing, High and Performance modes, and live traffic. An independent review of five captured views found no new blocking visual regression. The screenshots below are actual production-renderer frames.

## Matched before / after

Both Low Ward frames use seed 1998, time 43 seconds, clear autumn weather, High quality, 1920 × 855 output, focus (−280, −265), and Detail zoom. The review scene is isolated from player saves.

| Before | After |
| --- | --- |
| ![Original Low Ward shared court](showcase/city-beauty/low-ward-before.jpg) | ![Furnished Low Ward shared court with finer paving](showcase/city-beauty/low-ward-after.jpg) |

| Rendering measure | Baseline | Beauty pass |
| --- | ---: | ---: |
| Whole-city box instances | 47,688 | 63,208 |
| Whole-city geometry batches | 239 | 239 |
| Shared box materials | 4 | 4 |
| Sign textures | 83 | 83 |
| Draw calls in matched view | 106 | 107 |
| Triangles in matched view | 172,385 | 237,641 |
| GPU geometries after fresh load | 65 | 66 |
| Textures after fresh load | 34 | 35 |

The additional triangle work is real; unchanged batching does not make it free. GPU resource counts rise on first visits to other districts because city chunks and vehicle meshes are uploaded and cached. This browser session supports visual and functional checks, not a target-device frame-rate certification. Mobile and representative GPU performance remain release checks.

## Additional captured views

| View | Evidence |
| --- | --- |
| Blackglass cafe pocket, clear, High | [Tables, cups, planting and existing market canopy](showcase/city-beauty/blackglass-cafe-after.jpg) |
| Rook & Venn, clear, High | [Recovery jib, readable signs and open approach](showcase/city-beauty/rook-venn-after.jpg) |
| Switchyard, clear, High | [New furniture clears the rail beds](showcase/city-beauty/switchyard-after.jpg) |
| Crown Hill, snow, High | [Seasonal furniture and paving response](showcase/city-beauty/crown-snow.jpg) |
| Municipal Core, fog, High | [Civic seating and fog readability](showcase/city-beauty/municipal-fog.jpg) |
| Blackglass, rain, Performance, driving framing | [Road and silhouette readability](showcase/city-beauty/blackglass-rain-performance.jpg) |

## Gameplay and geometry constraints

Furniture is generated before the world is frozen and shares visible footprints with the existing collision and navigation system. Placements are deterministic when block and obstacle order changes. Complete clusters are rejected when they do not fit; there is no fallback scatter.

- Street centerlines retain an eleven-metre reservation on either side, covering the carriageway, sidewalks and parking space.
- Both continuous six-metre block cross lanes remain open.
- Authored solids retain two metres of clearance; reclaimed courts and Switchyard sleeper beds retain at least 0.9 metres.
- The original campaign rectangle, landmark forecourts and Bell's test circuit receive no new ground furniture.
- Vehicle spawns, service points, finds, supplies and authored mission approaches remain protected.
- Under-head-height model geometry fits its collider. Only parasol canopies project beyond their footprint, above head height.
- Rooftop terraces remain at least 0.20 metres inside supporting slabs and 0.14 metres clear of higher geometry. Facade projections start above head height.

## Reproduce the review

Run `npm ci` and `npm run dev`, then open:

```text
/tools/city-review.html?scene=low-ward&weather=clear&quality=high&camera=detail&x=-280&z=-265
```

The bench offers thirteen viewpoints, manual coordinates, clear/rain/snow/fog, High/Performance quality, parked/driving/detail/survey framing, reduced effects, traffic playback and rendering statistics. It uses the production `GameRenderer` and an isolated seeded game state. It does not load or save player progress and is excluded from the normal production entry.

Choosing a scene pauses traffic. **Reset scene** reloads the current view and resets renderer animation history and uploaded-resource counts. Use it before exact comparisons. Statistics update after the new frame is drawn. View settings and the reduced-effects option persist in the URL.

Useful close views are the Low Ward court above, the Blackglass cafe at (450, −419), and Rook & Venn at (−44, 15). The private comparison site provides current and frozen-baseline versions with the same controls and corresponding source archives.

## Verification and limits

The final changes pass TypeScript, all **365 automated tests**, and the production build. Added checks cover placement stability and clearance, unchanged default vehicle spawns, furniture footprint agreement, atlas/material budgets, landmark signs and roof support. The existing input-driven campaign, vehicle, navigation, persistence and city geometry-budget tests remain part of the suite. Vite still reports its large-chunk advisory; the build succeeds and packages the corresponding source archive.

The result is a substantial environmental detail pass within the project's voxel language. The final critique still identifies large clean paved expanses, regular furniture alignment and a lack of people actively using the new seating. Broader AAA production goals—richer ambient activity, bespoke prop interactions and certification on representative devices—remain further work. This pass adds the environmental art and the tools to judge it repeatably.

## Integration with the city refinement

This pass was written against the city before the [city refinement](28-city-refinement-qa.md), which connected the Switchyard railway across 17 road crossings and opened the kerb at every paved service lane. As first placed, 24 of the 494 furnishings stood inside a paved lane (lanes are offset from the block centre by up to 8 m, so the centre-path rule did not cover them) and 4 sat on the connected railway.

Furniture placement now uses the shared geometry instead of its own copy:

- `blockLanes` in `game/urban-plan.ts` is the single list of service lanes. `createCity` paves it, the kerb openings in `game/street-plan.ts` match it (a test checks every opening against it), and furnishings keep 0.9 m clear of it.
- The railway clearance uses `railwayAt` from `game/rail-network.ts`, the same right of way the track, kerbs and lamps use, rather than the former rectangle around the disused rail bed.
- Kerb openings ignore street furniture, so furniture can never decide whether a lane opens.

The result is **479 furnishings across all 71 blocks**, none in a lane, lane mouth or the rail corridor. Screenshots above predate this adjustment; the composition is otherwise unchanged.

