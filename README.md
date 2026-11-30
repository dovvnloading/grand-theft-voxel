# GRAND THEFT VOXEL

## LOW WATER

> Everybody in this city owes somebody. The dead are no exception.

**An original, single-player, top-down voxel crime game set in Vesper Bay, 1998.**

A repo driver returns to the streets of a dying industrial port and becomes the most valuable criminal in the city when she discovers that a decades-long redevelopment scheme was built on the bodies of her own neighborhood. Every faction wants the same evidence. Every favor has an interest rate. Every victory changes the streets.

Grand Theft Voxel is the repository/project name. **LOW WATER** is the proposed original game title; both are working names, subject to clearance. The project is an independent spiritual successor to the arcade freedom of 1990s overhead crime games, not an official Grand Theft Auto product, remake, or licensed adaptation.

## Project status

**Pre-production / narrative continuity v0.3 (editorial QA completed).** This is a design proposal, not a playable build. Engine, renderer, target hardware, team, budget and release date are not yet selected. The existing repository license is unchanged. No third-party assets, code, brands, characters, music or maps are included in this design package.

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

Documents 09–11 expand the existing canon rather than replace it: a playable cinematic treatment, eight optional crime novellas and a production-facing progression/continuity specification. The complete campaign retains 39 authored main mission variants (37 per route), plus E01 and 24 optional jobs. Story, characters and mission IDs are shared across the bible. The v0.3 continuity pass reconciles chronology, character motives, evidence custody, ending causality, mission dependencies and save/replay rules. See the narrative QA register for corrections and regression gates. Proposed dialogue and supporting characters remain subject to creative review and scope validation; no implemented gameplay or playtest result is claimed.

## Development principles

- Design documents are proposals until approved; code and tests, once present, are the source of truth for implementation.
- Main story facts and IDs are canonical within this draft. Content edits affecting those facts should update all dependent documents together.
- Prove driving, camera readability, police response and one emotionally consequential mission before building the city.
- All fictional crimes and enforcement systems use abstract game rules, not real-world procedures.
- Do not market the project as an official GTA entry or reuse protected content. Clear the title, art and audio rights before public release.

## License

See [LICENSE](LICENSE). Existing repository licensing is preserved; asset/music/title rights and contributor terms must be explicitly resolved before distribution.
