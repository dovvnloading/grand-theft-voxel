# Underworld Rivals

Vesper Bay's street crews now have people you can meet again. A collector can remember being humiliated, recover from a beating, learn to use cover, make money at your expense, rise through the crew, or die and leave the chair to somebody else. Their collection books give you a way to go after the business behind the person.

This system extends the existing top-down street crime director. Walking, driving, aiming, cover, fighting, vehicle impacts, police searches and interaction controls remain the game's ordinary systems.

## Find a face, then follow the books

Open **Pause → Underworld Rivals** to read the dossier. The six existing criminal crews each have a recurring collector. Their identities stay hidden until you actually see them on the street. An incident being visible does not identify somebody behind a wall.

A first identification earns a piece of street intelligence. Getting involved in the crew's incidents supplies more. Stop a collection, recover stolen property, report an incident, or survive a confrontation. The record describes what happened; simply watching two crews fight does not make their victory yours.

With **two intelligence**, select **Mark the collection** in a known crew's dossier. This spends the leads and marks that crew's collection meeting in the objective and atlas. Approach from another block: the people at the meeting assemble outside the camera, with clear physical footing and room in the existing scene budget.

The meeting is a physical street encounter. There are lookouts, a recurring collector when available, and a black ledger with a red binding. Slip around the crew or fight through it. Reach the ledger on foot and use **E / controller Y / touch USE** to take it. The collection is wired: taking the books reports the address and the thief on foot, then brings a police response. That report preserves any existing police evidence and cannot identify a getaway car entered unseen afterward.

Leave the meeting and lose the actual pursuit. The ledger becomes secure only after the police search clears and you are at least 38 metres from the collection. The live objective, dossier shortcut and map show the current stage.

## Choose the handoff

The dossier shows both destinations. **Route to the buyer** and **Route to the radio** change your objective without committing the outcome. Arrive on foot and out of pursuit, then press USE to review the handoff.

| Choice | Physical destination | Result |
| --- | --- | --- |
| **Sell the ledger** | Augie Moret at Brine Ship Repair, drum six | **$2,600**; the crew loses 10 power and continues doing business. |
| **Expose the ledger** | Vesper Community Radio's public letter slot | No payout; the crew loses 30 power, its street activity is suppressed for ten minutes of played time, local pressure falls and community goodwill rises. |

A ledger settles once. Both choices end the operation and put that crew's next collection on a four-minute cooldown. Cash, the consumed ledger and its outcome are committed together. The dossier keeps a receipt of the decision.

These are configurable balance values in `game/rival-content.ts`, not fixed campaign rewards. Suppression reduces this crew's share of the existing ambient crime director and slows its opportunities; it does not turn off all crime, remove ordinary residents, stop police enforcement, or alter authored story characters.

## Returning enemies

Returning collectors retain their name, identity, appearance seed, encounter record, injuries, rank and learned response. The crew uniform still establishes affiliation, while a stable identity keeps the same face across separate street scenes.

| What happens | What can change on a return visit |
| --- | --- |
| They survive your gunfire or explosion | They can return armed and use the existing physical cover and ranged combat behavior. |
| You beat them in a fistfight | They return with a quicker windup and a shorter recovery between punches. Circling and dodging remain useful. |
| You hit them with a vehicle | They can anticipate an approaching car and move sideways when there is clear pavement. Buildings and other cars still constrain the move. |
| You report their incident | They begin escaping earlier when a patrol response is due. |
| Their collection succeeds, or they put the lead down | Their standing and crew power can rise. Repeated wins earn promotions. |
| You interrupt or defeat them | The dossier records the setback, grudge and lost crew power. A nonfatal incapacitation gives the collector recovery time. |
| They receive fatal damage | That identity dies permanently. A successor can take the chair after a reorganization period. The dead collector stays in the bounded archive when known. |

The game distinguishes a nonfatal melee incapacitation from a fatal damage receipt. Crossfire can kill a rival too; the system does not credit the player for somebody else's shot. Death is not an excuse to reappear with the same identity. Removing a person also does not erase the crew's surviving business.

There is no permanent damage immunity, teleporting pursuit, unlimited enemy reinforcement, new aiming mode, or new control scheme. Vehicle avoidance is movement through the existing collision world. Learned firearm tactics use the same cover rules as other armed opponents.

## Activities, partners and recovery

A marked collection is a lead. Story work can take priority before the raid begins. A live collection or carried ledger blocks unrelated activity starts and character switching. Authored story interactions retain their existing access: if one begins, its objective takes priority and the collection waits. The ledger remains attached to its original operation, ready to continue when the assignment is finished.

A companion already travelling with you can remain through the raid. Police descriptions, traffic enforcement, roadblocks and emergency response retain their usual eligibility during the street encounter.

Use the dossier's **Abandon this collection** action to leave deliberately. It has a separate confirmation. Arrest, injury recovery and manual checkpoint recovery also end an operation. Spent intelligence, rival memories, deaths and previous handoffs remain committed; an abandoned ledger pays nothing. Abandoning never clears the police pursuit.

## Saved games

Rival history belongs to the played city and is saved outside the mission checkpoint, alongside street memories and street damage. An ordinary retry cannot resurrect a rival or undo an exposed ledger. Starting a genuinely new game starts a new rival roster.

Existing saves without a rival record receive a fresh roster. Present but invalid rival data is rejected rather than silently discarding history. The reader validates known crews, stable identities, generations, values, timers, collection addresses and bounded records.

The checkpoint model deliberately excludes live crime actors and pathfinding state. Saving an unfinished meeting or a ledger whose pursuit is still active retains the collection **mark**, without refunding its intelligence. Loading restages that unfinished raid; committed injuries and deaths still remain. A ledger already secured by a real escape survives loading and can be taken to either handoff. Settled ledgers cannot pay again.

Saving acknowledges the new revision only after storage succeeds. A failed browser write leaves the game state dirty for the normal retry path and displays the existing save notice.

## Implementation

| Module | Responsibility |
| --- | --- |
| `game/rival-types.ts`, `game/rival-content.ts` | Bounded persistent state, original identities, six collection addresses, adaptation copy and balance values. |
| `game/core/rivals.ts` | Identity binding, observed discovery, attributed damage, honest death and succession, remembered outcomes, operation authority and settlement. |
| `game/core/city-crime.ts` | Integrates rivals into the existing 48 street situations; stages and runs the collection meeting with the same actor and scene caps. |
| `game/core/rival-save.ts`, `game/core/save.ts` | Validated persistence, old-save compatibility and safe normalization of transient encounters. |
| `game/core/simulation.ts` | Central damage observation, prompts, actions, objective precedence, recovery, police alarm and atomic cash commit. |
| `game/ui-rivals.ts`, `game/rivals.css` | Dossier, status and disabled reasons, route and handoff controls, keyboard/controller/touch integration and restrained live announcements. |
| `game/render/crime-actors.ts`, `game/render/crime-props.ts` | Stable appearance and the collection ledger at its actual interaction coordinate. |

The roster keeps one current identity per crew, up to 18 retired identities, 30 recent receipts and three injury descriptions per captain. It reuses the crime director's two-scene and eight-actor limits. Discovery requires real sight; director placement respects world clearance and camera visibility. UI rendering reads state and sends commands to core authority, rather than applying rewards itself.

The implementation was reviewed through its source paths for attribution, activity ownership, placement, save normalization, cash coupling and retry behavior. Browser/game sessions and new or existing headless checks were not started, in accordance with this repository's explicit-approval rules. The ordinary Pages release workflow supplies the release TypeScript/build gate; passing that build does not claim a gameplay or visual playtest.
