# GRAND THEFT VOXEL

## LOW WATER

> Everybody in this city owes somebody. The dead are no exception.

**An original, single-player, top-down voxel crime game set in Vesper Bay, 1998.**

A repo driver returns to the streets of a dying industrial port and becomes the most valuable criminal in the city when she discovers that a decades-long redevelopment scheme was built on the bodies of her own neighborhood. Every faction wants the same evidence. Every favor has an interest rate. Every victory changes the streets.

Grand Theft Voxel is the repository/project name. **LOW WATER** is the proposed original game title; both are working names, subject to clearance. The project is an independent spiritual successor to the arcade freedom of 1990s overhead crime games, not an official Grand Theft Auto product, remake, or licensed adaptation.

## Project status

**First playable engine pass v0.1.2 / narrative continuity v0.3.** The repository now contains a playable browser implementation of **P00 — The Wrong Car**: an authored voxel district, overhead driving, on-foot movement, traffic, pursuit, mission checkpoints, repair and optional recovery contracts. TypeScript owns the deterministic simulation; Three.js renders the city. This is an engine spike and the first playable slice, not the complete campaign or a claim that the production quality gates below have been met. Target hardware and the final native production engine remain open decisions. The existing repository license is unchanged.

![LOW WATER v0.1.1 — actual browser title capture](docs/screenshots/title-v0.1.1.jpg)

Earlier v0.1.1 build captures: [gameplay at 1280×720](docs/screenshots/gameplay-v0.1.1.jpg) · [narrow title at 390×844](docs/screenshots/mobile-v0.1.1.jpg).

### Run the first playable

Requires Node.js 22 or newer and a browser with WebGL 2 enabled. Production builds also use `tar` to include the corresponding source archive (standard on Linux, macOS and current Windows).

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Production and validation commands:

```sh
npm test
npm run build
npm run preview
```

All game geometry, signs and audio are generated locally by the project. There are no required game accounts, runtime asset CDNs, downloaded models, licensed soundtrack samples or paid services in the local build. Once dependencies are installed, the local development and production builds run without an external game backend. Checkpoints and preferences are stored in the browser on that origin; they do not synchronize between devices.

### What is playable

- Finish Mara's ordinary repossession delivery at Rook & Venn, collect the Crown sedan in Blackglass, break a pursuit, and bring it home for the Red Book/cassette reveal.
- Drive five distinct vehicle archetypes in the simulation, with acceleration, reverse, tire grip, handbrake, collision response and damage. The accessible cars include compact, sedan, coupe and van; patrol vehicles are driven by the pursuit AI.
- Walk, sprint, enter/exit vehicles, recover the story satchel from a wreck, repair at the yard, and restore a safe checkpoint.
- Explore the district after P00 and take repeatable recovery work for $175 per delivery.
- Read the city atlas, mission recap and subtitles; use keyboard, touch controls or a standard gamepad; change bindings, volume, subtitle size, steering sensitivity, graphics quality and reduced effects.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate / brake / reverse | W / S | RT / LT |
| Steer | A / D | Left stick |
| Handbrake | Space | A |
| Walk / sprint | WASD / Shift | Left stick / A |
| Enter, exit, deliver, repair | E | Y |
| Map / journal | M or Tab | View |
| Pause | Escape | Menu |
| Radio music toggle | R | X |
| Camera zoom | + / − or scroll | LB / RB |

Controller menus use the D-pad or left stick, **A** to select, **B** to return, and left/right to adjust settings. Touch braking also becomes sprint while on foot.

Stop inside the marked bay and **press E** to finish a delivery. Breaking sight and staying clear ends a pursuit. Story-critical payments commit once, and three rotating browser saves preserve the latest safe checkpoint. A reload during an uncommitted chase returns to the last safe story checkpoint. Unreadable saves are preserved and an older valid slot is attempted.

### Quality pass 03 — routes and performance capture

Map guidance and patrols now share routes through the actual tow-yard and Crown-lot entrances. Moving inside the yard or leaving a mission car near a fence no longer draws a route through the fence or garage. Responding patrols can use the yard entrance; short approaches also respect low physical barriers.

Pause and choose **Performance check** to record a drive: three seconds of warm-up, then 60 seconds of active gameplay. The report includes median/p95/p99 frame times, average FPS, slow frames, simulation time dropped, and rendering resource/vehicle counts. Pauses are excluded; changing the viewport or graphics settings stops the capture so measurements do not mix conditions. Download the JSON report from that panel. Collection is optional and local to the tab; no report is sent automatically. Add the device and browser details when sharing measurements.

The previous pass's animation, controller menus, remapping, dialogue archive, checkpoint recovery and save fallback protections remain in place. Regression tests include the complete input-driven P00 route, a patrol entering the yard, dynamic mission-car routes and measurement timing. See [the validation record](docs/15-first-playable-validation.md) for the evidence and remaining hands-on gates.

**Current boundaries:** one compact district, one prologue, abstract arcade pursuit and simplified traffic. No full campaign, combat system, interiors, native executable, console build, multiplayer, recorded voice acting or final hardware performance certification is claimed. The broader documents remain design targets. See [engine architecture](docs/14-engine-architecture.md), [asset/audio provenance](docs/13-audio-and-asset-provenance.md), and [validation and hands-on acceptance](docs/15-first-playable-validation.md). The deployed build passed a connected-browser smoke test covering rendering, controls, settings, rebinding, atlas/transcripts, starting-checkpoint reload and desktop/narrow layouts. A full browser mission playthrough, physical-device input testing, audio audition and hardware frame-time profiling remain open.

## The game

| | Target |
| --- | --- |
| Setting | Vesper Bay, a fictional American Atlantic industrial port, October 1998 |
| Protagonist | Mara Venn, 31, repossession driver and former municipal dispatch runner |
| Genre | Open-world crime sandbox / neo-noir action thriller |
| Perspective | True overhead orthographic gameplay, stylized 3D voxels; authored cinematic reframing |
| Mode | Offline single-player; controller and keyboard/mouse |
| Audience | Adults; intended M / 18+ content, not an assigned rating |
| Campaign | Prologue, six acts, three mutually exclusive finales and one variable playable epilogue |
| Content budget | 39 authored main-mission variants; 37 played on one route, plus epilogue; 24 authored side jobs proposed |
| Runtime | 15–20 hours story; 25–35 hours completion target, unvalidated |
| World | Six interconnected districts; compact, handcrafted, dense and reactive |
| Commercial philosophy | Complete premium experience; no paid progression, live-service obligations or required online login |

## Five promises

1. **The car is the character's second body.** Immediate, weighty, expressive arcade driving; dramatic escapes, wrecks and stolen opportunities.
2. **A city with a memory.** Factions, dispatch, traffic, local shops, streets and radio reflect what happened, not merely the current waypoint.
3. **Crime has an economy.** Money, loyalty, favors, access and exposure buy different kinds of power.
4. **Cinema from above.** Performance, composition, sound and playable set pieces—not a third-person movie interrupted by a top-down minigame.
5. **No clean hands.** Violence, addiction, institutional abuse, exploitation, grief, sex work, corruption and vulgar satire belong to the world; their consequences are authored rather than moralized. All sexual situations involve adults; presentation is non-explicit.

## Design bible

Read in this order. Documents share stable mission IDs and world state conventions.

| Document | Purpose |
| --- | --- |
| [01 — Creative vision](docs/01-creative-vision.md) | Pillars, identity, tone, scope, cinematic language |
| [02 — Story bible](docs/02-story-bible.md) | Full plot, flood conspiracy, acts, endings and theme |
| [03 — Characters](docs/03-characters.md) | Cast dossiers, relationships, voice and character arcs |
| [04 — City, factions and lore](docs/04-world-and-factions.md) | Geography, history, criminal ecosystem, district changes |
| [05 — Campaign and mission design](docs/05-campaign-and-missions.md) | Complete mission spine, choices, progression gates, side stories |
| [06 — Gameplay systems](docs/06-gameplay-systems.md) | Driving, combat, wanted, economy, AI, progression, UI and save rules |
| [07 — Art, sound and cinematic direction](docs/07-art-audio-cinematics.md) | Visual identity, voxels, camera, radio, scene grammar |
| [08 — Production and vertical slice](docs/08-production-roadmap.md) | Technical hypotheses, milestone exit gates, QA and scope risks |
| [09 — Cinematic campaign treatment](docs/09-cinematic-campaign-treatment.md) | Scene-by-scene story treatment, playable set pieces, original dialogue and three finales |
| [10 — Rivalries and side stories](docs/10-rivalries-and-side-stories.md) | Interlocking faction conflicts, supporting cast and all 24 side-story episodes |
| [11 — Player progression and narrative state](docs/11-progression-and-narrative-state.md) | Complete mission graph, progression, consequences, branch safeguards and QA cases |
| [12 — Narrative QA register](docs/12-narrative-qa.md) | 20 resolved continuity defects, evidence ledger, branch invariants and outstanding runtime QA |

**Spoiler warning:** Documents 02–05 and 09–12 disclose the entire story.

### Narrative expansion and continuity v0.3

Documents 09–11 expand the existing canon rather than replace it: a playable cinematic treatment, eight optional crime novellas and a production-facing progression/continuity specification. The complete campaign retains 39 authored main mission variants (37 per route), plus E01 and 24 optional jobs. Story, characters and mission IDs are shared across the bible. The v0.3 continuity pass reconciles chronology, character motives, evidence custody, ending causality, mission dependencies and save/replay rules. See the narrative QA register for corrections and regression gates. These documents describe the intended campaign; the runtime currently implements only the P00 slice described above. Proposed dialogue and supporting characters remain subject to creative review and scope validation.

## Development principles

- Design documents are proposals until approved; code and tests, once present, are the source of truth for implementation.
- Main story facts and IDs are canonical within this draft. Content edits affecting those facts should update all dependent documents together.
- Prove driving, camera readability, police response and one emotionally consequential mission before building the city.
- All fictional crimes and enforcement systems use abstract game rules, not real-world procedures.
- Do not market the project as an official GTA entry or reuse protected content. Clear the title, art and audio rights before public release.

## License

See [LICENSE](LICENSE). Existing repository licensing is preserved; asset/music/title rights and contributor terms must be explicitly resolved before distribution.
