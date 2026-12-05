# NO SCRIPT — delivery plan and acceptance record

This record maps the requested free-roam robbery and hostage system to the implementation. It separates source evidence from behavior that needs to be observed in the running game. The player-facing rules, values and controls are in [NO SCRIPT](no-script.md).

**Current status:** the system is implemented across three existing open shops and integrated with the current main branch. The final merged validation passed **64 focused lifecycle, police, save, rendering-state, input and street-report cases**, plus **34 campaign-save and save-archive compatibility cases**. The merged production build and corresponding-source archive succeeded. A separate opening-voice suite has three passing cases and one existing opening-catalog coverage failure, detailed below. Live graphical gameplay, audio mix, physical controller/touch and performance acceptance remain unverified; the approved visible browser cannot create WebGL2. Packaging and delivery do not establish responsiveness, enjoyment or the request's AAA/trailer standard. Release proof belongs in the final delivery report.

## 1. Scope and implementation decisions

### Keep the incident in the existing street scene

The initial venues are Second Shift, STATIC and Vale & Row. Their interiors already have authored street entrances, collision, fixtures, roof removal and ordinary clothing service. The implementation uses those spaces so traffic, pedestrians, combat, police and the physical companion can continue in the same simulation. A separate interior scene would undermine the requested continuous confrontation-to-pursuit sequence.

These three venues are the supported initial content. The shared data model supports additional authored venues; it does not make every shop, office or outdoor commercial location robbable. Expansion should follow demonstrated quality at the initial locations. Each addition needs reachable stock, clear circulation, adult cast, reporting and escape positions, distinct presentation and appropriate recovery balance.

### Share rules; author the people and goods

The director has one lifecycle and one settlement path. Venue configuration supplies staff, customers, the luxury shop's attendant, adult eligibility and courage, item identities, values, material, visible position, interaction footing and recovery interval. Value comes from collected goods. There is no initiation payment, hostage bonus, new currency or administrative progression layer.

The venues differ in stock, value, occupants, existing shop art and reporting pace. They share the existing retail construction family. Bespoke office or stash-house layouts are outside this initial implementation.

### Keep authority in simulation

NPCs are ordinary damageable actors with stable authored identities. The renderer poses those bodies; it does not create a second hostage. Goods read their persisted item state. Bags read per-lead carried values. The HUD consumes a status projection and feeds semantic input into the existing router. Neither UI nor rendering credits cash or decides whether an attachment is valid.

Initiation respects existing story, mission, travel and activity ownership. Competing city-crime and world-incident creation is gated while an incident is active. Weapon damage, police recognition/pursuit, vehicles, companion behavior and archives retain their existing owners.

Character switching is scoped to the real participating companion, both conscious and on foot. It preserves ordinary restrictions for unrelated missions and does not remotely teleport a lead. Switching directly between occupied vehicles during an incident remains unsupported.

### Preserve concurrent companion and rival work

Integration retains the updated Ride Together cab, standby and resumption lifecycle. New invitations, summons and automatic arrivals wait during an active confrontation; an already present participant keeps hold/follow and passive/defensive commands. A participating companion ordered to hold can defend against an actual nearby attacker while the controlled lead drives elsewhere, with the existing stance, target, range, sight and clear-shot checks still applied. A police or civilian witness records that shooter's body and position without attributing the shot to a hidden driver or inventing knowledge of their vehicle.

Rival cargo and operations keep their separate ownership and persistence. A marked rival collection cannot stage a competing meeting during the confrontation; it may stage after the incident releases that gate. The merged interface retains both rival controls and the contextual NO SCRIPT card. Existing campaign and archive behavior is covered by the 34 passing compatibility cases listed in section 7.

## 2. Architecture and execution order

| Responsibility | Source | Boundary |
| --- | --- | --- |
| Venue, cast, item, incident and receipt contract | [game/no-script.ts](../game/no-script.ts) | Authored identities and values are shared by simulation, persistence and presentation. |
| Incident director | [game/core/no-script.ts](../game/core/no-script.ts) | Initiation, actor responses, paired movement, physical collection, reporting, departure and one settlement path. |
| Simulation integration | [game/core/simulation.ts](../game/core/simulation.ts) | Input ownership before movement; resolution after ordinary damage, pursuit and contacts; capture and restore. |
| Officer decisions | [game/core/police-pursuit.ts](../game/core/police-pursuit.ts) | Containment and surrender require existing acquisition and perception; ordinary pursuit remains authoritative. |
| Saved police knowledge | [game/core/no-script-evidence.ts](../game/core/no-script-evidence.ts) | Preserve actual suspect/vehicle observations, last-known position and a cleared pursuit; rebuild search without fabricating live sight. |
| Companion handoff | [game/core/partner.ts](../game/core/partner.ts), [game/protagonists.ts](../game/protagonists.ts) | Control swaps existing bodies while position, health, damage cooldown and relevant effects stay with the person. |
| Checkpoint parsing and synchronization | [game/core/no-script-save.ts](../game/core/no-script-save.ts), [game/core/save.ts](../game/core/save.ts) | Additive versioned record, bounded authored values, coherent ownership, terminal receipt and cash together. |
| Input, feedback and save scheduling | [game/input.ts](../game/input.ts), [game/main.ts](../game/main.ts) | Rebound keys, controller and touch share actions; audio/dialogue reuse existing channels; failed writes stay pending. |
| Contextual display | [game/ui-no-script.ts](../game/ui-no-script.ts), [game/no-script.css](../game/no-script.css) | Context, available action, held loot and surrender; existing wanted display stays authoritative. |
| Props, bags and poses | [game/render/no-script.ts](../game/render/no-script.ts), [game/render/renderer.ts](../game/render/renderer.ts) | Bounded scene resources; ordinary skinned rigs and damage presentation; scene state only. |
| Existing shop integration | [game/render/clothing-stores.ts](../game/render/clothing-stores.ts) | Physical goods replace corresponding static stock, real staff replaces the visual clerk, and signs/alarm reflect the incident. |
| Ambient arbitration | [game/core/city-crime.ts](../game/core/city-crime.ts), [game/core/world-incidents.ts](../game/core/world-incidents.ts) | A competing ambient scene does not claim the active confrontation. |

`prepareNoScript` streams eligible cast, records prior player footing and determines which semantic input owns the frame. It can start a demand, suppress incompatible actions while someone is held, or complete a surrender offer. Ordinary movement, damage and policing then run. `stepNoScript` reads those results, releases invalid attachments, advances civilians, reports through the crime hook and decides whether departure can settle. Resolution follows damage and police contacts so payout cannot precede an arrest or defeat in the same simulation step.

The incident phase is a presentation summary: robbery, standoff or escape. Reporting, attachment, surrender, individual goods and actor behavior remain separate fields. A robbery need not visit every phase. Leaving with nothing, taking one item without holding anyone, surrendering, and defeat before collection are valid paths.

## 3. End-to-end implementation sequence

The record distinguishes source implementation, automated simulation evidence and direct experiential acceptance.

| Stage | Deliverable and purpose | Current record |
| --- | --- | --- |
| 1 · Establish boundaries | Inspect shop geometry, activity ownership, police evidence, companion identity, input conventions and checkpoints before adding a director. | Source integration points selected; scope uses actual open clothing shops. |
| 2 · Define the contract | Stable identities, one active incident, independent item states, outcomes, bounded history and explicit tuning. | Shared data module and three venue configurations implemented. |
| 3 · Start naturally | Stream real adults; recognize demand, deliberate aim and relevant violence; vary freeze, flight, surrender and resistance. | All authored shops initiate without a mission; ordinary combat initiation and a fleeing witness's actual telephone route pass simulation cases. Visible coherence pending. |
| 4 · Connect goods to economy | Reachable fixtures, removable/damageable stock, held value separate from cash, physical bags and feedback. | Separate break/collect actions, deferred cash, one-time settlement and fresh-versus-loaded rendering state pass. Visible reach, alignment and sound feedback pending. |
| 5 · Add the signature hold | Adult-only eligibility, grab/hold/release, paired movement and interruption cleanup. | Bounded movement, injury release, passage through an actual shop entrance and blocked-turn footing/heading rollback pass. Control feel and clipping pending. |
| 6 · Distinguish policing | Report existing evidence, require perception, contain eligible standoffs and physically approach surrender. | Queued-shot interruption, containment invalidation, throttled dialogue, physical surrender approach, barrier rejection and ordinary arrest pass. Arrival pacing and visible custody pending. |
| 7 · Keep both leads present | Reuse Ride Together, safely hand off physical control, keep personal state and shared pursuit, assign goods by person. | Actual identity/health handoff, outgoing follow movement, participant observation and guarded defensive fire pass. Handoff presentation in motion pending. |
| 8 · Close outcomes and saves | Escape, abandon, surrender, arrest, defeat and interruption release ownership and settle once; active loads retain depletion/reporting. | Outcome guards, repeated settlement/load, active checkpoint release, evidence restoration, malformed-save rejection and campaign/archive compatibility pass. In-game continuity and storage-error presentation pending. |
| 9 · Integrate presentation | Existing camera, readable gestures, stock/bags, alarm/sign aftermath, restrained HUD, remapping and accessibility settings. | Simulated keyboard/controller/touch actions and CPU prop-state checks pass. Screen layouts, physical devices, contact, readability and mix pending. |
| 10 · Complete production finish | Review voice/timing, tune control and balance, observe overlapping activity, fix visible defects and demonstrate a continuous sequence. | Pending. AAA/trailer quality is not demonstrated by source. |
| 11 · Release | Integrate current main, preserve concurrent work, publish through GitHub Pages and report actual deployment/live evidence. | Release owner records actual commit, workflow and public status; no success inferred here. |

## 4. Persistence and continuity decisions

### Preserve the active incident

The optional version-1 record contains venue attempts/cooldowns, item depletion, actor position/health/behavior, active identity, report, participants and each lead's carried value. Legacy checkpoints without the field remain valid. Active captures use the same checkpoint sample as player, partner and vehicles; no parallel robbery slot is created.

On load, temporary physical attachment is deliberately released. A surviving held actor becomes released, and stale live police observation, surrender progress and attachment controllers are cleared. Carried value and missing stock persist. The evidence helper retains actual suspect/vehicle descriptions and last-known observations; it also retains a pursuit already cleared before the save. Searchers must reacquire the player. Transient officers and navigation reconstruct through existing checkpoint behavior; their instantaneous decisions and paths are not serialized as frozen controllers.

### Commit cash and receipt together

Only successful escape credits carried value, capped by the existing cash limit. Venue incident identity, resolved outcome and bounded receipt history guard against repeated settlement. Terminal synchronization copies receipt/aftermath with cash even if a later activity restricts ordinary positional capture. Main acknowledges the saved revision only after storage succeeds and keeps its retry path on failure. Integration with the standard Save / Load screen retains the pending-checkpoint retry, NO SCRIPT revision tracking and active-incident capture alongside the quota-specific storage notice and autosave headroom reservation for growing stored records.

A normal active reload therefore cannot turn recorded taken stock into fresh goods. This preserves Save / Load's intentional older-timeline semantics and does not claim tamper-proof browser storage.

| Invariant | Source evidence | Remaining practical uncertainty |
| --- | --- | --- |
| One physical body per person | Stable actor IDs, `noScriptActorRecord`, real-staff replacement and dedicated partner handoff. | Streaming, downed bodies and handoff presentation. |
| Release owns the USE press | `interactNoScript` returns after release; held/surrendering input masks other actions. | Physical-device timing and displayed action clarity; simulated input edges already pass. |
| Damage can interrupt holding | Ordinary health/reactions, status checks and `stepHeld` release. | Overlapping impacts and narrow geometry in motion. |
| Goods cannot pay twice in one incident | Item identities/phases, identity/outcome/history guards, strict carrier totals and save values. | In-game save/reload and storage-error presentation; repeated settlement/reload state already passes automated checks. |
| Hostage harm is not rewarded | Payout uses authored collected goods only; surrender/arrest/defeat/interruption pay zero. | Reward pacing remains a play-quality judgment. |
| Switching preserves person and incident | Bodies swap control, effects/attention remap, goods remain per-lead, partner sighting sustains pursuit. | Repeated handoffs amid live movement/damage. |
| Police act on acquired evidence | Address/time report, officer perception, visible valid hostage and ordinary arrest. | Arrival pacing, sight-line edges and visible containment. |
| Saves cannot author new goods/adults | Known identities, finite bounds, version/serial, ownership, eligible hostage and participant validation. | Feature-specific archive rejection presentation. |

## 5. Acceptance matrix

These rows preserve the feature request's thirteen completion criteria. Automated evidence names the state paths exercised by the final merged checks in section 7. Direct visual, audible, physical-device and performance acceptance remains separate.

| Requested criterion | Implementation and automated evidence | Remaining acceptance |
| --- | --- | --- |
| Free-roam initiation without accepting a mission | Lifecycle cases start every authored shop with adult cast, no mission ownership or initiation payout; ordinary combat also starts an incident through the complete simulation pipeline. | Observe discovery, entry and clarity of demand/threat feedback at normal gameplay zoom. |
| Visible, coherent, interruptible NPC responses without stuck actors | Lifecycle cases cover injury release, saved aftermath, recovery away from the player and a fleeing actor reaching the actual telephone before calling. | Observe response variety, poses, crowd circulation and visible navigation recovery. |
| Physical valuables with clear feedback and consistent rewards | Lifecycle/save cases cover separate display break/collection, held value before departure and one payout through re-entry and repeated reloads. CPU scene cases distinguish fresh pickup from loaded depletion and broken glass. | Confirm visible reach, fixture contact, silhouettes, bags and audible pickup/break feedback. |
| Responsive adult hold/release with reliable cleanup | Lifecycle cases cover adult eligibility, bounded diagonal speed, suppressed sprint/attack, injury release, passage through an actual shop entrance and blocked-turn footing/heading rollback. Complete surrender releases the held actor. | Assess responsiveness, hand/body contact, clipping and interruption presentation. |
| Distinct standoff policing, de-escalation and surrender | Police cases preempt queued shots, throttle dialogue, end containment after violence/injury/lost sight, require physical surrender approach, reject arrest through barriers and complete ordinary custody once. | Observe officer spacing, containment poses and custody; produce and mix the missing police performances. |
| Both protagonists participate without continuity loss | Police/lifecycle cases preserve identity, position, health, pursuit, cash and carriers across foot-only handoff; Q moves the outgoing lead through normal follow behavior. A participating companion on hold can return fire under existing defensive guards while the controlled lead occupies a hidden car. | Observe switching, shared departure, passenger seating and readability of hold/follow and passive/defensive behavior. |
| Seamless continuation into ordinary pursuit | Lifecycle/police/save/street-report cases cover original alarm evidence, actual telephone arrival/call completion, interrupted/unseen/no-phone reports, participant sightings, occlusion/aircraft separation and evidence restoration. Actual-shooter police/civilian reports do not expose a hidden driver or unseen vehicle. | Observe continuous on-foot/vehicle departure, pursuit pacing, sirens/dialogue and recognition feedback. |
| Escape, abandon, surrender, arrest and defeat settle without duplicates or stranded actors | Lifecycle/save cases pay escape once, forfeit goods once for abandon/arrest/defeat/interruption, release incompatible scene ownership and retain aftermath/recovery. Complete surrender releases the hostage, waits for physical arrest and forfeits once. | Observe terminal transitions, civilian dispersal, closed-shop aftermath and recovery presentation. |
| Checkpoints, recovery, story/activity gates and owned vehicles remain compatible | Seven save cases cover legacy records, active injuries/depletion, release on load, repeated terminal reloads, evidence, witness timing and malformed state. All 34 campaign/archive cases pass, covering progression, retained vehicles, storage/import safeguards and partner history. Marked rival staging waits for incident completion. | Observe save/load/rejection UI, recovery feedback and activity transitions. Rival cargo retains its separate source-level ownership. |
| Keyboard, controller, touch and presentation preferences remain usable | All 27 input cases pass, including rebound keyboard/X+Y surrender, focused Space/Enter, touch cancellation and deliberate mouse/touch/stick aim without hover/drift threats. CPU rendering verifies reduced-motion removal. Flash/blood preferences retain source wiring. | Physical-device use, touch layout, labels, focus, simultaneous controls and rendered accessibility presentation remain unverified. |
| Stable browser/WebGL performance during overlapping activity | Source bounds cast distance and resources, reuses geometry/materials, fixes fragment counts and includes disposal. Production packaging succeeds. | Frame time, draw calls, memory, resource lifecycle and busy-scene performance are unmeasured. |
| Representative gameplay visually and interactively verified; untested paths documented | Named simulation/adapter cases pass; this record identifies remaining observations. The approved browser cannot create WebGL2 even for the baseline public game. | Direct graphical and physical-device acceptance remains blocked/unverified; no rendered gameplay evidence is claimed. |
| Responsive, polished, varied, enjoyable and suitable for a launch trailer | Continuous-system architecture, three authored venues and the tested state paths are present. | Animation/contact, pacing, balance, mix, variety, enjoyment and AAA/trailer readiness require production judgment. |

## 6. Remaining production finish

**Animation and control feel.** Gestures use the existing skinned rigs. Grab/release timing, slowed paired movement and blocked-footing rollback are authored in source. Hand-to-body contact, counter reach, carried-bag placement, fleeing circulation, shop floor alignment and camera visibility need observation at normal gameplay zoom. Correct observed defects before expanding the venue set.

**Voice and audio.** Existing mastered shopkeeper performances are reused for the confrontation opening and a context-appropriate release beat. They come from [incident-voice-takes.ts](../game/incident-voice-takes.ts) and the existing [incident dialogue catalog](../game/world-incident-content.ts): “The register, the stock… oh, God.” and “Is everyone out? Is everyone out?” A line requires the living nearby clerk, an idle dialogue channel and the shared gap; the release beat can be skipped rather than queued over existing speech. Playback uses the actual clerk's position and name. Existing spatial impact, pickup, alarm, interaction and settlement cues, police subtitle dialogue and pursuit music remain integrated.

Two existing protagonist turns are reused from [heist-dialogue.ts](../game/heist-dialogue.ts): Mara's “Go! Go!” from `hx_pickup`, 0–1.415 seconds, on release; and Kian's “I think we lost them” from `hx_clear`, 0–1.54 seconds, after successful escape. Playback requires that actual character to be the controlled lead or a living nearby partner. Mara's release line takes precedence over the clerk fallback. The original recordings remain unchanged; only complete existing turn boundaries play. Short NO SCRIPT cues wait for a cold decoder so their beginnings are retained.

The specifically needed police performances remain “Hold your position. Let them go. You can still surrender.” and “Keep your hands up. Stay where you are.” Inspected existing police recordings concern a different car seizure or evidence dispute. ElevenLabs voice listing failed twice and model guidance failed with MCP `-32603: Internal error`; no credential fallback was present. Retries stopped and no new generation was created. Subtitles and existing cues remain functional. Audible speech, repetition, radio priority and mix over traffic remain pending acceptance.

**Pacing and balance.** Values and recovery intervals are explicit in [the feature guide](no-script.md). They are initial authored balance, not player-validated economics. The alarm delays, fear transitions, officer spacing, collection opportunities and recovery windows still need to demonstrate varied, enjoyable decisions. Taking or harming a hostage must never become a reward requirement.

**Device usability.** Keyboard, controller and touch feed the same semantic actions. Pending acceptance concerns displayed-action accuracy, immediate release, a surrender hold that does not also collect/grab, custom-binding legibility and a card that leaves necessary movement and aiming clear. Coarse-pointer targets have a 44 px minimum in CSS; that is source evidence, not physical-device acceptance.

**Performance and lifecycle.** Distance limits and bounded resources constrain the added scene, but there are no measurements here. The feature's specific unproven criterion is stable play when its cast, props and police overlap existing traffic and combat. Resource disposal and recovery restocking need real lifecycle evidence; this record makes no frame-rate or memory-budget claim.

## 7. Evidence and validation boundary

Source review traced initiation and semantic input ownership; collection and injury paths; reporting into existing police decisions; surrender's ordinary arrest path; per-person handoff; guarded settlement; checkpoint parsing/capture/load; and renderer/UI consumers. Evidence is identified by source file and function above. It supports the architecture and intended behavior while leaving experiential acceptance open.

The user approved validation and focused test additions for this task. The final merged implementation passed the following focused and compatibility checks. No additional CI trigger was introduced.

| Executed check | Observed result | What it establishes |
| --- | --- | --- |
| [Lifecycle tests](../tests/no-script.test.ts) | 11 passed. | All-shop initiation, break/collection, deferred/idempotent settlement, injury release, full-pipeline entrance/blocked-turn movement, reporting, recovery and scene interruption. |
| [Police tests](../tests/no-script-police.test.ts) | 15 passed. | Perception-gated containment, physical surrender/arrest, partner handoff/follow, exposed participant sightings, deferred rival staging, guarded partner return fire while the lead occupies a hidden car, and actual-shooter police/civilian reporting without revealing that driver. |
| [Save tests](../tests/no-script-save.test.ts) | 7 passed. | Legacy/active/terminal state, safe attachment release on load, repeated settlement/reload, retained and cleared evidence, witness timing and malformed-state rejection. |
| [Rendering-state tests](../tests/no-script-render.test.ts) | 2 passed. | CPU scene-state behavior: loads do not replay pickup/airborne debris; fresh collection animates once and reduced motion removes goods immediately. No WebGL frame is produced. |
| [Input tests](../tests/input.test.ts) | 27 passed. | Existing input behavior plus rebound keyboard/controller surrender, focused buttons, touch cancellation and deliberate mouse/touch/stick aim. These use simulated adapters, not physical devices. |
| [Street-report tests](../tests/street-report.test.ts) | 2 passed. | A witness reaches the actual receiver and completes the call before dispatch; interrupted/unseen/no-telephone paths cannot dispatch. |
| [Campaign-save tests](../tests/campaign-save.test.ts) and [save-archive tests](../tests/save-archive.test.ts) | 12 campaign and 22 archive cases passed. | Campaign progression/rewards, retained vehicles, legacy migration, partner history and the exercised archive/import/storage safeguards remain compatible with the merged implementation. |
| `npm run build` | Passed on the merged implementation: `tsc --noEmit`, 580-module Vite production build and corresponding-source archive. | Type consistency, production bundling and source packaging. Vite reported the expected large-chunk warning; this does not establish performance. |
| [Opening voice tests](../tests/opening-voice.test.ts), separate run | 3 passed, 1 failed. | New NO SCRIPT cold-decode and existing decode/scene-switch cases passed. The existing broader opening-cue coverage case failed with `Missing dialogue for friday_phone`; this suite is not reported as clean. |

The focused groups passed **64/64** cases. The campaign/archive groups passed **34/34**, for **98 passing core and compatibility cases**, including reruns after the standard Save / Load integration. Its malformed-file assertion was updated to the new user-facing wording without changing the rejection behavior. The opening-voice result is reported separately and is not included in that total. These are scoped checks, not a claim that every repository test or every gameplay path has been exercised. Existing archive tests use in-memory storage; browser quota reservation and the new in-place bank selection paths received source review but are not established by those assertions.

During the approved visible Codex browser review, even the existing public game failed WebGL2 initialization, with renderer/vendor reported disabled. The remote browser also could not reach the workspace localhost preview. No rendered gameplay, in-game audio mix, physical-device interaction or representative frame-time acceptance is therefore claimed. A different browser was not substituted for the user's specified environment.

The repository's [AGENTS.md](../AGENTS.md) requires explicit current instruction and approval for browser, game and headless actions. Pending evidence here is tied to concrete acceptance criteria: correct paired movement in motion, audible feedback over the live scene, actual containment/custody, physical-device operation, checkpoint continuity and stable overlapping activity. This is not a blanket routine smoke-test requirement. Each completed observation should record what ran, device/settings, observed result and remaining defect or uncertainty. Unobserved paths stay pending.

## 8. Release record

GitHub Pages is the required release path for completed game changes. Its publish workflow is exempt from the separate headless-approval rule; opening the public game remains its own browser/game action. The release owner records the integrated commit, publish workflow result and public URL in the delivery report. A successfully published artifact and verified playable behavior are separate evidence.

No commit, workflow success, public-game observation, performance measurement or AAA approval is invented in this document.
