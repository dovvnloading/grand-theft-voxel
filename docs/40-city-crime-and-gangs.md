# 40 — The city takes its cut

**LOW WATER · Vesper Bay, October 1998 · City crime and gang encounter production plan**

This is the design and implementation contract for repeatable city crime. It extends the existing authored campaign, ten Night Work encounters, street memories, civilian reactions and wanted system. It does not replace those systems or turn the campaign's supporting cast into randomly generated casualties.

The intended feeling is that Mara has entered somebody else's unfinished argument. A collector already knows the shopkeeper; a passenger is worried about getting home; a runner is carrying money that belongs to somebody. Mara can help, exploit the moment, pay a price, be robbed, or keep walking. A serious incident should leave a short, comprehensible consequence. The city also needs enough quiet for the next disturbance to matter.

## 1. Scope and quality contract

The first implementation delivers a working, bounded incident director; six criminal crew profiles within the existing faction fiction; 48 authored event definitions organized into 12 encounter families; contextual selection and seeded variation; explicit warnings and contextual actions; physical participants; player victimization with counterplay; district and crew consequences; an encounter journal and map/HUD presentation; and save compatibility. The design catalog below preserves each situation's dramatic intent; the implementation notes identify the concrete verbs and distinguish further production goals.

Forty-eight is the authored content count. Variants change the participants, stakes, preparation, response and aftermath within a supported family. We do not call every random number a separate mission. A family shares a simulation verb, while each definition supplies a different situation, victim, setting, demand, dialogue and outcome. No definition should promise a vehicle chase, fire simulation, interactive building interior or full police arrest scene unless the runtime actually supplies it.

The premium quality target is visible causality, strong writing, readable silhouettes, good pacing, fair interruption rules and consistent persistence. Production goals beyond this slice include dedicated voice performances, bespoke criminal wardrobe assets, cinematic vehicle-entry animation, more involved vehicle pursuits, richer non-player combat choreography, animated props and radio callbacks. These are asset and feature goals, not claims about this pull request. The shipped section at the end of this document must be updated against the implemented behavior before release.

### Non-negotiable experience rules

- A player can identify a threat before a new incident takes their money or starts an attack.
- Witnessing a crime does not make Mara wanted. The player's own violence remains subject to the existing wanted rules.
- An encounter can be declined by leaving. A refusal is not a hidden mission failure.
- No random incident steals mission evidence, a mission vehicle, an equipped weapon, save progress or a required service.
- No procedural actor is a campaign principal. No event changes a canonical character's life or death.
- Gang identity belongs to explicit participants. A dock worker, venue employee, organizer, office worker or patrol officer is not hostile merely because of their workplace, clothing or district.
- Street incidents do not seize the interaction key from an active campaign scene, Night Work job, county activity, service menu or vehicle exit.
- After an incident ends, the state change and money movement are explained once. Reopening a menu or reloading a save cannot pay out a second reward.

## 2. The criminal ecology

The existing faction bible defines power through labor, nightlife, community, property and selective enforcement. This layer gives each organization a recognizable street-facing crew without rewriting its leaders. The Municipal Recovery Authority remains an institution whose wrongdoing appears through documents, contracts and witnesses. It is not a territorial gang and has no generic combatants.

| Crew ID | Crew and parent | Street presence | Interests and contradiction | Baseline behavior |
| --- | --- | --- | --- | --- |
| `hookline` | Hookline Collectors · Breakwater | Cream bands, dark green workwear, weathered coats | Collect dock debts and protect freight; workers recognize the same people who once paid a funeral bill. Their demands can harm the neighborhood they claim to defend. | Prefer a demand and a visible show of numbers. Back down from an unfavorable confrontation; do not shoot on sight. |
| `velvet-ledger` | Velvet Ledger · Glass Saints | Violet and black coats, neat shoes, club-side posture | Protect venue income, collect unofficial fees and trade discretion. Their dependence on workers and clients makes public embarrassment costly. | Approach politely, isolate the negotiation, threaten before escalating. Independent venue workers remain civilians. |
| `spur-dogs` | Spur Dogs · Switchyard fringe | Rust canvas, repaired work clothes, patched jackets | A breakaway theft and debt crew around the rail yards; explicitly separate from Reva's mutual-aid volunteers and legitimate mechanics. They justify taking tools as survival while depriving neighbors of work. | Quick runners and rough pressure; lower tolerance for sustained resistance. |
| `gilt-security` | Gilt Security · Crown Company subcontractors | Pale coats, muted gold accents, clean work shoes | Enforce property interests and suppress embarrassing street disputes. They want trouble to look like administration, but their presence exposes who benefits. Civilian Crown employees remain noncombatants. | Issue a formal demand, guard a site or intimidate a local. No blanket police authority. |
| `after-hours` | After-Hours Detail · Blue Room | Slate and navy plainclothes, understated municipal cues | A corrupt off-duty collection network. Ordinary police and honest dispatch remain independent. The crew's pressure never grants or removes universal wanted immunity. | Short coercive demands and witness intimidation. Reported trouble can interrupt them just as it can another crew. |
| `cutwater` | Cutwater · unaffiliated crews | Mixed worn jackets and ordinary street clothes | Opportunists, bag thieves, small-time cheats and short-lived partnerships. They do not share a single mastermind or ethnic identity. | Prefer distraction and flight to prolonged combat. A scammer can leave when challenged. |

Each profile includes a display name, faction label, short description, accent color, compatible districts and a distinctive set of barks. A label and silhouette carry identity; color is supplementary. Skin tones and body appearances vary independently from affiliation.

### Relations and local memory

Crew attention is a bounded measure of the crew's recent dealings with Mara, separate from the campaign's authored `breakwaterTrust`. The runtime stores this as `gangHeat`, from −100 to 100; higher values mean more hostile attention. Community goodwill records help given to residents independently from favor with a criminal crew. Helping a shopkeeper can improve community goodwill while angering the collector. Paying a demand is a survival choice, not a moral failure.

District pressure describes recent street disturbance. An incident that succeeds can raise pressure; interruption or a report can reduce it. Pressure decays toward a baseline and modifies selection within bounds. It never silently closes a district or destroys a provider. A high-pressure district has a different mix of encounters, not an unavoidable firefight at every corner.

Attention changes should be small enough that one mistaken interaction does not permanently sour the city. Narrative alliances and essential service access remain controlled by existing story flags. The atlas uses descriptive bands such as “Watching you” and “Holding a grudge,” not claims that a small change has toppled a faction. Preventing a crime raises the offending crew's attention by five; a payment reduces it by three; a clean departure adds one. Successful help for a local adds three goodwill, while harming a local costs eight. These values are bounded and do not unlock story missions.

## 3. Spatial and temporal rules

Use the existing six `CityDistrictId` values and public forecourts in `game/city-content.ts`. Twenty-nine venue-specific definitions carry optional `sites` lists of real landmark IDs and must remain within 95 metres of a compatible landmark; nineteen general street situations supply broad district fallback. This prevents ferry, club, market and memorial stories from appearing at unrelated ends of a district. Spawn positions must also be checked against world geometry and the foot navigation rules. A crime scene belongs on a traversable sidewalk or forecourt, with a usable route away. Do not spawn actors inside a building, water, an active vehicle footprint or a mission's protected space.

| District | Dominant situations | Counterpoint and ordinary life |
| --- | --- | --- |
| Breakwater | Wage theft, dock debts, ferry crowds, stolen work tools, competing collectors | Crew members know the workers; mutual help and practical solidarity remain visible. |
| Low Ward | Market theft, doorstep pressure, predatory collections, damaged shops, recovery requests | Residents organize, refuse, bargain and help one another. Poverty is not an enemy faction. |
| Switchyard | Missing tools, loading disputes, rail-side bags, workshop intimidation, illicit handoffs | Legitimate mechanics and workers are distinct from the Spur Dogs. |
| Municipal Core | Bus-stop theft, bogus fees, document disputes, witness pressure, Blue Room collectors | Honest workers and ordinary police can still respond. Bureaucrats are not spawned as armed mobs. |
| Crown Hill | Valet scams, pawned property, private bailiffs, displaced workers, intimidation hidden behind procedure | Wealth does not make every person hostile or every theft morally uncomplicated. |
| Blackglass | Club-line theft, venue fees, gambling disputes, frightened employees, late-night debt | Independent performers and venue staff have agency and are not interchangeable victims. |

1998 is binding: payphones, paper tickets, wage envelopes, cassettes, radios, CRT-era paperwork, car alarms and pagers. Do not introduce smartphones, app-based rides, drones, contactless cards or online-account theft.

The director reads the existing `climateAt` state: fog or rain slightly favors pocket/snatch theft, and storms favor aftermath encounters. None of the definitions falsely claims a mandatory night-only schedule. Rain-themed dialogue is conditional or uses wording that remains true without rain. Chapter progression does not yet supply a separate authored crime-table phase; active story flags protect missions without pretending that all six planned campaign acts have dedicated incident variants.

## 4. Director and randomness

### Selection pipeline

1. **Eligibility:** the player is alive, out of recovery, in a supported city district and outside protected story/activity states. Targeted theft also checks cash and the victim-protection timer. A victim event never manufactures money to steal.
2. **Budget:** refuse a new event when the active incident or actor budget is occupied. Narrative jobs keep priority. Quiet is a valid result.
3. **Site:** choose a nearby valid forecourt or sidewalk anchor with collision-safe positions and a clear approach. Prevent immediate visible pop-in beside the player.
4. **Definition:** weight compatible content by district, pressure, recent families, last-seen definitions and player context. Use a no-repeat history so the largest table does not become four repeatedly selected entries.
5. **Variant:** select only supported variations: crew, cast count within budget, introductory line, cash amount within caps, warning time, resistance/flight response and aftermath wording. Selection is deterministic from the incident seed.
6. **Telegraph:** instantiate the participants and show the scene before an interaction or harmful consequence becomes available.
7. **Resolve:** derive the outcome from visible player action and actor state. Apply bounded money and reputation changes exactly once, record a journal entry, release actors and start the cooldown.

Store the random generator state separately from unrelated traffic and cosmetic randomness. Opening a UI panel must not advance the crime generator. Save and restore its seed, serial, selection history, cooldowns and persistent consequences. The sequence can then be investigated from a stable seed without making normal play predictable.

### Starting tuning budget

These are initial implementation targets, to be adjusted through the existing manual gameplay review rather than advertised as measured results:

| Budget | Starting target | Purpose |
| --- | --- | --- |
| Active incidents | At most two; only one can target Mara | Allow a nearby background situation while keeping personal threats exclusive. |
| Incident actors | At most eight across both scenes; normally two to four per scene | Keep the overhead scene readable and cap AI work. |
| Director evaluation | Approximately once per second while eligible | Avoid scanning content and geometry every frame. |
| First opportunity | At least 45 seconds of exploration; targeted events have a separate 150-second initial grace | Let the player enter the world and read the HUD. |
| Ordinary encounter spacing | A 22–42-second selection cooldown after a spawn and at least 18 seconds after settlement, plus travel/site eligibility | Variety needs breathing room; a cooldown ending is not a guaranteed spawn. |
| Targeted victim protection | At least four minutes after any player-targeted loss or threat resolution | Prevent repeated punishment and cash farming loops. |
| Repeat suppression | Recent 8 definitions excluded or strongly suppressed; family penalty across recent 3 | Encourage changes in both narrative and mechanical pattern. |
| Warning before escalation | A 5–8-second warning; direct muggers wait an additional nine active seconds before attacking an uninvolved target | The player needs time to read, move, refuse or respond. |
| Passive despawn | Distance and expiry based, never a permanent penalty for a distant unseen incident | Keep offscreen simulation bounded. |
| Cash demand/loss | At most 15% of current cash and $180, always leaving at least $50; targeting requires a player on foot with at least 60 health; each eligible definition has at most a 20% personal-target roll | A victim event creates a story, not a soft lock. |
| Reward | No generic crime cash bounty; securing Mara's property prevents a loss and helping locals affects goodwill | Preserve authored jobs and avoid farming spawned offenders. |
| Journal | Latest 24 incidents plus bounded aggregate totals | Keep persistence and UI manageable. |
| Placement | Roughly 28–90 metres away, outside the visible approach when possible; a 24-metre protected radius around home, services and story interaction pads | Make a scene discoverable without spawning an aggressor inside another interaction. |
| Reports | An 8–14-second dispatch delay followed by a visible responder | Reporting is a paced alternative with a scene consequence, not instant damage. |

An authored count of 48 supports repeated sessions. A supported combination space can be large, but all combinations must remain coherent: a polite club collector cannot be randomly assigned an unrelated freight script, an aftermath scene cannot start with a live hostage, and a theft cannot spawn without an object or money stake. Report the number of authored definitions separately from the number of possible combinations.

## 5. Encounter lifecycle and player agency

The shared lifecycle is **approach → warning → active → fleeing/dropped/resolved → cleanup**. A fleeing thief and a confrontation use different active behavior. A scam requires explicit acceptance; a warning can be escaped; a bystander report takes visible action; an investigation requires reaching its evidence. Duration, distance, incapacitation and story takeover all have explicit cleanup paths.

### Victimization contract

Mara can be targeted by a pocket thief, bag runner, mugger or coercive collector. Only player cash is eligible in this slice. If the fiction involves a bag, the stolen stake is discretionary street money, not her mission satchel. The demand or suspicious approach is visible and captioned. A cash transfer occurs only at a supported, readable point in the encounter; it cannot occur simply because a random roll selected a crime three streets away.

The player can leave before commitment, keep distance, challenge the aggressor, pay a capped personal demand, or use the existing combat system. A bystander can report a witnessed incident from a safe distance. A fleeing thief places a specific amount **at risk**; it is not debited while the chase is unresolved. Securing the dropped property prevents that loss and records property secured, without adding cash. If the thief escapes, the result debits the final capped amount once and explains the actual loss. Empty wallets, protected cash and already-down players are ineligible.

A random event must not kill Mara with a scripted cash-choice result. Any physical damage uses the combat system, including existing armor, hit reactions, cooldowns and recovery. Attacks require warning and a reachable/visible target. Cover and departure matter. No attacks through walls and no teleporting pursuer.

### Useful responses

| Response | Visible behavior | Consequence |
| --- | --- | --- |
| Leave | Walk or drive beyond the scene's involvement range | No failure banner; targeted threats cannot follow forever. |
| Intervene | Approach the threatened person or confront an explicitly identified offender | A family-specific demand, challenge, escort or recovery stage begins. |
| Pay | Use the nearby interaction prompt for a personal demand or explicit dubious offer, with its actual capped amount displayed | Resolve that demand once; avoid combat; record actual amount. Paying on a local's behalf is a future choice, not a current action. |
| Refuse / challenge | Reject the demand or expose a contradiction | The offender may retreat, flee with recoverable cash or visibly escalate according to the family. |
| Report | As a bystander on foot, use the available action 5–27 metres from a reachable witnessed scene | A delayed, visible patrol responder approaches and offenders disperse. This is a scene interruption, not a custody/arrest simulation. |
| Recover / return | Reach the thief, dropped stake, victim or evidence point | Return the tracked amount or resolve the specified recovery; award only the actual authored reward. |
| Exploit | Reserved for a future explicit keep/return choice | The current implementation returns local property and does not offer looting or a cash reward for attacking unrelated civilians. |
| Fight | Existing movement, targeting and combat | Existing consequences apply; downed actors cannot keep attacking or collecting money. |

The UI offers only the current family's contextual interaction. There is no separate multiple-choice conversation menu in this slice. The generic challenge action must not falsely promise to unlock a real building or take command of the police. Vehicle incidents do use an actual eligible parked vehicle and the existing vehicle-entry controls.

## 6. Authored encounter catalog

Each definition has a stable lowercase-hyphen ID, a title, family, eligible districts, compatible crew, scene setup, warning, actionable objective, actor roles, stakes, outcome variants and cooldown weight. The following are the 48 planned authored definitions. Titles and barks can be refined during implementation; IDs should remain stable once saves can reference them.

### A. Pocket theft — approach, notice, recover

The offender attempts to close distance; their readable approach and warning precede a capped cash loss. A detected or interrupted thief can flee. Catch the runner with the interaction action, then secure the dropped property with the same action to prevent the tracked loss. Leaving before contact prevents theft.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `ferry-crush` · Ferry Crush | Breakwater; Cutwater thief and a ferry commuter | A stranger uses the boarding crowd to edge toward Mara's coat. | Keep clear, confront or recover. The commuter identifies the runner rather than becoming a combatant. |
| `market-elbow` · Market Elbow | Low Ward; market customer and opportunist | A practiced collision is followed by a hand near the wage pocket. | Break contact or stop the handoff. Successful recovery leaves a relieved stallholder's comment. |
| `last-bus` · Last Bus | Municipal Core; stranded passenger and thief | Somebody offers to “help” with dropped change while reaching for a wallet. | Refuse the distraction or secure the threatened property. A missed bus remains flavor, not a forced transport mission. |
| `velvet-rope` · Velvet Rope | Blackglass; club queue and discreet pickpocket | An apparently friendly queue-mate keeps invading Mara's space. | Step away, call them out or pursue. Venue staff are witnesses, not gang members by default. |

### B. Snatch theft — interruption and pursuit on foot

An offender visibly has a small discretionary cash stake or has just taken it from a local. The player can intercept within range, challenge or return the recovered stake. No imaginary vehicle chase is implied.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `pay-envelope` · Pay Envelope | Breakwater; loader and Hookline runner | A week's envelope is being carried away after an argument about a debt. | Intercept and return the worker's property; goodwill improves while crew attention rises. A keep-the-money branch is future work. |
| `record-bag` · Record Bag | Blackglass; record-shop worker and Cutwater runner | The runner has grabbed the night's small takings with a bag of sleeves. | Catch and return. The victim cares about a specific unpaid shift, not a generic “thanks.” |
| `courier-satchel` · Courier Satchel | Municipal Core; temporary courier and Gilt runner | The courier's expense envelope has disappeared with a stack of irrelevant copies. | Return expenses; no main-plot evidence is created or lost. |
| `pawn-ticket` · Pawn Ticket | Crown Hill; displaced resident and opportunist | A petty thief has taken the cash set aside for a pawn redemption. | Recover it before the runner leaves. The property itself remains outside the simulation. |

### C. Street robbery — demands aimed at Mara

The aggressor faces Mara and states a specific demand. The timer belongs to the warning, not an invisible damage countdown. Pay, refuse, depart or use existing combat. A paid amount is capped and recorded.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `pier-toll` · Pier Toll | Breakwater; Hookline collector | The collector invents a fee for using a public pier. | Pay a small demand, challenge the claim or leave. The city route never becomes physically impassable. |
| `wrong-turn` · Wrong Turn | Low Ward / Switchyard; street robber | A stranger tries to make an ordinary side street feel private. | Read the warning and leave, resist or pay. No instant ambush damage. |
| `last-fare` · Last Fare | Municipal Core / Blackglass; supposed stranded rider | A plea for fare money turns into a coercive demand when Mara stops. | Recognize the change, decline and leave, or pay for peace. No forced passenger boarding. |
| `pocket-tax` · Pocket Tax | Municipal Core; After-Hours collector | A plainclothes fixer calls a private demand a municipal charge. | Leave, comply or resist without receiving automatic wanted status merely for witnessing corruption. A bystander can report the scene. |

### D. Extortion — a local under pressure

The scene centers on a local and a pair of explicit collectors. Mara can challenge the demand, report or leave. Personal demands can be paid through the nearby prompt; paying on a local's behalf remains a future extension. The local's business is not permanently disabled by a missed ambient event.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `shutter-money` · Shutter Money | Low Ward; shopkeeper and Hookline collector | Today's payment is demanded before the shopkeeper can finish closing. | Interrupt, report or walk on. A temporary pressure change records the outcome. |
| `stall-rental` · Stall Rental | Low Ward; market vendor and Cutwater impostor | A stranger claims to own the pavement under a stall. | Challenge the false authority or report; the market itself remains accessible. |
| `loading-fee` · Loading Fee | Switchyard; loader and Spur Dogs | A worker is being charged to cross their own loading court. | Protect the worker's route or report. No blockade closes every road. |
| `broken-window` · Broken Window | Blackglass; venue cleaner and Velvet Ledger | A collector calls damage a service that needs renewing. | Break the immediate pressure, report or leave. No unimplemented destructible window is promised. |

### E. Property and vehicle crime — stop the street theft

This slice models an offender approaching a real eligible ordinary parked vehicle, reaching its door and driving it away along the existing street route system. The owner remains a local actor. The player can interrupt the approach, report or use existing vehicle controls to recover the vehicle; destroying it is recorded as a loss for the owner. The selection excludes occupied cars, mission/contract cars, the checkpoint vehicle and the stored garage vehicle. A dedicated door-entry cinematic and longer pursuit objectives remain production goals.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `alarm-in-the-rain` · The Car Alarm | Crown Hill / Blackglass; owner and opportunist | An owner catches somebody moving toward a parked car. | Interrupt the thief, recover the vehicle or report. Rain is optional dressing, not a required claim. |
| `borrowed-plates` · Borrowed Plates | Switchyard; mechanic and Spur Dogs runner | A thief claims a friend authorized them to move a car from the lot. | Stop the theft or report; the actual vehicle registration system is unchanged. |
| `tool-van` · Working Wheels | Breakwater / Switchyard; repair worker and collector | A collector claims an ordinary work vehicle as security for somebody else's debt. | Stop the vehicle theft or report; the existing parked vehicle may be a car or van. |
| `lot-attendant` · Lot Attendant | Crown Hill / Municipal Core; fake attendant and driver | A private collection crew claims a vehicle over an invented release fee. | Interrupt the theft or report. No mission, occupied or stored garage car is impounded. |

### F. Threatened locals — create a route out

Mara approaches the local and accepts a short on-foot escort using the interaction action. The local walks to a validated escape point while Mara stays within 13 metres. Two pursuers threaten the resident or turn toward Mara after intervention. Reaching the safe point resolves the scene; a downed local cannot be counted as rescued. This is a short physical departure, not another cross-city mission.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `worker-walkout` · Worker Walkout | Blackglass; venue worker and Velvet Ledger | A worker is being told that leaving a shift creates a debt. | Help them disengage; the worker is an adult with a clear decision of their own. |
| `witness-at-phone` · Witness at the Phone | Municipal Core; local witness and After-Hours | A person trying to call a friend is pressured to hang up. | Keep the pressure off or report. The witness is not a new campaign-critical source. |
| `debt-runner` · Debt Runner | Low Ward / Breakwater; debtor and Hookline | A debtor has paid once and is being followed for another installment. | Help the resident leave or report. No debt-clearing campaign unlock. |
| `locked-gate` · The Gate Argument | Switchyard; shift worker and Gilt guard | A worker at an open service entrance is being intimidated over access. | Clear the confrontation. The title does not promise a moving gate unless the final implementation supplies one. |

### G. Corruption and evidence — noncanonical local records

These incidents concern local receipts and testimony, with a visible recovery parcel and an explicit secure-or-report action. A collector tries to remove the papers after the warning. They do not generate the campaign's flood evidence or reveal knowledge Mara has not earned. Keeping or selling the documents is a future branch.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `carbon-in-gutter` · Carbon in the Gutter | Municipal Core; clerk and Gilt fixer | Duplicate fee receipts have scattered during an intimidation attempt. | Help preserve the local record or let the fixer recover it. |
| `envelope-drop` · Envelope Drop | Crown Hill; office courier and After-Hours intermediary | A discreet handoff becomes a loud dispute over who was paid. | Report or resolve the disturbance; Mara does not magically learn the contents of sealed evidence. |
| `paid-silence` · Paid Silence | Blackglass; worker and Velvet Ledger | The worker is offered a small amount to withdraw a complaint. | Secure the worker's record or report the pressure. Taking the compromised offer is future work. |
| `private-bailiff` · Private Bailiff | Low Ward / Crown Hill; resident and Gilt agent | A collection agent uses intimidating paperwork to demand an immediate fee. | Secure the resident's copy or report; this is fictional gameplay, not a real legal procedure. |

### H. Criminal deals and disputes — decide whether to get involved

Culpable adults argue over a small exchange, then can fight and break off. The player can interrupt, report or leave. These scenes do not award a loot stake. Dialogue does not teach real criminal methods; it establishes character and the immediate dramatic problem.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `short-weight` · Short Weight | Switchyard / Blackglass; buyer and dealer | One party claims the cash and goods do not match. | Defuse the street dispute or let it dissolve. Goods are generic props, with no preparation or distribution minigame. |
| `counterfeit-pass` · Counterfeit Pass | Blackglass; promoter and ticket seller | Two adults discover that the same access pass was sold twice. | Expose the seller or decline involvement; the main venue access flags are untouched. |
| `bad-collection` · Bad Collection | Breakwater; collector and former partner | Each person claims the other already took the payment. | Challenge the group, report or leave. No arbitrary “correct” answer concealed in RNG. |
| `broken-deal` · Broken Deal | Switchyard; Spur Dogs pair | An agreed cut has become a demand for everything. | Challenge the aggressor, help the threatened partner or keep moving. |

### I. Crew confrontation — sparse, readable faction pressure

Two explicitly criminal groups face off in a visible standoff, then fight each other using explicit opposing sides. Each clash has four actors, with two sidearms at the highest danger level; shots use the existing trace and damage paths. Their enemies are the opposing crew until Mara intervenes. Intervention, departure and police interruption are valid outcomes. Crew pairings come from the definition's authored gang list; the scene never substitutes an unrelated faction.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `dock-line` · Dock Line | Breakwater; Hookline versus Gilt | Contractors challenge a crew's claim to a working entrance. | Break the immediate confrontation, report or leave. No automatic switch of dock ownership. |
| `scrap-boundary` · Scrap Boundary | Switchyard; Spur Dogs versus Hookline | Two crews argue over a marked pile and a missing payment. | Interrupt, report or avoid the dispute. No alliance-selection menu is implied; community goodwill remains separate. |
| `saints-back-door` · Saint's Back Door | Blackglass; Velvet Ledger versus After-Hours | Two collectors have arrived at the same service door. | Expose the double charge, report or step aside. Venue workers are not enemy reinforcements. |
| `crown-survey` · Crown Survey | Low Ward / Crown Hill; Gilt versus Cutwater | A private intimidation crew and local opportunists compete to claim a forecourt. | Intervene without a permanent territorial conquest or main-plot change. |

### J. Damage and sabotage — interrupt pressure, support recovery

The current slice represents the threat and aftermath through participants, props where supported and text, with real damage to an eligible ordinary parked vehicle when one belongs to the scene. It must not claim permanent building-mesh destruction, real fires or a repair minigame. Crime consequences are bounded local disturbance and goodwill.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `cut-sign` · Cut Sign | Blackglass; cleaner and Velvet Ledger | Somebody has damaged the venue's sign after a refused payment. | Stop the intimidator or help the cleaner's immediate loss. |
| `ruined-stall` · Ruined Stall | Low Ward; vendor and Cutwater offender | A vendor is threatened with damage to the property outside their stall. | Intervene or report. The vendor talks about lost stock rather than rewarding spectacle. |
| `shop-shutter` · Shop Shutter | Switchyard; mechanic and Spur Dogs | Damage to a shutter is presented as a preview of tomorrow's trouble. | Interrupt the threat; the garage's real service remains available. |
| `memorial-paint` · Memorial Paint | Low Ward; resident and unaffiliated vandal | A resident confronts someone defacing a public surface near the memorial. | Support the resident or report. Names, campaign memorial flags and actual memorial art are protected. |

### K. Confidence games — voluntary risk with readable tells

A scam requires a clear offer and explicit player acceptance before cash moves. Do not steal money for merely approaching, reading the prompt or opening the journal. The player can expose the scheme, leave or take the stated risk.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `fake-charity` · The Collection Tin | Municipal Core / Low Ward; false fundraiser | A collector invokes the flood but refuses a simple receipt. | Decline, challenge or knowingly donate a displayed small amount. |
| `rigged-table` · Rigged Table | Blackglass; street gambler and partner | The supposedly neutral winner keeps steering Mara toward a wager. | Challenge the setup or accept the displayed stake. No fabricated skill guarantee. |
| `bogus-ticket` · Bogus Ticket | Crown Hill / Municipal Core; fake fee collector | A paper ticket demands an immediate “cash settlement.” | Refuse or report. It does not alter the vehicle ticket system. |
| `false-valet` · False Valet | Blackglass / Crown Hill; impostor attendant | A stranger asks for an advance fee without a working claim desk. | Challenge, leave or pay the explicit fee. Car ownership and keys are not transferred. |

### L. Aftermath — quiet scenes with consequences

These are deliberately lower-intensity assistance, listening and report interactions. They prevent the random pool from being exclusively combat. A small act of help or an informed report is enough; the current interaction immediately secures the scene rather than beginning a separate escort or looting choice.

| ID / title | Place and people | Immediate situation | Distinctive choice and aftermath |
| --- | --- | --- | --- |
| `empty-till` · Empty Till | Low Ward / Breakwater; shop worker | The offender has gone; the worker is deciding how to finish the shift. | Offer bounded assistance or record/report the loss. No enemy needs to spawn. |
| `abandoned-bag` · Abandoned Bag | Municipal Core / Switchyard; nearby claimant | A bag is left after a dispute and the claimant needs a moment of help. | Assist the claimant; do not create unidentified main-plot evidence or a cash award. |
| `shaken-driver` · Shaken Driver | Crown Hill / Breakwater; vehicle owner | An owner is shaken by a confrontation near their car. | Help or report. Vehicle mechanics remain unchanged unless a real repair action is provided. |
| `late-witness` · Late Witness | Blackglass / Municipal Core; bystander | Someone wants to explain what happened after the crowd moved on. | Listen and report; a small local pressure/goodwill change acknowledges the choice. |

## 7. Variation without incoherence

Each encounter should vary across several independent but constrained dimensions:

- **Offender response:** bluster and retreat, guarded refusal, short flight, or combat escalation supported by that family. Do not assign combat to a harmless aftermath witness.
- **Cast:** one principal offender and one local by default; a lookout or second collector only where the family benefits and the actor budget permits.
- **Demand:** a seeded amount from an authored range, further clamped to affordability and the player protection rules.
- **Introduction:** two or more situation-specific lines, with a coherent warning and response. Barks distinguish threat, fear, anger and relief.
- **Local consequence:** pressure and goodwill changes tied to the actual resolution, with crew standing only when affiliation is relevant.
- **Aftermath:** a short result line that names who benefited, who lost money and whether the crew withdrew. It must agree with the simulation.

Do not roll the entire outcome at spawn. The player's approach, departure, actions, distance, protection and combat results decide the incident. Randomness chooses a situation and a disposition, not an unavoidable punishment.

## 8. Presentation and input

The main view should present an optional nearby disturbance with a legible title, crew label and stage. A targeted warning has stronger emphasis and a visible countdown only when a deadline is actually running. Distinguish “approach to see what is happening” from “you are being threatened.” Money and health consequences must not hide in a scrolling journal.

The city map can show the active incident once discovered and distinguish crew-related events from neutral aftermath. Do not flood the map with all 48 definitions or reveal a thief as hostile before the intended warning. Use icon shape and text as well as accent color.

The in-world card exposes the current action and its actual cash amount before a payment. The existing interaction binding, controller action and touch interaction all reach the same simulation action. The atlas is read-only and cannot accept a demand. Opening and closing ordinary overlays follows the game's existing pause behavior; simply reading the atlas never advances an encounter or consumes random numbers.

The journal keeps a bounded chronological record with title, district, crew, outcome and money change. It includes the current local pressure and crew attention in plain language. It does not imply global territory conquest. The handbook explains warnings, leaving, securing property and the protection period.

Dialogue is authored adult street writing: short, specific, sometimes profane, rarely theatrical. A loader cares about rent, a cleaner about a lost night's wage, a collector about being seen to back down. Do not use slurs, sexualized victimization or comic suffering as shortcuts to maturity. All sexual references remain non-explicit and all nightlife participants are adults. New text captions must not falsely claim newly recorded voice assets; existing sound cues may provide alert, motion and combat feedback.

## 9. Persistence, recovery and economy

Persist the director's random state, next serial, cooldowns, recent selection history, per-district pressure, crew standing, community goodwill, bounded result log and aggregate statistics. Optional new fields must have safe defaults for version-one saves and chapter starts. Unknown, malformed or obsolete catalog IDs must not crash save loading.

Active actors and combat timers follow one explicit policy: settled outcomes persist, while unfinished scenes cancel on loading, recovery or a protected activity takeover. No live actor, pending grab or attack timer is restored. Loading starts with at least 60 seconds of ordinary grace and 150 seconds of victim grace. Since a grab has not debited cash, cancellation needs no refund and cannot duplicate money. A settled loss remains in the saved wallet and journal. Mid-incident resumption is a future feature that would require a complete transaction and actor snapshot.

A threatened amount belongs to one incident. It is displayed as “at risk” while the chase is active. A final escape or explicit payment debits the affordable capped amount once. Securing property prevents the loss; it increases the secured-property statistic without crediting cash. The receipt and wallet update enter the same checkpoint transaction. Local assistance affects goodwill and does not issue a generic cash bounty.

The director must not overwrite an authored checkpoint merely because a scene spawned or Mara saw a map marker. Checkpoint synchronization should copy crime metadata and settled economy changes through the existing safe save path. An active job's retry position, mission evidence and passenger state remain intact.

Recovery clears hostile actors and temporary combat effects owned by the incident. The cleanup key is the crime incident's own ID prefix, not every actor with a generic `incident-` role. Night Work currently uses those roles and has its own cleanup. Either actor roles must be distinct or ownership filtering must be exact. No crime actor survives as an invisible attacker after a story scene takes control.

## 10. Implementation map

| File / area | Responsibility |
| --- | --- |
| `game/city-crime-content.ts` | Crew definitions, authored 48-entry catalog, family descriptors, contextual weights, text and bounded stakes. Data only; no renderer or DOM imports. |
| `game/core/crime-types.ts` | Renderer-independent state, incident, actor ownership, outcome, action and persistence contracts. |
| `game/core/city-crime.ts` | Seeded director, eligibility, state transitions, NPC ownership, interaction, threatened-cash accounting, resolution, cooldowns and snapshot/restore helpers. |
| `game/core/types.ts` | Optional or initialized crime state and checkpoint extension; use existing geometry and event contracts. |
| `game/core/simulation.ts` | Create/step/interaction/recovery wiring with explicit priority relative to campaign, Night Work, city jobs and combat. |
| `game/core/save.ts` | Bounded validation and legacy defaults, restoration and safe persistence. |
| `game/core/night-work.ts`, `game/core/samaritan.ts` | Exact actor ownership and mutual exclusion; preserve existing authored job priority. |
| `game/render/renderer.ts` and relevant NPC appearance helpers | Make crime participants visible, readable and correctly disposed; use existing models and animation capabilities. |
| `game/ui-crime.ts`, `game/crime.css`, `game/ui.ts`, `game/ui-map.ts`, `game/ui-handbook.ts` | Current incident, journal/standing presentation, map markers and accessible explanation. The existing interaction prompt remains the authority for keyboard, controller and touch actions. |
| `README.md` | Explain shipped behavior, controls, scope and where to read this plan. |

Keep the gameplay module independent from Three.js and browser state. Site lookup and collision checks should be amortized; do not scan hundreds of obstacles for every actor every frame if the existing navigation helpers already supply the needed query. Do not add a new dependency for seeded randomness or a second combat system.

## 11. Manual acceptance and release

The repository owner requires explicit approval before adding or expanding automated tests, assertions, suites, audits or CI jobs. This plan does not authorize new tests. Run the repository's existing TypeScript check, relevant existing simulation checks when appropriate, and the current build; use a visible browser for gameplay review. Keep the single existing automatic PR TypeScript job and Pages workflow structure intact.

Review representative scenes from every family at normal gameplay zoom. For each, confirm that the setup, actors, interaction and result agree. Exercise a player-targeted warning, leaving before contact, refusal, payment, recovery of exact stolen cash, an empty wallet, repeated targeting protection, a report and a downed offender. Verify physical placement in all six districts and inspect on-foot and vehicle approaches.

Review interference boundaries: campaign start, Night Work acceptance, city contract, service interaction, vehicle exit, safehouse, county trip, recovery, pause and chapter reload. A protected state should either prevent spawning or cancel a transient crime cleanly. No incident should remove a main actor, reset another job's state or steal its prompt.

Review persistence across settlement, save/load and recovery. Check that cash changes only once, securing property prevents rather than duplicates a loss, history stays bounded, attention and goodwill remain in range, actor cleanup is complete, and legacy saves start with safe defaults. Use existing checks and manual observation; do not add new test files under the guise of “review helpers.”

Before final release, integrate the latest `main` while preserving concurrent changes, finish the PR description with actual scope and verification, and follow the repository's authorized release workflow. If a deployment is performed, verify the public game URL and report its actual status. A plan or draft PR alone is not a playable feature.

## 12. Implementation record

**Plan first:** the initial plan was committed separately as `836bb2a`, before the gameplay implementation. The implementation now supplies all **48 catalog definitions across 12 families**, six crew profiles and 144 authored catalog barks. Twenty-nine definitions require their named landmark neighborhood; nineteen provide broader street coverage. This record describes the implemented scope, not a claim of full production acceptance.

### Implemented behavior

The independent seeded director selects contextual incidents, stages owned actors outside view or behind occlusion, and runs approach, warning, active, flight, recovery and aftermath phases. Pickpockets close slowly; snatchers run; demands allow leaving or explicit payment; extortion can include a second collector; ordinary parked vehicles can be stolen and driven away. Residents can be accompanied to a clear street, evidence can be secured, crews can fight rivals, property can be damaged, dubious offers can be declined, and shaken residents can be checked on. Reports dispatch a visible responder after an 8–14-second delay and a physical approach.

Personal theft and demands address Mara directly. A close interaction or nonlethal stagger can interrupt a fleeing thief; dropped property has a visible parcel and a recovery window. Money remains at risk until a final escape/payment, obeying the 15%/$180/$50 safeguards. Recovery secures existing money without awarding it again. Unseen scenes do not fabricate journal knowledge, player credit or cash loss. A downed victim cannot produce a successful rescue. Violence against a resident is attributed to its actual instigator.

The director allows two scenes and eight actors, reserves responder capacity, retains the latest eight selected definitions and 24 resolved receipts, and uses a 22–42-second opportunity cooldown with at least 18 seconds after resolution. Initial grace is 45 seconds for ambient incidents and 150 seconds for personal targeting; targeting requires health of at least 60 and has a maximum 20% roll. Personal threats trigger 240 seconds of protection. These timers advance during eligible street play, so they are not a promise of one event every fixed wall-clock interval.

The main HUD, atlas, incident journal, crew attention, district pressure and goodwill displays are integrated. The existing E/controller Y/touch USE action handles the nearby response; payment amounts are shown before commitment. Crew wardrobes, concealed initial hostility, attack poses, existing combat feedback and property props accompany the simulation. Captions and existing procedural sound cues are included; no new recorded voice performances are claimed.

Settled cash and crime metadata are captured together without moving an authored retry position. Legacy saves without crime data remain valid. Loading, recovery and protected activity takeover clear unfinished actors and property; live scenes are never deserialized. Night Work cleanup now removes only its own actors, and transient crime actors do not accumulate in long-term resident memory.

### Verification at the implementation commit

| Verification | Observed result |
| --- | --- |
| Existing TypeScript check | Passed during integration; the final production build also completed its TypeScript stage. |
| Existing `npm run build` | Passed: Vite production assets and corresponding-source archive generated. Vite retained its non-fatal large-chunk warning. |
| Existing full `npm test` | 587 tests executed: 579 passed and eight failed on the initial integrated run. |
| Handbook correction | Existing `tests/menu-print.test.ts` rerun passed both tests after integrating crime guidance into City work and retaining Crown yard guidance under Behind the wheel. No test changed. |
| Remaining seven failures | All seven reproduced on the unchanged starting revision `608c14f` in a detached worktree. They are pre-existing failures, not a green-suite claim. |
| Source integration | Latest `main` was fetched and remained at `608c14f`; changes preserve that complete baseline. No dependencies, tests, check scripts or workflow definitions were added or changed. |
| Visible local gameplay review | Blocked: the available browsers could not connect to the isolated local development server. No local screenshots or manual playthrough are claimed. Public deployment and any subsequent visible review are reported in the PR. |

The seven baseline failures cover Courtesy Call capture/retry, the Red Tag and White Glove physical playthroughs, a P00 walking waypoint, diagonal movement distance, a patrol recovering beside fences, and the count of reports after a prior collision and a witnessed shot. They remain separate existing issues; this feature does not silently change their tests.

### Remaining production work

The implementation is a substantial systemic street-crime layer. Further production work includes playing representative scenes from every family in all six districts, long-session pacing and frame-time review, mobile/controller visual acceptance, additional bespoke animations and recorded dialogue, and richer branching social aftermath. A full territory war, persistent gang organization simulation, playable gang membership, multi-stage procedural heists, building destruction and mid-incident save restoration are not implemented here. They require separate authored systems rather than multiplying catalog labels.
