# GRAND THEFT VOXEL

## LOW WATER

### [PLAY LOW WATER IN YOUR BROWSER ↗](https://dovvnloading.github.io/grand-theft-voxel/)

The website opens the playable game. Choose **Explore Vesper Bay** for the six-district city, or start the opening campaign. This repository contains the source and design documentation.

> Everybody in this city owes somebody. The dead are no exception.

**An original, single-player, top-down voxel crime game set in Vesper Bay, 1998.**

A repo driver returns to the streets of a dying industrial port and becomes the most valuable criminal in the city when she discovers that a decades-long redevelopment scheme was built on the bodies of her own neighborhood. Every faction wants the same evidence. Every favor has an interest rate. Every victory changes the streets.

Grand Theft Voxel is the repository/project name. **LOW WATER** is the proposed original game title; both are working names, subject to clearance. The project is an independent spiritual successor to the arcade freedom of 1990s overhead crime games, not an official Grand Theft Auto product, remake, or licensed adaptation.

## Project status

**City expansion v0.4.0 / campaign through M03 / narrative continuity v0.3.** Vesper Bay now spans **1,064 × 884 metres** (0.94 km², about **9.1×** the previous playable area), with all six districts open, 306 buildings, 20 named landmarks and 143 intersections. The four story jobs remain playable alongside courier runs, taxi fares, street circuits, salvage, discoveries, garages and clinics.

**Play:** [LOW WATER on GitHub Pages](https://dovvnloading.github.io/grand-theft-voxel/) · **City expansion:** [PR #2](https://github.com/dovvnloading/grand-theft-voxel/pull/2) · **Vehicle fleet:** [PR #3](https://github.com/dovvnloading/grand-theft-voxel/pull/3).

GitHub Pages publishes the compiled game from `dist/` after the tests and production build pass on `main`. It does not render this README as the website. Browser saves belong to the site origin; a save from a different hosted address stays with that address.

### Explore the expanded city

Choose **Explore Vesper Bay** on the title screen. You begin with a working car and a marked first pickup at the ferry terminal. Press **M** to open the atlas, choose a dispatch ticket, then drive to its contact and **press E** to accept it. The city shift has separate rotating save slots from the campaign and Everybody Eats chapter.

- **12 repeatable contracts:** three courier runs, three taxi fares, three timed circuits and three salvage jobs. Routes cross districts; payments range from $220 to $800 plus a condition or time bonus.
- **Physical handoffs:** courier and taxi jobs keep the car you accepted them in and require stopped deliveries. Circuits use ordered gates. Salvage requires leaving the vehicle for collection and return. Wrecks, expired timers and heavily damaged taxi fares allow another attempt.
- **12 street finds:** recover records, lost objects and useful salvage on foot, each with a short local story and a one-time $60 reward.
- **6 paid services:** three vehicle repair locations and three first-aid stops. Repairs preserve accumulated job damage.
- **City life:** up to 54 moving traffic vehicles and 30 additional parked rides, selected from 105 civilian models with district weighting and placement checks; nearby sidewalk crowds react to fast cars and strikes, alongside visible contacts, service signs and record boxes.
- **Neighborhood character:** docks and ferry slips; Low Ward tenements, market and memorial; Switchyard garages and scrap stacks; civic offices and radio mast; Crown Hill terraces and gardens; Blackglass theaters, hotels and night stalls.

The atlas shows all districts, contract pickups, services, discovered records and your route. Active tickets retain their timer, next stop, required vehicle, damage and payments across checkpoints. City work is also available between campaign jobs after the prologue.

This remains an early playable game. The campaign ends after **M03 — Everybody Eats**. M04 onward, firearms, general enterable interiors, property ownership and extensive systemic civilian interactions remain future work. Street crowds are ambient; M03 guards and its companion use physical encounter simulation. The license is unchanged.

See [the city expansion and PR disposition](docs/17-city-expansion.md) for scope, architecture and verification.

### Four connected story jobs

| Job | What you do | Committed result |
| --- | --- | --- |
| **P00 — The Wrong Car** | Finish Denny’s ordinary repo, collect the Crown sedan, lose the pursuit and bring its satchel home. | $80 first delivery + $450 completion; the Red Book and cassette remain in Mara’s custody. M01 becomes available. |
| **M01 — Outstanding Balance** | Meet Tess at Bell Auto, recover her customer’s damaged hatchback from the docks and return it to Rook & Venn. A stranger asks about the Crown sedan. | $220 base + $80 careful-delivery bonus if preserved; Bell Auto repairs and M02 open. |
| **M02 — Harbor Rate** | Meet Vince and the Breakwater runner, take their freight van across the district, face a rival courier, and answer Lou’s call for help. | Keep the shipment for **$420 and +1 Breakwater trust**, or leave the bonus cargo, collect Lou and deliver at Mercer for **$300 and +3 trust**. Both routes establish the freight contact. |
| **M03 — Everybody Eats** | Meet Inez at Mercer, reach Kian inside Crown’s service yard and escort him out through the guarded entrance or south service gate. Kian follows, waits, boards a stopped car and exits with Mara. | **$400 and +4 Breakwater trust** for either approach; provisional Rook & Venn protection reduces yard repairs to **up to $25**. |

Open **Pause → Story & Contacts**, or use the link in the city atlas, to see completed jobs, the next contact, workshop access, freight standing and Breakwater trust. Jobs begin by visiting their contacts and using the interact control. M02 presents both consequences before the decision; selecting a route saves the choice, and you still finish its drive to earn the payment.

After M02, Inez’s M03 job becomes available at Mercer. The repeatable job loop also becomes **Breakwater freight work at $175 per delivery**, with newly issued contracts selecting appropriate vehicles from the dedicated freight pool. Before that unlock, the loop selects from recovery vehicles. M03’s approach follows what happens in the world: a guard alarm or a strike records confrontation; getting Kian clear without either records a quiet extraction. Payment is the same for both.

### Play the new chapter directly

Choose **Play Everybody Eats** on the title screen to start at Inez’s briefing with a ready car and consistent prior-story history. This chapter has its own three rotating save slots; starting or restarting it does not replace your campaign. **Continue Your Shift** resumes the normal campaign.

In the yard, cover blocks sight and suspicion builds before a guard commits. Aim with the mouse or right stick, strike when close, and dodge a visible windup. Hold sneak to reduce detection. Kian is a simulated person: he navigates around obstacles, can be asked to wait, and must reach a stopped car before boarding. A downed worker retries the committed encounter checkpoint.

### Your existing shift continues

Existing version 1 P00 and v0.2.0 campaign checkpoints remain readable. A completed Harbor Rate save resumes with M03 available. A completed prologue resumes with M01 available; an unfinished P00 resumes its prior story checkpoint. Campaign stages, mission vehicles, committed payments, the M02 decision, services and trust remain intact. M03 checkpoints also preserve Mara’s on-foot pose, guard/worker state and the car carrying Kian.

New checkpoints preserve the exact vehicle model, including retained city-contract and companion transports. Older saves without a model ID resolve to their original archetype models. A restricted vehicle already obtained through an authored scenario remains saveable without becoming eligible for random traffic.

Stop inside the marked bay and **press E** to finish a delivery. Story payments commit once. Wrecking an active campaign vehicle retries the last safe job checkpoint; the Crown sedan retains its separate satchel-recovery path. Three rotating browser slots preserve recent checkpoints and attempt an older valid save if the newest is unreadable. Checkpoints and preferences stay in that browser profile and origin and do not synchronize between devices.

### Run the game locally

Requires Node.js 22 or newer and a browser with WebGL 2 enabled. Production builds also use `tar` to include the corresponding source archive (standard on Linux, macOS and current Windows).

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Build and validation commands:

```sh
npm test
npm run build
npm run vehicles:qa -- --json dist/vehicle-qa-report.json
npm run preview
```

Game geometry, signs and audio are generated locally by the project. The local game has no required accounts, runtime asset CDNs, downloaded models, licensed soundtrack samples or external game backend. The hosted private preview may require ChatGPT sign-in.

### The expanded fleet

**177 original ground vehicles — 172 additions, 29 body families, 21 categories.** The roster spans small hatchbacks, family sedans, estates, muscle cars, sports cars, roadsters, SUVs, pickups, vans, bikes, scooters, taxis, trucks, buses, and specialist equipment.

- **105 models can appear in civilian traffic**, with 101 also eligible for ordinary parking. District weighting gives the docks, industrial streets, residential neighborhoods, and affluent/nightlife districts different mixes. The active population stays bounded; the catalogue is not spawned into the city all at once.
- **72 models remain reserved** for explicit missions, events, or emergency contexts: police variants, fire engines, ambulances, rescue units, SWAT carriers, riot vehicles, APCs, tanks, story vehicles, racing specials, monster trucks, and festival/exhibition vehicles. Routine pursuit selects only eligible police units at tiers 1–2.
- **Individual driving and physical dimensions:** model-specific acceleration, speed, grip, steering, brakes, mass, damage resistance, and seats. Long vehicles use their full collision footprint; one-seat rides cannot carry Kian or taxi passengers. The original story vehicle identities and older saves remain compatible.

Reserved vehicles have generated models and driving/save support through the explicit placement API. Their scenario tags do not add new missions or events. Tank weapons, towing/lifting machinery, and autonomous fire/EMS dispatch remain future work.

See the [complete 177-model roster](docs/vehicle-roster.md) and [vehicle architecture and placement guide](docs/18-vehicle-expansion.md). The [29-family contact sheet](docs/screenshots/vehicle-fleet.svg) is an offline orthographic geometry render, **not a gameplay capture**. Developers can inspect each model at `/tools/vehicle-showroom.html` after `npm run dev`; the showroom does not spawn vehicles into a saved game.

The [vehicle QA and review repair record](docs/19-vehicle-qa.md) documents compatibility fixes, animated wheel checks, fleet-wide road tests, controlled impacts, boundary placements, and six seeded city soaks. `npm run vehicles:qa` repeats the behavioral audit; GitHub Actions includes its JSON results in the browser-build artifact.

### Driving and controls

Drive, walk, sprint, change vehicles, and repair at the yard or Tess’s unlocked workshop. Each vehicle model has its own handling and condition response. Police use the shared vehicle simulation with pursuit AI. Navigate with the city atlas, objective markers, subtitles, and recent-transmission archive.

| Action | Keyboard | Standard gamepad |
| --- | --- | --- |
| Accelerate / brake / reverse | W / S | RT / LT |
| Steer | A / D | Left stick |
| Handbrake | Space | A |
| Walk / sprint | WASD / Shift | Left stick / A |
| Aim on foot | Mouse | Right stick |
| Strike | Left click or F | RT on foot |
| Dodge | Space on foot | B on foot |
| Sneak | Hold C | Hold LT on foot |
| Companion follow / wait | Q | X on foot |
| Enter, exit, deliver, repair | E | Y |
| Map / journal | M or Tab | View |
| Pause | Escape | Menu |
| Radio music toggle | R | X while driving |
| Camera zoom | + / − or scroll | LB / RB |

Controller menus use the D-pad or left stick, **A** to select, **B** to return, and left/right to adjust settings. Touch braking becomes sprint on foot. Settings include remapping, volume, subtitle size, steering sensitivity, graphics quality and reduced effects.

**Current scope:** six open city districts, 12 repeatable city contracts, 12 street finds and six paid services; a 177-model vehicle catalogue with 105 ambient-eligible and 72 reserved models; P00 through M03 and optional recovery/freight work; arcade pursuit and traffic; close combat, stealth and a physical companion; one accessible worker shelter. M04 onward, firearms, vehicle weapons/machinery, a general interior system, deeper civilian simulation, recorded performances and native/console builds remain future development. Implementation details are in [the vehicle expansion](docs/18-vehicle-expansion.md), [city expansion](docs/17-city-expansion.md), [campaign record](docs/16-act-i-campaign.md), [engine architecture](docs/14-engine-architecture.md), [asset/audio provenance](docs/13-audio-and-asset-provenance.md) and [validation history](docs/15-first-playable-validation.md).

### Earlier build captures

The images below are actual **v0.1.1 captures**, before M01/M02, the story journal and contacts were added. They show the established visual direction rather than the current campaign interface.

![LOW WATER v0.1.1 — historical browser title capture](docs/screenshots/title-v0.1.1.jpg)

[Historical gameplay at 1280×720](docs/screenshots/gameplay-v0.1.1.jpg) · [historical narrow title at 390×844](docs/screenshots/mobile-v0.1.1.jpg).

## Full-game target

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

### Implementation records

| Document | Purpose |
| --- | --- |
| [13 — Asset and audio provenance](docs/13-audio-and-asset-provenance.md) | Original sources, dependencies and distribution notices |
| [14 — Engine architecture](docs/14-engine-architecture.md) | Runtime modules, browser stack and implementation boundaries |
| [15 — Validation history](docs/15-first-playable-validation.md) | Automated coverage and observed browser checks by version |
| [16 — Act I campaign](docs/16-act-i-campaign.md) | Implemented M01–M03, physical extraction, services, persistence and remaining scope |
| [17 — City expansion](docs/17-city-expansion.md) | Six-district world, city contracts, persistence, scaling and PR disposition |
| [18 — Vehicle fleet expansion](docs/18-vehicle-expansion.md) | 177 models, civilian and reserved placement, procedural bodies, physics and save compatibility |
| [19 — Vehicle review repairs and QA](docs/19-vehicle-qa.md) | Review reproductions, legacy fixtures, repeatable-ticket persistence, animated geometry and reproducible fleet audits |
| [Complete vehicle roster](docs/vehicle-roster.md) | Every model ID, category, body, speed, seats and mission/event/emergency permissions |

**Spoiler warning:** Documents 02–05 and 09–12 disclose the entire story.

### Narrative expansion and continuity v0.3

Documents 09–11 expand the existing canon rather than replace it: a playable cinematic treatment, eight optional crime novellas and a production-facing progression/continuity specification. The complete campaign retains 39 authored main mission variants (37 per route), plus E01 and 24 optional jobs. Story, characters and mission IDs are shared across the bible. The v0.3 continuity pass reconciles chronology, character motives, evidence custody, ending causality, mission dependencies and save/replay rules. See the narrative QA register for corrections and regression gates. These documents describe the intended campaign; the runtime currently implements P00 and the first three Act I jobs, M01 through M03, described above. Proposed dialogue and supporting characters remain subject to creative review and scope validation.

## Development principles

- Design documents are proposals until approved; code and tests, once present, are the source of truth for implementation.
- Main story facts and IDs are canonical within this draft. Content edits affecting those facts should update all dependent documents together.
- Prove driving, camera readability, police response and one emotionally consequential mission before building the city.
- All fictional crimes and enforcement systems use abstract game rules, not real-world procedures.
- Do not market the project as an official GTA entry or reuse protected content. Clear the title, art and audio rights before public release.

## License

See [LICENSE](LICENSE). Existing repository licensing is preserved; asset/music/title rights and contributor terms must be explicitly resolved before distribution.
