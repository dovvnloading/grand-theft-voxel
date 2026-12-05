# Vehicle damage and wear

Vehicle condition now includes individual tires, rims, suspension corners, lamp circuits and engine integrity. The shared system applies to the player's vehicles, ordinary traffic, police, rivals and authored road vehicles. It extends the [existing bodywork, fire and suspension systems](38-vehicle-overhaul.md) while retaining each model's dimensions, mass, resistance and driving character.

## Tires fail in stages

Every pneumatic wheel records sidewall integrity, pressure, tread, temperature, remaining rubber, rim condition and suspension condition. A two-wheeler has a front and rear tire; three-axle trucks have six independently tracked wheel positions. Impacts use the struck corner and weapon hits use their actual contact point.

| Condition | What the driver sees and feels |
| --- | --- |
| Wear | Distance, sliding, hard braking, rough ground and prolonged burnouts consume tread. Tires heat under load and cool afterward; grime accumulates on the lower body. |
| Puncture | A damaged sidewall loses air over time. The dashboard warns about pressure loss. Parking stops abrasion, but a puncture continues leaking. |
| Flat | The tire visibly squashes at its contact patch and the affected corner sits lower. Rolling resistance rises, grip and braking fall, and loose rubber slaps against the road. |
| Blowout | A severe strike, failing carcass or hot, badly worn tire can rupture. A pop and warning accompany the sudden loss of pressure; attached rubber ribbons flap as the wheel turns. |
| Shredded tire | Continued travel removes rubber in finite strips. The exposed rim throws road sparks, leaves scoring, and suffers further rim and suspension damage. |

The rubber budget belongs to the wheel: parked wrecks do not continually manufacture tire debris, and an exhausted carcass stops shedding. Tire warmth and dust alone do not request a paid repair.

## Recovering control

A failed front corner pulls the steering; a failed rear tire reduces lateral stability. Bent rims add a beat tied to wheel rotation, and damaged suspension changes alignment. Engine injury also reduces useful power. These effects change the actual shared driving simulation, so NPC vehicles suffer the same physical penalties. Ordinary traffic drivers reduce their desired cruising speed when their running gear is damaged.

After a blowout, ease off the accelerator, use measured countersteering and slow down before attempting a tight turn. The pull and wobble diminish with road speed. Increased rolling resistance slows the car progressively; a failure does not instantly replace its velocity with a lower speed limit. Braking and steering remain available, with bounded penalties that give the driver a chance to regain control. Continuing at speed sheds the remaining tire and damages the exposed wheel further.

The dashboard distinguishes low pressure, a flat, a blowout, wheel damage and running on rims. Tire-flap and rim-scrape sound follow wheel speed and stop when the vehicle stops. Existing engine-fire warnings retain priority.

## Aiming at components

On foot, placing a mouse or touch aim point at a wheel's road position lets a firearm aim down toward that tire instead of always firing at torso height. The nearest actual contact still decides the hit: cover, another vehicle or an intervening body can stop the shot. This assistance does not steer a shot through the car to a hidden far-side tire. Directional controller aiming continues to use the existing firing controls.

A confirmed tire strike prioritizes its sidewall and applies only a small share of that damage to the vehicle's overall condition. Hits near lamp corners can break those lamps independently. Ordinary body hits, explosions, fire and collisions retain their existing damage paths.

## Bodywork and lighting

Directional panel dents, buckled bodywork, scraped paint and fractured windows remain persistent. Fine scrape lines and lower-body road film add wear without requiring separate textures. Damage is rebuilt from the original mesh positions, so repeated updates do not gradually corrupt the model.

The [vehicle breakup pass](56-vehicle-breakup-and-wreckage.md) extends this with staged, detachable bodywork. Mirrors, bumpers, hood and rear panels, and door skins separate according to the damaged side. The shared attachment layout drives both the missing part on the vehicle and its detached debris. Openings expose cabin structure and mechanical detail, and explosions release the remaining attachments into a temporary field of scorched wreckage.

Each headlight and tail light has separate integrity. Lenses have ribs that fracture into attached shards, exposing a dark recess; damaged mounts move with the surrounding bodywork. A broken headlight loses its actual projected beam as well as its glow. The remaining tail light continues to respond to braking when its opposite corner is broken. Glass fragments accompany breakage.

Wheel damage also affects the visible stance: a flat reduces rolling radius, the chassis settles toward damaged corners, and a bent rim wobbles. Steel remains visible beneath the missing rubber.

## Fleet-specific behavior

| Vehicle family | Treatment |
| --- | --- |
| Cars, vans, buses, trucks and emergency vehicles | Independent pneumatic tires, including middle axles where present. |
| Motorcycles and scooters | Front and rear tires with stronger consequences for loss of grip and wheel instability. |
| Tractors and combines | The same damage model uses their actual unequal tire sizes and front- or rear-steering layout. |
| Forklifts | Solid tires wear and their rims/suspension can be damaged; they do not lose air or suffer pneumatic blowouts. |
| Tracked vehicles | Body, engine, lamps and fire remain damageable. Track bogies do not receive pneumatic tire states. |
| Helicopters | Airframe/engine and lamp damage apply without road tires. Engine condition affects thrust and climb; navigation lights, the searchlight and its actual projector reflect their damaged circuits. |

## Repairs and saved vehicles

Repair kits work on a stopped, reachable, surviving vehicle even when its overall condition is high but a component is damaged. Partial repairs improve component condition, patch eligible leaks and restore enough tire material to continue; a full workshop repair restores the shell, lamps, engine and running gear. Recorded distance survives full service. Repair kits do not resurrect an exploded wreck. Extinguishers retain their existing fire-suppression behavior.

Component state travels with vehicle snapshots, including stored and transferred vehicles. Nested wheel and lamp records are copied independently so later driving cannot mutate a stored snapshot. Save version one remains supported: the additional fields are optional, and older saves retain their existing body damage until component state is initialized. Loading validates model-specific wheel identities, ranges and consistent tire states.

## Rendering and scope

Tires, rims and attached rubber ribbons stay in the existing skinned vehicle body. Independent rear-lamp emission stays within its shared material batch. Rubber, glass, sparks and road marks use the existing bounded effects pools, which retain their graphics-quality limits. Reduced Motion suppresses extra wheel flutter/wobble animation; Reduced Flashes continues to govern bright effects. The underlying damage remains the same under those settings.

This is a detailed component-damage layer for the game's planar arcade driving model. Collision footprints remain rigid and body deformation is procedural. Wheels stay attached during ordinary driving damage and detach when the vehicle explodes. Debris uses bounded presentation physics and a finite lifetime; it does not become a permanent obstacle or alter vehicle collision footprints. It does not implement a volumetric soft-body vehicle solver or reproduce a particular real tire's engineering behavior.

Implementation validation used the existing TypeScript and vehicle rendering/presentation suites, including fleet geometry budgets, animation envelopes, repairs, lamps and resource disposal. No new test cases or automatic checks were added. Release-specific gameplay review and deployment results belong in the release pull request.

Core behavior is in [`vehicle-damage.ts`](../game/core/vehicle-damage.ts), [`vehicle-wheels.ts`](../game/core/vehicle-wheels.ts) and [`vehicle-component-targeting.ts`](../game/core/vehicle-component-targeting.ts). Visuals are in [`vehicle-damage-visuals.ts`](../game/render/vehicle-damage-visuals.ts), [`models.ts`](../game/render/models.ts) and [`vehicle-effects.ts`](../game/render/vehicle-effects.ts).
