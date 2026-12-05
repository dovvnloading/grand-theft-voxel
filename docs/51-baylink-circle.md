# Baylink / Vesper Circle

Baylink adds a continuously operating elevated railway to Vesper Bay. Two three-car sets serve all six city districts on a 2.798 km circuit. The service stays inside the base city, so it never bypasses a regional campaign gate.

## Riding

Open **Pause → Baylink · City rail**, or expand **BAYLINK / VESPER CIRCLE** in the atlas, for live arrivals and station directions. Walk to a signed street lift. When a train is boarding, use **E / controller Y / touch USE** to board for free. Onboard, that control requests the next stop; using it again cancels the request. At an open platform, it leaves immediately. A requested exit waits for the doors to open and for a safe street position.

Rail travel is available between assignments, including before accepting the opening harbor-phone job. Active vehicle jobs, passenger escorts, pursuits, interior activities and incompatible activities keep their existing requirements. The train does not take ownership of a parked vehicle. Checkpoints return a passenger to a station entrance instead of restoring a player in midair.

## Route and district use

| Order | Station | Lead car stop (x, z) | Street entrance (x, z) | Nearby destinations |
| --- | --- | --- | --- | --- |
| 1 | Breakwater | −218, −80 | −228.2, −89.65 | Longshore Hall, Ferry Quarter |
| 2 | Low Ward | −320, −288 | −310.35, −298.2 | Clinic, Canal Market |
| 3 | Municipal | −320, −528 | −310.35, −538.2 | Civic Hall, Dispatch Archive |
| 4 | Crown Hill | −192, −640 | −181.8, −630.35 | Highwater, Title Office |
| 5 | Blackglass | 480, −512 | 470.35, −501.8 | Blue Hour, Palace |
| 6 | Switchyard | 480, −272 | 470.35, −261.8 | Freight Exchange, Quinn |

The railway runs north through Low Ward and Municipal Core, east across Crown Hill, south through Blackglass and Switchyard, then west through the harbor streets. A dogleg follows x = 320, z = −160 and x = −160 around the original mission blocks. This keeps every added ground footprint outside the original encounter rectangle while allowing regular structural supports. The old industrial ground sidings retain their existing crossings and parcel setbacks.

Eight 24 m radius curves connect the straight district runs. Arc-length sampling gives constant physical spacing on curves, and both bogies of each coach follow the alignment independently. Curvature is signed for the two reverse curves in the harbor dogleg. The rail head is 8.6 m above street level; platform tops are 9.95 m, matching the rolling stock. Three 12 m cars have 12.8 m center spacing. Each 48 m platform extends from 34 m behind to 14 m ahead of the lead car stop and sits on the travel-right side.

## Construction and presentation

The viaduct has open steel stringers, continuous rail heads and webs, timber sleepers, tie plates, riveted side girders, cable trays and a guarded maintenance walk. Spaces between sleepers preserve views of street activity. Kerb-side portals leave driving lanes clear and avoid intersections, station approaches and occupied pavement. Vertical-street portal spacing and station stair locations preserve the existing curb-parking reservations, including the parked vehicles' placement clearance. A blocked pavement can use a reinforced cantilever from the clear side.

The district stations share a coherent kit with individual accent colors. They have tactile edges, car waiting markings, slatted seating, route cabinets, emergency cabinets, bins, standing-seam canopies, lit fixtures and large roof names. Street access includes a full stair flight with continuous sloping handrails and a glazed lift shaft. The lift vestibule is the boarding point; the game's planar walking model does not independently simulate climbing stairs.

Fixed structures use the existing city spatial batches and finishes. All station names and warnings share one sign atlas and material. The rolling stock renderer maintains the detailed moving models and animated signal aspects. Track, stops, movement, collision and map locations consume the same route definitions.

## Rolling stock, sound and riding view

The original cream-and-teal Series 420 sets have two cab ends and a middle saloon. Their bodies include window openings and glazing, cab controls, drivers, wipers, mirrors, running lamps, door warning lamps, gutters, destination lettering, roof vents, rotating fans, service hatches and antennas. The underframes carry battery boxes, reservoirs, grilles, piping and articulated bogies with wheelsets, brake hardware and suspension details. Flexible gangways and drawgear span the actual car ends through both curve directions. Body parts and moving components are batched with shared materials and skeletal transforms.

Saloon interiors contain seating, grab rails, luggage shelves, lighting and commuters. The selected protagonist occupies a reserved middle-car seat in their current outfit; that car's roof cuts away while aboard. The camera follows the train's interpolated position with a modest look ahead. A service card replaces the street objective, while the map shows the loop, stations and both moving trains. Reduced-motion and reduced-flash settings carry through the train presentation.

Traction harmonics respond to speed and acceleration. Rolling noise, rail-joint impacts, curve flange sound, air release, arrival chimes and door warnings follow the actual movement and phase transitions. Outside sound has distance falloff, stereo position and restrained Doppler shift; the cabin uses a quieter filtered mix. Speech ducks the train bed. Two continuous voices and at most 24 temporary sounds bound allocation; pausing clears scheduled effects, and resuming cannot replay a backlog. Train presentation and sound are suppressed in separate interiors, yard scenes, holidays and walking epilogues.

![Baylink cab, windows, roof equipment and bogie geometry](showcase/baylink-geometry.png)

*Software geometry review of the actual posed Three.js meshes. This is not an in-game screenshot: canvas lettering, game lighting, reflections, atmosphere and postprocessing are omitted.*

## Operation and files

Acceleration, service braking, curve limits, station dwell, door phases and following clearance are simulation state. Arrival estimates preview those rules, including intervening stops, instead of dividing distance by cruise speed.

Service uses 22 m/s maximum speed, 1.05 m/s² acceleration and 1.45 m/s² service braking. Curve limits remain active until the rear of the consist clears the bend. Stops have 13-second dwell and 1.15-second door phases. Two sets begin at separated stations and maintain following clearance. Menus suspend service with the rest of the game.

Riders cannot operate street weapons, switch protagonist, or start a competing activity. The street crowd and nearby road traffic continue moving below. Traffic and pedestrian perception exclude the elevated passenger's ground projection. Boarding and disembarking update the safe checkpoint; a held interaction or attack cannot turn the arrival frame into an accidental reboarding or street attack. If a vehicle blocks the entrance, the train holds its doors while a safe exit is found.

`game/rail-transit.ts` defines the route, stations and structural footprints. `game/core/rail-transit.ts` owns operation and passenger state. `game/render/rail-transit.ts` builds fixed structures, while `game/render/trains.ts` presents rolling stock and signals. `game/ui-rail-transit.ts` supplies the service card and atlas directory, and `game/rail-audio.ts` supplies movement and service sounds.

Only ground supports, lift shafts and stair footprints enter the normal collision world. The elevated track never becomes an invisible ground wall. Existing industrial `railwayAt` queries remain unchanged.

## Layout and regression review

Manual inspection against the fully populated city found clear entrances, exits and short pavement approaches at all six stations. The final alignment has 75 portals and 174 ground footprints with no overlap against existing colliders and no intrusion into the original encounter rectangle. A 3.3 m envelope along the route contained no existing obstacle of 7 m height or taller, including the new reverse curves.

The existing city geometry test passes its material, sign texture, spatial batch and per-landmark culling budgets. The existing curb-parking traffic test also passes all three original vehicle pairs and their complete street loops. An initial layout occupied parking-clearance envelopes and changed the seeded parking distribution; moving the actual supports and stairs restored the original spaces without changing traffic behavior or spawn rules. The city suite reports two unrelated failures on both this work and unmodified commit `3f61043`: the Longshoremen's Hall interaction pad and the Palace Street recording booth's sidewalk clearance. No test cases, assertions, suites or CI checks were added or modified.

An integrated manual rehearsal boarded at Breakwater through normal interaction, requested Low Ward, and returned to the street with health and cash unchanged. Movement and attack inputs stayed inactive aboard, 40 ambient cars moved during the ride, character switching was blocked, and checkpoint restoration cleared the ride and returned to the recorded ground entrance. Separate service rehearsals covered repeated circuits and every stop. The door, wheel, bogie and coupler poses were also inspected from exported real meshes, including both curve directions.

The visible review browser reported WebGL disabled and could not launch even the pre-change public build. No visual gameplay or audio listening pass is claimed. The production build, existing regression checks and Pages deployment verification remain distinct from that unavailable graphics review. No test cases, assertions, suites or CI checks were added or modified.
