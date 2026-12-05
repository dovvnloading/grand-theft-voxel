# Long events: implementation plan

**Status:** proposed architecture and delivery specification. Current-runtime notes identify their inspected source; this plan implements no LE capability.

**Baseline:** [`5eaefd9f41d81e52081f60ebc556c9e129bfeec3`](https://github.com/dovvnloading/grand-theft-voxel/commit/5eaefd9f41d81e52081f60ebc556c9e129bfeec3).

**Latest-main integration delta:** implemented hold-ups at [`a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8`](https://github.com/dovvnloading/grand-theft-voxel/commit/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8), reconciled in [current systems §8](current-systems.md#8-latest-main-reconciliation).

**Read with:** [overview and event catalog](README.md), [current systems](current-systems.md).

## 1. Delivery contract

Add **exactly fifteen** authored long events, identified as **LE01–LE15**, through the existing rare-encounter director. LE01–LE12 belong to Mara in Vesper Bay; LE13–LE15 belong to Kian in Bellwether County. Each has **three chapters**, with a target of **30–45 minutes of active play** across the whole story. Individual chapters should normally occupy 8–15 active minutes, but their authored timing must sum to the event's stated total. Traversal that develops a relationship or changes the situation counts; idle waiting and appointment cooldowns do not.

Follow-ups use a proposed **3–8 minutes of eligible free-roam time**, plus a meaningful departure and return. The original **20–35 minute new-rare-opportunity interval** remains shared with existing M/K encounters. No next-day waiting requirement is added. These duration and capacity targets are **unmeasured design proposals**, not performance or playtest results.

The playable expansion must work with captions, readable physical clues and ordinary controls. Recorded VO comes later. Each event needs changing objectives, a consequential decision, an interruption policy, alternative outcomes and a recognizable aftercare state. The implementation should preserve those differences instead of translating every story into the same sequence of interactions.

## 2. Extend the existing owner of rare events

`game/core/rare-events.ts` remains responsible for eligibility, selection, offers, activity ownership, chapter admission, settlement and return appointments. Do not introduce a second LE director with its own independent lottery or foreground slot. The existing ambient-crime and Night Work directors remain separate systems, coordinated at admission.

The newer cash-counter hold-up layer is an existing player-initiated activity, not another source of LE offers. Preserve its authored targets, reporting, proceeds, pursuit and service behavior. Integrate its existing admission and save paths rather than cloning them inside long-event handlers.

Introduce a handler registry that resolves behavior from a registered definition. Replace assumptions based on M/K ID prefixes and owner-specific dispatch with explicit handlers. Existing M/K definitions receive adapters around their current implementations. Their eligibility, controls, leave behavior, rewards and aftermath must remain unchanged unless a separately scoped correction is necessary.

The registry needs these responsibilities:

| Responsibility | Required contract |
| --- | --- |
| Identity | Stable event ID, owner, region, definition revision and chapter count |
| Eligibility | Pure decision with a reason; no RNG consumption, spawning or state mutation |
| Anchors | Current chapter's discovery, staging, return and aftermath locations |
| Preparation | Validate routes, geometry, resources, required actors and transport |
| Admission | Create a deterministic run proposal without publishing physical changes |
| Execution | Advance the active stage from player action and simulation evidence |
| Suspension / withdrawal | Distinct policies and authored results |
| Restoration | Reconstruct a saved stage without rerunning admission or decisions |
| Presentation | Objective, local prompts, actors, props, cues and recap |
| Aftercare | Derive the settled world's visible state from durable facts |

The registry is a dispatch mechanism, not a scripting language. Implement event mechanics in small event modules. Shared helpers can handle escort attachment, inspection, custody transfer, barriers, appointment scheduling and effect transactions. Avoid adding another large switch statement to `core/rare-mara.ts` or `core/rare-county.ts`.

## 3. Proposed file responsibilities

The new filenames below are planned locations, not files already implemented by this planning change.

| Location | Planned responsibility |
| --- | --- |
| `game/rare-types.ts` | Registered ID union, legacy/long record and run discriminants, versioned shared contracts |
| `game/rare-events.ts` | Combined catalog; keep one authoritative definition lookup |
| `game/long-events/catalog.ts` | LE definitions, ownership, three-chapter declarations, budgets and narrative anchors |
| `game/core/long-events/registry.ts` | Handler registration and legacy adapters |
| `game/core/long-events/le01.ts` through `le15.ts` | Individual mechanics, stage graph, decisions, outcomes and restoration |
| `game/core/long-events/transactions.ts` | Proposed-transition validation, receipts, consequences and persistence acknowledgement |
| `game/core/long-events/entities.ts` | Logical identities, staging reservations, materialization and retirement |
| `game/core/long-events/cues.ts` | Conditioned cue requests, cancellation generations and durable recap entries |
| `game/core/rare-events.ts` | Existing director extended to call registered handlers and manage fair appointments |
| `game/core/rare-save.ts`, `game/core/save.ts` | Migration, record/receipt/owner validation and snapshot reconstruction |
| `game/core/simulation.ts`, `game/protagonists.ts` | Admission, checkpoint guards, activity lock, recovery and protagonist restoration |
| `game/core/holdups.ts`, existing venue/retail service gates | Reciprocal admission and service ownership; retain independent reports and proceeds |
| `game/ui-rare.ts`, `game/main.ts` | Clear suspension/withdrawal controls, journal, captions and save acknowledgement |
| `game/render/rare-events.ts` and bounded presentation helpers | Registered appearance and props; render committed state only |

Keep the simulation authoritative. UI and renderer code must never grant rewards, invent evidence, complete a stage or choose an ending.

## 4. State model and narrative invariants

Retain common rare progress for discovery, completed visits, appointment and settlement summaries. Add discriminated long-event data rather than putting every new fact into unrestricted string-keyed bags. Legacy adapters may continue using their existing flags, values and text maps.

A long event has one durable record containing its definition revision, settled chapters, committed facts, person/vehicle identities, effect receipts, cue history and aftercare. Its current chapter run has one canonical home: active, or suspended. Moving it to suspension must remove the active copy. A record cannot contain both an active and suspended run, and a completed chapter cannot remain executable.

Terminal closure is distinct from completing all three chapters. When withdrawal or casualty is terminal during a reached chapter, it settles that chapter with its actual index and an immutable terminal outcome; it cannot manufacture visits to later chapters. Closure between visits preserves the already settled chapters and creates no settlement for the unstarted appointment. Either closure removes future appointments and executable runs while retaining their committed consequences.

Illustrative data contract, **not implementation code**:

```text
LongEventRecord
  eventId, definitionRevision, owner, region
  discovered, selectedVariant, variantSeed
  settledChapters: ordered receipts with normal-or-terminal settlement
  facts: event-specific discriminated facts
  entities: durable identities and condition
  effects: committed effect receipts
  cueHistory: narrative delivery and cancellation state
  aftercare: outcome and acknowledged return beats
  terminalOutcome: optional immutable closure and reachedChapterIndex
  appointment: eligible-time deadline and departure requirement
  suspendedRun: optional current chapter snapshot

LongEventRun
  eventId, chapterIndex, stageId, runRevision
  elapsedActiveTime, stageActiveTime, savedLocalProgress
  sceneLeaseId, entityReferences, cueGeneration
  interruptionPolicy, pendingTransitionId
```

Stage identifiers are stable authored names. If compatibility code still needs a numeric stage, derive it through that definition's stage table; do not persist an independently editable second stage value. Ownership and region come from the catalog and must agree with the saved record. LE01–LE12 cannot become Kian stories through character switching or malformed state.

Facts must distinguish what happened from what somebody believes. Store the evidence obtained, custody or disclosure, the player action, and the affected person's knowledge separately where the story needs those differences. An NPC cannot react to a confession the player never made. A physical item being destroyed must not erase an already committed copy or witness account.

## 5. One shared discovery schedule

Keep the existing saved rare RNG, eligible-time accounting and 20–35 minute first-opportunity gate. Add LE definitions to that catalog's candidate process. Never roll in rendering, dialogue, map display or save restoration.

A new offer requires the same peaceful/free-roam eligibility as existing rare content, the owning protagonist, accessible region, a suitable discovered neighborhood and a valid authored anchor. The offer's variant and selected contact are stored once. Driving away, changing characters, reopening the map or reloading cannot reroll them.

Eligible-time clocks pause during incompatible work, menus, recovery and pursuit. A new LE chapter must not become overdue because the player spends real-world time away from the game. Original M/K follow-up timing remains unchanged. LE chapters schedule their 180–480-second proposed interval once when the previous chapter settles; suspension and resumption are not new chapters.

An active hold-up demand or unresolved report is incompatible time, including the brief wind-up before wanted state changes. Its existing till lockout still uses simulation time; do not convert that timer to the rare director's eligible-time clock or treat expiry as police clearance.

Prevent the new stories from starving the original catalog:

- Preserve a single new-story-ready deadline. LE follow-up completion, suspension, rumors and aftercare must not continually push that deadline farther away. First-chapter settlement may establish the shared quiet interval; later LE visits do not repeatedly restart it.
- Give ready appointments an age measured from first eligible readiness. Rank ready nearby original and LE appointments using that saved age, then a stable tie-break. Do not use catalog order.
- Keep original encounters in the new-offer pool with their existing eligibility. New content receives no blanket priority for being newly installed.
- When both an original and an LE appointment are ready and reachable, use a proposed maximum of two consecutive LE invitations before offering the waiting original. This is an unmeasured fairness target; the player remains free to decline.
- A known appointment does not expire because another activity was accepted. Its journal entry explains where to return and whether it is ready.

Optional rumors are a discoverability fallback after the shared gate opens. A rumor can point toward an eligible neighborhood or available meeting; it cannot bypass owner/region/story gates, leak an undiscovered ending, auto-accept a chapter or spawn an emergency. Limit each event to one outstanding rumor and retire it when its offer becomes known.

## 6. Foreground priority and cross-system ownership

Add one admission query used by new LE acceptance, protagonist switching and relevant existing activity starters. Return a structured reason rather than duplicating slightly different boolean gates. Integrate with `cityCanStart()`, `rareAvailable()`, `crimePlayerBusy()`, hold-up admission and existing story locks; do not assume their current checks cover every new path.

| Existing condition | LE behavior |
| --- | --- |
| Recovery, death resolution, unavailable checkpoint | Defer admission; preserve the invitation |
| Active campaign segment, race, business shift, Night Work, city/county work or ride | Existing activity retains ownership |
| Engaged/reported/personal ambient crime | Resolve or safely leave that incident before accepting |
| Active hold-up demand or `holdups.pending` report | Defer LE admission, resumption and protagonist switching; preserve the invitation and report |
| Uncommitted ambient scene | Do not borrow its actors; admission may clear it through the existing policy |
| Another active rare chapter | No second foreground chapter |
| Safehouse/venue interior or airborne transport | No ground-story acceptance through projected coordinates |
| Ordinary free roam and an invitation | Show a local, deliberate acceptance action |
| Settled chapter awaiting a return | Release normal free-roam systems and character switching |

Within an active chapter, one owner controls the objective, local action priority and narrative dialogue queue. Background traffic and harmless city life may continue. A random director cannot assign a new threat to the chapter's cast or vehicle. Existing promises remain visible in the journal without fighting the active objective.

Apply this exclusion reciprocally: an active LE chapter blocks starting a counter demand until the player safely suspends or withdraws. A suspended LE record may coexist with an independent hold-up, but its resume action and aftercare transactions wait until that incident is resolved. Do not cancel `holdups.active` or clear `holdups.pending` merely to grant a new foreground owner. After a reported demand, only the existing pursuit-clearance or recovery path resolves the report; a dialogue choice, scene lease or character switch cannot secure the take.

The proposed suspension capacity is one unfinished LE chapter per protagonist. Other completed-chapter appointments do not consume this slot. If a second LE chapter would exceed capacity, explain the existing unfinished commitment and offer its resume location. Do not silently abandon it. This bound is a design proposal and can be revised before implementation if it harms ordinary exploration.

## 7. Preparation and scene leases

Each chapter declares a scene lease: event/run ID, neighborhood, anchor alternatives, reserved interaction area, cast slots, vehicle slots and required route/collision conditions. A lease protects the scene's resources; it does not close an entire district.

Preparation must resolve the actual current world, including county access, venue thresholds, road geometry, parked cars, retained vehicles and other authored activities. Prefer authored location identifiers plus validated local placements. Do not assume a lore district name matches the runtime geography. A blocked primary location may use a defined secondary placement only if the narrative and route still make sense.

At sites shared with a real till, respect its exact customer/staff positions, exit and current service gate. Event tables, collection books and payment props do not become new `HOLDUP_TARGETS`. Do not borrow a clerk for an LE cast while their counter incident owns the interaction.

Validate the whole initial cast and transport plan before acceptance commits. A failed setup retains the offer, consumes no chapter, causes no offscreen injury and pays nothing. Retry only on a meaningful change or a bounded delay; never delete a player car to make room.

Lease restoration is deterministic. A saved run recreates its lease before materializing entities. If a transient obstruction prevents resumption, keep the run suspended and state the obstacle. If content revision removed an anchor, use an explicitly authored migration anchor. Neither path may advance a decision as compensation.

Aftermath uses a separate proposed reservation: a named, bounded pad with an anchor, logical entity IDs, allowed dressing and compatibility rules. Settling a chapter releases its active scene and route leases; a lasting chair or notice does not retain the entire gathering area. Placement work must assign these smaller pads and preserve essential access before the event can ship.

A later leased scene may temporarily suppress only explicitly compatible, non-interactive aftermath dressing. This does not erase its outcome, change custody or move owned property. Restore the same logical presentation when the temporary scene releases the pad. An actual owned object, occupied vehicle or participating person must follow ordinary ownership and retirement rules; if it obstructs a proposed scene, use an authored alternative or defer admission. Rendering order never decides which story's memory survives.

## 8. Persistence before visible consequences

The current `captureCheckpoint()` creates an in-memory snapshot; `storeCheckpoint()` performs the validated durable write. The existing rare hook does not report storage success. Long events need a small acknowledgement bridge so a decisive branch cannot appear complete while its save was refused. [Current behavior and sources](current-systems.md#5-persistence-is-substantial-but-bounded).

At the newer reconciled main revision, `main.ts` already acknowledges a hold-up snapshot marker only after successful storage and keeps failed writes eligible for retry. Extend that existing save path into the proposed coordinator; do not introduce a competing writer or claim its current marker is a general transaction receipt. Every candidate checkpoint preserves the current `holdups` progress alongside LE facts. A failed LE write must not acknowledge an unwritten hold-up report, and a delayed LE acknowledgement must not restore a superseded report or pre-forfeiture cash. [Implemented delta and sources](current-systems.md#8-latest-main-reconciliation).

Use a proposed transition transaction:

1. **Prepare:** build a detached candidate checkpoint and a scoped mutation containing the decision, resulting stage, actor intent, money, evidence, effect receipts and cue generation. Capture the expected event/run revisions, affected resource revisions and world/recovery generation. Validate checkpoint eligibility and reserve those resources without publishing the consequences.
2. **Persist:** compare the expected revisions immediately before the write. A mismatch invalidates the uncommitted proposal and requires preparation again. Serialize and validate through one ordered storage coordinator; acknowledge the transition ID, snapshot revision and generation only after storage succeeds.
3. **Publish:** compare the acknowledgement with the pending transition and current generation. Publish only its committed event projection and reserved resource changes, then materialize compatible entities and emit valid cues. Never replace the live world with the detached candidate checkpoint.
4. **Reconcile:** after load or a stale presentation acknowledgement, resolve the durable transition by identity and receipts. Apply missing committed consequences once, preserving newer physical condition and recovery state. A crash between persistence and presentation resumes the same commitment without paying or deciding again.

Only the affected interaction, its pressure timer and reserved resources wait while a transaction is pending; unrelated simulation may continue. Pin affected logical resources and scene identities, and route conflicting cash, custody, chapter and casualty writes through the same coordinator. Do not permit a second acceptance, branch selection or reward action against the old revision. If a required resource cannot be reserved consistently, defer the action to a valid boundary instead of preparing an unsafe snapshot.

Recovery or a protagonist switch changes the generation and invalidates pending actor movement and dialogue presentation. It does not undo a successful durable write. The coordinator serializes recovery consequences against that committed intent, preserves the current recovery pose and actual damage, and reconciles the owned projection without replaying payment. A stale acknowledgement must never restore an old body, vehicle condition, cash balance or stage over newer state. Release reservations after publication, reconciliation or rejection.

Include hold-up payout, escape and forfeiture among conflicting cash/checkpoint writes. Preserve the implemented distinction between loading an unresolved report and manually recovering from it. Recovery must forfeit unsecured proceeds once and retain till history even when it also closes or suspends an LE chapter; never restore an older LE snapshot over that forfeiture.

A failed write leaves the previous committed state intact, keeps the decision available and gives a concise save-status message. It must not claim the chapter is saved. These revision, reservation and acknowledgement contracts are proposed additions, not guarantees provided by the current checkpoint hooks.

This contract applies to chapter admission, consequential choices, custody/payment changes, suspension, withdrawal, settlement and permanent casualties. It does not require writing every movement frame. Continue bounded periodic checkpointing for ordinary progress. Stage design must identify which actions are irreversible so those facts commit at their action boundary. Continuous combat has a role-aware consequence path that records an irreversible casualty before subsequent narrative progression.

Do not bypass `canCaptureCheckpoint()` by calling a snapshot hook that silently does nothing. Either obtain a valid candidate checkpoint or defer the transition. Recovery-only consequence commits must preserve the established recovery pose while atomically updating money, receipts and durable narrative facts.

## 9. Idempotent rewards and world effects

Keep chapter payout receipts in the existing reward ledger using the proposed stable form `rare_pay_le01_0`, `rare_pay_le01_1`, `rare_pay_le01_2`. Zero-cash settlements also receive receipts. A replayed acknowledgement, resumed chapter, repeated interaction or reload cannot pay twice.

An early terminal closure during chapter index `i` uses only that reached chapter's receipt, with zero new payout unless its authored closure explicitly specifies one. It commits the terminal outcome in the same transaction. `_2` belongs only to a reached third chapter, not to every ending. A closure between visits adds no receipt for the next appointment; existing receipts and paid advances remain unchanged. No closure can issue receipts for unvisited chapters or later reopen a final payout.

Do not use the cash ledger for every scenery toggle. Give each non-cash effect a stable identity such as `le01.c2.public-notice.v1`, a target, typed payload and source decision. Applying an already committed effect is a no-op. Restoration derives the world from receipts instead of rerunning arbitrary callbacks.

| Effect category | Required behavior |
| --- | --- |
| Named person | Preserve identity, survival/condition, relationship and what they know |
| Property or service | Describe the concrete change and its recovery/aftercare state |
| Evidence | Preserve identity, custody, copying, disclosure and destruction separately |
| District/crew pressure | Bounded adjustment once, with an identifiable source |
| Physical dressing | Derive signs, repaired objects, empty places or remembered marks from outcomes |
| Privilege or assistance | Explicit availability, limit and consumption receipt |

Essential campaign contacts, home access, repair, health and required transport cannot become permanently inaccessible because of a random event. Temporary disruption must have an alternate usable access point or an authored recovery path. Effects touching the same target use a declared precedence and compatibility rule. They cannot overwrite each other's state merely because one event was loaded later.

An event favor cannot bypass an existing counter-service suspension, reset a till lockout, cancel a pending report or spend unsecured proceeds as though escape had already completed. Keep ordinary till proceeds and attempt history in their existing subsystem, separate from LE chapter rewards and narrative evidence. Event-specific statements about wrongdoing still need the relevant characters' actual knowledge.

## 10. Generalized suspension and withdrawal

Each stage declares one of three interruption policies: safe suspension, committed pressure with an authored withdrawal, or a short atomic transition that finishes before interruption is offered. Menus themselves pause simulation; the player is never punished for opening accessibility or save controls.

**Suspend:** preserve the current run, physical condition, committed decisions and local progress; cancel obsolete cues; release foreground ownership and retire only safe distant entities. The journal records the current need and resume location. No chapter receipt is issued and no follow-up lottery runs.

**Withdraw:** show a specific consequence before confirmation, such as who is left with the decision or which delivery will be handled without the player. Commit the authored branch, including any loss already caused. Some withdrawals close the story; others lead to a compromised later chapter. This is defined per event, not a generic failure string.

**Resume:** validate ownership, world access and resources, reacquire the lease, restore the exact chapter stage, and present a short conditional recap. Preserve elapsed progress and remaining local pressure; do not restart a countdown with a more favorable result or instantly expire it for time spent suspended.

The UI must distinguish “Pause this chapter” from “Leave this situation.” Existing M12's special suspension remains compatible, while LE behavior uses the registered policy. Other original encounters retain their current leave semantics.

**Where a paused chapter waits.** Suspension stores a place name on the paused run (`run.long.where`), and the pause notice and journal say “Return to … to resume” with it. A handler whose chapter moves away from its meeting place, such as a stop on a coach route or a regroup bay, implements the optional `where(c)` hook in [registry.ts](../../game/core/long-events/registry.ts) to name the spot. Without the hook the director uses the chapter's own place, or the place of another chapter the scene has moved to (within 30 m of its anchor). [Director](../../game/core/long-events/director.ts).

**Where a chapter settles.** A chapter that finishes somewhere other than its meeting place declares `settles` beside `at` in the [catalog](../../game/long-events/catalog.ts). LE04's wrong-accusation chapter, for example, meets at Canal Street Market and settles back at Sutter Court. The departure distance before the next appointment, and the aftermath anchor of a completed story, both use `settles ?? at`. The next invitation therefore never waits for the player to leave a place they already left.

## 11. Death, pursuit, damage and unexpected player actions

New events need an explicit outcome table for essential participants, incidental bystanders, antagonists, drivers and the protagonist. Do not inherit `stepMaraRare()`'s current any-cast-death failure rule. Defeating a hostile may advance a branch; killing a witness can destroy one source while leaving another route; harming a bystander must remain visible in the final account.

Departure during an active threat, arrest/recovery, a wrecked story vehicle and lost evidence require authored handling. A failure to satisfy a mechanic should usually produce a changed situation before permanent closure is considered. Missing collision clearance or a failed spawn is a technical interruption, not a character's moral failure.

Crime attribution uses actual instigator and witness information. Reporting wrongdoing or standing near it cannot automatically criminalize the player. Existing police pursuit owns wanted-state behavior; an LE handler requests a justified response through a narrow adapter instead of editing pursuit fields independently.

Allow normal sandbox actions, but define their consequences. Stealing supplied transport, attacking a contact, setting a prop on fire or arriving with an unsuitable vehicle must not leave the stage waiting forever. Do not conjure a replacement named person, duplicate a unique vehicle or restore lost property merely to keep the preferred ending available.

## 12. Durable cast, transport and aftercare

The current limits of 128 saved rare actors and 48 vehicles are load-validation bounds, not evidence that filling them is cheap. Retain those bounds until measured implementation work justifies a change. New stories should lower accumulation through entity retirement.

Proposed per-chapter working budgets are **six named simulation actors and two event vehicles**, with any exception listed in the event specification. These are unmeasured targets. Use lightweight presentation for non-interactive background crowds; do not simulate a whole procession just to imply attendance. Never count a visual stand-in as a real protected witness.

A durable entity record stores identity, role, condition, ownership, essential possessions and last meaningful location. Materialize it near the player when the stage or aftermath needs it. Retire it when distant, inactive and unobserved, retaining its record. Never retire an occupied vehicle, another protagonist's transport, a retained/garage car, a needed passenger attachment or an entity still visibly participating.

Aftercare is a first-class state, not a new mission. It may contain a repaired frontage, an absent person, a changed routine, a small favor, a notice or a later conversation. Its logical truth persists; physical props and actors appear only when needed. Both protagonists can see physical consequences, while personal invitations and dialogue respect ownership and knowledge.

One shared target cannot have two bodies. Entity lookup, renderer appearance and collision ownership must agree. Dispose retired meshes and invalidate presentation caches when the saved rare revision changes.

## 13. Save migration and restoration, end to end

Keep the existing outer version-1 save envelope and introduce a **version-2 rare payload**. This is a forward-reader compatibility plan: the new reader accepts old saves. It does not promise that an old game build can read new LE progress.

Migration sequence:

1. Parse and validate the outer envelope using the current save pipeline; resolve campaign progress and county access first. Preserve additive `Checkpoint.holdups` through the newer main reader: records, lockouts, report location/time/tier and unsecured take. Initialize untouched tills only when the legacy field is absent.
2. If `checkpoint.rare` is absent, initialize an empty version-2 rare state using the existing deterministic seed convention.
3. If rare version is 1, validate its legacy shape, add the legacy discriminant, preserve every M/K record/offer/run/RNG/cooldown/entity and initialize empty new ledgers. Do not advance time or select an offer during migration.
4. For version 2, validate registered IDs, definition revisions, owner/region, chapter/stage validity, active-versus-suspended exclusivity, terminal closure, entity references and effect/cue receipts. A terminal LE record may contain fewer than three settlements; it cannot retain a runnable chapter or future appointment. Preserve legacy closure semantics in the M/K adapters.
5. Replace both the broad reward whitelist and rare receipt-consistency parser with definition-aware LE support. Preserve all historical receipt formats. Cross-check every settled chapter against its single payout receipt and every receipt against a reached, settled chapter. For an early terminal closure, validate only its actual chapter index; between-visit closure introduces no new receipt. Reject invented receipts for unvisited chapters rather than filling gaps during migration.
6. Replace K-prefix county inference with the definition's region. Validate the active run's owner against the restored active protagonist, and suspended runs against their owning protagonist slots.
7. Restore durable records and committed transitions before actors, vehicles, collision leases and presentation. Rebuild runtime paths and caches; do not call ordinary start handlers.
8. Reconcile unique vehicle snapshots across player, protagonist, garage, mission and rare attachments. Preserve actual damage and casualties; reject contradictory duplicates.
9. Rebuild the relevant world effects once, restore the active objective or suspended recap, and resume only valid cues.
10. On the next normal save, write version 2 through the existing validated rotation. Preserve usable fallback saves if writing fails.

A migrated or imported unresolved hold-up must restart the existing pursuit at its saved location; loading is not manual recovery and must not forfeit or secure its proceeds. A suspended LE can coexist with that report. Reject an unexplained active LE/hold-up foreground overlap while preserving the source bytes; do not repair it by deleting the report. Retain the current hold-up reader's exact target, lockout and take constraints, and keep its transient gesture progress unsaved.

Use an explicit migration table when a released definition changes stage IDs or anchors. A definition revision cannot silently reinterpret an old decision. Unknown future versions produce a clear unsupported-state result while retaining the old bytes.

Maintain the existing 768,000-character outer limit during development. Use bounded records and compact receipts rather than lifting that ceiling by default. Character IDs, stages, entity counts, positions and time ranges remain validated. The decoder must reject a claimed completed chapter without its receipt, an LE13 record before county access, or a Mara run attached to Kian.

Manual recovery, death recovery, import/export, Continue, protagonist switching and safe suspension must agree on which facts are committed. No route may restore an older story outcome while retaining its newer payout.

## 14. Caption-first cues and later VO

Reserve stable cue identities in the separate VO preparation document. Cue identity is independent of an audio filename. The initial implementation displays authored text and appropriate physical feedback even when every recorded asset is absent.

A cue request includes event, chapter, stage, speaker, branch condition, priority, local range/channel, cancellation generation and replay policy. Reject it if the current run revision or branch no longer matches. Switching characters, leaving, suspension, death, a changed objective or settlement invalidates incompatible queued cues immediately.

Persist two distinct concepts: a narrative fact learned by the player, and whether an optional performance cue has played. Essential information enters the journal/recap when the fact commits, so interrupted audio cannot hide the next action. Do not repeatedly replay a long conversation because the player saved midway. On return, choose a concise recap conditioned on the actual branch and known evidence.

Dialogue priority is: immediate safety/critical instruction, direct active conversation, chapter development, optional local recognition, ambient chatter. A high-priority line can interrupt a lower one, but it cannot resurrect its stale continuation afterward. Spatial audio is later presentation; objective progress cannot depend on an audio callback, volume setting or hearing a specific sound.

Existing hold-up alarm, escape instructions and service-suspended feedback retain priority over optional LE return conversation. A leased scene or warm greeting cannot hide the current police objective. After normal clearance, resume only cues still valid for the saved event state; do not replay an interrupted welcome over a threatened or absent clerk.

## 15. Engineering sequence and completion evidence

| Increment | Implemented behavior required before moving on |
| --- | --- |
| A: compatibility foundation | Registered M/K adapters behave as before; LE identity, region and receipts can round-trip through the proposed rare schema |
| B: commit and interruption | Admission, stage changes, safe suspension, withdrawal and recovery have one transaction path and no duplicate rewards |
| C: resources and presentation | Leases, bounded cast, entity retirement, conditional captions and durable recap support a whole three-chapter route |
| D: first representative event | One event includes its compromised outcome, return visits and visible aftercare, playable without recorded VO |
| E: contrasting event | A materially different mechanic proves shared helpers do not force identical story structure |
| F: remaining catalog | Complete the other events in small batches, including their ordinary and interrupted outcomes |
| G: integration and later VO | Preserve original-content pacing and saves; attach recorded assets only after text and branch conditions settle |

The statements below are **acceptance specifications for later implementation**, not new test cases, scripts, audits or CI changes. This planning change does not add or run any of those. The repository's [AGENTS.md](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/AGENTS.md) governs any later verification work.

A completed implementation must demonstrate that an ordinary old save continues; a three-chapter event survives a stop and return; the other protagonist sees the appropriate aftermath; a pending or repeated transaction pays once; blocked staging preserves the offer; interrupted captions leave a useful recap; leaving during a committed threat produces the documented consequence; and original rare encounters remain discoverable alongside LE appointments. Essential services and campaign access remain usable after every allowed outcome.

Compatibility also includes saves from before and after the hold-up addition: reported-but-unpaid cancellation, paid unresolved escape, immediate recovery forfeiture and a failed write must retain their existing meanings alongside a suspended LE. Admission must exclude both the pre-report demand and pending escape without consuming a chapter or clearing the police consequence. These remain future acceptance requirements, not added or executed checks.

Completion evidence should distinguish source review, existing checks actually run, manual gameplay observation and unmeasured targets. Record active-play duration separately from traversal and appointment waiting. Treat bottlenecks, lost context, repeated mechanics and absent aftermath as content defects, even when the state machine reaches its terminal node.

The implementation is complete when the player can tell what happened, return later without losing the thread, and find the city still carrying the result.
