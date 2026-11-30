# 15 — Playable build validation history

**LOW WATER · Campaign v0.2.0 · November 30, 2026**

The current content milestone is a connected **P00 → M01 → M02** campaign. This record separates its automated coverage from browser observations on earlier builds. The next development pass is M03, described in [the campaign record](16-act-i-campaign.md) and [roadmap](08-production-roadmap.md).

## Current campaign checks

The final local regression run passed **73 of 73 tests**. M01 adds Tess’s damaged-car recovery, condition bonus, stranger scene and workshop. M02 adds the freight van, rival interception, explicit cargo-or-partner choice, different deliveries and trust outcomes, and repeatable freight work. Existing P00 saves continue without resetting cash or evidence.

Run from the repository root with Node.js 22 or later:

```sh
npm ci
npm test
npm run build
```

The build checks TypeScript, compiles the static game and packages corresponding source with the project license and Three.js notice. GitHub Actions runs tests and builds for [draft PR #2](https://github.com/dovvnloading/grand-theft-voxel/pull/2); use the results for the relevant commit when reviewing the current build.

| Coverage | Repository evidence |
| --- | --- |
| M01/M02 gameplay | [campaign.test.ts](../tests/campaign.test.ts): progression, contract vehicles, condition reward, both Harbor outcomes, workshop service, recovery and freight work. |
| Campaign persistence | [campaign-save.test.ts](../tests/campaign-save.test.ts): legacy P00 migration, committed stages and both outcomes, exact mission-vehicle damage/position, replay without duplicate payments, lost-bonus persistence, invalid-state rejection and older-slot fallback. |
| Complete P00 route | [playthrough.test.ts](../tests/playthrough.test.ts): only driving, braking, walking and interaction inputs, with live traffic and a responding patrol; verifies delivery, escape, return, payments, evidence and reload without relocating actors or advancing mission flags. |
| Shared systems | Deterministic physics, pursuit and Crown-satchel recovery; mission/service clearance and driveway routes; storage fallback; input and audio lifecycle; model/camera contracts; optional capture timing. |

Tests run in Node. They establish simulation and data behavior, not a rendered browser campaign playthrough, physical-device ergonomics, an auditioned mix or target-hardware frame rates. The current campaign must be judged on its own build; historical screenshots do not establish that M01/M02 were played in the browser.

## Historical v0.1.2 — routing and capture

The v0.1.2 local suite passed **61 tests**. That pass added driveway-aware map/pursuit routes, a patrol-entering-the-yard regression, dynamic target routes and optional local frame-time capture.

The hosted browser check observed v0.1.2, started a capture, paused and inspected a partial report. The browser download attempt timed out, so a saved JSON download was not verified. It did **not** complete a full browser mission playthrough or establish a hardware performance result. This is the completed observation record for that pass.

## Historical v0.1.1 — browser smoke check

The earlier pass improved exact handover, Crown persistence, wreck recovery, save fallback, controller menus, remapping, touch sprint, model animation, pause behavior and the transmission archive. The connected browser observed:

- Title and city rendering, basic driving/braking/steering, vehicle exit and walking, with corresponding HUD changes.
- Pause, graphics settings, interact-key rebinding and restoration, the atlas and recent transmissions.
- Reload of the saved starting checkpoint with $250 and the undamaged starter vehicle.
- Desktop and narrow layouts, a clicked touch USE control and the on-foot SPRINT label; no console errors or warnings during those checks.

The [title](screenshots/title-v0.1.1.jpg), [1280×720 gameplay](screenshots/gameplay-v0.1.1.jpg) and [390×844 title](screenshots/mobile-v0.1.1.jpg) images are actual **historical v0.1.1 captures**, before M01/M02, their contacts and the story journal. This was a smoke check, not a complete mission route or performance benchmark.

## Next development

Build **M03 — Everybody Eats**: Inez’s Mercer introduction, worker extraction with an alternate route, checkpointed companion state and provisional protection of the existing Rook & Venn yard. Keep both M02 choices viable and carry forward their payments, trust and evidence.

Full-route browser playback, controller/touch feedback, audio listening and device measurements continue alongside content development. The compact district and simplified traffic remain implementation boundaries. No 60 fps, complete campaign or release-readiness claim is made.
