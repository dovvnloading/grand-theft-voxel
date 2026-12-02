# 31 — Violence in the campaign
**LOW WATER | Combat mission design | Full spoilers | Proposed, not implemented**

This document designs the campaign's violent missions. It replaces a quick first sketch with a version checked against [02](02-story-bible.md), [03](03-characters.md), [04](04-world-and-factions.md), [05](05-campaign-and-missions.md), [06](06-gameplay-systems.md), [09](09-cinematic-campaign-treatment.md), [10](10-rivalries-and-side-stories.md), [12](12-narrative-qa.md), [26](26-combat-and-impact-system.md) and [27](27-arsenal-expansion.md). It adds no main missions and changes no ending. Where it would change canon, the change is listed in section 8 and needs sign-off before any other document is edited.

Low Water is a crime game. People get beaten, shot, burned out and betrayed in it, and the player does a lot of that. The aim here is not less violence. It is violence that means something each time, so that the one killing the story asks Mara to choose (Denny, M21) still lands after fifteen hours of gunfights.

## 1. Critique of the first sketch

The first sketch bolted a firefight onto missions without asking what each mission is for. Severity follows the [12](12-narrative-qa.md) register.

| ID | Severity | Defect | Resolution here |
|---|---|---|---|
| CMB-01 | Critical | M06 put Vince's death on screen and made it a drive to the clinic that the player could never win. Canon kills him offscreen "while Mara is out earning" (02, 03, NQA-18). A timer that always fails is false agency, which 09 forbids for M15 and M18. It also spends a death on a man the player met for one scene. | Vince stays offscreen. His absence drives M06 and becomes Inez's reason for M11. |
| CMB-02 | Critical | M21 gained an ambush in the bus depot. That makes Denny's confession look like another trap, breaks the silence budget after M21 (10 §5), and lets the player kill thirty men minutes before the one killing that is a choice. | M21 has no combat. It gains a payoff instead: Denny's gun. |
| CMB-03 | Critical | M05 became a shootout in which Mara kills police and takes a pistol from a body. Marr waits until M18 because open conflict is costly (02 antagonist logic, NQA-06). Dead officers in Act I would let him hunt her openly from then on and break the heat ladder (tier 2 at M05). It also missed what Marr actually wants: Mara alive, because only she knows where the book is. | M05 is a seizure attempt. Marr's men try to take her alive; she fights her way out with her hands and a car. |
| CMB-04 | Major | "Chain of Title" was pitched as a new mission. The 39-mission spine is fixed and 10 forbids new mandatory chains. It cast Switchyard as a loan shark, against Reva's whole characterization. Its stated reason to exist was engineering, not story. | Becomes **Hard Repo**, a repeatable family (section 6). Repeatables are already canon (05). |
| CMB-05 | Major | M14 became a siege: "hold the stairwell and the lobby." Ada broadcasts from "a cramped independent booth" with no stairwell or lobby. Canon M14 is driving, pursuit and support. A full armed assault on a journalist in Act III would make the M18 raid redundant. | M14 is a fake inspection that turns into a theft and a chase. It is where the game asks Mara not to shoot. |
| CMB-06 | Major | M18 mixed Crown guards into the raid and handed the player explosives. Canon makes it Marr's raid; the Marr/Cress alliance is meant to fail visibly at M27 and M33. The sketch missed the real drama: the raid begins as the arrest Denny was promised. | M18 is Blue Room only. It opens as an arrest, turns into arson, and is won with a tow truck. |
| CMB-07 | Major | No curve. Every mission got the same treatment, with no escalation, no "firsts" and no mission where violence is deliberately held back. | Sections 2 and 4 set a curve from the act subtitles in 09. |
| CMB-08 | Major | Faceless enemies ("officers", "guards", "a passenger with a rifle"). Factions are meant to be readable from the overhead camera (04). | Section 3 gives each faction its own intent, tactics and kit. |
| CMB-09 | Moderate | Guns appeared from nowhere. In the current build the whole 41-weapon catalog is in the inventory from a fresh game (`createCombatState`), and the Mercer P9 is a loose case at the prologue pull-off. No gun can matter if every gun is free at minute one. | Weapons arrive through people (section 2, rule 6). Gating is a decision in section 8. |
| CMB-10 | Moderate | A "civilians hurt" flag implied hidden morality scoring. Canon forbids hidden numerical morality, assumed optional offenses and flags without a payoff (02, 05, 10). | No body-count tracking. The one new flag in this document has a named reader. |
| CMB-11 | Moderate | It recommended building Chain of Title first. The next unbuilt mission is M05 (16), and M05 can be built with the melee AI and pursuit that already exist. | Section 7 orders the systems by the missions that need them. Narrative order and build order line up. |

## 2. Rules for violence in Low Water

1. **Every fight is chosen, imposed or withheld.** *Chosen*: Mara starts it or decides how far it goes, and the street remembers (M11, M06). *Imposed*: someone else brings it and the player decides how to survive (M05, M18, M24). *Withheld*: the scene is stronger because nobody can draw (M13, M21, M30, M32). A mission that cannot say which kind it is has a firefight as wallpaper.
2. **The book keeps Mara alive.** Everyone who wants the book needs Mara breathing until they have it, and after M17 killing her no longer silences the case anyway (02). So Blue Room and Breakwater crews try to **take** her: box her car in, close in for the cuffs, stun before they shoot. Mara can answer with lethal force. That asymmetry is the engine of Acts I–IV, and it gives a second failure state, **TAKEN**, alongside death.
3. **Violence has a currency.** The more the game asks the player to kill, the less M21 costs. Early acts keep mandatory fights small. No mission ever requires a kill count.
4. **Objectives are people, things and exits.** Enemies stand between the player and the objective, so most players fight, but a clever route is always legal. Rosters are finite and authored, with no endless respawns (06 escalation queue), so a cleared yard stays cleared.
5. **Every faction fights like itself.** How a faction fights says what it values (section 3).
6. **Guns come from people.** Mara's first pistol is a gift with a history; crew weapons are issued by whoever wants the job done. Each weapon in the story carries an obligation.
7. **The street remembers.** Every violent mission ends with a changed place: a shuttered shop, a clinic cot, a welded gate, a burned roof (09 scene template).
8. **Marr is never on the battlefield.** He is a voice on dispatch and a car leaving calmly. There is no boss fight that makes the network disappear (03).

## 3. How each faction fights

Weapon names are existing catalog and street-arsenal items ([27](27-arsenal-expansion.md)).

| Faction | What it wants from Mara | How it fights | Kit | It stops when |
|---|---|---|---|---|
| Blue Room | Her alive, quiet, and the book | Boxes her in with unmarked cars, closes in for the cuffs, stuns before it shoots, avoids crowds | Watchman Baton, Arc Stunner, Watch Service | Witnesses gather or the car is lost. They never die for property. |
| Crown security (Cress) | Nothing personal: her off the property | Holds doors and lines, flashlights, radio discipline, armor; never follows on foot past the fence, but sends cars after property | Meridian Carbine, Channel Slug | The job gets expensive. Contractors retreat in good order. |
| Breakwater crews | Loyalty; after M24, the book for Inez | Outnumbers, brawls, rams with vans, drags people out of cars | Yard Crowbar, Rivet Double, Union Heavy | One of theirs goes down. They stop to carry him. |
| Switchyard | Respect for the neighborhood | Hit and run with cars, improvised weapons, vanishes into the rail yard | Third Rail, Millwright, Boardwalk Bat | The point is made. |
| Glass Saints | Discretion | Avoids fights; when forced, quiet and quick | Hush Compact, Vesper Pocket | Immediately, if anyone is watching. |
| Hired contractors (M22) | The fee | Loud, sloppy, poorly coordinated | Alley Micro, Zip Machine Pistol | The first real resistance. |

The Blue Room and Crown overlap but do not cooperate well (10, Marr and Cress). From M27 on, the player can set them against each other.

## 4. The violence curve

| Act (09 subtitle) | What violence means | Firsts | Withheld |
|---|---|---|---|
| I — permission to enjoy the game | Scrappy, personal, survivable | First punch (M03), first time Mara hits a cop (M05), first gun (Denny, after M05), first gunfight (M06) | M04: the siren, and Mara goes quiet |
| II — pleasure and escalation | A career. The crew job is fun; the bill arrives afterward | First time Mara starts it (M11), first time she is shot at while driving (M11), first crew | M10, M12: the dream garage, the model under glass |
| III — the identity fracture | Violence comes home | First time the right move is not to shoot (M14), first time it takes something she owns (M18) | M13: Cress at Crane's table. M15: the flashback |
| IV — betrayal and consequences | Violence from friends; violence that is intimate | First fight against former allies (M24), the one killing that is a choice (M21) | M21 apart from the choice; M19 |
| V — the temptation of power | Leverage. Factions bid with force | First three-way fight (M27) | M30: "no gun, no car, no clock" (09) |
| VI — the city wants an answer | Release | Everything at once (M33); each ending fights differently (M36) | M32: a room where everyone is armed and nobody can draw |

## 5. Mission designs

Each mission keeps its canon tags, outcomes and flags from [05](05-campaign-and-missions.md). Lines are proposed writing in the cast's established voices.

### M05 — Courtesy Call [T/D/P] · imposed

**Want:** refuse Marr and leave with the book still hers. **Obstacle:** Marr came to collect, not to ask. **Reversal:** the amnesty was never an offer. **Changed street:** unmarked cars join Municipal Core patrols; wanted tiers 1–2 open in free roam (canon).

1. **Overpass.** Rain, Marr's car with the heater running and the door open. Before the conversation starts, two figures stand in the shadow of the pillars. An attentive player sees the trap first.
2. **Offer.** The canon exchange plays: "You used to be a good girl." / "I used to be twenty-two." She refuses.
3. **Seizure.** Marr taps the roof twice and the figures step out. They try to cuff her: a telegraphed close-range grab, broken by striking or dodging. Three grabs that land mean **TAKEN** and a retry. Mara has no gun yet. She can knock both men down (they stagger and fall back, like the M03 guards) or run.
4. **Escape.** Any car will do: hers, a delivery van, a parked sedan. A tier-2 authored pursuit follows, with unmarked cars trying to box her in rather than shoot. Marr drives away calmly and is never reachable.
5. **Quiet.** On a clear road his voice leaves dispatch and ordinary traffic audio returns (09).

> MARR (to his men, not raising his voice): Easy. I want her able to talk.

**Afterward, at the yard: Denny's gun.** Canon has Marr approach Denny privately after this refusal. Denny is quiet, had "a call", and takes the old pistol out of the cash drawer. This is the **Rook Sidearm**, the catalog starter handgun, which already carries Denny's family name.

> DENNY: It was my old man's. He cleaned it every Sunday and never fired it once.
> MARA: Then what was it for?
> DENNY: So he could sleep. Take it. I'm not sleeping either.

The man who is about to sell her out is the man who arms her. The line reads as worry the first time and as guilt on a replay. It pays off in M21.

### M06 — A Bad Investment [D/C/T] · chosen

**Want:** keep Mercer's supplier delivering, or take the bigger money. **Obstacle:** the Crown men from the picket line where Vince died. **Reversal:** the player learns they were there, and the objective does not care. **Changed street:** original diner protected, or shuttered and relocated (canon).

1. **The diner.** The folded apron and the empty chair (09). Lou, the driver from M02, is at the counter. His line reads the implemented `m02Choice`:
   - cargo route: *"He drove forty minutes for me that night. Wouldn't let me pay for gas."*
   - partner route: *"He was sore you got to me first. Said you'd make him look slow."*

   Mara says nothing. Neither line claims she caused anything; Vince died later in an unrelated confrontation (canon). The line costs the player something without blaming them.
2. **The choice.** Mercer's supplier was warned off at the wholesale market this morning. At the same time, the pager offers a Hard Repo in Blackglass paying far more (section 6).
3. **Protect route.** At the loading bay, four Crown men are smashing the windows of the supplier's truck and promising to break his hands next. This is the first gunfight: batons and one telegraphed pistol against Denny's gun. While they work, one of them jokes about "the courier". The player now knows who they are. The objective is still to get the truck to Mercer. Mara can drive it out through them, beat them off, or kill them. Killing a man who has surrendered is possible and is never rewarded; the supplier's horror is the only comment.
4. **Cash route.** The Hard Repo: a sports car in a Blackglass parking structure and a bodyguard who objects. Real money, a real fight, no halo and no devil icon (09).
5. **Close.** Both routes return to Mercer's. Inez pays for everyone and leaves the tip in Mara's palm (canon). She has already decided what Vince's death will cost Crown, which sets up M11.

### M11 — Retaliation Rate [D/C] · chosen, and the first time Mara starts it

**Want:** take a disputed Crown freight truck for Inez, knowingly and without authorization (canon, NQA-11). **Obstacle:** Crown security under Saul Cress. **Reversal:** most of the guards are ex-Breakwater dockers on Crown's better wage. Workers end up fighting workers. **Changed street:** the friction phase begins, shops shutter along the next required drive, and Reva's clinic fills (canon).

> INEZ: They owe us a man. We'll take it in freight.

**Place.** The M03 Crown service yard, revisited with a materially changed purpose (01 quality bar). In M03 Mara got someone out; now she is breaking in. What the player did in M03 is visible here, read from the implemented `m03Approach`:

- **Quiet in M03:** Crown never learned how Kian left. The south service gate still opens.
- **Confrontation in M03:** Crown knows Mara's face. The gate is welded and the floodlights are new. The quiet route depends entirely on Kian.

**Crew.** Artie Sloane, the Breakwater foreman (10), with two dockers. Kian, the worker Mara brought out in M03, comes along because he knows the yard. He is a protected companion, using the existing M03 companion simulation.

**Loud route.** Breakwater issues a Rivet Double and a Union Heavy. The crew hits the front and Crown holds its lines. The truck goes out under fire, and chase cars with shooters follow it: the first time Mara is shot at while driving.

> KIAN (as the shooting starts): Those are guys I ate lunch with.

**Quiet route.** Two o'clock shift change. Kian walks Mara through the workers' gate while the tally clerk counts men, not trucks. Takedowns are optional. If the alarm goes up, the job becomes the loud route from wherever she is standing (05: a failed approach becomes a chase).

**Plant.** The captured guard radio carries Cress's voice:

> CRESS (radio): Mind the cargo. It's on a manifest. The driver isn't.

At M13 Mara recognizes the voice across Crane's dinner table: "We haven't met. I've heard you, though." The player gets the payoff through sound alone.

**Aftermath.** The required drive passes the shuttered shops (09). At Reva's clinic, Luis is stitching whoever Mara shot, and on the loud route that includes Crown guards. He gives his canon line: "I don't ask what they were doing at two in the morning. I ask if they're breathing." The route and collateral flag (canon) drives this; nothing new is tracked.

### M14 — Dead Air [D/P/S] · imposed, and the lesson in restraint

**Want:** get Ada and her source tapes out. **Obstacle:** three Blue Room officers running a "licensing inspection". **Reversal:** the inspection is cover; the tapes are already in their trunk. **Changed street:** tier 3 unlocks (canon), and June Sutter is located through Reva's lead (canon).

> OFFICER: Unlicensed transmitter. It's evidence now.
> ADA: Evidence of what?
> OFFICER: We'll know when we've listened to it.

1. **Booth.** Static is shoved against the wall. Mara can stand aside or step in: a melee scuffle with batons and cuffs, the Blue Room's preferred tools. Either way the car with the tapes is already pulling away, so the chase cannot be skipped.
2. **Chase.** Force the unmarked car to stop by ramming or boxing it in. Firearms stay disabled while driving (26). When it stops, the officers run rather than fight on a lit street. They do not die for property. The kit is recovered.
3. **Departure.** Drive Ada out of Blackglass through the first tier-3 response, with its scripted barrier prop (06).

**The choice the player didn't know they had.** The Blue Room's real weapon is legitimacy. Killing an officer in front of witnesses is allowed and the mission continues, but the radio runs "officer down" the way the Blue Room wants it told, and Blackglass patrols thicken until M18.

> ADA (if an officer died): You just wrote their press release.
> ADA (if none did): You let them walk.
> MARA: I let them leave without a story.

New flag `m14_officer_down`, read by Ada's next scene and by Blackglass patrol density until M18. Nothing else reads it. Exposure's charges stay as canon defines them (M11 only).

### M18 — Everything Burns [D/C/P/S] · imposed, and violence comes home

**Want:** get the satchel, get Sonny, get out. **Obstacle:** Marr's men around the yard the player has come home to since P00. **Reversal:** the arrest Denny was promised was never the plan. **Changed street:** the yard is gone; fracture phase (canon).

1. **Arrival.** The gate is open. Sonny DeWitt, whom Inez stationed here after M03 (section 8), is not at the gate, and the radio in the booth is still playing. Denny's chair is empty (canon).
2. **The arrest.** Floodlights and a megaphone:

   > MEGAPHONE: Mara Venn. Walk out to the gate. Nobody needs to get hurt.

   This is the arrest Denny was promised (02). The player does not know that yet; M21 tells them.
3. **The fire.** Before she can decide, a bottle hits the office roof, the roof Denny complained about in P00 (02 planting table). Arson is the Blue Room's flush. Every exit is covered, and whoever runs out will be carrying the satchel.
4. **The yard as a battlefield.** Every stack, lift and parked car is a place the player knows. The Blue Room roster is finite and authored. The fire is bounded and authored too; nothing is destructible beyond it (04).
5. **The rescue uses her trade.** Sonny is pinned under a car that came off the lift. Mara frees Sonny with the tow truck's winch: the climax of Act III is won with the skill she drove into the game with, not with a gun.

   > SONNY: Tell Inez I didn't leave. I was here the whole time.

   This pays off Sonny's canon want, "to be useful again" (10).
6. **Exit.** Ram the gate with the tow truck, or take the back route past the scrap pile (canon: an alternate route is always available). With M06 protection active, a Breakwater car arrives at the gate mid-fight (canon conditional backup). The chapter title comes up over a black road (09).

No Crown guards and no explosives: the Marr/Cress fracture is saved for M27, and the fight stays at human scale.

### M21 — An Address [D/N/T] · withheld

No combat. The quiet is the point (10 §5 silence budget). The scene plays as canon: two coffees, one unopened, the confession, Baird's lead secured before the choice.

**The Rook Sidearm comes back.** The authored beat uses Denny's father's pistol whatever the player has equipped.

- **Spare:** Mara sets the pistol beside his unopened coffee. "Your dad's." He sets down his garage key (canon).
- **Kill:** brief and non-graphic. The shot is heard over a cut to the depot exterior. She leaves the pistol on the table.

The final image is the same either way: a gun beside a cold coffee. Only the meaning differs. Denny's pistol is a named story item that uses the Rook Sidearm model. It leaves Mara's inventory on both paths, and an ordinary Rook Sidearm stays available through supply, so neither choice carries a mechanical reward (09).

### M24 — First Refusal [T/D/P] · imposed, from friends

Mara refuses Inez sole custody (canon). The crews that converge are Breakwater: Artie's crew from M11, the men she fought beside. They want her and the book brought back to Inez, so they use capture tactics with friends' faces: vans boxing her car in, hands dragging her out. Escape is by the waterfront or the rail district (canon).

> ARTIE (radio, to his crew): Inez wants her brought in. She didn't say we had to be good at it.

Artie secretly respects anyone who refuses to owe Inez (10). If the player disables his van instead of killing him, he radios "Lost her" and his crew peels off. This plays out in the moment and needs no new flag.

### M27 — Closing Costs [D/N/C] · chosen, three ways

Cross's records meeting collapses (canon). Crown security comes for the exhibits under Cress, and Blue Room men come for them on Marr's orders. Their instructions do not match. This is where the alliance visibly fails (10), and the player hears it on both radios:

> CRESS: I don't work for the department.
> MARR: Everybody works for the department. Some people get a better fucking jacket.

The player can fight through, slip out by the staff-approved route (canon), or put one shot where each side will blame the other and leave. This is the first three-way fight. It teaches the tactic M33 depends on.

### M33 — In the Report [D/C/P] · imposed, release

The gala deal collapses into the fight the whole game has been building (canon: multi-faction, armed, no required massacre, tier-5 cap). Every faction fights the way section 3 has taught: the Blue Room boxes and cuffs, Crown holds its lines, the Breakwater crew carries its wounded. Allies arrive according to earlier flags (Inez's cooperation and the others canon already defines). Civilians are cleared from combat objectives (09).

Marr is on dispatch, as he was in M05, and never in reach. When Mara breaks out, his voice leaves the radio exactly as it did under the overpass. The game's first chase and its last fight end on the same sound.

### M35 and M36A/B/C · each ending fights differently

- **A — Open the Books:** defend the broadcast and the people carrying it while the truth airs (canon: "defend allies, not a kill quota").
- **B — Buy the City:** escort the deal through crews made of people Mara used to work beside. In Dominion the violence goes through her own people.
- **C — Leave Before Dawn:** protect passengers and avoid fights. Winning means not engaging.

### Combat already in canon side content

These need the same section 3 identities, not new design: S05 (supplier through a faction dispute, combat or quiet road), S08 (Nia's equipment; negotiation or an armed confrontation), S12 (defend the clinic's night door), M22 (the landlord's contractors, the sloppiest enemies in the game), and the canon repeatable "gang protection encounters".

## 6. Hard Repo — a repeatable family

This replaces "Chain of Title". Mara's day job, made dangerous: the open-city violence that keeps the sandbox loud between story missions, inside the canon rule of 6–10 curated variants per template (05). Each variant has a client, a car and someone who objects. **Declining is always a legal outcome** with no fee, and no variant requires harming a civilian.

| Variant | District | The objection | Faction identity |
|---|---|---|---|
| Velvet Lease (first used in M06) | Blackglass | A bodyguard in a parking structure | Hired muscle |
| Executive Arrears | Crown Hill | Private patrol responds within a minute; the fight is a race | Crown security |
| Parts and Labor | Switchyard | The car is already half stripped; pay for the parts or fight for them | Switchyard (crew trust) |
| Union Van | Breakwater | A Breakwater crew's van financed through Dial-A-Debt; taking it costs trust | Breakwater |
| Family Car | Low Ward | A debtor and two brothers block the drive; walking away is the expected answer | Civilians (decline offered) |
| Impound Lot | Municipal Core | The client's car is held by a Blue Room impound; heat on exit | Blue Room |

The client for the debt variants is Dial-A-Debt Loans ("yesterday's money, tomorrow's problem", 04), so the world's satire gets a face.

## 7. Systems, in the order the missions need them

The narrative curve and the build order line up: each mission needs one new capability, and the next unbuilt mission needs the least.

| Order | First needed by | Capability | Builds on |
|---|---|---|---|
| 1 | M05 | Capture intent (telegraphed grab, strike or dodge to break, **TAKEN** fail); unmarked-car box-in; authored tier-2 pursuit; story-gated weapon access and the Rook Sidearm handoff | M03 guard chase/windup and retreat; existing wanted tiers |
| 2 | M06 | First armed NPCs, few and clearly telegraphed; surrender state; the first Hard Repo variant; Lou's `m02Choice` callback | 26 damage and impact path |
| 3 | M11 | NPC firearm AI at full scale (authored cover props, per-faction tactics), shooting at vehicles, chase-car shooters, companion guide, radio voice channel; reuse of the M03 compound with `m03Approach` variants | M03 companion and compound |
| 4 | M14 | Forced stop on a target car (occupants flee, cargo drops); tier-3 barrier prop; witnessed "officer down" escalation | Pursuit and witness reporting (26) |
| 5 | M18 | Bounded authored fire; tow-winch lift; gate ram set piece | Tow truck archetype (06) |
| 6 | M24 onward | Former allies with capture intent; inter-faction hostility for three-way fights | Items 1 and 3 |

NPC firearm AI, vehicle-mounted weapons and NPC explosives are outside the current implementation (26). Nothing here needs NPC explosives.

## 8. Canon changes this proposes

None of these are canon yet. Each needs sign-off, after which the named documents are updated together (12 editorial principle).

| Change | Affects | Why |
|---|---|---|
| Sonny DeWitt is the "someone at your yard" Inez promises at M03, and the worker pinned at M18 | 10, 05 (M18), 16 | Gives the M18 rescue a face the player has known for fifteen missions; pays off Sonny's canon want |
| The Rook Sidearm is Denny's father's pistol, given after M05 and leaving Mara at M21 on both paths | 03, 09 (M05, M21) | First gun carries a history; plants the betrayal; one image for both M21 outcomes |
| Kian returns in M11 as guide; M11 takes place in the M03 compound with `m03Approach` variants | 05, 09 (M11), 16 | Pays off implemented content; satisfies the 01 rule that each act revisits a place with a changed purpose |
| Cress's voice on the M11 guard radio, recognized at M13 | 09 (M11, M13) | A plant that pays off through audio alone |
| Artie Sloane leads the M11 crew and the M24 pursuit | 10, 05 (M24) | Makes "fighting former allies" specific; uses his canon dissent |
| M24's "rival crews" are read as Breakwater crews sent by Inez | 05, 09, 10 (M24) | Canon does not say whose crews converge. 10 warns that Inez wants the book for leverage, "not because she is suddenly more evil"; this reading keeps her motive transactional, but it is an interpretation |
| Lou's M06 line reads the implemented `m02Choice` | 09 (M06) | Gives a shipped choice its first callback |
| New flag `m14_officer_down` with two named readers | 11 state table | The one flag added here; it has a payoff and a scope |
| **TAKEN** as the Blue Room capture failure | 06 | Arrest already returns to checkpoint (06); this names the Blue Room version |
| **Campaign weapon access is gated by story.** The full catalog stays available in City Exploration and the postgame sandbox; the Mercer P9 loose case at the prologue pull-off moves behind a story gate | 27, `game/core/combat.ts`, `game/supplies.ts` | Rule 6 cannot work while all 41 weapons are free from minute one. **This changes shipped behavior and is the user's call.** |

**Acceptance.** A playtester can name the first gun and who gave it to Mara. They can describe how the Blue Room fights differently from Crown. And they report that M21 felt heavier than any firefight before it.
