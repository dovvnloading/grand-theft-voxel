# LE04 — The Light We Owe

**Implemented · Mara · Low Ward · Three chapters · 30–39 active minutes.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. [Plan index](../README.md) · [Implementation](../implementation-plan.md) · [VO preparation](../vo-and-dialogue.md). Numbers below are unmeasured design targets.

## The story the player remembers

Four frontages, one borrowed generator, and only two loads that can run together. The player first learns what each pool of light means to the people using it. Later, an accusation against a local collection crew proves wrong in one important detail. Finally, Mara decides who controls the switch—and returns to a pattern of windows she helped choose.

This is a neighborhood allocation story with a criminal temptation. It is not a life-support triage puzzle. The clinic, homes' essential systems and ordinary shops remain outside its stakes.

| New adult character | Want and contradiction |
| --- | --- |
| Celia Rusk, electrician and caretaker | Wants the block's improvised evening services to survive. She diverted the shared spare to support a cold room without asking everyone. |
| Mads Olven, cold-room operator | Wants reliable storage for several small traders; let everyone think the benefit was just his. |
| Nuri Pell, laundrette regular and shift worker | Wants a dry, lit place to mend work clothes and meet neighbors; refuses to become the free administrator of someone else's business. |

## Place and invitation

Anchor: `sutter-court`, **(40, -335)**, with a secondary conversation at `canal-market`, **(-40, -175)**, from [city-content.ts](../../../game/city-content.ts). The new generator, four socket boards and temporary uses live in an exterior courtyard lease. Existing doors and shop lighting remain normal. Do not reserve this scene alongside LE03 or original Sutter stories.

Mara notices the same two temporary strings of bulbs repeatedly going out as someone plugs in a third appliance. Celia asks her to establish a stable evening arrangement. Captions and labeled diagrams make the fault legible in daylight and with sound off. Apply ordinary rare eligibility and explicit acceptance. Darkness improves atmosphere but never becomes a compulsory waiting gate. Equipment is provided; no personal cash or vehicle is required.

## Chapter one — Enough for two · 9–12 minutes

Walk the block and see four optional uses: the traders' cold room, a sewing/repair table, a courtyard meal table, and a notice-board/work-light station. Each has a practical request and someone who can explain it.

Use labeled, fictional load switches—not realistic electrical instructions—to activate two uses at once. A visible load dial and patterned symbols show capacity. Each configuration changes what residents actually do. Nuri moves work to the lit table; Mads opens the cold-room hatch; an empty table stays empty. A wrong combination merely trips the event rig and can be reset; no unseen resident is injured.

After finding a useful arrangement, move the work-light stand and position cable covers so pedestrians retain a clear path. A Hookline demand arrives: the collector claims the generator is leased through the crew. Celia says the crew stole the spare. The missing spare's distinctive marking is already visible on Mads's cold-room unit, foreshadowing the next visit without a hidden-pixel puzzle.

Choose a temporary rotation the affected users acknowledge. It is a saved configuration, not a tutorial choice overwritten by the plot. End with the group using the light.

## Chapter two — The wrong accusation · 10–13 minutes

After **4 eligible minutes and leaving the court**, Mads asks to explain at Canal Market. Inspect the repurposed spare and compare its marking with Celia's description. Celia gave it to the traders during a bad week. Hookline is coercive, but did not steal this machine.

Confront Celia privately, bring the users into the conversation, or hear the collector's offer to purchase the shared capacity. Celia admits the choice and insists the cold room helps more people than its owner. Nuri asks why that entitled Celia to decide for everyone.

The practical phase trials two proposed arrangements. Place an additional work-light stand, set a rotation card, and observe whether people can reach and use each station. Residents reject a schedule that assigns them unpaid work. Secure willing operators rather than fill a friendship meter. The trial is finite; repeating cycles cannot farm goodwill.

At the break, retain equipment choices and people's commitments. There is no offscreen retaliatory blackout while Mara plays another story.

## Chapter three — Who owns the switch? · 11–14 minutes

Return after **4 eligible minutes and departure** to operate the agreed configuration through a finite neighborhood evening. Three needs change in sequence. The climax is maintaining a workable arrangement, not an endless defense wave; prompts announce each change early enough for normal walking.

| Outcome key | Playable ending and cost | Memory and useful difference |
| --- | --- | --- |
| `shared_rotation` | Return the spare to collective use, place the work stations, and complete the rotation with two consenting operators. Mara receives **$240 total**. Mads sacrifices exclusive capacity and Celia relinquishes sole control. | Two window/table patterns alternate on later visits. Nuri saves Mara a seat. One finite repair-table token grants a small supply bundle, never an unlimited discount. |
| `private_lease` | Accept a clearly priced lease funded by the traders, reposition their unit, and move the communal table to the smaller reliable light source. Mara receives **$360 total**. Public use shrinks; Mads takes on the running obligation. | The cold room is steady and the courtyard quieter. Celia is relieved, Nuri civil. An event-specific cold-storage handoff is available once. |
| `capacity_sold` | Sell the spare capacity to the collector and physically disconnect temporary public uses after telling their users. Mara receives **$420 total**. Nuri takes her equipment home. | A lease plate replaces the rotation card. Mads still trades but nobody saves Mara a place. A collector acknowledges the sale once; there is no wanted immunity or mandatory extortion loop. |

The final action is to walk the court and see who stayed. On the shared route Mara can sit briefly; on the sale route the chair is already folded.

## Interruption and outcome discipline

Planning stages suspend. During the operating sequence, a clear **shut down safely** action ends the cycle and preserves allocations; resume begins the remaining schedule. Suspension cannot generate extra capacity or duplicate payments.

Drawing a weapon stops volunteer work and enters an explicit threat/withdrawal state. Fighting the collector never transfers ownership automatically. A killed collector cannot return for a lease scene; a previously established buyer may honor a standing offer, with the death remembered. A resident's injury changes participation; confirmed death removes their station and requires a smaller acknowledged arrangement or `court_harmed` closure.

Recovery preserves switch layout, commitments and equipment condition. A destroyed generator closes as `rig_lost` unless Celia already agreed to a replacement plan. It cannot respawn endlessly. Permanent withdrawal before the final commitment returns to the saved temporary arrangement, labeled `temporary_only`, without claiming the dispute was solved. Later stations visited early display the current configuration only.

## State and implementation work

Persist `loadAssignments`, `rotationOrder`, `spareTruthKnown`, `celiaAccountPublic`, `operatorsConsented`, `generatorCondition`, `leaseAccepted`, `completedCycles`, `outcome` and role fates. Configuration, settlement and service tokens use unique effect receipts. Aftermath lights read those facts for both protagonists; only Mara has event interactions.

Reuse prompts, rare records, time/weather presentation and ordinary actors. Add **one bounded load allocator**, four labeled station states, a portable rig and local light/dressing overrides. Budget **four live actors including the collector, one rig, four station props, two work-light stands**. No citywide grid, electrical crafting, endless fuel collection or timed medical risk.

The mechanical hum is the opening motif; the ending adds or removes ordinary conversation. Audio-off equivalents are the dial, light pattern and people using the stations. Essential cues correct the theft allegation, disclose the lease and name the actual ending; they enter saved recap facts.

## Behavioral acceptance examples

1. Every allocation changes visible use, not only a toast.
2. The accusation can be corrected without befriending or excusing Hookline.
3. No essential service loses power on any route.
4. Return and reload preserve the chosen pattern and absent/present people.
5. A missing operator produces a reduced schedule or honest closure, not a softlock.
6. Daylight, subtitles-only and reduced-flash play communicate every load state.

These are design requirements for future work, not added executable checks.
