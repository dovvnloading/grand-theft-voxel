# 14 — Runtime architecture and implementation boundaries

**LOW WATER | Playable campaign v0.3.0 | Implementation record**

The TypeScript/Three.js runtime carries P00 → M01 → M02 → M03 across the original district and east quay. The driving, pursuit and evidence loop continues into customer recovery, a freight decision, and a physical worker extraction with guard perception, melee/dodge/sneak, pedestrian routing and a persistent service consequence. This is an early campaign foundation. The larger city, full story and final production-engine decision remain ahead; [document 16](16-act-i-campaign.md) records the missions that are actually implemented.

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
| [core/simulation.ts](../game/core/simulation.ts) | Vehicle integration, collisions, traffic, pursuit, entry/exit, P00/M01/M02 and M03 integration, services, rewards and recovery | Mutates the supplied game state using explicit input and world data |
| [core/actors.ts](../game/core/actors.ts), [core/foot-navigation.ts](../game/core/foot-navigation.ts) | Player actions, guards, companions, physical boarding and pedestrian routes | Renderer-independent simulation using shared world footprints |
| [core/mission03.ts](../game/core/mission03.ts), [core/chapter.ts](../game/core/chapter.ts) | Extraction milestones and standalone chapter state | Physical actor checks and explicit checkpoint/reward hooks |
| [core/campaign.ts](../game/core/campaign.ts) | Initial Act I state, current mission vehicle and campaign objectives/destinations | Plain-data helpers; no DOM or renderer dependencies |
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
| [campaign-content.ts](../game/campaign-content.ts) | M01/M02 definitions, rewards, dialogue, contact positions and mission locations | Shared campaign data for simulation, world, rendering and UI |
| [ui-campaign.ts](../game/ui-campaign.ts) | Story & Contacts journal and the Harbor Rate choice panel | Presents consequences; simulation owns the committed decision and reward |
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

The playable bounds are `x = -132…292`, `z = -132…112`: **424 × 244 world units**, approximately **0.103 square kilometers** if treated as meters. This is smaller than the larger vertical-slice footprint proposed in the design bible. The current implementation uses a dense shared campaign district and does not claim the proposal's 12–15 minute duration.

The road grid has north/south streets at `x = -80, 0, 80`, east/west streets at `z = -80, 0, 80`, and a 14-unit road width. The southern edge is a clearly modeled seawall with decorative piers, cranes, and a freighter beyond the playable bounds. North and side extents are bounded by the simulation; open-world streaming is not implemented.

| Landmark | Coordinates | Access |
| --- | --- | --- |
| Rook & Venn yard / repair bay | `(-43, 44)` | West driveway from `x = -80` |
| Starting compact | `(-80, 92)` | Southern waterfront approach |
| Crown fleet sedan | `(47, -47)` | East driveway from `x = 80` |
| Optional recovery / unlocked freight pickup | `(105, 76)` | East side of the waterfront road |
| Bell Auto | `(-110, 68)` | Western workshop apron; Tess’s M01 offer and unlocked repairs |
| Customer recovery | `(95, 91)` | Southern docks; M01 damaged hatchback |
| Freight contact / van | `(-32, -92)` / `(-43, -92)` | Separate north-apron interaction and parking pads |
| East slip / receiving | `(90, 63)` / `(114, 67)` | Lou’s pickup and the cargo-branch delivery |
| Mercer receiving | `(43, 45)` | Partner-branch delivery and safe Lou contact |
| Reserved future drop location | `(-107, -77)` | Present in world data; not the active repeatable-job destination |

Buildings, substantial yard fences, cargo containers, and the yard's pallet stack have shared collision footprints. Rooftop HVAC, water tanks, windows, flood marks, signs, curbs, light poles, street furniture, and trees are visual detail rather than a universal destructible or interactive prop system. Low curbs and decorative sidewalk props do not establish additional drivable barriers.

The map and pursuit AI share a clearance-checked street graph with explicit west/east driveway entrances. Internal yard/lot segments account for dynamic player and abandoned-car positions. Low fences block an approach even when they do not obstruct sight. Wall-adjacent endpoints use a smaller attachment margin while the main street graph retains vehicle clearance. Unreachable positions return no fabricated route; the HUD then shows no route distance. Two physically clear escape circuits remain: a northern street loop and the southern waterfront loop. Patrol steering, traffic lane following and local avoidance remain simplified; the graph is not a general production navigation mesh.

## Implemented gameplay

### Driving and movement

Five parameterized vehicle archetypes are present: compact, sedan, coupe, van, and patrol car. Acceleration, maximum and reverse speeds, grip, braking, mass, and steering vary by archetype. The controller separates longitudinal and lateral velocity, softens steering, and allows reduced lateral grip with the handbrake. Collision uses two circles along each vehicle's length against authored rectangular obstacles and an approximate vehicle-pair response. This is expressive arcade motion rather than a general rigid-body solver.

The player can leave a sufficiently slow vehicle when an exit is clear, move or sprint on foot, and enter a nearby eligible car. Vehicle damage can impair or disable the car. Traffic follows bounded loops with simple spacing, stopping, and stuck-recovery behavior. Ambient pedestrians are presentation actors; there is no full civilian social simulation, conversation system, or pedestrian navigation mesh.

### P00 — The Wrong Car

The implemented mission stages are ordinary delivery, collecting the Crown sedan, escaping pursuit, returning to Rook & Venn, and discovering the satchel. The return commits the mission reward and evidence state. The initial delivery and final payout each use a unique ledger entry so repeated interactions or checkpoint recovery do not duplicate them.

The opening delivery requires the original Aster Hatch alive and stopped in the bay, with Mara driving it or standing nearby. An abandoned delivery car becomes the marked objective; a disabled car explains checkpoint recovery. The job cannot be completed by arriving on foot without the car or substituting another vehicle.

The wrong sedan starts an abstract fictional pursuit. The state machine moves through alert, pursuit, search, cooldown, and clear. Patrol sight checks account for building obstruction, and search can be interrupted by renewed contact. Low-speed capture and severe injury return the player to a checkpoint. Destroying the Crown sedan has a recoverable satchel path; essential evidence is not permanently tied to keeping the car intact.

After P00, M01 becomes available at Bell Auto. Free roam and the repeatable recovery contract remain available between story jobs. Essential evidence stays with Mara while Act I advances.

### M01 — Outstanding Balance

Tess offers a customer-car recovery from the docks to Rook & Venn. The dedicated compact starts at 62% condition. A stopped handover of the actual car, with the pursuit clear, pays $220; keeping its condition at or above 57% preserves an $80 bonus. Once lost, that condition bonus cannot be restored by repairing the car. A stranger asks about the Crown sedan at the yard without resolving the evidence mystery.

Completion opens M02 and Bell Auto repairs. Tess repairs a damaged vehicle for up to $35, capped by the player’s available cash, so a zero-cash player can continue. The existing yard service remains available and charges up to $60 after P00.

### M02 — Harbor Rate

The north freight apron introduces Vince and the Breakwater runner. Accepting the job creates its dedicated van; driving it begins the freight run. A pressure event starts a low-speed rival interception and commits the choice checkpoint. The rival uses the shared routing/collision system and stops pursuing after Lou is collected or the mission ends. This is a driving encounter; there is no combat system.

An explicit choice panel shows the outcomes before selection. Keeping the bonus cargo directs the van to east receiving for $300 + $120 and one point of Breakwater trust. Making room for Lou requires stopping beside the stranded driver, then delivering Lou and the base shipment at Mercer for $300 and three trust. Both outcomes unlock freight work. On the cargo branch, Vince’s collection of Lou is established in dialogue; it is not a separately simulated escort.

The existing $175 repeatable recovery loop becomes Breakwater freight work after M02. An uncollected contract is renamed, and subsequent contract vehicles are vans. This reuses the same bounded pickup-and-return system rather than introducing a separate freight economy. Completed campaign vehicles remain available without being evicted by later contracts.

The [campaign implementation record](16-act-i-campaign.md) defines each stage, committed consequence and continuation boundary. M03 adds Crown’s yard, an accessible shelter and physical worker extraction. M04 onward, larger faction/economy systems and further districts remain future content.

### Checkpoints and save recovery

The version 1 save format validates numeric bounds, mission stages, completion flags, essential evidence, vehicle identity and reward-ledger consistency. Saves serialize a committed checkpoint rather than every partially completed interaction. Restoration recreates the ambient world around that checkpoint. M01/M02 add optional campaign fields so existing P00 saves continue automatically: unfinished P00 resumes its saved stage, while a completed prologue resumes with M01 available.

Checkpoints also retain an optional, separately validated snapshot of the Crown sedan, including its position, heading, and condition. Recovery therefore preserves an unattended mission car or wreck instead of moving essential cargo back to its original lot. The player's checkpoint vehicle remains a separate snapshot. Earlier version 1 saves without the optional Crown field remain readable and use the original authored mission-car spawn.

Campaign checkpoints retain the current stage, condition-bonus eligibility, M02 choice and rescue state, completion flags, service unlocks, trust, last payout, and dedicated mission-vehicle snapshots. Those snapshots preserve position, heading and damage for abandoned cars and wrecks. The active campaign car is restored without the old 35% minimum repair. The loader rejects contradictory choices, stages, reward ledgers and service/trust combinations before restoration. Unique reward keys prevent a repeated delivery, reload or recovery from paying twice.

M03 adds explicit player pose and actor snapshots, retaining on-foot location, guard condition/awareness, companion state and a carrying vehicle. Valid v0.2.0 M02 terminal saves migrate to M03’s offer. The standalone chapter factory starts at Inez’s briefing and uses an independent save namespace.

The browser adapter keeps three rotating checkpoint slots per campaign/chapter namespace. It tries older slots if the newest cannot be read and reports save failures rather than silently treating them as success. Browser storage can be unavailable or full; in that case the current tab remains playable, but persistence is not assured. There is no cross-device save or save export/import. Compatibility here is the additive version 1 checkpoint migration described above.

## Rendering and asset budget

The city groups authored boxes into instanced meshes by shared material. Actor bodies merge box geometry and use vertex colors with rigid skin weights for moving parts. Mara and each ambient pedestrian have one skinned mesh, with opposing shoulder/hip movement, a blended gait, and sprint lean. Vehicle wheels rotate with simulated wheel travel, and front wheels steer within the same skinned body batch. The model tests cap ordinary vehicles at six meshes and patrols at eight, including independent lamp and beam materials. These are model batch counts before shadow and post-processing passes, not measured total frame draw calls.

Eight bounded story-contact models have mission-state visibility and distinct accessories. Tess, Vince, the runner, the stranded customer, Lou, the receiver and the stranger make the new jobs visible in the world. Lou disappears when boarding and reappears safe at Mercer after either M02 outcome; the stranger lingers after handover before leaving through the west gate. Subtle contact idle motion respects pause and reduced motion. Bell Auto, freight and receiving areas have authored signs, markings and matching physical footprints.

Geometry and palettes are generated in source; signs are original canvas textures. The intended visual language is wet asphalt, muted sea green, oxidized orange, sodium pools, warm diner windows, and a small cyan/violet nightlife edge. The character rig is procedural locomotion with rigid limbs; an authored animation-clip pipeline and a foot-placement solver remain future work.

Returned actor models own their mesh geometry, materials, and skeleton textures, including independently animated patrol lamps. The factory releases discarded construction materials after baking and keeps its shared construction palette private. `disposeModel()` supplies deduplicated, idempotent cleanup when an actor leaves the scene; releasing one model does not dispose resources belonging to another actor. The renderer also releases all character and vehicle rigs during teardown and rebuilds a cached actor if its vehicle kind or color changes under the same identity.

The renderer supplies orthographic framing, directional shadows, limited point/spot lights, bloom, subtle grading and grain, rain streaks, bounded particles, speed-sensitive camera behavior, and interpolated actor transforms. Headlights and the player marker follow those displayed transforms, keeping them attached between simulation ticks. Brake lamps follow the simulation's brake state for player and AI vehicles, and reduced flashes keeps active patrol lamps steady. Wet-road light pools and headlight beams are stylized approximations; there is no ray tracing, screen-space reflection system, global illumination solution, volumetric weather, dynamic flood, or structural destruction.

High and low graphics settings change pixel ratio, shadows, and bloom. Their existence is not a measured 60 fps guarantee. The selected browser, hardware, resolution, quality mode, frame-time distribution, and warm-up period must accompany any future benchmark. A development-only `window.__LOW_WATER__` interface exposes read-only state, diagnostic counters and the current capture; it does not provide a production gameplay shortcut.

### Optional performance capture

The existing pause-menu **Performance check** remains available for local measurements. It excludes three active seconds of warm-up, then captures up to 60 active seconds of raw frame intervals with median/p95/p99, FPS, slow-frame and dropped-simulation-time counts, plus start/end/peak rendering-resource and vehicle counts. Pauses are excluded, and viewport/settings changes or checkpoint restoration stop the report with a reason. Early reports are explicitly partial. Only cheap progress is read while driving; full statistics are computed when reviewing the report.

The capture is bounded and local, with an optional JSON download and no automatic upload or hardware fingerprint. Resource counts are not memory bytes, and frame delivery is not GPU execution time. A complete sample still needs device/browser context and does not certify a frame-rate target. This supporting tool is separate from the current campaign-content milestone.

## Controls

| Action | Keyboard / mouse | Standard gamepad mapping |
| --- | --- | --- |
| Accelerate / walk forward | W or Up arrow | Right trigger / left stick on foot |
| Brake, then reverse / walk back | S or Down arrow | Left trigger / left stick on foot |
| Steer / move sideways | A/D or Left/Right arrows | Left stick |
| Handbrake | Space | South face button (A on Xbox-style layouts) |
| Enter, exit, interact | E | North face button (Y on Xbox-style layouts) |
| Sprint on foot | Shift | South face button or left-stick click |
| Aim / strike on foot | Mouse / left click or F | Right stick / RT |
| Dodge / hold sneak | Space / C | B / LT |
| Companion follow / wait | Q | X on foot |
| Pause / resume | Escape | Start / Menu |
| Street map | M or Tab | Back / View |
| Radio music toggle | R or HUD button | West face button while driving (X on Xbox-style layouts) |
| Zoom | Mouse wheel, + / − | Left / right bumpers |
| Advance current caption | Enter or caption button | No dedicated binding |

Controller menus use the D-pad or left stick to navigate, A to select, B to return, and left/right to adjust range or select controls. Focus is restored when returning to a menu. The ten action keys can be remapped in settings. Reserved menu controls remain fixed. Touch controls provide directional movement/steering, throttle/reverse, handbrake, and interaction; the handbrake button becomes sprint on foot and a separate row provides strike, dodge, sneak and companion commands. The desktop keyboard/gamepad experience is the primary target. These mappings describe implemented input code, not a claim that every physical controller or mobile browser was tested.

**Story & Contacts** is available from pause and the city atlas. It shows the four job tickets, next contact, Bell Auto access, freight availability, trust and evidence custody. The M02 decision uses a separate dialog with both payments and trust outcomes visible; selecting a button resumes the corresponding route. The choice and its final delivery are separate committed milestones.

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

[campaign.test.ts](../tests/campaign.test.ts) exercises M01/M02 mechanics, decisions, services and campaign recovery. [campaign-save.test.ts](../tests/campaign-save.test.ts) covers legacy P00 migration, each committed stage and both outcomes, exact mission-vehicle persistence, repeated recovery without duplicate payments, lost-bonus persistence, malformed campaign rejection and fallback to an older valid slot. See [the validation record](15-first-playable-validation.md) for the distinction between current automated coverage and historical browser observations.

[render-models.test.ts](../tests/render-models.test.ts) checks that rig binding preserves the authored silhouettes, visible limb and wheel vertices actually move, model batch limits remain bounded, lamps follow state, and disposing a model releases its own skeleton texture without touching surviving actors. [render-camera.test.ts](../tests/render-camera.test.ts) checks immediate camera snaps and ground footprints across wide, portrait, and collapsed-container dimensions. These tests exercise Three.js geometry and matrix math in Node; they do not compile GPU shaders, inspect rendered pixels, or establish target-hardware performance.

## Next campaign development

The next authored job is **M04 — Siren Test**: Tess’s tuned-car circuit, emergency detour and flood-siren beat, followed by handling options and circuit challenges. The current code provides explicit mission states, guard/companion actors and pedestrian routes; broader authoring tools should follow repeated content needs.

M03 is the first connected on-foot encounter. Native distribution, city streaming, general interior transitions, firearms, recorded performances, deeper faction response and the rest of the campaign remain future scope. M02’s Lou passenger is still scripted; M03’s Kian uses the physical actor system.
