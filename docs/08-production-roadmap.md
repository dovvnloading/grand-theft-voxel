# 08 — Production and vertical slice
**LOW WATER | Production status updated November 30, 2026 | Full-game targets remain proposed**

## Reality of the project

**v0.2.0 is an early campaign foundation:** P00 → M01 → M02 is playable in the browser, with two different Harbor Rate outcomes, workshop access, repeatable freight work and Breakwater trust. The existing driving, pursuit, evidence, recovery work and voxel district now carry consecutive story jobs. Active development is on `codex/low-water-first-playable` through draft [PR #2](https://github.com/dovvnloading/grand-theft-voxel/pull/2); the [owner-private game](https://low-water-vesper-bay.lagging.chatgpt.site) is the reviewable build.

Read [the Act I campaign record](16-act-i-campaign.md) for current mission flow and consequences, [the architecture](14-engine-architecture.md) for runtime boundaries, and [the validation history](15-first-playable-validation.md) for observed checks. The larger proposal below describes the full-game destination. Staffing, funding, shipping hardware, final production-engine selection and a release date remain open.

### Current baseline against production milestones

| Phase | Evidence at v0.2.0 | Remaining work |
| --- | --- | --- |
| 0 — Pre-production | Original Vesper Bay bible, a runnable browser stack, architecture and asset-provenance records exist. | Confirm shipping scope, team/budget, reference hardware and the long-term production stack. |
| 1 — Core prototype | Driving and on-foot movement, five vehicle archetypes, traffic, pursuit, repair and checkpoint recovery support actual jobs. | Continue vehicle-feel and device feedback as the playable campaign grows. |
| 2 — Vertical slice | P00 has an end-to-end simulation input route, original voxel presentation and procedural audio. M01/M02 extend its world with contacts, choices and service consequences. | Improve scene presentation, pacing and encounter feel; the original cohort, duration and hardware targets below remain unvalidated. |
| 3 — Production foundation, begun | Campaign state is separated from P00, content and contacts have their own data module, the job journal shows progression, and version 1 saves retain new missions without discarding old shifts. | Generalize the worker/escort interaction and author M03; develop broader content tools when repeated mission work establishes the requirements. |

The game currently contains three authored story jobs in one district. Phase 4 below still means the much larger six-district P00–M18 target. The current build is not a release candidate, and no completed playtest cohort or certified frame-rate result is claimed.

### Next development pass — M03: Everybody Eats

Build the next playable story job after Harbor Rate. Mara meets Inez at Mercer, helps a worker leave an intimidating encounter, and earns provisional protection for the existing Rook & Venn yard. The next pass should deliver:

1. A visible Inez/Mercer contact and briefing unlocked by either M02 outcome.
2. A worker pickup/extraction sequence with a readable direct route and an alternate exit.
3. A simple companion/escort state that survives checkpoint recovery and does not depend on surplus cash or high trust.
4. Inez’s favor-and-obligation scene, the provisional yard-protection milestone, and a journal update pointing toward M04.

Preserve Mara’s evidence, the M02 choice and earned payments while adding that mission. Address failures that obstruct the new playthrough during implementation. Device feedback, audio work and profiling continue alongside content production; the next content deliverable is M03.

## Technical decision gates

TypeScript/Three.js is the implementation stack for the current browser spike, as recorded in [document 14](14-engine-architecture.md). This establishes a runnable reference, not a comparative engine benchmark or a final shipping-engine decision. Shortlist Godot, Unity, Unreal or a custom stack only if the intended platform and team experience justify further comparison. Evaluate orthographic voxel rendering, mesh/instance batching, streaming, vehicle feel, navigation/traffic, editable mission data, profiling, controller support, build/export, licensing and developer familiarity using measured evidence. Choose the production stack after measuring; do not install every engine. Check current official license terms and platform requirements when making that decision.

The spike already separates fixed-step simulation from presentation, shares data-defined vehicle behavior, batches geometry, bounds actor/effect populations, and validates checkpoint serialization. The following remain full-production architecture targets; the city streaming, general mission authoring, faction and content-tool systems are not established by the current three-job implementation:

- Single-player simulation separated from presentation; fixed physics step, render interpolation.
- City chunk coordinates, road/lane graph, pedestrian nav, enterable floor metadata; chunk streaming and pooled entities.
- Vehicle controller shared by player and simplified AI with data-defined archetypes.
- World state service; mission runner/event bus; checkpoint transactions; versioned serialization.
- Data-driven spawn director, dialogue, mission graphs, faction service state and radio scheduler.
- Content tools validate references/IDs, report invalid paths, preview scenes and replay mission flags.
- Performance budgets measured with representative asset density; use LOD, mesh batching, occlusion, culling and capped effects. No voxel-per-entity architecture.

Current implementation layout:

    game/
      core/
      render/
      content.ts
      campaign-content.ts
      navigation.ts
      world.ts
    public/
    scripts/
    tests/
    docs/
    package.json
    README.md
    LICENSE

Authored content and original asset generation currently live in TypeScript. Separate `data/`, binary `assets/` and authoring-tool pipelines remain future choices as content needs grow. Do not introduce binary assets into Git indiscriminately; establish storage/LFS policy after asset format choice. The existing CI runs the Node tests, TypeScript/Vite build, corresponding-source packaging and artifact upload. Continue browser smoke checks for changes and deterministic input tests for systemic regressions.

## Vertical slice — The Wrong Car

The original slice target is one connected Breakwater/Blackglass border block cluster, about 0.15–0.25 square km graybox: 3–5 intersections, tow yard, diner exterior, one garage interior, waterfront alternate route, 5 vehicles, 8–12 civilian archetype variations, 2 pursuit units and one radio station. It proposes a 12–15 minute playable P00 and optional five-minute repossession loop. The full cast can be represented by temp lines, one finished Mara silhouette and one Denny performance beat.

The implemented district is approximately 0.064 square km on its meter-like scale, has no enterable garage interior, and compresses P00. Its scope and recorded checks are in [documents 14](14-engine-architecture.md) and [15](15-first-playable-validation.md). These differences require acceptance or revision of the target, not an assumption that the exit criteria have passed.

Sequence:
1. Player receives ordinary repo job, drives, parks, uses garage.
2. Pagers and radio establish Denny and money stress.
3. Second car becomes pursuit target; at least two street approaches.
4. Vehicle collision, repair and loaner path are testable.
5. Return to garage and discover ledger. Title card; short conversation.
6. Save, reload and free roam; retry after mission failure without duplicate rewards.

### Exit criteria (proposed measurable targets)

| Domain | Pass condition |
| --- | --- |
| Driving | At least 8 of 10 fresh testers complete ordinary repo without external coaching; distinguish compact/coupe/van feel |
| Pursuit | Two genuinely viable routes; no visible agent teleport; players understand alert/search/cooldown |
| Camera | No more than one major unintended occlusion per tested run; standard view identifies cars and character by silhouette |
| Story | At least 7 of 10 testers recall Mara/Denny and why the wrong car matters; title beat lands |
| Performance | 60 fps target at 1080p on selected reference hardware, frame-time profiling including wet scene; exact device set in engine gate |
| Recovery | Wreck target car, die, arrest, reload, quit/reopen and checkpoint tests preserve essential state |
| Accessibility | Remapped controls, subtitle scale, reduced flashes/shake and steering/aim assist tested |
| Pipeline | One mission edited in data, build/test reproducible, asset provenance recorded |

These are targets, not observed results. If the slice fails, revise before producing content. If driving fails, reduce other features and retest. If story fails, rewrite P00 rather than add exposition.

## Milestones and priorities

| Phase | Deliverable | Exit gate |
| --- | --- | --- |
| 0 — Pre-production | Approved bible, IP/title review, engine spike, hardware and scope | Owner selects engine, confirms budget/team, approves target |
| 1 — Core prototype | graybox streets, player movement, 3 car archetypes, traffic, one pursuit, basic save | Repeatable play loop works, stable inputs/camera |
| 2 — Vertical slice | P00 + repeatable loop with representative art/audio | Meets criteria above or explicitly revised |
| 3 — Production foundation | mission authoring tools, state validation, city block kits, faction/traffic director | One new job built without engineering rewrite |
| 4 — First playable | Six districts grayboxed, P00–M18 playable, economy and checkpoints | Full act progression, no blockers, pacing review |
| 5 — Alpha | All main missions and endings, E01, side arcs stubbed/implemented, feature complete | All routes traversable, story continuity verified |
| 6 — Beta | Art/audio passes, localization, accessibility, performance, balance | No critical bugs, playtest criteria met, content locked |
| 7 — Release candidate | Platform builds, licensing/provenance, rating submission, store assets | Signed release checklist and approved release decision |

No calendar promises before team/velocity validation. Estimate each work package after slice; track capacity by discipline, not just feature count. A solo or small-team version needs major scope reduction.

### Scope tiers

**Must:** responsive overhead driving/on-foot action, pursuit tiers 1–3, city block density, stable save/checkpoint, complete Mara story with endings, original art/audio. **Should:** six district identities, full faction reaction, 24 side jobs, 30–36 vehicles, 5 stations, tier 4/5, garage customization. **Could:** motorcycle, more interiors, dynamic destruction, expanded crew commands, additional voices, console release. **Won't (baseline):** multiplayer, online economy, universal enterable buildings, destructible city, licensed music dependency, real-world crime instruction, procedural story generation.

If cuts required: compress optional side arcs → reduce vehicle variants/interiors/radio quantity → reduce districts by merging adjacent geographic identities while preserving story locations → combine missions carefully. Protect the betrayal, dispatch reveal, confession, three endings and driving first. Any count/scope change requires updating README and bible together.

## Full-game implementation backlog

These IDs retain the original full-game acceptance scope. Related implementations now support P00, M01 and M02, while broader authoring and production requirements remain. The current M03 plan above determines the next content pass; this table does not reset development to the original engineering backlog. Use the baseline table and [validation history](15-first-playable-validation.md) to distinguish implemented behavior from full-production acceptance.

| ID | Priority | Task / acceptance |
| --- | --- | --- |
| ENG-01 | P0 | Engine comparison spike; repeatable benchmark and decision record |
| ENG-02 | P0 | Player movement/input + remap; analog/controller and keyboard/mouse |
| ENG-03 | P0 | Arcade vehicle controller; 3 parameter presets, collision and handbrake |
| ENG-04 | P0 | Overhead camera with lookahead/fade; readable intersections |
| ENG-05 | P0 | Graybox lane graph, pedestrian sidewalks, spawn pooling |
| ENG-06 | P0 | Wanted state machine 0–2, test alert→pursuit→search→clear |
| ENG-07 | P0 | Mission runner/checkpoint/reward transaction, P00 data |
| ENG-08 | P0 | Save/load schema and recovery tests |
| ART-01 | P0 | Voxel scale/style test: Mara, sedan, tow yard, wet street |
| AUD-01 | P1 | Engine/road/rain/pager/siren layers; 1 fictional station |
| NAR-01 | P0 | P00 script, temp dialogue, subtitle timing, title card |
| UI-01 | P0 | Heat, objective, condition, interaction, map, pause accessibility |
| QA-01 | P0 | Deterministic P00 regression and wreck/death/reload cases |
| ENG-09 | P1 | Faction service trust, narrative phase, ambient event data |
| DES-01 | P1 | Economy and first 3 side activities tuning |
| PROD-01 | P0 | Rights log, title clearance, asset provenance, content policy |

## Test matrix

- Unit: trust bounds, heat transitions, reward idempotency, unlock conditions, inventory ownership, migration.
- Integration: every mission prerequisite; M06 protected/relocated diner and S04/S06 location; M21 dead/spared; M18 garage and evidence transfer with P00 sedan destroyed; M28 cooperation; M29 temporary witness relocation and Denny acceptance/Baird appearance freeze; M31 late support lock; all M36/E01 paths, immutable replay versus separate sandbox copy.
- Systemic: dense traffic, blocked road, spawn budgets, pursuit cooldown, vehicle destroyed, loss of contact, abandoned side activity.
- Narrative: timeline/E1–E5 custody ledger, Mara's age 22 and Eli's age 20 at flood; Lark's death before P00 and killer not known at M08; Cross planted M13/M27/M32; Denny's debt and no post-death/declined-offer farewell; Baird's S24-before-M29 eligibility; A-only E5 release; no implied immunity or guaranteed suppression; radio knows only valid world state. See [narrative QA register](12-narrative-qa.md).
- UX: all controls remappable, subtitles and scale, color-independent markers, reduced motion/flashes, difficulty does not lock ending.
- Performance: rain/night at worst density, physics pileup, transition/chunk streaming, long free roam memory growth.
- Platform/legal: clean builds, third-party license notices, original assets, no unauthorized franchise marketing, rating board content review before release.

## Risks and mitigations

| Risk | Mitigation |
| --- | --- |
| Driving feels like sliding cubes | Tune one car for weeks if needed; prototype before environment expansion |
| Top-down hides character drama | Strong voice, staging, silhouette, rare close inserts; test emotion in slice |
| Narrative branching explodes | Stable spine, bounded flags, 3 finale branches, automated path validation |
| World feels static or chaotic | Authored phases, local event budgets, repeatable state checks |
| Scope impossible for small team | Gate production, merge content, preserve emotional arc; no date promises |
| Voxel performance | Mesh batching/instancing, chunk budgets, target hardware benchmark |
| Adult material becomes gratuitous | Character-driven review, non-explicit presentation, independent sensitivity/ratings review where appropriate |
| Trademark/IP confusion | Independent working title, original content, clearance before marketing |
| Save corrupts or softlocks | Atomic writes, fallback providers, snapshot, migrations and regression tests |

## Approval and open decisions

The playable spike uses LOW WATER, Mara and the fictional 1998 Vesper Bay setting. Owner review still governs the shipping identity/title, adult tone, PC-first proposal, single-player scope, budget/content scale, final production engine, team, target hardware, voice acting/localization and license/asset policy. The implemented slice and checks summarized above do not settle those full-production decisions.

**Current campaign milestone:** M01’s recovery/condition reward and Bell Auto service, followed by M02’s freight run, partner-or-cargo choice, trust outcome and persistent progression, are implemented. The older routing and optional capture tools remain supporting systems.

**Next actionable step:** build **M03 — Everybody Eats** as the next connected mission, including worker extraction, an alternate route and Inez’s provisional protection of the existing yard. Keep the campaign record and progression interfaces current as each mission becomes playable. Full-game staffing, engine/platform and release decisions remain separate production decisions.
