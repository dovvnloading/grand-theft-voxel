# 07 — Production, technical direction and vertical slice

Status: pre-production proposal v0.1. The repository began with a placeholder README and LICENSE. No engine, language, platform certification, funding, staffing or playable build has been established. This is a stage-gated design-to-production plan for AAA-level craft, not a promise of AAA staffing, budget or release date. Validate before scaling.

## 1. Scope principle: make one exceptional street first

The most dangerous failure mode is building a giant voxel city before discovering that driving feels bad. A technically impressive map, thousands of vehicles and an ambitious script are worthless if the overhead camera conceals traffic or every collision feels random.

First prove the control loop. Then prove the city. Then prove one emotionally consequential mission. Only then authorize full content production.

**North star:** a player can describe a memorable unscripted chase, recognize a street on their second visit, and explain why a character's choice mattered. All three must be possible in the same build.

## 2. Engineering decisions — proposed, not yet selected

Evaluate a small same-feature spike in two shortlisted engines. Do not choose solely from online benchmarks. Compare authoring time, overhead camera, 3D physics/traffic, large-scene streaming, voxel asset import, rendering profile, profiling/debugging, build distribution, licenses, team competence and console path.

| Option | Potential fit | What must be proven |
| --- | --- | --- |
| Godot 4.x / GDScript or C# | lean iteration, open tooling, good fit for small independent team | dense 3D city performance, traffic/nav tooling, streaming, target-platform path |
| Unity / C# | mature content workflow, broad tooling and experienced developer pool | current licensing fit, runtime scene cost, deterministic-enough vehicle feel, asset pipeline |
| Unreal / C++ and Blueprint | cinematic tools, advanced rendering, larger-team pipeline | overhead-scale performance, build size, iteration cost, whether visual complexity is worth it |
| Custom engine | maximum control | justified only by a proven blocker in available engines; not the default |

No commitment to a specific version or license term in this document. Verify current terms and platform requirements before adoption. Recommend first spike on Godot and Unity if starting small; include Unreal if team expertise or existing pipeline makes it a serious contender. Use the exact same micro-map, vehicle input, collision tests and traffic count. Record results in an architecture decision record.

### Proposed architecture boundaries

- **Input / player:** action maps and context transitions; player controller delegates to on-foot and vehicle control.
- **Vehicle:** handling config, force/kinematic arcade model, collision proxy, damage, ownership; decoupled from voxel render mesh.
- **Camera:** zoom/lookahead/occlusion; separate from vehicle physics.
- **World:** chunk lifecycle, road graph, pedestrian graph, authored overlays, terrain and static collision, district services.
- **Simulation:** traffic and pedestrians, local perception, encounter actors, police heat, faction state, event director; budgets by tier.
- **Mission runtime:** objective state machine, typed conditions/actions, checkpoint transaction, spawn registry, dialogue triggers and guaranteed fallback resources.
- **Narrative:** evidence journal, actor knowledge, relationship flags, scene/radio lookup, authored date.
- **Economy / garage:** cash ledger, unique reward IDs, owned vehicles, recovery and upgrades.
- **Presentation:** HUD, map, captions, pager, audio mixer, cinematic track.
- **Persistence:** versioned schema, atomic writes, migration, backups, separate replay/After Hours snapshots.
- **Tools / QA:** data validators, map editor overlays, encounter replay, performance and regression harnesses.

No layer may directly alter story flags outside the mission transaction interface. World systems emit typed events such as vehicle_entered, objective_reached, witness_alerted and district_changed. Mission director subscribes and owns completion. Keep engine-specific components at edges where practical; avoid an abstract engine framework before making a playable car.

### Content schema sketch (engine-neutral, illustrative)

    MissionDefinition
      id: M06
      title: Blue Receipt
      prerequisites: [M05_complete]
      start: OLD_MERCY_PAYPHONE_02
      phases:
        - id: acquire
          objective: acquire_protected_prop
          resources: [municipal_sedan]
          checkpoint: true
        - id: escape
          objective: evade
          fallback: neutral_spare_vehicle
          checkpoint: true
        - id: deliver
          objective: drive_to
          target: KNOX_GARAGE
        - id: decision
          objective: choose_branch
          options: [sell_original, retain_original]
        - id: witness
          objective: escort
          target: IRIS_APARTMENT
      completion:
        reward_id: main_M06
        cash: 350
        flags: [receipt_copy, M06_complete]
        world_delta: open_dock_job_access
      dialogue: [M06_brief, M06_receipt, M06_iris]
      recovery: restore_latest_checkpoint

Validation at build time: unique IDs, no unresolved references, valid road/vehicle routes, dialogue/caption availability, explicit failure/recovery, no impossible prerequisite cycles, valid reward IDs, mandatory evidence invariants, fallback paths for absent allies. Mission IDs and sequence in [campaign](04-campaign.md). If a story edit changes facts, update narrative, mission data and affected state tests in the same change.

## 3. World and render implementation

Use a finite handcrafted city with streaming cells, not a per-voxel infinite terrain engine. Chunk dimensions start at 64–128 m and are validated against camera span, load latency and visibility. Each cell contains baked static meshes/collision, street graph links, nav data, prop spawn points, interiors and layer references. Shared voxel art exports optimized merged meshes or instanced batches; reserve dynamic voxel changes for selected props and visual vehicle damage. Don't render one draw call or rigidbody per voxel.

Design streets with a lane graph and intersection nodes; vehicle AI follows routes with local avoidance and recovery. Pedestrian nav separate from vehicle roads. Bridge crossings use elevation/layer IDs to avoid false intersections. City editor should visualize lanes, turn restrictions, crosswalks, spawn volumes, mission anchors, occlusion regions, streaming bounds, alternate escape routes and district changes.

World layers:
1. base static geometry and persistent landmarks;
2. act overlay (closures, repaired/damaged buildings, signage);
3. mission overrides (temporary actors, traffic and scripted barriers);
4. local runtime damage and events (bounded persistence);
5. ending or labeled After Hours overlay.

Priority and restoration explicitly defined; never destroy a base landmark merely because a mission adds a ruined version. Author scene overrides as data and test every transition from checkpoint and free roam. Critical path graph remains connected.

### Initial performance targets

These are goals for a chosen reference PC after hardware profiling, not measured benchmarks. Pick and publish minimum/reference hardware during prototype.

- 60 fps at 1080p reference target, 16.7 ms frame budget; 30 fps low-spec fallback target.
- Avoid frame-time spikes above 33 ms during normal driving; define acceptable streaming hitch threshold and measure p95/p99.
- Stable camera/physics update at fixed simulation tick, interpolated render; compare 30/60/120 fps input behavior.
- 25–40 local vehicles, 40–80 pedestrians and 8–12 encounter actors as starting density goals; scale budgets to measured capacity.
- Streaming preload radius based on maximum vehicle speed and measured load time; offscreen cleanup with hysteresis.
- No unbounded memory or actor count growth during a 60-minute free roam soak.
- Record CPU/GPU frame times, memory, draw calls, active actors, physics steps and load spikes. Do not optimize by removing basic readability.

If necessary, reduce lighting effects, distant simulation density, prop detail and world size before reducing core handling quality or mission responsiveness.

## 4. Vertical slice — a playable proof of the game

Slice should take approximately 25–40 minutes first play, plus optional free roam. A curated portion of Old Mercy and a connected Ward Six street; 3–5 detailed blocks, garage cutaway, Lantern facade, payphone, impound yard, two alternate escape routes, one bridge/rail arch, day/dusk/night variant. Use 4 vehicle archetypes (compact, sedan, muscle coupe, van), 3 NPC families and 1 basic weapon archetype. Full-city scaffolding only, no empty giant map.

### Slice mission sequence

A condensed proof, not a change to full campaign numbering:
1. **M01 Last Fare** — opening, walk/drive, garage, everyday traffic, radio, first conversation.
2. **M02 Impounded** — vehicle acquisition, heat and pursuit, damage/repair, two route approaches, checkpoint and payout.
3. **M06 Blue Receipt** — compact standalone adaptation: receipt discovery, Iris handoff, sell/retain decision with fixed copy, radio reaction, story hook. Include a test-only prerequisite override in the slice manifest so M03–05 are not falsely marked canon complete in production saves.

Free roam tests: traffic and pedestrians respond; one timed driving challenge, one taxi/tow delivery, one rival event; vehicle acquisition and garage recovery; save/load. Story scenes use original placeholder voice or captions, with a short polished recorded performance for opening/receipt if budget allows.

### Slice acceptance checklist (exit gate)

- [ ] Clean checkout builds and launches on documented reference platform.
- [ ] Keyboard/mouse and controller complete all three missions; fully remappable core actions.
- [ ] First-time player enters/drives within three minutes without facilitator.
- [ ] Handling feels deliberate across four classes; common curb/collision does not routinely immobilize player.
- [ ] Camera exposes approaching intersections, no hidden essential route under roofs, stable zoom during entry/exit.
- [ ] At least two viable M02/M06 chase routes; no police spawning in view or knowing player location without game signal.
- [ ] Pursuit starts/ends predictably; suspicion, active pursuit and escape UI understandable to at least 80% of first-time test group.
- [ ] Failed checkpoint restores critical NPCs, vehicle and props; no duplicated payout after 20 restart/reload cycles.
- [ ] Zero cash, destroyed starter vehicle and hostile reputation cannot block slice.
- [ ] M06 both choices preserve receipt copy and correct cash/trust state.
- [ ] City looks coherent in overhead view day and night; at least one meaningful radio response and world-state visual change.
- [ ] Subtitles, high contrast, reduced shake/flashes and assistance tested; essential information not color/audio-only.
- [ ] Performance targets evaluated on reference hardware; 60-minute soak no unbounded memory/actor growth; known exceptions documented.
- [ ] At least five external testers can describe the handling, what the receipt means, and why they want to continue; collect qualitative and quantitative evidence.
- [ ] Team estimates actual cost per authored block, vehicle and mission based on production time, not guesses.

Fail any critical item? Iterate on the slice, reduce scope or change technical approach. Do not move into mass content production because the schedule says so.

## 5. Milestone roadmap and implementation order

Schedule ranges are rough planning assumptions for a capable multidisciplinary small team after funding; a solo project may require substantially longer or a smaller scope. No dates promised. Gate-based rather than calendar-driven.

| Milestone | Indicative effort / scope | Exit criteria |
| --- | --- | --- |
| P0 Concept lock | 1–2 weeks | approve original identity, core loop, narrative baseline, constraints and candidate engines |
| P1 Handling prototype | 2–4 weeks | one street, 2 vehicles, foot/vehicle transition, camera, collision and chase readability; engine ADR |
| P2 System prototype | 4–8 weeks | traffic, pedestrians, local heat, mission state machine, saves, voxel import, basic garage |
| P3 Vertical slice | 8–16 weeks | slice checklist; real cost and performance measurements; greenlight decision |
| P4 Production foundation | 2–4 months | city block kit, authoring/validation tools, stable content pipeline, act 1 quality bar |
| P5 Content production | 8–18+ months depending on team | all districts, 36 main missions, 3 finales, curated optional content and original audio; scope gate at each act |
| P6 Alpha | 2–4 months | entire campaign playable, all states and endings; no placeholder mandatory content; major systems locked |
| P7 Beta / polish | 3–6+ months | balance, localization, accessibility, optimization, legal/rights and rating review; crash/softlock blockers closed |
| P8 Release candidate | after criteria pass | reproducible builds, distribution QA, regression signoff and support plan |

Parallelize after core systems are stable, not before. Example leads: creative/narrative, design, gameplay/AI engineering, technical art, environment/vehicle art, UI/UX, audio/VO, production and QA. One person may cover several roles in a small team, but the work does not disappear. AAA-quality authored presentation requires focused specialist time and testing; choose density over size if resources are limited.

### First implementation backlog (dependency order)

| Priority | Deliverable | Acceptance |
| --- | --- | --- |
| P0 | Engine spike and ADR | same micro-map and benchmarks; license/platform fit recorded |
| P0 | Reproducible project/build setup | documented install/run; lock versions; CI smoke build |
| P0 | Input context and player controller | walk, aim, interact, enter/exit car safely |
| P0 | Vehicle handling sandbox | 2 archetypes, consistent response, debug telemetry |
| P0 | Camera and occlusion | stable overhead framing, roof cutaway, lookahead |
| P0 | Modular street test map | intersection, alley, curb, garage, multiple routes |
| P1 | Traffic lane graph | signal/yield, queue recovery, collision and route debug |
| P1 | Pedestrian state and perception | walk, react, flee, safe respawn |
| P1 | Local heat and pursuit | witnessed events, search, escape, reset |
| P1 | Mission runtime and checkpoints | M01/M02 objective types, atomic reward, restart |
| P1 | Save schema, garage and recovery | owned car, funds, state roundtrip, backup |
| P1 | UI/map/pager/captions | readable and remappable, no essential audio-only cue |
| P2 | Faction state and district overlay | bounded trust, neutral fallback, visible change |
| P2 | M06 evidence and choice | dialogue, immutable copy, reward, journal and state test |
| P2 | Slice audio/art pass | original assets, wet street readability, radio update |
| P2 | QA harness and playtest | performance, soak, checkpoint matrix, player feedback |
| P3 | Greenlight and revised scope | measured cost, staffing, content schedule, risks |

## 6. Production repository proposal

Current documents remain authoritative design source. Engine selection determines actual project layout; do not create empty pseudo-code directories now just to look busy. Proposed future layout:

    README.md
    LICENSE
    docs/
      01-narrative-bible.md
      02-characters.md
      03-world-and-factions.md
      04-campaign.md
      05-game-design.md
      06-presentation.md
      07-production.md
      adr/
      qa/
    game/             # engine project after ADR
    content/          # data-driven missions, dialogue, vehicles, world
    art-source/       # approved source assets or pointers
    audio-source/     # approved source audio or pointers
    tools/            # import, validation, profiling tools
    tests/            # state, handling, mission regression
    .github/          # CI once reproducible project exists

Keep large source assets in appropriate storage/LFS only after deciding policy and reviewing quotas. Never commit credentials, private recordings or unlicensed reference materials. Public repository contains spoilers; consider moving future secret story scripts to private storage before marketing if desired. Existing LICENSE retained; inspect applicability to code, story and assets with qualified legal advice before commercial release. Working title may need change to avoid confusion with established marks; do not commission brand assets until cleared.

## 7. QA and risk management

| Risk | Warning sign | Mitigation / fallback |
| --- | --- | --- |
| Scope explosion | adding districts before first mission works | hard slice gate; reduce world area, optional volume, interiors |
| Weak driving | players avoid vehicle switching, collisions feel random | focus handling/camera; separate model from visual mesh |
| Voxel performance | excessive draw calls, streaming stalls | merged meshes, chunking, instancing, limited dynamic destruction |
| AI gridlock | cars stop at intersections indefinitely | lane reservations, recovery, soak tests, density caps |
| Narrative incoherence | player cannot explain E1/E2/E3 | evidence journal, repeated contextual echoes, scene economy |
| Branch explosion | every trust value requires bespoke finale | explicit flags, three routes, shared phases, bounded variant slots |
| Save corruption / softlock | missing critical prop or duplicated cash | protected resources, atomic transactions, schema migrations, restart tests |
| Repetition | mission objectives differ only by destination | vary vehicle, route, actor stakes, set piece and consequence; cut filler |
| Voice/audio cost | too many unique barks or stations | prioritized voiced principal cast, shorter scenes, original loops and curated stations |
| IP / rating / licensing | working title or borrowed assets create confusion | original content, rights registry, naming/legal review, early rating consultation |
| Adult themes mishandled | cruelty becomes gimmick or marginalized NPCs become props | narrative review, contextual portrayal, content controls, qualified review |
| Public spoilers | marketing exposes late plot | label docs, separate future marketing and internal assets |

### Regression matrix

Automated: mission prerequisite graph; unique reward IDs; save serialization roundtrip; evidence invariants; district/road overlay reachability; vehicle config bounds; heat decay; missing dialogue keys; dependency references. Playtest: every mission from clean start and checkpoint; all three endings from neutral/no optional support; pairwise critical flags; zero cash and destroyed vehicles; controller and keyboard; low/high difficulty; high-contrast/reduced motion; night/rain; save during safehouse and between acts; long free roam. Verify M30 Cal never appears as an active actor after either outcome. Verify M22 fallback works. Verify M24 Vera survives and district consequences match choice. Verify After Hours and ending saves remain separate.

Telemetry is local development-only by default; collect test consent for any external playtest analytics. No mandatory telemetry/account for premium offline game. Crash reporting optional and privacy-reviewed.

## 8. Production definition of done

A mission is done when the objective and alternatives work, cinematic/audio/captions are integrated, failure recovery works, rewards/flags commit once, state consequences appear in world/radio, performance passes and accessibility is checked. A district is done when its traffic works, all mandatory routes are connected, landmarks read at target zoom, services have fallbacks and overlays are tested. A release is done when the story and all three endings can be completed without known progression blockers, performance and accessibility meet stated supported targets, original assets/rights are documented, legal/rating review is complete, and builds are reproducible.

A beautiful trailer is not a substitute for any of those tests. The first work item is the handling prototype, not the full city or a hundred-page script expansion.
