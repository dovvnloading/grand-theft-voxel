# NO SCRIPT — robberies and hostage standoffs

NO SCRIPT adds player-initiated confrontations to three existing, physically open clothing shops. Enter during ordinary free roam, make a demand or threaten an occupant, collect reachable goods, and decide whether to leave, release someone, or surrender. A hostage is optional. The street, traffic, companion, combat and police systems continue running throughout the incident.

**Delivery status:** the implementation is integrated with the latest main. The final merged checks passed all 64 focused lifecycle, police, save, rendering-state, input and street-report cases, plus all 34 campaign-save and save-archive compatibility cases. The merged production build and corresponding-source archive also succeeded. Live graphical gameplay, in-game audio mix, performance and physical controller/touch acceptance remain unverified because the approved visible browser cannot create a WebGL2 context. This is not a completed playtest or demonstrated AAA quality. Publication is recorded separately in the [delivery plan and acceptance record](no-script-delivery-plan.md).

## Where it happens

The first locations reuse the existing open retail interiors. They remain ordinary clothing stores between incidents. No mission acceptance, planning screen, separate robbery scene or loading transition is added.

| Venue | District / address | Register | Central stock | Display case | Maximum take | Recovery interval |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Second Shift | Low Ward · 88 Canal Row | $120 | $90 · finished alterations | $150 · leather goods | $360 | 7 minutes |
| STATIC | Blackglass · 36 Marquee Street | $165 | $210 · limited-run jackets | $260 · listening-corner collection | $635 | 9 minutes |
| Vale & Row | Crown Hill · 23 Highwater Terrace | $225 | $380 · tailoring cases | $520 · display watches | $1,125 | 12 minutes |

These are authored values, not random bonuses. Recovery uses played simulation time. An attempt starts the venue's recovery window; resolution extends it to at least the interval above. Restocking also requires the player to leave the immediate area, so fresh stock and replacement occupants do not appear in front of them. Until then, taken or destroyed goods, injuries, and the shop's closed sign retain the aftermath. Existing clothing-counter hold-up lockouts are honored.

Venue data, adult cast, loot identities, interaction footing, reporting points and tuning live in [no-script.ts](../game/no-script.ts). Addresses and original collision plans come from [clothing-stores.ts](../game/clothing-stores.ts).

## Start a confrontation

Ordinary entry does not begin a robbery. While on foot inside an eligible shop with a firearm drawn, the player can use the contextual command to make a demand at an occupant who is actually visible and within hearing distance. Walking in unarmed is an ordinary shopping visit: no incident card appears and Q stays the companion shortcut. Holding deliberate aim on a living occupant for 0.55 seconds also starts a confrontation. Relevant gunfire or an impact on an authored occupant can initiate the same shared incident.

The director refuses a new attempt during incompatible activities, recovery, a pre-existing pursuit, or venue recovery. Story actors and another activity's cast are never recruited into the encounter. Existing rival cargo retains its own ownership and state; a marked rival collection waits to stage its meeting until the confrontation ends. The authored shops contain staff and adult customers; Vale & Row also has a store attendant who initially resists. Courage, role, aim, time since the threat and available movement determine whether someone freezes, surrenders or flees. Injuries continue through the ordinary actor damage path.

The command is contextual. It does not create a permanent robbery mission, force a camera takeover, or award money merely for starting. The implementation is in [core/no-script.ts](../game/core/no-script.ts).

## Controls

Custom keyboard bindings remain authoritative. The keyboard labels below are the defaults; the contextual card displays the current bindings or controller labels.

| Action | Keyboard / mouse | Standard controller | Touch |
| --- | --- | --- | --- |
| Threaten an occupant with a drawn weapon | Hold the right mouse button and aim at them | Aim with the right stick | Hold the aim surface |
| Make a contextual demand (weapon drawn) | Press Q | Press X | Make a demand |
| Collect reachable stock or register cash | Press E | Press Y | Contextual USE button |
| Break an intact display, then collect exposed contents | Press E for each separate action | Press Y for each separate action | Contextual USE button |
| Take hold of an eligible surrendering adult nearby | Press Q once | Press X once | Named hold action |
| Release a held adult | Press E or Q | Press Y or X | Release action |
| Offer surrender to visible responding police | Hold Q + E for 1.25 seconds | Hold X + Y for 1.25 seconds | Hold the surrender button |
| Switch to the participating other lead when eligible | T or character button | Character button in pause | Character button |

Taking hold is a press, not a progress-bar collection task. Release remains the highest-priority USE action while someone is held, so one press cannot release them and also collect goods or enter a car. The surrender chord consumes both ordinary actions. Focused contextual buttons use the same input path when activated with Space or Enter. The shared input implementation is [input.ts](../game/input.ts), with presentation in [ui-no-script.ts](../game/ui-no-script.ts).

Mouse hover alone does not initiate a threat; deliberate aim requires the held right button, touch aim or directed right-stick input. The existing camera remains active throughout. Its ordinary zoom controls remain **mouse wheel**, **+ / −**, or controller **LB / RB**. NO SCRIPT adds no camera takeover.

## Collect physical goods

Cash, bundled stock and display contents are scene objects. Each authored item has its own identity and an independent state: **available**, **exposed**, **taken** or **destroyed**. A glass display must be opened by the physical break interaction before its contents can be collected. Relevant weapon impacts can also damage eligible merchandise. Destruction removes that item's possible value.

Collection requires reachable customer footing and an unobstructed approach. It is unavailable in a vehicle, while holding someone, or while surrendering. Taken goods disappear from the fixture; a short transfer gesture and pickup sound accompany the fresh interaction. Reloading a save does not replay the gesture or restore the item. Bags follow their actual Mara or Kian carrier.

The HUD reports **held** value. Collection does not immediately increase spendable cash. Successful departure and clearance of the ordinary pursuit settle the take once; arrest, defeat, surrender or interruption lose unsecured goods. There is no reward for taking or injuring a hostage. Existing player cash limits still apply.

Simulation and settlement are in [core/no-script.ts](../game/core/no-script.ts). Removable stock, glass debris and bags are in [render/no-script.ts](../game/render/no-script.ts).

## Holding and releasing an adult

Only living, explicitly authored adult staff or customers who are frozen or surrendering can be held. Security, police, partners, story actors and unrelated ambient pedestrians are not eligible. The target must be nearby, visible, on foot and free of an active injury reaction, stun or burn effect.

The grab and release transitions are short. While held, both bodies keep physical positions and the director checks their shared movement against the world, vehicles and other actors. Movement slows; sprint, dodge, attack, weapon changes and reloading are suppressed. Turning is limited to 4.5 radians per second, so the held person swings around the lead instead of snapping through their body when the aim flicks. A blocked move retains the last valid footing rather than moving the hostage through a wall. Player or hostage injury, relevant status effects, loss of the body, swimming, vehicle state or recovery interrupts the attachment and releases control cleanly.

A released person is free to move away. There is no requirement to injure them, complete a loot quota, or reach a mandatory hostage phase before leaving. The actor remains subject to the game's normal damage system; the feature does not add an invulnerability shield.

The shared attachment and interruption paths are in [core/no-script.ts](../game/core/no-script.ts). The renderer reads that state and applies poses to the same ordinary actor bodies; it does not maintain a second visual hostage.

## Police response and surrender

The incident reports a venue address and the observed incident time through the existing crime-reporting path. An available clerk can raise the shop alarm, and a fleeing occupant can reach a telephone. An alarm does not learn a later hidden vehicle or outfit change. The authored earliest alarm delays are six seconds at Second Shift, five at STATIC and 3.5 at Vale & Row; the actor still has to be able to make the report.

Responding officers continue to use their own perception and target-acquisition rules. An officer who has acquired the player and can see the eligible held adult can enter **containment**: move to a separated approach position, face the scene and issue a restrained line instead of immediately performing the ordinary contact attack. Loss of contact, an invalid attachment or renewed violence returns that officer to the normal decision tree. This is a fictional gameplay response, not a simulation of real negotiation procedure.

Containment does not erase wanted evidence, stop traffic, summon an unlimited special force, or prevent ordinary damage. It is distinct from the game's existing vehicle roadblocks. Relevant officers change behavior; the entire police system is not globally frozen.

When responding police can see the player on foot, holding the surrender control completes a deliberate hands-up transition. Completion releases any hostage and puts away weapons. An officer must then physically approach and use the existing arrest path. Moving or attacking withdraws the offer, and a notice says so. There is no instant teleport into custody and no automatic wanted reset.

Police lines share a throttled dialogue channel, so a group of arriving officers does not all speak over itself. Existing mastered shopkeeper reactions provide the opening and a context-appropriate release fallback at the living nearby clerk. Mara's existing “Go! Go!” turn can accompany release, and Kian's “I think we lost them” can accompany a successfully cleared escape, only when that character is actually present. Busy dialogue and the shared cooldown suppress overlap. Cold audio decoding waits before advancing the short cue.

Existing spatial impact, pickup, alarm and interaction cues and dynamic pursuit music are integrated. Police containment and surrender currently use subtitles and a restrained sound cue. Their specifically needed recorded performances remain blocked by repeated ElevenLabs connector internal errors; no new generation was created. Final in-game mix review remains pending. See [core/police-pursuit.ts](../game/core/police-pursuit.ts), [main.ts](../game/main.ts), [heist-dialogue.ts](../game/heist-dialogue.ts), and [incident-voice-takes.ts](../game/incident-voice-takes.ts).

## Mara and Kian in one incident

Arrange a normal Ride Together outing before starting if both leads should participate. The companion remains a real actor, can move through the open shop, take damage, retain an order, and use the ordinary passenger-seat rules when leaving. No remote command dashboard is introduced.

The existing cab and standby lifecycle remains available outside an active confrontation. During the incident, new invitations, summons and automatic arrivals wait; the already present companion continues using hold/follow orders and passive/defensive stance. When no nearby robbery action owns Q, that command still reaches the ordinary companion shortcut. A participating companion ordered to hold can respond to an actual nearby attacker even after the controlled lead enters a vehicle. This remains subject to stance, target, range, sight and clear-shot checks; passive stance stops return fire.

The existing character button has a dedicated incident handoff when the other participating lead is already present as a physical partner. Both must be conscious and on foot, on valid footing. Switching is blocked while holding someone, surrendering, completing an interaction, reacting to injury or waiting for a projectile to resolve. Story and activity restrictions still apply.

The handoff exchanges control of the two existing bodies. Positions, health and damage cooldowns stay with the person; applicable effects and enemy attention are remapped to that person. The outgoing lead holds their actual position and remains vulnerable. The shared incident, police evidence, cash, inventory and owned vehicles are not duplicated or reset. This extension does not support switching directly between occupied vehicles during an active incident.

Loot stays assigned to its physical carrier. A participating partner who carries goods or has taken control must also leave the venue area before a successful settlement. Police sightings of that participant can keep the shared pursuit active. If the partner goes down, their carried goods are lost. Finish or abandon the incident before dismissing a participating partner.

Witnesses report the person they actually observe. A partner's return fire can be reported by police or a civilian without identifying the controlled lead inside a separate hidden car. The sampled report stays at the observed shooter's position; it does not follow either person after the fact or invent a description of an unseen vehicle.

Implementation: [core/partner.ts](../game/core/partner.ts), [protagonists.ts](../game/protagonists.ts), and [core/no-script.ts](../game/core/no-script.ts). General companion behavior remains documented in [Ride Together](ride-together.md).

## Outcomes and saved progress

| Recorded outcome | Settlement |
| --- | --- |
| Escaped | The eligible participants leave the venue area, no hostage remains held, and ordinary pursuit/reporting has cleared. Carried value is credited once. |
| Abandoned | The same departure conditions are met with no carried value. No payout. |
| Surrendered | A completed surrender offer ends through the ordinary arrest path. Carried goods are lost. |
| Arrested | An ordinary arrest ends the incident. Carried goods are lost. |
| Defeated | Player defeat ends the incident. Carried goods are lost. |
| Interrupted | Manual recovery or an incompatible scene/activity ends the incident. Carried goods are lost. Swimming away or passing an unrelated street crime during the escape does not interrupt it. |

The additive version-1 save record contains the incident serial, venue aftermath, per-item states, adult actor positions and health, per-lead carried value, reporting state, and a bounded history of 24 completed receipts. The most recent incident/outcome also stays with its venue. Legacy saves without the field begin with untouched venues.

An active save uses the same checkpoint sample for player, partner, incident and retained vehicles. The incident refreshes that sample in memory every two seconds. It writes browser storage at each beat (start, collection, break, hold, release, report, settlement) and otherwise no more than every 15 seconds, so a long pursuit does not stall frames on storage writes. On load, the incident, depleted goods, carried value, injuries and report persist. The temporary physical hostage attachment is deliberately **released**; surrender progress and stale live police observation are cleared. The person can recover into their normal response instead of being reattached through a wall. Actual recorded suspect/vehicle descriptions and last-known evidence persist through [no-script-evidence.ts](../game/core/no-script-evidence.ts); a pursuit already cleared before saving stays cleared. Transient police crews, animation timers, navigation paths and target acquisition rebuild through existing checkpoint behavior. Historical evidence does not become a fabricated live sighting.

Settlement commits the outcome and depleted goods together with the cash change, and refuses a repeated settlement for the same incident. An active reload therefore cannot recollect the same recorded stock. Browser storage still has to accept the write; the main save flow retains revision-based retries rather than acknowledging a failed write. The standard **Save / Load** screen preserves that behavior and reports storage capacity errors; adding stored saves also checks room for future autosaves. Imported or intentionally restored older campaign timelines retain the existing archive semantics.

Parsing accepts only known venue, item and actor identities, authored adult eligibility, bounded values and coherent participants/carried totals. Unknown versions, invalid actor ownership or an active record conflicting with another owned activity are rejected. See [core/no-script-save.ts](../game/core/no-script-save.ts), [core/save.ts](../game/core/save.ts), and [core/simulation.ts](../game/core/simulation.ts).

## Presentation and production limits

The existing camera remains in control. The new card appears only in the relevant context; the existing wanted display remains authoritative. Merchandise uses bounded geometry batches, glass fragments use a fixed instance count, and cast streaming is distance-limited. Reduced motion suppresses tremor, transfer movement and moving debris; the store alarm honors reduced flashes. Existing damage presentation continues to honor the blood setting.

These design limits are source-level constraints, not measured frame-time evidence. Approved automated checks cover the specified state and input behavior. The visible browser's WebGL2 failure blocks observation of the continuous robbery/standoff/departure sequence, paired movement and clipping, actual officer presentation, both-lead switching in motion, subtitle/audio balance and representative performance. Physical controller and touch use also remain unverified. The [delivery plan](no-script-delivery-plan.md) records the executed evidence and remaining production finish.
