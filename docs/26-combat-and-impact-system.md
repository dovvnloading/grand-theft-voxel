# Combat, blood and pedestrian impacts

For the subsequent weapon animation, blood, sound and visual-bench improvements, see [Combat presentation polish](27-combat-presentation-polish.md). The delivery record below describes the original system implementation.

## Delivery status

Implemented on `codex/blood-and-impact-system` in [PR #7](https://github.com/dovvnloading/grand-theft-voxel/pull/7), starting from `91954c2`. The PR was opened before implementation and received separate simulation and presentation checkpoints. This record describes the implemented behavior and the remaining visual acceptance work.

Simulation, input, persistence, effects lifecycle and vehicle regression checks pass. Actual browser rendering and listening checks remain open: the connected browsers could not reach the workspace, and the supported managed preview command returned `preview relay unavailable`. Compilation and CPU tests do not establish GPU shader correctness, visual quality, audio balance or browser frame rate. Keep the PR in draft until those checks can be completed in a WebGL 2 browser.

## Playing the system

New games and legacy saves start unarmed. All three firearms are available in the equipment panel; selecting one changes the existing attack action from a strike to a shot. The original unarmed encounter remains playable. Switching equipment and attacking in the same tick cannot accidentally apply both melee and firearm damage.

| Action | Keyboard / mouse | Standard gamepad |
| --- | --- | --- |
| Aim | Mouse | Right stick |
| Fire / strike | Left click or F | RT on foot |
| Select equipment | 1 unarmed, 2 sidearm, 3 compact, 4 scattergun; clickable HUD slots | D-pad left selects unarmed |
| Cycle weapon | V | D-pad right on foot |
| Reload | X | D-pad down on foot |
| Restock at the yard | E | Y |

Reload and cycle are rebindable. Number shortcuts yield to existing user bindings. Driving retains RT acceleration and D-pad radio controls; R remains the radio key and Q the companion command. Touch adds Weapon and Reload buttons, with the attack label changing between Fire and Strike. Input edges survive render frames with no simulation tick and are cleared at menu transitions.

On foot, within seven metres of the Rook & Venn repair point and with a clear path to it, a player with missing ammunition can restock for **$35**. Pursuit must be clear and the full price available. The purchase restores full magazines and starting reserves without removing surplus reserves, cancels an active reload, and commits inventory and cash together. The browser saves the resulting checkpoint. A full loadout cannot be charged twice. If the active job has a missing or wrecked required vehicle and cannot commit a new checkpoint, the locker blocks the purchase before changing cash, ammo or reload state. Story and city interactions take priority when they overlap the service.

### Weapon tuning

These values are fictional arcade tuning in game units. Damage falls with distance; scattergun pellets aggregate into one damage event per victim per shot.

| Weapon | Trigger | Magazine / starting reserve | Reload | Shot interval | Range | Base damage |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| Rook Sidearm | Press per shot | 12 / 72 | 1.25 s | 0.27 s | 48 m | 34 |
| Switch Compact | Hold for automatic fire | 30 / 150 | 1.65 s | 0.095 s | 42 m | 18 |
| Dock Scattergun | Press per shot | 6 / 30 | 2.10 s | 0.78 s | 29 m | 7 × 16 |

An empty magazine starts a reload when reserve ammunition is available. Weapon changes and entering a vehicle cancel unfinished reloads without creating or losing ammunition. Switching cannot bypass the shared shot cooldown. Firearms are disabled while driving or recovering.

## Authoritative simulation

The existing 60 Hz fixed step owns damage, ammunition, pedestrian state and consequences. Rendering consumes events and cannot inflict damage. Combat uses its own seeded random stream, so spread does not consume the city's traffic RNG and presentation settings do not change outcomes.

| Module | Responsibility |
| --- | --- |
| `game/weapon-catalog.ts` | Immutable fictional weapon definitions and selection order. |
| `game/core/combat.ts` | Trigger cadence, ammo, reloads, snapshots and nearest-hit rays. |
| `game/core/pedestrian-impact.ts` | Shared swept vehicle contact against a rounded pedestrian and the actual oriented vehicle footprint. |
| `game/core/crowd.ts` | Seeded sidewalk routes, panic, injury, recovery, body lifecycle and civilian attribution. |
| `game/core/actors.ts` | Authored guards and companion reactions, shared melee damage and mission safeguards. |
| `game/core/simulation.ts` | Player injury, vehicle damage, wanted consequences, supply service and system ordering. |
| `game/render/violence-effects.ts` | Bounded blood, particles, pools, trails, tracers and muzzle flashes. |

Firearm rays stop at the nearest solid world obstacle at projectile height, oriented vehicle body, authored actor or civilian. Wrecks continue to block shots. The muzzle origin is clipped against nearby cover, so a weapon cannot fire through a wall by placing its muzzle beyond it. Misses produce no injury or blood. Seven scattergun rays share one weapon report, muzzle flash and casing. Gunfire damage to vehicles respects model damage resistance and existing disabled-vehicle/evidence behavior, independently of chassis collision cooldowns.

`GameEvent.impact` carries source, victim, instigator, direction, accepted damage, fatality and normalized strength. `GameEvent.shot` carries the clipped trace and flesh/metal/concrete/miss result. Consumers receive monotonically numbered events; duplicate presentation deliveries cannot produce another burst. Firearm sounds play once per trigger rather than once per pellet, and accepted flesh impacts share one audio route.

### Vehicles and pedestrians

Vehicle contacts use translation and rotation between previous and current vehicle poses. Straight sweeps solve the rounded footprint boundary, including corner grazes; turning sweeps use bounded conservative advancement. This covers a fast crossing between ticks rather than requiring a visible overlap at the end of the tick.

Damage scales with approaching speed. Gentle parking nudges separate pedestrians without blood. Cooldowns prevent sustained overlap from damaging every tick. The player's injury gate requires the vehicle's own approaching motion: walking or sprinting into a parked car is harmless. Reactions slide bodies against world obstacles and boundaries rather than through them.

The crowd has at most **256 simulated civilians** and **96 visible instances**, separate from authored mission actors. Civilians panic from violence and approaching vehicles, fall when injured, recover from nonfatal knockdowns and return toward their routes. Parked-car avoidance and predictive vehicle panic also run offscreen. Fatal bodies remain while nearby or visible; a slot can be recycled after **55 seconds** only when both the body and replacement position are away from the player and outside the view. Bodies never become unbounded persistent save data.

### Pursuit and campaign behavior

Living nearby civilians and traffic/police drivers can report gunfire or visible violence. A player-driven pedestrian impact can create wanted heat; an AI traffic injury identifies the AI vehicle and does not blame the player. Shot noise and injury are coalesced into one first report. An ordinary collision's shared timer cannot suppress the first subsequent witnessed assault. Continued incidents can escalate pursuit. The existing P00 driving tutorial retains its protected wanted behavior.

The authored M03 guard's three-strike melee defeat still results in nonfatal retreat. Fatal firearm or vehicle damage leaves the guard down through extraction and checkpoint restore, instead of reactivating retreat AI. Harming Kian uses the existing protected recovery path; it cannot overwrite the safe checkpoint during recovery. Safe or riding companions are protected from direct actor damage.

## Presentation and budgets

Blood is voxel styled: directional droplets, procedural nearest-filtered splashes, ground stains, nearest-facade splats, wound trails and growing pools. Fatal pools follow the falling body for the first three seconds and then remain in place. Fresh stains darken over 22 seconds and fade at the end of their lifetime. Wound trails stop when healed or seated in a vehicle. Particle and stain storage is allocated once and reused in rings.

| Presentation budget | High | Low |
| --- | ---: | ---: |
| Droplets, debris and casings | 320 | 96 |
| Splashes and pools | 256 | 80 |
| Tracers and flashes | 48 | 20 |
| Active wound trails | 24 | 8 |
| Effect render batches | At most 3 | At most 3 |

The batch limit applies to these effects, not to the complete scene or all rendering passes. High-quality splashes last up to 75 seconds and pools 100 seconds; low-quality stains last 40 seconds. Slots may be reused earlier under heavy action. Offscreen effects still age. Checkpoint recovery clears transient feedback, pause freezes it, and disposal releases instanced buffers, geometry, materials and the procedural texture.

The player has distinct firearm silhouettes and aiming, reload and recoil poses. Feedback includes clipped tracers, casings that settle, muzzle flashes, concrete/metal debris, hit confirmation and procedural firearm/reload/body-impact audio.

Blood defaults to **Full**. **Reduced** immediately trims active droplets and splashes and shrinks pools; **Off** clears blood and stops new blood while keeping damage and non-blood shot feedback. Existing reduced-motion settings suppress recoil, camera shake and airborne impact particles. Reduced flashes suppress muzzle flashes and dim tracers. Changes apply while paused as well as during play.

## Persistence

Version 1 checkpoints accept an additive `combat` snapshot containing only `equipped` and the three weapons' magazine/reserve counts. Missing combat data restores the unarmed starter loadout. Unknown weapons, incomplete structures, unexpected fields, fractional/negative ammunition and values above catalog limits are rejected. The live inventory and committed snapshot never share mutable ammunition objects.

Reload timers, trigger latches, hit confirmation, recoil, effect randomness, blood, crowd bodies and transient actor impulses do not persist. Authored downed guards persist as zero-health actors; contradictory guard states are rejected. Existing recovery preserves evidence, payouts and mission progress.

## Validation record

Validated on Node 24 locally; the repository workflow uses Node 22.

- `npm test`: **271 tests passed; zero failures, skipped tests or cancellations**.
- `npm run build`: TypeScript, production bundling and corresponding-source packaging passed. The existing Three.js chunk-size advisory remains.
- `npm run combat:showcase`: generated a self-contained 630,514-byte visual bench with no external requests; the bench also participates in TypeScript checking.
- `npm run vehicles:qa -- --json artifacts/combat-vehicle-qa.json`: passed with **zero failures**, covering 177 road models, 531 wall impacts, 1,416 entry/exit pairs, 1,152 reserved placement cases and six city seeds over 64,800 ticks / 183,960 body samples.
- `git diff --check`: clean.

New coverage includes firearm cadence and ammo conservation, muzzle/cover/vehicle occlusion, pellet aggregation, swept fast and rotating contacts, harmless parked-car contact, civilian lifecycle and offscreen consistency, effect caps/pause/reset/disposal/preferences, input edges and rebinding, mission recovery, legacy saves, invalid snapshots, supply transactions and correct wanted attribution.

### Remaining visual acceptance

Use `npm run dev` and open `/scripts/combat-showcase/`, or run `npm run combat:showcase` and open `artifacts/combat-showcase.html` in a WebGL 2 browser. The [bench guide](../scripts/combat-showcase/README.md) describes six seeded scenes, pause/frame-step and shader diagnostics. It imports the real game modules but has no production entry or player-save access.

1. Inspect every firearm, fatal hit, vehicle crossing and metal impact scene. Confirm muzzle alignment, first-hit clipping, readable direction, grounded splashes and body/pool alignment. Inspect shader diagnostics after every settings combination.
2. Toggle Full/Reduced/Off, both quality levels and reduced motion/flashes during live and paused scenes. Confirm immediate preference changes, stable effect counts, complete replay cleanup and no simulation changes.
3. In the full game, play the opening and M03 using default melee, then test firearms and vehicle impacts. Exercise keyboard, controller and touch; verify HUD readability, reload feedback, interaction priorities and recoil at multiple zoom levels.
4. Listen for clipped or excessive automatic-fire/impact volume, duplicated shotgun reports, and unchanged dialogue/radio behavior. Profile a sustained fight and busy traffic on representative desktop and mobile hardware.

This PR implements player-controlled on-foot firearms, melee/collision injury, crowd reactions and blood presentation. NPC firearm AI, vehicle-mounted weapons, explosives, skeletal ragdolls and dismemberment remain outside this implementation. No browser performance or visual signoff is claimed by the simulation results above.

### Merge-review regression coverage

A fresh witnessed violent incident now refreshes the last-known position at either wanted tier and reactivates search/cooldown independently of escalation. Existing patrols resume with sirens on and stale capture timers are cleared. A shot's damage and noise still coalesce; unwitnessed shots do not restart pursuit. Yard restock and checkpoint capture share a side-effect-free eligibility gate, so wrecked or missing dispatch vehicles cannot produce a false successful purchase. Added regression tests cover both failures, including actual storage round-trips and a successful refill after recovery. The prior validation totals above refer to the pre-review commit; consult the latest PR checks for the new results.
