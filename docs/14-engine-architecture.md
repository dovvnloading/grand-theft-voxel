# 14 — Engine pass 03: architecture and implementation boundaries

**LOW WATER | Browser engine spike v0.1.2 | Implementation record**

This pass turns the design repository into a playable, original overhead driving game. It uses TypeScript and Three.js to prove the driving, camera, pursuit, and P00 mission loop in one compact authored environment. It is an engine spike and first playable slice, not a final production engine selection, a completed campaign, or a certification of AAA production quality. The full design bible remains the proposed destination; the source and tests describe what exists today.

## Decision: a browser implementation for the first playable

The checked-in [package manifest](../package.json) pins Three.js `0.180.0`, TypeScript `5.9.3`, Vite `7.1.7`, and `tsx` `4.20.6`. The application runs directly in a browser with WebGL 2, uses Web Audio for original procedural sound, and builds into a static `dist/` directory. The game code has no game server, account system, external asset service, or database dependency. The private hosted preview can require ChatGPT sign-in before serving the game.

This stack was selected for this pass because it supports a directly reviewable game, a small source-based asset pipeline, and fast iteration on separated simulation and presentation. The physics and mission code can run under Node without a DOM or GPU. The authored voxel scene demonstrates the overhead art direction using original geometry and canvas-painted fictional signage, with no large binary asset dependency.

This is **not** a comparative benchmark showing that Three.js is preferable to Godot, Unity, or Unreal for the finished game. No other engine was benchmarked in this pass. Native packaging, consoles, large-world authoring, streaming, advanced character animation, content tooling, production accessibility, and target-device performance remain selection gates. A later engine decision should use measured performance and an agreed shipping platform. The first playable does not establish the full game's team, budget, release date, or target hardware.

Once loaded, the current gameplay does not require a server connection. There is no service worker or installable offline package, so a fresh visit or offline reload is not guaranteed. Saves stay in the current browser profile and origin; they do not synchronize between devices or deployments.

## Runtime architecture

| Module | Responsibility | Boundary |
| --- | --- | --- |
| [main.ts](../game/main.ts) | Application lifecycle, fixed-step accumulator, settings, save slots, event dispatch, menu transitions | Owns the relationship between adapters; does not contain vehicle physics |
| [core/types.ts](../game/core/types.ts) | Plain-data game, vehicle, input, wanted, mission, event, and checkpoint contracts | No rendering or DOM types |
| [core/simulation.ts](../game/core/simulation.ts) | Vehicle integration, collisions, traffic, pursuit, entry/exit, P00, rewards, recovery | Mutates the supplied game state using explicit input and world data |
| [core/save.ts](../game/core/save.ts) | Versioned checkpoint serialization and validation | Rejects malformed or inconsistent data before restoration |
| [storage.ts](../game/storage.ts) | Rotating browser slots, fallback and preservation of unreadable originals | Protects existing data before replacing a slot |
| [world.ts](../game/world.ts) | Authored footprints, road positions, bounds, mission locations, architectural metadata | Shared source for physical obstacles and their visual building placement |
| [navigation.ts](../game/navigation.ts) | Shared street/driveway routing for the map, distance display and pursuit AI | Checks physical obstacles, including low fences, and uses authored yard/lot entrances |
| [performance.ts](../game/performance.ts), [ui-performance.ts](../game/ui-performance.ts) | Optional active-play frame capture and downloadable report | Local measurements, bounded samples, no telemetry or hardware fingerprinting |
| [render/renderer.ts](../game/render/renderer.ts) | WebGL renderer, camera, actor interpolation, lighting, weather, effects, post-processing | Reads simulation state; does not decide mission outcomes |
| [render/camera.ts](../game/render/camera.ts) | Orthographic camera matrices and the ground footprint of the viewport | Can be checked without a DOM or WebGL context; supplies the visible area used to exclude patrol spawns |
| [render/city.ts](../game/render/city.ts) | Static city batches, original signage, harbor geometry, bounded water animation | Consumes the shared obstacle footprints |
| [render/models.ts](../game/render/models.ts) | Five original voxel vehicle silhouettes, rigid walking/wheel rigs, lamp states, owned-resource cleanup | Bakes geometric detail into material groups; moving parts share the body's skinned mesh |
| [input.ts](../game/input.ts) | Keyboard, standard gamepad, and touch input | Produces the same plain `GameInput` shape for every device |
| [ui.ts](../game/ui.ts), [ui-map.ts](../game/ui-map.ts), and UI markup/dialog modules | HUD, menus, settings, map, captions, journal, contextual prompts | Presents the current state and routes user actions back to the application |
| [content.ts](../game/content.ts) | P00 dialogue, checkpoint summaries, radio captions, reactive lines | Keeps authored narrative text outside the physics loop |
| [audio.ts](../game/audio.ts) | Procedural engine, rain, tires, harbor, pursuit, music, UI feedback | Starts after a user gesture; supports cleanup and volume changes |

### Simulation clock and interpolation

`FIXED_STEP` is `1 / 60` second. The application accumulates elapsed rendering time, performs up to six simulation steps per frame, and interpolates actor position and heading between the previous and current transforms. A delayed browser frame is clamped to 0.1 seconds; the update budget prevents an unbounded catch-up loop. At sustained low frame rates the application can drop excess accumulated time, so performance still matters to game feel.

The simulation receives explicit input and world data and uses a seeded pseudorandom state for traffic placement. Rendering effects can use independent non-deterministic randomness without changing reward, pursuit, or mission state. Deterministic simulation tests do not establish identical floating-point behavior on every browser or platform.

Opening a gameplay menu pauses simulation. Loss of focus and document visibility also pause active gameplay. The renderer freezes its animation clock during that pause, including rain, harbor motion, particles, siren flashes, gait, and camera easing. The title scene has its own running ambience. Input is cleared at screen transitions to avoid a held key unexpectedly accelerating after a pause.

### Coordinate convention

World distances use a consistent meter-like scale. `x` runs east/west and `z` runs south/north. North is negative Z. Vehicle heading zero faces north; positive heading turns clockwise. The Three.js model adapter applies `rotation.y = -heading`, and every vehicle model points toward local negative Z.

The gameplay camera is orthographic and north-up, with a small tilt so building forms remain readable. It follows the player with velocity lookahead, expands with speed, and supports zoom. The animated title view uses a more oblique composition. There is no player camera orbit in this pass. Reduced motion suppresses camera shake, rain, impact/spray particles, title-camera drift, and moving grain; character locomotion remains visible.

Camera snaps and resizes update position, projection, and world matrices immediately. The ground viewport is measured by intersecting rays through all four orthographic corners with the ground plane, accounting for camera tilt, aspect ratio, and zoom. Simulation uses that footprint to keep new patrols outside the visible area and defers a spawn when no eligible location exists. This avoids using the old title framing or previous window dimensions before the next render. These mathematical bounds do not replace visual checks of camera composition or building occlusion.

## The authored district

The playable bounds are `x = -132…132`, `z = -132…112`: **264 × 244 world units**, approximately **0.064 square kilometers** if treated as meters. This is smaller than the larger vertical-slice footprint proposed in the design bible. The current implementation favors a dense engine test area and does not claim the proposal's 12–15 minute duration.

The road grid has north/south streets at `x = -80, 0, 80`, east/west streets at `z = -80, 0, 80`, and a 14-unit road width. The southern edge is a clearly modeled seawall with decorative piers, cranes, and a freighter beyond the playable bounds. North and side extents are bounded by the simulation; open-world streaming is not implemented.

| Landmark | Coordinates | Access |
| --- | --- | --- |
| Rook & Venn yard / repair bay | `(-43, 44)` | West driveway from `x = -80` |
| Starting compact | `(-80, 92)` | Southern waterfront approach |
| Crown fleet sedan | `(47, -47)` | East driveway from `x = 80` |
| Optional repo pickup | `(105, 76)` | East side of the waterfront road |
| Reserved future drop location | `(-107, -77)` | Present in world data; not the active repeatable-job destination |

Buildings, substantial yard fences, cargo containers, and the yard's pallet stack have shared collision footprints. Rooftop HVAC, water tanks, windows, flood marks, signs, curbs, light poles, street furniture, and trees are visual detail rather than a universal destructible or interactive prop system. Low curbs and decorative sidewalk props do not establish additional drivable barriers.

The map and pursuit AI share a clearance-checked street graph with explicit west/east driveway entrances. Internal yard/lot segments account for dynamic player and abandoned-car positions. Low fences block an approach even when they do not obstruct sight. Wall-adjacent endpoints use a smaller attachment margin while the main street graph retains vehicle clearance. Unreachable positions return no fabricated route; the HUD then shows no route distance. Two physically clear escape circuits remain: a northern street loop and the southern waterfront loop. Patrol steering, traffic lane following and local avoidance remain simplified; the graph is not a general production navigation mesh.

## Gameplay implemented in this pass

### Driving and movement

Five parameterized vehicle archetypes are present: compact, sedan, coupe, van, and patrol car. Acceleration, maximum and reverse speeds, grip, braking, mass, and steering vary by archetype. The controller separates longitudinal and lateral velocity, softens steering, and allows reduced lateral grip with the handbrake. Collision uses two circles along each vehicle's length against authored rectangular obstacles and an approximate vehicle-pair response. This is expressive arcade motion rather than a general rigid-body solver.

The player can leave a sufficiently slow vehicle when an exit is clear, move or sprint on foot, and enter a nearby eligible car. Vehicle damage can impair or disable the car. Traffic follows bounded loops with simple spacing, stopping, and stuck-recovery behavior. Ambient pedestrians are presentation actors; there is no full civilian social simulation, conversation system, or pedestrian navigation mesh.

### P00 — The Wrong Car

The implemented mission stages are ordinary delivery, collecting the Crown sedan, escaping pursuit, returning to Rook & Venn, and discovering the satchel. The return commits the mission reward and evidence state. The initial delivery and final payout each use a unique ledger entry so repeated interactions or checkpoint recovery do not duplicate them.

The opening delivery requires the original Aster Hatch alive and stopped in the bay, with Mara driving it or standing nearby. An abandoned delivery car becomes the marked objective; a disabled car explains checkpoint recovery. The job cannot be completed by arriving on foot without the car or substituting another vehicle.

The wrong sedan starts an abstract fictional pursuit. The state machine moves through alert, pursuit, search, cooldown, and clear. Patrol sight checks account for building obstruction, and search can be interrupted by renewed contact. Low-speed capture and severe injury return the player to a checkpoint. Destroying the Crown sedan has a recoverable satchel path; essential evidence is not permanently tied to keeping the car intact.

After P00, free roam remains available with a repeatable vehicle recovery contract. The player collects the marked vehicle and returns it to the yard. A bounded entity population prevents unlimited old contract vehicles from accumulating. The additional full campaign missions, branches, factions, economy, combat, radio stations, and city districts in the design bible are not implemented.

### Checkpoints and save recovery

The save format has an explicit version and validates numeric bounds, mission stages, completion flags, essential evidence, vehicle identity, and reward-ledger consistency. Saves serialize a committed checkpoint rather than every partially completed interaction. Restoration recreates the ambient world around that checkpoint.

Checkpoints also retain an optional, separately validated snapshot of the Crown sedan, including its position, heading, and condition. Recovery therefore preserves an unattended mission car or wreck instead of moving essential cargo back to its original lot. The player's checkpoint vehicle remains a separate snapshot. Earlier version 1 saves without the optional Crown field remain readable and use the original authored mission-car spawn.

The browser adapter keeps three rotating checkpoint slots. It tries older slots if the newest cannot be read and reports save failures rather than silently treating them as success. Browser storage can be unavailable or full; in that case the current tab remains playable, but persistence is not assured. There is no cross-device save, save export/import, encryption claim, or migration from a previous released version.

## Rendering and asset budget

The city groups authored boxes into instanced meshes by shared material. Actor bodies merge box geometry and use vertex colors with rigid skin weights for moving parts. Mara and each ambient pedestrian have one skinned mesh, with opposing shoulder/hip movement, a blended gait, and sprint lean. Vehicle wheels rotate with simulated wheel travel, and front wheels steer within the same skinned body batch. The model tests cap ordinary vehicles at six meshes and patrols at eight, including independent lamp and beam materials. These are model batch counts before shadow and post-processing passes, not measured total frame draw calls.

Geometry and palettes are generated in source; signs are original canvas textures. The intended visual language is wet asphalt, muted sea green, oxidized orange, sodium pools, warm diner windows, and a small cyan/violet nightlife edge. The character rig is procedural locomotion with rigid limbs; an authored animation-clip pipeline and a foot-placement solver remain future work.

Returned actor models own their mesh geometry, materials, and skeleton textures, including independently animated patrol lamps. The factory releases discarded construction materials after baking and keeps its shared construction palette private. `disposeModel()` supplies deduplicated, idempotent cleanup when an actor leaves the scene; releasing one model does not dispose resources belonging to another actor. The renderer also releases all character and vehicle rigs during teardown and rebuilds a cached actor if its vehicle kind or color changes under the same identity.

The renderer supplies orthographic framing, directional shadows, limited point/spot lights, bloom, subtle grading and grain, rain streaks, bounded particles, speed-sensitive camera behavior, and interpolated actor transforms. Headlights and the player marker follow those displayed transforms, keeping them attached between simulation ticks. Brake lamps follow the simulation's brake state for player and AI vehicles, and reduced flashes keeps active patrol lamps steady. Wet-road light pools and headlight beams are stylized approximations; there is no ray tracing, screen-space reflection system, global illumination solution, volumetric weather, dynamic flood, or structural destruction.

High and low graphics settings change pixel ratio, shadows, and bloom. Their existence is not a measured 60 fps guarantee. The selected browser, hardware, resolution, quality mode, frame-time distribution, and warm-up period must accompany any future benchmark. A development-only `window.__LOW_WATER__` interface exposes read-only state, diagnostic counters and the current capture; it does not provide a production gameplay shortcut.

### Optional performance capture

The production pause menu includes **Performance check**. Starting a capture resumes play, excludes three active seconds of warm-up, then retains up to 60 active seconds of raw animation-frame intervals. The simulation still clamps its own delta and limits catch-up steps; the measurement uses the unclamped interval and records dropped simulation time separately. It excludes menus, hidden/focus-loss pauses, and the first frame after resuming. Viewport/render-setting changes, shift changes and checkpoint restoration stop the capture with a reason. Early stops retain partial reports.

The recorder reports exact nearest-rank median/p95/p99 intervals, frames divided by active duration for average FPS, counts over 1000/30 ms and 50 ms, and start/end/peak draw calls, triangles, geometries, textures and vehicles. Whole warm-up/final boundary frames are retained or excluded without inventing shortened intervals, so durations can slightly exceed the target. A 36,000-sample cap bounds memory and stops explicitly instead of silently discarding earlier samples. At least 30 measured seconds are requested before comparing results; that threshold does not certify performance.

Only cheap progress is read during gameplay. Sorting and full report rendering occur when reviewing, stopping, completing or downloading a capture. Geometry/texture counts are allocated resources, not memory usage in bytes. This measures browser frame delivery rather than GPU execution time. The JSON export includes version, viewport, actual render pixel ratio and graphics settings; it contains no device identity, hardware fingerprint or automatic upload. Device/browser names must accompany a manually shared report. Reports are transient until explicitly downloaded.

## Controls

| Action | Keyboard / mouse | Standard gamepad mapping |
| --- | --- | --- |
| Accelerate / walk forward | W or Up arrow | Right trigger / left stick on foot |
| Brake, then reverse / walk back | S or Down arrow | Left trigger / left stick on foot |
| Steer / move sideways | A/D or Left/Right arrows | Left stick |
| Handbrake | Space | South face button (A on Xbox-style layouts) |
| Enter, exit, interact | E | North face button (Y on Xbox-style layouts) |
| Sprint on foot | Shift | South face button or left-stick click |
| Pause / resume | Escape | Start / Menu |
| Street map | M or Tab | Back / View |
| Radio music toggle | R or HUD button | West face button (X on Xbox-style layouts) |
| Zoom | Mouse wheel, + / − | Left / right bumpers |
| Advance current caption | Enter or caption button | No dedicated binding |

Controller menus use the D-pad or left stick to navigate, A to select, B to return, and left/right to adjust range or select controls. Focus is restored when returning to a menu. The seven main action keys can be remapped in settings. Reserved menu controls remain fixed. Touch controls provide directional movement/steering, throttle/reverse, handbrake, and interaction; the handbrake button becomes sprint on foot. The desktop keyboard/gamepad experience is the primary target. These mappings describe implemented input code, not a claim that every physical controller or mobile browser was tested.

Settings also include master/music level, subtitle scale, steering sensitivity, reduced motion, reduced flashes, and graphics quality. Full assist modes, arbitrary controller remapping, localization, screen-reader gameplay, photosensitivity certification, and a complete accessibility audit remain future work.

## Run, build, and verify

From the repository root, with Node.js 22 or later:

```sh
npm ci
npm run dev
```

Use the local address printed by Vite. The development server binds to `0.0.0.0` for the supported preview workflow. For static output and a local production preview:

```sh
npm run build
npm run preview
```

The build performs TypeScript checking before Vite writes `dist/`. Runtime assets are bundled locally. The original repository license remains in place; source dependencies and eventual contributed assets need their own release notice review.

Run the headless regression suite with:

```sh
npm test
npm run typecheck
```

[world.test.ts](../tests/world.test.ts) checks collision data, full-vehicle clearance at every mission/service location, map routes through the intended yard/Crown driveways, both escape circuits, and optional contract access. Its swept clearance uses a conservative radius large enough for the longest implemented vehicle to turn. These are geometry and route checks; they do not replace playing the route with traffic, measuring vehicle feel, or verifying rendering on target hardware.

[playthrough.test.ts](../tests/playthrough.test.ts) completes P00 using only driving, braking, walking, and interaction inputs with live traffic and a responding patrol. It verifies escape, both payments, evidence, and save reload without relocating actors or directly setting mission flags. This is a simulation-level acceptance route, not a browser playthrough. Simulation and save tests also cover deterministic state transitions and recovery invariants. Browser QA remains necessary for startup, WebGL shader compilation, actual controls, camera/HUD readability, audio activation, menus, save reload, and complete mission playback. A passing TypeScript build or automated suite alone is not a full vertical-slice acceptance result.

[render-models.test.ts](../tests/render-models.test.ts) checks that rig binding preserves the authored silhouettes, visible limb and wheel vertices actually move, model batch limits remain bounded, lamps follow state, and disposing a model releases its own skeleton texture without touching surviving actors. [render-camera.test.ts](../tests/render-camera.test.ts) checks immediate camera snaps and ground footprints across wide, portrait, and collapsed-container dimensions. These tests exercise Three.js geometry and matrix math in Node; they do not compile GPU shaders, inspect rendered pixels, or establish target-hardware performance.

## Production gates still open

The next work should be guided by playtest and profiling results: tune vehicle feel with fresh players, validate two satisfying pursuit routes, measure the wet scene on an agreed device, refine camera occlusion and pedestrian behavior, build editable mission graphs, and decide the long-term content/engine pipeline. Native distribution, additional districts, combat, authored interior transitions, production performances, deeper faction response, campaign branches, save migration, and broad device coverage require further engineering and content work.

The governing principle stays the same as the original design: prove one enjoyable, coherent crime-game loop before scaling the city or promising the entire campaign.
