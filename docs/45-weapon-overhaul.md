# Arsenal handling and presentation overhaul

This release extends mechanical handling across the conventional equipment catalog and the eight street specials. It also adds heat-seeking launchers, connects both inventories to the same kind of combat feedback, and improves the effects and sound of firing, reloading and impacts.

## Heat-seeking launchers

The **Harbor Launcher** (`rocket-launcher`) and **Marlowe R4** (`roman-candle`) can acquire an eligible vehicle while the player deliberately aims. Hold right mouse, point the controller's right stick, or hold the touch aim pad on the vehicle. Acquisition takes 0.72 seconds of visible tracking. The target bracket fills, acquisition chirps rise, and a green bracket with an ascending double tone confirms the lock. Fire before that confirmation for an unguided shot.

Targets need an active driver, appreciable motion, a burning engine or residual thermal damage. Cold parked vehicles, destroyed wrecks and the player's occupied vehicle are excluded. A narrow acquisition cone and a wider retention cone keep nearby traffic from stealing an almost-complete lock. Target selection never consumes the city's random stream.

Cover removes firing lock immediately. The HUD briefly retains the last visible position, marked **SIGNAL LOST**, without following the vehicle through a building. If visibility does not return, acquisition clears. Holstering, reloading, entering a vehicle, death and recovery clear the hand's lock state.

An acquired missile receives the target identity at launch. It ignites after a short straight departure, accelerates, and follows a capped predictive lead with a limited turn rate. Loss of visibility, heat or the target drops guidance; a missile cannot circle indefinitely to recover a target that has passed behind it. Swept collisions and finite travel still determine the impact. The rocket wake samples the actual flight path rather than drawing a straight line back from the latest heading.

## Handling and animation

All catalog hitscan, projectile and beam firearms now use the mechanical presentation system. Distinct response profiles cover slides, bolts, pumps, break actions, revolvers, rotary feeds, launchers and cells. Street specials also have articulated models and a matching presentation state.

An exactly integrated damped spring controls recoil and settling. Draw transitions, gait sway, support-hand position and reload progress are sampled together so the character and the held weapon share the same action. Rotary mechanisms accelerate and coast using a bounded phase. The original three firearm profiles retain their established timing.

Magazine removal, insertion and chambering use different motion landmarks. Pumps insert shells before racking; break actions and revolvers open, load and close; launchers, cells and heavy feeds have their own opening and seating motion. The simulation remains the sole owner of ammunition transfer, cancellation and cooldown. The render pose cannot reload the weapon early.

Accuracy now recovers after firing. Movement increases spread, sustained shots build bounded bloom, and deliberate aim tightens it. The reticle displays that state; reduced motion keeps its geometry stable. Street automatic fire preserves the fractional cadence remainder instead of discarding it at each simulation tick. The shotgun's central pellet is retained.

## Effects and sound

Conventional muzzle flashes combine a procedural bright core, irregular edges and a softer halo. Suppressed shots, heavy reports, shotguns, electric discharge and flame use different profiles. Smoke has a soft, noisy silhouette. Explosions add shaped combustion and pressure rings. Revolvers no longer eject a case on every trigger pull.

Street specials add bounded instanced flares and pressure rings to their existing effects. Both arsenals share a short-lived scene light for nearby discharges. Projectile bodies, exhaust and sampled wakes follow authoritative positions; visible effects do not create their own damage or collision result. Muzzle clearance is constrained by the physical shot contact.

Recorded reports retain take variation and gain new family-specific pitch, distance filtering, cover muffling and a restrained nearby-facade reflection. Local mechanical tails are quiet enough to sit behind the report. Distant enemies do not produce handling sounds beside the listener.

Reload sounds follow simulation phase for both inventories, including shell insertion, cylinder/breech handling, heavy feeds and powered cells. Reload and handling voices cancel on the appropriate interruption, and pausing clears scheduled combat tails. Resuming does not replay missed reload stages or acquisition chirps.

The HUD identifies the current reload operation, shows low ammunition, and confirms successful special-weapon hits as well as conventional hits. Launcher controls and eligibility are described in the in-game handbook.

## Correctness and resource limits

Street explosions now carry explosion damage attribution and electricity carries electric attribution through vehicle damage hooks. Direct rocket contact and its blast are resolved together so an actor's brief damage immunity cannot swallow the blast. The player's armor participates in self-inflicted special-weapon blast damage through the shared damage function.

Street weapon collision now uses each vehicle model's actual width, length and height, with a size-aware candidate margin. Long buses and trucks no longer lose the outer portion of their hittable body, and motorcycles no longer inherit a generic car footprint. Both launchers use the same missile height for acquisition, muzzle clearance and flight, so a lock and its rocket agree about low cover. A physical direct impact retains its contact damage even when the target's center is outside the splash radius or sheltered from the blast.

Street firing respects death, recovery and stun. Already-launched projectiles continue resolving. Both projectile collections are bounded at 24. Effects use finite pools, shared geometry/materials and instanced batches; trails discard retired flight histories. Low graphics trims active and future special-effect density while preserving readable cores.

Reduced flashes applies immediately to existing effects, including during pause. Reduced motion suppresses cosmetic handling, airborne particles and decorative projectile rotation while preserving physical projectile travel and useful static cues. Model skeletons, transient voices and effect resources are released through their existing lifecycle.

Target locks, bloom, interpolation and presentation state are transient. Existing inventory and checkpoint formats are unchanged; restoring a save does not restore a live target lock or a partially played animation.

## Release verification

The existing full regression suite completed with **606 passed, 0 failed** during integration. Focused combat and dual-inventory suites passed again after the final collision changes (**54 passed**). The merged wardrobe/weapon model and presentation suites also passed (**20 passed**). TypeScript and the production build passed with the concurrent clothing changes included.

The repository owner explicitly approved additional focused targeting and handling regressions. All **39 new tests passed**. `tests/weapon-targeting.test.ts` exercises the two real firing paths, including thermal eligibility, acquisition and retention, cover and target loss, guided turn/range bounds, swept collision, close-cover placement and vehicle footprints. `tests/weapon-handling.test.ts` checks actual shot trajectories as aim, movement and bloom change, release recovery, holster/ammunition behavior, frame-rate-independent mechanical recovery, pause and reduced motion, inertia, and skinned reload geometry returning to rest. No CI jobs or triggers were added or expanded.

The available visible browser reached the public game's page but reported that WebGL 2 was unavailable. Local development URLs were also unreachable from that browser. Consequently, this release has no claimed live visual or listening acceptance, and the new GLSL effects have not been accepted against a rendered frame in this environment. Static review corrected a negative-base GLSL power expression, effect light-count changes, near-cover flash clearance and immediate accessibility preference changes.

The release includes the concurrent Brass & Iron restocking, keyboard access and return-visit improvements, along with clothing stores and persistent protagonist wardrobes. Weapon animation integrates with the clothed character models.
