# Vesper Bay visual QA

## Before editing

Ran the original game in a fresh Chromium WebGL 2 session. Captured the title, the Explore Vesper Bay driving HUD, a keyboard exit and walk, and the HUD at 390 × 844 after opening and closing the atlas. A separate scene survey used the game's renderer, city, vehicles, camera and high quality preset at fixed coordinates and 1120 × 630. This made it possible to compare the same blocks after editing. The browser reported zero console or page errors. All 118 automated tests and the production build passed.

| View | Observation |
| --- | --- |
| Breakwater, South Ferry | The terminal looks like a wide office roof with two vents. Nothing in its silhouette suggests a transit hall. |
| Low Ward, Canal Market | Six identical striped squares sit in a large olive court. From above it is difficult to distinguish the tenement fronts and market lanes. |
| Switchyard, Freight Exchange | The depot and adjacent sheds repeat thin parallel ribs and flat skylights. The rails barely register against the paving. |
| Municipal Core, Civic Hall | The central rooftop box covers the roof sign. Columns and public entrance are almost invisible at the driving angle. |
| Crown Hill, Highwater Gardens | The formal garden reads as a pale cross with four small cuboids and a square fountain. The terraces around it have the same dark roofs as the docks. |
| Blackglass, Grand Palace | A pink roof outline and a label carry most of the theater's identity. There is little marquee or vertical presence. |
| Mercer and the seawall | The diner has a convincing striped awning, but most of the roof is empty. At the seawall the broad, bright blue sheet of water has little relation to the pier lights. |
| Driving and walking | The nearly vertical camera keeps intersections clear but compresses most façades to narrow strips. Asphalt repairs and puddles appear as isolated hard rectangles. The grain is especially visible on quiet pavement. |
| Weather and interface | The renderer always draws the same falling lines. Roofs, leaves, water and ambient sound stay fixed. The HUD always reports October 16 and wet asphalt while driving, including when reduced motion hides the rain. |

The original city contained 110,573 box instances and 65 sign textures across 182 geometry batches. At the six fixed district views the high preset issued 97–155 draw calls and submitted approximately 386k–931k triangles including shadows and postprocessing. These are scene measurements from software-rendered Chromium. They provide a baseline for the cost of adding detail.

## Changes to prioritize

1. Expose street-facing architecture while keeping Mara, her car and nearby interaction points readable. Give each district a recognizable roofline and its major landmark an entrance or crown large enough to read at driving zoom.
2. Separate road, paving, masonry, vegetation and water through material behavior. Improve surfaces at driving scale before adding small props.
3. Connect seasons and weather to foliage, ground and roofs, harbor reflections, atmosphere, sound and player-facing forecasts. Preserve the campaign's October opening and make the alternatives reachable in play.
4. Repeat the fixed views, controls and full regression suite. Inspect performance graphics, reduced effects, save continuity and desktop framing.

## The revised city

The camera stays north-up. It comes closer when Mara walks or brings the car to a stop, pulls back with speed, and steepens when a building just south of her would hide her. The ferry has a ribbed glass transit hall, the factories have stepped northlights, and Civic Hall has a colonnade and copper dome. Crown Hill has slate terraces, dormers and planted parterres. The Palace has a stepped crown, a vertical neon blade and a bulb-lined marquee. The mission blocks retain their authored doors, gates and vehicle bays.

![The original and revised ferry terminal, civic hall and Grand Palace captured from the same positions.](showcase/city-architecture.webp)

Masonry courses, window bays, blinds, stone joints and standing water now shade in world units. This replaced thousands of boxes formerly used to draw individual panes. The High preset samples scene color and depth to put actual nearby buildings and lamps into wet-road reflections, adds contact shading, and antialiases the image after tone mapping. The Performance preset retains the surface finishes and seasonal changes with a smaller precipitation budget.

In Explore Vesper Bay the year advances through four 90-second fronts per season, with a 12-second transition between fronts. The schedule uses existing saved play time. A paused shift holds its forecast and a resumed checkpoint returns to the same point in the cycle. The automatic campaign season stays in autumn. Season and forecast can be held independently in Settings. Weather changes the presentation and ambient mix. Vehicle traction and mission timers keep their original tuning.

![Highwater Gardens through the four seasons.](showcase/vesper-seasons.webp)

## Findings during the second pass

- The initial Palace treatment lit broad areas of roof. Narrow edge strips now trace the stepped crown and leave the roof itself dark.
- Regular wave bands made the harbor look tiled. The final water combines two scales of moving ripples, shoreline foam and separate amber and blue mooring lights at each pier.
- The first Harbor Master roof layout put a vent over the sign. Signed buildings now put their ventilation equipment toward the rear. The harbor office has its own glazed lookout and signal mast.
- Maximum driving zoom on an ultrawide display exceeded the original square precipitation field. The field now sizes to the monitor's aspect ratio and keeps particles anchored to the city as the camera moves.

## Desktop verification

| Check | What was exercised |
| --- | --- |
| Campaign and chapter | Started P00 through the title screen, accelerated, steered, braked, got out, walked, zoomed and opened the atlas. Started M03 separately, spoke to Inez and saw the objective advance to finding Kian. |
| Free roam and saves | Tracked a ticket through the atlas. Selected each of the six forecasts through Settings. Reloaded the city save with the winter and snow preferences intact. A separate browser-profile checkpoint placed just before the seasonal boundary advanced into winter through normal play. |
| Desktop display and accessibility | Checked High at 1920 × 1080 and the HUD and settings at 2560 × 1080. Performance graphics retained the winter surfaces. Reduced flashes held the storm light steady. Reduced motion removed airborne particles and froze water animation while preserving snow cover and bare branches. |
| Renderer | Inspected the six district views, Mercer and the seawall. Cycled all 24 season and forecast combinations twice at one fixed viewpoint. Geometry and texture counts stayed level on the second cycle. A pixel comparison in Blackglass confirmed that enabling wet reflections changed the rendered scene. |
| Automated regression | Added checks for a full forecast year, independent overrides, the autumn–winter transition, save continuity, storm cue timing, camera occlusion and the ultrawide particle budget. The full suite also exercises P00 and M03 playthroughs, routing, save rotation, contracts, audio and input. |

At the end of the first visual pass the static city contained **52,753 box instances in 152 geometry batches**, with four shared box materials and 65 sign textures. The fixed district views submitted roughly 278k–609k triangles on High, including shadows and postprocessing. The locations matched the baseline survey, with the revised driving camera in use.

### Frame times on desktop hardware

Each capture ran for 60 seconds after a three-second warmup in the production build, using Chrome with WebGL 2 on an NVIDIA GeForce RTX 3060 Ti. The viewport was 1920 × 1080 at native pixel ratio with High graphics. Both stationary captures started in the same car at Breakwater, with live city traffic.

| Capture | Average FPS | 95th percentile frame | 99th percentile frame | Peak draw calls | Peak triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Original, parked at Breakwater | 60.0 | 16.8 ms | 16.8 ms | 124 | 402,471 |
| Revised, parked at Breakwater | 60.0 | 16.8 ms | 16.8 ms | 110 | 289,498 |
| Revised, driving in a thunderstorm | 60.0 | 16.8 ms | 16.8 ms | 209 | 660,624 |

The storm drive reached 104 km/h and crossed Breakwater, Low Ward, Municipal Core and Crown Hill. All three captures recorded 3,601 frames, zero frames over 33 ms and zero dropped simulation time. The browser reported no errors during the route, district survey or menu and checkpoint checks.

All **123 automated tests passed** on the revised source, up from 118 in the baseline run. The TypeScript check and Vite production build passed.

## Follow-up lighting audit

The lighting baseline uses ten fixed, native 1440 × 810 frames captured on the RTX 3060 Ti. It includes clear Civic Hall and the freight exchange, rainy Breakwater and the Palace, the overcast market, snowy gardens, harbor fog and two driving views. The camera, weather and simulation clock are fixed for repeat captures.

| Finding before the lighting changes | Detail to inspect again |
| --- | --- |
| Ambient occlusion consists of four depth taps roughly three pixels from the receiver. | Vents, dome steps and market awnings have little shading where they meet a larger surface. The effect changes scale with zoom. |
| One moving directional shadow map uses the same narrow filter at every distance. | Tall buildings have hard, cut-out shadows. Small roof hardware loses contact at its base. |
| The hemisphere lights enclosed alleys much like exposed paving. Streetlamp pools sit on horizontal planes. | Look for a transition from open sky to a sheltered wall and light reaching the side of a passing car. |
| Large roof and wall faces meet at mathematically sharp edges. Snow hides more of this relief. | Look for highlights along metal edges, a readable stair-step on the dome, and depth in the winter garden. |

### Ambient occlusion and light

High graphics samples the depth buffer in eight directions at five distances measured in metres. The renderer integrates the visible arc of the sky at half resolution, then uses depth and surface normals to combine neighboring samples at native resolution. Roof details, cars and people all participate. The sampling pattern stays fixed as the camera moves. [Research on horizon-based ambient occlusion](https://www.activision.com/cdn/research/PracticalRealtimeStrategiesTRfinal.pdf)

The city also bakes sky visibility and the colored contribution from 373 fixtures into five elevation layers. A wall can screen a lamp or part of the sky even after it leaves the camera view. Moving actors sample the field at their own position. High adds a shadow map for the streetlamp nearest the player and integrates light through visible mist. Both graphics presets use the baked lighting and a filtered HDR environment for material reflections.

Directional shadows now measure the gap between an occluder and its receiver. Small details stay attached at the base. The edge from a high roof spreads across the street below. Clouds broaden the source and the winter sun sits lower. The shadow camera snaps to the light's texels to keep its edges steady while driving. [NVIDIA's percentage-closer soft-shadow method](https://developer.download.nvidia.com/shaderlibrary/docs/shadow_PCSS.pdf)

Box edges catch light across a narrow chamfer. Recessed window frames, copper patina, lapped metal roofs and the rounded heads of cobblestones respond to light angle. Rain smooths exposed surfaces. Snow fills much of the fine relief and raises roughness. Two problems surfaced in the repeat captures. Correcting shadow depths for the slope of the receiver removed the repeated outlines from thin poles. Filtering reflected light by distance and the wet finish removed a conspicuous repeating wave beneath the ferry canopy.

![Matched views of the market, snowy gardens and the Grand Palace before and after the lighting changes.](showcase/vesper-lighting.webp)

### Lighting verification

| Check | Result |
| --- | --- |
| AO isolation | At Canal Street Market, switching only AO changed 314,746 of 1,166,400 pixels by more than three 8-bit levels in at least one channel. The median visibility across the view was 0.998. Open pavement retained its light while contact areas deepened. |
| Shadow edge width | Two identical five-metre-wide roofs were placed at elevations of 0.65 m and 8 m above a test receiver. With the same light, the 10% to 90% shadow transition measured 0.10 m for the low roof and 2.33 m for the high roof. The hard-shadow reference measured 0.075 m and 0.05 m respectively. |
| Changing season, forecast and quality | All 24 combinations ran twice at a fixed viewpoint with stable geometry and texture counts on the repeat. Performance kept the district lighting and snow cover. Switching back to High restored the live AO and shadow maps. |
| Geometry | Dense shadow casters are batched by street block. Flat markings and sparsely distributed emissive details use larger batches. The city uses 52,538 box instances, 237 batches and four shared box materials, within the existing 240-batch regression budget. |

The latest production build passed all **125 automated tests**. The desktop playthrough covered driving, walking, the atlas, the Mercer briefing, changing quality, restoring a checkpoint across a season boundary, and the HUD and settings at 2560 × 1080. The browser reported no errors in these checks or in the ten fixed lighting views.

The following 60-second captures used 1920 × 1080 High, native pixel ratio and the same RTX 3060 Ti and production capture tool as the first pass. Traffic was active in both runs.

| Latest build | Average FPS | 95th percentile frame | 99th percentile frame | Peak draw calls | Peak triangles |
| --- | ---: | ---: | ---: | ---: | ---: |
| Parked at Breakwater in rain | 60.0 | 16.8 ms | 16.8 ms | 158 | 185,669 |
| Thunderstorm drive through four districts | 60.0 | 16.8 ms | 16.8 ms | 263 | 416,329 |

The storm route reached 104 km/h. Both captures recorded 3,601 frames, with zero frames over 33 ms and zero dropped simulation time. The preceding lighting build had peaked at 660,624 triangles on the same drive.

A separate WebGL GPU timer measured 64 frames in a stationary storm view under a streetlamp at 1080p High. The complete render took 15.80 ms at the median and 17.17 ms at the 95th percentile. The half-resolution horizon pass itself took 0.23 ms at both percentiles. These GPU timings describe that individual view. The table above uses frame intervals during play.
