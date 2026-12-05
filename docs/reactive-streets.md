# Reactive streets

Vesper Bay's incidental furniture now responds to driving and combat. A heavy impact can knock down a lamp, gunfire can destroy cover, and a broken hydrant changes the road under the tires. Collision, visible aftermath, sound, lighting and saved state follow one structural-damage record.

## Playing it

Use the existing driving, aiming, firing and melee controls. There is no new mode or key binding. The Field guide describes the system in **Behind the wheel** and **On foot**.

- Direct impacts carry more breaking force than glancing scrapes. Light furniture gives way sooner; lamps, hydrants and substantial stock resist. Heavier vehicles can push through at lower closing speeds, but lose momentum and take damage.
- Hits accumulate until a fixture breaks. Opponents' committed shots damage the exact cover they hit too. Broken fixtures stop blocking movement, navigation and subsequent shots; attached player cover is released.
- Point directly at low furniture with the mouse or a touch aim point to lower a hitscan shot toward it. Horizontal aim stays unchanged. Foreground bodies and solid cover still intercept the shot; existing animal, vehicle-component and cover aim take priority.
- Lamps go dark immediately and fall over about 0.85 seconds, with a synchronized settling sound. The foundation becomes a low socket.
- Hydrants spray for 40 active seconds. Water spreads over three seconds to about five metres, affects tire grip and adds wet tire/footstep feedback. The patch dries over another 50 seconds.
- Forceful witnessed collisions feed the existing reckless-driving system. Existing weapon noise and combat consequences still apply.

For a demonstration, compare a sidewalk bin impact with a direct lamp or hydrant impact, then return on foot to inspect the opening. Save and continue or retry a job: the damage remains. Maintenance takes several active minutes and waits until the area is clear.

## Scope

The production city contains **772 eligible pieces across 13 categories**:

| Fixture | Count | Main response |
| --- | ---: | --- |
| Street lamps | 312 | Hinged pole, sparks, metal/glass sound, complete light shutdown |
| Litter bins | 93 | Tumbling metal assembly |
| Fire hydrants | 86 | Dislodged body, pressure spray and wet ground |
| Benches | 74 | Timber assembly and splinters |
| Service bins | 44 | Plastic body with its authored details |
| Cable spools | 44 | Heavy wooden rolling assembly |
| Bicycles | 25 | Tipping frame and light metal sound |
| Refuse piles | 24 | Separate scattered groups |
| Timber stock | 23 | Moving stock groups |
| Market crates | 21 | Scattered crates and wood fragments |
| Café tables | 18 | Separate table/chair groups |
| Newspaper boxes | 4 | Metal body with paper/glass accents |
| Parasol tables | 4 | Table, chairs and attached parasol |

Phones, trees, planters, noticeboards, building structures and mission equipment retain their authored lifetime. This release covers the original city's incidental furniture. Regional and story geometry still block movement and blast visibility; nearby objects do not become destructible merely through proximity.

## Architecture

`game/street-damage.ts` owns the exact catalog, shared lifetimes and state. `game/core/street-damage.ts` is the sole structural-damage writer. Rendering and audio consume records without writing gameplay state or consuming gameplay randomness.

Vehicle force uses normal closing speed before static collision correction and the actual vehicle mass. A successful break returns a bounded momentum retention and vehicle damage cost. A surviving object continues through the existing solid-contact response. Both weapon systems report the exact stopping fixture. Scatter pellets finish their traces before accumulated damage is applied. Electric hits do not demolish scenery; direct incendiary hits only weaken timber.

Explosion visibility is collected before breaking scenery. The first destroyed crate cannot expose a second crate retroactively to the same blast. Actor/player blast resolution precedes scenery mutation. Tactical traces remain read-only; only actual committed NPC shots damage objects.

The authored `WORLD` stays immutable. Each game has its own overlay applied after regional/storm composition. Retained collision-index and map handles observe breaks and repairs immediately. A separate topology revision invalidates navigation on destruction or repair, without rebuilding route graphs for partial hits. Story wrappers retain their additional geometry and regional access.

## Presentation and lighting

The renderer captures each production fixture's actual parts inside the city's existing batches. Trim, chair legs and small objects travel with their furniture. Deterministic per-fixture seeds reconstruct settled arrangements after loading. Cosmetic travel is constrained against nearby tall scenery, and debris is grounded using the real model geometry.

Lamp shutdown updates four paths: emissive geometry, ground light pool, practical light and baked district irradiance. Only the broken lamp's irradiance is subtracted, preserving neighboring lights and sky illumination. Low-quality headlight obstruction uses the live collision index too.

Procedural Foley distinguishes wood, metal, plastic, paper and glass. Pressure roar and spray hiss follow the shared hydrant lifetime. Existing effects volume, spatial attenuation, stereo placement, cabin filtering and dialogue ducking apply. Pause, mute, indoor transitions and disposal silence active voices; loading an old break does not replay its crash.

Reduced motion settles debris and suppresses violent fragments. Reduced flashes suppresses electrical sparks. Low graphics reduces cosmetic budgets while retaining identical physics and saves.

## Persistence and maintenance

The additive `streetDamage` save field lives outside the mission checkpoint. It stores normalized damage, break/impact times, direction, strength and an identity seed. Its clock follows elapsed simulation time; menus do not consume spray or repair time. Retry rebuilds checkpoint traffic while preserving world damage. Version-one saves without the field load intact streets. The reader rejects unknown/duplicate identities, nonfinite values, invalid directions and inconsistent records.

At most **384 damaged fixtures** are retained. When full, existing damage can resolve but new records wait for maintenance to free space. No near-player fixture is evicted to admit a new hit. The capped save was observed to restore all 384 records.

Repairs become eligible after 300–720 active seconds according to kind, releasing at most eight records per interval. The fixture must be distant, outside the expanded view when available, and clear of vehicles, pedestrians, ground-level wildlife and both protagonist poses. Repair restores the visual, collision and lamp power together. Changes join existing save-on-pause/exit and checkpoint flows, with a ten-second dirty autosave cadence subject to existing save guards.

## Budgets

| Resource | High | Low |
| --- | ---: | ---: |
| Nearby aftermath fixtures | 48 | 20 |
| Original model parts | 8,192 | 3,072 |
| Material fragments | 224 | 64 |
| Electrical sparks | 64 | 20 |
| Water segments | 320 | 96 |
| Visible active sprays | 6 | 3 |

Five fixed instanced batches serve the effects, uploading only used attribute ranges. Damage and active-water lookups are cached. Audio is bounded to 16 one-shot voices and three nearby hydrant loops. Models, buffers, materials and voices have cleanup paths.

## Verification and limits

The repository's existing suites and direct simulation observations cover driving, save restoration, retry, retained collision handles, independent games, occupied repair sites and record limits. No test cases, assertions, audit scripts or CI jobs were added. Production compilation and existing combat, save, world, audio and rendering suites were run. The initial focused regression run passed 111/111. The full vehicle handling/collision/save run passed 26/27; its moving-traffic population assertion also fails on unchanged baseline `18c5b5c`, as does the related existing navigation-scale population assertion.

The required visible review browser reported WebGL 2 disabled even for the pre-existing public game. It could not render a playable frame. CPU geometry inspection, regressions and deployment verification do not replace gameplay review on a WebGL-capable device. No gameplay screenshot or performance measurement is claimed from that environment.

Debris is cosmetic after breakage. Building demolition, general rigid-body dynamics, debris injuries and destructible story equipment are outside this release. The persistent gameplay consequences are the opening in cover, changed road conditions, lighting and world memory.
