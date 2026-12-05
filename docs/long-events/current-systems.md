# Long events: current systems and integration constraints

**Status:** repository inspection; no gameplay implementation is included in this document.

**Inspected baseline:** [`5eaefd9f41d81e52081f60ebc556c9e129bfeec3`](https://github.com/dovvnloading/grand-theft-voxel/commit/5eaefd9f41d81e52081f60ebc556c9e129bfeec3).

**Latest-main reconciliation:** [`a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8`](https://github.com/dovvnloading/grand-theft-voxel/commit/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8), inspected separately in §8.

**Companion documents:** [expansion overview and catalog](README.md), [implementation plan](implementation-plan.md).

The game already distinguishes a brief criminal incident from an authored encounter that follows someone across several visits. The proposed LE01–LE15 stories should build on the latter. Extending an ambient incident's timer would discard the persistence, ownership and return-visit guarantees that make a long story possible.

Sections 1–7 describe the original inspected baseline. Section 8 reconciles the newer main revision's implemented hold-up layer and supersedes any assumption that the baseline list exhausts current crime systems. The rare and ambient-crime catalogs and directors are unchanged between these two revisions. The implementation plan separately identifies proposed behavior. This is a source review, not a claim that a new build or gameplay rehearsal was performed.

## 1. The existing layers

| System | Current content and role | Principal source |
| --- | --- | --- |
| City crime | 48 repeatable definitions: four variations in each of 12 families, involving six crews across the six city districts | [crime catalog](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/city-crime-content.ts) |
| Night Work | Ten authored jobs, locally offered by a separate existing director | [Night Work catalog](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/night-work.ts), [director](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/night-director.ts) |
| Rare encounters | 25 authored encounters: M01–M13 for Mara and K01–K12 for Kian, including stories spanning three visits | [city catalog](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/rare-mara.ts), [county catalog](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/rare-county.ts) |
| Resident memory | Residents can remember help, harm and threats; returning helpers can recognize or repay the player | [street memory](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/street-memory.ts) |

These layers coexist with campaign missions, city contracts, owned-business work, street racing and county activities. They do not share one generic mission implementation. Their gates matter as much as the new content itself.

Night Work's discovery rhythm is much faster than the rare catalog's. Its director considers nearby unfinished jobs, checks the candidate's ground position, and uses a 74% offer roll with a two-to-five-second interval when candidates exist. It retains a nearby offer and drops it when the player gets too far away. A Night Work invitation updates notebook metadata without moving the story's retry position; acceptance creates the relevant checkpoint. Its successful result is recorded separately from rare-encounter visits. These details explain why the long expansion should not add fifteen more entries to Night Work and assume it has gained the rare system's durable chapters. [Source: Night Work discovery and acceptance](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/night-director.ts).

## 2. How a random crime is selected

`CrimeFamily` contains pickpocket, snatch, mugging, extortion, vehicle, escort, evidence, deal, gang-clash, vandalism, scam and aftermath. The crew IDs are `hookline`, `velvet-ledger`, `spur-dogs`, `gilt-security`, `after-hours` and `cutwater`. A crew is not the same thing as everyone in its parent faction. The catalog explicitly preserves that distinction. [Source: definitions and crews](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/city-crime-content.ts#L4-L74).

`spawnScene()` first finds a safe nearby street position, then filters definitions by district, permitted crews, any named-landmark restriction, and necessary transport. It chooses among the survivors with a stored, seeded random generator. Weight combines the definition's base weight, recent repetitions, weather, district pressure, danger and crew hostility. A recently used definition receives a 0.08 multiplier; a recently used family receives a 0.3 multiplier. Rain/fog favor theft slightly; storms favor aftermath. These are weighted opportunities, not a guarantee that a particular incident happens when entering a district. [Source: selection](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-crime.ts#L162-L190).

Placement normally searches 28–92 world units from the player. It checks world bounds, foot clearance, nearby actors and vehicles, protected service/story positions, distance from other incidents, and whether the spawn would appear visibly in the player's line of sight. Vehicle crimes use eligible ordinary parked vehicles, with exclusions for occupied, mission, garage and checkpoint transport. [Source: placement and vehicle eligibility](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-crime.ts#L78-L140).

### Current ambient limits

| Quantity | Current value |
| --- | --- |
| Concurrent scenes | 2 |
| Crime actors | 8 total; two slots are reserved for responding officers |
| Initial grace | 45 seconds |
| Successful-spawn cooldown | 22–42 seconds |
| Director consideration | Once per second; failed placement can retry after four seconds |
| Personal victim grace / cooldown | 150 seconds initially / 240 seconds after a personal attempt |
| History / recent definitions | 24 receipts / 8 definitions |
| Personal cash loss | At most $180, at most 15% of cash, preserving a $50 floor |

Personal targeting also requires an on-foot player with at least 60 health, enough money, no other personal/engaged scene, and a definition's targeting roll capped at 20%. These are implemented protections, not proposed LE balance values. [Source: limits and targeting](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-crime.ts#L28-L29), [spawn and cooldown](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-crime.ts#L187-L240).

## 3. Why ambient crime is intentionally short

`CrimeScene` moves through approach, warning, active, fleeing, dropped-property and resolved phases. Its active-phase limit is 38–54 seconds. A warning lasts 5–8 seconds. The whole scene settles after 130 seconds, or when the player moves more than 145 units from its origin. Resolved actors leave and are cleaned up after the aftermath interval when distance or visibility permits. Entering protected places or accepting incompatible work can clear the ambient scene. [Source: scene lifecycle](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-crime.ts#L430-L621).

The persistent `CrimeProgress` contains the random seed state, serial, cooldowns, recent definitions, crew heat, district pressure, goodwill, history and statistics. It does **not** contain active scenes. `snapshotCrime()` deliberately omits live cast and chase references. `createCrimeState()` restores progress with an empty scene list. [Source: progress types](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/crime-types.ts), [snapshot](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-crime.ts#L52-L64).

Resolving a witnessed incident records an outcome and bounded changes to goodwill, pressure and hostility. Unseen incidents do not manufacture player deeds. Money and the outcome enter the same checkpoint update. The simulation's `crimeHooks()` updates only saved crime progress and cash, so an ambient receipt does not move an unrelated story's recovery position. [Source: settlement](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-crime.ts#L265-L304), [checkpoint hook](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/simulation.ts#L853-L861).

The resulting design boundary is clear: ambient crime can provide context or a discovery lead, but it cannot safely own the new story's continuing actors, evidence, appointments or permanent effects.

## 4. What the rare director already provides

`RareState` stores one active run, offers for each protagonist, eligible time, cooldown, per-event records, physical actor/vehicle snapshots, wreck history and a revision. A `RareRun` tracks episode, stage, elapsed time, stage time, progress, origin, cast, vehicles and memory. A `RareRecord` preserves discovery, completion, outcome, next appointment, departure detection, visits and memory. [Source: rare state contract](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/rare-types.ts).

New rare opportunities use a saved **20–35 minute interval of eligible peaceful free roam**. The clock advances only when `rareAvailable()` allows it. The definition must belong to the current protagonist, satisfy its specific eligibility, and be near the player. County events require county access. Selecting an offer commits discovery. Passing it does not consume the story or cause an unseen casualty. [Source: availability and selection](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/rare-events.ts).

Returning chapters are handled differently: after settlement, an incomplete record receives an appointment 180 eligible seconds ahead and requires leaving the site. Once due, a nearby eligible follow-up bypasses the new-story lottery. The current implementation selects the first qualifying follow-up in catalog order. This is an integration concern when adding many more appointments; it is not a fairness guarantee.

Active runs capture approximately every eight seconds, with additional captures on interactions and transitions. Idle eligible time captures every 30 seconds. Settlement advances the visit, stores its outcome, releases the active lock, and records a unique reward receipt even when payout is zero. Physical consequences may be visible to either protagonist, while invitations and interactive targets remain with the owner. [Source: checkpoint, settlement and director](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/rare-events.ts).

## 5. Persistence is substantial, but bounded

The outer save is version 1. `serializeSave()` writes the checkpoint, world time, statistics and street history. `decodeSave()` validates it before restoration. `storeCheckpoint()` validates the actual serialized bytes before rotating three local slots and preserves unreadable older data rather than overwriting the only usable fallback. The decoder rejects raw saves larger than 768,000 characters. An in-memory checkpoint capture and a successful durable storage write are therefore different operations. [Source: save envelope](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/save.ts#L646-L676), [storage](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/storage.ts).

Current rare loading enforces the following bounds:

| Saved item | Existing constraint |
| --- | --- |
| Active cast / vehicles | Maximum 24 IDs in each array |
| All saved rare actors / vehicles | Maximum 128 actors / 48 vehicles |
| Memory | Maximum 128 entries in each flags, values and text map |
| Actor identity | `rare-` prefix, permitted characters, maximum 40 characters |
| Actor state | Known incident role/mode, valid position, health 0–100 |
| Appointment | No later than eligible time +3,600 seconds |
| Cooldown | 0–3,600 seconds |
| Active stage | Integer 0–100 |

The reader rejects duplicate actors/vehicles, missing active cast/transport, invalid ownership and contradictions between a run and its record. Snapshotting currently includes all remaining `rare-` actors, so permanent physical accumulation is a real capacity concern. [Source: rare reader](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/rare-save.ts), [snapshot and restoration](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/rare-events.ts).

## 6. Specific extension traps

**ID assumptions.** `RareId` is a closed M/K union. `rareView()` treats an M prefix as a Mara handler and every other prefix as county. Actor appearance lookup also recognizes M/K-shaped IDs, and its wardrobe table is exhaustive. LE IDs need registry-based dispatch and presentation, not just catalog additions. [Source: director](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/rare-events.ts), [appearance](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/render/rare-events.ts#L13-L61).

**Receipt assumptions.** Both the main reward whitelist and the rare receipt consistency reader only accept `rare_pay_[mk]NN_[0-2]`. County-record validation also infers county ownership from a K prefix. LE01–LE15 require both validators and the region check to use registered definitions. The planned three chapters fit the existing visit count range, but not the existing namespace. [Source: receipt and region validation](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/save.ts#L673-L705).

**Suspension assumptions.** Leaving generally closes a rare story permanently. Only M12 has an explicit keep-for-later path, and the UI special-cases it. Most long-event safe pauses therefore need new behavior. [Source: M12 suspension](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/rare-mara.ts#L226-L239), [leave controls](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/ui-rare.ts).

**Casualty assumptions.** `stepMaraRare()` currently fails a visit when any cast member dies. A long crime story cannot inherit that blanket policy: a witness, antagonist and driver have different narrative roles. [Source: city rare stepping](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/rare-mara.ts#L897-L900).

**World-change assumptions.** Existing rare scenes can retain bespoke consequences, but there is no general effect transaction system for arbitrarily changing every shop, route or faction. Broad citywide reaction is proposed work. Resident memory also has its own identity rules and must not receive unsupported LE IDs. [Source: resident-memory reader](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/save.ts#L616-L642).

## 7. Controls, timing and presentation boundaries

`cityCanStart()` and the protagonist switch functions already coordinate many activity exclusions. Rare activities own their current objective, forbid switching during a visit, and release the lead between visits. Airborne ground interactions are excluded in the simulation. Existing venue interiors use transient room state and save the exterior threshold; new persistent interior scenes cannot be assumed free. [Source: activity gate](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/city-life.ts#L25-L35), [switch policy](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/protagonists.ts), [snapshot](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/core/simulation.ts#L467-L472).

One in-game day lasts 48 minutes of simulation time. Menus do not advance that clock. Active play duration and appointment spacing must consequently be stated separately; requiring tomorrow would be a substantial wait. [Source: world clock](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/world-clock.ts).

Rare dialogue currently goes through `rare_line` events into text dialogue. Bell cues have sound plus captions. This permits a complete caption-first expansion, with recorded VO added later. Persistent cue identity, branch cancellation and recap history remain part of the proposed work. [Source: rare presentation routing](https://github.com/dovvnloading/grand-theft-voxel/blob/5eaefd9f41d81e52081f60ebc556c9e129bfeec3/game/main.ts#L802-L820).

The architecture supports the expansion's intent. The necessary work is to generalize ownership, persistence and return visits carefully, while giving each new story its own meaningful mechanics and lasting consequences.

## 8. Latest-main reconciliation

Main advanced to **`a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8`** during planning. Its cash-counter hold-ups are implemented runtime behavior, additional to the 48 ambient crimes, ten Night Work jobs and 25 rare encounters. The original inspection used the earlier baseline; this section was reconciled from the newer revision's source and diff before integrating the documentation branch. No new game session or upstream verification claim is implied. [Source: newer hold-up implementation](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/holdups.ts), [upstream feature record](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/docs/47-interior-quality-and-holdups.md).

### Implemented counter loop

There are **22 exact customer-side targets**: ten public-venue tills, nine weapon-store counters and three clothing counters. A deliberate held command begins at a reachable counter within 1.65 units; this is player-initiated, not another random-event scheduler. Reporting starts after **0.8 seconds**, collection completes after **4.2 seconds**, and authored takes range from **$70 to $225**. The report raises tier-2 pursuit and records a **360-second simulation-time** till lockout. Releasing or moving before reporting produces no report or money; cancelling collection afterward leaves the report intact even when no cash was taken. [Source: targets, constants and progress types](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/holdups.ts), [held-command behavior](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/holdups.ts).

Normal pursuit clearance secures the take. Going indoors, cancelling the command or letting the lockout expire does not clear an unresolved report. Public rooms retain their existing model: room time advances while the street simulation is paused, so patrol pursuit progresses after exit. Open retail counters remain in the street simulation. `holdupObjective()` takes priority over venue and rare objectives; venue activities and the affected retail counter suspend service during the incident. [Source: objective, room stepping and pursuit integration](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/simulation.ts), [venue service gate](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/venues.ts), [counter service gate](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/holdups.ts).

### Implemented persistence and recovery

`Checkpoint.holdups` is an optional, additive field in the existing outer version-1 save. It holds per-target `attempts`, `reportedAt` and `cooldownUntil`, plus an optional pending report containing `targetId`, report position/time, tier and `cashTaken`. Active gesture progress and held-input state are transient. `readHoldups()` validates known targets, matching records, exact report locations, lockout consistency and bounded proceeds; old checkpoints without the field remain supported. A pending report survives load and restarts pursuit at its recorded location. [Source: progress snapshots](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/holdups.ts), [strict reader and load distinction](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/save.ts).

Arrest/injury recovery forfeits unsecured proceeds when recovery is emitted, preserving attempts and lockout; manual recovery also forfeits, while loading a save explicitly does not. Repeated recovery cannot subtract the cleared pending take again. `main.ts` saves on report, payout, escape and forfeiture, acknowledges its serialized hold-up snapshot marker only after a successful storage write, and retains failed-write retries on a five-second opportunity, menu transitions, quit and page hide. This is useful existing persistence machinery, but it is not yet the proposed general LE transaction protocol. [Source: recovery and reset](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/simulation.ts), [dirty marker, acknowledgement and retry paths](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/main.ts).

### Consequences for the expansion plan

Hold-up admission already consults `cityCanStart()`, personal-crime state, recovery, pursuit and checkpoint availability. LE integration must explicitly check **both active demands and pending reports**, including the pre-report wind-up, rather than rely solely on wanted state. The shared ownership query must work in both directions, and suspension must leave the independent report intact. [Source: availability and admission](https://github.com/dovvnloading/grand-theft-voxel/blob/a8ad7309008b9767fbfec9db75ffd0e8e69c9bc8/game/core/holdups.ts).

The new rare-payload migration must preserve hold-up fields, cash, lockouts and recovery/load semantics. Scene layouts at places such as South Ferry, Grand Palace and Blue Hour Arcade must respect actual tills, staff and service gates. An LE favor cannot erase a police report, secure stolen cash or turn a prop into another till. Those are proposed integration requirements derived from the implemented layer; the revised [implementation plan](implementation-plan.md) specifies their ownership, transaction and restoration treatment.
