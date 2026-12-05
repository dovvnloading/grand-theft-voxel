# Vehicle breakup and wreckage

Crash damage now changes the vehicle's silhouette as well as its paint and condition. The existing directional body damage drives a shared attachment layout: small fittings fail first, bumpers sag and separate, panels buckle and open, and severe damage tears away door skins and larger panels. An explosion releases the remaining attachments, leaving a scorched structural shell and a temporary field of recognizable debris.

## Body construction

`game/render/vehicle-breakup.ts` defines stable component IDs, local anchors, dimensions and directional failure thresholds. The mesh and effects renderer use the same definitions. A part's detachment state is derived from the existing saved damage; there are no additional save fields or random failure rolls.

The merged body geometry carries a `vehiclePart` attribute. Complete source pieces receive one tag before baking, so losing a part cannot tear an arbitrary triangle from an unrelated structural block. Detached pieces collapse out of the attached mesh, while retained sills and structural members keep the wreck readable. The damage cache includes the exact detached-part mask, independently of quantized dent buckets.

Passenger cabins use floors, seats and pillars behind the glazing. Thin side skins expose those interiors when lost. Removing a hood reveals an engine and surrounding structure. Burned bodywork adds ash, oxidation and dark creases to the existing vertex colors. These details remain in the existing fleet material batches.

The attachment layout distinguishes ordinary passenger bodies, utility vehicles and two-wheelers. Special aircraft and watercraft retain their own authored hull presentation. Road wheels remain attached through punctures, blowouts and suspension damage; an explosion can separate them without inventing new wheel-loss driving behavior.

## Detached parts and aftermath

One instanced geometry atlas provides folded sheet metal, doors with open window frames, bent bumpers, recognizable tires and rims, mirrors, trim and triangular glass. The detail pass adds ribbed engine blocks with manifolds and pulleys, radiator fins and bent fans, kinked exhaust assemblies, and torn wheel-arch skins. Reinforcement ribs, broken mounting tabs, door hinges and tire tread make the larger scraps recognizable as they tumble. Whole templates are normalized to their physical bounds, including protruding brackets. Instance attributes select the shape and its material response. Donor paint stays on painted skins; embedded metal and rubber retain their own colors. Standalone lamp glass keeps its red or amber tint. Heat fades from glowing seams into blackened, oxidized surfaces.

Fragments inherit vehicle momentum and receive an outward impulse. Large parts tumble independently, bounce, slide and gradually settle. Wheels roll around their local axle, wobble and fall onto their sides; cylindrical support keeps their height stable while rolling. Ordinary detached parts last 14–20 seconds; burned explosion parts last 20–28 seconds, with a three-second fade at the end. Smaller glass, chips and velocity-aligned sparks provide the initial burst. Moving metal makes short contact sparks and scuffs. Hot fragments carry limited flames and soot trails for roughly 8–12 seconds, and leave one scorch when they come to rest. Wind carries the smoke; wet conditions soften the fire and lighten its vapor.

The initial fireball, outward flame tongues, low dust cloud and rising soot have distinct delays within the existing particle pools. This creates a blast sequence without introducing another simulation explosion or a timer outside the effects lifecycle. Reserved slots prevent small chips from replacing the larger parts, and major components can borrow spare chip capacity. When the whole pool is busy, replacement prefers minor, offscreen or older pieces. Tiny chips are dropped if every eligible slot contains a major component.

Major pieces use the existing spatial index for swept contact against solid scenery, including roof support. Contact margins follow the rotated piece's projected bounds; wheels use cylindrical bounds. Scorch and scuff marks retain the supporting surface height. Debris entering water is removed instead of bouncing on an invisible floor. Opaque fragments use a dithered final fade, preserving depth without translucent scraps cutting holes in smoke behind them.

## Body detail and progressive wear

Supported civilian bodies now expose chassis rails and crossmembers beneath their floor pan. Losing front wings reveals retained wheel liners; losing the hood reveals engine runners and a sump. Radiators separate under severe frontal damage, exhausts under severe rear damage, and front wings respond to combined side and front damage. Specialized armor and equipment remain authored structures; explicitly named police wheel arches can separate without inferring removable armor.

Opaque sheet skins have bounded subdivisions for local creases and inward buckling. The original glass and lens strips keep their existing construction. Glazing follows its hinged door, and released door dimensions include the actual cabin-height window frame. Attached geometry and release origins use the same deformation function, preventing a broken part from jumping back to its pristine anchor.

Scraping exposes a brighter steel finish while soot and grime dull clearcoat and reduce metallic reflections. Original geometry, vertex color and finish bytes remain available for exact repair restoration. These changes stay inside the fleet's existing material batches and do not add per-car lights or damage textures.

All effects are presentation only. They do not damage actors, block traffic, change mission collision rules or consume the simulation's random-number stream. Existing ignition escape time, extinguisher behavior and chain-reaction rules are preserved.

## Event accuracy and lifecycle

The simulation's existing event emitter attaches an immutable `VehicleEffectState` to vehicle impacts and explosions. It copies the model, paint, body origin, heading, velocity and nested damage state at the instant of the receipt. Several impacts resolving before a rendered frame therefore retain their own condition instead of borrowing the final state of the car.

`vehiclePreviousDamage` records which attachments were present before the impact. Existing combat and arsenal callers remain responsible for their original impact events; the synchronous damage handoff uses a weak, tick-scoped pending snapshot and does not emit a second receipt. Explosions also retain their velocity before the simulation slows the wreck.

The effects renderer tracks primitive attachment masks. First observation, restored vehicle objects, time reversal and teleports establish a baseline instead of replaying old damage. Repairs restore attached geometry from its original positions. Event deduplication and attachment-state synchronization prevent the same component from being emitted both by an event and by the following render update.

## Performance and accessibility

Pools are allocated once and remain bounded. Shape variation shares one debris draw, and the complete vehicle-effects system retains six instanced effect batches and two pooled lights. Reduced quality lowers the active budgets. Reduced Motion suppresses flying fragments and extra motion while preserving readable static fire warnings; Reduced Flashes governs blast flashes and bright transients. Pause leaves effect age unchanged. Clear and disposal release the same owned resources and reset transient state.

| Pool | High quality | Low quality |
| --- | ---: | ---: |
| Smoke particles | 160 | 48 |
| Fire particles | 88 | 30 |
| Sparks | 192 | 56 |
| Debris, total | 128 | 40 |
| Minimum slots reserved for major debris, within total | 48 | 16 |
| Tire and scorch marks | 192 | 72 |
| Blast waves | 6 | 2 |
| Continuous vehicle sources | 10 | 4 |

Particle capacities are global for the vehicle-effects system. Additional static fire/smoke sprites use bounded source slots. A congested scene recycles existing slots rather than allocating more fragments or lights. Ground-contact effects and hot-fragment trails have separate per-frame budgets; the trail starting slot rotates so one wreck cannot monopolize smoldering effects. Delayed particles, contact state and scorch flags reset on every reuse, and all delays stop while paused.

This pass was developed with source review under `AGENTS.md`. No new tests or automated checks were added. No game, browser, playtest or headless check was started. The normal release-triggered GitHub Pages workflow remains the build and publication gate. Visual playtest findings must be recorded separately if that review is later requested and approved.
