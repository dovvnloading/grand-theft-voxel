# Interactive atlas and personal navigation

The atlas brings the game's destinations into one searchable, selectable map. Find a service, inspect a discovered activity, return to your own car, or mark a place you want to visit. Preview the journey, set a personal route and follow its directions in the street.

Open it with **M**, **Tab** during gameplay, the minimap's map button, or the controller's **View / Select** button. The existing mission journal and specialist city directories remain under **Mission journal & city directories** below the map.

## Find a destination

The destination finder groups the world into **Story**, **Things to do**, **Services**, **Shops**, **Travel**, **Personal** and **Saved**. Search by place, service, district or the words in a place's description. The current objective takes priority; the other matching places are nearest first. Their list distances describe proximity; select a result to see the actual planned route distance.

The index draws from existing gameplay definitions: public venues and restaurants, weapon and clothing stores, businesses, repairs and clinics, rail and coach stops, marinas, helipads, eligible work boards, your registered street cars, home, public landmarks and known activities. Availability and status come from the current game. A venue may be shuttered, a race course may be known while its crew is absent, and a parked personal car can be damaged or wrecked. Selecting its marker does not change that condition.

Select a marker or list entry to open its card. The card identifies the location and district, explains what happens there, displays its current status and previews the journey appropriate to your current transport. **Set route** returns you to gameplay. **Follow objective** restores the existing objective's guidance. **Clear personal route** returns navigation to the previous objective or service route.

At a distant zoom, nearby markers gather into numbered groups. Select a group to zoom into its places. The selected place and current objective stay identifiable. **You** recenters the map on your position, **World** fits the currently accessible geography, and **Route** fits the displayed route. The scale bar changes with the map's zoom.

## Controls

### Mouse, keyboard and touch

| Action | Control |
| --- | --- |
| Open the atlas | **M**, or **Tab** during gameplay; also the minimap's map button |
| Pan the map | Drag the map with the mouse or one finger |
| Zoom | Mouse wheel, two-finger pinch, or the **+ / −** map buttons |
| Select a place | Click or tap a marker or destination row |
| Drop a personal pin | Click or tap an unmarked map point, or choose **Pin map center** |
| Search | Select the search field; **/** focuses it when not typing in another field |
| Keyboard map movement | Focus the map, then use the arrow keys; hold **Shift** for larger steps |
| Keyboard map zoom | With the map focused, use **+ / −** |
| Center on the player | **Home** while the map is focused, or **You** |
| Fit accessible geography | **End** while the map is focused, or **World** |
| Pin the keyboard cursor | **Enter** or **Space** while the map is focused |
| Browse controls | **Tab / Shift+Tab** through the dialog's controls |
| Close | The map's close button, **M**, or the existing back/close control |

Wheel and pinch zoom preserve the location under the pointer or gesture. A drag does not also drop a pin. Search and notebook labels accept ordinary text without triggering gameplay movement or map shortcuts.

### Controller

| Action | Control |
| --- | --- |
| Open or close the atlas | **View / Select** |
| Browse the destination finder and buttons | **D-pad** or **left stick** |
| Activate the focused control | **A / Cross** |
| Back | **B / Circle** |
| Pan the map | **Right stick** |
| Zoom out / in | **LB / RB** or equivalent shoulder buttons |
| Drop a pin at the map center | **X / Square** |
| Center on the player | **Y / Triangle** |

The destination list is an alternative to precise map pointing. Focus indicators, labeled controls and status announcements accompany selection, saving, recentering and route changes. Icons and text distinguish categories as well as color.

## Personal pins and the travel notebook

Choose an unmarked point on open ground or harbor water, enter an optional notebook label and select **Save**. Saved pins appear in **Personal** and **Saved**, can be renamed, and can be removed individually. A point inside solid scenery or outside accessible geography cannot be saved. Ordinary destination cards can also be favorited for quick return.

The notebook holds **24 custom pins** and **80 favorite destination IDs**. Reaching the custom-pin limit asks you to remove a pin before adding another. When the favorite list is full, adding a favorite replaces its oldest entry. Labels entered through the atlas are limited to 42 characters.

Notebook preferences are saved in this browser separately from campaign checkpoints. They contain map preferences, favorite IDs and labeled locations; they do not contain mission completion, cash, rewards or a replacement campaign save. A new or loaded campaign keeps the notebook, but places only appear when that campaign and the current scene permit them. Active personal guidance is transient and can be selected again from a saved place after loading.

The mainland, **Saltwind Cay** and the **Far Shore** have separate pin domains. A point on one map cannot appear on another simply because their numerical coordinates overlap. Saved pins are filtered against actual accessible geography, not just the rectangular map overview. A pin in a region that is not open remains in the notebook data until it can be shown there.

If browser storage cannot be written, the atlas reports it and keeps the notebook usable for the current session. It does not claim that those changes will survive a reload. Malformed or unsupported notebook data falls back to a usable empty notebook without modifying campaign saves.

## What each route means

| Travel mode | Route behavior |
| --- | --- |
| **On foot** | Uses walking clearance and collision-aware paths around scenery. Shops retain their authored entrance approaches. |
| **Road vehicle** | Uses streets and validated access connections sized for the current vehicle. When the destination needs a narrow approach, the route may end at a nearby road edge with a separate walking leg. |
| **Boat** | Uses navigable harbor water and clearance around piers and the freighter. A land destination routes to a suitable berth and provides the walking leg from its dock access. |
| **Swimming** | Uses the water route with swimmer clearance. A land destination directs the player to a dock ladder before the walking leg. |
| **Helicopter** | Shows a clearly labeled direct flight bearing. The pilot remains responsible for altitude and a clear landing. Being over the destination does not mean the aircraft has landed. |
| **Saltwind Cay** | Plans with the island's actual solid buildings, rails, counters, palms and irregular shoreline. It uses the holiday character's island position. |
| **Far Shore** | Plans local walking routes with the finale scene's physical geography. Mainland water and street routes are not substituted for its footpaths. |

When a journey needs a transfer, the destination remains the place you selected. The map distinguishes the current road or water leg from the walking continuation and states what to do at the transfer. After leaving a car or boat, navigation can recompute the journey for walking. A water destination selected on land can direct you to a marina and explain that you need to board a boat to continue.

A pin is a request for directions, not permission to cross scenery. Points inside buildings, outside open regions or outside navigable surfaces receive an explicit unavailable message. A failed route does not turn into a straight line through the obstruction. Regional endpoint connectors are validated, and bounded local detours may repair an obstructed driveway connection. A partial marine path or a planner's silently shifted endpoint is not presented as a completed journey.

The atlas does not teleport the player, drive a vehicle, board transport, start a mission, pay for a service or change an interaction's requirements. Reaching a map destination is only a navigation event. The existing on-foot, parked-vehicle, access, danger and interaction rules still decide what can happen there.

## Guidance during travel

The navigation slip uses the same current route as the map. It displays a directional cue, the distance to the next meaningful turn and the remaining journey distance. Instructions include continuing, turning left or right, turning around, returning to the marked route and approaching the destination.

Distances follow the route rather than measuring only a straight line to the marker. Small connector steps do not become a succession of false turns. Road and water guidance can recognize facing away from the route; walking guidance does not treat the character's independent aim direction as movement. Arrival requires proximity to the endpoint and a short remaining route, so a long detour is not complete merely because its destination is nearby across an obstruction.

Guidance does not promise an arrival time. Traffic, driving technique, damage, weather, walking and service access continue to affect the journey. Air guidance describes a bearing and horizontal proximity, not a collision-checked flight corridor or automatic landing.

## Missions, discovery and interruptions

Personal navigation sits alongside the existing objective system. Applying a route does not accept, abandon, complete or replace an assignment. During an active assignment, recovery, an interior visit or a rail ride, personal navigation is suspended and the normal objective retains control. The atlas can still present the current objective and existing journal. Once the blocking condition ends, a retained personal selection can become available again; it must still have a valid destination and route. A campaign-state replacement resets active personal guidance.

The older specialist directories continue to work. Choosing a route through one of those controls clears the competing atlas route so there is one travel destination. Clearing a personal route returns to the ordinary objective or the existing service route selected by the game.

Opening, searching, filtering, favoriting or hovering over the atlas does not advance an encounter director or discover its content:

- An unknown rare encounter stays unknown. Known encounters retain their existing owner, readiness, return timing and completion rules.
- A race meet is revealed through the existing proximity rule. A known course does not guarantee that its crew is present.
- Physical records appear as collected memories only after the player has found them.
- Field supply entries are introduced by proximity and their current eligible offer. A saved or actively followed supply stop remains known during detours while its offer stays eligible.
- County and regional places follow campaign access. The atlas neither opens their gates nor lists future territory as available.
- Public landmarks and services remain public knowledge, while their actual service availability can change with the world.

Saltwind and the Far Shore retain their own scene maps and location sets. A journey between them and the mainland still uses the game's existing travel or story transitions.

## Implementation boundaries

### Visitor edition

[Open the visitor atlas](https://dovvnloading.github.io/grand-theft-voxel/?atlas=1) to browse the opening city's public places without a WebGL graphics engine. It uses the same atlas controller, map, destination catalog and route preview code as the game. Routes are explicitly labeled as estimates from the opening starting point, and the route-following action is disabled.

This edition creates an initial, static world state. It does not read a campaign checkpoint, advance the simulation, open audio or start the 3D renderer. Favorites and named pins use the same browser notebook as the game. The **Play Rising Tides** link returns to the regular game. The graphics error screen also offers the visitor atlas.

| File | Responsibility |
| --- | --- |
| `game/atlas-catalog.ts` | Pure, current-state destination catalog assembled from existing content and discovery records. |
| `game/atlas-map.ts` | Scene domains, accessible map extents, coordinate transforms, zoom constraints and shared map drawing helpers. |
| `game/atlas-routing.ts` | Personal route previews, current-scene position, domain eligibility, route validation and road/water/walking transfers. |
| `game/navigation-guidance.ts` | Pure route projection, remaining distance, turn lookahead, arrival and unavailable/off-route cues. |
| `game/atlas-preferences.ts` | Small, bounded notebook format independent of campaign persistence. |
| `game/ui-atlas.ts` · `game/atlas.css` | Destination finder, map interaction, selection cards, notebook controls and navigation slip. |
| `game/entry.ts` · `game/atlas-viewer.ts` | Explicit visitor entry and static world browsing without creating the game engine. |
| `game/ui-map.ts` | Existing world cartography and live overlays, using the atlas's view transform when requested. |
| `game/ui.ts` · `game/main.ts` · `game/input.ts` | Existing dialog, input and route selection integration. |

Existing mission routing and simulation pathfinders remain the authority for their own gameplay. The new modules consume them for personal previews without changing their policies. Static route and shoreline work is cached or bounded; catalog updates and route recalculation are throttled rather than performed for every rendered frame. These choices are implementation limits, not a claim of measured performance on every device.

## Release validation record

Local validation below was performed after integrating `main` through `d81259d`. Browser and deployment observations are recorded separately; source review does not substitute for a gameplay session.

| Validation | Observed result |
| --- | --- |
| Existing TypeScript check | Passed locally as part of `npm run build` and in the hosted TypeScript job for PR #170. |
| Existing production build and source packaging | Passed; Vite built 506 modules and packaged `dist/low-water-source.tar.gz`. Existing large-chunk advisory remains. |
| Selected existing simulation/navigation suites | 80 tests: 77 passed, 3 failed. Exactly the same three failures reproduce on untouched baseline `fb2404b`; details below. |
| Desktop atlas interaction and visual review | Reviewed on the public visitor atlas at 1363 × 936: destination search, World and Route framing, drag, wheel and keyboard map navigation, invalid-pin feedback and an 824 m cross-city rail-station route preview. The review identified relative CSS-mask URLs and low selected-symbol contrast; both were corrected in the release follow-up. |
| Narrow layout, touch and keyboard review | Keyboard map controls reviewed in the live browser. Responsive layout and touch gesture handling were source reviewed; a narrow viewport and physical touch device were not available for a live review. |
| Controller interaction | Source reviewed. A physical controller playtest was not available. |
| Notebook reload, storage failure and campaign transitions | Favorite saving and reload, named-pin saving and reload, renaming and removal were exercised through the live controls. Review entries were removed afterward. Storage failure and campaign transitions were source reviewed, not reproduced in a live game. |
| Route travel, discovery gates, interruptions and transport changes | Source reviewed, including native-route precedence, yard suppression, known-supply retention, mode changes and transfer distances. 3D travel could not be reviewed because the visible browser exposes disabled WebGL graphics. The same limitation was observed on the pre-change public game. |
| Latest-main integration, GitHub Pages workflow and public URL | PR #170 merged as `320136b`; Pages run `47519559567` succeeded. The deployed `?atlas=1` URL was opened and reviewed. The release follow-up uses the same TypeScript and Pages gates. |

No new tests, assertions, audit suites or CI triggers are introduced by this feature. Release validation uses the repository's existing checks and manual review paths. Record browser or graphics limitations explicitly; a passing build alone does not establish rendering, device performance, controller behavior or end-to-end gameplay acceptance.

The existing suites run were `input`, `navigation-scale`, `world`, `storage`, `campaign-save`, `railway` and `render-architecture`. Baseline and candidate both fail the fleet population-budget expectation, the count of neighboring roof comparisons, and the roof distinction for `city-block-12-4-456` versus `city-block-10-1-353`. The same 77 other tests pass; no test or simulation fixture was altered to change those outcomes.
