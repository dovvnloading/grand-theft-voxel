# City after dark

## Player experience

The working city settles down while other places fill up. Palace Boardwalk gets promenaders, people at the takeaway windows, groups watching the water and dancers around the pavilion. Breakwater's clubs and listening rooms draw a different crowd from the late kitchens in Low Ward, Blackglass and the freight district. Arrivals, the busy part of the evening and last call follow each destination's own hours.

Open **Pause → Tonight in Vesper** for the live bill, ordinary late destinations, the next special evening and directions. This is also the **Tonight** tab in **Open doors**. Venue routes lead to the existing street entrance; outdoor destinations open their exact pin in the street atlas. Region access, story closures, active jobs and service suspensions retain their existing rules.

## Destinations

| Area | Late destinations |
| --- | --- |
| Palace Strand | Palace Boardwalk, Palace Pleasure Pier, the Pavilion |
| Breakwater | Mercer Diner, Saint Electric, Blue Hour, the Palace Ballroom, Union Taproom, Quay Fish Market, Harbor Hotel, South Ferry Terminal |
| Low Ward | Canal Kitchen, Sutter Washhouse |
| Blackglass | Lantern Court, Grand Palace, Blue Hour Arcade & Records |
| Switchyard | Dispatch Canteen |
| Municipal Core | Vesper Community Radio |

Ordinary nights still have people and local music. Special programs increase attendance and change what the crowd does. The arcade attracts browsers, food counters attract queues and conversation, and music brings dancers and listeners. Cinema and fireworks turn the crowd toward the show.

Restaurant spare seats fill with diners and coffee drinkers. The two dance floors gain more dancers, the theater fills its existing seats, and arcade customers use clear space by the actual cabinets. Named staff and regulars retain their authored positions. Extra guests leave room around entrances and interactions, and respond to a holdup with the room's existing reactions.

The second pass expands the city to eighteen destinations. Hotel guests share tea and read, ferry passengers check a ticket or newspaper, washhouse neighbors fold laundry or wait with a book, and radio visitors browse sleeves and listen. These activities use the residents' existing rigs, supported seats and hand props. Washhouse drums alternate washing, spinning and rest; record labels turn on the real decks; kitchen steam rises from existing hot food and cooking surfaces. Room signs follow the live program and smaller local happenings.

On foot and unarmed, use the center of the pavilion to dance, listen during an interval or watch the picture. A standing point on the east side of the pier faces the bay. The program board beside the northern takeaway windows offers the current boardwalk program. Movement or another use press leaves the activity. Jobs, pursuit, damage, combat, weather holds, vehicle/interior transitions and checkpoint replacement keep their normal priority. Taking part neither teleports the player nor adds saved state.

## Occasional bill

The cycle uses the saved city clock. Its first night is the opening October evening; the displayed guide numbers that evening as Night 1. After midnight, the same bill remains in effect until 06:00.

| Cycle night | Program | Place | City hours |
| --- | --- | --- | --- |
| 1 | The Tide After Dark | The Pavilion | 20:30–00:30 |
| 1 | The Second Set | Blue Hour | 22:30–03:00 |
| 3 | Lantern Night Market | Lantern Court | 19:00–01:30 |
| 3 | Supper After the Stalls | Canal Kitchen | 19:30–00:45 |
| 4 | Off the Clock | Union Taproom | 20:00–01:00 |
| 4 | The Request Window | Vesper Community Radio | 21:00–02:00 |
| 6 | Guest Selector | Saint Electric | 22:00–04:00 |
| 6 | Borrowed Shoes | The Palace Ballroom | 21:00–04:30 |
| 7 | Flowers Above the Bay | Palace Pleasure Pier | 23:30–00:15 |
| 7 | The Last Boat Table | South Ferry Terminal | 22:00–01:00 |
| 9 | The Long Table | Mercer Diner | 21:00–03:00 |
| 9 | The Washhouse Listening Club | Sutter Washhouse | 20:00–00:45 |
| 11 | Pictures on the Pier | The Pavilion | 21:00–00:30 |
| 11 | After the Picture | Harbor Hotel | 22:30–02:00 |
| 12 | Sleeve Notes | Blue Hour Arcade & Records | 19:30–00:30 |
| 12 | The Late Landing | Quay Fish Market | 20:30–01:15 |

Nights 2, 5, 8, 10, 13 and 14 have no headline program. They retain the local late-night rhythms. Reloading, opening a menu or revisiting a district cannot reroll the bill. The schedule derives from existing saved time, so this release adds no save schema or migration.

The sixteen programs have authored stages. First and second sets, listening stacks, supper sittings, picture reels and fireworks rounds have their own arrivals, pauses, final turns and closing. During an interval the sound and lighting ease, dancers take a breather and conversation comes forward. The guide, street program boards, indoor boards, crowd activity and audio use the same stage. A second place is open for a complementary program on each special evening, leaving choices across town and somewhere to go afterward.

Every destination also has a small pool of local moments. Only a subset of the real crowd responds: a pair sharing food, friends facing one another, a photograph, applause, a short queue or a cluster watching a show. Short offset windows leave breathing room between these scenes. They depend on the saved evening and clock, so nearby destinations do not all perform the same gesture at once.

Thunderstorms, superstorms and blizzards hold outdoor programs. Rain and snow soften attendance. The main loop passes its resolved weather setting to crowd, audio, visuals and discovery, including manual weather settings. Authored morning scenes, flashbacks and finale settings keep their own presentation.

## Presentation

The boardwalk has suspended lights, shop-hatch illumination, pier ribbons and a pavilion program sign. Venue facades show the current local program and cast light onto their thresholds. The pavilion has microphones, a keyboard, amplifier, guitar, set list, mixing desk and cables inside its existing equipment footprint. Picture night brings a projector, turning reels and an original animated harbor scene, with an intermission presentation. Food windows carry trays and packaging, markets use their real stalls, and records and small fittings give the late addresses their own character. The pier celebration uses a bounded, deterministic fireworks display over the water with pauses between rounds and a more elaborate finale.

Street ambience follows attendance: nearby conversation, food service and occasional little sounds around the nearest gathering. One spatial music stream reuses existing instrumental recordings for nearby music venues and outdoor shows. Interior playlists rotate with the bill and a crowd bed follows the room's occupancy. Music settings, pause, dialogue and the existing score priority remain authoritative; this feature adds no generated voice performances or downloaded recordings.

Reduced motion and reduced flashes keep the decorative lighting steady and suppress fireworks. Outdoor sets are built only near the player and culled by distance. The new set registers with the existing bounded practical-light pool instead of allocating one light per bulb. Its materials, textures, geometry and registrations are released at renderer disposal.

## Simulation integration

- `game/nightlife-events.ts` owns the shared calendar, destination hours, phases, weather policy and next appearances.
- `game/core/nightlife.ts` manages the supplementary crowd. `stepCrowd` invokes it after the simulation's region/county streaming and before ordinary pedestrian movement, collision, panic, damage and witness behavior.
- The original 3,200-resident seeded population keeps its budget and identities. Up to 176 additional nightlife residents share the normal crowd renderer and its unchanged 192-visible-person limit.
- Rosters synchronize at a bounded cadence. Routes and standing points are validated against real geometry. Later arrivals use actual doorways or offscreen promenade approaches; closing residents leave through doors or walk out of view. Injuries and active encounters survive closing time.
- `game/render/nightlife.ts` and `nightlife-details.ts` supply exterior staging, while `nightlife-interiors.ts` fills real spare seating and dance-floor space. `nightlife-room-details.ts` owns the bounded room detail pools and disposes them on departure.
- `game/core/nightlife-activities.ts` holds transient participation in a weak map and gives existing interaction prompts/objectives their boardwalk actions. It does not alter the save contract.
- `ui-nightlife.ts`, the existing venue directory and the atlas show the same bill. The existing restaurant, dancing, listening, arcade and pool interactions remain the ways to take part.

## Release evidence

This work uses source review for scheduling, midnight continuity, crowd lifecycle, region streaming, access restrictions, resource disposal and accessibility. No test cases, check jobs, browser sessions or gameplay sessions were added or started. The repository's existing Pages release workflow performs the TypeScript/build gate and deployment; its run is the build evidence for the shipped commit. A successful deployment is not a claim of a visual playtest.
