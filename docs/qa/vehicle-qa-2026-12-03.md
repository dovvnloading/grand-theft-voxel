# Vehicle QA — 177-model fleet

**Date:** 3 December 2026. **Baseline:** `9014db4aa5092b909421ad1e248a1070a71f6977`.

## Acceptance decision

**HOLD for release sign-off.** Four player-facing vehicle interaction defects were reproduced and repairs prepared. The existing fleet audit passed. The unchanged main-branch regression suite has four failures, and the available visible browser could not create a WebGL 2 context. This is not AAA certification or complete visual/gameplay sign-off.

No tests, assertions, suites, audit programs, CI jobs or triggers were added or changed. Existing checks ran manually under `AGENTS.md`. The baseline suite/audit used unchanged production sources; repairs used a separate worktree.

## Update after merging main `f5635cf`

Main independently made player/vehicle contact solid in `e2497aa` (`resolvePlayerContacts` in `game/core/simulation.ts`). It runs on foot every step, ignores injury cooldown, uses the 0.6 m foot radius and resolves against the M11 yard's physical world. That covers VQA-01, so this branch's separate `resolveFootVehicles` pass was removed during the merge rather than run twice. The branch's remaining source change is the surface targeting for VQA-02 to VQA-04 in `game/core/combat.ts` and `game/core/vehicle-footprint.ts`.

By inspection, the two candidate-only gates below come from solid bodies, so they now apply to main as well: the P00 bot walks to `car.x + 2` inside the Crown, and the diagonal fixture crosses the starter. With the owner's approval, both fixtures were updated without adding or loosening any assertion. The P00 bot's `board` now walks to the nearest point on the car body (`closestPointOnVehicle`). The diagonal fixture walks `(-1, 1)` away from the starter's -x exit instead of `(1, 1)` through it, which the gate triage measured at 4.500000 m. Neither the merged branch nor main has been re-run since; the measurements below describe the pre-merge source.

## Confirmed gameplay defects and repairs

| ID / priority | Baseline reproduction | Proposed repair and observed result |
| --- | --- | --- |
| VQA-01 / High | Player at `(-3,0)` walks into a stationary Aster at the origin for 40 fixed steps. Player reaches its center with 1.45 m penetration and 100 health | Physical overlap resolves independently of injury thresholds/cooldown. Player stops at `x=-1.451`, with no overlap or injury |
| VQA-02 / Medium | A repair kit refuses a 50-condition Intercity Coach 0.9 m from its front bumper because its center is 5.9 m away, beyond the kit's 5 m range | Reach/cover use the nearest rotated body surface. Condition becomes 95 and one charge is consumed |
| VQA-03 / Medium | A crowbar at that 0.9 m bumper gap emits a swing but misses the coach | Surface-based reach/aim/cover produce a real impact; condition becomes 91.875 from 100, respecting existing resistance |
| VQA-04 / Medium | Extinguisher at `(0,-10.5)` aiming toward the coach at the origin misses although the body is 5.5 m away and rendered fire origin is 7.8 m away, inside the 9 m range | Surface targeting extinguishes both thermal fire and vehicle burn status. Burning becomes false, fuse becomes 0, health stays 20, charges fall from 50 to 49 |

VQA-01 affects the shared player-contact path. The other three problems are most conspicuous on long bodies. At a 0.9 m bumper gap, repair rejection affects Vesper Ladder, Bulwark Tank, Prison Bus, Heavy Hauler and Intercity Coach.

Repairs are limited to `game/core/simulation.ts`, `game/core/vehicle-footprint.ts` and `game/core/combat.ts`. `closestPointOnVehicle` clamps an interaction point against the full rotated rectangle. Repair still rejects moving cars and wrecks. Consumption, damage resistance, injury thresholds and non-vehicle targeting remain intact. Area-explosion balance was not changed.

Physical correction uses four bounded passes, scenery-safe movement and a previous clear position fallback. Completely trapped positions are not forcibly teleported through walls. Manual review caught an initial 0.58145 m wall gap despite the 0.6 m physical radius; the final endpoint guard fixes it.

| Final edge observation | Result |
| --- | --- |
| Coach at 45 degrees, side approach | 0.501 m body gap; no overlap; 100 health |
| Coach at 45 degrees, front repair | 0.9 m initial body gap; condition 50 to 95; one charge used |
| Narrow car/wall approach | 0.602940 m wall gap and 0.501 m body gap; no overlap/injury |
| Aster during injury cooldown | Stops outside body; health stays 80; cooldown decreases normally |

Observations call actual `createGame`/`stepGame` APIs at 1/60 s in a controlled one-car world. No new executable tests were added. Complete parameters are in [the lifecycle results record](vehicle-qa-lifecycle-2026-12-03.txt).

## Other findings

**VQA-05 / Low — RPM and sound identity mismatch.** Twenty-four models use petrol/muscle recordings but diesel feedback because `vehicleFeedback` treats legacy `kind: 'van'` as diesel. Trailhound, Fire Chief and Union Half Ton use `utility-petrol` audio with 650 RPM idle / 4,200 RPM redline; Harbor Patrol SUV has the same sound family but 850 / 6,800 because its kind is `patrol`. Ironwood Monster has muscle audio with diesel RPM. Sources: `game/vehicle-feedback.ts`, `game/city-audio.ts`.

Affected IDs: `trailhound`, `ridgeback`, `summit-xl`, `bramble-4x4`, `alder-overland`, `mesa-sport`, `grit-scout`, `northstar`, `union-half-ton`, `workhorse`, `longhorn`, `mesa-pickup`, `ridgeback-crew`, `bramble-ute`, `sundog`, `ironwood`, `grid-service`, `fire-chief`, `brush-response`, `flood-responder`, `recon-scout`, `ridgeback-rally`, `ironwood-monster`, `thunderjaw`.

This is a verified presentation-data mismatch, but intended RPM tuning is undocumented. Tuning was not changed; authoritative handling and saves are unaffected.

**VQA-06 — Stale review image.** Regenerating the offline fleet sheet changed exactly the Quay Forklift tile, which had not caught up with the reverted geometry. `docs/screenshots/vehicle-fleet.svg` now reflects current production meshes. No vehicle artwork was redesigned.

## Existing failures on unchanged main

Baseline `npm test`: **570 tests, 566 passed, 4 failed, 0 skipped, 0 cancelled**, in 493,098 ms. [Raw baseline log](vehicle-qa-baseline-tests-2026-12-03.txt).

| Existing scenario | Observed failure and triage |
| --- | --- |
| Courtesy Call: boxed-in arrest/retry | `recoveryReason` is null, expected `taken` (`tests/courtesy-call.test.ts:294`). Fixture seeds `captureTimer=3.15` and allows 12 ticks. Current pursuit resets this display timer and derives progress from real foot officers; the timer assumption is obsolete |
| Physical street playthrough: Red Tag | Arrest during “Get the insulin on ice,” at `(-352.3,-250.0)`, 78 HP, after both authored enemies are defeated. The bot ignores pursuing officers. This is a reproducible acceptance failure; original heat source and general mission winnability are not established |
| Patrol behind low/sight-blocking fences | Immediate reverse expectation fails (`tests/simulation.test.ts:254`). Current AI can brake and deploy an officer before generic reversing. This does not demonstrate arrest through a fence |
| Prior collision, then first witnessed shot | Incident count 1, expected 2 (`tests/violence-integration.test.ts:333`). Firearm tracing starts pursuit before witnessed-violence accounting, allowing recent-collision debounce to suppress the new incident. Separate from the repaired contact/tool paths |

Courtesy Call, Red Tag and witnessed-shot failures were independently reproduced through their existing named tests. No checks were weakened. Actual routine-patrol arrest and yard-approach scenarios passed in the baseline suite.

## Completed fleet audit

The existing audit passed on the unchanged baseline, **zero failures**:

| Coverage | Completed |
| --- | ---: |
| Driving models | 177 / 177 |
| Frontal/oblique wall impacts | 531 / 531 |
| Entry/exit pairs, eight headings | 1,416 / 1,416 |
| Reserved boundary placements | 1,152 / 1,152 |
| Primary city seeds | 6 / 6 |
| Primary city ticks | 64,800 |
| Complete-body/world samples | 410,760 |
| Additional deterministic replay | Matched |

Every live civilian vehicle met both the overall 20 m travel criterion and the final-minute 15 m plus waypoint criterion. Each primary run covered 180 simulated seconds. Every run ended with 106 distinct live models.

| Seed | Live civilian cars | Advancing in final minute | Peak / cap | Body samples |
| ---: | ---: | ---: | ---: | ---: |
| 1 | 156 | 156 | 189 / 205 | 68,040 |
| 42 | 156 | 156 | 190 / 205 | 68,400 |
| 1998 | 157 | 157 | 190 / 205 | 68,400 |
| 2026 | 156 | 156 | 190 / 205 | 68,400 |
| 2147483647 | 158 | 158 | 191 / 205 | 68,760 |
| 4294967295 | 158 | 158 | 191 / 205 | 68,760 |

The seed-1998 complete-state replay fingerprint matched: `03da1a0cef3ea5e5706a582c0d7f92cee0349d555488448b8d98eaa8ea29e037`. Runtime was 690,844 ms under concurrent QA work; this is not browser FPS.

[All 177 model measurements](vehicle-qa-measurements-2026-12-03.md) · [Original machine-readable audit](vehicle-qa-2026-12-03.json)

## Repair validation

After the final wall-clearance correction, existing combat, vehicle-destruction and violence-integration suites ran **46 tests: 45 passed, 1 failed**, zero skips/cancellations. The sole failure is the identical pre-existing witnessed-shot case. `git diff --check` passed, and the three source files received independent static review.

The full initial repair-candidate run completed **570 tests: 564 passed, 6 failed**, zero skips/cancellations, in 464,374 ms. [Raw candidate log](vehicle-qa-candidate-tests-2026-12-03.txt). It reproduced the four baseline failures and exposed two additional acceptance failures:

| Candidate-only failure | Observation |
| --- | --- |
| P00 physical playthrough | The bot's `board('crown')` walks directly to waypoint `(267,-580)`, which lies inside the rotated Crown body. Solidity prevents this, failing the waypoint assertion before interaction |
| Diagonal foot-input normalization | After exiting the starter, the prescribed diagonal crosses its solid body. The test expects an unobstructed 4.5 m displacement, which is no longer obtained |

Bounded manual triage confirms the Crown remains boardable from its reachable side: approaching from `(258,-580)` stops at `(262.099,-580)`, body gap 0.501 m, with “Enter Crown fleet sedan” available. Actual interaction boards `crown`, advances `collect → escape`, starts pursuit and leaves mission failures at zero. The diagonal fixture travels 3.897555 m when crossing the car but 4.500000 m when walking away with the same normalized input magnitude. [Raw gate-triage observations](vehicle-qa-collision-gates-2026-12-03.txt). This is local interaction evidence, not an end-to-end P00 pass.

These additional failures must be reconciled before merge; they were not removed or hidden. The full candidate run started before the final 0.6 m endpoint guard was tightened. The later 46-test focused run and manual edge observations cover the final source state. A full 570-test pass on the final source is **not** claimed.

Final-source TypeScript, Vite compilation and corresponding-source archive all passed. [Final build log](vehicle-qa-final-build-2026-12-03.txt). The existing Vite large-chunk warning remains.

## Scope and limitations

The catalog contains **177 models / 29 body families**, including 105 civilian-pool and 72 reserved models. Existing all-model checks cover acceleration, braking, reverse, steering, handbrake, creep, finite state, collision, entry/exit, reserved spawning, identity/save-load, applicable passenger seats, geometry, culling and resource ownership. Mesh tests exercise **3,186 articulated poses** (177 times 18).

The offline sheet was visually inspected for all 29 family representatives. No obvious malformed silhouette or detached major component was found at the supplied angle. This does not certify every variant, angle, damaged animation or rendered frame.

The existing road fixture has no road segments and uses the **0.83 off-road grip multiplier**. Measurements are not a paved dry/wet/snow comparison or certified top-speed specifications. Weather intentionally changes presentation/ambience while retaining existing traction tuning, as documented in `docs/19-city-visual-qa.md`. City soaks exercise actual paved traffic with a stationary player.

Environment: Linux, Node `v24.22.3`, npm `11.19.1`; clean lockfile installation passed. Baseline TypeScript, Vite and corresponding-source packaging passed. Vite's existing large-chunk warning is not a measured performance failure. Render guard tests passed **3/3**, and render-fixture TypeScript passed.

The [published baseline workflow](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47167589470) succeeded for the reviewed SHA. The [public game](https://dovvnloading.github.io/grand-theft-voxel/) returned HTTP 200, but the visible browser reported `GL_VENDOR = Disabled` / `GL_RENDERER = Disabled` and could not create WebGL 2, including after Try Again. This is an environment limitation, not evidence the public game is down. The headless render runner was not used because `AGENTS.md` requires visible browser review.

## Commands used

Existing commands, invoked manually:

```sh
npm ci --no-audit --no-fund
npm test
npm run build
npm run vehicles:qa -- --json artifacts/vehicle-qa-report.json
npm run vehicles:sheet
node --test scripts/vehicle-render-qa/checks.test.mjs
node node_modules/typescript/bin/tsc --noEmit -p scripts/vehicle-render-qa/tsconfig.json
node --import tsx --test tests/combat.test.ts tests/vehicle-destruction.test.ts tests/violence-integration.test.ts
```

The fleet audit's actual initial output path was `dist/vehicle-qa-report.json`; its completed output was immediately preserved under artifacts and then copied unchanged into this evidence record. The documented artifacts path avoids Vite's build-directory cleanup.

## Remaining acceptance work

Resolve or formally reconcile the four baseline failures and two candidate-only acceptance failures, then review the repaired build in a visible WebGL 2 browser. The showroom supports all 177 models, angles, occupants, rolling wheels and lamps. The separate high/low/comfort damage-and-fire fixture uses only the Aster, so even a passing run would not establish fleet-wide WebGL coverage.

Physical controller behavior, subjective handling, audio listening, target-device frame times, long-session memory behavior, cross-browser compatibility and complete campaign playtesting remain unmeasured. The proposed repairs remain separately reviewable; the published build is unchanged by this QA branch.
