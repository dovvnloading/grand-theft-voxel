# 50 — Deadweight: industrial work and the Sallow ledger

**Rising Tides: Syndicate · Vesper Bay, October 1998 · Full mission spoilers**

Deadweight gives Mara a second working life around Brine Ship Repair, Vesper Freight Exchange, Quinn Scrapworks and Union Garage. An ordinary loading shift becomes steady maintenance work. A discrepancy in the receiving books brings in a better-paying middleman. The player knowingly takes his heroin job, finds the murdered checker who questioned the figures, gets a surviving witness out and decides what to do with a ledger that includes Mara's own payment.

The playable content is authored in [industrial-content.ts](../game/industrial-content.ts). That file is also the authoritative subtitle and recording catalogue. This document contains the complete performed script, including every stage pickup, completion, failure and gameplay reaction. All 112 cues are voiced; see [Voice recording and mastering](#voice-recording-and-mastering).

## Place in the game

The industrial ledger is a separate activity track for **Mara**. It uses the existing city, ordinary on-foot movement, vehicles for travel between sites, weapons, damage, police response and checkpoint storage. Kian sees the shared record but does not start Mara's industrial assignments. The opening campaign keeps its existing sequence and character fates.

**First Bell** is available when ordinary city work is available and Mara is free of an active assignment and pursuit. Open the industrial work page in the pause menu, mark an available job and go to its actual dispatch point on foot. A route is a navigation aid; signing on still happens in the world. The first board is on Brine's south apron at **(428, 67)**, beside Gantry 04's console. The character must be close enough to reach the board and have a clear line across the apron.

The story advances in order. Unmet prerequisites hide later mission titles from the normal work board. After **Taking the Strain**, two repeatable legal jobs remain available alongside the next story offer. The fourth story job openly identifies Rafe's consignment as heroin before the player accepts it; earning ordinary industrial pay does not require that assignment. Finishing the story keeps the legitimate shifts available in either ending.

Each job pays on completion. Story jobs pay their stated fee; repeatable work scales the pay with cargo condition. The ledger stores completed runs, best condition, the latest fee, total earnings and the final choice. The active assignment checkpoints at stage boundaries. A continued game reconstructs the current stage with the condition recorded when that stage began; it does not resume a load halfway through a fall. Completed rewards have persistent transaction identities.

## Four working places

| Site | Working use | Environmental direction |
| --- | --- | --- |
| **Brine Working Apron** | Gantry operation, service rounds, loading tickets, first crime handoff and Owen's murder scene | A real travel envelope, bolted supports, runway girders, end stops, ladder, controls, service cages, gas bottles, tools, grates and marked receiving areas. Salt, old paint, oily use marks and practical work lights keep the apron grounded. |
| **Bonded Freight Receiving** | Clock cards, duplicate manifests, record transfer and Leah's extraction | A staffed-looking dispatch booth, time clock, receiving markings, sealed-freight signage and clear approaches to the existing rail platform. Every paperwork objective has a reachable position. |
| **Quinn Reclamation Yard** | Collection notice, ambush and duplicate-ledger recovery | A hydraulic press with a bed, ram and cylinders; a work desk; serviceable open space for the fight. It remains Quinn's place: Sallow's collection crew has entered it, rather than replacing Quinn in the story. |
| **Union Service Lane** | Witness-statement handover, ledger delivery and final decision | A plausible receiving point for independent mechanics and workers. The final envelopes sit on opposite sides of the same accessible handover area, making the decision a deliberate physical interaction. |

World positions and new solid footprints are shared through [industrial-world.ts](../game/industrial-world.ts). The gantry sits inside the playable city, unlike the older distant harbor cranes. The active work apron is kept clear of decorative clutter and the existing road and rail approaches. Industrial art uses the game's existing voxel construction, materials, weather and lighting.

## Machinery and work

### Gantry 04

The crane is a travelling gantry with a visible bridge, trolley, hanging hook and physical cargo representation. Travel has acceleration and stopping lag. A damped pendulum reacts to changes in trolley speed, so reversing abruptly excites load swing. Different authored cargo masses affect that response. Controls operate the machinery while Mara remains at the console.

Use the ordinary **interact** control to take the console. With default keyboard bindings, **WASD** travels, **hold Q + W/S** raises or lowers the hook, **E** latches or releases a load, and **Space** leaves the controls. The same game actions are available through controller and touch; the active HUD shows the relevant action labels. Custom bindings remain game bindings, rather than a second unrelated key map.

A successful lift is a sequence the player performs: position the empty hook, lower it close to the cargo, latch while centered, raise the cargo, travel to receiving, allow the swing to settle, lower and release. The receiving area requires the load to be grounded in the correct place for a short settling interval. A moving trolley cannot release the load. Dropping from too high reduces condition; sufficient damage rejects the job. Clearance checks prevent the load's envelope from moving through buildings, vehicles and people. Leaving the controls holds the brake and leaves the unfinished assignment available.

This is a game simulation of load handling. It is tuned for readable, deliberate overhead play, with a bounded travel area and an explicit receiving target. The work is not completed by an invisible timer.

### Inspection, carrying and extraction

An inspection begins when the player uses its physical target and completes after the stated period standing beside it. Walking away, fighting, dodging or taking damage interrupts that observation. The maintenance work records observations and transfers parts to the fitter; dialogue does not imply that Mara has performed an unmodeled mechanical overhaul.

Hand-carried cases must actually travel from their source to their destination. Sprinting, attacking, dodging, taking a hit or getting into a vehicle drops the item where the player is. It can be recovered. Inter-site paperwork handovers use ordinary mission inventory and permit normal driving, so the player is not required to walk across the city carrying an office folder.

Leah's extraction is a short, physical escort across the freight apron after the attackers are defeated. She follows within earshot, waits if Mara pulls too far ahead and must reach the marked exit with Mara alongside. The script explicitly assigns onward transport to Mags's people. The subsequent journey to Union is the player's delivery of Leah's statement, not a simulated passenger trip.

## Tone, cast and continuity

All named participants are adults. The criminal operation is a small port subcontractor's business inside an existing larger city, and its violence grows out of ordinary work and money. The first three jobs allow characters to be competent and occasionally funny before anything terrible happens. Profanity is sparing and personal: Mags's anger at Owen being left with his clock card matters because she has spent the earlier shifts speaking plainly.

| Voice | Character and performance |
| --- | --- |
| **Mara Venn, 31** | Existing protagonist. Short, dry, exact. She understands work and tries to limit every obligation to a transaction. The paid heroin lift puts her own name in the evidence. No triumphant quips over Owen's body. |
| **Mags Rusk, 47** | Brine forewoman. Keeps the work safe enough to return to tomorrow. Practical yard-radio delivery, little wasted breath. She is angry at exploitation and still has a shift to staff. Her final disappointment is stated once, without a speech. |
| **Owen March, 36** | Freight checker. Proud of a correct count and tired of having it treated as insubordination. He has a daughter and a life outside the work sheet. His discovery creates a concrete reason for the murder. He is never resurrected in later missions. |
| **Leah Dacre, 29** | Relief tally clerk and direct witness. Specific because she is frightened. She chooses to give her statement and retains it in both endings. Her survival is a playable objective; the final bargain does not sell her agency. |
| **Rafe Sallow, 44** | Port middleman. Warm, commercial delivery; he describes crimes as arrangements because that makes them easier to live with. He admits what the drug load contains. He knows exactly which signature belongs to Mara. |
| **Collection crew** | Three short pickup lines distributed across adult attackers. Working voices under strain. No ethnic shorthand, monster voice or endless shouted insults. The different fights still use their own named gameplay actors. |

Owen's death is shown as a covered body, a clock card and a blood-marked industrial scene. The script gives enough detail to establish a beating and a staged clock-out. Existing **Full / Reduced / Off** blood settings govern the visual blood treatment. This scene is an investigation and an aftermath; there is no mission to mutilate a corpse or perform a torture sequence.

The new story does not alter the main campaign's established deaths, betrayals, evidence or alliances. It does not declare the city's criminal networks defeated. Releasing the ledger preserves Mara's own incriminating invoice. Selling it pays more and records that she accepted hush money, while Leah retains her independent testimony.

## Recording and editorial rules

- The stable `ind-…` cue ID is the asset key. Keep it when editing punctuation or replacing a take. Give an intentionally new line a new identity.
- Record each cue separately and dry. Yard-radio filtering, proximity and room tone belong in the mix, not in the recorded performance.
- Follow the per-line direction below. Briefings and conclusions have pauses between speakers; gameplay pickups must remain concise enough to fit their actual opportunity.
- Preserve the speaker and trigger independently from subtitle text. The voice system binds each file to its ID, never to the prose.
- Keep subtitles authoritative. A cue without a recording falls back to the authored text with ordinary text timing.
- Repeated machinery reactions should respect a cooldown. Missed or obsolete pickups should expire rather than narrate a problem that the player has already fixed.
- The stage/choice sections below include the complete authored performance. The separate cue register includes all failure and reaction lines, with no implied additional cutscenes.

## Voice recording and mastering

Every cue was recorded on 2026-12-05 (UTC) as a separate Eleven v4 Text to Speech generation: English, stability 50%, similarity 75%, with audio tags taken from each line's direction. The owner approved the new voices on 2026-12-04.

| Role | ElevenLabs voice |
| --- | --- |
| Mara Venn | Emma - Wry, Gritty Hero (`dmWfLQZJq7wNPv9WmtiM`), the campaign voice |
| Mags Rusk | Savvy - Warm, Grounded & Natural |
| Owen March | Declan Sage - Wise and Captivating |
| Leah Dacre | Chelsea - Conversational and Bright |
| Rafe Sallow | Marv |
| Collection crew | Jerry B. - Gruff and Gritty Commander (`TxWZERZ5Hc6h9dGxVmXa`) |

The unedited MP3 takes stay outside the repository. `scripts/master-deadweight.py SOURCE_DIR` rebuilds the game files from them:

- It trims the generator padding to 70 ms before and 240 ms after the performance.
- It applies a speaker-specific high-pass, light de-essing, low-mid and presence EQ, and 2.5:1 compression from a common working level.
- Mags's 47 "quiet yard radio" lines get a handheld-radio treatment: a 330–3300 Hz band, a mid push, soft saturation, a key-up click and a short squelch tail. Her four in-person lines, and every other speaker, stay dry.
- Dialogue is mastered to −18 LUFS. The collection crew, who speak mid-fight, are mastered to −17 LUFS. Every file has a −2 dBTP ceiling checked after encoding. Output is mono 48 kHz Opus at 64 kb/s.

The 112 decoded files measure −18.54 to −17.06 LUFS-I, with a highest true peak of −2.04 dBTP. In total they run 438 s and take 4.2 MB. [Recordings](../public/audio/industrial/dialogue) · [Mastered lengths](../game/industrial-voice-times.json)

In game, each `industrial_line` plays its take through the campaign dialogue player. The subtitle is held for the take's length, and caption timing waits for the take to decode. Starting a job loads that job's takes and the shared pickup barks, and releases the previous job's takes.

<!-- Canonical mission and cue register follows. Regenerate from industrial-content.ts when editorial text changes. -->

## Mission roster

The content contains **8 story assignments, 2 repeatable legal contracts, 33 stages and 112 recording cues**. The listed fees are the story fee or the maximum repeatable fee at full cargo condition.

| Job | Dispatch | Opens after | Fee | Main play |
| --- | --- | --- | ---: | --- |
| **First Bell** | brine | Ordinary free roam | $280 | inspect, crane, use |
| **Taking the Strain** | brine | First Bell | $360 | inspect, carry, crane, use |
| **Short Manifest** | freight | Taking the Strain | $320 | inspect, carry, use |
| **After the Whistle** | brine | Short Manifest | $780 | inspect, crane, carry, use |
| **Dead Weight** | brine | After the Whistle | $520 | inspect, fight, use |
| **A Witness on the Payroll** | freight | Dead Weight | $650 | use, fight, escort |
| **Pressure Test** | scrapworks | A Witness on the Payroll | $850 | inspect, fight, use |
| **Last Signature** | union | Pressure Test | $900 / $2,400 | inspect, choice |
| **Working the Hook** · repeatable | brine | Taking the Strain | $240 | crane, use |
| **Keep It Running** · repeatable | brine | Taking the Strain | $170 | inspect, carry, use |

The eight story fees total **$4,660** with the release ending or **$6,160** with the sale ending. Repeatable shifts add separate earnings. The larger final payoff is recorded as a sale of Owen’s ledger, rather than quietly giving the player both endings.

## 01 — First Bell

**Content ID:** `first-bell` · **Contact:** Mags Rusk · **Dispatch:** `brine`

An honest first shift at Brine: inspect the job sheet and rigging, then place two industrial loads with the travelling gantry.

##### Sign-on dialogue

**MAGS RUSK** · `ind-first-bell-briefing-01`  
*Dry, practical; working over a quiet yard radio.*  
“You the driver? Mags Rusk. Today you move steel. Nobody needs you to be clever.”

**MARA VENN** · `ind-first-bell-briefing-02`  
*Short and exact; no performed toughness.*  
“Good. Clever costs extra.”

**MAGS RUSK** · `ind-first-bell-briefing-03`  
*Dry, practical; working over a quiet yard radio.*  
“Read the ticket, check the sling rack, then take the gantry. Two loads. Leave the apron usable.”

### 1. Read the ticket and check the rigging

**Stage:** `sign-on` · **Action:** `inspect`

On foot, use the load ticket and sling inspection point. Stay beside each mark while the inspection completes.

- **Load ticket · pump skid and steel casing** · (446, 65)
- **Sling rack · inspection tags** · (451, 65)

##### After completing this stage

**MAGS RUSK** · `ind-first-bell-inspection-01`  
*Dry, practical; working over a quiet yard radio.*  
“Pump skid first. It is worth more than both our cars. Bring it down level.”

### 2. Land both loads inside their receiving marks

**Stage:** `first-lifts` · **Action:** `crane`

Use the yellow gantry console. Move the hook over each load, lower and attach it, lift clear, then ease it over the receiving mark. Let the swing settle before lowering and releasing.

| Load | Mass | Pickup | Receiving |
| --- | ---: | --- | --- |
| Bilge-pump skid · 1.4 t | 1.4 t | (431, 48) | (449, 56) |
| Machined steel casing · 1.8 t | 1.8 t | (431, 56) | (449, 48) |

##### On entering this stage

**MAGS RUSK** · `ind-first-bell-crane-01`  
*Dry, practical; working over a quiet yard radio.*  
“The load follows the hook. It does not stop just because you do. Small movements. Let it settle.”

##### After completing this stage

**MAGS RUSK** · `ind-first-bell-landed-01`  
*Dry, practical; working over a quiet yard radio.*  
“That is the last one. Leave the controls and sign the sheet.”

### 3. Sign off the shift

**Stage:** `time-sheet` · **Action:** `use`

Return to the Brine board on foot and collect the recorded shift pay.

- **First shift · close the work sheet** · (428, 67)

##### Assignment completion

**MAGS RUSK** · `ind-first-bell-completion-01`  
*Dry, practical; working over a quiet yard radio.*  
“Two loads down. Nothing broken. That is a working shift.”

**MARA VENN** · `ind-first-bell-completion-02`  
*Short and exact; no performed toughness.*  
“You sound surprised.”

**MAGS RUSK** · `ind-first-bell-completion-03`  
*Dry, practical; working over a quiet yard radio.*  
“I have employed people before. Your money is on the sheet.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-first-bell-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“We stop here. Put yourself back together before you come for another shift.”

## 02 — Taking the Strain

**Content ID:** `taking-the-strain` · **Contact:** Mags Rusk · **Dispatch:** `brine`

Follow a maintenance round, move a replacement seal kit by hand and land a heavier gearbox. Completing this job opens repeatable legitimate shifts.

##### Sign-on dialogue

**MAGS RUSK** · `ind-taking-the-strain-briefing-01`  
*Dry, practical; working over a quiet yard radio.*  
“Gearbox day. Before that, someone has to finish the maintenance sheet.”

**MARA VENN** · `ind-taking-the-strain-briefing-02`  
*Short and exact; no performed toughness.*  
“Someone being the new person.”

**MAGS RUSK** · `ind-taking-the-strain-briefing-03`  
*Dry, practical; working over a quiet yard radio.*  
“Someone who wants the gearbox to stay above the ground. Yes.”

### 1. Complete the three maintenance observations

**Stage:** `maintenance-round` · **Action:** `inspect`

Inspect the console, the service station and the shift log on foot. Each observation needs a few uninterrupted seconds beside its mark.

- **Gantry controls · service inspection** · (426, 66)
- **Service station · leak and wear report** · (451, 65)
- **Maintenance log · previous shift notes** · (446, 65)

##### After completing this stage

**MAGS RUSK** · `ind-taking-the-strain-maintenance-01`  
*Dry, practical; working over a quiet yard radio.*  
“Oil stains are old. That wet edge is new. I will have the fitter deal with it. Bring over the seal kit.”

### 2. Bring the seal kit to the service station

**Stage:** `seal-kit` · **Action:** `carry`

Pick up the marked case and walk it to the maintenance station. Sprinting, fighting or taking a hit drops it; use the case to recover it.

**Physical cargo:** Replacement seal kit, from (442, 63) to (451, 65).

##### After completing this stage

**MAGS RUSK** · `ind-taking-the-strain-kit-01`  
*Dry, practical; working over a quiet yard radio.*  
“Right kit, right job. Fitter has signed it back to service. Now the heavy one.”

### 3. Set the gearbox on its receiving pallet

**Stage:** `gearbox-lift` · **Action:** `crane`

Work the gantry from its console. Lift the gearbox clear and take the swing out before placing it fully inside the receiving mark.

| Load | Mass | Pickup | Receiving |
| --- | ---: | --- | --- |
| Tug reduction gearbox · 2.8 t | 2.8 t | (431, 48) | (449, 56) |

##### After completing this stage

**MAGS RUSK** · `ind-taking-the-strain-gearbox-01`  
*Dry, practical; working over a quiet yard radio.*  
“Good. Leave it there. Somebody else gets to crawl inside that thing.”

### 4. Close the maintenance sheet

**Stage:** `sign-off` · **Action:** `use`

Sign out at Brine. Regular crane shifts and maintenance rounds become available alongside the next story job.

- **Close maintenance sheet** · (428, 67)

##### Assignment completion

**MAGS RUSK** · `ind-taking-the-strain-completion-01`  
*Dry, practical; working over a quiet yard radio.*  
“I can give you regular work. Lift shifts and maintenance rounds. No favors attached.”

**MARA VENN** · `ind-taking-the-strain-completion-02`  
*Short and exact; no performed toughness.*  
“Put that last part in writing.”

**MAGS RUSK** · `ind-taking-the-strain-completion-03`  
*Dry, practical; working over a quiet yard radio.*  
“It is on the board. Read it whenever somebody offers you more.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-taking-the-strain-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“The work is stopped. Another attempt starts with the sheet, not with a suspended gearbox.”

## 03 — Short Manifest

**Content ID:** `short-manifest` · **Contact:** Owen March · **Dispatch:** `freight`

A freight checker needs an extra set of eyes on a missing load. Compare the receiving records and move his carbon copy to the dispatch handoff.

##### Sign-on dialogue

**OWEN MARCH** · `ind-short-manifest-briefing-01`  
*A tired checker who trusts a correct count.*  
“Mags said you can count without putting your hand out.”

**MARA VENN** · `ind-short-manifest-briefing-02`  
*Short and exact; no performed toughness.*  
“She has only known me two shifts.”

**OWEN MARCH** · `ind-short-manifest-briefing-03`  
*A tired checker who trusts a correct count.*  
“Then make this three. One box left Brine. Freight says two arrived.”

### 1. Compare the three receiving records

**Stage:** `compare-records` · **Action:** `inspect`

Read the clock card, the receiving slip and the dispatch docket. Every record is physically marked on the freight apron.

- **Clock card · Owen March** · (350, -344)
- **Receiving slip · disputed gross weight** · (356, -344)
- **Dispatch docket · duplicate signature** · (367, -345)

##### After completing this stage

**OWEN MARCH** · `ind-short-manifest-records-01`  
*A tired checker who trusts a correct count.*  
“Do not correct the old copy. I need it exactly as he left it.”

### 2. Move the carbon file to dispatch

**Stage:** `carbon-copy` · **Action:** `carry`

Pick up Owen’s file at the clock-card station and carry it across the apron. Walk; this is the only copy he can still account for.

**Physical cargo:** Owen’s carbon file, from (350, -344) to (367, -345).

##### After completing this stage

**OWEN MARCH** · `ind-short-manifest-copy-01`  
*A tired checker who trusts a correct count.*  
“I made a second copy for Leah. If they ask, you carried a folder. That is all you know.”

### 3. Finish Owen’s shift entry

**Stage:** `freight-payment` · **Action:** `use`

Return to the clock-card station and collect the agreed checking fee.

- **Owen’s shift entry** · (350, -344)

##### Assignment completion

**OWEN MARCH** · `ind-short-manifest-completion-01`  
*A tired checker who trusts a correct count.*  
“Same container. Same morning. Somebody got paid twice for something that did not arrive.”

**MARA VENN** · `ind-short-manifest-completion-02`  
*Short and exact; no performed toughness.*  
“Tell your supervisor.”

**OWEN MARCH** · `ind-short-manifest-completion-03`  
*Lower, embarrassed by what he has just admitted.*  
“His initials are on both copies.”

##### Failure / restart pickup

**OWEN MARCH** · `ind-short-manifest-failure-01`  
*A tired checker who trusts a correct count.*  
“I will hold the paperwork. Come back when you can finish it.”

## 04 — After the Whistle

**Content ID:** `after-the-whistle` · **Contact:** Rafe Sallow · **Dispatch:** `brine`

Rafe offers cash for an off-book heroin consignment. Taking this assignment means knowingly working for his operation; ordinary legal shifts remain available.

##### Sign-on dialogue

**RAFE SALLOW** · `ind-after-the-whistle-briefing-01`  
*Friendly middleman; the threat arrives without a change in volume.*  
“Mags pays you to finish a shift. I pay you to stay ten minutes longer.”

**MARA VENN** · `ind-after-the-whistle-briefing-02`  
*Short and exact; no performed toughness.*  
“What is in the cases?”

**RAFE SALLOW** · `ind-after-the-whistle-briefing-03`  
*Friendly middleman; the threat arrives without a change in volume.*  
“Heroin. There. Nobody can say I lied to the driver.”

**MARA VENN** · `ind-after-the-whistle-briefing-04`  
*Short and exact; no performed toughness.*  
“You are buying a lift. You are not buying me.”

**RAFE SALLOW** · `ind-after-the-whistle-briefing-05`  
*Friendly middleman; the threat arrives without a change in volume.*  
“Everybody starts with a sensible distinction.”

### 1. Read Rafe’s private lift ticket

**Stage:** `private-ticket` · **Action:** `inspect`

Read the off-book order at the manifest desk. The job is criminal; the normal crane and maintenance contracts remain separate.

- **Sallow’s off-book lift ticket** · (446, 65)

##### After completing this stage

**MARA VENN** · `ind-after-the-whistle-ticket-01`  
*Short and exact; no performed toughness.*  
“No company stamp. Plenty of signatures, though.”

### 2. Move Rafe’s two sealed consignments

**Stage:** `bonded-lifts` · **Action:** `crane`

Use the gantry to move both sealed cases into their marked receiving areas. The same mass, swing and cargo condition rules apply.

| Load | Mass | Pickup | Receiving |
| --- | ---: | --- | --- |
| Sealed contraband consignment A · 1.2 t | 1.2 t | (431, 48) | (449, 56) |
| Sealed contraband consignment B · 1.5 t | 1.5 t | (432, 56) | (449, 47) |

##### On entering this stage

**RAFE SALLOW** · `ind-after-the-whistle-lifts-01`  
*Friendly middleman; the threat arrives without a change in volume.*  
“Just like your day job. That is the part people find upsetting.”

##### After completing this stage

**MARA VENN** · `ind-after-the-whistle-landed-01`  
*Short and exact; no performed toughness.*  
“It looks different from down here.”

### 3. Carry the sealed receipt to the collection point

**Stage:** `sealed-receipt` · **Action:** `carry`

Leave the controls, take the receipt pouch and walk it to the marked service station. Rafe’s own crew takes over the freight.

**Physical cargo:** Sealed delivery receipt, from (446, 65) to (451, 65).

### 4. Collect the off-book payment

**Stage:** `cash-envelope` · **Action:** `use`

Meet Rafe at the Brine board and close the job. The industrial ledger records the completed criminal shipment.

- **Rafe’s cash envelope** · (428, 67)

##### Assignment completion

**RAFE SALLOW** · `ind-after-the-whistle-completion-01`  
*Friendly middleman; the threat arrives without a change in volume.*  
“Clean work. Your envelope is heavier than the last one.”

**MARA VENN** · `ind-after-the-whistle-completion-02`  
*Short and exact; no performed toughness.*  
“It would need to be.”

**RAFE SALLOW** · `ind-after-the-whistle-completion-03`  
*Friendly middleman; the threat arrives without a change in volume.*  
“Owen has been bothering people about invoices. Tell him to go home.”

##### Failure / restart pickup

**RAFE SALLOW** · `ind-after-the-whistle-failure-01`  
*Friendly middleman; the threat arrives without a change in volume.*  
“Work stopped. No receipt, no money. We can discuss another attempt when you are useful.”

## 05 — Dead Weight

**Content ID:** `dead-weight` · **Contact:** Mags Rusk · **Dispatch:** `brine`

Owen has been left under a work tarp. Read the murder scene, preserve his last records and survive the crew sent to take them.

##### Sign-on dialogue

**MAGS RUSK** · `ind-dead-weight-briefing-01`  
*No radio manner left; controlled shock.*  
“Come to the east apron. Leave the lifting gear alone.”

**MARA VENN** · `ind-dead-weight-briefing-02`  
*Short and exact; no performed toughness.*  
“Mags?”

**MAGS RUSK** · `ind-dead-weight-briefing-03`  
*Dry, practical; working over a quiet yard radio.*  
“It is Owen. Somebody put a work tarp over him like he was a broken motor.”

### 1. Identify the covered body

**Stage:** `owen` · **Action:** `inspect`

Approach the tarp on foot. Identify Owen without moving him; the marked clock card is beside the body.

- **Owen March · covered body and clock card** · (456, 50)

##### On entering this stage

**MARA VENN** · `ind-dead-weight-body-01`  
*Quiet recognition. No detective flourish.*  
“That is not a machinery accident.”

##### After completing this stage

**MAGS RUSK** · `ind-dead-weight-identified-01`  
*Flat, struggling to keep the facts in order.*  
“No. Somebody hit him until he stopped answering. Then they clocked him out.”

### 2. Recover Owen’s last records

**Stage:** `last-records` · **Action:** `inspect`

Read the torn docket near the tarp and the final dispatch entry at the desk. The body stays where it was found.

- **Torn docket · Sallow’s collection order** · (453, 53)
- **Final dispatch entry · Leah’s initials** · (446, 65)

##### After completing this stage

**MARA VENN** · `ind-dead-weight-records-01`  
*Short and exact; no performed toughness.*  
“They kept the cargo receipt. They missed the carbon underneath.”

### 3. Survive Sallow’s collection crew

**Stage:** `collection-crew` · **Action:** `fight`

Two men have come for the records. Defend yourself until both attackers are down; ordinary weapons, injury and police consequences still apply.

**Staged actors:** Sallow’s collector (bruiser); Sallow’s runner (quick).

##### On entering this stage

**COLLECTION CREW** · `ind-dead-weight-attack-01`  
*Close, immediate, more impatient than theatrical.*  
“Put the papers down. Walk away while you still can.”

**MARA VENN** · `ind-dead-weight-attack-02`  
*Short and exact; no performed toughness.*  
“You already left one person here. That is enough.”

##### After completing this stage

**MAGS RUSK** · `ind-dead-weight-clear-01`  
*Dry, practical; working over a quiet yard radio.*  
“I have called the yard medic. Get the records off this apron.”

### 4. Secure the records at the shift board

**Stage:** `secure-records` · **Action:** `use`

Bring the recovered records back to Mags and record Leah’s last known workplace.

- **Mags · preserve Owen’s records** · (428, 67)

##### Assignment completion

**MAGS RUSK** · `ind-dead-weight-completion-01`  
*Anger arrives after the first sentence; do not shout.*  
“He kept a photograph of his daughter inside the clock card. They left him his fucking clock card.”

**MARA VENN** · `ind-dead-weight-completion-02`  
*Short and exact; no performed toughness.*  
“Leah has his other copy.”

**MAGS RUSK** · `ind-dead-weight-completion-03`  
*Dry, practical; working over a quiet yard radio.*  
“Then find her before they do. I will stay with him.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-dead-weight-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“Get clear. We cannot lose somebody else on this apron.”

## 06 — A Witness on the Payroll

**Content ID:** `witness-payroll` · **Contact:** Leah Dacre · **Dispatch:** `freight`

Reach Owen’s surviving colleague, clear the collection crew and walk her out of the freight apron. Then take her statement to Union Garage.

##### Sign-on dialogue

**LEAH DACRE** · `ind-witness-payroll-briefing-01`  
*Careful, controlled; fear makes her specific.*  
“Do not say my name across the yard. They have my rota.”

**MARA VENN** · `ind-witness-payroll-briefing-02`  
*Short and exact; no performed toughness.*  
“Mags sent me.”

**LEAH DACRE** · `ind-witness-payroll-briefing-03`  
*Careful, controlled; fear makes her specific.*  
“Owen said the same thing about the last driver.”

### 1. Find Leah at the receiving point

**Stage:** `leah-contact` · **Action:** `use`

Reach Leah on foot at the freight handoff and hear what she saw.

- **Leah Dacre · receiving desk** · (367, -345)

**Staged actors:** Leah Dacre (local).

##### After completing this stage

**LEAH DACRE** · `ind-witness-payroll-testimony-01`  
*A direct witness account. Let the last detail come reluctantly.*  
“Sallow held his hands. The other one did the hitting. I remember that because I kept looking at the clock.”

**MARA VENN** · `ind-witness-payroll-testimony-02`  
*Short and exact; no performed toughness.*  
“Stay behind me. We are leaving.”

### 2. Clear the men blocking the exit

**Stage:** `freight-attackers` · **Action:** `fight`

Defend the receiving apron. Leah remains behind the desk while you deal with the two attackers.

**Staged actors:** Sallow’s yard man (bruiser); Sallow’s tally man (quick).

##### On entering this stage

**COLLECTION CREW** · `ind-witness-payroll-attack-01`  
*A bad excuse delivered as an order.*  
“She is staying for the next shift.”

**MARA VENN** · `ind-witness-payroll-attack-02`  
*Short and exact; no performed toughness.*  
“Then put me down as sick.”

### 3. Walk Leah to the safe freight exit

**Stage:** `leah-escape` · **Action:** `escort`

Stay on foot and within earshot. Leah follows you to the marked street exit and stops if you leave her behind. Mags’s people handle her onward transport.

**Escort:** Leah Dacre to Leah’s safe handover · freight exit at (350, -329).

**Staged actors:** Leah Dacre (local).

##### On entering this stage

**LEAH DACRE** · `ind-witness-payroll-walk-01`  
*Careful, controlled; fear makes her specific.*  
“I can walk. Just do not disappear around a corner.”

**MARA VENN** · `ind-witness-payroll-walk-02`  
*Short and exact; no performed toughness.*  
“I am right here.”

##### After completing this stage

**LEAH DACRE** · `ind-witness-payroll-safe-01`  
*Careful, controlled; fear makes her specific.*  
“Tell Mags I am not changing what I saw. Not for a new job. Not for anything.”

### 4. Take Leah’s statement to Union Garage

**Stage:** `statement-handover` · **Action:** `use`

Leah’s escape is complete. Travel to Union Garage by any ordinary route, get out and hand her written statement to Mags.

- **Union Garage · Leah’s written statement** · (200, -251)

##### After completing this stage

**MARA VENN** · `ind-witness-payroll-statement-01`  
*Short and exact; no performed toughness.*  
“She wrote it herself. Keep it with Owen’s copies.”

##### Assignment completion

**MAGS RUSK** · `ind-witness-payroll-completion-01`  
*Dry, practical; working over a quiet yard radio.*  
“Leah is with our people. She gets to decide when she speaks.”

**MARA VENN** · `ind-witness-payroll-completion-02`  
*Short and exact; no performed toughness.*  
“She already decided. That is her statement.”

**MAGS RUSK** · `ind-witness-payroll-completion-03`  
*Dry, practical; working over a quiet yard radio.*  
“Then we keep her alive long enough to give it again.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-witness-payroll-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“The route is not clear. We start the handover again when it is.”

## 07 — Pressure Test

**Content ID:** `pressure-test` · **Contact:** Mags Rusk · **Dispatch:** `scrapworks`

Sallow’s men are collecting the second ledger at Quinn’s reclamation yard. Break through them and recover the record of the payments.

##### Sign-on dialogue

**MAGS RUSK** · `ind-pressure-test-briefing-01`  
*Dry, practical; working over a quiet yard radio.*  
“Owen kept a second ledger at Quinn’s. Collection money, names, everything the office copy left out.”

**MARA VENN** · `ind-pressure-test-briefing-02`  
*Short and exact; no performed toughness.*  
“And Sallow knows.”

**MAGS RUSK** · `ind-pressure-test-briefing-03`  
*Dry, practical; working over a quiet yard radio.*  
“His men are there. Quinn’s people have cleared out. Get the book before they take it.”

### 1. Read the collection notice

**Stage:** `reclamation-gate` · **Action:** `inspect`

Inspect the notice at Quinn’s front gate. It identifies the ledger collection and the men waiting inside.

- **Quinn’s gate · collection notice** · (520, -171)

##### After completing this stage

**RAFE SALLOW** · `ind-pressure-test-notice-01`  
*Friendly middleman; the threat arrives without a change in volume.*  
“You had a good arrangement, Mara. You moved a box. You got paid.”

**MARA VENN** · `ind-pressure-test-notice-02`  
*Short and exact; no performed toughness.*  
“Owen did not get an arrangement.”

### 2. Break through the ledger crew

**Stage:** `ledger-crew` · **Action:** `fight`

Three attackers hold the open reclamation apron. Defend yourself and clear them before approaching the evidence desk.

**Staged actors:** Sallow’s press man (bruiser); Sallow’s bookkeeper (quick); Sallow’s gate man (bruiser).

##### On entering this stage

**COLLECTION CREW** · `ind-pressure-test-fight-01`  
*Breathless anger; no triumphant combat scream.*  
“You brought this to our gate. Finish it here.”

##### After completing this stage

**MARA VENN** · `ind-pressure-test-clear-01`  
*Short and exact; no performed toughness.*  
“The apron is clear. I am going for the book.”

### 3. Read and recover the duplicate ledger

**Stage:** `duplicate-ledger` · **Action:** `inspect`

Inspect the evidence desk. Owen’s duplicate links the illegal freight payments, Mara’s lift fee and the men who collected him.

- **Evidence desk · Owen’s duplicate ledger** · (520, -187)

##### After completing this stage

**MARA VENN** · `ind-pressure-test-ledger-01`  
*Short and exact; no performed toughness.*  
“Same names on the freight, the cash and the collection. They kept better books than we do.”

### 4. Bring the ledger to Union Garage

**Stage:** `ledger-delivery` · **Action:** `use`

Leave Quinn’s yard, travel to Union Garage and hand over the recovered ledger on foot.

- **Union Garage · recovered payment ledger** · (200, -251)

##### Assignment completion

**MARA VENN** · `ind-pressure-test-completion-01`  
*Short and exact; no performed toughness.*  
“The driver’s fee is in here. Mine.”

**MAGS RUSK** · `ind-pressure-test-completion-02`  
*Dry, practical; working over a quiet yard radio.*  
“You wanted the whole book.”

**MARA VENN** · `ind-pressure-test-completion-03`  
*Short and exact; no performed toughness.*  
“I did. Keep the page.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-pressure-test-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“Fall back. The yard is still theirs. We need you alive for another attempt.”

## 08 — Last Signature

**Content ID:** `last-signature` · **Contact:** Mags Rusk · **Dispatch:** `union`

Decide what happens to the ledger: authorize its release, including Mara’s paid drug lift, or sell the original to Sallow for a larger dirty payoff. Leah keeps her own testimony.

##### Sign-on dialogue

**MAGS RUSK** · `ind-last-signature-briefing-01`  
*Dry, practical; working over a quiet yard radio.*  
“The paper is ready. Your lift is in it. Nobody is cutting that page out.”

**MARA VENN** · `ind-last-signature-briefing-02`  
*Short and exact; no performed toughness.*  
“And the other envelope?”

**MAGS RUSK** · `ind-last-signature-briefing-03`  
*Dry, practical; working over a quiet yard radio.*  
“Sallow sent twenty-four hundred. He wants the original back.”

**MARA VENN** · `ind-last-signature-briefing-04`  
*Short and exact; no performed toughness.*  
“Leah is not part of this deal.”

**MAGS RUSK** · `ind-last-signature-briefing-05`  
*Dry, practical; working over a quiet yard radio.*  
“She never was. Her statement belongs to her. This signature belongs to you.”

### 1. Read the complete case file

**Stage:** `read-the-file` · **Action:** `inspect`

Read the file before choosing. It records the contraband shipment, Owen’s murder, Leah’s statement and Mara’s payment.

- **Case file · no pages removed** · (200, -251)

##### After completing this stage

**MARA VENN** · `ind-last-signature-file-01`  
*Short and exact; no performed toughness.*  
“I thought the first envelope bought ten minutes.”

**MAGS RUSK** · `ind-last-signature-file-02`  
*Dry, practical; working over a quiet yard radio.*  
“It did. Everything after that was interest.”

### 2. Choose what happens to the ledger

**Stage:** `signature` · **Action:** `choice`

Walk to one of the two marked envelopes and use it. RELEASE records Mara’s involvement and pays $900 from the worker fund. SELL returns the original to Sallow for $2,400. The decision is final for this shift.

#### RELEASE · authorize the complete file · $900

**Choice:** `release-ledger` · **Position:** (194, -250)

**Persisted result:** Released Owen’s complete ledger, including Mara’s contraband lift. Leah’s testimony remains her own. Worker fund paid $900.

##### Choice performance

**MARA VENN** · `ind-last-signature-release-01`  
*Short and exact; no performed toughness.*  
“Send it. My invoice stays in.”

**MAGS RUSK** · `ind-last-signature-release-02`  
*Dry, practical; working over a quiet yard radio.*  
“There will be questions.”

**MARA VENN** · `ind-last-signature-release-03`  
*Short and exact; no performed toughness.*  
“For once, they can ask the person who did it.”

#### SELL · return the original to Sallow · $2,400

**Choice:** `sell-ledger` · **Position:** (206, -250)

**Persisted result:** Sold Owen’s original ledger back to Sallow for $2,400. Leah kept her testimony; Mara accepted the hush money.

##### Choice performance

**RAFE SALLOW** · `ind-last-signature-sell-01`  
*Friendly middleman; the threat arrives without a change in volume.*  
“I knew we could stay professional.”

**MARA VENN** · `ind-last-signature-sell-02`  
*Short and exact; no performed toughness.*  
“You bought the paper. Nothing else.”

**MAGS RUSK** · `ind-last-signature-sell-03`  
*No sermon. Tired disappointment, stated once.*  
“You can still work here. We just will not mistake it for loyalty.”

##### Assignment completion

**MAGS RUSK** · `ind-last-signature-completion-01`  
*Dry, practical; working over a quiet yard radio.*  
“The next shift is still coming. There is work on the board when you want it.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-last-signature-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“Nothing signed. The decision waits until you come back.”

## Repeatable — Working the Hook

**Content ID:** `crane-shift` · **Contact:** Mags Rusk · **Dispatch:** `brine`

Repeatable legal work: land three ordinary industrial loads. Cargo condition affects the shift pay; the freight has no criminal connection.

##### Sign-on dialogue

**MAGS RUSK** · `ind-crane-shift-briefing-01`  
*Dry, practical; working over a quiet yard radio.*  
“Three ordinary loads. Printed ticket, proper pay. The city does still have those.”

### 1. Land the three shift loads

**Stage:** `routine-loads` · **Action:** `crane`

Work from the gantry console. Control the swing, place every load inside its receiving mark and release gently for the best condition payment.

| Load | Mass | Pickup | Receiving |
| --- | ---: | --- | --- |
| Rebuilt motor pallet · 1.7 t | 1.7 t | (431, 48) | (449, 56) |
| Flanged pipe fittings · 1.1 t | 1.1 t | (432, 56) | (448, 47) |
| Deck winch · 2.2 t | 2.2 t | (431, 48) | (448, 55) |

### 2. Close the crane shift

**Stage:** `routine-pay` · **Action:** `use`

Return to the Brine board and close the completed three-load ticket.

- **Crane shift · sign for pay** · (428, 67)

##### Assignment completion

**MAGS RUSK** · `ind-crane-shift-completion-01`  
*Dry, practical; working over a quiet yard radio.*  
“Freight down, sheet closed. There is another shift when you want one.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-crane-shift-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“That shift is stopped. Come back when you are ready to finish a whole one.”

## Repeatable — Keep It Running

**Content ID:** `maintenance-round` · **Contact:** Mags Rusk · **Dispatch:** `brine`

Repeatable legal work: inspect the working apron, bring the fitter a service case and finish the maintenance record.

##### Sign-on dialogue

**MAGS RUSK** · `ind-maintenance-round-briefing-01`  
*Dry, practical; working over a quiet yard radio.*  
“The glamorous round. Read the notes, check the service points, bring the case. Try not to become management.”

### 1. Inspect the three service points

**Stage:** `routine-inspections` · **Action:** `inspect`

Read the shift notes, inspect the controls and check the maintenance station. Stay beside each marked point until its observation is complete.

- **Previous shift · maintenance notes** · (446, 65)
- **Gantry controls · visual inspection** · (426, 66)
- **Service station · wear report** · (451, 65)

### 2. Bring the fitter the service case

**Stage:** `routine-service-case` · **Action:** `carry`

Carry the marked case from the manifest station to the fitter’s receiving mark. Walking keeps the case in hand.

**Physical cargo:** Fitter’s service case, from (446, 65) to (451, 65).

### 3. Sign the maintenance record

**Stage:** `routine-signoff` · **Action:** `use`

Close the completed service round at the Brine board.

- **Maintenance round · sign for pay** · (428, 67)

##### Assignment completion

**MAGS RUSK** · `ind-maintenance-round-completion-01`  
*Dry, practical; working over a quiet yard radio.*  
“Nothing exciting happened. On a maintenance sheet, that is a compliment.”

##### Failure / restart pickup

**MAGS RUSK** · `ind-maintenance-round-failure-01`  
*Dry, practical; working over a quiet yard radio.*  
“The round is unfinished. We will put it back on the board.”

## Gameplay reaction pickups

These are short, reusable reactions to the named machinery, cargo and escort events. They use the same subtitle catalogue and future asset-key convention as the story.

##### crane-attached

**MAGS RUSK** · `ind-pickup-crane-attached-01`  
*Dry, practical; working over a quiet yard radio.*  
“You have it. Lift clear before you travel.”

##### crane-settled

**MAGS RUSK** · `ind-pickup-crane-settled-01`  
*Dry, practical; working over a quiet yard radio.*  
“On the mark. That one is down.”

##### crane-sway

**MAGS RUSK** · `ind-pickup-crane-sway-01`  
*Dry, practical; working over a quiet yard radio.*  
“Too much swing. Ease off and give it time.”

##### crane-miss

**MAGS RUSK** · `ind-pickup-crane-miss-01`  
*Dry, practical; working over a quiet yard radio.*  
“That is outside the receiving mark. Pick it back up.”

##### crane-damaged

**MAGS RUSK** · `ind-pickup-crane-damaged-01`  
*Dry, practical; working over a quiet yard radio.*  
“I heard that. Check the condition before you move it again.”

##### crane-exit

**MAGS RUSK** · `ind-pickup-crane-exit-01`  
*Dry, practical; working over a quiet yard radio.*  
“Controls are yours when you come back. The job is still open.”

##### cargo-dropped

**MARA VENN** · `ind-pickup-cargo-dropped-01`  
*Short and exact; no performed toughness.*  
“Dropped it. Give me a second.”

##### witness-wait

**LEAH DACRE** · `ind-pickup-witness-wait-01`  
*Careful, controlled; fear makes her specific.*  
“Wait. I cannot see you.”

##### witness-hurt

**LEAH DACRE** · `ind-pickup-witness-hurt-01`  
*Pain cuts the breath; do not turn it into an action bark.*  
“I am hit. Do not leave me here.”

##### job-abandoned

**MAGS RUSK** · `ind-pickup-job-abandoned-01`  
*Dry, practical; working over a quiet yard radio.*  
“All right. I am closing that ticket. No completed shift, no shift pay.”

## Script delivery inventory

| Speaker | Cues |
| --- | ---: |
| MAGS RUSK | 51 |
| MARA VENN | 35 |
| OWEN MARCH | 7 |
| RAFE SALLOW | 9 |
| COLLECTION CREW | 3 |
| LEAH DACRE | 7 |

The source cue object retains `id`, `speaker`, `text`, `direction` and `trigger`. The mission definitions reference these IDs for sign-on, stage entry, stage completion, failure, result and choice delivery. Future VO work can add recorded assets without rewriting mission progression or substituting filenames for narrative logic.
