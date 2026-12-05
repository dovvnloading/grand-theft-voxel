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

The production build and source archive packaging succeeded after integrating `main` at `10ee4e2`, including the concurrent police-fleet and personal-garage/workshop changes. The selected existing audio, city audio, climate, climate rendering, lighting, storage, vehicle effects, vehicle feedback and Bellwether suites passed **52/52** cases. The existing fleet road and traffic checks passed **4/4** on that integrated revision. The targeted patrol-yard case below also passed, for **57 distinct passing selected cases**. This is not a claim that every repository test passes.

The initial simulation failure, “a responding patrol reaches the yard through the west gate instead of its southern fence,” was reproduced against untouched base `1c164ee`; that same case **passes after integration with the newer `main`**. Two roof silhouette uniqueness/coverage failures in the broader rendering suites were likewise reproduced against the untouched base. Those architecture findings do not originate in the storm changes.

The feature was merged in [PR #155](https://github.com/dovvnloading/grand-theft-voxel/pull/155). Its TypeScript PR job passed, and the production build and GitHub Pages deployment at merge commit `0e460a7` both [completed successfully](https://github.com/dovvnloading/grand-theft-voxel/actions/runs/47468952624). The live review below used the [public game](https://dovvnloading.github.io/grand-theft-voxel/) in its separate `?chapter=m11` save namespace.

### Manual driving rehearsal

One Crown Envoy used the same starting speed, inputs and isolated paved area for each condition. Values below are gameplay tuning measurements, not claims about real vehicles.

| Weather | Braking distance from 20 m/s (72 km/h) | Time below 0.05 m/s | Lateral slip after a one-second turn |
| --- | ---: | ---: | ---: |
| Clear | 7.364 m | 0.767 s | 2.191 m/s |
| Snow | 15.533 m | 1.633 s | 4.343 m/s |
| Blizzard | 23.301 m | 3.950 s | 5.463 m/s |
| Superstorm | 9.124 m | 0.950 s | 2.860 m/s |

Blizzard braking produced 1.281 m of lateral wind drift. Moderate braking recovered all four cars from the turn without damage. In a blizzard, 25% throttle moved away successfully, stopped normally, and 40% reverse moved backward with the expected reversed steering response.

### Live visual and driving review

The deployed game was reviewed at normal gameplay zoom in a visible connected browser, at a 1913 × 854 viewport. Both severe forecasts rendered in Breakwater at night. High graphics showed slanted rain layers, disturbed wet highlights, street-light scattering and visible vehicle silhouettes. Blizzard scenes showed snow-covered roofs and pavements, exposed darker road patches, drifting visibility banks, varied flakes, continuous curved tire tracks and powder behind traffic. Inspection of the captured frames found no blocking sheet edges, sorting failures or abrupt density seams.

![Superstorm on High graphics, captured from the public game](severe-weather-images/superstorm-high.jpg)

![Blizzard on High graphics, captured from the public game](severe-weather-images/blizzard-high.jpg)

Live driving in a Bramble 4×4 exercised acceleration, braking and reverse on snow. The HUD showed `ICE & SNOW · BRAKE EARLY`; the vehicle accelerated slowly, stopped and reversed while retaining 100% condition. Superstorm driving showed standing water, tire spray and the crosswind warning. These observations complement the controlled simulation measurements above; the screenshots alone do not measure stopping distances.

![Blizzard driving on Performance graphics, showing tire tracks and the road warning](severe-weather-images/blizzard-driving.jpg)

![Superstorm driving on Performance graphics, showing rain and the crosswind warning](severe-weather-images/superstorm-driving.jpg)

Performance graphics rendered both severe forecasts. Reduced motion removed animated precipitation and airborne spray while preserving the snowy landscape, ice and tire paths. Reduced flashes was also exercised independently with motion enabled. The final browser log contained no runtime errors. It did contain Three.js FXAA shader warnings about derivatives in a varying loop and a potentially uninitialized `f_ApplyFXAA`; no weather-shader compilation error was reported.

The original season, forecast, graphics and accessibility preferences were restored after the review. The temporary map route was cleared. The game was left paused.

### Performance observations and coverage limits

The game's existing 60-second Performance capture was run on the deployed feature. Every sample was visible and focused, with no paused frames. The first two samples used the same stationary street view on High; the third used a wider vehicle view at another position, so its draw counts and frame times are not a controlled graphics-preset comparison.

| Capture | Duration | Mean FPS | Median frame time | 95th percentile frame time | Mean game work | 95th percentile game work |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| High, superstorm | 60.1 s | 4.5 | 133.5 ms | 533.4 ms | 37.7 ms | 48.0 ms |
| High, clear, same view | 60.1 s | 3.8 | 166.7 ms | 533.4 ms | 38.2 ms | 47.4 ms |
| Performance, superstorm, vehicle view | 60.4 s | 3.1 | 500.1 ms | 549.9 ms | 37.5 ms | 49.9 ms |

Frame delivery was poor in this browser in clear weather as well as severe rain. These are comparisons within the new build, not measurements of the original branch against the feature. The capture does not establish target-hardware performance, identify the bottleneck or validate a smooth-frame-rate claim.

Renderer resource counts remained at 460 geometries / 114 textures throughout the High superstorm capture, and 521 / 122 throughout the Performance superstorm capture. The clear capture increased from 460 / 114 to 466 / 115 while additional vehicle assets appeared. Peak draw calls were 288, 285 and 129 respectively. These short samples establish bounded counts during the observed storm intervals, not a long-duration memory-leak certification.

County weather materials were reviewed against the installed Three.js shader chunks and covered by the existing Bellwether and climate checks. The story-gated rural ground and road variants were not visited in this live review, so their browser compilation and appearance remain unverified here. Audio integration passed the existing audio checks and source review; this session did not include an audible listening review. Lightning behavior was source- and test-reviewed, but a complete discharge sequence was not captured as visual evidence.
