# Severe weather

## Playing the fronts

Open **Settings → City weather → Forecast** and choose **Superstorm · torrential rain** or **Blizzard · whiteout**. Choose **Winter** for the complete winter landscape. Weather and season can be held independently. Changing fronts includes a winter blizzard and a summer superstorm in the saved-time seasonal rotation.

The forecast advances only with simulation time. A front lasts 90 seconds and blends for 12 seconds. Existing precipitation and surface persistence remain continuous across automatic front boundaries. Wet roads recede more slowly than rain stops; snow melts more slowly still.

## Rain and snow presentation

Superstorms combine wind-driven primary rain, camera-facing streak ribbons, ground spray, moving atmospheric curtains and world-space light scattering. Dark cloud illumination and rain-disturbed surface highlights retain the street lamps and vehicle silhouette. Lightning uses a bounded branching ribbon batch, a local ground light and the same discharge envelope as the sky flash and delayed thunder. A return stroke belongs to the same storm cell.

Blizzards combine varied falling flakes, horizontal ice streaks, broad low spindrift and drifting visibility banks. Packed snow reaches the carriageway, with wind-carved ridges, blue ice in scoured patches and distinct roughness for ice and powder. Tire ribbons carry continuous tread patterns and displaced snow rims. New snowfall buries them in about 10 seconds, against 24 seconds without blizzard conditions.

Bellwether roofs, silos, fields, roads and farm tracks receive the same weather uniforms. Snow follows the actual roof normal, while packed tire paths follow each curved road ribbon. Gravel keeps a rougher wet response and less exposed ice than asphalt. Surveyed pools, drains and the modeled trough remain water. The shared city weather map returns an open-air sample beyond its bounds, preventing distant county roads from inheriting a clamped city roof.

Tires emit a separate fixed GPU pool of water fans and soft snow plumes. The system uses one draw call, with 512 pooled instances on High and 144 on Performance. It replaces the previous small randomly emitted box spray rather than consuming the impact-particle pool.

Weather exposure protects the mapped roofs and authored cutaway interiors. Separate interior scenes retain their existing rendering and sound. Aircraft and boats continue to use their own physical models.

## Driving model

`currentClimate` resolves the forecast, manual holds and authored rain scenes in `main.ts`. Each fixed simulation step receives that frame as the optional sixth argument to `stepGame`. Rendering, sound and the driving HUD use the same resolution. Callers that omit climate retain the original dry handling for authored simulations.

`weather-driving.ts` samples continuous, deterministic road patches. Snow and ice reduce lateral grip, available braking and engine-to-road drive. High-speed steering becomes less effective; acceleration and braking share available lateral grip. Lifting off restores more cornering bite. Snow adds rolling resistance and strong gusts apply a mass-scaled lateral force only to moving cars. Parked vehicles do not creep.

Water-related grip loss builds above 13 m/s, increases with speed and wetness, and eases as the driver slows. The broad water and ice patch fields match the corresponding surface-shader cues. Existing fine puddle geometry and CPU puddle sampling retain their original shared basin calculation. Non-player road drivers reduce their target speed and brake earlier for corners as grip falls.

The resting cutoff explicitly allows powered snow impulses to accumulate. This keeps gentle controller throttle and reversing useful even when a blizzard has reduced drive force.

## Sound and accessibility

Existing recorded heavy rain, windshield rain, snow rolling and thunder are joined by three lazily allocated noise layers: low storm pressure, stereo gust air and granular blowing snow. Their gain follows the same storm/gust envelope as the picture and physics. Cabin attenuation, interior suppression, dialogue ducking, pause and disposal use the existing audio buses. Wiper cadence increases in severe rain and remains active in blizzards.

Reduced motion disables animated precipitation, spray sheets, moving powder, lightning and water motion while preserving static wetness, snow, ice and readable weather cues. Reduced flashes independently suppresses lightning and flash illumination. Performance mode reduces particle and sheet counts. None of these visual options changes vehicle handling.

Primary precipitation caps are 22,000 rain streaks and 18,000 snowflakes. The close ribbon cap is 4,800 per precipitation type; ground sheets are capped at 120 and airborne curtains at 48. Counts scale with view coverage and current front intensity, with substantially smaller Performance budgets. Static GPU seeds avoid per-frame particle-array simulation. Resources are disposed on renderer shutdown; checkpoint rewinds reset transient histories.

## Verification record

No tests, assertions, CI jobs or workflow triggers were added. Verification uses existing repository checks and manual rehearsal.

The production build and source archive packaging succeeded after integrating `main` at `10ee4e2`, including the concurrent police-fleet and personal-garage/workshop changes. The selected existing audio, city audio, climate, climate rendering, lighting, storage, vehicle effects, vehicle feedback and Bellwether suites passed **52/52** cases. The existing fleet road and traffic checks passed **4/4** on that integrated revision.

The initial simulation run passed **35/36** cases. Its one failure, “a responding patrol reaches the yard through the west gate instead of its southern fence,” was reproduced against untouched base `1c164ee`; that same case **passes after integration with the newer `main`**. Two roof silhouette uniqueness/coverage failures in the broader rendering suites were likewise reproduced against the untouched base. Those architecture findings do not originate in the storm changes.

### Manual driving rehearsal

One Crown Envoy used the same starting speed, inputs and isolated paved area for each condition. Values below are gameplay tuning measurements, not claims about real vehicles.

| Weather | Braking distance from 20 m/s (72 km/h) | Time below 0.05 m/s | Lateral slip after a one-second turn |
| --- | ---: | ---: | ---: |
| Clear | 7.364 m | 0.767 s | 2.191 m/s |
| Snow | 15.533 m | 1.633 s | 4.343 m/s |
| Blizzard | 23.301 m | 3.950 s | 5.463 m/s |
| Superstorm | 9.124 m | 0.950 s | 2.860 m/s |

Blizzard braking produced 1.281 m of lateral wind drift. Moderate braking recovered all four cars from the turn without damage. In a blizzard, 25% throttle moved away successfully, stopped normally, and 40% reverse moved backward with the expected reversed steering response.

The local managed preview relay was unavailable. The connected browser successfully rendered the public game; final visual verification follows the repository's GitHub Pages deployment.
