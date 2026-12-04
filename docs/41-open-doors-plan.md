# Open Doors — twenty interiors for Vesper Bay

## Intent

Make familiar buildings worth entering. Twenty existing city addresses receive authored, walkable public interiors. Each room has a recognizable focal composition, a working or service zone, a quieter secondary area, contextual interactions, and people whose placement explains how the space is used. The established muted voxel art direction remains the visual foundation; stronger colored light belongs to the nightlife venues.

This expansion preserves the exterior city, story access, existing weapon and clothing retailers, and Flat 4. Local room coordinates sit behind the real named-building entrance. The player's city position stays at the threshold while the room is active. Furnishings and collision share one plan, and only the active venue's room needs to remain resident in memory.

## Authored roster

| Interior | Existing facade | Composition and secondary area |
| --- | --- | --- |
| Mercer Diner | `mercer` | Long chrome-edged service counter, red booths, kitchen pass and coffee corner |
| Saint Electric | `saint-electric` | Electronic dance floor, DJ console, speaker stacks, side bar and coat-check lounge |
| Blue Hour | `blue-hour` | Intimate cocktail bar, bottle wall, listening corner and paired booths |
| The Palace | `east-theatre` | Broad disco floor, stage, backlit booth, side banquettes and quieter entrance lounge |
| Harbor Hotel | `north-hotel` | Reception and key wall, luggage, a worn central rug and residents' lounge |
| Quay Fish Market | `east-fishmarket` | Refrigerated display, produce and dry-goods aisles, scales and packing bench |
| Union Taproom | `union-annex` | Narrow working pub, timber bar, snug tables and a rear pool room |
| Breakwater Union Hall | `union` | Meeting floor, committee table, noticeboards and tea service |
| Harbor Master's Office | `dock-office` | Tide charts, communications desk, ledgers and visitor bench |
| South Ferry Terminal | `city-ferry-terminal` | Ticket counter, timetable, luggage and distinct waiting rows |
| Low Ward Clinic | `city-low-ward-clinic` | Reception, waiting chairs, screened treatment bay and supply cabinets |
| Sutter Washhouse | `city-sutter-court` | Washer banks, folding island, repair shelf and a neighborhood noticeboard |
| Union Garage | `city-union-garage` | Work bay, tool wall, engine bench, parts stock and customer seats |
| Freight Exchange | `city-freight-exchange` | Dispatch desks, parcel racks, loading records and break corner |
| Municipal Dispatch Archive | `city-dispatch-archive` | Stacks, reading tables, record desk and map cabinet |
| Vesper Civic Hall | `city-civic-hall` | Numbered public counters, queue benches, forms and petition table |
| Vesper Community Radio | `city-vesper-radio` | Control desk, recording booth, record library and guest corner |
| Crown Development Lobby | `city-crown-headquarters` | Marble reception, architectural model, formal lounge and company history |
| Grand Palace | `city-blackglass-palace` | Theater foyer, concession counter, velvet seating and a small performance stage |
| Blue Hour Arcade & Records | `city-blue-hour-arcade` | Arcade cabinets, pinball row, record bins and listening counter |

## Implementation sequence

1. Establish a shared room definition containing street identity, dimensions, entry, furniture, interactions and resident positions.
2. Author the twenty floorplans around circulation and room identity. Keep the entry axis clear and use partitions only where a visible gap provides access.
3. Build detailed reusable voxel fixtures with venue-specific finishes, surface wear, signage, practical lighting, and small-scale dressing at the camera's readable scale.
4. Integrate entry, local movement, interaction precedence, safe exits, daylight/nightlife state, HUD and atlas discovery. Keep outdoor combat and weather out of the interior simulation and presentation.
5. Review the completed rooms in the visible running game, first for composition and readable player movement, then for entrance alignment, navigation, interaction reach and day/night behavior. Resolve defects found in each critique pass.
6. Run existing relevant project validation, integrate concurrent `main` changes, publish through the existing Pages workflow and verify the live game.

## Playability and quality criteria

- Every venue has a real facade and a clear standing point outside its solid footprint. Industrial doors use the existing facade offset; Crown's lobby uses the existing gap between columns.
- A public route connects the south entrance to each activity. Large furniture is collision geometry; rugs and wall signs are decoration. No decorative collision blocks the exit.
- Two dance venues have evening programs, distinct visual identities, and quieter daytime occupancy. Public rooms remain accessible during the day, and a time change never traps a visitor inside.
- No menu claims a game, service, purchase, or performance that the implementation does not actually provide. Authored environmental observations should reveal something specific to the venue.
- The active character's appearance remains intact. Reduced-motion and reduced-flash preferences carry into the nightclub presentation.
- Static fixtures are batched; scene and texture resources are released when replacing an interior. Detail should remain legible at normal gameplay zoom.
- Existing save and mission behavior takes priority over new services. New visits must have explicit restore behavior and must not silently change mission progression or pursuit state.

## Implementation and source review record

The catalog now contains twenty distinct room plans, 334 authored fixtures, 78 contextual interaction positions and 93 staff/patron placements. Fixtures use the shared rendering and collision definition. Both dance floors have a 20:00–05:00 program; other late venues have individual programs while their public rooms remain accessible. Harbor Run is connected to a free timing game at the arcade cabinet. Pool, laundry and record browsing observations describe the environment rather than claiming unimplemented minigames or purchases.

The first source critique addressed circulation, seating and character placement:

- Moved the freight parcel interaction out of a crate footprint and the theater playbill interaction clear of a sofa. Increased clearance beside Blue Hour’s record bin.
- Turned stools, benches and sofas toward their counters, tables or stage; corrected seated character headings and placed booth patrons at the padded banquette instead of the dining table.
- Moved staff and standing patrons out of desk, bench and stock-rack footprints. Lowered the two front-wall stock shelves so they do not screen the theater and arcade staff from the camera.
- Confirmed the twenty facade standing points against the actual city footprint data. Each point is 1.85 m outside its facade, with no neighboring collider at the threshold; the Harbor Master’s southern entrance remains inside the world boundary.
- Cached facade lookup by the world’s stable obstacle array, avoiding repeated city-wide searches from the HUD and interaction prompt.
- Complimentary water and union tea provide atmosphere without repeatable free healing. Paid food, coffee and care retain explicit prices and restorative values.

## Integration validation

The initial expansion shipped through PR #37 and the existing Pages workflow. TypeScript and the production build passed. The existing audio, city-audio, camera and architecture suites passed all 46 cases. The six existing campaign-related suites passed 50 cases and retained one failure: the ordinary-control Palace witness driving route loses its vehicle on the trip to `cashDesk`. The same failure, coordinates and `contract_wrecked` event were reproduced on the clean pre-expansion baseline; it is not a new interior regression.

Manual simulation inspection of all twenty exact thresholds in both the opening offer and the Mercer chapter offer, at full and reduced health, produced the correct entrance prompt and room entry in all 80 observations. Existing services and chapter contacts remain separated from the public thresholds. This establishes prompt precedence and access, not rendered acceptance.

## Rendered critique in progress

The live desktop directory, 540-pixel mobile controls, Grand Palace, Quay Fish Market, The Palace, Blue Hour and Saint Electric have been inspected in the running public game. Grand Palace's program and the market's produce-label interactions displayed their authored responses. The Palace's dance action entered and exited the player's dance pose. Blue Hour's record action entered its listening state, then the room changed from live hours to quiet hours at 04:00 without trapping the player; movement ended listening and the street exit remained usable. Both dance venues were observed during their live night programs. All five rooms were entered from their real facade thresholds. Indoor controls remove combat while keeping movement, USE and the exit prompt.

The first theater frame did not pass the visual bar. It exposed a cropped backwall, a title hidden behind the curtain dressing, and an auditorium with too few generic chairs. The refinement replaces the capped camera estimate with the actual projected room bounds and reserved HUD margins. It adds four rows of upholstered theater seats, keeps the center and cross aisles clear, and frames the stage with burgundy curtains, gold trim and a painted harbor backdrop. The room contains 32 seats with five night audience members.

The directory critique also aligned the metadata and route actions at the bottom of adjacent cards. Repeated punctuation was removed from route and indoor objective text. The mobile frame showed that the compact indoor HUD hid health along with the larger combat panel; health now remains visible, with the program/health row wrapping when needed so food and clinic choices retain that context.

A second independent source review identified the old rigid-legged seated pose as a poor match for the theater cushion. Theater cushions now sit 0.60 m above the room origin, and permanent seated residents have folded thigh, shin and shoe geometry with floor-supported soles. The existing torso, head, outerwear, standing character factory and active player's model remain intact. Geometry changes are local to each resident; temporary geometry and the final resident resources retain their disposal paths. The camera projection, clear aisles and folded-leg geometry received an independent source review.

The connected gameplay browser became unavailable during the approach to Union Taproom, reporting that the originating browser context was missing. The in-app fallback still reports that WebGL 2 is unavailable. The remaining fifteen rooms and the revised framing/seating therefore have not received a final rendered acceptance pass. The initial theater and directory images in `docs/reviews/interiors/` document the critique rather than the final refined appearance.

These refinements require a new rendered pass. Remaining priorities include the narrow Union Taproom, shallow Sutter Washhouse, revised larger-room framing, street-door alignment at the other addresses, counter staff visibility, and the arcade activity. Source review and a successful deployment do not replace that acceptance work.

### First-pass evidence

These captures were inspected in memory before being saved. They show the initial deployed appearance, before the framing and theater corrections described above.

- [Desktop directory](reviews/interiors/directory-desktop.png)
- [Grand Palace, desktop](reviews/interiors/grand-palace-desktop.png)
- [Grand Palace, mobile controls](reviews/interiors/grand-palace-mobile.png)
- [Quay Fish Market](reviews/interiors/quay-fish-market-desktop.png)
