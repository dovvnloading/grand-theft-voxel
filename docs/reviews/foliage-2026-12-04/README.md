# Foliage overhaul — live QA, 4 December 2026

## Release

The implementation is merged in [PR #77](https://github.com/dovvnloading/grand-theft-voxel/pull/77), main commit `85dd09b1619fbb961ef7c5b32440d42932d0c6e4`. The [Publish the game workflow](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47428368762) completed successfully.

Public game: https://dovvnloading.github.io/grand-theft-voxel/

The live visual review used the connected Chrome browser, a 1913 × 854 viewport, ordinary keyboard movement, and the normal gameplay camera scale. Both Performance and High graphics were exercised. The images below are actual gameplay captures inspected before saving, with no image generation or retouching.

## What changed

### City trees

All 39 authored city tree sites now use connected procedural specimens: 18 maples, 14 cherries and seven spruces, with three deterministic variants per species.

The former solid canopy blocks have been replaced by tapered trunks, root flares, scaffold limbs, secondary branches, fine twigs and folded leaf shoots. The canopy has gaps and depth, individual leaf edges, and variation in shape and lighting. Maples, cherries and spruces have different branching and crown structures. Cherry blossoms are separate geometry that appears in spring; the summer canopy remains green.

Trunk positions and collision footprints remain authored. Crowns are shortened toward nearby building footprints, in world axes, with ground-level roots and lower trunks preserved. A review correction made this clearance start low enough for spruce branches. The same crown deformation, gusts, flutter and leaf removal are applied in visible, depth and distance passes. Normals account for crown compression. Winter removes deciduous foliage while retaining the connected wood; spruces keep their needles. Wetness and snow respond to the existing weather system.

The city uses one shared leaf atlas, nine shared specimen buffers and 80 m spatial batches. Wind margins are included in culling bounds, and the existing disposal path now also releases tree distance materials.

### County vegetation

Oak, pine, willow, apple and hedges have been rebuilt with four specimens per species, connected roots and branching, species-specific crowns, attached fruit and separate blossom. The base county catalog contains 1,381 plants, before the additional plants inserted during scene construction.

County trees use a shared atlas and 96 m spatial batches. Seasonal state, wind and reduced motion are connected to the existing scene updates. A paused-time seasonal update defect found in code review was corrected.

County geometry and integration received source and shader review. The normal-play county access gate was not completed during this live city review, so these screenshots do not constitute a live visual sign-off of every county habitat.

### Planted ground and street details

Street troughs, court gardens and public-square planting now use recessed earth, proper perimeter edges, mulch, woody shrubs, bowed sedge leaves and individual stemmed flowers. Tree pits include split grates with a real trunk opening, stone borders and recessed soil. Public-square hedges keep a clipped core with irregular foliage edges. Flower heads reduce in winter while their stems remain.

These details reuse the existing instanced city materials. Shared draws do not make the additional triangles free; performance still needs to be measured.

## Code validation

- Local TypeScript compilation passed.
- The existing [PR TypeScript workflow](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47428114439) passed.
- Existing `render-climate`, `city-world` and `city-dressing-render` suites: **9/9 passed**.
- Existing `city-dressing` suite: **5/6 passed**. Its assertion that the prop count lies between 400 and 550 also failed on the untouched starting commit `39086ed`. Layout data and test expectations were not altered to hide that result.
- Diff whitespace checks passed.
- Independent code review covered geometry winding, connected branches, color/depth/distance parity, pruning, lighting normals, culling and disposal.
- No tests, assertions, audits or CI jobs were added or expanded.
- The implementation integrated concurrent main changes to roofs/storefronts and gameplay/weather.

## Live visual observations

| Site and setting | Observed result |
| --- | --- |
| Crown Hill spruce at (145, −626) | Its trunk is outside the building footprint. The rear crown is shortened toward the facade. The tall building hides much of the tree from a more distant camera position; this is roof projection, not a trunk embedded in the building. |
| Municipal maple at (142, −493), summer | Green, irregular layered leaf masses; visible connected wood and planted base; no obvious detached foliage, rectangular card edges or facade penetration. |
| Same maple, autumn | Amber foliage, the same connected crown, and seasonal litter around the planting. |
| Same maple, winter snow | Deciduous leaves disappear cleanly, leaving the connected branch scaffold and grounded pit. |
| Municipal cherry at (142, −413), spring | Distinct pink blossoms coexist with green leaves and readable branches. |
| Same cherry, summer | Blossoms disappear; the canopy is green. |
| Same cherry, winter snow | Both blossoms and deciduous foliage disappear, retaining the branch structure. |
| Municipal spruce at (62, −413), spring/summer | A compact evergreen silhouette with layered branch whorls, distinct from the broadleaf trees. |
| Same spruce, winter snow | Needles remain, and snow collects on the upward-facing parts of the branch layers. |

No console errors were captured after loading the published build or during the High-quality and seasonal checks. An independent inspection of the maple images found no blocking silhouette, planting-contact or seasonal-removal defect.

The maple has deliberately visible internal gaps. Dark canopy pockets and very fine winter branches could receive further artistic tuning, but the reviewed images do not justify indiscriminately thickening or filling every crown.

### Maple: summer, autumn and winter

![Summer maple with full lighting](summer-maple.jpg)

![Autumn maple and seasonal litter](autumn-maple.jpg)

![Winter maple with its connected bare branches](winter-maple.jpg)

### Cherry and spruce: distinct seasonal behavior

The spruce is on the left; the cherry is on the right.

![Spring cherry blossoms and evergreen spruce](spring-cherry-spruce.jpg)

![Summer cherry without blossoms and evergreen spruce](summer-cherry-spruce.jpg)

![Winter spruce retaining needles and snow, with bare cherry branches](winter-cherry-spruce.jpg)

## Performance observation

The first existing in-game Performance capture followed an ordinary westbound approach through Blackglass, with little full-sized foliage visible. It used Performance graphics, render scale 0.75, Clear summer weather, and the same 1913 × 854 viewport.

A second capture held the Municipal Core view with the cherry and spruce visible, using High graphics at render scale 1.00. This was a stationary tree-scene sample, not a controlled comparison with the moving Blackglass route.

| Measurement | Blackglass approach, Performance | Municipal tree scene, High |
| --- | ---: | ---: |
| Active sample duration | 60.4 s | 60.4 s |
| Average delivery | 2.4 FPS | 3.0 FPS |
| Median frame interval | 533.3 ms | 516.7 ms |
| 95th / 99th percentile interval | 533.4 / 550.0 ms | 533.4 / 550.1 ms |
| Mean / 95th percentile game frame work | 35.7 / 48.3 ms | 29.7 / 40.7 ms |
| Visible / focused frames | 144 / 144, of 144 | 181 / 181, of 181 |
| Frames above 33.3 / 50 ms | 123 / 116 | 135 / 117 |
| Simulation time not advanced | 48,133 ms | 47,166.3 ms |
| Draw calls: start / end / peak | 37 / 34 / 52 | 202 / 184 / 212 |
| Triangles: start / end / peak | 488,816 / 647,362 / 658,366 | 1,225,797 / 1,230,571 / 1,270,893 |
| Geometries: start / end / peak | 302 / 320 / 320 | 526 / 534 / 534 |
| Textures: start / end / peak | 70 / 74 / 74 | 119 / 122 / 122 |

**Both are failing playability measurements.** They do not establish whether the long interval comes from GPU execution, presentation, browser scheduling or a combination. Game frame work excludes asynchronous GPU execution and presentation.

The same slow-frame pattern predates this work. [The weapon-store review](../../43-weapon-store-qa.md) records 1.0–1.4 FPS samples and a separate 59.9 FPS sample. [The animal-ecosystem review](../../animal-ecosystem.md) records 59.9 FPS at this exact viewport, Performance preset and 0.75 scale. Those earlier results establish an intermittent existing problem; they do not prove the cause or certify this release.

The main loop advances at most 100 ms of simulation per callback. The 533 ms callback intervals therefore also explain the slow apparent walking speed during this review. Source inspection found no intentional half-second application throttle. City tree geometry is generated once and spatially culled, and Performance mode disables tree shadow passes. The richer sidewalk planting does add local geometry, so a draw-call count alone cannot rule out its rendering cost.

## Scope of sign-off

The original Performance graphics, Automatic season and Rain forecast preferences were restored. The normal campaign was left paused in Municipal Core; no new-game reset was used.

The code gates and representative live city-tree visual checks are complete. The images cover all three city species and the relevant summer, autumn, spring-blossom and winter behaviors; they do not cover every specimen variant, every site, or live county habitats. Performance is reported separately from visual correctness and is not certified by this review.
