# Emergency response: the city comes back for its people

Rising Tides already lets the player cause consequential accidents. Emergency response connects those consequences to the working city: medical and fire units answer actual incidents, travel through traffic, leave their vehicles and work at the scene.

## In the street

Severely injured ambient residents and burning road vehicles can bring a service call. A small **City Services** notice identifies the response. A nearby dispatch slip shows whether help is pending, travelling, working or withdrawing; the street atlas marks the incident and its actual responding vehicle.

An ambulance brings two medics. A fire engine brings two firefighters. Vehicles use the existing road physics and collision system. Crews get out at a clear door, walk to their work position and return to the vehicle when the job is finished. Their bodies use the same impact and weapon rules as other street actors.

Leave the approach open. Nearby traffic can move toward the curb for an approaching siren, wait for the vehicle to pass, then merge back into its route when the space is clear. The warning lights remain on at a working scene after the audible siren stops.

### Medical care

The service responds to ambient residents with serious injuries. At a safe scene, an assigned living casualty waits for help. The medics must physically reach the patient and complete a short uninterrupted treatment before health improves. Their kneeling pose, equipment and the dispatch slip show the work taking place.

Fatal injuries remain fatal. Medics may assess a body, but the system never resurrects a dead resident. A casualty's identity includes its crowd generation, so a newly streamed resident cannot inherit someone else's old call.

### Fire and rescue

Firefighters approach to hose range and need a clear physical line to the burning vehicle. The visible water stream corresponds to active suppression. Suppression uses the existing vehicle fire system: it stops the fire without repairing the body, tires, lamps or engine and without restoring a wreck to a working car.

**The original eight-second escape window still applies.** A dispatched crew cannot guarantee arrival before a car explodes. They can extinguish a burning wreck or save an un-exploded car when they reach it in time. Leaving a burning car remains the player's responsibility.

## A response can fail

This is a physical service, not a remote heal:

- A blocked approach delays or ends the response. Crews cannot treat through a wall or spray through a building.
- Nearby violence and dangerous conditions interrupt the scene; responders can withdraw.
- Striking a responder, destroying the service vehicle or taking the vehicle interrupts its assignment.
- The director does not delete a vehicle the player has taken, and does not produce replacement crews indefinitely.
- Calls eventually expire, and unattended response units retire outside the camera.

There are no cash rewards for injuring and then treating residents, no required rescue objectives, and no permanent mission panel. The player's current story or activity keeps its existing objective.

## Scope and performance

The director operates on **Vesper Bay's city street grid**, during free roam and eligible offer periods. It owns at most two incidents with two crew members per dispatched vehicle. Incident discovery runs on a staggered simulation interval; each dispatch attempt has a fixed route-planning budget. Spawn candidates must be outside the camera, physically clear and connected to the incident by a usable street route. Lack of a safe candidate defers dispatch.

The feature uses existing ambulance/fire-engine models, engine sound families, recorded sirens, road and foot navigation, collision handling, thermal damage and actor damage. Dedicated presentation adds uniforms, helmets, reflective trim, medical equipment, scene equipment and hose effects. Reduced motion and reduced flashes settings apply to the presentation.

Story actors and authored service scenes remain under their existing scripts. The director handles eligible ambient people and civilian road vehicles and respects activity and interior boundaries. County routes, the vacation island, marine and air vehicles, police units and mission vehicles do not receive these ambient calls.

## Checkpoints

Response calls, crew routes and temporary equipment are transient. Recovery and checkpoint restoration rebuild them from current street conditions rather than saving a half-deployed crew into a story checkpoint. Vehicle damage and a player-acquired response vehicle use the existing vehicle persistence rules. No save schema migration or browser storage reset is required.

## Code map

| Module | Responsibility |
| --- | --- |
| `game/emergency-response.ts` | Plain-data incident/crew contracts and bounded tuning |
| `game/core/emergency-response.ts` | Discovery, dispatch, driving, physical work, withdrawal and retirement |
| `game/core/simulation.ts` | Vehicle spawning, physics and lifecycle integration |
| `game/core/crowd.ts` | Temporary, safe casualty waiting; ordinary damage still applies |
| `game/core/traffic.ts` | Safe curbward yield and merge around active sirens |
| `game/render/emergency-response.ts` | Production crew models, poses, equipment and suppression effects |
| `game/ui-emergency-response.ts` | Nearby service slip and atlas markers |

The existing automated checks are retained. No new tests, assertions, CI jobs or triggers were added, in accordance with the repository's `AGENTS.md`.

## Existing regression results

The existing crowd, simulation, vehicle catalogue, vehicle persistence, damage persistence and destruction suites completed with **98 passing tests out of 99** before integrating the later traffic-controls release. The separate existing traffic regression also passed on that initial integration.

The remaining destruction assertion, `legacy low-health cars stay cold, run more slowly, and do not ignite merely by restoring`, fails identically on the untouched starting commit `63629e6`. It expects `damage?.burning` to be absent; the existing component-wear system initializes damage with `burning: false` as a car moves. Its speed and unchanged-health assertions pass. Emergency response preserves that existing wear behavior, and the test was not changed.

After integrating traffic controls from `589de99`, the existing traffic regression reaches its passing and collision assertions but fails the ferry-connector's full-loop expectation within 60 simulated seconds. The identical assertion also fails on clean `589de99`. The merge retains the new traffic rules, and emergency yielding does not bypass those rules for civilian drivers. The existing test was not changed.
