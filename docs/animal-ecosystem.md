# Animals across Vesper Bay and Bellwether

This release replaces decorative county wildlife with simulation-owned animals and adds wildlife, pets, working animals and livestock across the city and county: **36 species, 85 habitat groups and 235 stable individual identities**. The county progression gate and K06's story ram retain their existing behavior.

## Playable behavior

Animals wander, feed, rest, react to people, flee threatening traffic and noise, and maintain local separation. Birds take off and land; waterfowl swim; fish remain in pond habitat. Ground motion checks world geometry, vehicle footprints, authored pens and terrain support. Nearby prey react to predators, and frightened group members can spread an alarm. Calm owned cats and dogs can approach a quiet player.

Species have separate dimensions, health, movement speeds, mass, temperament, reach, warning time and recovery. Territorial geese, guard dogs, defensive wildlife, boar and wolves can hurt the player. Pinebreak's wolf pack becomes dangerous at night, warns before closing, spreads around the player, commits one strike at a time and retreats when enough of the pack is injured or killed. Windup, a limited contact window and recovery provide counterplay. Dodging, cover and entering a vehicle stop attacks. Flying waterfowl must return to reachable height before attacking.

An authored ill raccoon lives near Lantern Court, with additional rare illness variants selected independently of placement rejection. This is an aggressive variant with stronger injury consequences, not a comprehensive disease simulator.

Both arsenals, fists, melee weapons, projectiles, blasts, fire, electric damage, stuns and vehicles can damage animals. Bullets use oriented body dimensions and vertical spans; mouse aiming can select the visible body of a low animal or airborne bird. Solid cover wins the trace. Missile seekers remain vehicle-only. NPC shots can intercept animals; police treat them as intervening bystanders.

Severe bites can cause bounded bleeding and temporary limping. The HUD explains the injury and treatment. Medkits, first aid, rest and recovery treat wounds. Mara and Kian keep separate injury bookmarks. Badly injured animals slow and limp; zero health enters a persistent dead state. Nearby people react to attacks, and witnessed harm to owned animals can be reported through the existing street-witness rules. Drivers yield to substantial living ground animals; rodents and airborne birds cannot hold a traffic lane indefinitely.

The in-game Field guide includes a Wildlife page with habitat directions, warnings, escape tactics and wound treatment. Accepted animal hits respect the player's existing damage grace period and start the same 0.75-second cooldown as guard melee.

## Roster and locations

| Group | Species | Representative habitats |
| --- | --- | --- |
| City companions and scavengers | Dog, cat, raccoon, rat, mouse, opossum, skunk | Rook's yard, Mercer Diner, Canal Market, Sutter Court, freight yards, Lantern Court, rural households |
| Small land animals | Rabbit, squirrel, fox, coyote, snake | Highwater gardens, Wren Orchard, field margins, Kiln Bank, Ridge Exchange, Alder Fen |
| Large wildlife | Deer, wolf, feral boar | Orchard edges, Pinebreak Wood, Lower Hay Meadows |
| Farm animals | Cattle, sheep, goat, chicken, pig, horse | Three Elms, East Head Fold, Rook Beck Dairy, Lower Hay |
| City and field birds | Pigeon, gull, crow, starling, sparrow | Quays, civic forecourts, markets, orchards and fields |
| Water and shore birds | Goose, duck, swan, heron, oystercatcher | Bracken Mere, Alder Fen, Salt Landing, tidal edges and drains |
| Other flying wildlife | Owl, hawk, bat | Pinebreak, the ridge, Kiln Bank and Blackglass |
| Pond life | Frog, fish | Bracken Mere and pond edges |

Opening streets contain the yard dog, Rook's rats, Mercer’s cat/raccoon and quay birds. Bracken Mere and Alder Fen have mixed waterfowl and pond life. Three Elms, Rook Beck and East Head Fold have farm animals. Pinebreak after dark has the wolf pack, deer, boar and an owl. County access still follows campaign progression.

## Engineering contracts

| Module | Responsibility |
| --- | --- |
| `game/core/animal-catalog.ts` | Shared physical dimensions and species tuning |
| `game/core/animal-habitats.ts` | Stable identities, ownership, water and pen constraints |
| `game/core/animals.ts` | Fixed-step authority, activation, decisions, movement, threats, health and persistence |
| `game/core/animal-targeting.ts` | Height-aware queries, cover, pitched aim and accepted damage receipts |
| `game/core/animal-impacts.ts` | Swept vehicle contacts and vehicle fire/explosion adapters |
| `game/core/animal-injuries.ts` | Bounded player wounds, treatment and protagonist bookmarks |
| `game/render/animals.ts` | Interpolation, visibility, shared batches, shadows and wakes |
| `game/render/animal-models.ts` | Articulated species recipes and animation poses |
| `game/animal-audio.ts` | Bounded spatial calls, warnings, movement and injury sound |

The renderer never decides health or attack contact. Each lunge accepts one hit at most. The shared adapter calls `damageAnimal` and emits one existing `damage_impact` receipt with body height, source, direction, actual damage and fatal state. Animal randomness is independent of traffic and weapon-spread randomness. Decisions are staggered; motion/contact use simulation time. Direct weapon/explosion callbacks deliver noise without relying on a crowded presentation-event ring.

Exterior threats exclude interiors, transport, recovery and protected authored activities. Vehicle impacts reuse the pedestrian sweep with animal height and validate vertical overlap at contact time. Water movement proxies count as water surface in ballistic/contact queries; physical walls, low barriers and vehicle hulls remain cover.

## Persistence

Existing version-one saves remain compatible through optional fields; the animal subdocument has its own version. Old saves begin with a fresh animal population. Known individual injury/death records survive range changes, reload, manual recovery and mission retries. Owned animals also preserve their pose. Ordinary uninjured ambient roaming does not inflate the history.

Load handling bounds identity counts, known IDs, finite values, plausible positions, species health and injury durations. Outcomes are captured separately from the mission retry point. Serialization and recovery include late NPC damage. Protagonist injury bookmarks are cloned rather than shared with checkpoints.

The legacy ordinary wildlife/cattle/sheep visuals are hidden when authoritative animals are present, avoiding duplicates. K06's special ram is not converted into an unrelated sheep identity.

## Presentation

All species have articulated procedural models: masks and ringed tails, distinct canid silhouettes, feline details, rabbit ears/hops, deer legs/antlers, wool, horns, tusks, manes, beaks, wings, wader legs, bat membranes, fins, frogs and snake segments. Walking follows traveled distance. Alert, windup, running, injury, flight, swimming, collapse and dead poses follow simulation state. Shared opaque instance batches keep the scene graph bounded. Support shadows, swimming wakes and wet material response integrate animals into the world.

Reduced motion suppresses secondary animation while essential movement stays readable. Blood follows existing full/reduced/off settings and fixed pools, scaled to animal size. Audio has warning priority, distance attenuation, vehicle filtering, speech ducking, pause handling and disposal. The recorded harbor gull replaces its fallback when available; other calls are procedural in this release. The old detached gull emitter is suppressed with authoritative wildlife.

## Bounds and remaining production work

These are implementation limits, not measured frame-rate guarantees:

- 235 authored identities within a 288-actor capacity.
- Local simulation within 132 metres, plus an activation margin.
- Up to 160 visible animals, with danger/distance priority.
- Two opaque geometry batches and one shadow/wake batch.
- One committed local animal strike at a time.
- Eight animal audio voices, six available to ordinary ambience.
- Bounded save records and two protagonist injury bookmarks.

Further production work includes extended hardware profiling, recorded species audio, deeper terrain navigation, additional animation polish, bespoke encounters and companion gameplay. This release does not include a breeding economy, adoption UI, mounts, a complete prey-kill food web, veterinary service or full disease progression. Collapse uses articulated poses rather than a physics ragdoll skeleton. Future work should extend these shared identities and damage contracts.

## Validation during implementation

TypeScript and the production Vite bundle passed. Existing combat/arsenal/actor/weapon-targeting suites passed in the integration run (86 tests). Existing arsenal integration, campaign-save and vehicle-damage-save suites passed after injury/environment review (39 tests). No new tests, checks or CI triggers were added. The existing Pages workflow owns the complete public build and source archive.

The existing Pages workflow successfully built and deployed commit `be5b6d8750e0ff4f981cbcf8adcadd10c80b8403` in [run 47419766353](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47419766353). The live browser loaded the matching production asset and continued an existing save without console errors or warnings.

The Field guide and shared hit-grace-period follow-up deployed successfully as `ac2688f6af3ce480c20a9b3b7377b68f6562b305` in [run 47421874213](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47421874213). The public Wildlife page was opened and reviewed after reloading that release, with no console errors or warnings.

Ordinary live gameplay at Lantern Court confirmed the rabid raccoon warning (`DODGE NOW`), attack contact, health loss, blood feedback and bleeding status. After retreat, using the existing Field Medkit restored health to 100% and cleared the injury warning. Reloading preserved the treated state. This manual review covered the city encounter; the full roster and overnight county wolf encounter still need a broader gameplay pass.

![Live Lantern Court animal attack showing the raccoon, blood feedback, reduced health and bleeding warning](animal-attack-review.png)

The image above is an actual public-build gameplay capture at the normal overhead camera scale.

An existing in-game Performance check recorded 60 active seconds in the rainy Blackglass street scene: 1913 × 854 viewport, Performance graphics, 0.75 render scale, 3,592 visible and focused frames. Average delivery was 59.9 FPS; median frame 16.7 ms; 95th and 99th percentiles 16.8 ms. Game frame work averaged 10.5 ms, with a 13.4 ms 95th percentile. Three frames exceeded 33.3 ms and one exceeded 50 ms. Geometry and texture counts remained 303 and 71 throughout the sample. This is one warm street-scene browser sample, not a driving stress test, a hardware comparison, or a frame-rate guarantee for every habitat and graphics setting.
