# District architecture at driving zoom

The latest pass compares neighboring buildings and follows them through six districts in the starter car. [Current drive and screenshots](#final-six-district-drive) · [Before-and-after roof survey](#rebuilding-adjacent-addresses).

## Before the building changes

The baseline was a continuous 1.83 km drive from the Breakwater starter car through Low Ward, Municipal Core, Crown Hill and Blackglass to Switchyard. It used the production game, keyboard controls, active traffic, 1920 × 1080 High and the untouched driving zoom. Clear autumn weather held the lighting consistent. Two moving screenshots per district recorded the buildings along ordinary streets. Capture speeds were 60–64 km/h.

| District | What the driver could see before the changes |
| --- | --- |
| Breakwater | Long warehouses and garages read as dark plates with three parallel lights. The working wharves have little architectural separation from the rail district. |
| Low Ward | Both the narrow tenements and the long court buildings have a flat lid, a small rooftop box and the same front window grid. The row of houses is difficult to count from above. |
| Switchyard | Four nearly identical sheds were visible from the southbound street. The roof lights occupy only a patch of each unbroken roof. |
| Municipal Core | Two stone blocks flanking the road share a rectangular penthouse and evenly lit windows. Neither the upper floor plan nor the entrance distinguishes one office from the next. |
| Crown Hill | An eastbound view shows the same green rectangular crown on both sides of the street. The bright cap obscures the suggested mansard shape. |
| Blackglass | Whole blocks repeat Low Ward's box and rooftop equipment in a darker palette. Only the theater has a recognizable night-district silhouette. |

## After the building changes

The starter car completed the same 1.84 km route in 117 seconds at 1920 × 1080 on High, with traffic running. It left the recovery yard, headed west along the freight road, turned north through Low Ward and Municipal Core, continued east across Crown Hill and Blackglass, then turned south into Switchyard. The camera used its default 1.0 zoom and its normal speed-dependent pullback throughout.

The HUD identified all six districts. Two moving frames per district showed 57–62 km/h on the dashboard. The car stayed in view along all five legs. The route used ordinary keyboard steering, braking and acceleration, with position read from the minimap. Each before-and-after pair was sampled within two metres of the same spot. The individual district links open the full, uncropped 1920 × 1080 frames.

| District | Ordinary buildings rebuilt | What was visible from the car | Speeds in the two frames |
| --- | ---: | --- | ---: |
| Breakwater | 39 | The two pitches of the boat loft and the lower lean-to separate at a glance. At the yard, the signs on Rook & Venn and Bell Auto are readable in front of the new roofs. [Full frame](showcase/driving/breakwater.webp) | 62 / 62 km/h |
| Low Ward | 84 | A long tenement frontage breaks into individual tile and slate gables. Chimneys, shop awnings and short rear wings pick out the houses around the court. [Full frame](showcase/driving/low-ward.webp) | 61 / 61 km/h |
| Municipal Core | 25 | Limestone office wings enclose a lower glass atrium. The colonnade and entrance canopy cast separate shadows. Farther north, the copper dome marks Civic Hall across the street from a setback office. [Full frame](showcase/driving/municipal-core.webp) | 57 / 61 km/h |
| Crown Hill | 32 | Dormers break the slate slopes. A turreted villa, a glass conservatory and a cross-gabled wing can be picked out from the same street. [Full frame](showcase/driving/crown-hill.webp) | 60 / 60 km/h |
| Blackglass | 70 | Clipped hotel corners, neon fans and projecting marquees distinguish neighboring buildings. The Grand Palace keeps its lit marquee and stepped crown. [Full frame](showcase/driving/blackglass.webp) | 61 / 62 km/h |
| Switchyard | 23 | The sloping northlights span the workshop bays. From the same street the folded monitor roof, lowered boiler annex and banded stack give the other plant a different profile. [Full frame](showcase/driving/switchyard.webp) | 61 / 58 km/h |

![The same six streets before and after the roofline changes.](showcase/district-rooflines.webp)

## What the first repeat drive changed

The first Blackglass pass left broad, single-color terraces and several similar stepped crowns. The revised cinema has a separate projection house, angled illuminated fins and a street-facing blade. Roof paving now meets a narrow metal coping. At the civic entrances, the initial cornice hid the door from the driving camera. Moving the portico forward, framing the glazing and lighting the threshold made it visible in the repeat captures.

The roof mesh and its shadow caster share the same slopes and clipped corners. Slate courses, clay tile and standing-seam zinc follow the pitch. The sky and streetlamp lighting bake also reads the actual upper walls, courts and slopes. Street-level bases follow the existing collision footprints.

## Seasons and gameplay

A separate 1.83 km drive used the in-game settings to change conditions at district boundaries. It covered spring rain on the quay, clear autumn in Low Ward, spring overcast at Civic Hall, winter snow on Crown Hill, summer rain in Blackglass and clear summer in Switchyard. Snow picked out the dormers and turret shadows. Wet pavement picked up light below the theater entrances. Six excerpts show the moving game with its HUD and default camera. [Watch the 25-second drive](showcase/vesper-district-drive.mp4)

The production browser smoke check also covered driving, exiting and walking, the atlas, the Mercer briefing, restoring a checkpoint across a season change, the Performance graphics preset, reduced motion and ultrawide controls. Both six-district verification drives and the smoke check completed without browser or shader errors.

## Desktop performance and regression checks

The game's built-in performance capture ran for 60 seconds at native 1920 × 1080 on High in Chrome, using an RTX 3060 Ti. A separate thunderstorm drive reached 104 km/h through Breakwater, Low Ward, Municipal Core and Crown Hill. Across 3,601 frames it averaged **60.0 FPS**, with **16.8 ms** at both the 95th and 99th percentiles. The capture recorded zero frames over 33 ms, zero dropped simulation time, a peak of 262 draw calls and 381,701 triangles.

The city uses 45,875 instanced solids across 239 spatial batches with four shared box materials and 65 sign textures. Of those solids, 776 have a pitched or tapered top and 1,256 have clipped corners in plan. The full build passed TypeScript and all 130 automated tests, including checks on street orientation, solid ground footprints, shadow geometry, rotated roof lighting and culled draw batches.

[See all six uncropped gameplay views together](showcase/six-district-drive.webp).

## Neighboring-building audit

Reviewing the same streets block by block exposed repetition the district checklist missed. In Blackglass, 52 of 70 ordinary buildings occupied 22 × 23 m rectangles. Low Ward had 54 instances of its 16 × 18 m lot. Eleven Crown Hill blocks placed the same pair of 21 × 36 m villas. At the starter yard, Bell Auto and Rook & Venn shared the same roof assembly.

Before changing the city, a geometry survey compared 958 pairs of same-district buildings whose centers were within 85 m. It sampled roof elevation on a 14 × 14 grid, scaled out footprint and overall height, and compared rotations and reflections. Color and small trim had no effect. At a mean height difference of 5.5% or less, 242 pairs qualified as close matches, including 51 of the 61 Crown Hill pairs. A separate comparison found 607 pairs with identical ground dimensions.

## Rebuilding adjacent addresses

The city now places 49 building types across 273 ordinary addresses. Large volumes describe each use, including the parish nave and transept, the print shop’s northlights, the rail turntable, the roof lido and the jazz club’s record-shaped bandstand. Copies of a use are at least 91 m apart. Their main halls, extensions and courts occupy different parts of their parcels. Each address has a distinct combination of use and layout. Canopies, loading shutters, poster cases, shop windows and porches face the nearest street. Eighteen businesses have lettering at a single address each.

The new ground plans fit within the old solid buildings. Cutting back 238 footprints made room for 192 finished side courts, including brick walks, inset dance floors and planted garden strips. Twenty-four existing signed addresses received individual models. On the opening street, Bell Auto’s curved ribbed roof now faces Rook & Venn’s pitched repair loft across the yard entrance.

| District | Building types | Neighbor pairs checked | Similar roofs before | Similar roofs after | Matching ground dimensions before → after |
| --- | ---: | ---: | ---: | ---: | ---: |
| Breakwater | 7 | 67 | 48 | 0 | 19 → 1 |
| Low Ward | 10 | 471 | 28 | 0 | 307 → 12 |
| Switchyard | 7 | 41 | 10 | 0 | 13 → 0 |
| Municipal Core | 7 | 54 | 21 | 0 | 23 → 1 |
| Crown Hill | 8 | 61 | 51 | 0 | 47 → 2 |
| Blackglass | 10 | 264 | 84 | 0 | 198 → 8 |
| **All districts** | **49** | **958** | **242** | **0** | **607 → 24** |

The before-and-after comparison uses the same address pairs selected from the original map. A second check compares all **37,128** pairs of ordinary buildings across the final city, including buildings far apart and in different districts. The closest pair differed by 6.65% on the normalized height grid. No pair fell within the 5.5% similarity threshold. The regression suite checks this directly against the modeled roofs, with address lettering enabled and pieces under a metre wide or deep excluded.

![The same eight Blackglass lots and four Crown Hill houses on consecutive builds. Both columns use the same street crops at default driving zoom.](showcase/neighborhood-variety.webp)

## Final six-district drive

The final production build completed the 1.837 km route in 118 seconds with traffic, using the starter car, keyboard controls and default 1.0 zoom. The game ran at 1920 × 1080 on High in clear autumn weather. All twelve capture points were within two metres of the corresponding points on the baseline drive. The dashboard showed 59–63 km/h across those frames. [Watch six excerpts from the continuous drive](showcase/neighborhood-drive.mp4).

| District | Visible from the moving car |
| --- | --- |
| Breakwater | The sea-green ribs and enamel fin pick out Bell Auto before the name comes into view. Rook & Venn has separate repair bays. Farther west, condenser fans sit beside two gabled annexes at the ice plant. [Full frame](showcase/streets/breakwater.webp) |
| Low Ward | The parish hall’s crossing and copper spire stand above the brick roofs. Across the road, the market has a central glazed aisle and the corner pub has a round turret. [Full frame](showcase/streets/low-ward.webp) |
| Municipal Core | The council chamber tapers toward the intersection. Its green-roofed rear wings, the blue glazed transit hall and the ribbed records building have different profiles on the same approach. [Full frame](showcase/streets/municipal-core.webp) |
| Crown Hill | The manor wraps a lawn and pool. A taller red-tiled belvedere faces the same street, with a slate villa and timber lodge across the road. The four forecourts include a bench, stone gardens and a planted bed. [Full frame](showcase/streets/crown-hill.webp) |
| Blackglass | Turning south after the Grand Palace brings eight buildings into the same view. The turquoise lido, triangular flatiron, fan-front cinema and round jazz club each have their own outline. [Full frame](showcase/streets/blackglass.webp) |
| Switchyard | The engine bays fan out across the roundhouse. The coal conveyor and water tower sit south of it. The freight exchange across the road keeps its long sawtooth roof. [Full frame](showcase/streets/switchyard.webp) |

The final city uses 47,728 instanced solids in 238 spatial batches, four shared box materials and 83 sign textures. There are 1,807 pitched or tapered solids and 1,800 solids with clipped corners. The production build passed TypeScript and all 135 automated tests. The drive and separate gameplay smoke check completed without browser or shader errors. The smoke check covered campaign entry, driving and walking, the atlas, all four seasons, six weather conditions and restoring a checkpoint across a season change.

A separate 60-second thunderstorm drive on the final build reached 104 km/h through four districts. At native 1920 × 1080 on High, Chrome on the RTX 3060 Ti averaged 60.0 FPS across 3,601 frames. The 95th and 99th percentile frame times were both 16.8 ms, with zero frames over 33 ms and zero dropped simulation time. Peak rendering load was 261 draw calls and 359,541 triangles.
