# Lifeline — Vesper Power & Light

**A connected city utility system · Player guide and implementation record**

Vesper Bay has six physical district substations. Every circuit has a local supply, a finite feeder capacity, equipment condition, and a small set of neighboring tie lines. The player can isolate a district, borrow a neighboring supply, reduce demand, repair damaged equipment, and reconnect local mains. Those choices change the actual street lighting, signal behavior, nighttime police sight, and passive business income.

The system belongs to the existing city. It is available between assignments after the opening job, with the ordinary campaign and activity ownership rules still in force. It does not replace a story objective or clear a wanted description.

## Find the cabinet

Open **Pause → Lifeline** to inspect the network. Select a district to see its supply, equipment condition, feeder load and capacity, current source, backup links, and restoration status. The dispatch record retains the most recent changes. A route button marks the selected cabinet’s street position.

The board is readable anywhere. Operating a switch requires standing on foot within **3.1 world units** of that district’s console, with a clear physical approach. Use the ordinary interaction control at a cabinet to open its board. The same controls work through the game’s keyboard, controller, and touch menu handling.

| Cabinet | Street position | Console position | Local capacity | Nominal demand | Connected districts |
| --- | --- | --- | ---: | ---: | --- |
| Breakwater | −120, −70 | −120, −67.2 | 112 | 64 | Low Ward, Switchyard |
| Low Ward | −121, −230 | −121, −227.2 | 92 | 70 | Breakwater, Municipal Core, Switchyard |
| Switchyard | 374, −308 | 374, −305.2 | 138 | 76 | Breakwater, Low Ward, Blackglass |
| Municipal Core | −120, −468 | −120, −465.2 | 116 | 57 | Low Ward, Crown Hill, Blackglass |
| Crown Hill | −280, −626 | −280, −623.2 | 156 | 64 | Municipal Core, Blackglass |
| Blackglass | 440, −626 | 440, −623.2 | 110 | 85 | Switchyard, Municipal Core, Crown Hill |

Coordinates are world X and Z; north is negative Z. Capacity and demand use fictional game units, not a real electrical model. The board shows the current values: demand rises toward its nominal value at night, and damaged equipment reduces capacity.

## Five decisions at a cabinet

### Isolate district

Opening the local breaker removes that circuit’s supply. Other districts that are drawing through it also lose their feed. A deliberate interruption of healthy equipment can be reported through the existing witness system; opening the board does not grant immunity from a pursuit.

Isolation is also the first step in a repair. Isolating already damaged equipment does not itself create the same healthy-circuit interference report.

### Restore local feed

This reconnects the district to its own mains. Damaged mains must be repaired first, and a tripped breaker must cool or be serviced. Reconnecting a local source can remove load from a neighboring feeder and bring dependent districts back.

### Essential supply only

This toggle reduces the circuit’s demand to **44%** of its normal current demand. The district receives at most **48% supply**, which dims its lighting and reduces its passive business earnings. The released capacity can make a neighboring backfeed sustainable. Disabling conservation restores the normal demand immediately, so check the upstream load first.

### Borrow a neighboring feed

The receiver switches to one of its physically connected neighbors. Its load travels through that source and every upstream circuit in the path. Connections can form chains; a broken upstream feed affects the districts downstream of it.

The board previews the actual candidate connection. It reports a viable reserve, identifies the circuits that would overload, or explains that there is no live source or that the connection would form a loop. The simulation rejects loops and dead-end connections. An overload remains a player choice: the resulting brownout gives a limited window to move, shed demand, or change the routing before protection trips.

The selected receiver’s cabinet is the place to make this change. Selecting another district on the board does not give remote access to its switches.

### Service the equipment

First isolate the cabinet, then clear the pursuit. Begin service and remain still for **eight seconds** of active gameplay. Movement, combat, injury, or losing access interrupts the work. The cabinet stays isolated after an interruption and after a successful repair.

A completed repair restores the equipment and clears heat and protection timers. **Reconnect local mains afterward** to restore the district’s supply. A naturally worn fault pays one **$120 utility stipend** when the player repairs it. Damage caused by impacts or weapons is ineligible; repairing player damage is free but does not generate income. Municipal maintenance does not pay the player.

## An example: save the clinic streets without tripping the docks

Low Ward has the first naturally scheduled wear fault. Its local supply fails, but a neighbor may still be available. At Low Ward’s cabinet, inspect the Breakwater and Switchyard alternatives. The preview includes the receiver’s added load; the source’s existing demand still matters.

One option is to borrow a feed immediately and accept the short overload window. Another is to first visit the source district and select essential-only demand, then return and close the Low Ward tie. A third is to isolate Low Ward, carry out the eight-second repair, and restore its own mains. Each route uses the same network state and changes the streets while the player works.

If the player leaves an overloaded source alone, its heat rises until the breaker trips. The source and its dependent districts then lose supply. The board’s protection countdown comes from the actual remaining heat margin and overload, rather than a fixed dramatic timer.

## What changes on the street

| Existing system | Power-grid consequence |
| --- | --- |
| Street and building lighting | District supply dims or extinguishes electrically supplied night lighting. Sky light, vehicle lamps and independent emergency effects retain their own behavior. |
| Traffic signals | A complete outage turns the district’s signals dark. Traffic uses the existing all-way-stop right-of-way system. Brownouts retain signal control. |
| Road enforcement | The player’s dead-signal obligation matches the NPC stop rule; the road-control readout identifies the fallback. |
| Ground police sight | Darkness reduces new visual contact at night. Close contact, working vehicle lamps, headlight illumination, muzzle flashes, fires and emergency lights can still expose the player. |
| Police evidence | Existing descriptions, wanted levels, evidence and searches remain. Power loss does not erase a report. |
| Owned businesses | Passive earnings follow the supply at the business’s physical desk. Reduced or absent power affects income without deleting ownership, the ledger, or access to the activity. |
| Physical damage | Gunfire, sufficiently strong vehicle impacts, and nearby unobstructed explosions can damage the substation cabinet. Equipment condition and outages use the same network. |

The reduced police sight applies to ordinary ground and foot observations in the affected city district. It is not invisibility, and it does not disable separate aircraft or marine enforcement. The December finale does not receive this nighttime police sight reduction.

## Faults, recovery and saved consequences

Natural wear is scheduled during eligible free roam with no pursuit. The first fault becomes eligible after **150 seconds** of that free-roam time; subsequent natural faults use a **660-second** interval. The director waits while the grid already has a failed, isolated, or tripped circuit. It does not force a new outage during an active story scene or replace the player’s current activity.

An overloaded breaker cools for **55 seconds** after tripping, then returns to a viable local feed. Damage and manual isolation schedule a **210-second municipal restoration** fallback. These clocks advance in the simulation; menus pause them. Municipal restoration returns equipment to local mains without awarding a stipend. A deliberate essential-only setting is retained.

Circuit settings, equipment condition, heat, protection and recovery timers, natural-fault eligibility, repair statistics, and the bounded dispatch record are additive checkpoint state. Older saves start with the healthy six-circuit network. Active repair work is transient: saving and resuming cannot complete an unattended repair. The main checkpoint integration preserves utility consequences through ordinary saves and recovery.

## Interface and implementation

The field board is a responsive municipal circuit sheet, with charcoal switchgear, a bone field copy, cool-blue circuit ink, and coral or red fault markings. Six HTML buttons sit over an SVG connection diagram; selected, powered, and broken links read from the simulation. Every state has a text label as well as a color. Buttons follow the existing menu focus and controller navigation. Dynamic node labels, receipts, route previews, and history use DOM text content. The board adds no remote service or new asset download.

The implementation is separated into the following responsibilities:

| Module | Responsibility |
| --- | --- |
| `game/power-grid.ts` | Authored substations, shared types, cached six-node flow solution, read-only views and route previews |
| `game/core/power-grid.ts` | Physical access, commands, repair work, faults, heat, automatic recovery, event damage and notices |
| `game/render/power-grid.ts` | Authored cabinet models, condition and status presentation |
| `game/ui-power-grid.ts`, `game/power-grid.css` | Dispatch board, node selection, accessible control presentation and receipts |
| Existing lighting, traffic, police and business modules | Their own behavior, using the shared supply lookup |
| Existing checkpoint and application modules | Validation, persistence, interaction ownership and menu routing |

The flow solver visits six authored nodes and caches its answer by grid revision and simulation second. Rendering and traffic read that shared result; they do not independently decide whether a district is powered. No general-purpose electrical solver, building-interior shutdown, regional grid, utility-worker pathfinding, or citywide geometry rebuild is implied by this system.

No new automated tests, assertions, or CI checks were added for this feature. The release handoff records the validation actually performed and the publishing workflow’s result. Browser work, gameplay review, and additional headless checks follow the repository’s explicit approval rules.
