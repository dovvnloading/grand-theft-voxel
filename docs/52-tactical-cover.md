# Tactical cover

Tactical cover gives the existing on-foot combat a repeated choice: get behind something solid, choose an opening, expose yourself to shoot, and return before the next reply. The system uses the city’s actual collision geometry and parked vehicles. It is available to both protagonists through the existing sneak action.

The addition works with the game’s weapon handling, recoil, reloads, vehicle damage and enemy attack warnings. It does not change weapon ownership, prices or campaign rewards.

## Taking and leaving cover

Draw a firearm or throwable, walk close to a broad wall, substantial street obstacle or eligible parked road vehicle, then hold **Sneak**. The default keyboard binding is **C**; a standard controller uses **LT**. On touch, hold **COVER**. Custom keyboard bindings remain authoritative.

Unarmed, melee and utility equipment retain ordinary sneaking without automatic wall attachment. Holstering a ranged weapon or switching to that equipment releases active cover. This preserves the existing quiet mission routes.

While the action stays held with a ranged weapon drawn, ordinary movement slides along the selected face. Moving firmly away from the surface releases it. Releasing Sneak, sprinting, dodging or interacting also releases the attachment, so the player can leave for a vehicle, a doorway or another position with the existing controls.

| Action | Keyboard / mouse | Standard controller | Touch |
| --- | --- | --- | --- |
| Brace against nearby cover | Hold C | Hold LT | Hold COVER |
| Move along its face | WASD or arrow keys while holding C | Left stick while holding LT | Movement controls while holding COVER |
| Aim from cover | Hold right mouse | Point the right stick | Aim pad |
| Fire from cover | Left click or F | RT | Fire |
| Return to shelter | Stop aiming and firing, or reload | Release right stick and RT, or reload | Release aim and Fire, or reload |
| Leave cover | Release C, move away, sprint, dodge or interact | Release LT, move away, sprint, dodge or interact | Release COVER, move away, sprint, dodge or use |

A firearm can begin a peek through deliberate aim or fire input. Firing waits for a usable firing position; holding the trigger during the movement does not create a shot from behind the wall. A committed burst completes its existing sequence. Reloading returns the character toward the sheltered posture.

The cover readout and nearby ground marker communicate the available position, shelter, exposure and a blocked opening. Character posture follows the same state.

| Readout | Meaning |
| --- | --- |
| **TAKE COVER** | A nearby surface has a reachable stance. Hold the indicated control to brace. |
| **IN COVER** | The character is tucked into the selected stance. |
| **EXPOSED** | The character is moving into or occupying the firing position. |
| **NO FIRING LINE** | The current opening is obstructed. Slide along the face; a tall wall may require its corner. |

The readout shows the current keyboard binding, **LT** or **COVER** for the active input method. A short status announcement also reports entering cover, leaving it or finding a blocked firing line.

## Low cover and corners

**Low cover** lets the player lower behind the obstacle and rise to shoot over it. The weapon’s firing height and the player’s target height change with the exposure motion. Enemy shots aimed at that position use a height-aware trajectory, allowing the actual intervening object to stop the round.

**Tall cover** requires a physical opening. Close to an end of the selected face, aiming toward the far side moves the player around the corner. The player’s feet, shot origin and vulnerable position move together. A clear direction away from the wall can also be used without rounding its end.

The selected face remains the player’s reference while sliding. Corners do not automatically wrap onto a different wall, and the system does not vault obstacles. Release the attachment and approach another face when the next position calls for it.

The simulation checks the path to the stance and the path through the peek against world geometry and vehicle bodies. A second vehicle, adjacent wall or blocked doorway can prevent an otherwise plausible opening. Those checks also stop a slide from passing through another obstacle.

## What actually protects the player

Protection comes from a solid object between the shot and the character. Cover does not add armor, multiply resistance or grant an invulnerable interval. An enemy that obtains a clear side angle can hit the player, and exposing a firing position also exposes the character to return fire.

The shared firing code accounts for the height of a low-cover shot and the direction of a corner peek. Visible traces use the resulting physical contact. Ordinary weapon cooldowns, ammunition expenditure, aiming recovery and reload completion still belong to their existing weapon systems.

Cover is specific to the geometry and direction of the threat. Explosions, flames, melee and traffic retain their existing damage rules. The surrounding obstacle matters where those systems already account for it; a crouched pose does not override a hazard’s rules.

### Vehicles remain physical vehicles

A cover vehicle must be a stopped, unattended road vehicle with a usable body. The surface records the vehicle’s position and orientation. If that vehicle moves, turns, starts burning or becomes a wreck, the attachment is released.

Cars retain their normal damage behavior while being used as cover. Incoming rounds can damage the body, and a developing fire remains a reason to move. Moving traffic, occupied vehicles, boats, aircraft and destroyed cars are not attachment candidates.

Broad faces are eligible; thin poles, very small objects and low ground details are not. County water-boundary proxies keep their existing non-ballistic behavior and cannot become imaginary walls to hide behind.

## Armed opponents

Ranged street-crime participants and rampage gunmen use the new tactical positioning module. They can move behind nearby cover, settle briefly, step beyond a corner and start their existing firing warning. After the shot, the cooldown gives them time to withdraw. Their physical movement creates the protection; no enemy damage reduction is attached to a cover state.

A useful position must have:

- A reachable sheltered point and a reachable firing point.
- An actual wall or vehicle intercepting fire toward the sheltered point.
- A usable firing line from the exposed point.
- Space away from other actors and already reserved positions.

When suitable cover is unavailable, a second armed opponent can take a nearby lateral position instead of standing in the same firing lane. Existing attack timings and the rampage friendly-fire gate remain in place.

The planner accepts a target position only when the caller currently sees it. Its short memory expires after three seconds without a fresh observation. Rampage gunmen search their last observed position after losing sight; hiding does not supply them with the player’s new coordinates.

Planning is bounded to eight tactical actors, two new decisions per simulation tick, and twelve sampled destinations per decision. Ordinary replanning is staggered over roughly one to one-and-a-half seconds. A blocked or stalled movement abandons its plan and returns control to the encounter. Planning uses deterministic actor variation and does not consume the city’s event randomness.

This planner currently serves those two combat populations. Other actors retain their existing encounter-specific movement and response logic. NPC cover uses standing corner peeks; their presentation does not imply a smaller crouched hit volume.

## Scene transitions and saves

Cover attachments, candidate surfaces, exposure, peek positions and tactical decisions are transient simulation state. They are excluded from checkpoint serialization. Loading or restoring a checkpoint reconstructs ordinary foot state without reconnecting a character to an old vehicle or wall.

Entering a vehicle, swimming, entering a room or another supported alternate scene, recovery and incapacitation release the street attachment. Held-input release also remains effective when leaving the stance. Existing cash, inventory, personal cars, campaign progression and rotating checkpoint formats are preserved.

The system does not add a new save version, resource, skill rank or progression unlock.

## Implementation map

| Module | Responsibility |
| --- | --- |
| [core/cover.ts](../game/core/cover.ts) | Wall and vehicle faces, stance paths, attachment/release, low-cover heights, peek movement and firing readiness. |
| [core/combat-tactics.ts](../game/core/combat-tactics.ts) | Bounded NPC cover plans, observation memory, reservations, lateral positioning and presentation hints. |
| [core/actors.ts](../game/core/actors.ts) · [core/simulation.ts](../game/core/simulation.ts) | Foot-action and movement integration, scene transitions and recovery. |
| [core/combat.ts](../game/core/combat.ts) · [core/weapons.ts](../game/core/weapons.ts) | The two weapon inventories, firing gates and physical trajectories. |
| [core/street-senses.ts](../game/core/street-senses.ts) | Cover-aware sight alongside existing environmental sight rules. |
| [core/city-crime.ts](../game/core/city-crime.ts) · [core/rampage.ts](../game/core/rampage.ts) | Tactical callers that retain their encounter objectives and attack warnings. |
| [render/models.ts](../game/render/models.ts) · [render/renderer.ts](../game/render/renderer.ts) | Character posture and the live cover presentation. |

The implementation does not introduce a new automatic check, test suite or deployment trigger. Release-specific build results and observed gameplay findings belong in the accompanying pull request and deployment record; this document makes no claim that those reviews have already passed.

Related systems: [combat and impact](26-combat-and-impact-system.md), [weapon overhaul](45-weapon-overhaul.md), [vehicle damage and wear](50-vehicle-damage-and-wear.md), and [city crime](40-city-crime-and-gangs.md).
