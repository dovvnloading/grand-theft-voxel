# 15 — First playable validation and next gates

**LOW WATER · Engine pass 0.1 · November 29, 2026**

This record distinguishes implemented behavior, automated observations, and checks that could not be completed in this workspace. It does not certify the full vertical-slice exit criteria in document 08.

## Completed implementation

The repository contains the P00 driving/repo/pursuit/return loop, checkpointed evidence and payments, a compact authored district, five vehicle archetypes, on-foot movement, contextual interactions, traffic, repair, optional recovery work, and post-prologue witnessed-collision pursuit escalation. Rendering includes original voxel models, material batching, an overhead orthographic camera, wet-light approximations, harbor water, rain, bloom, damage effects and a full game interface. Audio and radio music are generated from original procedural sources; dialogue is captioned rather than recorded.

## Automated checks

Run `npm ci`, `npm test`, and `npm run build`. The production build includes TypeScript checking, Vite compilation, a corresponding-source archive, the existing project license, and the Three.js license notice. GitHub Actions is configured to run tests and produce a build artifact after the branch is published.

The regression suite covers:

- Deterministic simulation from a fixed input recording and seed.
- Distinct acceleration, braking before reverse, handbrake grip and finite physics.
- Collision containment, bounded damage, normalized on-foot motion and interaction edges.
- P00 state transitions, real AI arrest, search/clear behavior, and exactly-once payments.
- A wrecked Crown sedan, recoverable satchel, evidence preservation and checkpoint retry.
- Patrols outside an explicit camera envelope, deferred spawns when no lane is outside the view, and bounded population.
- Witnessed repeated hard collisions producing tier 1/2 after P00, with minor, unwitnessed, obstructed and isolated impacts excluded.
- Twenty-four optional deliveries without reward duplication or unbounded entity/event growth.
- Save round trips, unsupported/malformed/contradictory saves, fallback slots, protected copies of unreadable bytes and storage failure.
- Authored footprint validity, spawn clearance, driveway-aware map routes and two clear escape circuits.
- Actor resource ownership and disposal without invalidating surviving models.

Tests run in Node in the development container. These checks validate logic and resource contracts; they do not establish visual quality, controller ergonomics, an auditioned audio mix, or a frame-rate target.

## Browser and performance verification boundary

The managed preview CLI returned `preview relay unavailable: No such file or directory` from both start and status. The private hosted deployment succeeded. The cloud browser reached the site's ChatGPT sign-in page, then the OpenAI sign-in form; no signed-in session was available to enter the game. The site remains private. Browser credentials were not requested merely to complete this engineering pass.

Consequently, this delivery does **not** claim a completed browser playthrough, screenshot-based visual approval, physical-controller/touch testing, or a measured 60 fps result. No substitute browser runtime or network-permission workaround was used. Those are explicit review gates for the owner-accessible build or a local checkout.

## Hands-on acceptance route

1. Begin a new shift. Verify title layout, city lighting, legibility and audio levels at 1920×1080 and 1280×720. On a narrower display, inspect the touch controls and scrollable dialogs.
2. Drive from the waterfront compact to the west entrance of Rook & Venn. Stop in the marked bay and press the interact control. Confirm the first $80 payment and the Crown objective.
3. Drive to Blackglass, exit, walk to the Crown fleet sedan and enter. Confirm cancellation captions, alert and the responding patrol. Check that spawning stays outside the view at minimum and maximum zoom.
4. Escape using both the northern and waterfront routes in separate runs. Confirm search can be interrupted by renewed contact, and the yard remains the next objective after clearing.
5. Return to the yard and interact. Confirm the $450 completion payment, Red Book/cassette captions, completion panel and free roam. Reload and check that the payment is not repeated.
6. Repeat with the Crown deliberately wrecked. Recover its satchel on foot, clear the pursuit and return with another vehicle. Retry from a checkpoint and verify evidence remains safe.
7. Take an optional recovery ticket, deliver to the yard, repair a damaged vehicle, and test repeated witnessed crashes after P00. Check small bumps and unattended crashes do not invent a response.
8. Exercise pause, focus loss, map, radio, rebinding, graphics mode, subtitle size and reduced effects. Verify keyboard focus remains within dialogs and all settings persist after reload.
9. Profile a sustained drive on named reference hardware: resolution, quality, median/p95/p99 frame times, peak entities, draw calls and memory before/after repeated jobs. Do not use container logic-test timing as a gameplay benchmark.

## Production gates still open

Vehicle feel needs first-time player feedback; the art needs an actual rendered composition review; the sound needs an auditory mix pass. Traffic and pedestrians are intentionally simplified, P00 is compressed relative to the proposed 12–15 minute slice, and the current district is smaller than the full slice target. Combat, interiors, full campaign scripting, city streaming, cinematic performance/voice acting, robust authoring tools, native builds and target hardware remain future production work.

Preserve the driving, camera, evidence invariants and original Vesper Bay identity before expanding the content footprint.
