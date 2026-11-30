# 11 — Player progression, narrative state and consequence design
**LOW WATER | Narrative expansion v0.2 | Full spoilers | Design and QA specification**

This is the production-facing bridge between [02 — Story](02-story-bible.md), [05 — Campaign](05-campaign-and-missions.md), [06 — Systems](06-gameplay-systems.md), [09 — Cinematic treatment](09-cinematic-campaign-treatment.md) and [10 — Side stories](10-rivalries-and-side-stories.md). No engine, implementation, measured balance or completed tests are implied. Numeric targets are hypotheses.

## 1. The player's entire arc in one line

**Runner → Earner → Operator → Marked → Broker → Wild Card → chosen consequence.**

Mara does not gain experience points by accumulating bodies. She gains access, cars, money, confidence, allies, knowledge and responsibilities. Her fantasy evolves from being someone who can get through any street to being someone who can change the meaning of a street. The climax is not a stronger gun against a larger enemy health bar. It is a player with mastery of the city deciding what to do with that mastery.

| Stage | Required missions | Player fantasy | New systemic depth | Irreversible story turn | What the player loses or risks |
| --- | --- | --- | --- | --- | --- |
| Prologue | P00 | Steal a car and get away | Core driving, vehicle entry, pager, pursuit 1 | Red Book E1 in possession | Anonymity |
| Runner / Act I | M01–M06 | Make a living in a dangerous city | Repair, recoveries, garage, pursuit 2, first choice, Breakwater | Inez protection and obligation | Independence |
| Earner / Act II | M07–M12 | Work the city like a professional | Competing contacts, cargo/passenger jobs, side chains, crew favors | Lark dead, Crown enters picture | Comfort in thinking crime is just work |
| Operator / Act III | M13–M18 | Move between street and elite power | Better cars, pursuit 3, access-based routes, evidence journal | E2, complicity revealed; garage lost | Home, innocence, trust |
| Marked / Act IV | M19–M24 | Survive without old protection | Refuge, independent services, alternate contacts, consequences | Denny's fate, E3 | Chosen family or possibility of reconciliation |
| Broker / Act V | M25–M30 | Make enemies bid for your cooperation | Premium contacts, pursuit 4, social routes, witnesses and earned support | E4, E5, final archive; no remaining mystery | Ability to claim ignorance |
| Wild Card / Act VI | M31–M35 | Use everything you know to get out alive | Phase-wide pressures, maximum authored pursuit 5, support checks | Originals at terminal, three routes | Every outcome closes other futures |
| Chosen consequence | M36A/B/C, E01 | Define what the power meant | Unique finale play and epilogue | Exposure / Dominion / Escape | Impunity / community / justice, respectively |

The story begins on a Friday in October 1998 and ends on October 31. Dates are chapter-driven, not a real-time deadline. Free roam does not cause Mara to miss a required gala or lose a witness because a player spent time racing.

## 2. Full critical path

The required mission graph is linear through M35 with local choices and optional support. Prologue and every act are separated by a save, a free-roam opportunity and a concise journal state. A player may begin the next mission immediately.

    P00 The Wrong Car
      ↓
    ACT I   M01 Outstanding Balance → M02 Harbor Rate
            → M03 Everybody Eats → M04 Siren Test
            → M05 Courtesy Call → M06 A Bad Investment
      ↓
    ACT II  M07 Cover Charge → M08 No Forwarding Address
            → M09 Private Room → M10 Double Entry
            → M11 Retaliation Rate → M12 A City Worth Saving
      ↓
    ACT III M13 The Better View → M14 Dead Air
            → M15 Carbon Copy → M16 Paid in Full
            → M17 The Second Set → M18 Everything Burns
      ↓
    ACT IV  M19 Spare Parts → M20 No Saints Here
            → M21 An Address → M22 Back Rent
            → M23 The Woman Who Said No → M24 First Refusal
      ↓
    ACT V   M25 Guest List → M26 The Last Open Door
            → M27 Closing Costs → M28 Terms of Affection
            → M29 Out of Town → M30 For the Record
      ↓
    ACT VI  M31 Founders' Night → M32 A Room Full of Heroes
            → M33 In the Report → M34 Shelter from the Weather
            → M35 The Last Fare [immutable pre-commit snapshot]
      ├─ M36A Open the Books ─────── E01A
      ├─ M36B Buy the City ───────── E01B
      └─ M36C Leave Before Dawn ──── E01C

E01A/B/C are presentation variants of the existing E01 epilogue ID, not three additional main missions. 39 authored main mission variants (P00 + M01–M35 + three M36), 37 completed per route, plus E01. Eight optional arcs with three missions each. Do not expand content counts to include ambient encounters or individual cinematic beats.

### Optional prerequisites

| Side chain | Gate for first episode | Additional gate | Why |
| --- | --- | --- | --- |
| S01–03 Bell Auto | M01 | Sequential S01 → S02 → S03 | Garage mechanics and Tess |
| S04–06 Diner | M06 | Sequential; S06 checks M06 contact outcome | Correct diner location |
| S07–09 Last Call | M09 | Sequential | Nia's independent venue |
| S10–12 Night Shift | M11 | Sequential | Clinic after local retaliation |
| S13–15 Dead Air | M10 | Sequential | Ada and Static established |
| S16–18 Old Union | M16 | Sequential | Inez admission precedes confrontation |
| S19–21 Silver Keys | M13 | Sequential | Crown's employment offers |
| S22–24 Names on the Wall | M20 | S23 additionally requires M23; S24 follows S23 | Baird located and safe first |

S22–24 final payoff must be earned before the M29 support check for Baird's public appearance. If S24 is completed after M29 but before M31, memorial and epilogue callbacks still update; do not retroactively change the already-played M29 departure scene. Decide whether later Baird public appearance is feasible at a clearly signaled M30 final-prep refresh; default to using the M29 snapshot for appearance to minimize complexity. This is a proposed timing clarification.

## 3. Pacing and skill mastery

Do not mistake progression for an ever-increasing volume of enemies. The campaign should change what the player is asked to manage, and which skills are tested together.

| Chapter | Mechanics taught | Signature skill check | Decompression beat | Payoff |
| --- | --- | --- | --- | --- |
| P00 | Steering, stopping, entering cars, pager, basic chase | Escape in an unfamiliar sedan | Find the book at the yard | Title and first free roam |
| I | Vehicle condition, delivery, routing, wanted, repair | M05 escape in learned road grid | M03 diner / M06 aftermath | Stable garage |
| II | Passengers, multiple contracts, optional approach, crew | M11 action/crew response | M10 dream garage / M12 model | Competing economic opportunities |
| III | Social access, higher-pressure pursuit, evidence interaction | M18 escape with rescue | M15 silence, no score | Recover from loss; understand the truth |
| IV | Refuge, relocation, support, protect passenger | M23 witness crossing | M21 aftermath | Restored agency, E3 |
| V | Negotiation, alternate access, earned favors, longer jobs | M27 multi-stage exchange | M30 recording booth | Evidence complete and choices legible |
| VI | Combine road mastery, support, on-foot action and vehicle transitions | M33–35 pursuit, transport, climax | M35 quiet terminal | Choose a unique finale |
| E01 | Walk, listen, interact | None | Entire vignette | Consequence, credits |

### Proposed action rhythm

Most missions have 2–3 gameplay stages and 1 significant complication. Each act contains at least one purely or primarily driving-led mission, one conversation or investigation beat, and one sustained action set piece. Avoid opening more than two consecutive main missions with the exact same pager-and-drive beat. Use proximity meetings, scheduled invitations, service interactions and chapter transitions already in the premise.

Limit mandatory stationary cutscenes to roughly 60–150 seconds for typical scenes; exceptional revelation/ending scenes can be longer if performance earns it. Never make the player watch the same long scene again after a checkpoint failure. Aim for 12–22 minute standard missions, 20–35 minute chapter closers, shorter decompression missions, and 15–20 hours story with exploration. These are planning bands, not promises.

## 4. Economic progression: why the next car matters

The economy creates visible lifestyle changes without mandatory grinding. Use the provisional ranges in [06](06-gameplay-systems.md). The following is a tuning example, not final mission rewards.

| Stage | What cash feels like | Meaningful spending decision | Safety floor |
| --- | --- | --- | --- |
| Prologue / I | $250 starting cash, then hundreds per contract | Repair the sedan, buy modest upgrade, or save | Free loaner, essential repair fallback |
| II | Several jobs can afford a used car | Cargo van or nimble coupe; extra garage slot | No mandatory purchase |
| III | Wealthy employers make the payout jump feel indecent | Premium upgrade vs reserve for recovery | M18 ownership and critical inventory transfer |
| IV | Income matters, but losing home matters more | Rebuild a garage routine; keep existing cars | Free baseline repair and refuge |
| V | Larger jobs and favors compete | Premium car, alternate equipment, optional support | Gala access has baseline subsidy |
| VI | Cash cannot buy a fourth ending | Choose loadout and earned help, not a cash threshold | Three endings accessible regardless of cash or trust |

Test the no-side-job player who crashes often and spends impulsively; this player must be able to recover. Test a frugal completionist who hoards cash; wealth should improve comfort and options without trivializing every encounter. Tune difficulty, aid and rewards through playtests rather than raising enemy health to counter richer players.

## 5. Canon, choices, and bounded consequences

### Canon invariants

- Mara knowingly signed a false receipt in 1989 for money. No present-day choice rewrites that past. Eli's death is established; precise counterfactual causation remains unknowable.
- Lark dies before Mara meets him. M08 confirms it. Do not invent a late survival twist.
- E1 original acquired P00; E1 understood M10; E2 acquired M15; working copies M17; E3 secured M23; E4 secured M27; E5 recorded M30.
- Inez accepted contracts after learning records were false; she did not originate Pike's priority directive.
- Denny confesses and supplies Baird's lead before M21 choice. Sparing or killing him changes his later presence, not E3 availability.
- M18 destroys the old garage as an active service, not purchased vehicles or essential inventory.
- Baird survives mandatory M23. Her public participation is conditional and voluntary.
- M28 never grants immunity, kills Inez, or transfers away sole custody of the originals.
- Ada retains a sealed backup before all endings. The Escape ending cannot erase all reporting or magically make the conspiracy untrue.
- M35 clears heat and saves all three available choices. All routes remain achievable even with low money, low trust, no optional help and either Denny fate.

### Proposed choice presentation and outcome table

| Choice | Show before commit | Immediate response | Later payoffs / limit |
| --- | --- | --- | --- |
| M06 Mercer vs cash | A named contact needs help; competing higher payout | Local favor or extra cash | Diner service location/price, S06 and M20 stop |
| M07 passenger priority | Which ride has premium protection/bonus | Different passenger reaction and trust | Contact barks, no lost introduction |
| M09 privacy vs bonus | The requested information is private; payout differs | Nia/Sel response | Last Call dialogue, no lost access |
| M11 route / collateral | Routes differ in confrontation risk | Encounter/damage result | Local shutters and commentary; wider retaliation remains authored |
| M16 response to Inez | Acknowledge or challenge her justification | Relationship change | M28 tone, not E2 validity |
| M21 Denny | Confession complete; spare/send away or kill | Irreversible fate | M29 support and C farewell conditional |
| M26 extra clinic trip | Core job done; optional shift support | Extra goodwill/favor | M34 additional help |
| M28 cooperation / exclusion | Public cooperation vs deny Inez a place | Trust/cooperation flag | M33/M35 optional labor assistance, A testimony or denial |
| M29 support | Current witness and ally offers | Accepted help, safe relocation | Finale support snapshot |
| M36 | Explicit public / private / departure commitments | Confirmed destination and branch | Unique finale and epilogue, no surprise hidden gate |

Optional S09 alters Nia's status and venue, not whether Sel exists; S18 adds labor support, not whether Inez is a living character; S24 affects Baird's willingness subject to timing, not her survival. Low-trust contacts charge more or provide less support; main access uses baseline routes.

## 6. Proposed narrative state contract

Keep branch state compact, enumerable and testable. Names below extend the existing [06](06-gameplay-systems.md) draft; engineering may change naming but not semantics. Persistent flags record completed choices, not every insult.

| Key / conceptual type | Default | Writer / update point | Important readers |
| --- | --- | --- | --- |
| narrative.completed : set of mission IDs | empty | successful atomic completion | unlocks, chapter, journal |
| narrative.phase : enum | normal | after M11, M18, M31 | district encounters, schedules |
| narrative.evidence : per-item possession/knowledge | none | P00, M10, M15, M17, M23, M27, M30 | journal, finale, dialogue |
| narrative.mercer_protected : unknown/yes/no | unknown | M06 | S06, M20, local service |
| narrative.denny_fate : unresolved/spared/dead | unresolved | M21 choice boundary | M29, M36C, all Denny schedules |
| narrative.inez_cooperation : unresolved/yes/no | unresolved | M28 | M33/M35 aid, E01A testimony |
| narrative.baird_safe : boolean | false | M23 | S23, M29 |
| narrative.final_support : typed snapshot | unset | M29/M30 according to payoff timing | M31–36 |
| narrative.ending : none/A/B/C | none | confirmed M36 commitment | finale and E01 only |
| contacts.trust : faction-keyed numbers | neutral | approved choice and job rewards | prices, routes, barks |
| community.goodwill : bounded number | initial tune | local help/collateral | service and flavor |
| side_jobs.flags : bounded arc state | unstarted | side mission completion | callbacks, rewards |
| garage.owned : stable vehicle IDs | initial loaner/owned policy | purchase, reward | M18 recovery, save |
| meta.endings_seen : set | empty | E01 completion | replay menu only |

Never infer Denny is alive solely because M21 is incomplete: during M18–M21 he is missing and must not spawn as an available contact. Derive contact availability from chapter, mission and fate together. Named characters may have authored availability states; they cannot be permanently removed by generic traffic AI.

### Dialogue condition examples

    DENNY_M29_OFFER:
      all: [M28_completed, denny_fate_is_spared]
      never_if: [ending_committed]
      effect: optional support offer, no required reward

    BELL_M19_GREETING_ALT:
      all: [M18_completed, S03_completed]
      default: baseline refuge greeting
      effect: recognition only

    BAIRD_PUBLIC_APPEARANCE:
      all: [M23_completed, Baird_safe, S24_completed_at_support_check]
      effect: voluntary appearance option
      default: relocated witness, no public appearance

    ADA_E01_B:
      all: [ending_B_completed]
      effect: independent reporting continues
      never: promise of erased archive or an ally's guaranteed silence

These examples are conceptual, not source code. Quest authoring tools should verify predicates refer to real IDs and default fallback lines. Do not use live trust values after a scene has been snapshotted to change the past.

## 7. World remembers: specific observable differences

| Location | Early | Later | Optional layer |
| --- | --- | --- | --- |
| Rook & Venn yard | Light, radio, Denny, sign sketch, garage | Burned/shuttered after M18; no active service | Bell Auto callback in relocated shop |
| Mercer Diner | Warm neutral meeting place | Pressure, empty chair, contested neighborhood | Protected or relocated service based on M06/S06 |
| Low Ward memorial | Names, old rain marks, neglected corner | Mara knows what her signature means; final shelter nearby | Corrected names and gathering if S24 |
| Saint Electric | Sel controls the room, Mara is a guest | The rich still need the venue | Nia's independent poster and song if S09 |
| Union hall | Inez at the center, workers present | M28 meeting mostly empty | Familiar workers offer limited support after S18/cooperation |
| Crown Hill exhibition | Clean model of future city | Founders' Night posters, storm, deal at risk | Staff greeting after S21 |
| Ada's studio | Chaotic local booth | Evidence archive and Mara's recorded admission | S15 adds resident voices and programming |
| Ferry terminal | Ordinary city boundary | Quiet decision point after M35 | C goodbye only if Denny survives |

Ambient phase changes should be visible in one drive through familiar territory. Persistent service changes get clear map/journal notices. Temporary disturbance does not overwrite authored locations. No ongoing offscreen simulation can lock the only viable route.

## 8. Finale support is assistance, not a hidden morality test

Each finale uses a base mission setup that works at zero optional support. An earned favor can improve timing, add an alternate approach, supply a backup car or make an ally's participation visible. It must not skip the distinctive objective of that finale.

| Support | A: Exposure | B: Dominion | C: Escape |
| --- | --- | --- | --- |
| Inez cooperation + labor availability | Optional escort and later testimony | Negotiating partner or reluctant support | A ride out of an unsafe district, no immunity |
| Clinic extra help | Familiar medic in M34; shelter line | Same M34 benefit, Reva still rejects deal | Same M34 benefit, no forgiveness |
| Denny alive + help accepted | M29 shared departure assistance; no forced reunion | M29 shared assistance; no seat in business | Optional farewell at ferry |
| Baird public willingness | Optional corroborating appearance | Witness protected, deal still suppresses release | Witness protected, no mandatory public statement |
| Nia independent / Sel trust | Alternate access at M31, recognition | Same pre-branch access, no ownership of Nia | Same pre-branch access, no lost exit |

Exposure is not guaranteed legal victory. Dominion does not hand the player an infinite-money postgame; its power is depicted in the epilogue. Escape does not become a surprise clean ending because the player was kind. Preserve each route's irreducible cost.

## 9. Example complete playthroughs

### The loyal driver
Protect Mercer, prioritize whichever passenger needs it, spare Denny, complete Bell Auto and Night Shift, cooperate with Inez, expose the record. This player sees familiar helpers and a fuller shelter. They still hear Mara's admission and face charges. The city is not automatically repaired. This route showcases relationships and empathy, not a hidden perfect ending.

### The opportunist
Take the high payout, choose bonus routes, work Crown, kill Denny, skip most side work, exclude Inez, choose Dominion. All essential evidence and access remain available. The old garage is gone, Denny never appears again, community help is more limited, and Mara's new office is obtained at a moral cost. Do not frame the route as merely a bigger cash reward.

### The exhausted survivor
Mix loyalties, spare Denny but decline later help, ignore corporate luxuries, help Baird and clinic where possible, choose Escape. Witnesses are safe, but the development proceeds. Mara may not get Denny's farewell if the relevant optional contact condition fails; she does not get to choose a secret fourth route where all the proof is published and she is exempt from consequence.

### The chaotic sandbox driver
Ignore every side arc, crash repeatedly, get arrested in free roam, carry little money, use the neutral fallback. Complete all mandatory jobs and replay the M35 snapshot for each ending. This is a required QA route, not a preferred way to play. The campaign remains playable and readable.

## 10. QA matrix and failure recovery

Before full narrative production, automate traversal of mission prerequisites and validate flags for all three endings. Then run hand-authored playtests for emotional comprehension and systemic feel. Do not claim that these tests have already passed.

| Case | Expected result |
| --- | --- |
| P00 target car destroyed | Satchel recoverable, E1 not permanently lost |
| M06 cash choice, S06 completed | Relocated diner; no old-location service marker |
| M15 replay/checkpoint | Fixed historical receipt; no duplicated evidence/reward |
| M18 full garage, low cash | Owned cars transferred; loaner and repair baseline available |
| M21 save immediately after choice | Correct fate loaded once; Baird lead guaranteed |
| M21 killed, later chapters | No Denny actor, offer, dialogue, farewell or dead-character radio contradiction |
| S22 completed before M23 | S23 locked until Baird safe; journal explains timing |
| S24 late completion after M29 | Memorial reward updates; no retroactive M29 scene alteration |
| M25 low Saints trust, no cash | Baseline access remains achievable |
| M27 retry after acquiring E4 | Atomic evidence write; no duplicate pay |
| M28 excluded | No cooperation backup, neutral mission path works |
| M30 skipped cutscene | E5 committed once, journal supplies admission summary |
| M31 side mission in progress | Clear deferral or checkpoint cancel policy; no essential conflict |
| M35 zero support / zero cash | Heat cleared, three routes selectable |
| M36B after all community side jobs | Reva still rejects suppression; no incoherent victory dialogue |
| M36C with Denny dead | Departure scene has no farewell |
| E01 after finishing any branch | M35 snapshot preserved, meta ending recorded, replay reset explicit |
| Replay a different ending | Restores precommit flags/inventory, original ending remains in meta marks |
| Localized dialogue, subtitles, reduced intensity | Crucial evidence, choices and objectives remain readable |

### Design kill criteria

Cut or rewrite a system if it adds branching cost without a perceivable payoff, makes a story outcome depend on a hidden numerical stat, creates an expensive full-scene variant for a tiny optional detail, or forces the player to repeat jobs to unlock the main plot. Preserve the city, the character relationships, the vehicle feel and the six-act spine ahead of scope vanity.

## 11. Recommended first narrative vertical slice

Build the existing P00 driving slice first as defined in [08](08-production-roadmap.md). Then prove one representative moral choice plus persistent world change using a compact M03/M06 prototype; use M21 as a later cinematic-performance spike with placeholder art and voice. These are production recommendations, not new mandatory milestones or a claim that three full missions exist. A sequence that is beautiful in a script and boring from overhead is not yet a successful sequence.

The approval question is not "Can we write forty missions?" It is "Can we make a player fall in love with one street, one car and one person, then change the meaning of all three without taking their game away?"
