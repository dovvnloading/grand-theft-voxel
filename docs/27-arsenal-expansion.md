# Expanded arsenal and field gear

## Implemented scope

The playable arsenal grows from three firearms to **41 weapons and four usable field items**, plus unarmed combat. All 45 equipment entries are available through the real inventory, carry finite resources where appropriate, have individually distinct voxel geometry, and use the authoritative fixed-step simulation. This is 42 additional equipment entries.

Rockstar documents eight weapon-wheel categories in GTA Online: [official category reference](https://support.rockstargames.com/articles/5RexdOv7TNhoMQhlTW9vSO/how-to-set-default-weapons-in-the-weapon-wheel-for-gta-online). This game uses eight combat families plus a field-gear category. Names, geometry, tuning, procedural sounds and code are original; no Rockstar assets are copied. There is no claim to match the continuously changing GTA Online weapon total.

## Controls and access

Open **Arsenal** with **B**, the on-foot HUD button, or **D-pad Up**. Gameplay, ongoing effects and dialogue pause while the category browser is open. Use mouse/touch, arrows or D-pad to browse and Enter/A to equip. Escape/B closes it. Number keys 1–4 retain unarmed, Rook Sidearm, Switch Compact and Dock Scattergun; V/D-pad Right cycles the full inventory. X/D-pad Down reloads. Shortcuts yield to custom bindings. Inventory transitions clear held attack and buffered inputs.

All equipment is supplied in the existing sandbox loadout. The yard locker retains its existing $35 restock, clear-pursuit requirement, checkpoint transaction and mission-vehicle eligibility rules. It replenishes consumed ammunition and field items. This change does not introduce an unlock economy or claim campaign-wide balance playtesting.

## Street-supply arsenal alongside the catalog

The game also keeps the eight-weapon street-supply arsenal: Mercer P9, Quay M12, Wesl Double, Third Rail, Millwright, Marlowe R4, Dock Charge and Undertow. Players earn these through story progress and city pickups, and the **Street weapon locker** (**L**, pause menu, or right-stick click on foot) shows their access and resupply routes. The two systems share one trigger hand:

- **Shift+1–8** draws a street weapon you own. **1–4**, **V** and the Arsenal picker select catalog equipment, and **0** holsters everything.
- Drawing from either system holsters the other, and selecting a catalog slot (unarmed included) puts a street weapon away. One press can never fire both, and a restored checkpoint always has at most one weapon drawn.
- Street weapons report through the catalog's injury path (`damageNpc`), so they produce the same hit reactions, blood and impact events. Their gunfire also feeds the same crowd panic, guard alarm and witness reporting.
- The street arsenal sends its presentation as `weaponFx`, which leaves the catalog's `effect` receipts unambiguous for both renderers and both audio paths.
- Catalog reports, launches, blasts, stun arcs, reloads and stone or metal bullet contacts play the recorded ElevenLabs weapon takes in `public/audio/arsenal`. Suppressed fire and the flame stream keep their synthesized cues, and every recorded cue falls back to the synth if a file is unavailable.

`tests/dual-arsenal.test.ts` covers the hand-off, the shared reaction path and checkpoint restore. `tests/input.test.ts` covers both hotkey sets.

## Complete roster

Values are fictional arcade tuning. Shotgun damage is per pellet; melee does not consume ammo. The item damage field means restoration amount for health, armor and repairs.

| Family | Equipment | Mode | Magazine / reserve | Role |
| --- | --- | --- | ---: | --- |
| Handguns | Rook Sidearm | hitscan | 12 / 72 | Reliable semi-auto. Accurate follow-up shots and a quick reload. |
| Compact automatics | Switch Compact | hitscan | 30 / 150 | Hold to fire. Fast close-range pressure with a modest magazine. |
| Shotguns | Dock Scattergun | hitscan | 6 / 30 | Seven-pellet spread. Hits hard up close; effectiveness falls with distance. |
| Close quarters | Wharf Knife | melee | Unlimited | Fast, narrow strikes. Quiet and useful only at arm’s reach. |
| Close quarters | Boardwalk Bat | melee | Unlimited | Wide sweeping strike. Pushes close targets back. |
| Close quarters | Yard Crowbar | melee | Unlimited | Measured swing with strong impact against vehicle panels. |
| Close quarters | Watchman Baton | melee | Unlimited | Low-damage strikes briefly stun a living target. |
| Close quarters | Breaker Hammer | melee | Unlimited | Slow overhead blow. Heavy knockback and strong vehicle damage. |
| Close quarters | Canal Machete | melee | Unlimited | Long, broad sweep with a deliberate recovery window. |
| Close quarters | Timber Hatchet | melee | Unlimited | Compact, forceful strike. More damage, less reach than a bat. |
| Handguns | Watch Service | hitscan | 17 / 68 | Larger magazine and steadier range; lower damage than the Rook. |
| Handguns | Vesper Pocket | hitscan | 8 / 48 | Small magazine, quick handling and short reach. Quiet report. |
| Handguns | Union Heavy | hitscan | 8 / 40 | Hard-hitting deliberate shots with a pronounced kick. |
| Handguns | Mercer Six | hitscan | 6 / 36 | Six powerful shots. Slow cycling and a long reload demand care. |
| Handguns | Triplet Pistol | 3-round burst | 18 / 72 | One press commits a three-round burst. Each round spends ammunition. |
| Handguns | Arc Stunner | hitscan | 1 / 12 | Short electric pulse incapacitates living targets with minimal injury. |
| Compact automatics | Alley Micro | hitscan | 24 / 120 | Very fast automatic fire. Wide spread and a short effective range. |
| Compact automatics | Zip Machine Pistol | hitscan | 20 / 120 | Pocket automatic. Fast reload, small magazine and sharp spread. |
| Compact automatics | Hush Compact | hitscan | 24 / 96 | Controlled automatic fire with reduced noise. Hits still draw witnesses. |
| Compact automatics | Mariner Drum | hitscan | 60 / 120 | Sustained close-range fire. Large magazine, long reload and broad spread. |
| Rifles | Meridian Carbine | hitscan | 30 / 90 | Balanced automatic rifle with tighter spread and useful street-length reach. |
| Rifles | Foundry Assault | hitscan | 30 / 90 | Heavy automatic fire. More punch and wider spread than the carbine. |
| Rifles | Signal Three | 3-round burst | 24 / 96 | Precise three-round groups. A pause follows each committed burst. |
| Rifles | Kestrel Bullpup | hitscan | 36 / 108 | Compact fast rifle. Trades per-shot damage for rate and a deeper magazine. |
| Rifles | Breakwater Battle | hitscan | 12 / 48 | Semi-auto heavy rifle. Strong precision hits with a limited magazine. |
| Shotguns | Rivet Double | hitscan | 2 / 24 | Two shells and a broad ten-pellet fan. Strongest at close range. |
| Shotguns | Breach Auto | hitscan | 10 / 30 | Hold for repeat six-pellet blasts. Lower damage and a lengthy reload. |
| Shotguns | Channel Slug | hitscan | 5 / 25 | One heavy hit per shot. Narrow aim replaces the pellet spread. |
| Precision | Lookout Marksman | hitscan | 10 / 40 | Rapid semi-auto precision. Less stopping power than the long rifles. |
| Precision | Northline Scout | hitscan | 5 / 25 | Accurate long-range shots with a clear recovery between trigger pulls. |
| Precision | Seawall Heavy | hitscan | 3 / 15 | Long-range, high-impact shot. Slow recovery, three-round magazine. |
| Heavy weapons | Dockwatch Support | hitscan | 80 / 160 | Sustained automatic fire. Long reload and a broad firing pattern. |
| Heavy weapons | Cyclone Rotary | hitscan | 150 / 150 | High-volume automatic fire. Rapid ammo drain, broad spread and heavy noise. |
| Heavy weapons | Harbor Launcher | projectile | 1 / 4 | Visible rocket detonates on contact. Blast affects nearby people, vehicles and you. |
| Heavy weapons | Furnace Projector | beam | 60 / 120 | Hold for a short fire stream. Ignites exposed targets and leaves a burning patch. |
| Throwables | Quay Grenade | throwable | 1 / 5 | Timed explosive. The fuse gives moving targets and the thrower time to escape. |
| Throwables | Snap Grenade | throwable | 1 / 5 | Detonates on impact. Smaller blast and lower damage than a timed grenade. |
| Throwables | Ember Bottle | throwable | 1 / 5 | Shatters on contact and leaves a burning area. Fire can be extinguished. |
| Throwables | Fog Canister | throwable | 1 / 5 | Temporary smoke screen interrupts sightlines. Does no damage. |
| Throwables | Dazzle Canister | throwable | 1 / 5 | Brief area stun. Targets behind solid cover are protected. |
| Throwables | Arc Charge | throwable | 1 / 5 | Small contact burst deals modest damage and a longer electric stun. |
| Field gear | Field Medkit | utility | 1 / 2 | Restore 45 health. A full-health use does not consume a kit. |
| Field gear | Ballistic Vest | utility | 1 / 2 | Restore 75 armor. Armor absorbs part of incoming injury. |
| Field gear | Roadside Tool Roll | utility | 1 / 2 | Restore 45 condition to a nearby damaged vehicle. Cannot revive a wreck. |
| Field gear | Safety Extinguisher | utility | 50 / 100 | Hold for a cooling jet. Clears burning patches and burning targets. |

## Behavior and reactions

- **Melee:** directional arcs, range limits and cover checks; short implements hit one target and broad swings catch up to three. Heavy implements produce larger impulses. The baton adds timed electrical stun. Existing unarmed mission behavior is retained.
- **Ballistics:** nearest physical contact owns damage, tracer endpoints and material feedback. Shotgun pellets aggregate per victim. Burst rounds fire on separate ticks and each consumes ammunition; switching, dodging, reloading, boarding or stun cancels the remainder. Shared recovery prevents weapon switching from bypassing cadence.
- **Projectiles:** rockets travel with swept collision; fused grenades stop at cover and detonate on their timer. Contact grenades, bottles and shock charges activate on collision or ground impact. Already-launched ordnance continues after the player boards a vehicle.
- **Explosions:** distance falloff affects exposed pedestrians, actors, vehicles and the thrower. Buildings block blasts. Safe and riding mission actors remain protected. Vehicles use their existing resistance and wreck/evidence behavior.
- **Fire:** the projector and bottles ignite targets and create temporary ground hazards. Burn status follows the target and deals damage over time. An aimed extinguisher removes nearby fire and burning statuses through clear space; both successful and empty sprays have directed visual feedback.
- **Smoke:** temporary clouds interrupt guards, police reacquisition and visual witnesses. Bullets and sound pass through smoke. Rendered guard sight cones use the same smoke state.
- **Electricity:** the stunner, baton, flashbang and shock charge cause timed incapacitation; affected vehicles brake and cannot accelerate. Stun and burn have distinct visual markers without false blood effects.
- **Field gear:** medkits restore 45 health, vests restore 75 armor (capped at 100), and tool rolls restore 45 vehicle condition. Repair requires a nearby stopped vehicle and clear space; wrecks cannot be revived. Armor absorbs 70% of injury until exhausted across melee, blast, fire, traffic and collision routes. Ineffective item use consumes no charge.

Panic, actor stuns, civilian knockdown/recovery, vehicle damage and recovery are simulation-owned. Presentation consumes event receipts and authoritative state. Held models use aiming, reload, recoil, swing, throw and use poses; feedback includes material impacts, blood preferences, persistent fields, status markers and family-specific procedural sound.

## Limits and persistence

| System | Limit / policy |
| --- | --- |
| Moving ordnance | 24; an over-cap launch does not spend ammunition |
| Fire/smoke fields | 16; oldest field is replaced |
| Burn/stun statuses | 64; same target/status refreshes instead of multiplying |
| Arsenal rendering | One additional instanced batch; 384 instances high / 160 low |
| Existing impacts | Existing three bounded batches retained |
| Legacy migration | Complete three-weapon inventories gain defaults for new gear |
| Modern combat save | Version 2 marker, equipped item, full ammunition map, armor |
| Transient state | No ordnance, fields, statuses, recoil, reloads, bursts or held inputs persisted |

Missing old combat data still restores an unarmed loadout. Unknown weapons, incomplete modern maps, unsupported versions, unexpected fields, nonintegral ammo and invalid armor are rejected. Checkpoints never alias live ammunition. Recovery clears transient combat and presentation.

## Critical review and acceptance

The review addressed concrete defects rather than accepting catalog size as evidence of completion:

| Finding | Correction |
| --- | --- |
| Legacy three-gun inventories failed expanded-map validation | Explicit migration preserves original equipment and ammunition, with defaults for new entries; modern saves remain strict |
| Rapid attacks collided with old injury immunity windows | Civilian firearms and knife strikes, plus authored NPC flame hits, respect the new weapon cadence while rejecting duplicate delivery |
| Repeated flash stun could skip the fall animation | A fresh civilian stun resets fall progress; recovery and repeat use are covered by regression tests |
| Stun still allowed misleading movement flags or dodge | Stunned players cannot initiate movement, unarmed attacks, or dodge |
| Armor and utility behavior had incomplete routes | Armor covers all player injury routes; repair rejects moving and wrecked cars; successful extinguisher feedback retains its aiming direction |
| Smoke and protected mission actors needed simulation checks | Smoke blocks relevant AI sight; safe/riding actors stay protected; sound and bullets keep their own rules |
| Equipment could separate from a reacting body | Held geometry follows the character reaction frame without drift or changing neutral muzzle alignment |
| Throwables/items overrode their reload arm poses | Reload takes priority over family action poses |
| Item descriptions were hard to inspect before selecting | Named preview highlighting follows hover and keyboard/controller focus; every row shows its function, including on touch |
| Mobile text and guidance were too small or device-inappropriate | Larger secondary text, 44-pixel category/close targets, and coarse-pointer tap instructions |
| Arsenal could reject a keypress immediately after exiting a car | Input mode now synchronizes after simulation transitions and screen changes; acceptance keeps the immediate keypress |
| Fire resembled loose debris and spray resembled dashed rays | Grounded ember beds, smaller paired flames, irregular mist, and surface contact clouds within the existing rendering pools |
| Screenshots missed short-lived action states | Acceptance captures immediate firing, projectile flight, and later impact separately |

The browser review also checks inventory descriptions, mobile text and tap targets, fire-field readability, and extinguisher spray shape. The arena imports the same geometry and effects modules as the game; it is not a set of presentation mockups.

Run `npm test`, `npm run build`, and `npm run vehicles:qa`. For browser evidence, install Chromium with `npx playwright install --with-deps chromium`, then run `npm run arsenal:qa`. The `/scripts/arsenal-qa/` bench imports real simulation/rendering modules and never reads or writes player saves. GitHub Actions preserves its report and screenshots as `arsenal-browser-evidence`. The engine workflow calls browser acceptance in parallel with the simulation/build audit, and Pages deployment requires both jobs to succeed.

Browser acceptance is distinct from CPU geometry and simulation tests. Chromium evidence establishes the tested WebGL shader behavior, action responses, inventory access, pause and layout. Authored mission NPC overlays and smoke-clipped guard cones do not have isolated browser fixtures; their AI behavior is covered by simulation tests and their rendering is reviewed in code. These checks do not establish performance on every mobile GPU or replace subjective listening and campaign balance playtesting.

### Verification results

- `npm test`: 306 tests passed, zero failures or skips.
- `npm run build`: TypeScript, production build, and corresponding-source packaging passed.
- `npm run vehicles:qa`: zero failures across 177 models, 531 wall impacts, 1,416 entry/exit pairs, 1,152 reserved-placement cases, and six seeded city simulations totaling 64,800 ticks.
- Chromium 156 / software WebGL: **49 rendering cases passed**, plus full-game desktop hover/equip/fire and true-touch mobile equip/use. **Zero runtime, shader, console, or resource errors; 52 captured images.** The desktop LMG fired through its actual input binding and spent ammunition; the mobile armor kit applied 75 armor and spent its charge. [Passing implementation checks](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/46758349114) · [Complete browser report and captures](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/46758349114/artifacts/15545784867).

### Captured examples

The following captures show the actual game models and effect modules in the acceptance arena.

![All 45 modeled weapons and field items](screenshots/arsenal/gallery.png)

- [Grounded fire and affected civilians](screenshots/arsenal/fire.png)
- [Extinguisher mist meeting the vehicle](screenshots/arsenal/extinguisher.png)
- [Desktop item preview and functional summaries](screenshots/arsenal/desktop.png)
- [Touch inventory with readable rows and tap guidance](screenshots/arsenal/mobile.png)
