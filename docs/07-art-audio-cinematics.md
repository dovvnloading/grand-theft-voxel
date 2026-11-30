# 07 — Art, audio and cinematic direction
**LOW WATER | v0.1**

## Visual thesis: a city made of small hard things

The city should look like a hand-built model of a corrupt port seen through a rain-streaked surveillance window. Crisp blocks, authored wear, miniature detail and disciplined palette. Voxel art is not random cubes: prioritize silhouette, grouping, negative space, composition and lighting. Surfaces tell socioeconomic history. A clean Crown sedan crossing the scarred Low Ward asphalt says something without dialogue.

### Style rules
- True overhead orthographic camera (near 90° pitch); test slight tilt only if it improves façades without obscuring pedestrians. No continuous camera rotation by default. Authored inserts may reframe.
- Voxel visual units proposed 0.125–0.25 m, variable by asset category, with low-frequency color variation and selectively finer character faces in inserts. Establish a single scale grid in slice; optimize geometry via merged meshes/instancing, not one object per block.
- Human scale and vehicle silhouettes exaggerated enough to read: distinct roof, windshield, body width, light pattern. Never rely solely on gang color.
- Buildings: large readable mass first, storefront signs second, individual trash/debris third. Roof removal/fade for enterable floors, underpasses and tall occluders. Nonenterable interiors remain opaque.
- Damage: authored swap states, particles and selective destructible props; no global structural destruction promise.
- Blood and violence stylized, consequential; no mandatory graphic close-up of suffering. Adults can be profane, sexual and cruel without explicit sexual imagery.
- 1998 props, period-inspired original fictional brands, no real logos or borrowed franchise assets. Hand-lettered signs, period typography and a consistent set of municipal pictograms.

| District | Base tones (directional, not final swatches) | Signature light / detail |
| --- | --- | --- |
| Breakwater | tar black, oxidized orange, sea green | sodium pools, cranes, rust streaks |
| Low Ward | brick red, faded blue, dirty cream | warm window rectangles, flood lines |
| Switchyard | steel blue, rust orange, off-white | welding light, graffiti, rail shadows |
| Municipal Core | concrete gray, teal glass | fluorescent civic halls, bronze plaques |
| Crown Hill | limestone, pale gold, deep green | manicured pools of warm light |
| Blackglass | deep violet, cyan, hot pink | club signs, wet asphalt, CRT glow |

Do not use hue alone for navigation. Ground contrast checked in grayscale and at minimum camera scale. Weather overlays maintain visibility. Realistic reflection budget: screen-space or simple stylized approximation; baked static lighting where possible, dynamic headlights and emergency lights within caps. No photorealism.

### Camera behavior

Standard on-foot view frames roughly a block segment; vehicle view expands smoothly with speed to show upcoming junctions. Lookahead follows velocity and aim within bounds; collision cannot throw camera into rapid oscillation. Speed changes ease over 0.3–0.6 seconds proposed; user-adjustable zoom and reduced motion. Priority: playable space > protagonist > spectacle. Camera re-centers before control returns from cinematic. Letterbox optional; never hide essential HUD. On entering interiors, fade only occluding geometry; cutaways maintain orientation.

## Key art and composition

Cover: Mara's battered car at the edge of a flooded street, Crown skyline reflected upside-down in a puddle, red ledger visible on passenger seat through voxel windshield. A thin gold line across a civic redevelopment billboard becomes the title LOW WATER. Use original type, not another game's visual identity. Menu: overhead street scene animated by rain, passing headlights and radio interference. Title card after P00 appears as a hard cut, not a logo montage.

Three trailer images: car threading a dock intersection under orange lights; Mara alone in the dispatch archive surrounded by stacked files; gala waterfront with parade and approaching storm. Trailer contrast is ordinary wage work, adrenaline, moral revelation, then one silent ferry horn. Sell actual overhead driving, not only cinematics.

## Soundscape

Sound is the hidden third dimension. Tires on metal grates, wet asphalt, loose fan belts, ferry horn, cranes, muffled nightclub bass, distant arguments, wipers, receipt printer, pager vibration and mechanical garage ambience. Establish spatial panning and distance falloff; separate engine, weather, dialogue, radio, UI and effects sliders. Duck radio for critical dialogue; optionally reduce loud peaks/tinnitus-like effects. Subtitle critical sounds. Avoid endless looping sirens; distinct alert/search/cooldown audio.

Original soundtrack brief: late-90s trip-hop-inspired pulse, industrial percussion, distorted bass, brushed jazz, dub textures, ambient tape loops, melancholy guitar. Commission original tracks and own/license explicit sync/game/distribution rights. No unlicensed samples or imitation of specific songs. Adaptive stems: idle bed, pursuit rhythm, escalation layer, cooldown, silence. Limit music during important confession scenes.

### Fictional stations

| Station | Format / host | Dramatic function |
| --- | --- | --- |
| Dead Air 88.1 | pirate talk, underground music; Ada and Static | contested news, community testimony, side arc |
| WVB Civic 740 AM | traffic, news, civic announcements | official narrative, storm alerts, contradictory accounts |
| Saint FM 96.6 | dance, house-inspired original music, nightlife ads | glamour, coded social politics |
| Iron Radio 102.3 | industrial, alt-rock-inspired originals, labor talk | harbor culture and faction commentary |
| Blue Hour 90.5 | late-night jazz/soul-inspired originals, callers | grief, intimacy, quieter drives |

Proposed full target 20–30 original tracks across stations, 45–60 min unique talk/ads/news, expandable with budget; slice one station, 3 original or properly licensed demo tracks, 12–15 barks. Stations share emergency priority but not identical reporting. Dynamic news selects mission flags and district phase; each story airs once initially then enters cooldown. Distinguish author knowledge, Mara's verified facts and public allegations: no disclosure of Lark's killer at M08 or sealed E5 in B/C; no Denny farewell/news that contradicts fate; branch-specific ratification and six-week aftermath. Station selection persists per player, not vehicle.

Sample ad: "At Dial-A-Debt, we know yesterday happened. That's why we make tomorrow your problem." Sample civic bulletin after M18: "Authorities describe last night's waterfront fire as an isolated commercial incident." Dead Air response: "Isolated. That's a nice word for a business with two people in it."

## Cinematic shot grammar

Use game-engine authored scenes, not prerecorded video as baseline. Overhead staging remains dominant. Rare low-angle insert for hands, objects and faces; return to control on the same action. Each scene has objective, obstacle and reversal. Typical scene 20–60 seconds; longer only for major turning points. Skip/pause with summary and checkpoint.

| Sequence | Composition / sound / playable handoff |
| --- | --- |
| P00 | overhead workday, engine hum; close insert of red book; pager vibration; hard title cut |
| M06 | diner warmth against wet windows; Inez hands Mara tip; walk back into street |
| M15 | extreme close-up of signature; siren sound bridge into bounded 1989 dispatch memory; cut back to June's face |
| M18 | player drives under orange smoke; former garage sign falls as ambient authored prop; no forced camera during steering |
| M21 | depot overhead, two people separated by yellow line; confession in silence; explicit fate choice |
| M30 | recorder light, hands motionless; voice close and dry; silence after admission; player walks out |
| M32 | gala's geometric banquet tables, storm seen through glass; official speech collides with private threat |
| M35 | familiar streets under changed lighting; ferry horn; quiet terminal; route choice |
| E01 | December 12, 1998; same motif in three arrangements: memorial, office, distant shore; A/C use no new Mara dialogue after finale, B ends on Mara's compromise; credits without triumphant verdict |

## Asset and writing pipeline

Asset IDs: district_category_variant_lod; materials and palettes shared; origin/pivot, collision, size and roof-occlusion metadata standardized. Voxels baked to optimized mesh batches; destructible prop state variations explicitly tagged. Concept sheets before production modeling. Character portraits optional if faces unreadable overhead; consistent art style. Audio IDs and subtitle IDs linked to mission beat and speaker. Dialogue versions in source control, localization-friendly string IDs, no text hardcoded into textures unless localized alternate provided. Test longest localization strings and subtitles on small screens.

Visual acceptance: five vehicles and principal character silhouettes readable in grayscale at actual camera scale; rain doesn't obscure prompts; headlight and police flash intensity adjustable; cutscene camera restores control reliably; 60 fps target measured on agreed reference hardware. See [roadmap](08-production-roadmap.md).
