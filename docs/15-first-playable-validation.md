# 15 — Playable build validation history

**LOW WATER · Campaign v0.3.0 · November 30, 2026**

The current content milestone is **P00 → M01 → M02 → M03**. Everybody Eats adds a physical guard/worker encounter in the east quay expansion. This record separates simulation checks from rendered browser observations. Current mechanics and remaining scope are in [the campaign record](16-act-i-campaign.md) and [roadmap](08-production-roadmap.md).

## Current campaign checks

M03’s [actor checks](../tests/actors.test.ts) exercise a quiet extraction using movement and interaction inputs, physical companion boarding, the drive to Mercer and an on-foot handoff. They also exercise real guard engagement, aimed strikes, dodge, retreat, cover and worker-down recovery. The separate chapter factory supplies the authored starting history; the route does not relocate actors or set mission outcomes while playing.

[Campaign-save checks](../tests/campaign-save.test.ts) cover legacy M02 completion migration, player pose, actor state, vehicle attachment, completion payments and protected-yard service. [Storage checks](../tests/storage.test.ts) verify that chapter rotation/fallback does not modify campaign slots. Input checks cover contextual controller actions and keyboard action edges.

The production build compiles TypeScript and the static game. The full regression suite remains a compatibility gate for the earlier missions. None of these checks substitutes for judging the encounter in the rendered game.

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
| Campaign persistence | [campaign-save.test.ts](../tests/campaign-save.test.ts): legacy P00/M02 migration, committed stages, exact mission vehicles, M03 actor/player/transport state, one-time payments, protected service, invalid-state rejection and older-slot fallback. |
| Complete P00 route | [playthrough.test.ts](../tests/playthrough.test.ts): only driving, braking, walking and interaction inputs, with live traffic and a responding patrol; verifies delivery, escape, return, payments, evidence and reload without relocating actors or advancing mission flags. |
| Shared systems | Deterministic physics, pursuit and Crown-satchel recovery; mission/service clearance and driveway routes; storage fallback; input and audio lifecycle; model/camera contracts; optional capture timing. |

Tests run in Node. They establish simulation and data behavior, not a rendered browser campaign playthrough, physical-device ergonomics, an auditioned mix or target-hardware frame rates. The current campaign must be judged on its own build; historical screenshots do not establish that the new encounter was played in the browser.

## Historical v0.2.0 — first campaign continuation

The v0.2.0 local regression run passed 73 tests and its GitHub Actions build passed. M01 added Tess’s recovery and workshop. M02 added freight, a rival courier, the explicit cargo-or-partner decision and saved service/trust consequences. The browser check observed the published title and Story & Contacts screen; it did not complete those missions through browser controls.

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

The next authored job is **M04 — Siren Test**, Tess’s circuit and emergency detour. Full browser route playback, controller/touch feedback and sound audition remain useful alongside content development. M03 establishes the first physical companion/combat encounter; it does not establish the full campaign, a general interior system or release readiness.
