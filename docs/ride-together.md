# Ride Together

Mara and Kian can spend free-roam time together as physical companions. Meet the other lead where they actually are, share a vehicle, take a walk, or ask them to watch your back. Their position, condition and orders remain visible throughout the outing.

## Meet your partner

Open **Pause → Ride Together · Partner**, then choose **Meet Mara** or **Meet Kian**. The panel explains when a story assignment, injury or other commitment prevents an outing. Availability follows the campaign's ordinary character-switching unlock; the independent free-roam shift also supports it.

The invitation marks the other lead's current street position. Someone in a parked car steps out through a clear exit. Go there, leave your vehicle, approach on foot and use the interaction prompt to head out together. An occupied or obstructed meeting place must be cleared before the invitation succeeds.

The partner card shows health, distance, current order and a concrete explanation such as **Getting in**, **Holding position**, **Waiting for you** or **Needs your help**. Open that card to return to the full command panel. **Locate** and **Route to Mara/Kian** point to the companion's actual position. Existing active assignments keep their own objectives.

## Controls and orders

Custom keyboard bindings remain authoritative. These are the defaults:

| Action | Keyboard | Standard controller | Touch / panel |
| --- | --- | --- | --- |
| Join at the meeting | E | Y | USE |
| Alternate follow and hold, on foot | Q | X | FOLLOW / WAIT or the partner card |
| Help a downed partner | Hold E for three seconds | Hold Y for three seconds | Hold USE for three seconds |
| Choose movement or combat stance | Pause → Ride Together | Pause → Ride Together | Partner card |
| Locate a separated partner | Locate on the partner card | Partner panel | Locate |
| End the outing | Part ways in the partner panel | Part ways | Part ways |

**Come with me** keeps the companion a little behind and beside the player. They follow the available walking route, move quietly when the player sneaks, and jog to close a reasonable gap. **Wait here** leaves them at their current position. Orders require the two characters to be within hearing distance; the panel explains when they are too far apart.

**Watch my back** allows defensive help against an actual attacker. **Keep it quiet** stops return fire and leaves travel and waiting behavior intact. The selected movement and stance stay visible in the panel. A traffic stop retains its own secondary action instead of also issuing a companion order.

## Take the same ride

Bring a working road vehicle with an available passenger seat, stop and give the companion time to reach a door. The **Getting in** status changes to **Riding with you** only after they board. They need a real seat: the driver, other physical passengers, police crews and a city taxi fare count against capacity.

When the player gets out, the companion uses a clear exit from the stopped car. A blocked passenger side can require moving the vehicle. A car that is burning, destroyed or hooked to a tow truck is unsuitable for boarding. A two-seat motorcycle is eligible; a one-seat machine is not.

Helicopter passengers board and leave only when the aircraft is grounded at street level. While airborne, the card asks the player to land before an exit or dismissal. Boats and swimming are separate travel modes: the companion waits on land at their real position.

If the player drives away before boarding, the companion does not appear inside the moving car. A large gap makes them stop and marks where to return. Circle back, stop and let them catch up. The same rule makes **Wait here** a useful decision rather than a temporary animation.

## Trouble and recovery

Defensive help begins from a real injury, an incoming shot that passes nearby, or a hostile's committed close attack. A neutral pedestrian, a passing patrol or a pointed weapon alone does not become a target. The companion stops shooting when passive stance is selected or the threat is no longer eligible.

Shots use the same physical obstruction and damage paths as other combat. The partner will not fire through the player, a bystander, another actor, an animal, a car or a wall to reach a target. They can use nearby cover and peek around it, provided an accessible position and clear firing line exist. A small magazine, reload interval and modest support damage keep the player responsible for the fight. Close threats can receive a melee response instead.

Companions can be injured by traffic, combat and hazards. At zero health they become **downed** and keep a visible recovery marker. Approach on foot and hold the interaction control for **three uninterrupted seconds**. Moving, attacking, dodging, releasing the control, taking damage or an interfering stun/fire effect interrupts the attempt. A completed rescue restores **35 health**, rather than full condition.

The panel also offers **Call for medical help** for a downed partner. This ends the outing and provides a **two-minute recovery interval** before another invitation. It is a safe release, not a separately simulated ambulance dispatch. Neither lead can be permanently lost through the companion system.

## Places, jobs and saved progress

Ordinary interiors leave the partner waiting outside; return through the doorway to continue. Story scenes, character handoffs, authored encounters, business shifts, industrial work, races, rampages, rail/coach journeys and island travel have their own actors or transport. Entering those activities ends the outing with an explanation. The player can arrange another meeting afterward. Ordinary city contracts can coexist with an already-started outing, subject to passenger capacity.

Character switching first parts ways safely. A passenger in a moving or airborne vehicle must reach a safe exit before the player can switch. Player recovery or restoring a checkpoint ends the current outing and retains its accumulated records.

The partner file records **outings, time actually spent nearby, combat assists and rescues**. An assist counts a defeated threat the companion helped damage, not each bullet. These are personal records with no cash reward or stat grind.

Continuing a saved game can restore a committed meeting or outing. Spatial state follows the existing checkpoint; accumulated records, current injury and recovery timing follow played time. Saving while a pursuit prevents a new checkpoint therefore does not move the player's retry location forward. Ending an outing does not revive its old invitation on reload. Old saves without partner data start with no arranged outing.

## Maintainer reference

| File | Responsibility |
| --- | --- |
| [partner-types.ts](../game/partner-types.ts) | Versioned progress, transient state, commands and presentation contract. |
| [partner-content.ts](../game/partner-content.ts) | Character lines, status names and bounded tuning values. |
| [core/partner.ts](../game/core/partner.ts) | Invitation, physical companion control, orders, transport, defense, rescue, lifecycle and view. |
| [core/partner-save.ts](../game/core/partner-save.ts) | Strict additive parsing and composition of live records/injuries with checkpoint positions. |
| [core/simulation.ts](../game/core/simulation.ts) | Input, interaction, objective, checkpoint and scene integration. |
| [core/combat-tactics.ts](../game/core/combat-tactics.ts) | Shared bounded cover planning with support for an NPC target. |
| [ui-partner.ts](../game/ui-partner.ts) · [partner.css](../game/partner.css) | Paused command panel, persistent companion card and accessible status messages. |
| [render/renderer.ts](../game/render/renderer.ts) · [ui-map.ts](../game/ui-map.ts) | Correct protagonist/outfit presentation and physical companion markers. |

The companion owns one `incident-local` actor, `partner-mara` or `partner-kian`. Its controller runs after ordinary actor timers, collision and damage. It does not reuse the M03 worker controller. Recruiting the original safe Kian actor preserves the historical extraction snapshot before retiring that body, preventing a duplicate Kian.

`preparePartner` runs before alternate-scene early returns. `stepPartner` handles street behavior afterward. Outgoing support traces explicitly check the controlled player because the shared NPC trace function omits that body. Incoming police, night-fighter and helicopter fire keep their existing hit logic while recognizing the active companion as a valid physical damage recipient.

The optional version-1 partner record is separate from mission actor snapshots. `pose` may describe a physical passenger; `safePose` records the last real clear foot position. **Never put the passenger's vehicle ID into the inactive protagonist bookmark:** that bookmark means driver ownership elsewhere in the game. Saved headings are normalized, counts and durations are bounded, and invalid present records are rejected rather than silently accepted.

Transient paths, targets, tactical plans, magazine/reload state, rescue progress and input latches are reconstructed. Restoration does not search for a replacement spot through nearby walls. If saved transport is unavailable, the safe foot position is used for a holding companion when clear; an unusable scene or obstructed saved footing ends the session with a reason.

This document describes implemented behavior. Build results, runtime observations and release status belong to the accompanying validation and deployment record. The feature adds no test suite, audit script or automatic CI trigger.
