# Vesper Bay graffiti library

Original graffiti for the game's fictional Atlantic port in 1998. The visual direction comes from the game’s existing overhead city images and [art brief](07-art-audio-cinematics.md): small, hard-edged forms; weathered color; and signs of the people who work and live in the city. The motifs favor spray paint, marker, rough stencils, freight-yard lettering, underground cartoons, and pirate-radio graphics.

The library contains **112 separate transparent PNG decals**, cropped from **14 original eight-design sheets**. The originals are preserved in [`game/art/graffiti/sheets`](../game/art/graffiti/sheets/), and the individual crops are in [`public/graffiti/decals`](../public/graffiti/decals/). The [manifest](../public/graffiti/manifest.json) records each crop's filename, source sheet, cell, dimensions, and source rectangle. The four seams where a drip crossed into the next row also have explicit inclusion and exclusion rectangles.

The crops keep their original transparency, with only alpha values below 8 cleared and a four-pixel transparent margin added. The words are part of the artwork and carry no required navigation or story information.

## First placement pass

Breakwater docks and Switchyard freight lots carry the larger pieces. Low Ward gets housing and flood marks, including paint at the edge of Sutter Court. Blackglass has pirate radio and late-night tags. The Municipal Core and Crown Hill get smaller, infrequent marks, with protest paint around the incomplete archive flyover.

Each car on both Baylink trains has its own side pieces, door tags, and a roof mark. The commuter lettering and route signs stay legible, and the roof paint follows the roof cutaway when the player boards. The Charter tram has older marks on its side panels and roof. A stable subset of ambient Vesper Citybuses, Crosstown Buses, Ferry Connectors, Union Panels, Parcel Express vans and Dockrunners carry smaller panel or roof tags. A vehicle respray covers the old tags.

Street art fits the existing masonry and steel. Vehicle paint uses the body's original panel coordinates so it follows the panels as they dent. The static marks are batched by neighborhood and share a texture with the transit and road fleets.

## Generated assets

Each linked sheet contains the eight individually cropped designs listed beside it, in reading order. Locations are placement ideas, not claims that the work is already in the world.

| Sheet and style | Individual designs | Possible surfaces |
| --- | --- | --- |
| [Throw-ups](../game/art/graffiti/sheets/throwups.png) — rounded, two-color aerosol | BRIK, SILT, RAZE, DUSK, HUSH, DRIFT, VANE, RUST | Rail walls, warehouse shutters, alley masonry |
| [Handstyles](../game/art/graffiti/sheets/handstyles.png) — quick marker and spray signatures | SKIP, MOTE, VEK, NIX, CRUX, FENN, WAKE, ZIP | Utility boxes, door edges, narrow service walls |
| [Letter pieces](../game/art/graffiti/sheets/pieces.png) — blockbusters, arrows, and chunky outlines | DREDGE, TIDE, HARBOR, STATIC, SHIFT, YARD, FLOOD, NIGHT | Long retaining walls, freight sheds, quay barriers |
| [Protest stencils](../game/art/graffiti/sheets/stencils.png) — rough hand-cut messages and symbols | RENT STRIKE, NO EVICTIONS, OUR STREETS, PAY THE CREW, WE REMEMBER, KEEP OUT, rat and bolt, broken chain | Tenement walls, closed storefronts, labor yards |
| [Harbor icons](../game/art/graffiti/sheets/harbor-icons.png) — port cartoons and worn emblems | Dock rat, anchor and rope, gull, fish skeleton, spray can, crab claw, lighthouse and wave, winged cassette | Quay sheds, ferry approaches, old garages |
| [Street characters](../game/art/graffiti/sheets/street-characters.png) — underground comic faces | One-eye, can robot, street rat, boxing glove, angry TV, skull in a cap, octopus, hooded pigeon | Switchyard yards, alley walls, shutters |
| [Nightlife](../game/art/graffiti/sheets/nightlife.png) — radio and club-night marks | Antenna and bolt, skeleton hand, boombox, vinyl record, DEAD AIR, 88.1, moon eye, black cat | Blackglass alleys, radio-adjacent walls, side doors |
| [Port work](../game/art/graffiti/sheets/port-work.png) — dock and rail silhouettes | Dock hook, work glove, harbor crane, tugboat, crossed spanners, rope loop, rail signal, broken padlock | Breakwater workshops, rail yards, service bays |
| [Street stencils](../game/art/graffiti/sheets/street-stencils.png) — housing, debt, and flood messages | HOMES NOT HOTELS, TENANTS UNION, BAY BELONGS TO US, NO MORE FLOODS, NO MORE DEBT, FIX THE LEVEE, bandaged heart, house and crossed-out dollar sign | Low Ward tenements, redevelopment fences, flood walls |
| [District tags](../game/art/graffiti/sheets/district-tags.png) — local place-name lettering | VESPER, LOW WARD, QUAY, SOUTH FERRY, SWITCH, BLACKGLASS, BREAKWATER, NORTH END | Neighborhood edges, ferry routes, rail approaches |
| [Markers](../game/art/graffiti/sheets/markers.png) — simple single-color signatures | BOLT, GRIT, SLIP, MUD, RAIL, ASH, CROW, SCUFF | Post boxes, garage doors, alley entrances |
| [Rail-yard pieces](../game/art/graffiti/sheets/rail-yard.png) — worn bubble letters and angular fill | SLEEVE, COIL, RIFT, ECHO, WELD, SCRAP, BRUSH, SLATE | Freight sidings, walls beside tracks, old containers |
| [Symbol stencils](../game/art/graffiti/sheets/symbol-stencils.png) — spare one-color marks | Nail moon, alarm clock, fish bones, broken heart, paper crown, triangle eye, sneaker, water tower | Metal panels, light concrete, chipped doors |
| [Crew faces](../game/art/graffiti/sheets/crew-faces.png) — expressive animal heads | Fox, skull, dog, raccoon, frog, pufferfish, fly, shark | Neighborhood walls, garage shutters, underpasses |

## Additional ideas for future art

These are concepts, not existing assets, established factions, or a placement plan. Mix the quiet marks with the large pieces so the city does not read like an uninterrupted mural.

### Handstyles and repeat writers

- A thin black RIVET signature, a faded white SOOT marker, and a hurried NITE tag with an underline.
- AXLE in grease-pencil strokes; KNURL with a hooked K; and SNIPE with an exaggerated final stroke.
- A compact GULL signature, an uneven KEEL scrawl, and a pale DENT tag almost worn away.
- Two repeated fictional signatures in different colors, one partly painted over; a third with a date-like 98 flourish.
- A single oversize initial and a tiny matching repeat elsewhere; a sideways signature tucked by a drainpipe.
- A marker tag dragged over corrugated ribs; a brush tag with a broken paint-loaded stroke.

### Throw-ups and letter construction

- A two-letter silver-and-black throw-up with a soft halo; a red-and-cream bubble piece with a misshapen heart.
- SINK in tall narrow letters; SPUR in low wide letters; ROPE with letters joined by a loop.
- BARGE in chunky block letters; GLASS with a fractured outline; and DRAIN with long paint drips.
- An unfinished outline beside a filled version; a faded underpainting just visible behind fresh letters.
- A one-color hollow outline, a thick double outline, a scratched fill, and a deliberately lopsided drop shadow.
- A broad letter piece constrained by the ribs of a shutter; a short piece wrapped around a corner without crossing onto a door.

### Freight, rail, and workshop marks

- A chalklike drawing of a freight wheel, a car coupler, a warning bell, and a battered rail lantern.
- A stenciled locomotive profile, a hand-painted signal arm, a track spike, and a broken shackle.
- A rolling toolbox character, a bent oil can, a stitched mechanic glove, and a smoking exhaust pipe.
- SHIFT CHANGE, LAST LOAD, OFF THE CLOCK, and HANDS OFF in rough working-yard lettering.
- A paint-marker tally, a large arrow that ends in a wrench, and a crude train wheel with a face.
- A faded loading-number ghost with an unrelated tag over it; a streaky one-color mark on a container corner.

### Waterfront and flood memory

- A little wave swallowing a streetlamp, an empty rain boot, a floating chair, and a high-water line.
- A half-submerged rowhouse, a ferry silhouette in rain, a broken levee, and a life ring with a torn rope.
- A gull perched on an anchor, a fish with an umbrella, an eel in a drain, and a crab holding a spanner.
- A hand-lettered LONG NIGHT remembrance, an understated 1989 date, and a row of simple memorial flowers.
- WATER HAS A MEMORY, STILL HERE, HIGH WATER, and NEVER AGAIN as short candidate memorial phrases.
- A salt-faded outline, a tide-worn lower edge, a thin rust-colored drip, and an old repaint over a water stain.

### Housing, work, and local politics

- LET US STAY, FIX OUR HOMES, PEOPLE LIVE HERE, and RENT IS DUE in quick hand-painted capitals.
- PAY US FIRST, WORKERS LIVE HERE, NO FREE OVERTIME, and THE BAY IS OURS as rough stencils.
- A house with a stitched roof, two interlocked hands, a key with a broken bow, and a patched window.
- A pasted-over eviction notice motif rendered as paint; a crossed-out demolition crane; a small unlocked door.
- A weathered mural fragment where a longer slogan has been painted out, leaving only HERE.
- An angry correction to a fictional redevelopment sign, without relying on small text for meaning.

### Pirate radio, music, and nightlife

- A crooked antenna with sound waves, a cassette with a bitten corner, and a radio dial with an eye.
- A grinning speaker, a turntable needle, a broken headphone, and a dancing pair of shoes.
- DEAD AIR, ON AIR, TUNE IN, and STATIC in distinct handwritten treatments.
- A moon in headphones, a bat carrying a tape, a dancing matchstick, and a frowning mirror ball.
- A torn-flyer-inspired stencil with no readable small print; a crude hand-drawn gig arrow.
- A faded violet-and-white club mark, a rough red punk stencil, and a charcoal signature under an awning.

### Characters and visual jokes

- A weary pigeon with a cigarette-shaped twig, a seagull stealing a sandwich, and a rat in a dock cap.
- A one-eyed traffic cone, a grumpy parking meter, a smiling drain, and a bent mailbox with teeth.
- A sleepy oyster, a boxing crab, a hooded eel, and a snarling little tugboat.
- A cracked alarm clock with eyebrows, a screaming pager, a paint can with roller-skate feet, and a bandaged fish.
- A worried umbrella, a crooked cat, a dog with a loose collar, and a one-toothed skull in earmuffs.
- A crude crowned blob, a tiny ghost in a raincoat, a hand waving through a porthole, and a shoe with wings.

### Wear, scale, and placement variations

- Fresh opaque paint beside old translucent paint; overspray tight to the edge beside a broad dusty halo.
- Paint broken by brick joints, interrupted by mortar, and abraded at the high points of corrugated metal.
- A short drip, a long drip, a partial buff-out, a paint roller patch, and a weathered ghost of an older tag.
- Small signatures at hand height; medium throw-ups on doors; larger pieces on long blank retaining walls.
- Chalklike marks on dark metal, white spray on red brick, and dark marker on pale concrete.
- Sparse rooftop or pavement marks only where their orientation is legible from the overhead camera.
- Keep storefront names, entrances, mission signs, sightlines, and useful navigation cues unobscured.

## Image generation provenance

Generated with the built-in image generation tool on 5 December 2026. Each sheet was requested with a transparent background and eight separate designs in two columns by four rows. Two generated sheets with visible background haze were excluded from this library. The sheets above are the preserved original outputs; the crops are local derivatives.

The shared prompt for the first six sheets was:

> Use case: stylized-concept. Asset: production graffiti decal contact sheet for a miniature, overhead voxel crime game set in a fictional Atlantic port in 1998. Show exactly EIGHT complete separate designs in a strict TWO COLUMN by FOUR ROW arrangement, one design centered in each cell. Keep generous completely transparent gutters between cells; every paint drip and fleck stays inside its own cell. No designs overlap, touch, or cross the invisible cell boundaries. Genuine transparent background, NOT a wall, paper, checkerboard or any backing rectangle. No grid lines, borders, numbered labels, captions, shadows, perspective or scene. Flat straight-on spray-paint marks, original 1990s hand-drawn street-art aesthetics, bold large readable silhouettes, irregular overspray and authentic worn paint, no photorealism, no glossy digital/vector logo finish, no modern branding. Constrained matte palette of brick red, faded navy, charcoal, dirty white, rust orange, dusty violet and muted pink; no teal or gold. Every item may contain just the lettering requested for that item, and no other words.

The shared prompt for nightlife, port work, street stencils, and district tags was:

> Use case: stylized-concept. Asset: transparent graffiti decal sheet for a small-scale overhead voxel crime game set in a fictional industrial Atlantic port in 1998. EXACTLY EIGHT complete designs in TWO COLUMNS and FOUR ROWS; each design fully inside its own equal cell, centered and taking up no more than 70 percent of the cell's width and height. WIDE CLEAR TRANSPARENT GUTTERS so no paint or drips come close to neighboring designs. No overlap, no touching. The canvas is genuinely transparent, with absolutely no wall, paper, checkerboard, backing, grid lines, captions, border, lighting, cast shadows, camera angle or perspective. Flat original late-1990s hand-painted spray and stencil marks, thick recognizable shapes for a tiny game camera, aged patchy matte paint and subtle drips; not slick vector art or a modern logo. Use a limited palette of faded navy, brick red, charcoal, dirty white, orange rust, dusty violet, faded pink. No teal, no gold. All text must be spelled precisely as specified, no extra words, no real brands.

The shared prompt for markers, rail-yard pieces, symbol stencils, and crew faces was:

> Use case: stylized-concept. Asset: a sheet of eight original spray-paint graffiti decals for a miniature overhead 1998 voxel port-city game. Arrange EXACTLY EIGHT separate, self-contained drawings, TWO COLUMNS by FOUR ROWS. Each drawing centered inside its own equal cell and using at most 70% of the cell width and height. Large transparent gaps in every direction; no overlaps or shared drips. The background is fully TRANSPARENT ALPHA, with no visible backing, gradient, glow, shadow, texture, paper, surface, checkerboard, or vignette whatsoever. Only the paint marks themselves are visible. Straight-on flat diffuse matte hand-sprayed paint, worn and blotchy, thick readable shapes. Limited palette of brick red, charcoal, chalk white, faded navy, rusty orange, dusty lavender and muted pink; no teal or gold. No real logos, no extra words, no labels, no lines between cells.

The subject and style directions for each sheet are recorded in the generated-assets table above; the order of the listed subjects matches the prompt's row-major order. The generators rendered some letterforms loosely, so the actual PNG is the authority for its appearance.
