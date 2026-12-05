# Fifteen long events for LOW WATER

**Design and implementation plan · 4 December 2026 · Implemented: all fifteen events and their recorded dialogue shipped on 5 December 2026 in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180).**

The expansion adds **15 original, three-chapter stories** to the game's existing random encounter ecosystem: **two beginning in each of Vesper Bay's six districts, plus three for Kian in Bellwether County**. Target **30–45 minutes of active play per story**, usually in 8–15 minute visits. That is 45 authored chapters and approximately **7½–11¼ hours of new story activity**, before ordinary exploration. These are design targets to validate, not measured playtime or a commitment to pad shorter successful scenes.

The goal is a street the player remembers differently afterward: a chair in another doorway, a car missing from a workshop, a table with an unexpected guest, a stop board that no longer promises everybody the same journey. Each story earns that image through actions, relationships and consequences.

**This package planned the work.** The implementation lives in [`game/long-events/`](../../game/long-events) and [`game/core/long-events/`](../../game/core/long-events), and the code is the reference wherever it differs from these documents. Each event specification notes that it shipped; its durations and budgets remain unmeasured design targets. [Recording status](vo-and-dialogue.md#recording-status) tracks the dialogue. The original repository inspection is pinned to [`5eaefd9f41d81e52081f60ebc556c9e129bfeec3`](https://github.com/dovvnloading/grand-theft-voxel/commit/5eaefd9f41d81e52081f60ebc556c9e129bfeec3), with a second source review through [`a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8`](https://github.com/dovvnloading/grand-theft-voxel/commit/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8) covering the newly added hold-up system. [Current systems](current-systems.md) distinguishes those snapshots. Later implementation must reconcile subsequent changes.

## Read the plan

| Document | What it decides |
| --- | --- |
| [Current systems](current-systems.md) | What crime, randomness, multi-visit stories, saves and captions actually support today, with source permalinks |
| [Fifteen event specifications](#the-fifteen-stories) | Cast, plot, playable chapters, choices, branches, failures, physical memory and required assets for each event |
| [Implementation plan](implementation-plan.md) | Director integration, registry, state, transactions, suspension, scene ownership, migration, consequences and cues |
| [Production and delivery](production-plan.md) | First slices, batches, shared mechanics, dependencies, cost control, behavioral requirements and release boundaries |
| [VO and dialogue preparation](vo-and-dialogue.md) | Per-event cue groups, proposed cast roles, triggers, guards, draft anchor lines, interruption rules and later recording workflow |

Read this overview and two contrasting stories first: [The Light We Owe](events/le04-the-light-we-owe.md) and [Everybody Gets a Stop](events/le14-everybody-gets-a-stop.md). They expose the largest difference from short encounters: the player must remember an arrangement, return to it, and still have freedom to stop or change course.

## What the game already does

The inspected source has **48 short crime definitions across 12 families**, **ten Night Work stories**, and **25 rare encounters** split between Mara and Kian. Ambient crime chooses safe nearby placements and weighted situations using saved randomness, district, recent events, weather and crew pressure. Its entire scene lasts at most roughly 130 seconds and its active cast is deliberately not carried in saved crime progress. Rare encounters already have saved chapters, characters, vehicles, follow-up appointments and per-protagonist ownership. [Detailed findings and sources](current-systems.md).

The later source review also includes **22 player-initiated cash-counter hold-up targets**. Reported attempts persist through reload, retain a six-minute till lockout and require an actual pursuit escape to secure the take. These are a separate crime layer, not ambient discoveries or completed rare chapters. Long-event admission and recovery must preserve those reports, cash consequences and lockouts. [Hold-up source](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/holdups.ts) · [target catalog](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/holdups.ts).

The implementation therefore belongs in the **existing rare-encounter system**. Short crimes continue to make the street lively; these new stories give particular incidents a longer personal history. Do not replace the 48 incidents, overwrite existing M/K encounter IDs, or stretch a transient crime timer into a mission framework.

The main work is not simply writing fifteen catalog entries. The current implementation hardcodes M/K dispatch and payout validation, safely shelves only one special encounter, retains physical cast within bounded save arrays, and provides caption-only rare dialogue without a durable long-story recap. [The technical plan](implementation-plan.md) addresses these gaps before the full content rollout.

## The fifteen stories

All names below are new event titles. The linked files are the authoritative chapter specifications. The opening district is counted for coverage; a later chapter can visit a different district without becoming a sixteenth event.

| ID / full specification | Opening zone and owner | What the player actually does | Reversal and remembered result |
| --- | --- | --- | --- |
| [LE01 — The Funeral Tax](events/le01-the-funeral-tax.md) | Breakwater · Mara | Arrange real cars and willing passengers, rehearse a procession, renegotiate its shape, then lead it through ordinary traffic. | A paid funeral carries a claim on the adult son's future work. The same empty chair and coat appear in a gathering whose scale and sponsor the family agreed to. |
| [LE02 — The Man Who Sold the Pier](events/le02-the-man-who-sold-the-pier.md) | Breakwater · Mara | Stage apparently legitimate work bays, demonstrate access, reconcile real claims and physically rebuild or dismantle the frontage. | The seller owns no pier, but the little working community is real. Crooked numbered boards become shared workspaces, corrected empty outlines or a polished collection business. |
| [LE03 — Everything on the Pavement](events/le03-everything-on-the-pavement.md) | Low Ward · Mara | Pack and protect possessions, compare two households' needs, arrange temporary rooms and complete an agreed move or clearance. | The supposedly empty home has an occupant; the new applicant is also a victim. A repaired chair ends up in the doorway the player helped choose. |
| [LE04 — The Light We Owe](events/le04-the-light-we-owe.md) | Low Ward · Mara | Allocate two temporary power loads among four uses, trial a rota and physically operate the final arrangement. | The trusted caretaker diverted the shared spare; this accusation against the collectors is false. Saved pools of light show who controls the evening. |
| [LE05 — The Car That Couldn't Fail](events/le05-the-car-that-couldnt-fail.md) | Switchyard · Mara | Configure and evaluate a communal car, establish honest buyers and perform its final working demonstration, sale or safe retirement. | The mechanic who loves it also wants the sponsor's destruction payout. Its donor panel, working route or empty plinth remains. |
| [LE06 — Right of Way](events/le06-right-of-way.md) | Switchyard · Mara | Stage competing work vehicles, try access schedules, negotiate whose load moves, and conduct a real shared-lane operation. | An apparently helpful queue has become a private toll. The final lane markings and waiting order reveal who gained access and who was excluded. |
| [LE07 — The People's Property](events/le07-the-peoples-property.md) | Municipal Core · Mara | Match a few specific objects to claims, learn their uses, preserve disputed custody and run an actual return counter or sale. | The clerk's unofficial fees also kept possessions from disposal. Empty shelf shapes and returning owners show what was restored, sold or honestly left unresolved. |
| [LE08 — An Honest Accident](events/le08-an-honest-accident.md) | Municipal Core · Mara | Clear damaged cars, preserve observations, reconstruct competing accounts with silhouettes and complete a repair or reporting agreement. | The confident witness did not see the impact. Honesty can require less certainty. A bumper planter and the wording of a public notice preserve the account Mara chose. |
| [LE09 — A Place at the Table](events/le09-a-place-at-the-table.md) | Crown Hill · Mara | Make a secret staff banquet work, arrange arrivals and seats, hear an unexpected guest, and resolve the money behind the gathering. | A wealthy widow asks to stay, while withheld wages and a taken envelope complicate the party. A particular table setting survives, with a place—or none—for Mara. |
| [LE10 — A Monument to Nobody](events/le10-a-monument-to-nobody.md) | Crown Hill · Mara | Prepare an oversized load, negotiate its contested material and transport it for a deliberately chosen unveiling. | The sculpture contains wrongly seized working tools. Its final silhouette and credit plate show who paid for its beauty. |
| [LE11 — All Clear](events/le11-all-clear.md) | Blackglass · Mara | Rehearse circulation, confront a departing seizure van under a disclosed time limit, then complete an accountable reopening or partial recovery. | A safety rehearsal was used to confiscate workers' equipment. Cargo that leaves stays missing until actually recovered; occupied workstations and the store cage preserve the result. |
| [LE12 — The Jackpot Nobody Wanted](events/le12-the-jackpot-nobody-wanted.md) | Blackglass · Mara | Play a bounded, readable table game, meet the people behind the prize, then become the house and honor or break an actual offered reward. | The prize is other people's debt claims. A winner can become a collector; the later empty or open table and an honored or unpaid stub say what that victory meant. |
| [LE13 — The Light on Salt Lane](events/le13-the-light-on-salt-lane.md) | Salt Landing · Kian | Restore and trial a land-side approach, separate a public signal from stolen machinery, and carry out a promised recovery. | The keeper knowingly let her adult child use a genuine rescue arrangement for theft. Kian's lamp pattern remains visible beside the lane. |
| [LE14 — Everybody Gets a Stop](events/le14-everybody-gets-a-stop.md) | Latchford and county roads · Kian | Plan a route, board and release willing adults, deal with a stolen farebox, and demonstrate a feasible service agreement. | Passengers do not all consent to being a protest. The final stop board and the people waiting there reflect actual promises. |
| [LE15 — The Orchard on the Back of a Truck](events/le15-the-orchard-on-the-back-of-a-truck.md) | Wren Orchard · Kian | Prepare three movable nursery trees, drive and unload a meaningful load order, negotiate separate ownership and place the grove. | A needed sale includes a tree the grower could not release alone. A gap in the old row or familiar silhouettes in a new place makes the decision visible. |

### Geography is implementation, not just atmosphere

The six city IDs are `breakwater`, `low-ward`, `switchyard`, `municipal-core`, `crown-hill` and `blackglass`. Bellwether is the separate `county` region, not three invented city district IDs. City landmarks and their reference coordinates come from [city-content.ts](../../game/city-content.ts); county sites come from [county-land.ts](../../game/county-land.ts), [county-businesses.ts](../../game/county-businesses.ts) and [bellwether.ts](../../game/bellwether.ts).

The named Grand Palace and Blue Hour Arcade in Blackglass must not be confused with the Palace dancehall and Blue Hour venue in Breakwater. Existing runtime geography takes precedence over earlier proposed lore placement. [Venue definitions](../../game/venues.ts).

Every event specifies a source-backed reference anchor and separately identifies **new placement work**. A coordinate in this plan is not evidence that a full cast, van and fourteen props have already been fitted or inspected in the game.

## What makes an event long enough to matter

Each event has three different dramatic jobs:

1. **Establish something through play.** Organize the procession, power the tables, drive the car, arrange the bays. Meet people while doing useful or tempting work. The player's first choices persist.
2. **Change the meaning of that work.** A new fact was foreshadowed, a person changes their mind, or an apparently simple answer stops working. The second chapter asks for a different action, not the same delivery with another enemy wave.
3. **Perform the commitment and leave evidence of it.** The final physical operation follows from earlier choices. Payment and a completion toast are not sufficient; the people and place must reflect what happened.

The events are not fifteen entries in a compulsory conspiracy chain. There is no completion meta-quest, secret sixteenth finale or required roster order. Connections are local: a familiar worker may mention a neighboring outcome, provided the underlying state supports it. Each story works if encountered first, last, or without any of the other fourteen.

### A memory needs more than a flag

Every resolved story commits at least three readable layers:

- **A physical difference:** a sign, object, occupied place, vehicle condition, lighting arrangement or deliberate absence.
- **A person's response:** recognition, refusal, changed work, gratitude with limits, or a truthful account of harm.
- **A saved account:** who did what, who knew, what remains unresolved, and which commitments are available on return.

A limited favor or service difference can reinforce the memory, but it is optional and consumed once. Do not create fifteen unlimited discounts or new passive-income loops. Both protagonists may observe the world state; only the owning protagonist accepts the story and hears personal knowledge they actually earned.

## Randomness should create discovery, not rewrite truth

The director controls **when a suitable opportunity becomes available**, within ownership, location, safety, progression and population constraints. Authored facts determine **what the story means**. A reload must not change who owns a tree, whether a witness saw an accident, or whether a grieving family agreed to an obligation.

Retain the existing shared 20–35 eligible-minute first-opportunity interval while measuring discoverability. Add no competing LE timer. Save the selected offer and any harmless presentation variant. Weight or age suitable invitations to avoid repetition and protect original encounters; the implementation plan specifies appointment fairness. Optional local rumors, after the shared gate opens, help people find missed neighborhoods without starting an emergency or revealing the entire roster.

Later chapters are appointments, not lottery prizes. Their event-specific **3–8 minute eligible-time intervals** allow other play, require leaving the site, and never require waiting through a full in-game day. A known appointment remains available. The full portfolio may take substantially longer than its active-play total to discover; that is an explicit pacing cost to evaluate in the first slices, not time counted as content.

Walking past an unaccepted scene causes no invisible tragedy. After acceptance, a committed hazard can have a consequence, but the player receives a readable warning and a specific withdrawal action. Preparation and safe travel stops can suspend. Pausing the game or reading accessibility settings does not advance pressure timers.

## Agency and tone

Retain LOW WATER's original 1998 port-city setting: paper, pagers, ordinary cars, work, debt, humor and compromised loyalties. No smartphones, procedural omniscient police, secret supervillain ending or random assassination of a campaign contact. The early vision is proposed lore; current dual-protagonist behavior is implemented reality. [Creative direction](../01-creative-vision.md) · [Current rare encounters](../rare-encounters.md).

The palette deliberately includes spectacle, tenderness, a con, a social comedy, practical investigation, an uncomfortable victory and a rural mystery with a mundane answer. Not every reversal is a betrayal; Orla corrects herself, a buyer can negotiate honestly, and an efficient bus route can help some people while excluding others.

Every story has a complete nonviolent path. Normal sandbox violence remains possible and receives role-aware consequences. A dead or injured person cannot supply consent, thank the player or speak from a stale cue. Killing a collector does not settle an obligation, and killing a clerk does not transfer property. Technical staging failures are retried or explained rather than written into the fiction as a player's moral failure.

## VO later, comprehension now

The separate [VO preparation document](vo-and-dialogue.md) is intended to stay in the repository throughout production. It defines stable cue identities, cast roles, chapter triggers, branch guards, interruption behavior, motifs, and draft anchor lines for all fifteen stories. Everything is **unrecorded**. Draft lines are tone samples to revise after playable scenes exist, not an approved final script.

Text, readable props and the durable recap must carry every instruction, revelation and choice. Audio never awards money or advances a chapter. A missing recording cannot block a story. Later performances use the approved caption text, actual measured turn timing and the existing returning cast only where continuity warrants it.

## Decisions already made and work still to prove

The roster, district coverage, three-chapter format, protagonist ownership, signature situations, major outcomes and implementation direction are concrete. Each event file states its specific state, interruptions, scope and behavior requirements.

The unproven items are deliberate production gates: ordinary-camera staging, traffic and passenger reliability, actual chapter duration, crowd/prop cost, save-size growth, controller readability, return-visit discoverability and the emotional effect of the final tableau. [Production and delivery](production-plan.md) sequences these decisions through two complete, contrasting slices before the remaining content is expanded.

This planning branch changes documentation only. Approval of future runtime work must not be mistaken for a claim that these fifteen stories are already playable.
