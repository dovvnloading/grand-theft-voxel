# 07 — Production Roadmap & Acceptance Criteria
**Version:** 0.1 | **Status:** Pre-production proposal

## 1. What exists and what does not

At the start of this design work the repository contained a placeholder README and an AGPL v3 LICENSE. The creative documents define a proposed game, not an existing engine, asset collection, budget, team, build pipeline or release schedule. The original project license is unchanged.

AAA is a quality target: extraordinary feel, cohesion, polish, performance, direction, authored content and testing. It is not a promise that a small team can deliver every aspirational feature simultaneously. Prove a narrow experience at final quality before expanding. Dates and staffing should be estimated after engine selection and measured slice throughput.

## 2. Scope tiers

| Dimension | P0 — Prototype | P1 — Vertical slice | P2 — Core campaign | P3 — Expanded target |
| --- | --- | --- | --- | --- |
| World | 4–8 city blocks, graybox | One finished district + adjoining route | 8 compact districts, reusable interiors | 20–30 polished interiors, richer world variants |
| Vehicles | 3 classes, primitive models | 6 polished models / 4 classes | 12+ distinct models / all core classes | 24 models, variants and restoration |
| Movement | Enter/exit, basic foot/driving | Tuned movement, camera, accessibility baseline | Full mission-ready systems | Extra animations and vehicle polish |
| Combat | Simple encounter, hit feedback | One faction archetype, readable chase | Five organizational identities, authored variants | Additional archetypes and encounter polish |
| Police | One pursuit/search/decay loop | Heat 0–3, cross-district simulation test | Heat 0–5, bounded pressure | More presentation and encounter variants |
| Campaign | One M03-inspired job stub | M01/M03/M07 representative abridged sequences | 36 slots, 38 authored mission assets, three finales | Optional mission variants and cinematic polish |
| Audio | Temporary original/cleared assets | One station, one score motif, district ambience | Six stations with enough unique original content | 24 tracks, 40–60 segments, full adaptive suite |
| Side content | One repeatable contract | Recovery, race, optional relationship scene | 15 authored optional IDs and repeatable families | Rich variants, extra mastery challenges |
| Business | Wallet and garage | 3 slots, dispatch menu, payout | 3 tiers, 2 asset slots, wages | More businesses only after balancing |
| Saves | One test snapshot | Mission checkpoints + manual save | Migration, all route outcomes, replay-safe flags | Extra convenience and challenge mode |

The core campaign is the product target, not a promise of immediate delivery. P3 is optional and must not compromise stability. If resources are limited, cut asset variety, map footprint, radio length and bespoke interiors before cutting the emotional spine or driving feel. Never present a prototype as a complete game.

## 3. Decision gates

### Gate 0 — Project decisions (before implementation)

- Confirm working title versus release identity; perform trademark/name clearance before marketing. The proposed title and subtitle are not cleared.
- Confirm PC-first and solo campaign. Define target hardware with actual performance baseline; don't choose a target after content is too expensive.
- Choose engine and implementation language based on team skill, licensing compatibility, renderer, physics, tooling and profiling. Candidate comparison: Godot, Unity, Unreal, or a small custom renderer only if team expertise justifies it. No selection assumed.
- Establish version control rules, source/asset licensing inventory, dependency review, reproducible build documentation, issue templates and design change review.
- Agree narrative canon or amend it in writing. IDs remain stable after implementation; titles and values may evolve.

**Exit evidence:** signed-off one-page scope, engine decision record, test machine specs, initial backlog, verified project boot on clean checkout.

### Gate 1 — "The car test" (P0)

Deliver a graybox grid of city streets, player controller, three clearly differentiated cars, vehicle entry/exit, collisions and a camera that stays readable at speed. Add a basic traffic loop and a police chase. No final art needed.

Acceptance:
- Start, take a car, drive through two alternate routes, leave it and enter another without input or camera loss.
- Ordinary steering and braking feel intuitive in a blind playtest; collect at least five external player observations, target four of five completing a simple route within two attempts.
- No tunneling through common barriers, cars spawning on top of player, or uncontrollable flips in routine driving.
- Pursuit has visible start, escalation, search and end. Player can lose it without a forced reload.
- Frame time is measured on a chosen machine. If bad, profile before adding geometry or crowds.

**Do not build a second district until this passes.**

### Gate 2 — Vertical slice: "What's in the Trunk?" (P1)

A representative 20–30 minute slice combining abridged M01 orientation, M03 repo-gone-wrong and M07 independent yard payoff. One complete Lowbank/Crown boundary district, one working garage, one diner, one motel, bus terminal and industrial connector; enough streets for two distinct chase routes.

Flow:
1. Arrive at terminal; brief mentor interaction and drive.
2. Accept recovery job via pager; retrieve the sedan.
3. Discover E0 and meet Reese; decide whether to help.
4. Escape a scripted Compact pursuit; alternate routes, damaged-car handling.
5. Return to garage, witness Frank's suspicious reaction, open independent yard as compressed slice milestone.
6. Save, reload, accept a small race or repeatable recovery job.

Slice content may be condensed for the demo; do not treat condensation as a canon rewrite. Showcase final-intent voxel visuals, original audio, readable UI, character voice temp/final sample, pursuit, choice flag and reactive radio. All systems must interact rather than exist as isolated test scenes.

Acceptance:
- Five first-time players understand their objective without designer explanation; at least four complete the slice with no critical blocker.
- Both Reese branches correctly persist after save/reload, change the follow-up line, and produce a valid yard reward exactly once.
- Three vehicle classes feel meaningfully different. Test both keyboard/mouse and controller.
- Pursuit survives loading boundaries and route improvisation. Camera fades roofs consistently.
- Story beat is understood: at least four of five testers identify why Frank is suspicious, without being told the full twist.
- Target stable 60 fps at 1080p on declared reference machine in a stress route; measure 95th-percentile frame time near 16.7 ms and record actual result, no fabricated claim.
- Captioning, remapping, extended timers, reduced flashes and reduced shake verified in the slice.

**Deliverable:** tagged playable build, recorded playtest report, profiling report, mission/state trace, revised content throughput estimate. Only then greenlight full production.

### Gate 3 — Production backbone (P2 foundation)

Implement stable data schemas for world overlays, encounters, missions, dialogue, rewards, vehicles, radio and saves. Build test harnesses before scaling authored content. Create the district kit and automated content validation. Make every mission ID in 04 an asset stub with prerequisites and expected outputs. Build finale state simulation early.

Acceptance:
- Complete a dummy campaign using all 36 slots, including each M36 route, with no invalid prerequisites or duplicate rewards.
- A mission designer can create a simple contract from templates without adding engine code.
- Load/save across three chapter transitions including M20 asset restriction; verify active garage fallback.
- Dialogue and radio gating prevent future plot spoilers in earlier acts.
- Content lint catches missing objective, reward ID, localization key, checkpoint, route anchor and inaccessible mandatory contact.

### Gate 4 — Chapter production (P2)

Build in authored waves, not all districts in parallel without shared metrics.
- Wave A: Act I and opening city; M01–M07 polished enough to onboard.
- Wave B: Act II, remaining public districts, faction identities, E1/E2; M08–M16.
- Wave C: Act III, restricted overlay, emotional scene staging, E3/E4; M17–M23.
- Wave D: Act IV, businesses, M28 ally priority, final district access; M24–M32.
- Wave E: Act V, three full finale routes and December postgame; M33–M36.
- Optional content integrates alongside the district that supports it. Keep a playable build at the end of each wave. Review chapter pacing, not just mission completion.

**Exit evidence:** all critical missions playable end-to-end, all endings reachable from baseline gear and neutral/hostile faction states, no mandatory side content, complete temporary/final dialogue, every evidence clue and character payoff tracked.

### Gate 5 — Alpha → beta → release candidate

Alpha: feature complete core campaign; art/audio gaps tracked; no missing finale. Beta: content locked except bugs, tuning, localization, accessibility, performance and rights clearance; test full saves from new game to postgame. Release candidate: reproducible build, known issues assessed, credits/license/asset attributions complete, supported hardware verified, distribution and title cleared.

No fixed launch date in this document. Estimate by measuring time to author, integrate, record and QA a real mission in the slice. Budget for voice, audio, accessibility, testing and localization; AAA polish is labor, not a label.

## 4. Proposed architecture boundaries

Engine-agnostic; names are examples, not a committed directory structure.

    Game/
      Core/          input, timing, events, lifecycle, persistence
      World/         district chunks, road graph, streaming, overlays
      Vehicles/      controls, physics, damage, ownership, traffic
      Actors/        pedestrian motion, AI, combat, interaction
      Encounters/    bounded spawn budgets, pursuit, scripted encounters
      Missions/      definitions, objective runner, checkpoints, rewards
      Narrative/     dialogue, flags, evidence, contact availability
      Economy/       wallet, properties, dispatch, reward transactions
      Presentation/  camera, HUD, map, radio, audio, effects
      Tests/         data validation, save migration, campaign paths
    Content/
      Districts/ Vehicles/ Characters/ Missions/ Dialogue/ Radio/

**Separation:** mission data requests encounter behavior; it does not directly mutate unrelated systems. The campaign state is the source of truth for persistent flags. World overlay system consumes state and applies idempotent changes. Encounter spawning manages budgets across faction and police systems. Presentation reflects state, never owns it. Save state stores references/IDs rather than duplicating entire scenes. Use deterministic seeds for repeatables where helpful, not full deterministic physics as a launch prerequisite.

### Initial performance budget proposal

Measure rather than assume. Reference target: 60 fps at 1080p on declared midrange PC after engine selection. Use profiling captures for high-density street, night rain, maximum heat, M28 festival and finale. Set memory and streaming budgets after slice. Cap active nearby actors, traffic, lights, debris and AI update frequencies. Distant city uses cheaper visuals/schedules; no full-city physics. Render voxel forms using chunk meshes/instancing where appropriate; avoid one draw call per voxel. Destruction is selective visual/physical modules, not every building simulated block-by-block.

### Content pipeline

Road graph and intersections authored or generated from reviewed map data; collision/nav layers tagged per elevation. Vehicle definitions use standard handling parameters and visual/damage hooks. District prefabs use shared modular kits, variation rules and landmark overrides. Mission templates include stable objective IDs, triggers, support slots, checkpoint data, failure reason, reward transaction and audio cues. Dialogue keys are localizable and subtitle-safe. Radio records include phase, station, duration, rights, content intensity and spoiler gate.

Do not finalize a proprietary tool or dependency until licensing, AGPL implications and team needs have been reviewed. Keep existing LICENSE intact.

## 5. Initial issue backlog (ordered)

| ID | Task | Depends on | Done when |
| --- | --- | --- | --- |
| GTV-001 | Confirm scope, identity, platform, engine ADR | None | Decision record exists and clean project boots |
| GTV-002 | Input remap + player movement | 001 | KB/controller tests pass |
| GTV-003 | Graybox roads and layered camera | 001 | Two routes readable, occlusion test passes |
| GTV-004 | Arcade vehicle controller | 002/003 | Three class handling profiles, collision tests |
| GTV-005 | Vehicle enter/exit and ownership | 004 | Reliable interactions, no duplicate cars |
| GTV-006 | Lane traffic and obstacle behavior | 003/004 | Bounded traffic, routes recover |
| GTV-007 | Pursuit AI and heat | 004/006 | Chase/search/disengage loop, clear signals |
| GTV-008 | Foot combat and hit feedback | 002/003 | One enemy encounter, readable telegraph |
| GTV-009 | Pager, map and garage interaction | 002/003 | Job acceptance and safe hub loop |
| GTV-010 | Mission runner + reward ledger | 005/009 | Accept/fail/retry/finish without duplication |
| GTV-011 | Save/checkpoint versioning | 010 | Reload restores flags, inventory and phase |
| GTV-012 | Vertical slice district kit | 003/004 | Final-intent Lowbank route, perf capture |
| GTV-013 | M03 slice mission + Reese branches | 007/008/010/011 | Both branch cases validated |
| GTV-014 | Dialogue/radio phase gating | 010/011 | No early spoilers; captions work |
| GTV-015 | Slice audio, lighting and polish | 012/013/014 | Mood and hazards readable |
| GTV-016 | External slice playtest + revision | 015 | Gate 2 report with actual findings |
| GTV-017 | Campaign state & all mission stubs | 011/016 | All 38 IDs and prerequisites validated |
| GTV-018 | Faction/relationship overlay variants | 017 | Neutral/hostile fallback works |
| GTV-019 | Business/dispatch economy | 017 | No waiting/grind softlocks, idempotent payout |
| GTV-020 | Full campaign production wave plan | 016/017 | Estimates based on measured slice throughput |

These are proposed issue IDs, not actual GitHub Issues created by this document. Break each into implementation tasks after the engine decision.

## 6. QA matrix and narrative validation

| Risk / test | Expected result |
| --- | --- |
| New game, no side jobs, low cash | All M01–M36 reachable; required equipment/loaner guaranteed |
| All major factions hostile | Mandatory contacts have fallback; finale routes available |
| High trust, no corroboration | Ally assistance changes encounters, not historical facts |
| Four corroboration flags | Exposure stronger public response; no duplicated evidence |
| M20 loss of original garage | Independent yard accessible; no owned inventory erased by mistake |
| M23 checkpoint retry | Frank death not replayed unnecessarily or reversed; Tess checkpoint viable |
| M28 choose Salt vs Night Shift | Opposite business damage and relationship response persist |
| M35 surrender vs lethal | Voss outcome persists in all three endings |
| All M36 routes, high/low Eli trust | Correct coda/epilogue, resources and contact dialogue |
| Save/reload during payout or chapter transition | Reward applied once; state overlay coherent |
| Cancel mission after a local choice | Uncommitted temporary flags reset; confirmed decisions persist as designed |
| Replay challenge | Story save and wallet unchanged except clearly separate reward type |
| Skip every cutscene | Critical evidence and flags apply; journal summaries available |
| Maximum traffic, rain, debris, heat | No unreadable action, runaway spawns, persistent severe frame drops |
| Sound off / color vision settings | Objectives and threats understandable through visual alternatives |
| Controller and KB/mouse | Remap, pause, menus, vehicle and foot actions fully usable |
| Fresh install / offline | Game starts, saves, loads; no required internet service for campaign |
| Copyright and asset audit | Every dependency, asset and recording has documented origin and rights |

Automated campaign tests enumerate critical states, use pairwise sampling for independent trust values, and explicitly test all irreversible choice/ending combinations. Do not attempt every possible traffic seed as a story branch. Maintain a golden expected-state trace per ending. Human narrative QA checks chronology, who knows what, reused voice lines and player agency.

## 7. Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Oversized map / empty streets | Driving becomes boring, art debt | Compact district loops, scope down before adding area |
| Arcade driving not fun | Entire game fails | Gate 1 before content; tune with external testers |
| Voxel occlusion / unclear elevations | Unfair encounters | Roof fade, layer tags, strong silhouettes, camera stress tests |
| Branching content explosion | Impossible QA / narrative incoherence | Authored spine, limited support slots, three explicit finale variants |
| Repeatable jobs become grind | Campaign loses momentum | Critical rewards guarantee gates, side jobs optional, route variation |
| Adult tone becomes shallow shock | Characters lose credibility | Concrete consequences, ordinary life, sharp dialogue, editorial review |
| Conspiracy too dense | Player loses motive | Evidence roles, escalating reveal cadence, clear journal, no exposition dump |
| Asset/voice/music rights | Release blocked | Original or cleared content, inventory licenses, working-title clearance |
| Engine mismatch with skills/license | Rework | ADR before production; compare build, profiler, tooling and legal constraints |
| Scope exceeds team | Project stalls | Vertical slice, measured throughput, cut P3 first |
| Save corruption / flag inconsistency | Lost progress | Versioned transactions, rotating backups, migration/route tests |
| Performance regressions | Bad chase feel | Profile stress scenes every wave; cap AI, debris and lighting |

## 8. Review and change control

This bible is v0.1, deliberately opinionated but revisable. Any change to Mara's canonical past, evidence chain, irreversible events, faction leader, map gate or ending must update all affected documents and mission tests together. Small tuning decisions belong in the systems spec or data assets, not an ever-growing master README.

Open decisions for repository owner: release title; engine/language; exact team and budget; hardware target; scope ceiling; final rating/territory strategy; amount of voiced dialogue; camera pitch; map size after playtest; optional monetization policy (baseline no monetized in-game gambling/currency); final asset license strategy. The proposed single-player PC-first structure is a design choice, not an instruction that these decisions are settled.

The first concrete development milestone is not "build Port Mercy." It is **make one car, one street, one pursuit and one choice feel exceptional**. Everything else depends on that.
