# Combat presentation polish

This pass builds on the [combat and impact system](26-combat-and-impact-system.md), improving weapon handling, blood, surface feedback and sound within the game's voxel art direction. The authoritative simulation continues to own shots, damage, ammunition and reload completion. The new presentation reads that state and its events.

![Sidearm, compact and scattergun firing and reloading in the production-module combat bench.](showcase/combat/weapon-handling.gif)

*Recorded from the real simulation and renderer: four seconds per firearm, with no added animation. [Capture notes](showcase/combat/README.md).*

## Weapon handling and detail

Each firearm has a distinct mechanical rig and more readable construction: muzzle openings, sights, receiver edges, grip detailing and moving components. The original fictional silhouettes remain recognizable.

| Weapon | Visible handling |
| --- | --- |
| Rook Sidearm | Cycling slide, removable magazine, chamber action and a quick recoil recovery. |
| Switch Compact | Moving bolt, magazine exchange and a tighter response during automatic fire. |
| Dock Scattergun | Heavier recoil, a delayed pump stroke and staged shell-loading motions. |

[`weapon-presentation.ts`](../game/render/weapon-presentation.ts) separates animation timing from the model. An exact damped spring supplies the kick and settling motion, with regression coverage at 30, 60 and 144 Hz. Reload phase curves drive the hands and mechanical parts through lowering, loading, chambering and returning to aim. Draw transitions, breathing and movement sway complete the pose.

The weapon follows the character's torso posture during crouches, dodges and gait movement. At rest, the muzzle attachment agrees with the simulation's muzzle offset. Every firearm remains **one skinned mesh**, with rigid bone weights preserving the voxel shapes. Geometry, materials and skeleton resources belong to the character and are disposed together.

## Blood and surface feedback

An original eight-mask procedural atlas supplies impact splashes, directional deposits, small drops, smears, wall rivulets and irregular pools. It requires no external image asset. Per-instance atlas selection varies the marks while keeping them in one render batch. Fresh surfaces have a wet sheen; color darkens and roughness increases as they dry.

Droplets stretch along their velocity, slow in flight and leave marks when they land. A static spatial index limits wall-collision queries to nearby obstacles. Facade selection tests the contact height and stops at the nearest receiving surface. Wall decals fit inside the face's height and width, including their rotated corners and later drip growth, so low cover cannot acquire floating splashes above its edge.

Fatal pools grow smoothly and follow the victim during the first three seconds of settling. Duplicate impacts in that window share the pool. A recycled civilian ID can create a new pool later without moving its previous stain. Wound trails stop after healing or entering a vehicle.

Weapon effects add clipped layered muzzle flashes, short-lived smoke, distinct spent shells, settling casings, metal sparks and concrete dust. Scattergun pellets retain one report, flash group and casing per shot. The fixed storage budgets remain:

| Effect storage | High | Low |
| --- | ---: | ---: |
| Particles | 320 | 96 |
| Stains and pools | 256 | 80 |
| Tracers, flashes and sparks | 48 | 20 |
| Wound trails | 24 | 8 |
| Effect render batches | 3 | 3 |

The batch count describes these effects, not the complete scene or shadow/postprocessing passes.

![Directional voxel blood, a bounded facade splash and the falling character in the combat bench.](showcase/combat/blood-impact.webp)

## Sound and accessibility

Recorded weapon takes from the [arsenal sound bank](27-arsenal-expansion.md) lead whenever they are decoded, including their own surface hits; everything below is the procedural layer that plays when a recording is missing or still loading, and for cues with no recording. A recorded reload carries its own handling, so the progress-synchronized reload clicks stay silent under it. Draw, holster and reload-ready sounds come from the shared hand in `game/main.ts`, which covers both arsenals.

Procedural firearm reports combine an initial crack, low body, tail and mechanical detail. The three weapons have separate envelopes, with small seeded variation. Surface and body impacts use their own cues. Reload clicks follow the same simulation progress as the visible loading phases; cancellation, pause and weapon changes clear obsolete reload audio. Short-lived sound sources share a **72-voice limit** and release their nodes after playback.

Full, Reduced and Off blood settings apply to existing effects as well as new events, including while paused. Reduced motion suppresses airborne effects, recoil, cycling and sway while retaining a readable reload silhouette. Reduced flashes removes muzzle flashes and sparks and dims tracers. Pause freezes presentation time; checkpoint recovery clears transient effects and resets weapon animation. Preference round trips, replay cleanup and resource disposal have regression coverage.

## Reviewing the pass

The [combat visual bench](../scripts/combat-showcase/README.md) now contains ten scenes: three firearm impacts, a fatal hit, vehicle contact, metal and concrete impacts, and three weapon-handling sequences. Action, weapon-detail and arena views support real-time, half-speed and quarter-speed playback, pause, frame stepping and optional weapon audio. The bench uses production modules without accessing player saves.

Run `npm run combat:showcase` for the standalone HTML, or `npm run combat:qa` for the browser audit described in the bench guide. Simulation and presentation checks use `npm test`; production packaging uses `npm run build`.

**Unit tests: 292 passed, zero failures, skips or cancellations.** `npm run build` passed TypeScript checking, production bundling and corresponding-source packaging. The existing Three.js chunk-size advisory remains. `git diff --check` is clean.

`npm run combat:qa` passed on Chromium 158.0.8127.0: **40 scene captures and 48 settings cases**, with zero shader, runtime or console errors and zero external HTTP requests. Checks cover all three reloads and ammo conservation, effect budgets, unchanged gameplay across preferences, pause, immediate blood-off behavior, deterministic replay and complete effect expiry after 106 seconds. The 390px mobile layout also passes without horizontal overflow.

An input-driven smoke run against the actual `game/main.ts` entry passed **20 checks**: New Game, vehicle exit, all three weapon selections, firing, ammunition use, reload completion, sneaking, dodging, pause and presentation settings. It produced zero uncaught page errors or shader/GL validation errors. The optional local radio manifest returned its existing development-only 404. The functional run used the performance graphics setting at 960×640.

Offline Chromium Web Audio rendering at 48 kHz stereo/full volume produced zero clipped or nonfinite samples for sidearm reports, a six-shot automatic burst, scattergun reports, metal impacts and body impacts. Measured peaks ranged from -18.15 to -10.74 dBFS.

Browser rendering uses Chromium/SwiftShader. It establishes shader execution, visible transforms and lifecycle correctness, but does not establish frame rate on representative player hardware. Offline audio verifies the graph and numerical headroom; headphone balance with dialogue and radio remains a separate listening check.


## Integration with the expanded arsenal

The detailed slide, bolt and pump animations apply to the three original firearms. All other equipment keeps the existing arsenal family models and action poses. Three bounded impact batches remain available; the fourth bounded batch is reserved for persistent arsenal entities. Existing muzzle offsets, equipment actions, saves and reduced-motion behavior remain authoritative. The main engine workflow now requires both browser acceptance suites before deployment.
