# Police containment

High-heat road pursuits can now produce a physical interception line ahead of the last direction police observed. A patrol car holds part of the road. At higher heat, a folding spike strip threatens the closed side. The player can turn away, slow down and thread the opening, or risk a collision with the actual patrol car.

This is part of ordinary pursuit. There is no new activity to accept, special control to learn or separate wanted meter.

## Read the road

At **three wanted levels and above**, eligible pursuits while driving a road vehicle can call for a roadblock. **Four levels and above** can add a spike strip. Dispatch announces the line when a real deployment is placed. A pursuit on foot, aboard a boat or in an aircraft does not request a new roadblock; an already deployed street line remains a physical scene if the driver steps out.

The pursuit display shows the nearest relevant cordon:

- **ROADBLOCK FORMING** or **SPIKES DEPLOYING** while the equipment is being set.
- **ROADBLOCK** when the patrol is holding the line.
- **SPIKE STRIP** when the teeth are active.
- **CORDON WITHDRAWING** nearby while the line is being withdrawn.

The display includes the road name, distance and the compass side of the opening. **GAP EAST** means the eastern side of the roadblock, using the same north-up directions as the atlas. The small arrow repeats that compass direction; it is not a command to steer directly toward the police car.

The atlas and minimap show the deployed patrol body's actual pose, the strip's current extension, and the opening. An amber diamond marks a roadblock; an exclamation mark and warmer strip identify active spikes. On mobile, the status sits in the field console so it shares the layout with driving controls and leaves the pursuit and contract panels readable.

## Choose an escape

**Take a different street.** Dispatch works from the position and direction officers last observed. Turning out of that route can leave the cordon behind. The cordon does not jump to the next street because the player changed direction.

**Use the opening.** Each accepted deployment reserves a passage on one side. Brake before the line, read the actual road and align the car with that gap. The reserved opening is at least 3.65 metres wide, with additional clearance for wider vehicles. It is still a street: other traffic and later collisions can affect the approach.

**Push through the car.** The patrol is an ordinary physical vehicle with damage and momentum. Hitting it uses the existing collision and damage rules. There is no invisible solid barrier across the road and no special collision-free shortcut through the patrol body.

**Avoid the strip.** Its teeth puncture the individual tires that cross the extended section. A partial crossing can damage one side; a fast crossing is still detected. The tire's existing pressure, grip, braking and wear behavior then applies. A strip does not remove a fixed amount of chassis health or instantly destroy the car.

## Deployment rules

The director requires a recent police observation and a valid road alignment. It chooses a location from that evidence, checks the physical street and reserves a drivable bypass. Roads narrower than 11.5 metres, obstructed passages and unsuitable junctions are declined.

Authored story scenes keep their staging. Containment is available during eligible street escapes and between assignments; entering a protected scene withdraws the tactical equipment.

A new deployment must be outside the visible gameplay envelope and far enough from the player to allow a response. Police do not place the car underneath the player, teleport a visible unit into the road, or keep retargeting a cordon from a hidden player's current position. Deployment timing and spacing are bounded; repeated high heat is not permission to fill the map with barriers.

Cordon vehicles participate in the existing police assignment budget. Their occupants keep the ordinary crew identities and pursuit behavior. The line does not create an unlimited source of replacement officers.

The strip extends for 2.4 seconds before it becomes hazardous. Its physical contact uses the same segment shown by the renderer. Both wheel travel and the tire contact width matter, so simply checking whether a vehicle's centre crossed a line is not enough. Other road vehicles can contact the same hazard; solid tires and tracks do not acquire a pneumatic puncture.

When containment ends, the strip becomes harmless before it folds away. Police vehicles remain real objects through withdrawal; nearby cars are not erased just to clear the tactical state.

## Saves and existing campaigns

The cordon is transient pursuit equipment. Loading a checkpoint rebuilds ordinary world and pursuit state without saving a frozen roadblock into the street. Actual tire damage remains part of the vehicle's existing saved condition wherever that vehicle is retained.

The system uses the existing driving, collision, police, damage, audio and accessibility controls. It does not add a new key binding, a mandatory mission objective or another progression currency.

## Implementation

| Responsibility | Source |
| --- | --- |
| Shared state, geometry and tuning | `game/police-containment.ts` |
| Evidence-based planning, lifecycle and tire contact | `game/core/police-containment.ts` |
| Simulation, dispatch and vehicle integration | `game/core/simulation.ts` |
| Physical roadside equipment and folding strip | `game/render/police-containment.ts` |
| Pursuit status, accessibility and map symbols | `game/ui-containment.ts`, `game/containment.css`, `game/ui-map.ts` |

The new equipment uses shared geometry and bounded instance batches. The presentation reads the simulation's phase, position and strip extension; it does not create its own threat state. The street props use a restrained amber light, with steady output under reduced flashes. The HUD communicates every hazard state in text as well as color.
