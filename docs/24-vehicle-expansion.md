# 24 — Vehicle fleet expansion

**LOW WATER | 187 ground vehicles | Original expansion record: [PR #3](https://github.com/dovvnloading/grand-theft-voxel/pull/3)**

The current fleet contains **187 original vehicle models**: **105 in the original ambient pools**, **ten additional regional models**, and **72 reserved** for missions, events, or emergency services. Of the original ambient models, **101** also permit ordinary parking. The catalogue provides **30 procedural body families** and **21 vehicle categories**. The [complete roster](vehicle-roster.md) lists every model ID, name, category, body, availability, speed, seating capacity, and scenario tag. PR #3 introduced the original 177-model expansion; its historical validation figures below refer to that revision. The later [regional-vehicle record](40-regional-vehicles.md) describes the additional local cars and working farm machinery.

The expansion adds data, generated geometry, driving characteristics, persistence, and controlled placement. A tag such as `military-exhibition` is an authoring permission, not a newly implemented event or story mission. Vehicle catalogue changes preserve the campaign and activities already implemented by the game.

## What appears in the city

Traffic and curbside parking select models using the seeded simulation RNG. District multipliers make working vehicles more likely around Breakwater and Switchyard, everyday cars more common in Low Ward, executive cars more likely on Crown Hill, and sports cars more frequent in Blackglass. Transit has its own weighting. Every candidate needs a positive source and district weight.

The civilian pool includes hatchbacks, sedans, estates, coupes, muscle cars, sports cars, roadsters, SUVs, pickups, vans, motorcycles, scooters, taxis, commercial trucks, buses, and ordinary service vehicles. Rare civilian cars carry lower weights. Four larger service/transit models can appear in traffic but are excluded from ordinary parking.

The catalogue does not place every model in the world at once. Initial city traffic, additional block circuits and curbside parking use bounded targets derived from the world. A separate director adds up to twelve regional moving duties. Placement may skip blocked positions, and `vehiclePopulationLimit(world)` reserves room for the player, story vehicles, contracts and responders. Bellwether's proximity pool has its own 26-vehicle limit. Selection and placement are deterministic for a given seed in this build.

## What remains reserved

| Fleet | Placement policy |
| --- | --- |
| Police | Explicit police mission tags or a matching `police` response tier. Current pursuit requests only tiers 1 and 2. |
| Fire, medical, rescue | Matching service/tier or an explicitly listed mission/event tag; no random civilian placement. |
| SWAT, riot, tactical | Operation tags or the `tactical` service at permitted tiers. Routine police pursuit cannot select them. |
| Military, APCs, tanks | Military mission/event tags or the `military` service at its permitted tier; both ambient weights are zero. |
| Story and specialist work | Fixed story identities or tags for cash transfer, broadcasting, heavy haul, dock work, and other specialist roles. |
| Racing, exhibition, festival | Exact event tags such as `street-circuit`, `monster-show`, `heritage-show`, or `festival`. Existing city circuits do not automatically issue event vehicles. |

These vehicles are rendered and drivable, with handling, footprint, seating, condition, and checkpoint support. Equipment on the original specialist fleet contributes to its silhouette; its presence alone does not add tank weapons, turret aiming, towing, lifting or an autonomous fire/EMS dispatcher. The later Threshing King is a specific gameplay addition: its reel and auger animate, and its working front header has pedestrian contact during occupied forward travel. That does not create a general harvesting or cargo-production system. Routine emergency dispatch remains the existing police pursuit system, limited to service `police` at tiers 1–2. Service tier metadata reserves options for future scenarios; it does not add wanted-level progression.

## Runtime architecture

| Module | Responsibility |
| --- | --- |
| `game/vehicle-types.ts` | Model, visual, category, availability, and spawn-context contracts. |
| `game/vehicle-roster.ts` | Authored models and shared mechanical chassis profiles; individual identity and tuning. |
| `game/regional-vehicle-roster.ts`, `game/farm-vehicle-roster.ts` | Local model identities, handling, dimensions and explicit zone weights. |
| `game/vehicle-catalog.ts` | Immutable definitions, legacy defaults, model resolution, eligibility, candidate pools, and weighted selection. |
| `game/core/simulation.ts` | Model-aware creation, ambient/story/contract/response selection, reserved placement, physics, and checkpoints. |
| `game/core/regional-traffic.ts`, `game/core/county-vehicles.ts` | Renewable city duties and authored rural circuits with bounded population and retained identities. |
| `game/core/vehicle-footprint.ts` | Oriented body/obstacle contacts, point-to-body checks, bounds, and exit positions. |
| `game/core/save.ts` | Model validation, migration, story identity, passenger capacity, and shared snapshot consistency. |
| `game/render/models.ts` | Procedural bodies, articulated running gear, occupants, liveries, equipment, and lamps. |
| `game/render/renderer.ts` | Model-aware actor replacement, vehicle-scaled headlights, and resource disposal. |

`VehicleKind` retains the five legacy archetypes: `compact`, `sedan`, `coupe`, `van`, and `patrol`. `modelId` identifies the actual vehicle. Handling uses `vehicleSpec(car)`; `resolveVehicleModel(car)` supplies the remaining catalogue properties. A tank sharing the compatible `van` archetype uses its tank dimensions, mass, handling, and resistance.

## Availability and authored placement

Spawn contexts have three forms:

```ts
{ source: 'traffic' | 'parked', district?: CityDistrictId, zone?: VehicleTrafficZone }
{ source: 'mission' | 'event', tag: string }
{ source: 'emergency', service: EmergencyService, tier: number }
```

`canSpawnVehicle(modelId, context)` checks one model. `vehicleCandidates(context)` returns its eligible pool. `selectVehicleModel(context, roll)` uses caller-supplied randomness and consumes no hidden RNG state. Ambient selection multiplies source weight by district multiplier. An omitted district multiplier uses one; an explicit zero excludes that district. Mission/event selection requires an exact tag. Emergency selection requires the matching service and an integer tier within the model's inclusive range.

Models with `availability.regional` use its absolute per-zone traffic or parked weight instead of the original ambient weights. They are excluded when the zone is omitted or absent from their map. `VehicleTrafficZone` includes the city district IDs and `bellwether-farms`, `bellwether-roads`, and `bellwether-village`. A regional car can be retained and driven elsewhere after acquisition; the zone governs its generated placement, not ownership.

Unknown models, unknown scenario tags, and unavailable service/tier combinations never fall back to a general fleet. Invalid random values return `undefined`; rolls of zero and one select the first and last eligible intervals.

### Placing a reserved vehicle

This example can live in a scenario module under `game/`. The caller supplies an authored staging position. `bastion-tank` explicitly permits the `military-exhibition` event tag.

```ts
import { spawnReservedVehicle } from './core/simulation';
import type { GameState, Vec2, WorldDefinition } from './core/types';

export function placeExhibitionTank(
  state: GameState,
  world: WorldDefinition,
  stagingPosition: Vec2,
) {
  return spawnReservedVehicle(state, world, {
    id: 'exhibition-bastion-01',
    modelId: 'bastion-tank',
    context: { source: 'event', tag: 'military-exhibition' },
    position: stagingPosition,
    heading: 0,
  });
}
```

The result is a `VehicleState` on success or `undefined` on rejection. Rejection changes no state. Callers should check the result before advancing a scenario and choose a location and route appropriate to the full body.

The API checks model/context eligibility, entity ID, finite pose, population budget, the rotated footprint against bounds and obstacles, spacing from vehicles, and pedestrian overlap. Built-in story/population IDs are unavailable to scenario authors. Duplicate IDs reject, so a repeated trigger cannot create a second unit.

Reserved units are stationary `mission` entities with no driver. An `emergency` context activates service lamps but does not create an AI route or start a pursuit; the owning scenario supplies further behavior. For example, `swat-carrier` accepts `{ source: 'mission', tag: 'swat-operation' }` or `{ source: 'emergency', service: 'tactical', tier: 4 }`. A routine `{ source: 'emergency', service: 'police', tier: 1 }` request cannot select it.

## Existing story and repeatable work

| Existing entity | Model ID | Existing purpose |
| --- | --- | --- |
| `starter` | `aster-hatch` | P00's ordinary repo and initial playable car. |
| `crown` | `crown-fleet` | P00's Crown sedan and satchel continuity. |
| `m01-recovery` | `tess-hatch` | Tess's damaged customer car. |
| `m02-freight` | `breakwater-freight` | The Harbor Rate shipment. |
| `m02-rival` | `rival-courier` | The existing rival courier encounter. |
| `m02-partner` | `lou-panel` | Lou's disabled van. |
| `m04-bell` | `vandal-gt` | Tess's tuned Bell Vandal GT for Siren Test. Its road/sport setup adjusts the model's own handling. |

Story entity IDs remain stable. Repeatable recovery selects from the `recovery` mission pool; unlocked freight selects from `freight`. Ticket selection uses a separate deterministic seed derived from the shift seed and completed ticket count, so an uncollected ticket keeps its model across reloads. These choices do not grant new story completions, payments, or unlocks.

An issued ticket vehicle waits at the yard until Mara takes the dispatch slip from Denny on foot; the slip is only issued against a placed, drivable ticket vehicle (if none could be placed yet, the desk issues one on demand or asks her to try again). Accepting M01, M02 or Siren Test preflights every vehicle that job needs, including Tess's coupe, before any state changes.

## Dimensions, driving, and passengers

Each model specifies acceleration, top and reverse speed, grip, turn rate, brakes, relative mass, width, and length. The catalogue also specifies seats and damage resistance. Speed values are arcade simulation metres per second; the roster converts them to km/h. They are handling limits, not claimed real-world specifications.

Collision and placement use full oriented rectangular bodies, including the midpoint of long trucks. Pair contacts, world boundaries, pedestrian contact, entry distance, and exits use model dimensions. Traffic spacing and route checks account for dimensions too. Oversized vehicles need an authored location and suitable route; the catalogue does not make every narrow alley or mission yard appropriate for every body.

Condition remains normalized to 0–100 for repairs, contract damage, the HUD, and saves. Damage resistance reduces condition lost in an impact without expanding the health scale. Seats include the driver. One-seat motorcycles and equipment cannot carry Kian or accept taxi fares. When Mara accepts a fare on foot, the contact assigns the nearest nearby vehicle that can seat the passenger; if only one-seat rides are close, the fare is refused with that reason. The companion waits for a vehicle with a passenger seat and gives a notice instead of boarding an impossible transport.

## Procedural rendering and resource budget

The 30 body families include open pickups and convertibles, buses/minibuses, box trucks/tankers, motorcycles/scooters, fire engines/ambulances, armored transports/APCs, tanks, forklifts, loaders, tractors, combines, monster trucks, and limousines. Models combine a body family with authored dimensions, paint, trim, variants, liveries, axles, and roof equipment. Two-, four-, six-, and tracked-wheel layouts animate through rigid skinned geometry. Visible riders appear on occupied motorcycles and scooters.

Road vehicles carry shut lines and one handle per door, windscreen wipers, front and rear plates, and a tailpipe. Flatbeds, tow trucks and tankers have a vertical stack behind the cab. Buses have exterior mirrors, and motorcycles and scooters have bar mirrors. Chrome, glass and interiors use neutral steel, smoked slate and charcoal.

### Street variety

Ambient civilian cars (`traffic-*` and `city-parked-*` without a livery) no longer repeat their catalogue colour. Each takes a paint from an everyday, working or sporting palette (`game/vehicle-paint.ts`), chosen by a stable hash of its ID and model. That paint is saved like any other. A per-car seed from the same ID then picks a finish (standard, metallic, gloss or weathered with sill grime), a small paint shift, wheel trim (steel, chrome, black or body colour), window tint, an occasional two-tone roof and up to three accessories suited to the body. Accessories include racks, roof boxes and lamps, ladders, spoilers, hood and pin stripes, side bands, aerials, a primer door, visors, mud flaps, bull bars, side steps, tonneau covers and bed boxes. None of this draws on the simulation's random stream. Mission, player, service and liveried vehicles keep their authored look. The catalogue sheet and showroom default to that reference look. In the development showroom, **Street look** and **Shuffle** preview the street variations for any model. The palettes deliberately avoid teal and gold.

Models remain bounded to **at most six mesh/material batches without service lamps, or eight with lamps**. Geometry is generated locally; there are no downloaded models, textures, or runtime asset CDNs. Actor resources are owned and disposed independently, and a changed restored model ID rebuilds the appropriate mesh. These are structural resource budgets, not a measured frame-rate claim.

The [fleet contact sheet](screenshots/vehicle-fleet.svg) shows one representative from each of the 30 body families. It is a deterministic offline orthographic rendering of generated vehicle geometry, **not a gameplay capture**. Regenerate it with `npm run vehicles:sheet`; the script uses the production mesh builders and Node's standard library without additional dependencies.

![Representative vehicle geometry across 30 body families; offline orthographic render, not gameplay](screenshots/vehicle-fleet.svg)

## Save compatibility

The save version remains one. New snapshots include `modelId`; old snapshots without it migrate to `aster-hatch`, `crown-regent`, `vandal-gt`, `union-panel`, or `vesper-patrol` according to archetype. Pose, paint, and condition remain attached to the saved identity, including when an old traffic entity ID would now receive a different seeded model.

Player, story, city-contract, companion and issued repeatable-ticket snapshots preserve model identity. Unknown models, mismatched model/archetype pairs, invalid story substitutions, contradictory duplicates, and impossible passenger attachments reject. Historical model-ID-less Crown snapshots normalize their documented 35% P00 or 1% city/companion recovery floors only when all other fields match; the dispatch-desk writer's 1% floor for a retained Crown without a saved pose migrates the same way. New snapshots must agree without that migration exception.

Dispatch-desk saves (written before vehicle models) recorded only an accepted ticket, as a model-less `sideVehicle` without ticket state. Restoration migrates exactly that shape into an active ticket for that vehicle; a model-aware `sideVehicle` without its ticket still rejects. Only an accepted ticket counts as a job for city-contract and Siren Test exclusivity: an issued, uncollected ticket may coexist with either. Golden saves from that writer are in [`tests/fixtures/dispatch-save-v1`](../tests/fixtures/dispatch-save-v1/README.md).

A restricted model already obtained through a valid authored scenario may be saved and restored as the player's or retained contract vehicle. Restoring an owned vehicle is not an ambient spawn request, so traffic eligibility does not erase it. Saving it does not make that model eligible for later random traffic or parking.

## Review and validation

Regression coverage includes catalogue integrity, weighted district pools, mission/event/service gates, explicit placement and atomic rejection, every model's simulation and exits, long-body collision, passengers, legacy migration, and player/city/companion checkpoints. Rendering tests exercise the full roster, running gear, lamps, bounds, mesh budgets, and disposal. Existing campaign, city, navigation, and storage tests remain compatibility gates.

The initial implementation checkpoint passed 146 automated tests and the production build. A subsequent review found integration cases those checks did not cover. The [vehicle QA and repair record](25-vehicle-qa.md) documents the reproduced failures, repairs, expanded animated-geometry coverage, and the repeatable `npm run vehicles:qa` audit. The PR records the final checks on that repaired head. Under the current repository policy, simulation suites and vehicle audits remain manual; TypeScript is the only automatic PR check. Current regional-route checks and critique are recorded [separately](40-regional-vehicles.md).

An interactive browser visual/playthrough check was **not performed** for the initial implementation checkpoint in this environment; browser access to the local game was unavailable. The later PR follow-up documents its own browser verification. An offline contact sheet alone does not establish gameplay rendering, a completed browser mission, or target-device frame rates.

For visual inspection, start `npm run dev` and open `/tools/vehicle-showroom.html`; `?model=bastion-tank` selects one model. The development showroom uses the production renderer and exposes catalogue information and inspection controls. It does not spawn vehicles into a saved game and is not a production gameplay entry.
