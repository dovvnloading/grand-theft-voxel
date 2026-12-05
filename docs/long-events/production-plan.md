# Long events: production and delivery plan

**Proposed implementation sequence, not a release record.** This document plans work after the documentation package. [Overview and all fifteen plots](README.md) · [Technical contracts](implementation-plan.md) · [VO preparation](vo-and-dialogue.md).

## 1. Scope and delivery standard

The deliverable is **15 complete stories, 45 playable chapters**, plus brief outcome-dependent returns. Each normal route targets 30–45 active minutes across three visits. Travel that develops a relationship or tests a route may count; waiting for an appointment, repeated failed attempts and empty distance do not. If a satisfying scene plays faster, revise the estimate before adding work solely to make it longer.

A complete event has its own physical verb, informed commitment, changing objective, authored consequences, safe stopping policy, persistent recap and observable aftermath. All principal outcomes and relevant interrupted closures belong to its scope. Fifteen openings with one finished ending apiece would not fulfill this plan.

Preserve the current 48 short crime incidents, 22 cash-counter hold-up targets, ten Night Work stories, 25 rare encounters, campaign, businesses, racing, county gate, free coach and protagonist switching. Existing stories are not silently remastered. [Current systems and sources](current-systems.md) distinguish available foundations from proposed capabilities, including the hold-up layer added during this source review.

Initial implementation is caption-first. Recorded performances, voice-provider work, generated audio and final mix review are later production. Cue IDs and dramatic briefs are prepared now so audio does not have to reverse-engineer the game.

## 2. Two complete examples before full production

**First slice: LE04, The Light We Owe.** Its compact site demands reversible configuration, a corrected accusation, multiple visits, different social arrangements, safe suspension and persistent light patterns. It proves a long event can sustain interest without repeated combat or cross-city driving. Build all three chapters, all three principal outcomes, loss/withdrawal closures and a return visit. A polished opening alone does not prove the system.

**Second slice: LE14, Everybody Gets a Stop.** It stresses the opposite risks: county progression, Kian ownership, route choice, real seats, individual consent, early disembarkation, interrupted travel, replacement transport and a persistent stop board. Resolve those before procession, freight and oversize-load stories depend on them.

These are production gates, not permission to discard the other thirteen. Use them to measure duration, technical cost and live-entity budgets. If a mechanic is weak, improve its execution while retaining the event's dramatic promise and three-chapter arc.

## 3. Work sequence and handoffs

| Increment | Concrete work | Primary responsibility | Exit condition |
| --- | --- | --- | --- |
| P0 — Content and placement | Reconcile baseline with current main; settle cast identities; turn reference anchors into pads, routes and exclusions; confirm stage/outcome tables. | Narrative/design, gameplay, world art | Every scene has a feasible exterior arrangement, declared fallback and matching cast/VO facts. |
| P1 — Compatibility | Registry/adapters; rare v2 reader inside outer save v1; both receipt validators; region-based ownership; durable-commit acknowledgement. | Gameplay/persistence | Existing progress is representable unchanged; LE state round-trips without M/K prefix assumptions. |
| P2 — Long visits | Suspension/withdrawal; shared admission reasons; leases; durable people/property; bounded materialization; recap and cue cancellation. | Gameplay/UI/rendering | One canonical run moves between active and suspended; consequences cannot diverge from payments across recovery. |
| P3 — LE04 complete | Allocator, all chapters/outcomes, damage/withdrawal closures and physical return. | Gameplay, narrative, world art | A full text-first story is understandable after a break and visibly retains its chosen arrangement. |
| P4 — LE14 complete | Route board, manifest, consent, transport interruptions and all settlements. | Vehicles/gameplay, narrative, UI | Early exits and disabled transport preserve the free coach, real riders and individual consent. |
| P5 — Batch A: LE03, LE07, LE08 | Household custody, disputed objects, observed-versus-claimed reconstruction. | Content team on proven foundation | Three complete arcs preserve custody, uncertainty and return tableaux. |
| P6 — Batch B: LE01, LE02, LE09, LE11 | Procession, work-bay con, banquet and safety rehearsal. | Content/world art with routing support | Gatherings remain readable; decisions change attendance, arrangements and results. |
| P7 — Batch C: LE05, LE06, LE10, LE12, LE13, LE15 | Vehicle fate, shared freight access, sculpture, table game, route lights and nursery load. | Content with mechanic owners | Each signature mechanic and aftermath works; none collapses into ordinary marker deliveries. |
| P8 — Whole-world integration | Resolve competing sites; measure discovery/save growth; review normal controls, outcomes and original-content coexistence. | Gameplay/UI/design | Fifteen arcs coexist without unbounded cast, lost promises, starved originals or blocked services. |
| P9 — VO later | Lock playable text, approve scripts, cast, record, measure timing, integrate and review the actual mix. | Narrative/audio | Performance matches story state and captions; absent audio still leaves a complete game. |

P0 art exploration, text and small prop studies can overlap P1–P2. Do not record production performances or polish forty-five scenes while persistence contracts are still moving. Batch order may adapt to proven reuse, but each batch exits with complete events, not an inventory of unfinished openings.

No credible calendar commitment exists without team capacity and measured slice throughput. Track effort by gameplay, narrative, art/UI and integration separately. Forecast the remaining thirteen from P3/P4, and budget VO separately. This is substantial authored content, not fifteen short catalog rows.

## 4. Shared tools and distinct play

Reuse infrastructure to afford different mechanics. Do not build a universal quest language or fifteen independent save systems.

| Shared capability | Principal users | What stays authored |
| --- | --- | --- |
| Registry, chapters, transactions, recap, guarded cues and aftermath | All fifteen | Truth, decisions, outcomes, cadence and role-specific interruption |
| Real custody and explicit consent | LE02, LE03, LE07, LE09, LE10, LE12, LE13, LE15 | Object ownership, meaning of promises and acknowledged losses |
| Placement at validated pads | LE01–LE04, LE06, LE09–LE11, LE13, LE15 | Why arrangement matters; no universal grid-building game |
| Routes, boarding, regroup and safe release | LE01, LE05, LE06, LE14 | Passenger intentions, route consequences and closing actions |
| Load condition and clearance | LE03, LE10, LE15 | Household care, public spectacle and moving a grove have different costs |
| Gathering and attendance state | LE01, LE07, LE09, LE11, LE12 | Who chooses to attend and what the gathering accomplishes |
| One-use favor/service receipts | Only events that need them | A useful relationship difference, never fifteen permanent price multipliers |

Keep LE04's allocator, LE08's reconstruction, LE12's table and LE13's route-marker arrangement small and local. Promote a helper only when a second real use demonstrates the same contract.

### Signature mechanic risk map

| Event | Main risk | Scope-saving version that retains the story |
| --- | --- | --- |
| LE01 | Convoy spacing and seats | Two following cars, safe regroup pads, smaller gathering; never fake delivered passengers |
| LE02 | Competing spatial claims | Three bays and finite claimants; no general land-ownership system |
| LE03 | Custody and household arrangement | Three meaningful bundles on authored pads; no apartment simulation |
| LE04 | Readable capacity and operator agreement | Four optional uses/two loads; no city power grid |
| LE05 | Vehicle identity through damage | One configured car and bounded retirement presentation; no body-shop economy |
| LE06 | Working queue blocking normal traffic | One work lane and staged groups; no citywide traffic-control rewrite |
| LE07 | Uncertain ownership allowing completion | A few personal objects and genuinely unresolved custody |
| LE08 | Inference presented as certainty | Observed/reported/unknown labels and silhouettes; no forensic oracle |
| LE09 | Social consent and seating | Compact outdoor banquet; no mansion interior or crowd simulation |
| LE10 | Oversize load and material custody | Existing flatbed with attached load; no crane/rigid-body system |
| LE11 | Egress and building-state conflict | Exterior drill pads and existing thresholds; no destructible fire or new persistent interior |
| LE12 | New minigame overtaking story | Three legible rounds; no full poker engine or recurring casino |
| LE13 | Shoreline navigation and signals | Dry ground, three markers, authored turnout; no boats/tides |
| LE14 | Passenger exits and seat substitution | Small real manifest, one coach, checked replacement; no transport-network rewrite |
| LE15 | Tree identity through transport | Three new root-box specimens; no terrain destruction or growth simulation |

If a bounded version fails its dramatic purpose, revise that event before building dependencies. Cutting the return scene to retain decorative complexity sacrifices the requested lasting impression.

## 5. Scene budgets and shared places

Start with **six live interactive actors and two event vehicles** per chapter. Declared exceptions are LE01's three procession vehicles, LE06's three freight vehicles with only one controlled departure at a time, and LE09's seven named/interactive banquet participants with staged movement. Their event specifications justify the roles and limits. Further exceptions must be stated and justified. Existing 128-actor/48-vehicle save limits are validation ceilings, not performance budgets to fill.

Declare each occupied site, next route segment and released resource. Sutter Court serves LE03, LE04 and old stories; the ferry serves LE01, LE02 and existing work; Union Garage/Freight Exchange host several arcs. A completed story's chair may coexist with another scene, but its cast cannot seize a second foreground interaction.

Shared targets use explicit layers: baseline city, campaign state, current leased activity and compatible permanent aftermath. Completing an event releases its active scene and route leases. Retained presentation uses separate, named, bounded aftermath pads assigned in P0. A later scene may temporarily suppress only declared compatible dressing; it cannot erase the saved outcome or silently move an owned object. The same dressing identity returns when the temporary scene releases its pad. A decorative table cannot override a clinical or transport entrance. Two outcomes needing the same corner use compatible placements, never whichever renderer executes last.

Persist aftermath as compact facts and materialize it nearby. Never keep all fifteen casts and convoys simulated across the map. The other protagonist sees the same world but cannot spend a personal favor twice or learn a private confession merely by passing.

## 6. Money and relationship consequences

Event table payments are **total arc payments**. Advances subtract from that total; zero-cash chapters still receive settlement receipts. Contributions are explicit, optional, affordable and charged once. Principal outcome totals range from $220 to $520; compare them with the actual economy during implementation. LE03 offers a $60 advance and LE08 pays a $60 clearance advance at chapter-one settlement; final payment subtracts only an advance actually received. LE15's optional $80 contribution is a separate once-only chapter-two deduction; its $340 gross shared-roots payment remains $340, for a $260 net return if that contribution was made.

Money should make compromise tempting without treating one moral alignment as universally optimal. A private repair agreement can be honorable; an efficient route can help people; a fully consented sale can pay well. Saved actions and knowledge govern responses, not a universal good/evil score.

Favors are bounded: one recovery, modest repair, permitted loan or local handoff. Each needs an issuer, eligible target, consumption condition and receipt. If a favor would require an unrelated subsystem, replace it with a relationship interaction or cosmetic memory rather than silently expanding scope.

Any district-pressure, goodwill or crew-heat change is small, contextual and once-only. Never permanently clear a district of crime, associate all workers with a crew or grant wanted immunity. Main-campaign evidence, character fates, business ownership and county access cannot be side-event shortcuts.

## 7. Duration and emotional quality

Record time spent accepting, preparing meaningfully, traveling with decisions, conversing, performing the signature mechanic, resolving and returning. Keep cooldowns and aimless travel separate. Faster play through mastery or decisive choices is valid.

After a break, ask whether the player remembers a person, an action and a consequence. “The mechanic wanted me to wreck the car we'd fixed” is stronger evidence than recalling a title. Ask what changed without opening the notebook. If they cannot identify it, the aftermath is weak or hard to find.

Review repetition across the portfolio. Three acts alone do not create depth. A batch fails creatively if its middle chapters are mostly document pickups, all climaxes become fights or every resolution is the same expose-versus-bribe menu. Shared tools must serve different problems: capacity, homes, public grief, uncertain ownership, consent, responsibility and the temptation to become a collector.

The quiet return should take seconds or a few optional minutes, not a compulsory cinematic. A missing chair or familiar engine can carry the result. Do not add a moral lecture.

## 8. Behavior required for completion

These are **future design acceptance requirements**, not added test files, assertions, audit scripts or CI. [AGENTS.md](../../AGENTS.md) governs verification changes; new checks require its stated authorization. Choose existing checks and manual gameplay review only to resolve concrete implementation risks.

| Situation | Required behavior |
| --- | --- |
| Invitation ignored | No accepted contract, payout, invisible casualty or consumed story |
| Acceptance without cash/owned car | A complete supplied-equipment route remains; voluntary spending is explicit |
| Offer reload or character switch | Facts and variant do not reroll; ownership remains correct |
| Safe suspension/resume | One canonical run restores real state, cancels old cues and explains the next action |
| Leaving committed pressure | Announced withdrawal retaining damage and commitments |
| Recovery, pursuit, disabled transport | Correct interruption; no phantom riders, duplicate vehicles or erased loss |
| Active hold-up or unresolved escape report | Defer new story admission; preserve cash forfeiture, report location, lockout and durable-save status |
| Person injured, dead, absent or unwilling | Role-aware closure; no stale thanks, invented consent or replacement identity |
| Payment/transfer repeated after load | Exactly one transaction and a consistent account |
| Storage write fails at a decision | No false saved result; prior committed state retained and clear retry |
| Site obstructed | Offer/suspension retained; no deleted player property or fabricated narrative failure |
| Audio interrupted or disabled | Physical feedback, objective and recap retain required information |
| Return after several other stories | Recognizable physical/social result with correct branch narration |
| Shared location requested by old story | Lease/precedence resolves it without blocking essentials or overwriting outcomes |

Future review covers ordinary outcome families and each event's unique high-risk interruption. Do not multiply broad testing merely because fifteen files exist; cover shared contracts, then genuinely different behavior.

## 9. Review and release boundaries

For this planning change, completion evidence is repository inspection, documentation consistency review, valid links and a documentation-only diff. No new runtime exists to build, play or record. The plan belongs on a reviewable branch with an accessible entry point.

For a later playable release, integrate then-current main, preserve concurrent work, use the existing release workflow and follow publication to its actual result as AGENTS.md requires. Distinguish typechecking/build evidence from ordinary-control gameplay and visual review. A scripted state transition does not prove an enjoyable route or readable prop.

Record exactly which event IDs and outcomes ship, limitations, old-save compatibility, actual performance observations and measured duration. If only one batch ships, do not describe the entire plan as implemented.

Begin VO once text-first branches stabilize. The cue document becomes the source for approved scripts, casting, takes and measured timing. Missing audio must still leave a complete story.
