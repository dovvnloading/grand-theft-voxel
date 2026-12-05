# Long events: dialogue and future VO preparation

**Status:** writing and production brief. LE01–LE07 are recorded and play in game; LE08–LE15 are unrecorded. See [Recording status](#recording-status).

**Scope:** LE01–LE15, exactly three playable chapters each, targeting 30–45 minutes of active play per story.

**Read with:** [event catalog](README.md), [event specifications](events/), [implementation plan](implementation-plan.md), [current-system inspection](current-systems.md).

This brief specifies conversation purposes, guards and interruption recovery. The scratch anchors below predate implementation; the recorded text is the implemented script in [`script.ts`](../../game/long-events/script.ts). Recorded cues, castings and measured timings are listed under [Recording status](#recording-status). Event specifications own plot and consequences; reconcile changes before recording.

## Conversation contract

Every story works with sound disabled. Captions, objects, objectives and persistent recaps carry critical information. Playback never awards money, moves actors, decides branches or advances deadlines.

Current `rare_line` uses `queueDialogue`; busy dialogue can discard crime barks. The 60-turn dialogue log is erased by `clearDialogue`. A persistent, guarded LE archive and cue adapter are new work. [Routing](../../game/main.ts) · [dialogue queue](../../game/ui.ts).

Action reveals complications; streets change afterward. Mara disguises concern as practical work. Kian notices evasions. Neither narrates morality. Supporting characters can be funny, selfish, embarrassed and competent together. [Creative vision](../01-creative-vision.md) · [character bible](../03-characters.md).

Each event has twelve core groups, three principal ending/return pairs, and shared interruptions. A group may contain several turns. Later returns are ambient codas, **not fourth playable chapters**. Critical explanations happen while stopped; driving receives concise directions. Dialogue never fills a duration target.

## Cue records and delivery

Individual lines use `leNN.v1.beat.speaker.01`; tables omit the event prefix. Chapters are `v1`–`v3`; ending/return suffixes use canonical outcome keys. Names, translations, filenames and stage indexes never determine identity.

| Required field | Authoring requirement |
| --- | --- |
| Identity | Stable cue, event, chapter, beat and speaker IDs; script revision. |
| Text | Exact caption, speaker label, localization context; pager messages remain written. |
| Trigger | Specific committed interaction, arrival, discovery or consequence. |
| Guards | Chapter/branch, owner, speaker alive/present, knowledge and object state. |
| Lifetime | Changes canceling the cue; expiry only for disposable reactions. |
| Priority | Urgent action, essential information, choice response, conversation, callback. |
| Presentation | In person, cabin, handset, radio or text; entity-based origin. |
| Interruption | Resume, recap or discard; never resume an obsolete claim. |
| Receipt | Once per story/chapter/attempt or repeatable; received differs from acknowledged. |
| Performance | Desire, withheld feeling, relationship, tempo and intentional silence. |
| Production | Draft/approved/cast/recorded/selected/mastered/integrated; actual asset and timing later. |

`le03.v2.second-claim.applicant.01` requires the inspected claim and present applicant. Settlement cancels it. An interrupted reveal retains its verified fact in the recap.

Revalidate guards when playback starts. Use one foreground speech channel and bounded pending queue; collapse duplicate reminders. Preserve essential information in the recap before discarding its interrupted presentation. Branch commitment cancels alternative promises immediately. Switching between chapters changes the foreground channel, not saved world facts.

Pause freezes playback and caption clocks. Reload restores the current instruction and committed facts, without replaying entire conversations or resurrecting speakers. Missing audio uses readable caption durations. Late downloads never restart lines already read. Recordings eventually use one audio clock and measured speaker boundaries, following [OpeningVoicePlayer](../../game/opening-voice.ts). [RacingVoicePlayer](../../game/racing-voice.ts) supplies priority, expiry and failure-handling examples, but its disposable chatter model cannot own essential story facts.

Persist fact receipts, branch, obligations, next contact, recap and essential cue acknowledgments. Generate a replayable notebook from those bounded facts, separately from the transient dialogue log.

## Shared interruption and recovery groups

Prefix with event and role IDs. Later scripts require event-specific wording; generic placeholders must not ship.

| Group | Trigger / guards | Information and delivery |
| --- | --- | --- |
| `shared.decline` | Invitation declined; no commitment | Acknowledge refusal without an invented unseen disaster. |
| `shared.not-yet` | Appointment not ready | Identify next contact; no impatient repeat loop. |
| `shared.resume` | Return from safe suspension | Last committed fact, remaining task, changed circumstances. |
| `shared.leave` | Unsafe visit deliberately ended | State retained costs and actual departure consequence. |
| `shared.pursuit` | Police pursuit interrupts work | Actionable warning; cancel invalid social dialogue. |
| `shared.violence` | Player threatens or harms someone | Identify conduct; never universally reward intimidation. |
| `shared.casualty` | Relevant named actor dies | Cancel their cues; survivor/notebook reports facts. |
| `shared.vehicle-loss` | Required transport unusable | Available replacement or bounded loss; no false delivery. |
| `shared.object-loss` | Chosen object damaged/lost | Name object and owner; retain loss afterward. |
| `shared.changed-terms` | Conduct changes an offer | New cost before the player recommits. |
| `shared.return-silent` | Coda speaker unavailable | Readable object/notice expresses the saved outcome. |
| `shared.already-settled` | Repeated interaction after settlement | Recognition only; no repeated payout or obligation. |

Every additional terminal key in an event specification also requires `end.<key>` and `return.<key>` coverage. For example, LE03's `left_in_storage` cannot borrow `room_kept`; LE04's `rig_lost` cannot congratulate an operating rota; LE05's `workhorse_lost` cannot pay or describe `sponsor_retirement`. Withdrawal and casualty closures use surviving speakers or a factual notebook/physical notice. Never substitute a successful ending for a missing recording.

## Casting and production

All contacts are adults. New performers were cast for the December 5, 2026 recording and **await owner review** ([long-event cast](../23-character-voice-cast.md#long-events--le01le15)). Event specifications supply names; stable roles remain separate. Protagonists retain established casting, never unrelated pedestrian clips. Any returning campaign contact requires continuity guards. [Established cast](../23-character-voice-cast.md).

Audition contrasting rhythms, never accents as morality. Start with 35–60 performed turns per ordinary route plus alternatives; refine through caption-first play. Record after branches stabilize. Separate essential facts from optional color so cuts preserve comprehension.

Record coherent exchanges together and short reactions separately. Later manifests distinguish approved text, selected take, measured boundaries and provenance. [Night Work production](../36-night-work-audio.md) supplies a spatial reference; its measurements do not describe this expansion. Every motif below has a visual equivalent. No clue depends exclusively on hearing.

## Recording status

| Event | Recorded cues | Mastered audio | Status |
| --- | --- | --- | --- |
| LE01 — The Funeral Tax | 49 of 49 | 49 files | In game |
| LE02 — The Man Who Sold the Pier | 110 of 110 | 110 files | In game |
| LE03 — Everything on the Pavement | 63 of 63 | 63 files | In game |
| LE04 — The Light We Owe | 60 of 60 | 60 files | In game |
| LE05 — The Car That Couldn't Fail | 78 of 78 | 78 files | In game |
| LE06 — Right of Way | 79 of 79 | 79 files | In game |
| LE07 — The People's Property | 51 of 51 | 51 files | In game |
| LE08–LE15 | 0 of 512 | — | Not recorded; see budget below |

**Method.** Eleven v4 in Dialogue mode. LE01 and the first half of LE02 were recorded one cue per generation. From the second half of LE02 on, each generation performs a run of consecutive cues from one chapter (at most 14 turns and about 900 script characters) as one conversation, and the mastering script cuts it into cue files at the pauses between cues. Auto-tag was pressed for every cue. The recorder then compared the letters of each line with the script and kept the tags only when the words were unchanged; after two failed attempts it generated the cue from the untagged script (three LE01 cues). The recorder re-checks each turn's text and voice ID in the editor before generating, against the [cast](../23-character-voice-cast.md#long-events--le01le15). Both variations of every generation are kept in `artifacts/audio/raw/elevenlabs/vo-long-events/` (gitignored), with the tagged text in `takes.json`.

**Mastering.** [`master-long-events.py`](../../scripts/master-long-events.py) keeps the first variation unless it fails the pacing or dead-air check and the second passes. It trims each take, normalizes it to −17 LUFS integrated, limits true peak to −1 dBTP measured on the decoded Opus file, and writes 48 kHz mono Opus at 64 kbps to `public/audio/long-events/`. Turn boundaries come from the pauses between speakers and are written to [`voice-manifest.ts`](../../game/long-events/voice-manifest.ts). Captions then follow playback time.

**Checks.** For every mastered event: decoded loudness and true peak; turn counts and contiguity against the spoken lines in the script; pitch and timbre consistency per speaker across the event. LE01 measures −17.0 to −17.3 LUFS with peaks at or below −1.17 dBTP. One shouted LE01 line, `le01.shared.pursuit`, reads as ambiguous on timbre; both variations agree, so it stays. LE02–LE07 were checked for loudness, true peak and turn counts. Five conversation takes first came back without tags; three were re-recorded with tags (`le02.shared`, `le04.v3`, `le04.end`) and the originals are kept in the archive marked `supersededBy`. `le03.v2.grp01` (out of credits) and `le06.v3.grp03` (auto-tag failed four times) remain untagged. The tagged text for four LE03 takes was lost when the recorder tab was discarded; their audio is kept and `takes.json` notes it.

**Budget.** ElevenLabs bills each character sent, audio tags included; auto-tag adds about 37% on these scripts. LE01–LE07 used the account's balance; it held 299 credits afterwards. LE08–LE15 need about 62,000 credits after the cut below.

**Cut (5 December 2026).** Before any LE08–LE15 recording, their voiced cues went from 633 to 512, and their spoken text from about 53,400 to 45,000 characters. These lines were removed: lines that only acknowledge a step the player has just done; per-character colour reactions that change nothing; Mara repeating a minor choice the player has just picked; and second lines of an exchange that add colour only. Spoken return codas, which play on a later visit, are now captions and will not be recorded. Openings, instructions, choice framing, consent answers, outcome lines, endings and shared interruptions stay voiced. Every removed cue is a silent no-op in `say()`; no event step waits on a line. LE01–LE07 were already recorded and are unchanged.

## LE01 — The Funeral Tax

**Cast:** Lenora Vey (`organizer`), widow who remembers genuine kindness; Jonah Vey (`son`), adult apprentice learning what he signed; Garin Halden (`sponsor`), affectionate Hookline benefactor expecting labor. Mara's care appears through logistics; the deceased is not exposition.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · organizer | Ribbon arrangement first witnessed | Discuss the people, then their cars. |
| `v1.accept` · son | Rehearsal accepted; route available | Explain spacing and the family's request. |
| `v1.object` · son | Coat and empty chair inspected | One specific memory, without biography. |
| `v1.price` · sponsor | Acknowledgment presented before signing | Frame the advance as ordinary kindness. |
| `v2.return` · son | Jonah washing sponsor's sedan | Recall exactly what he understood. |
| `v2.practice` · organizer | Smaller arrangement physically tried | Compare real people and available seats. |
| `v2.pattern` · son | Future callout obligation verified | Distinguish one shift from every shift. |
| `v2.terms` · sponsor | Family consent and financial terms commit in chapter two | State agreed obligations; never reopen the price. |
| `v3.recap` · organizer | Final visit accepted; terms already settled | Name who and what must arrive. |
| `v3.prepare` · son | Actual cars/passengers regroup at a safe bay | Identify who arrived and who still waits. |
| `v3.choice` · organizer | Chair unloaded; Lenora chooses its waterfront position | Honor her preference under the fixed terms. |
| `v3.passage` · organizer | Actual arrivals and chair/coat/photograph custody verified | Acknowledge losses; no final financial offer. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.independent_procession` / `return.independent_procession` | Sponsor assets returned; smaller gathering preserves agreed order. |
| `end.quiet_settlement` / `return.quiet_settlement` | Finite obligation accepted; Jonah names when it ends. |
| `end.sponsored_procession` / `return.sponsored_procession` | Family consents to sponsorship; Jonah acknowledges its price. |

**Scratch anchors:** Lenora: “He hated being late. Don't make this the exception.” Jonah: “I said a shift. He said whenever.” Garin: “I was there when nobody else opened their wallet.”

**Motif:** an idling engine falls silent; visible exhaust and a resting driver provide the equivalent.

## LE02 — The Man Who Sold the Pier

**Cast:** Basil Quade (`seller`), charming imaginary-lease seller; Iona Morren (`worker`), repairer needing restitution and somewhere to work; Anton Skell (`buyer`), Gilt intermediary buying customer claims. Basil's charm survives exposure; ownership claims never become actual pier ownership.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · seller | Sale demonstration first witnessed | Sell usefulness; never announce a scam. |
| `v1.accept` · seller | Demonstration work accepted | Name the promises Mara is asked to repeat. |
| `v1.boundary` · worker | Claimed boundary physically inspected | Point out ordinary shared use. |
| `v1.promise` · seller | Demonstration wording chosen | Distinguish Mara's qualifications from Basil's assertions. |
| `v2.return` · worker | Return accepted; claims known | Recall what Mara actually represented. |
| `v2.overlap` · worker | Conflicting use/claim verified | Explain why another person belongs here. |
| `v2.challenge` · seller | Inspected contradiction presented | Reframe the promise without changing facts. |
| `v2.offer` · buyer | Customer-list purchase offered | Distinguish service fees from land ownership. |
| `v3.recap` · worker | Settlement visit begins | Identify who agreed to attend. |
| `v3.demonstrate` · worker | Shared-use arrangement physically tried | React to an achievable working space. |
| `v3.choice` · Mara | Eligible terms displayed | Separate purchase, restitution and profit. |
| `v3.receipt` · seller | Transfer committed; seller present | Confirm terms without moral absolution. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.close_and_settle` / `return.close_and_settle` | Claims settled; Iona recalls any unrecovered loss. |
| `end.common_bays` / `return.common_bays` | Temporary shared bays agreed; participants and supervision remain accurate. |
| `end.sell_the_scheme` / `return.sell_the_scheme` | Disclosed services sold; refusing customers keep their property. |

**Scratch anchors:** Iona: “I wasn't buying the sea. Just somewhere to work beside it.” Basil: “It's already a business. Look at everybody working.” Anton: “The land isn't for sale. The introductions are.”

**Motif:** loose mooring knocks at the advertised boundary; visible movement makes the contested space legible.

## LE03 — Everything on the Pavement

**Cast:** Tamsin Rell (`resident`), displaced seamstress whose precision survives indignity; Omar Pritt (`applicant`), night porter with a legitimate competing need; Delia Fane (`forewoman`), removal worker trusting paperwork more than appearances. Nobody speaks for both households.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · forewoman | Household first seen outside | Correct handling before offering paid work. |
| `v1.accept` · forewoman | Job accepted; optional $60 continuation offer disclosed | Payment requires advance acceptance and chapter-one settlement. |
| `v1.keepsake` · resident | Tamsin returns; selected object identified | Explain its use, not monetary worth. |
| `v1.threshold` · Mara | First load moved; occupation apparent | Notice contradiction through an ordinary detail. |
| `v2.return` · resident | Return accepted; object state known | Remember careful handling or actual loss. |
| `v2.second-claim` · applicant | Applicant's document inspected | State need without competitive suffering. |
| `v2.false-record` · forewoman | Vacancy contradiction verified | Question instructions without inventing legal certainty. |
| `v2.wishes` · resident | Relocation offer inspected | Consent or refuse this specific proposal. |
| `v3.recap` · applicant | Settlement starts; claimant present | Clarify promises actually made. |
| `v3.unpack` · resident | Object reaches chosen destination | React to its surviving physical condition. |
| `v3.choice` · Mara | Three eligible terms displayed | Ask where both households go next. |
| `v3.threshold` · resident | Final possession committed | Claim a modest ordinary routine. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.room_kept` / `return.room_kept` | Housing recovered; Omar's consented temporary arrangement remains acknowledged. |
| `end.move_agreed` / `return.move_agreed` | Consented relocation paid; coda uses the actual destination. |
| `end.clearance_sold` / `return.clearance_sold` | Clearance sold; displaced people and chosen object reflect conduct. |

**Scratch anchors:** Tamsin: “The chair goes last. I still need somewhere to sit.” Omar: “They told me it was empty, too.” Mara: “Empty places don't usually need a moving truck.”

**Motif:** furniture scrapes pavement, then a chosen floor; the same recognizable object visibly changes location.

## LE04 — The Light We Owe

**Cast:** Celia Rusk (`electrician`), caretaker concealing her unilateral decision; Mads Olven (`operator`), cold-room worker protecting traders' stock; Nuri Pell (`regular`), shift worker refusing unpaid administration; an unnamed Hookline `collector`. Clearing one false accusation does not excuse extortion.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · regular | Failed street routine witnessed | Describe the task darkness interrupted. |
| `v1.accept` · electrician | Sharing plan accepted | Explain visible limits and safe sequence. |
| `v1.first-light` · operator | First real supply restored | Finish a task before thanking Mara. |
| `v1.claim` · collector | Lease demand presented | Make the coercive claim specific. |
| `v2.return` · electrician | Allocation visit begins | Recap actual connections and remaining capacity. |
| `v2.load` · electrician | Competing loads observed | Explain tradeoffs before another connection. |
| `v2.spare` · electrician | Spare identity verified; Celia confronted | Admit her diversion and false theft allegation. |
| `v2.priority` · regular | Revised allocation inspected | Question who authorized deciding for everybody. |
| `v3.recap` · electrician | Final arrangement meeting begins | Name participants who actually agreed. |
| `v3.switch` · electrician | Selected schedule demonstrated | Confirm each real change briefly. |
| `v3.choice` · Mara | Service terms displayed | Ask who controls tomorrow's switch. |
| `v3.steady` · regular | Stable arrangement committed | An interrupted ordinary routine finally finishes. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.shared_rotation` / `return.shared_rotation` | Shared control restored; acknowledge consenting operators and obligations. |
| `end.private_lease` / `return.private_lease` | Traders fund reliability; public table's reduced capacity remains explicit. |
| `end.capacity_sold` / `return.capacity_sold` | Collector buys capacity; Nuri folds the public table. |

**Scratch anchors:** Celia: “It'll run two. Nobody asked to be third.” Mads: “It isn't just my stock in there.” Nuri: “When it's my turn, I'll be at work.”

**Motif:** generator rhythm steadies; working lamps and labeled loads communicate every necessary state visually.

## LE05 — The Car That Couldn't Fail

**Cast:** Petra Lott (`builder`), proud communal mechanic; Alden Saye (`sponsor`), warm salesman requiring a spectacle; Mirek Dace (`donor`), panel donor wanting useful transport. Admiration develops through work, without declaring the car a symbol.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · builder | Rebuilt car first demonstrated | Identify a specific contributed component. |
| `v1.accept` · donor | Driving work accepted | Explain what reliable transport changes. |
| `v1.fault` · builder | Inspection reveals actual limitation | Admit the problem without losing pride. |
| `v1.promise` · sponsor | Offer inspected before acceptance | Offer certainty with suspicious precision. |
| `v2.return` · donor | Practice begins; car state known | Recall the condition Mara preserved. |
| `v2.run` · builder | Demonstration segment actually finishes | Discuss observed handling, not imaginary speed. |
| `v2.retire` · builder | Unoccupied retirement proposal explicitly disclosed | Admit Petra considered it before asking. |
| `v2.smaller` · donor | Honest smaller offer inspected | Name reduced ambition and actual benefit. |
| `v3.recap` · builder | Final demonstration visit accepted | Make chosen preparation explicit. |
| `v3.launch` · builder | Safe start committed; driver ready | One instruction, then useful silence. |
| `v3.choice` · Mara | Contracts and risks displayed | Ask what the car can prove. |
| `v3.finish` · donor | Actual run/damage settles | React to result and surviving components. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.public_workhorse` / `return.public_workhorse` | Public demonstration completed; respect matches actual performance. |
| `end.small_honest_sale` / `return.small_honest_sale` | Honest deal settled; ordinary later use supplies payoff. |
| `end.sponsor_retirement` / `return.sponsor_retirement` | Empty-pad decommissioning authorized; nobody calls it an accident. |

**Scratch anchors:** Petra: “That door's from my first car. It finally closes.” Alden: “Nobody remembers a vehicle that merely works.” Mirek: “I was hoping to drive it Monday.”

**Motif:** a recognizable starter hesitation returns; visible ignition behavior and vehicle condition provide the equivalent.

## LE06 — Right of Way

**Cast:** Rhea Toller (`dispatcher`), exhausted organizer who knows vehicle dimensions; Pascal Nott (`driver`), owner-driver paid by completed loads; Willem Eames (`broker`), affable Spur Dogs access seller. Directions sound like coordination between competent people.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · driver | Shared lane blocked; first approach | Complain about lost work, not abstract traffic. |
| `v1.accept` · dispatcher | Convoy assistance accepted | Name order, stopping place and clearance. |
| `v1.spacing` · dispatcher | Usable vehicle gap achieved | Confirm physical space without excessive praise. |
| `v1.token` · broker | Numbered tokens introduced | Make prioritization sound like practical help. |
| `v2.return` · driver | Second movement accepted | Recall who moved and who waited. |
| `v2.queue` · dispatcher | Actual waiting order compared | Explain a concrete contradiction. |
| `v2.fee` · dispatcher | Rhea's earlier payment revealed | Admit her own compromised practicality. |
| `v2.rival` · driver | Rival exclusion proposal inspected | State the offered advantage plainly. |
| `v3.recap` · dispatcher | First delivery reaches its safe bay and stops | State the next agreed departure. |
| `v3.crossing` · affected driver | Willem actually enters the merge out of order | Name the lost slot while stationary. |
| `v3.choice` · Mara + broker | Hold/replan, disclosed priority or safe alternate chosen | Require affected-driver consent; $50 is event-funded, not player pay. |
| `v3.release` · dispatcher | Vehicles reach safe positions; affected driver departs/withdraws | Confirm physical clearance, not a menu choice. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.shared_rota` / `return.shared_rota` | Shared schedule agreed; Pascal admits what he surrendered. |
| `end.paid_access` / `return.paid_access` | Fees disclosed; departing drivers retain their refusals. |
| `end.exclusive_contract` / `return.exclusive_contract` | Rival sacrificed; favored route works at their cost. |

**Scratch anchors:** Rhea: “Nobody's stuck. Everybody's refusing to be second.” Willem: “You're paying for the gap.” Pascal: “That's my afternoon you're waving through.”

**Motif:** competing horns become one acknowledgment; visible gestures and movement order provide equivalent information.

The displaced reply binds to saved `affectedDriverId`, not automatically Pascal. Within the existing final-choice group, hold, fee acceptance/refusal and alternate-route consent have separate guarded turns. An accepted fee cannot imply the displaced driver agreed to wait. Optional player compensation is separate from the event-funded priority fee.

## LE07 — The People's Property

**Cast:** Miriam Keswick (`clerk`), efficient keeper of possessions; Otto Brenn (`worker`), precise repairer; Agnes Tolliver (`claimant`), protective personal-property owner; Lyle Dray (`dealer`), genial bulk purchaser. Different claimants recognize different kinds of value.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · clerk | Property counter first witnessed | Correct a label while serving somebody. |
| `v1.accept` · clerk | Sorting assistance accepted | Explain provenance and permitted handling. |
| `v1.mark` · worker | Distinctive object detail inspected | Recognize a mark through actual use. |
| `v1.contents` · claimant | Tape label inspected; player separate | Identify contents without demanding private playback. |
| `v2.return` · clerk | Claims visit accepted | Recall held possessions and unresolved custody. |
| `v2.identity` · worker | Claim corroborated or contradicted | Respond to evidence without automatic vindication. |
| `v2.fee` · clerk | Diverted storage fees verified | Admit preserving objects through a dishonest account. |
| `v2.private` · claimant | Tape/player separation proposed | Consent to contents only; privacy refusal remains valid. |
| `v3.recap` · clerk | Settlement inventory opened | Identify actual unresolved claims. |
| `v3.handoff` · claimant | Correct object physically handed over | Recognition precedes thanks or complaint. |
| `v3.choice` · dealer | Premium for disputed sign offered | State who has not agreed. |
| `v3.close` · clerk | Final inventory disposition committed | Close a drawer, not the argument. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.open_returns` / `return.open_returns` | Return shelf preserved; cassette player/tape ownership remains separate. |
| `end.private_settlements` / `return.private_settlements` | Consented releases committed; unresolved claims remain unresolved. |
| `end.bulk_sale` / `return.bulk_sale` | Recorded contents sold; payout never implies missing consent. |

**Scratch anchors:** Agnes: “The writing's mine. The machine isn't.” Miriam: “People arrive with stories. Shelves need numbers.” Lyle: “I can take the whole problem off your hands.”

**Motif:** drawer runners and a familiar rattle; visible labels and distinctive marks carry object identification.

## LE08 — An Honest Accident

**Cast:** Orla Flint (`witness`), cleaner owning the struck parked car and correcting her certainty; Galen Voss (`driver`), owner-driver hiding maintenance trouble; Rhea Tern (`clerk`), resisting convenient closure; an unnamed intermediary. Negligence does not prove every collision detail.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · driver | Crash scene approached; no prior contact | Worry about someone before the car. |
| `v1.accept` · clerk | Clearance accepted; $60 completion advance disclosed | Promise payment after chapter one, never a verdict. |
| `v1.mark` · witness | Original position observed | Mention an ordinary landmark precisely. |
| `v2.return` · witness | Reconstruction visit accepted | Admit she turned after hearing impact. |
| `v2.cones` · clerk | Cones match inspected scene facts | Confirm positions; never manufacture evidence. |
| `v2.admission` · driver | Maintenance problem corroborated | Admit knowledge without inventing collision certainty. |
| `v2.repair` · driver | Orla/Galen repair terms inspected | Offer restitution without speaking for Orla. |
| `v3.recap` · clerk | Final account prepared | Separate verified facts and disputed details. |
| `v3.choice` · Mara | Three eligible terms displayed | Ask whose consent private settlement needs. |
| `v3.record` · clerk | Account/agreement committed | Read the exact scope of settlement. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.public_account` / `return.public_account` | Supported account filed; uncertain details remain uncertain. |
| `end.repair_agreement` / `return.repair_agreement` | Orla and Galen consent; callback reports actual repairs. |
| `end.clean_story` / `return.clean_story` | False account committed; Orla does not endorse it. |

**Scratch anchors:** Orla: “I know where the glass stopped. I didn't see where it started.” Galen: “I knew it needed work.” Rhea: “A clean road isn't a clean account.”

**Motif:** hazard clicks become a tap on the bumper planter; readable outlines and uncertainty labels carry the reconstruction.

LE03 offers an **optional $60 advance** for continuing clearance, paid once at chapter-one settlement only if accepted. Declining pays zero and leaves the full final arc amount due. LE08 pays its **$60 clearance advance at normal chapter-one completion**. Receipt variants require actual committed payment; final-payment captions deduct only the advance actually received. Early closure adds no payout and retains any committed advance. Speech never changes these transactions.

## LE09 — A Place at the Table

**Cast:** Esther Mott (`organizer`), proud of a staff banquet; Sabine Merrit (`widow`), wealthy unexpected guest with her own wishes; Arlo Cates (`contractor`), Gilt representative managing appearances. Avoid making Sabine merely a surprise accusation.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · organizer | Staff setup first observed | Discuss chairs and portions before status. |
| `v1.accept` · organizer | Banquet help accepted | Name who the table is for. |
| `v1.envelope` · organizer | Esther spends recorded amount; ownership unresolved | State her earned-wages claim as a claim. |
| `v1.rehearsal` · organizer | Rehearsal supper physically prepared | Enjoy the view usually seen while serving. |
| `v2.request` · widow | Sabine first arrives | Ask to sit; accept Esther's actual response. |
| `v2.account` · organizer | Wage discrepancy verified | Separate unpaid work from gratitude. |
| `v2.offer` · contractor | Private restitution proposed | Offer relief with a reputational condition. |
| `v3.recap` · organizer | Evening begins; finances already settled | Name those still willing to attend. |
| `v3.seat` · organizer + staff driver | Late worker physically arrives; seats not yet revised | Request affected guests' consent before moving places. |
| `v3.choice` · organizer | Esther independently welcomes/refuses Mara or Sabine | Ground welcome in wishes and conduct, never payment. |
| `v3.meal` · organizer + contractor | Actual serving/attendance verified; agreed receipt supplied | No new offer; empty places remain truthful. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.collective_settlement` / `return.collective_settlement` | Staff choose public wording; attendance respects dissent. |
| `end.private_restitution` / `return.private_restitution` | Private wages/envelope settled; no invented public victory. |
| `end.quiet_sponsorship` / `return.quiet_sponsorship` | Paid quiet accepted; empty seats reflect workers declining. |

**Scratch anchors:** Esther: “We usually eat standing up. Tonight, count the chairs.” Sabine: “I didn't come for the speeches.” Arlo: “I'd like us all to remember the evening kindly.”

**Motif:** cutlery stops and resumes; occupied, empty and voluntarily refused seats provide a visible counterpart.

## LE10 — A Monument to Nobody

**Cast:** Veda Hask (`sculptor`), pride turning into uncomfortable curiosity; Tavian Fen (`owner`), worker recognizing an altered tool; Grant Orsell (`patron`), fluent in public generosity. Artistic taste must not stand in for moral worth.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · sculptor | Oversize work first seen | Explain balance and a vulnerable joint. |
| `v1.accept` · sculptor | Transport work accepted | Describe clearances and the intended unveiling. |
| `v1.tool` · sculptor | Worn owner's mark inspected | Notice the mark beneath “texture.” |
| `v1.title` · patron | Commission terms presented | Talk about the city's image. |
| `v2.return` · sculptor | Inspection visit accepted | Recall actual transport damage/preservation. |
| `v2.provenance` · owner | Wrongful seizure verified | State loss without claiming every component. |
| `v2.smaller` · sculptor | Reduced-work option inspected | Think creatively rather than merely apologize. |
| `v2.purchase` · patron | Restitution proposal presented | Name the price and required credit. |
| `v3.recap` · sculptor | Final visit accepted | Describe the selected physical plan. |
| `v3.clearance` · sculptor | Load passes actual obstruction | Spatial correction; no moving exposition. |
| `v3.plaque` · patron | Replacement plaque offered after agreement | Seek public credit through changed wording. |
| `v3.uncover` · owner | Tools/work reach committed destination | Respond to possession, not spectacle alone. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.tools_returned` / `return.tools_returned` | Tools returned; smaller frame reflects surviving components. |
| `end.patron_commission` / `return.patron_commission` | Intact commission delivered; Tavian's loss remains acknowledged. |
| `end.restitution_monument` / `return.restitution_monument` | Compensation settles; provenance and attendance follow consent. |

**Scratch anchors:** Tavian: “I filed that handle to fit my hand.” Veda: “I thought that was wear. I didn't think whose.” Grant: “The plaque has already gone to print.”

**Motif:** loose metal rings during transport, then stops; tool silhouettes and secure-load indicators replace auditory reliance.

## LE11 — All Clear

**Cast:** Sabine Trask (`usher`), reassuring until procedure is abused; Nev Rowen (`electrician`), precise about actual equipment; Edgar Kest (`promoter`), collector speaking the language of responsibility. Treat Grand Palace staff as skilled participants in their reopening.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · usher | Rehearsal invitation first encountered | Make an ordinary safety request. |
| `v1.accept` · electrician | Rehearsal accepted; route available | Explain checks and stopping signals. |
| `v1.exit` · usher | Exterior participant actually reaches assembly | Confirm a person, not rendered headcount. |
| `v1.list` · promoter | Equipment inventory presented | Sound administrative rather than threatening. |
| `v2.return` · electrician + usher | Tags/exit reviewed; explicit 90-active-second intervention offered | Explain possible departure before acceptance; admit the signed ambiguity. |
| `v2.seizure` · usher | Accepted window crosses 60/30/10 seconds | Caption remaining time; a bare stop request changes nothing. |
| `v2.claim` · promoter + responder | Proof/dispatch changes, or agreed standstill commits | Distinguish requests, physical arrival and an agreed halt. |
| `v2.minimum` · electrician | Authorized case reaches held bay or van actually departs | Name retained/missing cases; reject dangerous retaliation. |
| `v3.recap` · usher | Release agreement and missing case IDs confirmed | Promise only surviving cases actually released. |
| `v3.cue` · electrician | Released cases physically retrieved; remaining kit demonstrated | Identify actual tools, not imagined complete recovery. |
| `v3.choice` · Mara | Clearance and recovery completeness displayed | Separate truthful certification from the collection claim. |
| `v3.clear` · usher | Actual route/headcount certification committed | “Clear” describes the path, not recovered ownership. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.public_reopening` / `return.public_reopening` | Correction/rehearsal commit; complete/partial/none recovery is stated accurately. |
| `end.negotiated_release` / `return.negotiated_release` | Surviving released cases returned; missing/destroyed IDs remain acknowledged. |
| `end.collection_contract` / `return.collection_contract` | Collection recorded; separate basic kit cannot imply recovered personal tools. |

**Scratch anchors:** Sabine: “We practice so nobody has to think frightened.” Nev: “That lamp is his. Those cases are mine.” Edgar: “You signed for a clear building. We're making it clear.”

**Motif:** “all clear” changes meaning; a steady drill lamp, checked names and genuinely clear pathways provide visual equivalents.

The existing `v2.claim` group needs distinct proof, dispatch-request, **12-active-second dispatch delay**, physical responder-arrival and agreed-standstill variants. Requests never halt time automatically; verified ownership or a responder-secured agreement must commit first. Menus, pause and required reading pause the departure clock; audio completion does not control it. Cancel obsolete countdown notices rather than replaying 60 seconds at ten remaining. Case-retrieval lines require the owner's recorded permission. Departure lines require the actual van and cargo to leave, not merely timer expiry. Every ending/return pair branches on saved `recoveryCompleteness` and custody; partial recovery never receives the complete-return line.

## LE12 — The Jackpot Nobody Wanted

**Cast:** Mavis Dorr (`host`), enjoyable table presence with calculated omissions; Claudia Rane (`debtor`), repairer measuring obligations against work; Felix Hume (`bookmaker`), retired bookmaker who knows why the house smiles. Do not moralize through either claimant.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · bookmaker | Another winner refuses the prize | Ask why Mavis never keeps it. |
| `v1.accept` · host | Player accepts disclosed game rules | Explain free tokens and separate prize consent. |
| `v1.round` · bookmaker | A real round resolves | React only to the actual result. |
| `v1.payout` · host + debtor | Prize inspected; custody not accepted | Separate offer, consent and missing repair credit. |
| `v2.return` · bookmaker | Arcade meeting accepted; claims known | Explain the three distinct accounts. |
| `v2.work` · debtor | Actual repair/work context observed | Show why the nominal sum misleads. |
| `v2.account` · bookmaker | Claim history corroborated | Separate legitimate balance, credit and duplicate charge. |
| `v2.round` · host | Authorized stake accepted; round two resolves | Celebrate play, never automatically transfer claims. |
| `v3.recap` · bookmaker | Mara takes house; authorized prize and face-up tokens commit | Read beneficiary and consequence; no concealed substitution. |
| `v3.round` · host + participant | Consenting participant plays the single third round or declines | Mara never chooses the opponent's move or acceptance. |
| `v3.choice` · Mara | Won-and-accepted right is owed; handover/breach action confirmed | Name recipient and promised right before commitment. |
| `v3.paper` · host | Offer honored/breached/remedied, unawarded or declined; book settles | Reflect actual status, never fabricate a fulfilled promise. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.fair_settlement` / `return.fair_settlement` | Accepted credits reconcile; accepted final offer honored/actually remedied. |
| `end.void_house_claims` / `return.void_house_claims` | Authorized rights released; accepted final promise fulfilled; remaining debt acknowledged. |
| `end.take_the_book` / `return.take_the_book` | Unresolved rights acquired; any breach retains specific refusal to play again. |

**Scratch anchors:** Mavis: “Congratulations. Read the prize before you take it.” Claudia: “Did you win my Tuesday, too?” Felix: “First time I've seen a jackpot look worried.”

**Motif:** table chips become paper claims; readable amounts, names and stamped dispositions carry every relevant fact.

The final participant is consenting Claudia or Felix. Guard replies by `participantPrizeResponse` and `offerStatus`; winning alone creates no transfer, while winning **and accepting** makes the promised right owed. An unawarded or declined prize creates no obligation or gratitude. If no authorized prize or willing participant exists, settle the scheduled third round as declined; never add a fourth round. Unremedied reneging blocks both fair/cancellation endings and cannot be hidden by a fresh upbeat line.

## LE13 — The Light on Salt Lane

**Cast:** Cora Fenwick (`keeper`), rescue-lamp custodian accustomed to being useful; Joss Fenwick (`child`), her adult child with a self-justifying theft scheme; Edwin Shaw (`contractor`), stranded worker whose confidence has run out. Kian responds to observed signals, not supernatural atmosphere.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · keeper | Lamp routine first encountered | Explain whom the light normally helps. |
| `v1.accept` · keeper | Lamp restoration accepted | Explain the safe land approach. |
| `v1.signal` · keeper | Correct visible signal confirmed | Match words to an actual lamp state. |
| `v1.arrival` · child | Joss arrives with marked load | Deflect an observable ownership irregularity. |
| `v2.return` · keeper | Return visit accepted | Recall Kian's actual lamp configuration. |
| `v2.pattern` · Kian | Misused signal pattern verified | Ask a precise, uncomfortable question. |
| `v2.admission` · child | Joss confronted with observed facts | Defend the theft without inventing necessity. |
| `v2.cost` · keeper | Cora's prior knowledge confronted | Admit complicity without abandoning family affection. |
| `v3.recap` · contractor | Final visit starts; Edwin available | State what reliable access means now. |
| `v3.rehearsal` · keeper | Revised land signal route demonstrated | Give short, explicit instructions. |
| `v3.choice` · Kian | Eligible arrangements displayed | Ask who can trust the light. |
| `v3.lantern` · keeper | Final signaling state committed | Allow a quiet practical ending. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.public_light` / `return.public_light` | Public light restored; actual equipment returned and report acknowledged. |
| `end.quiet_restitution` / `return.quiet_restitution` | Private returns committed; surviving Joss accepts maintenance duty. |
| `end.paid_silence` / `return.paid_silence` | Edwin recovered; missing public lamp reflects equipment left unreturned. |

**Scratch anchors:** Cora: “If they can see it, they know somebody's here.” Joss: “I borrowed the light. That's all.” Edwin: “That's a strange thing to borrow.”

**Motif:** a lamp shutter's click; illuminated shapes, explicit captions and readable route markers make signals fully visual.

## LE14 — Everybody Gets a Stop

**Cast:** Etta Brill (`driver`), adult coach driver masking anger with routine; Bram Coe (`passenger`), adult farebox thief rationalizing coercion; Yara Dent (`traveler`), determined to leave; Hollis Beck (`operator`), commercial operator defending the route's economics. Passengers retain separate choices.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · driver | Final route first encountered | Announce a real destination, without elegy. |
| `v1.accept` · traveler | Route assistance accepted | State where she wants to go. |
| `v1.fare` · passenger | Farebox theft admitted at safe stop | Own the coercion; do not call it consent. |
| `v1.stop` · driver | Safe bay reached after disclosure | Insist the door stays open. |
| `v2.return` · operator | Route discussion accepted | Explain the actual operating constraint. |
| `v2.coercion` · passenger | Farebox coercion verified | Explain motives without receiving absolution. |
| `v2.choice` · traveler | Her onward choice presented | Refuse to be recruited into someone else's cause. |
| `v2.routes` · driver | Alternative stop arrangements inspected | Discuss reachable destinations and consenting riders. |
| `v3.recap` · operator | Final trip accepted | Clarify which service has been agreed. |
| `v3.board` · driver | Consenting adults actually board | Count actual passengers; never demand unanimity. |
| `v3.destination` · traveler | Her selected stop becomes reachable | Respond to her own decision. |
| `v3.last-stop` · driver | Agreed route settles | Give the final ordinary announcement. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.limited_public_route` / `return.limited_public_route` | Reduced stops agreed; exclusions remain explicit. |
| `end.community_lifts` / `return.community_lifts` | Lift board agreed; only consenting volunteers appear. |
| `end.operator_contract` / `return.operator_contract` | Contract settles; callbacks distinguish honest versus fabricated support. |

**Scratch anchors:** Etta: “Last run. Same stops. You can be sad after boarding.” Yara: “I want a ride out, not a reason to stay.” Hollis: “A full argument isn't a full bus.”

**Motif:** door chime and destination board; visible door state, passenger counts and stop names replace auditory reliance.

## LE15 — The Orchard on the Back of a Truck

**Cast:** Marta Quill (`grower`), concealing debt and an overpromised sale; Dev Ravel (`arborist`), co-owner refusing to surrender his contribution; Odile Senn (`buyer`), legitimate purchaser expecting the actual bargain. Mature nursery trees are authored loads, not growing terrain.

| Cue suffix / speaker | Trigger and guard | Performance purpose |
| --- | --- | --- |
| `v1.notice` · arborist | Mature tree load first witnessed | Correct a strap before discussing price. |
| `v1.accept` · grower | Moving work accepted | Name the trees and stated destination. |
| `v1.root` · arborist | Root-ball inspection completed | Explain one visible handling constraint. |
| `v1.purchase` · buyer | Sale documents inspected | State a legitimate expectation plainly. |
| `v2.return` · grower | Return accepted; load condition known | Remember actual handling, including damage. |
| `v2.release` · arborist | Conflicting release documents inspected | Distinguish his work from his consent. |
| `v2.debt` · grower | Hidden debt corroborated | Admit responsibility without selling a sob story. |
| `v2.split` · buyer | Communal split proposal inspected | Negotiate a concrete reduction or replacement. |
| `v3.recap` · arborist | Final loading plan accepted | Identify agreed load destinations. |
| `v3.turn` · arborist | Truck reaches tight route segment | One useful clearance instruction. |
| `v3.choice` · Kian | Grove/split/contract terms displayed | Ask what each signature actually changes. |
| `v3.setdown` · grower | Final tree placement committed | Acknowledge surviving trees and obligations. |

| Ending / return cue pair | Required guard and callback |
| --- | --- |
| `end.grove_retained` / `return.grove_retained` | Two silhouettes remain; smaller settlement and delivered tree acknowledged. |
| `end.shared_roots` / `return.shared_roots` | Consented display committed; coda matches destinations and damage. |
| `end.whole_sale` / `return.whole_sale` | All delivered; Dev's consent or objection determines his response. |

**Scratch anchors:** Marta: “I can tell you which one leans toward the kitchen.” Dev: “Then tell me before we turn it.” Odile: “I bought trees. I didn't buy the story you told her.”

**Motif:** leaves brush a truck frame, then settle; canopy movement, load geometry and empty planting positions carry the payoff visually.

## Script handoff and later recording order

Approve scripts after physical interactions settle. Lock invitations, facts, choice costs, outcomes and recaps before optional conversation. Record one complete event first; its actual performance and asset sizes inform the remaining budget.

Each handoff includes approved script, role map, conditional cue manifest, outcome mapping, pickups and pronunciations. Later production adds actual provenance, selected takes, measured boundaries, filenames and integration status.

Review promises after departure, casualties, lost transport, damaged objects and changed branches. Facts remain clear without audio or obsolete queued lines. Neither a payout nor uplifting music authorizes NPC forgiveness. Leave the last return room to show the altered place.
