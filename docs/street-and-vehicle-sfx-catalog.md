# Vesper Bay street and vehicle sound catalog

**Production status.** All 116 planned briefs, including the added pedestrian Foley, are complete across both passes. The [asset list](18-audio-asset-list.md) records the production prompts and placement.

**First pass.** Normal braking, hard braking and sustained tire slip. Aster Hatch, fleet sedan and delivery van engines that change under load. Dry tire roll, distinct nearby traffic, and enough voices and footfalls to hear people using the sidewalk.

## What the first pass addressed

The original asset manifest and playback code showed where coverage dropped out. One generated petrol engine loop covers compacts, sedans, sports cars and police cars. A diesel loop covers vans and heavy vehicles. The loops change pitch and level with driving state. Tire slip and the Civic Hall bus-stop emitter have dedicated samples. The player's ordinary brake pedal has no dedicated cue. Nearby traffic shares one compact-car pass-by and the audio code receives each car's position and speed. The six district beds give the city a background, while four footstep materials share their samples across walking, sprinting and sneaking. [City sound bank](../game/city-audio.ts) · [Asset manifest](../game/city-sfx-manifest.ts) · [Audio frame](../game/audio.ts)

## Brakes, grip and road surfaces

**First** marks the opening batch of ElevenLabs briefs. **Next** adds coverage once the first sounds read clearly in play.

| Asset ID | Batch / length | ElevenLabs prompt | Play it when |
| --- | --- | --- | --- |
| `sfx-car-brake-service` | First / 1.2 s | Ordinary late-1990s passenger car slowing gently to a stop, light disc-pad friction and tire roll tapering down, a small suspension settle, close to the front wheel. | Regular forward braking above a crawl. Keep it subtle and strongest near the stop. |
| `sfx-car-brake-hard-dry` | First / 1.4 s | A hard straight-line stop on dry asphalt, a short rough rubber scrub then a sharp drop in tire noise as the car stops, close wheel-well perspective. | Strong service braking on dry pavement. |
| `sfx-car-brake-hard-wet` | First / 1.4 s | A hard straight-line stop on wet asphalt with a coarse tire scrub and brief sheet of water spray, short controlled release, close wheel-well perspective. | Strong service braking on wet pavement. |
| `sfx-car-slip-dry` | First / 1.3 s | Tight onset of sideways rubber scrubbing across dry coarse asphalt, short rising squeal, close roadside perspective. | Onset of meaningful lateral slip on a dry road. Use the existing wet skid as its wet counterpart. |
| `sfx-car-slip-sustain` | First / 4 s loop each | Tire sliding sideways at a steady speed on **[dry coarse asphalt / wet asphalt]**, ragged rubber friction at a stable pitch and level, continuous close wheel sound. | Hold only while the car is sliding. Make separate dry and wet loops. |
| `sfx-car-brake-creep` | Next / 0.8 s | A light, short brake-pad chirp from a worn sedan in its last few feet to a stop, close foley with a small natural decay. | Occasional low-speed stop on older cars. |
| `sfx-car-handbrake-lever` | Next / 0.7 s each | Close cabin foley of an old mechanical handbrake lever, **[three quick ratchet clicks as it is pulled / one button click and a short spring return as it is released]**. | Handbrake press and release in cars with a lever. Export one asset per action. |
| `sfx-car-air-brake` | Next / 1.4 s | Commercial air brakes vent once as a late-1990s city bus finishes stopping, round pressure hiss and a low mechanical knock, close to the axle. | Actual heavy bus and truck stops. |
| `sfx-car-roll-dry` | First / 8 s loop | Passenger-car tires rolling at constant neighborhood speed on dry coarse asphalt, even granular tread hiss, close wheel well, isolated tire sound. | Dry paved roads, rising with wheel speed. |
| `sfx-car-roll-gravel` | Next / 7 s loop | Slowly turning tires on compacted service-yard gravel, small stones ticking the wheel well, steady crunch with an even seam. | Gravel yards and other mapped unpaved surfaces. |
| `sfx-car-roll-snow` | Next / 7 s loop | Tires compressing packed snow and slush, a muted tread crunch over soft granular hiss, steady wheel speed. | Roads covered by the game's snow layer. |
| `sfx-car-road-puddle` | First / 1.1 s | Two tires cut through one shallow curbside puddle, short slap and widening spray with a fast natural tail. | Crossing a puddle at speed during wet weather. |
| `sfx-car-road-curb` | First / 0.7 s | One rubber tire climbs a low concrete curb, blunt bump followed by one loaded suspension knock, close and dry. | Curb contact with enough vertical change to be audible. |
| `sfx-car-road-rail` | Next / 1.1 s | Passenger-car wheels over a pair of inset railway tracks, two firm hollow steel knocks through rubber with a brief underbody resonance. | Crossing mapped Switchyard rails. Use the existing grate cue on drain covers. |
| `sfx-car-road-bridge` | Next / 0.8 s | Tires cross one ribbed bridge expansion joint with a quick muted double thump and short deck vibration. | A mapped bridge joint crossing. |

Use brake input, speed and deceleration for the pedal cues, and tire slip for the slide. Backward travel uses the reverse layer once the vehicle changes direction. Let the pedal and roll layers tell the player that the car is slowing, even when the tires have grip. Confirm one crossover between those sounds over a full stop.

## Engines across the fleet

Generate four matching 6–8 s loops per engine family. Use the family description and one state prompt below per generation. Name each file `sfx-car-engine-<family>-<state>` and retain the same mic position, engine character and gain reference within a family. These are proposed sound assignments for fictional cars. A vehicle with a similar body and powertrain can share a set.

| Family ID | Batch | Map to | Family prompt |
| --- | --- | --- | --- |
| `compact` | First | Aster Hatch and ordinary small compacts | Worn 1990s naturally aspirated petrol inline-four, light tappet tick, small thin exhaust, slight mechanical vibration. |
| `fleet-sedan` | First | Crown Regent, Regent Cab and routine patrol sedans | Late-1990s fleet sedan petrol V6, smooth low-mid turnover, muted exhaust and modest fan noise. |
| `delivery-diesel` | First | Union Panel and light work vans | Used late-1990s four-cylinder delivery diesel, dry injector clatter, short soft turbo breath under load. |
| `muscle` | Next | Bandit RT and large petrol coupes | Older naturally aspirated V8, loping low rumble at idle and clearly separated exhaust pulses at high load. |
| `sport-turbo` | Next | Falcon Turbo and quick turbo-style sports cars | Late-1990s turbo petrol sports engine with a taut higher buzz and restrained intake whistle under load. |
| `utility-petrol` | Next | Pickups and civilian SUVs | Large, low-revving petrol utility engine, broad fan wash and a weightier exhaust than a fleet sedan. |
| `heavy-diesel` | Next | Vesper Citybus, box trucks, flatbeds and heavy service vehicles | Late-1990s heavy-duty diesel, slower firing pulses with deep fan and exhaust energy and a heavy driveline note. |
| `motorcycle` | Next | Sparrow 250 and street motorcycles | Small four-stroke street motorcycle, exposed engine tick and a narrow bright exhaust note, recorded beside the powertrain. |
| `scooter` | Next | Wren 50 and light scooters | Small late-1990s scooter with a light buzzing engine and a smooth continuously variable drive note. |

| State suffix | Append to each family prompt |
| --- | --- |
| `idle` | Warm engine ticking over at its lowest stable speed, vehicle parked, close engine-bay sound, steady seamless loop. |
| `pull-low` | Engine at a fixed low-to-mid rpm under moderate load, full individual pulses, same close mic position, steady seamless loop. |
| `pull-high` | Engine working at a fixed higher rpm under heavy load below the redline, clear intake and exhaust detail, same close mic position, steady seamless loop. |
| `coast` | Engine driven by the wheels at steady mid rpm on closed throttle, subdued exhaust and audible engine braking, same close mic position, steady seamless loop. |

Blend the loops by revs and load. A parked idle, steady cruise, throttle lift and full pull should sound distinct on the same car. Apply the same engine assignment when the player drives it or hears it from the sidewalk. Keep the current bike and scooter loops available while the matching sets are auditioned.

## Car doors, controls and damage

For a grouped row, generate and label one take family per bracketed option. Start with the listed sound families and reuse an approved accent across similar cars.

| Asset ID | Batch / length | ElevenLabs prompt | Play it when |
| --- | --- | --- | --- |
| `sfx-car-starter` | First / 1.8 s each | Starter engages and a **[small petrol four-cylinder / smooth fleet V6 / light diesel van]** catches and settles into a steady idle, close engine bay of a used 1990s vehicle. | A parked or stopped engine actually starts. Match the start tail to the matching idle. |
| `sfx-car-engine-shutdown` | Next / 1.2 s each | Close **[petrol engine / light diesel engine]** shuts off, one last turn and a quiet mount shudder, clean tail. | Engine is switched off or stalls. |
| `sfx-car-shift` | Next / 0.9 s each | Inside a late-1990s car, **[throttle dips, one small driveline click and the engine settles to a lower note / brief throttle blip and one small gear-engagement knock]**, isolated mechanical foley. | A simulated upshift or downshift. Skip shift accents on the scooter's continuously variable transmission. |
| `sfx-car-reverse-whine` | Next / 5 s loop | Old manual transmission's narrow straight-cut reverse gear whine at a steady crawl, from the cabin floor. | Moving in reverse on an applicable car. |
| `sfx-car-door-open` | First / 0.9 s | Close outside a worn 1990s sedan, door handle pulls once, latch pops, hinge and door seal release with a tiny creak. | Player or passenger opens a hinged door. Use the existing padded slam on close. |
| `sfx-car-van-door` | Next / 1.2 s | Delivery van sliding door rolls once along a worn track, two rattly roller sounds and a firm latch. | Passenger or delivery action with a sliding door. |
| `sfx-car-bus-door` | Next / 1.4 s | Vintage city bus folding door opens, short air puff and two glass-panel shudders from the sidewalk. | An actual bus boarding or unloading event. |
| `sfx-car-cabin-speed` | Next / 8 s loop | Soft steady wind past an older sedan's door seals at speed, muted cabin perspective and even level. | Reaching higher driving speed with doors shut. |
| `sfx-car-cabin-controls` | Next / 0.7 s each | Natural cabin foley of **[one worn turn indicator relay tick / a seat-belt buckle seating / a chunky dashboard switch clicking]**, close, dry and isolated. | Matching simulated or authored action. |
| `sfx-car-hit-curbside` | Next / 0.9 s each | One car bumper clips **[a concrete bollard / a sheet-metal fence / a wooden crate / a hollow trash bin]** at city speed, one clear material hit and short debris settle. | Contact with the corresponding breakable prop or street obstacle. |
| `sfx-car-side-scrape` | First / 1.5 s | A moving car rubs its side panel along another metal panel, rough sustained rasp with a slight trim rattle and abrupt release. | Side-on sliding contact that persists beyond a bump. |
| `sfx-car-glass-break` | Next / 1.1 s | A car side window fractures once, crisp crack followed by small tempered-glass pieces rattling into the door. | A damage event that actually breaks a window. |
| `sfx-car-engine-damaged` | Next / 6 s loop | Older petrol engine running rough, uneven muffled pulses with an intermittent dead beat and weak fan vibration, steady close recorded perspective. | Engine is still running in a severe damage state. |
| `sfx-car-fire` | Next / 8 s loop | Small fire under a damaged car hood, soft close crackle, light sheet-metal ticks and steady air hiss, realistic and contained. | A nearby vehicle is actively burning. |

## Pedestrian impact and voice reactions

Play one padded contact at the character position and layer a separate voice just behind it. Use the short reaction for light hits, the strained reaction for heavier hits, and the fading exhale on the fatal event. The original prompts and durations are in the [production asset list](18-audio-asset-list.md#street-gameplay-foley).

## Traffic from the sidewalk

For close pass-bys, generate a roadside perspective with an approach, closest pass and receding tail. Let the game place the sound on the moving vehicle. For slow or stopped traffic, use the matching engine idle or low-load loop at street distance.

| Asset ID | Batch / length | ElevenLabs prompt | Play it when |
| --- | --- | --- | --- |
| `sfx-traffic-pass-car-dry` | First / 3.5 s | One ordinary 1990s compact or fleet sedan passes near the curb on dry pavement at city speed, soft engine approach, rolling tread, brief receding exhaust. | Ordinary dry-weather car pass. Audition the existing compact wet pass for rainy streets. |
| `sfx-traffic-pass-van` | First / 4 s | One older delivery van passes at moderate speed, rumbly four-cylinder diesel approach, broad tire wash and fading light panel rattle. | Nearby work vans, especially Breakwater and Switchyard. |
| `sfx-traffic-pass-bus` | First / 5 s | One late-1990s city bus rolls by from a sidewalk listener, heavy diesel fan and dual rear-wheel rumble, long natural tail. | A moving transit bus. |
| `sfx-traffic-pass-truck` | Next / 5 s | A loaded box truck passes a listener near the curb, deeper diesel pulses and low-heavy axle thumps, soft tail away down the street. | A moving box truck or flatbed. |
| `sfx-traffic-pass-bike` | Next / 3 s each | One **[small street motorcycle with a bright exhaust / light buzzing scooter]** passes close at a legal city pace and recedes. | Two-wheel traffic, with a matching source class. |
| `sfx-traffic-horn-double` | Next / 1.2 s | Two quick ordinary old-car horn taps, slightly damped through wet outdoor air, clean gaps and fast decay. | An occasional traffic reaction to actual blockage or near contact. |
| `sfx-traffic-horn-heavy` | Next / 1.1 s | One short low two-tone horn from a late-1990s work truck at street distance, firm onset and restrained tail. | A heavy vehicle's horn or appropriate traffic reaction. |
| `sfx-traffic-bed-arterial` | First / 24 s stereo loop | Distant late-1990s city traffic a block away. An even blend of tires and muted engines behind buildings with unhurried movement and a clean seam. | Busy through roads and broad intersections, behind individually audible traffic. |
| `sfx-traffic-bed-side-street` | Next / 24 s stereo loop | A quiet residential street at night, sparse far-off tire wash reflecting between brick walls, a steady low city floor with generous air. | Residential side streets and quiet transitions between blocks. |
| `sfx-traffic-emergency` | Next / 8 s loop each | Period **[ambulance yelp / fire-engine rising wail]** at a controlled level, a repeatable clean cycle and a close exterior source. | Only when a matching emergency vehicle is actively sounding. Use the current patrol siren for police. |

## Sidewalks, storefronts and weather

| Asset ID | Batch / length | ElevenLabs prompt | Play it when |
| --- | --- | --- | --- |
| `sfx-street-walla-small` | First / 18 s stereo loop | A few people talking softly outside a late-1990s corner shop, low overlapping syllables and a clear sense of space, indistinct voices at sidewalk distance. | Small pedestrian groups where people are present. Yield to the cast's actual lines. |
| `sfx-street-walla-busy` | First / 20 s stereo loop | A small outdoor night market with several distant, unintelligible conversations and gentle shifts in activity, even unhurried level and clean loop. | Busy markets and nightlife frontages when populated. |
| `sfx-street-crowd-detail` | Next / 2–3 s each | A brief **[soft laugh from two people / pair of people crossing with coats brushing and shoes shuffling]** in the middle distance on a port-city sidewalk, isolated and natural. | Occasional sound from a nearby pedestrian group. |
| `sfx-foot-dry-asphalt` | First / 0.6 s | One scuffed work-boot heel and toe plant on dry coarse asphalt, short grit release, clear isolated close foley. | Dry road footfalls. |
| `sfx-foot-puddle` | First / 0.7 s | One work boot plants in a shallow street puddle and lifts, compact slap and light heel spray. | Stepping into a puddle. |
| `sfx-foot-sprint-concrete` | First / 0.6 s | One firm running shoe strike on a concrete sidewalk, quick forceful transfer of weight and brisk toe release, isolated close foley. | Sprint cadence on paving. |
| `sfx-foot-scuff` | Next / 0.6 s | One work boot drags a few inches across gritty pavement as the walker stops abruptly, short soft rubber and grit. | A quick stop or hard change of direction. |
| `sfx-foot-stone-step` | Next / 0.6 s | One boot plants on a broad old stone stair with a crisp attack and short soft sole release. | Mapped stairways or entrances with broad stone steps. |
| `sfx-foot-snow` | Next / 0.7 s | One heavy boot compresses a thin layer of snowy sidewalk slush, a fine close crunch and soft lift. | Footfalls on snow-covered ground. |
| `sfx-street-shop-door` | Next / 1.5 s | One hinged glass storefront door swings open from the sidewalk, little brass bell and soft closer movement from a few steps away. | A shop entrance with a door event or an authored storefront emitter. |
| `sfx-street-loading-door` | Next / 2 s | One corrugated loading shutter rattles a short distance and settles on its guide with a hollow metallic knock. | A working garage or freight bay. |
| `sfx-street-litter-wind` | Next / 3 s | A short gust pushes a dry paper wrapper across the gutter, a few soft skitters against coarse pavement, then quiet. | Windy corners with a long gap between events. |
| `sfx-wx-rain-heavy` | Next / 24 s stereo loop | Steady heavy rain on a city roadway and shallow puddles, continuous dense drops, wide outdoor perspective and an even seam. | Storm exterior, blended with the current light-rain bed as intensity changes. |
| `sfx-wx-roof-runoff` | Next / 12 s loop | Concentrated rainwater from one downspout hitting a curb grate, close flow and small splash, even local source. | Only near an active drain or roof edge during rain. |
| `sfx-wx-tarp-gust` | Next / 3 s | One wind gust in an alley shakes canvas stretched on a frame, two soft fabric snaps and then still air. | Exposed market and dock corners with wind. |

## What each district should sound like

Build on the six existing beds. Add a local source where the player can approach it and hear it gain detail. Keep occasional sounds sparse enough that the next block can feel different.

| District | New source brief | Where it belongs and what to reuse |
| --- | --- | --- |
| Breakwater | `sfx-loc-quay-gulls` · Next · 4 s. Two distant gull calls over open water by a working 1990s harbor, one near and one farther out, natural short tails. `sfx-loc-quay-rope` · Next · 3 s. A mooring line strains once against a wooden pier cleat, low creak and wet rope fibers settling. | East Quay waterfront. Reuse water, the South Ferry horn, shipyard chain and Mercer Diner crockery. Let vehicle wash fade at the pier edge. |
| Low Ward | `sfx-loc-market-work` · Next · 3 s. A produce crate set down, loose brown paper sliding on wood, one cloth awning tie taps a post. `sfx-loc-court-window` · Next · 2 s. One old sash window slides a little and clicks shut in a sheltered brick court. | Canal Street Market against the calmer Sutter Court and memorial. Reuse court ball, tarp rain and memorial runoff. |
| Switchyard | `sfx-loc-rail-yard` · Next · 5 s. Distant slow freight-yard wheel flange and one coupling clank, heard across an open industrial yard with a restrained metal tail. | A freight-yard emitter by the sidings. Reuse the garage ratchet, freight pallet, scrap settle and add the wheel-on-rail crossing at the actual road crossing. |
| Municipal Core | `sfx-loc-bus-corner` · Next · 3 s. A small group of shoes shuffles on a wide stone bus platform, short plaza reflections and clean tail. | A populated Civic Hall bus lane. Make moving buses and air-brake releases follow the actual vehicles. Reuse the archive vent and existing local bus-brake sample where the bus is offscreen. |
| Crown Hill | `sfx-loc-terrace-wind` · Next · 14 s loop. Soft breeze through clipped garden trees behind a short wall, delicate steady leaf movement, close and quiet. | Highwater Gardens and exposed terraces, with a sparse traffic bed. Reuse the fountain and the existing leaf gust. |
| Blackglass | `sfx-loc-theater-queue` · Next · 3 s. Several people shift their feet under a theater marquee, shoes scuff and a paper ticket tears once, covered street reflections. | Populated Grand Palace entrance. Reuse marquee buzz, arcade pinball, griddle and localized music spill from the existing radio masters. Use busy crowd texture around Lantern Court. |

## Existing sounds to audition and reuse

- **Vehicles:** wet tire roll and skid, drain grate, door close, generic ignition, bike and scooter mount, player horn, short traffic horn, police siren, light and heavy crashes, damaged trim rattle and wreck settlement. Match their level and texture to the new family before selecting replacements.
- **On foot:** the current wet asphalt, concrete, metal grate and gravel steps, cloth movement and the crowd panic cue. Keep pedestrian cast lines and incidental crowd textures independently timed.
- **Weather and world:** the six district beds, street and windshield rain, wipers, awning drips, thunder, harbor gust and the landmark sounds listed above. The existing bus-brake asset can be auditioned for a vehicle-bound version.

## ElevenLabs settings and in-game listening checks

- Use **Sound Effects** and enable **Looping** on loop rows. Use the duration in each row as a starting point. Generate each bracketed choice separately and append a descriptive suffix to the ID, such as `sfx-car-starter-compact_t01.wav` for the first compact starter take. Ask for plausible late-1990s location sound or close foley, with the named source isolated. Reserve stereo for beds and use mono for sounds the game positions in the world.
- Start with one batch per brief. Save the untouched takes with the catalog ID and take number. Keep one approved copy of each loop and two to four naturally different takes for common one-shots. Match closely related engine states in tone and level and listen through three loop joins. [Project audio provenance and mastering](13-audio-and-asset-provenance.md#city-sound-sources)
- **Drive out of Breakwater in the Aster.** At normal game volume, hear the engine catch and settle. Pull away, lift off, brake gently, brake hard, reverse and handbrake around a corner. The gentle stop, hard stop and sideways slide should be identifiable by ear. Repeat on wet and dry pavement and over a grate or rail crossing.
- **Stand at a Municipal intersection and a Low Ward market corner.** Hear a sedan, delivery van and bus approach, cross the listening position and recede. A stopped vehicle should idle at its own position. Walk from dry road to pavement to a puddle. Listen for the crowd to grow as Mara approaches it and for space around the voiced encounters.
- **Drive all six districts at normal gameplay zoom.** With radio off, hear each district's street activity from the route and its local details at the curb. Turn the radio on and confirm the nearest traffic, brakes, horn and key dialogue remain legible. Check wet and dry weather and compare cabin, sidewalk and doorway perspectives at the same spot.
