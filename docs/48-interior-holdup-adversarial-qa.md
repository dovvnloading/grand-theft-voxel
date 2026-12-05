# Interior and hold-up adversarial QA

## Scope

This follow-up reviews the interior and hold-up release against `a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8`, including its concurrent helicopter and puddle-audio changes. It covers counter reach, police dispatch, payout/persistence boundaries, input ownership, HUD layout, retail weather, fixture grounding/orientation, and the existing regression suites. The source/geometry inventory of all 34 authored interiors remains in [the initial review](47-interior-quality-and-holdups.md).

During release preparation, `main` advanced to `be5b6d8750e0ff4f981cbcf8adcadd10c80b8403`, introducing the animal ecosystem. That work was merged intact, including its simulation, save, injury, audio and renderer hooks. The regression timings below describe the preceding QA revision; the complete integrated rerun and deployed-browser observations are recorded in [PR #44](https://github.com/dovvnloading/grand-theft-voxel/pull/44).

The subsequent `ac2688f` wildlife-guide/damage-cooldown follow-up was also integrated. Its intentional Wildlife page is included in the existing handbook fixture, which now describes all seven pages.

The later `d90ce19` restaurant/body-condition release was integrated with its two additional public rooms, bringing the authored interior inventory to 36. Focused source review of that integration found two further corrections: Recover must not acknowledge nutrition that has not been stored, and the Dispatch Canteen counter must face its customer aisle. The existing pause-action fixture now includes the intentional restaurant directory. The final combined regression and deployed observations are recorded in PR #44; the earlier timings below retain their original revision scope.

Canal Kitchen, Lantern Noodle Bar and the staffed Dispatch Canteen now join the same hold-up registry, bringing it from 22 to 25 tills. Their authored takes are $85, $105 and $75 respectively. The canteen uses Jo Bell's food-service counter, separate from the freight dispatch desk. All seven restaurant menus retain the same active/pending hold-up service suspension.

The visible review browser successfully rendered the public game during this pass. Night Market Brass & Iron and Blue Hour Arcade & Records were inspected at gameplay zoom. This supersedes the earlier browser-access limitation for those visits; it does not turn the source review of every other room into a completed rendered walkthrough.

## Confirmed product defects and corrections

| Area | Reproduction / consequence | Correction |
| --- | --- | --- |
| Clothing police response | All three clothing tills reported an indoor point that police vehicles could not route to. The alert timer stayed at 3.25 seconds with no dispatched patrols, including after the player left the store. | Use the authored storefront entrance as the report position. Actual patrols now dispatch; arrest, forfeiture and normal escape remain governed by the existing pursuit system. |
| Existing clothing receipts | A saved report from the earlier release retained the unreachable indoor address. | Accept the exact legacy till address and normalize it to that store's entrance during load. Arbitrary offset addresses remain invalid. |
| Brass & Iron counter reach | Standing directly in front of the clerk or register could show the shop prompt but no hold-up prompt. | Measure reach along the staffed customer edge, retaining the existing reach limit and collision/line clearance. Staff-side and out-of-range approaches remain blocked. |
| Integrated restaurant coverage | Three new staffed cash counters were missing from the hold-up registry. | Register the actual customer points and named staff, using the existing reporting, payout, persistence and recovery rules. |
| Hold-button input | A secondary mouse button could start a demand. Focused Space/Enter lacked held-button behavior, and Enter could also reach the separate dialogue-skip handler. | Accept enabled primary pointer presses; explicitly track and release focused Space/Enter holds and own their key event. Blur, focus loss and menu transitions clear the gesture. |
| Save failure on quit | A failed required save was ignored by Quit. Mission-only progress could also leave every inventory revision unchanged, hiding a failed write from the quit/retry guards. | Track failed checkpoint writes explicitly, retry after five seconds, and keep the live session paused when Quit cannot persist it. Clear the pending write only after storage succeeds or an existing save is loaded. |
| Integrated animal recovery | Manual Recover acknowledged the current animal revision without writing it. Reload could discard animal damage or restore a bite that recovery had cleared. | Acknowledge that revision only when loading a save or after a successful write. Recovery retains dirty state and the normal retry/quit protection. |
| Integrated nutrition recovery | Recover preserved played nutrition but acknowledged it without writing, allowing digestion, exercise and meal cooldown progress to be lost on reload. | Acknowledge nutrition only when loading or after a successful write; keep the dirty-state save and retry guards active. |
| Interior healing receipts | Clinic treatment and diner healing captured restored health while retaining an animal wound. An immediate reload could resume bleeding after the player had paid for healing. | Clear the wound as part of the successful healing transaction, before checkpoint capture. Private rest already performed this step. |
| Arsenal transitions | Queued equipment could survive the input reset while opening/closing the arsenal. | Clear the pending equipment action with the other queued controls. |
| Narrow HUD layouts | Long counter names, at-risk amounts and a remapped command label could overflow the counter card. | Allow headings and controls to wrap, with shrinkable text and a stable 44-pixel minimum button target. |
| Fixture direction | Grand Palace concessions, the arcade's front counter/back stock and the newly integrated Dispatch Canteen register faced their staff/cutaway side. | Rotate their authored details by a half-turn while preserving their physical footprints. |
| Clothing stock grounding | East-cabinet shoes, bags and folded stock floated roughly 2.5–2.75 cm above their supports. | Anchor each item to the actual shelf top. |
| Integrated restaurant grounding | Cup saucers floated above their settings, and Canal Kitchen herb pots sat 15 mm above the shelf. | Lower the saucer base and herb-pot support heights to the authored surfaces. |
| Cash floor cue | A nearby till could advertise an amber ready cue while the player already had police heat. | Show the cue only when the normal wanted state is clear, in addition to the existing report/cooldown checks. |
| Rain/snow shelter | Visible rain crossed the exposed Night Market shop floor. Retail roofs were absent from the continuous city roof mask; county branches also lie beyond that baked grid. | Add the twelve authored retail roof footprints and camera-projected cutaway shelter to particle exposure. Use the same player-distance threshold as the shop cutaway. Preserve surrounding street precipitation and the existing particle budgets. |
| Street access | A generated apron at Vesper General advertised a driveable opening into the helipad's windsock and base. | Distinguish generated street furniture from fixed authored aviation fixtures when deciding whether an apron is clear. |

The weather change uses static uniform arrays and a bounded vertex loop. It does not create per-frame geometry or introduce a per-fragment shelter loop. The cutaway calculation follows the actual camera direction and clears its proximity flags on title screens.

## Gameplay and persistence rehearsal

Manual rehearsals used the existing simulation and input code; no test cases, assertions, automated audit scripts or CI gates were added.

- All 22 original tills were exercised for availability, short release, committed reporting, one-time payout and retained cooldowns. The three added restaurant counters receive the same focused transaction/report/recovery rehearsal; final results are recorded in PR #44.
- Every Brass & Iron branch accepted its original counter point, clerk-facing point and register-facing point. Staff-side, endpoint-overreach and far-aisle approaches remained unavailable.
- All three clothing stores dispatched actual patrols after a new report and after loading a legacy receipt. Normal pursuit clearance secured the authored take; arrest forfeited it. Storefront selection did not guarantee arrest for an idle player in every layout.
- Legacy and current clothing receipts restored to the same authored entrance. A position displaced by 0.5 m remained rejected.
- Q/context ownership, controller X, focus loss, release, disabled controls and shared helicopter/yard controls were reviewed. Focused HOLD UP Enter produced no dialogue skip; ordinary Enter retained its existing skip behavior.
- The quit action was rehearsed with a failed write, a successful write, a clean exit and a failure followed by a successful retry. Failed writes retained the live paused session.
- After integrating the animal system, real damage/recovery/save objects reproduced the unsaved animal acknowledgement issue. Exact-source main-loop rehearsals also reproduced mission-only write failure. The repaired paths retained pending state through Recover, pagehide and failed Quit; a restored store persisted the progress before returning to the title. The retry stayed throttled before five seconds and ran at the existing five-second boundary.
- Native repeated E keydowns produced one venue entry. Leaving required a release and fresh press; the browser's earlier quick entry/exit observation did not reproduce as a game input defect.

## Regression investigation

The first complete run executed 645 existing tests: 639 passed and six failed. Each failure was reproduced against the unchanged baseline before deciding what to modify.

| Initial failure | Finding and disposition |
| --- | --- |
| Street apron clearance | Actual source defect at the hospital windsock; corrected in the access generator. |
| City dressing count | The old `>400` expectation predates authored reservations. The city had 414 props before clothing stores; Vale & Row reserved six and Second Shift eight, leaving 400. Breakwater Air reserved five more, leaving 395. No surviving props changed. Rebaseline the existing count assertion to the exact authored 395; retain every clearance, uniqueness, variety and determinism check. |
| Handbook page count | The intentional Helicopters page made six pages. Correct the existing expected label list. |
| Pause action list | The intentional Open doors / Places action was missing from the expected list. Correct that fixture. |
| M06–M10 ordinary-controls drive | The helper braked for pedestrians but repeatedly accelerated into live traffic. Baseline and current failure coordinates and damage sequence matched. Repair the existing driver to use traffic lanes, brake before bends and select/revalidate low-speed paths around stationary vehicles. Retain route objectives, collision behavior, vehicle health and the completion deadline. |
| M11 gate traversal | The arm collider correctly disappeared. A passing resident delayed clearance to 1.2667 seconds; the test allowed exactly one second. Maintain the existing forward walk with a bounded two-second window, preserving the clearance and truck-body assertions. |

These are repairs to existing fixtures/drivers. No new cases, assertions, suites, CI jobs or triggers are introduced, and no runtime damage, traffic or collision behavior is weakened to obtain a passing result.

## Verification and release boundary

The complete integrated run, including the concurrent animal ecosystem, passed **645/645 tests with zero failures, cancellations or skipped cases** in 532.27 seconds. The final clinic-transaction correction and browser entry-point save guards additionally received direct, targeted manual rehearsals; their details and deployed observations are recorded in the pull request.

Before the animal-system integration, the complete follow-up run executed 645 cases in 575.17 seconds: 643 passed, with only the two campaign-driver routes still failing. After the isolated driver repair, the full existing `people-like-us.test.ts` suite passed all three cases in 191.75 seconds, including both complete M06–M10 routes. That file is the only importer of the repaired helper. Taken together, the complete run and final targeted rerun account for all **645 existing cases passing** on that reviewed revision; this is not presented as a single all-green invocation. No cases were skipped or removed.

The existing input/menu suites passed 24/24, city dressing/street network passed 13/13, and the complete M11 retaliation suite passed 16/16. The local blocked-state maneuver was also replayed with its retained route: the truck completed the receiving-door handoff in 88 ordinary-control frames without changing gameplay collision or damage.

TypeScript and the local production application bundle passed. The local bundle omits copying public assets because of workspace disk capacity; it is not a deployment artifact. The unchanged GitHub Pages workflow must perform the complete standard build, source packaging and public deployment.

Final regression and public-release observations are recorded with the pull request. A passing suite establishes the checked behavior, not a universal zero-defect or AAA graphics certification. Rendered coverage must remain explicit, particularly for other rooms, other devices and weather/camera combinations not visited during this pass.

## Deployed review — December 4, 2026

PR #44 merged as `d55eeba644985c29ff3bb012dc2ca30eadd096f7`. The complete standard production build, source archive and Pages deployment succeeded in [run 47425212922](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47425212922). The visible public browser loaded its matching `index-k3u8WJFR.js` and `index-D35M9Zrf.css` assets.

The final complete regression with the animal/restaurant integration passed **645/645**, with no failures or skipped cases, in **508.66 seconds**. The subsequent exterior roof integration passed all **32 affected existing rendering cases**. The final three restaurant till entries and two support-height adjustments received their focused manual and geometry rehearsals. All **25 tills** and all **seven restaurant healing transactions** passed their stated checks.

### Observed graphics and controls

- Night Market Brass & Iron: rain remains visible on the surrounding streets while the exposed retail floor stays sheltered. Standing directly on the customer side of the clerk exposes the $220 hold-up prompt.
- Focused Space and Enter taps release without a payout, police report or unintended dodge. Cash remained $54 and wanted level remained zero during these browser checks.
- The hold-up card remains readable at 601 × 800 and 390 × 844. Its measured content width does not overflow; both layouts retain a 44-pixel-high hold button. Viewport changes require a settled rendered frame before judging the layout.
- Blue Hour Arcade & Records: the entrance, customer aisle, counter approach, rotated fixtures and $135 hold-up prompt were inspected in the running room. Both Performance and High settings rendered the room successfully.
- The console contained no captured errors or warnings after the retail and High-quality room checks.
- Compact review exposed an older locker-card caption/ammunition overlap. [PR #78](https://github.com/dovvnloading/grand-theft-voxel/pull/78) separates those labels into distinct grid rows while retaining the weapon image and full name.
- PR #78 merged as `078e1bc` and its complete [production build and deployment](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47430764933) succeeded. The public browser loaded `index-DLmNqdG4.js` and `index-Bc413YH8.css`. With Mercer P9 equipped, the settled 601px and 390px locker layouts showed distinct caption, ammunition and weapon-name rows with no horizontal overflow. At 390px the caption ended at y=625.625, the ammunition began at y=627.625, and the weapon name began at y=639.625. The temporary viewport was reset and the session paused.
- Opening the weapon locker during that final check exposed two Three.js environment-blur warnings. The weapon preview requested 22 samples from a 20-sample kernel. Its scene blur is now 0.04 radians, matching the other two product studios and requiring exactly 20 samples at the unchanged 256px environment resolution. This corrects the clipped blur rather than suppressing console output. The source, typecheck, deployment and live-preview verification are recorded with its follow-up pull request.
- [PR #94](https://github.com/dovvnloading/grand-theft-voxel/pull/94) shipped that preview correction as `e8d8d75`; its [TypeScript check](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47432230394) and complete [production build/deployment](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47432316803) passed. The public model rendered and rotated correctly, with no runtime errors or remaining `sigmaRadians` warnings.
- That fresh startup exposed a separate ANGLE shader-compiler warning about implicit texture gradients in loops. The city sun-shadow filter sampled its non-mipmapped depth texture inside blocker/filter loops with data-dependent exits. Those reads now select mip zero explicitly, preserving the existing depth comparison (including reverse-depth behavior), blocker/filter sample counts, contact bias and shadow softness. This removes the need for undefined implicit derivatives in that path. The follow-up records its public shader compilation and visual result; console warnings are not disabled or filtered out by the game.
- The same source review found implicit scene-depth/color reads after per-pixel ray exits in wet-street reflections, plus depth reads behind horizon-occlusion edge branches. These non-mipmapped render targets now use explicit mip zero in those paths as well. The ray steps, hit refinement, reflection blur weights, horizon quadrature and render-target sizes are unchanged.

These are actual public-build captures at normal gameplay zoom:

![Night Market retail floor sheltered from surrounding rain, with the clerk-facing hold-up prompt](interior-qa-retail.jpg)

![Blue Hour Arcade counter and room in High graphics with the ready hold-up prompt](interior-qa-arcade.jpg)

### Performance validation remains open

The existing in-game Performance capture exposed poor frame delivery in this review browser. No instrumentation or new checks were added. Each capture ran for approximately 60 active seconds, with every sampled frame reported visible and focused and no pauses.

| Scenario | Viewport | Average FPS | Median frame interval | Mean measured game work |
| --- | --- | ---: | ---: | ---: |
| Outdoor Rain, held movement | 1913 × 854 | 2.0 | 533.3 ms | 39.6 ms |
| Outdoor Rain, passive | 1913 × 854 | 1.9 | 533.3 ms | 39.0 ms |
| Outdoor Clear, passive | 1913 × 854 | 1.9 | 533.3 ms | 38.2 ms |
| Retail Rain, compact viewport | 390 × 844 | 1.9 | 533.3 ms | 38.4 ms |
| Arcade interior, passive | 1913 × 854 | 2.0 | 533.3 ms | 1.6 ms |

The arcade sample draws 19,396 triangles in 11 calls, with stable geometry/texture counts and a 2.0 ms 95th-percentile measured game-work time. Clear weather removes the new rain/snow shader loop from rendering entirely. Reducing viewport pixels by about five times and switching to the much simpler room did not remove the persistent frame cadence.

Source review found no 500/533 ms application render throttle. The measured game-work interval includes simulation, events, saving, audio, rendering submission and UI updates. The 500 ms condition in the capture code updates only its progress label. These observations weigh against the new retail shader or normal scene pixel cost as the dominant cause, but they do not identify which browser scheduling, GPU completion or presentation mechanism is responsible.

**A smooth-frame-rate/AAA performance sign-off is therefore not established by this session.** The low delivery rate is recorded rather than hidden or treated as a passing performance result; a native browser/GPU profile is still needed to identify its cause. The simulation's existing 100 ms-per-callback clamp explains the associated unadvanced simulation time and was not changed to conceal the symptom.

![Existing Performance capture showing the arcade's 1.6 ms mean game work and unresolved 533.3 ms frame delivery](interior-qa-frame-delivery.jpg)
