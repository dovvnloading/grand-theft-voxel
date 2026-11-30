# 15 — First playable validation and next gates

**LOW WATER · Engine pass 0.1.2 / quality pass 03 · November 30, 2026**

This record distinguishes implemented behavior, automated observations, and checks that could not be completed in this workspace. It does not certify the full vertical-slice exit criteria in document 08.

## Completed implementation

The repository contains the P00 driving/repo/pursuit/return loop, checkpointed evidence and payments, a compact authored district, five vehicle archetypes, on-foot movement, contextual interactions, traffic, repair, optional recovery work, and post-prologue witnessed-collision pursuit escalation. Rendering includes original voxel models, material batching, an overhead orthographic camera, wet-light approximations, harbor water, rain, bloom, damage effects and a full game interface. Audio and radio music are generated from original procedural sources; dialogue is captioned rather than recorded.

## Automated checks

Run `npm ci`, `npm test`, and `npm run build`. The production build includes TypeScript checking, Vite compilation, a corresponding-source archive, the existing project license, and the Three.js license notice. The third-pass local suite passes **61 tests**. GitHub Actions runs the suite and build on the published branch and pull request; its current results are available on [PR #2](https://github.com/dovvnloading/grand-theft-voxel/pull/2).

The regression suite covers:

- Deterministic simulation from a fixed input recording and seed.
- Distinct acceleration, braking before reverse, handbrake grip and finite physics.
- Collision containment, bounded damage, normalized on-foot motion and interaction edges.
- P00 state transitions, real AI arrest, search/clear behavior, and exactly-once payments.
- Opening delivery requires the actual live, stopped Aster in the bay with Mara driving or beside it. Walking to the yard, substituting another car, or handing over a wreck cannot earn the payment.
- A wrecked Crown sedan, recoverable satchel, evidence preservation and checkpoint retry.
- Patrols outside an explicit camera envelope, deferred spawns when no lane is outside the view, and bounded population.
- Witnessed repeated hard collisions producing tier 1/2 after P00, with minor, unwitnessed, obstructed and isolated impacts excluded.
- Twenty-four optional deliveries without reward duplication or unbounded entity/event growth.
- Save round trips, unsupported/malformed/contradictory saves, fallback slots, protected copies of unreadable bytes and storage failure.
- Authored footprint validity, spawn clearance, driveway-aware map routes and two clear escape circuits.
- Actor resource ownership and disposal without invalidating surviving models.
- Complete P00 traversal using only driving, braking, walking, and interaction inputs, with live traffic and a responding patrol. The test completes delivery, Crown pickup, escape, return, evidence and both payments, then reloads the save. It never relocates actors or directly advances mission flags, and finishes without checkpoint retries.
- Unattended Crown persistence, old version 1 save compatibility, early wrecks, blocked exits, through-wall interaction exclusion, accurate repair prompts, and pursuit-blocked handover.
- Controller navigation repeat/press edges, radio/zoom shortcuts, form-focused Escape, focus-loss input release, denied Gamepad API fallback, and independent touch pointers.
- Immediate audio mute without another animation frame, paused effect suppression, and scheduled-source teardown.
- Visible limb/wheel vertex motion, stable bind silhouettes and model batch counts, lamp state, skeleton cleanup, and immediate camera footprints after snap/resize.

Tests run in Node in the development container. These checks validate logic and resource contracts; they do not establish visual quality, controller ergonomics, an auditioned audio mix, or a frame-rate target.

## Changes delivered in quality pass 03

| Area | Change and reason |
| --- | --- |
| Dynamic route guidance | Yard and Crown-lot paths retain the actual entrance when Mara or a mission car moves away from the authored center. Clearance checks reject paths through the garage, fences and low barriers; wall-adjacent endpoints retain a safe escape attachment. No route is shown as a dash rather than a false zero-meter arrival. |
| Pursuit routes | Responders share the map's driveway-aware graph. A simulation regression confirms a patrol enters the yard and arrests a stationary target instead of stopping against the southern fence. Spawn selection computes each candidate route once. |
| Performance capture | Pause-menu capture records three active seconds of warm-up and 60 active seconds of raw frame intervals, with median/p95/p99, FPS, slow frames, dropped simulation time and start/end/peak resource counts. Cheap progress updates avoid computing report percentiles during driving. |
| Capture boundaries | Menus, focus-loss/hidden time and the first resumed frame are excluded. Viewport/render-setting changes, checkpoint restoration or shift changes stop a capture. Early reports remain partial and can be downloaded locally as JSON. Reports contain no automatic device identification or upload. |
| Production clarity | The roadmap now distinguishes the current P00 slice from the full-game phase-4 first playable, and maps implemented evidence to open milestone gates. |

Additional automated regressions cover moved/abandoned targets, both driveway entrances, wall-adjacent endpoints, obstructed targets, low barriers, live patrol entry, raw stalled-frame percentiles, whole-frame warm-up boundaries, interruption/early-stop behavior, bounded samples, detached reports, invalid numeric input and cheap capture progress. The complete movement-input P00 route still passes with the improved patrol routing.

### Third-pass browser verification

The existing private v0.1.1 build was opened through the connected browser and its saved starting checkpoint, driving response, HUD and pause flow were inspected. The local preview service was unavailable (`preview relay unavailable`), so the new version's browser checks must use the owner-private hosted deployment. The third-pass report below will be updated only with checks actually observed on v0.1.2.

## Changes delivered in quality pass 02

| Area | Change and reason |
| --- | --- |
| Mission recovery | Opening handover validates the actual Aster. Abandoned delivery, Crown and contract vehicles remain marked; Crown position/condition survives checkpoints; trapped wrecks offer additional safe exits and bounded recovery. The satchel recovery event now persists immediately. |
| Save fallback | Rotation writes valid backups only. Two corrupt leading slots cannot replace the sole good fallback before a failing primary write. Unreadable originals remain preserved. |
| Controls | Gamepads can operate title, pause, map and settings menus; X toggles radio, bumpers zoom, and touch braking becomes sprint on foot. Rebinding updates guide, HUD and objective prompts. |
| Rendering | Rigid-joint walking and articulated wheels use the existing model batch budget. Lamps read simulation state; headlights/markers follow interpolated poses; camera matrices commit before visibility checks. |
| Pause and recovery | Focus loss mutes immediately, paused presentation stops animating, reduced motion removes additional effects, and visible cleared patrols remain until offscreen. |
| Narrative and interface | Recent transmissions retain interrupted captions; completion avoids the later death reveal; repair/reward guidance matches code; storage failures show SESSION ONLY; small title layouts scroll. |

The public source is in `codex/low-water-first-playable`, proposed through the draft PR. The hosted build remains owner-private at [LOW WATER](https://low-water-vesper-bay.lagging.chatgpt.site).

## Earlier v0.1.1 browser smoke test and performance boundary

The managed preview relay remained unavailable, and the earlier cloud-browser session stopped at sign-in. Later in this pass, the connected Chrome browser successfully opened the owner-private published build through its existing session. The following checks were then completed on the real rendered application:

- Loaded the v0.1.1 title and city with WebGL rendering; inspected the title and gameplay composition at the default 1614×910 viewport.
- Started P00 and exercised keyboard throttle, braking, steering, vehicle exit and on-foot movement. The HUD reflected speed, damage, vehicle/on-foot state and interaction prompts.
- Opened pause and settings, selected Performance graphics, and used Escape from the settings flow. Restored High graphics after testing.
- Rebound interact from E to F and observed both the control label and objective instruction update, then restored the default bindings.
- Opened the street atlas and expanded Recent Transmissions; all three opening lines remained readable.
- Reloaded the page and continued the saved starting checkpoint; the starter vehicle, $250 cash and 100% vehicle condition were restored.
- Inspected 390×844 title/gameplay layouts and a 1280×720 gameplay layout. Clicked the visible narrow-screen USE control, confirmed vehicle exit, and observed its brake control become SPRINT on foot. Reset the temporary viewport override afterward.
- The captured browser console contained no errors or warnings during these checks.

Actual, unretouched browser captures are checked in: [desktop title](screenshots/title-v0.1.1.jpg), [1280×720 gameplay](screenshots/gameplay-v0.1.1.jpg), and [390×844 title](screenshots/mobile-v0.1.1.jpg). These are captures of the implementation, not concept art.

This was a **browser smoke test**, not a full browser P00 playthrough or a hardware performance benchmark. The complete mission route is covered by the simulation-level input test above. Physical gamepad testing, real-device multitouch, audio audition, sustained frame-time profiling, and the full hands-on route below remain open. In particular, no 60 fps or production performance claim is made. No substitute browser runtime, authentication bypass, or network-permission workaround was used.

## Hands-on acceptance route

1. Begin a new shift. Verify title layout, city lighting, legibility and audio levels at 1920×1080 and 1280×720. On a narrower display, inspect the touch controls and scrollable dialogs.
2. Drive from the waterfront compact to the west entrance of Rook & Venn. Stop in the marked bay and press the interact control. Confirm the first $80 payment and the Crown objective.
3. Drive to Blackglass, exit, walk to the Crown fleet sedan and enter. Confirm cancellation captions, alert and the responding patrol. Check that spawning stays outside the view at minimum and maximum zoom.
4. Escape using both the northern and waterfront routes in separate runs. Confirm search can be interrupted by renewed contact, and the yard remains the next objective after clearing.
5. Return to the yard and interact. Confirm the $450 completion payment, Red Book/cassette captions, completion panel and free roam. Reload and check that the payment is not repeated.
6. Repeat with the Crown deliberately wrecked. Recover its satchel on foot, clear the pursuit and return with another vehicle. Retry from a checkpoint and verify evidence remains safe.
7. Take an optional recovery ticket, deliver to the yard, repair a damaged vehicle, and test repeated witnessed crashes after P00. Check small bumps and unattended crashes do not invent a response.
8. Exercise pause, focus loss, map, radio, rebinding, graphics mode, subtitle size and reduced effects. Navigate title and settings with the controller, including range/select adjustments and returning from a focused field. Check touch cancellation and sprint on foot. Verify keyboard focus remains within dialogs, interrupted captions remain in Recent Transmissions, and settings persist after reload.
9. Open Pause → Performance check → Start capture & drive. After the three-second warm-up, drive the same route for 60 active seconds. Open the panel again, review the frame-time distribution and resource counts, then download the JSON. Repeat in the other graphics mode without mixing viewport/settings within one report. Record the actual device, browser, resolution, route and quality alongside the report. Geometry/texture counts are not memory bytes; use browser profiling tools for memory investigations. Do not use container logic-test timing as a gameplay benchmark.

## Production gates still open

Vehicle feel needs first-time player feedback; art direction needs continued review across the complete route; the sound needs an auditory mix pass. Traffic and pedestrians are intentionally simplified, P00 is compressed relative to the proposed 12–15 minute slice, and the current district is smaller than the full slice target. Combat, interiors, full campaign scripting, city streaming, cinematic performance/voice acting, robust authoring tools, native builds and target hardware remain future production work.

Preserve the driving, camera, evidence invariants and original Vesper Bay identity before expanding the content footprint.
