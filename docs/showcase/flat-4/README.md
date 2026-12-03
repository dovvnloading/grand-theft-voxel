# Flat 4 after midnight

In Vesper Bay, 1998, Tess has just put clean sheets on a bed in a flat that people have used for decades. The wood is worn where people walk. The local boxing bill, pirate-radio flyer, flood clipping and rent-strike paper place Mara in Breakwater. Her duffel and a box of tow tickets are still by the door. Below, the leak and tire tracks line up with the bay. The nearby tools belong to a mechanic who is in the middle of a job.

## In-game comparison

Captured from the running game at its standard zoom in the visible Codex in-app browser. The comparison uses the same two post-mission checkpoints and a 1280 × 720 viewport with the High preset. The garage holds the same damaged, wine-colored Crown in both frames.

| Room | Before | After |
| --- | --- | --- |
| Flat 4 | [Original apartment](flat-before.jpg) | [Finished apartment](flat-after.jpg) |
| Private garage | [Original garage](garage-before.jpg) | [Finished garage](garage-after.jpg) |

The empty bay shows the footprint of the parked car, the bench drain and the oil stain. At 390 × 844, the camera follows Mara past the bed and across to the cabinet. [Empty garage](garage-empty.jpg) · [Portrait bedroom](flat-portrait.jpg)

## The mantel radio

Four original instrumentals play from the radio beside the kitchen cabinet. Approach it and use the interaction key to tune to the next track. The same performance carries through the landing into the garage. The radio follows the game's music volume and radio switch.

| Track | Sound |
| --- | --- |
| Last Ferry Home | Late-night port-city trip-hop |
| Third Shift | Hammond-led garage soul |
| Nobody on Channel Nine | Tape-delay dub |
| Deposit Slip | Detuned college rock |

The music comes from four individual WAV tracks exported together from **West Tenements — Flat 4 After Hours** in Suno Studio. Eight ElevenLabs recordings furnish the rooms: the fridge motor, radiator, sink and next-door neighbor upstairs, and the fluorescent ballast, cooling metal, drain and relay downstairs. The music masters are mono so that a stereo listener can locate the small radio. The game places the effects separately, with a short reflection upstairs and a longer concrete tail below.

## Gameplay checks

- Continued the checkpoint after *The Wrong Car*, waited through Tess's one-way phone call, took the keys from the coffee tin at Bell Auto, walked across the street and unlocked the green door. The game fetched the phone treatment and Foley recordings during play. [Tess's cast and original in-game mix](../../23-character-voice-cast.md#flat-4--the-call-after-the-wrong-car)
- Rested beside the bed, walked between both floors and opened the kitchen cabinet. Storing the Rook Sidearm, reloading and taking it back preserved its 12 loaded rounds and 72 in reserve.
- Drove the Crown out, parked it again and resumed the garage checkpoint. Its paint and 64% condition survived. The empty bay and driver-side interactions both remained accessible.
- Exercised the walking route from the apartment entrance to the bed, cabinet, stairs and street in simulation. Older interior saves inside the television, bags, trolley or jack recover on adjacent clear floor. Every vehicle footprint in the roster clears the room boundaries and the garage furniture.
- Checked the High and Performance presets. At phone width the actor, room details, interaction prompt and touch controls remained visible at both the bed and the cabinet. The browser log contained no renderer errors during this review.

## Rendering cost

Each row samples 100 consecutive animation frames in the visible in-app browser on the review machine. Timings describe steady indoor play after the textures loaded. The Performance preset used a 960 × 540 drawing buffer inside the same 1280 × 720 viewport.

| Scene | Median draw calls per frame | Median frame interval | 95th percentile |
| --- | ---: | ---: | ---: |
| Original flat, High | 7 | 16.7 ms | 16.7 ms |
| Dressed flat, High | 15 | 16.7 ms | 16.8 ms |
| Original garage with Crown, High | 19 | 16.7 ms | 16.8 ms |
| Dressed garage with Crown, High | 27 | 16.7 ms | 16.8 ms |
| Dressed flat, Performance | 12 | 16.7 ms | 16.8 ms |

Seven ImageGen sheets add 1,619,464 bytes of WebP artwork. Paper, cloth and fixture surfaces share texture uploads between the street and both rooms. The street requests its three sheets near West Tenements and the remaining sheets load when the player goes indoors. The modeled fixtures are merged by room.

## Original artwork

The production textures are in [game/art/flat-4](../../../game/art/flat-4). Selected details were placed on actual room surfaces, including the shaped blanket and the moving roller shutter. Furniture, hardware, lighting, geometry and gameplay screenshots were produced in-engine.

<details>
<summary>ImageGen production prompts and asset paths</summary>

### worn-oak.webp

[Production WebP](../../../game/art/flat-4/worn-oak.webp)

> Use case: photorealistic-natural. Asset type: complete floor albedo for a playable 3D room. Make an edge-to-edge 3:2 landscape, strictly orthographic overhead material scan of the entire bare hardwood floor of a cheap Atlantic dockside tenement in 1998, roughly 16 by 10 feet in this image. Parallel NARROW planks run LEFT TO RIGHT. Three dozen uneven rows, offset board ends, exposed nail heads, worn-through varnish, grime in open joints, gray bare traffic paths from bottom center toward upper right, an old mis-matched board repair near left, crescent water rings where a radiator once leaked. Broad dark walnut-brown and desaturated smoke-gray values, some warm grain under grime, distinguish individual boards. The edges have accumulated dark dirt, the walking paths are lighter. Real, heavy and irregular wear with a few large shapes legible from above. Flat diffuse albedo, evenly exposed neutral daylight, identical scale and perspective across image. No furniture, rugs, objects, lettering, walls, frame, vignette, directional shadows or lighting effects. This texture will receive real lights in the game.

### bay-concrete.webp

[Production WebP](../../../game/art/flat-4/bay-concrete.webp)

> Use case: photorealistic-natural. Asset type: a unique square overhead albedo texture for the entire floor of one working-class urban automobile garage in 1998. Flat edge-to-edge forensic overhead scan of worn, mid-value gray-green coarse concrete. Four irregular old expansion joints, a broad black-brown motor-oil shadow left by an engine slightly above center, two broken rubber tire paths entering from the bottom edge, brake dust, dirty rainwater tide marks and scuffed aggregate near the right tool wall. Near the bottom right a minor old concrete patch of different age. Oil has feathered dark edges. Localized large shapes, readable at 600 pixels; the majority still visibly concrete. Flecks from an old yellow stripe, no complete parking lines. Diffuse unlit color map, no perspective, no objects, tools, car, drains, lettering, graphic borders, or directional shadows. It must feel like mechanics have worked here for thirty years.

### vesper-print.webp

[Production WebP](../../../game/art/flat-4/vesper-print.webp)

> Use case: historical-scene. Asset type: single print-prop atlas for an original mature 1998 Atlantic port crime game. Square sheet with EXACTLY FOUR equally sized SQUARE panels in a precise two-by-two grid, edge-to-edge, no gutters, photographed flat, no background, each design fully fills its own quadrant for UV mapping. Each looks like a real different piece of period printing. TOP LEFT: grubby garnet and yellow fight bill, big headline "FRIDAY FIGHTS", grainy high-contrast halftone photograph of a tired adult boxer, hand-pasted black-on-cream letterpress at bottom reading "BREAKWATER". TOP RIGHT: hand-xeroxed pirate-radio gig flyer, blue-black paper, bone-white giant stacked "DEAD AIR", under it "88.1", a thick dark silhouette of an old radio tower and cut-and-paste lettering. BOTTOM LEFT: chipped cream and dark bottle-green midcentury illustrated service advertisement with large "BELL AUTO", a single original vintage tow truck in profile with a red boom, small "TOWING • RECOVERY" under it. BOTTOM RIGHT: a dated sepia clipping of a LOCAL FLOOD, headline "PORT UNDER WATER", actual grainy black-and-white news photograph of a 1980s sedan half-submerged in a brick street, narrow columns of small indistinct newspaper print below. The materials differ: overprinted ink, old tape ghosts, creases, faded dye and tear damage. Broad large pictures and readable headings, four distinct shapes and palettes. No famous people, real logos, QR codes, modern tech, explanatory captions outside the designs, gutters, shadows or framing. Keep exact quadrant boundaries.

### salvaged-surfaces.webp

[Production WebP](../../../game/art/flat-4/salvaged-surfaces.webp)

> Use case: photorealistic-natural. Asset type: production diffuse-material atlas. Strict LANDSCAPE 3:2 image, six equal SQUARE cells in exactly three columns and two rows. Each cell is a tight, edge-to-edge straight-on high-detail scan, no gutters, no separating lines, no cast shadows or photographic lighting. Upper left: nicotine-stained ochre wallpaper with faded small olive botanical pattern, long damp streaks and a torn patch showing coarse gray plaster, age layered at several scales. Upper middle: flaking desaturated petrol green industrial enamel on old steel, abraded to oxide brown and scratched to bare silver at a few edges. Upper right: neglected pale gray garage masonry, old limewash, big exposed patches of red-brown brick, soot and damp low tide marks; horizontal brick courses. Lower left: entire faded wine-red rectangular Persian medallion rug laid flat to fill the complete square, frayed borders, grand worn cream/navy border and geometric medallion, the center nearly rubbed bare. Lower middle: macro of crumpled tobacco-blue plaid wool throw with faded thin ochre checks, several clearly sculpted broad fabric folds, woven grain without intense shine. Lower right: cracked tobacco-brown vinyl upholstery with two long opened seams, exposed threads and a small dark tape repair. Scan authentic 1990s salvaged materials, rich variation, articulate albedo, no props, typography, sample labels, gradient backgrounds, borders or typography. All six materials touch exactly at cell boundaries.

### personal-effects.webp

[Production WebP](../../../game/art/flat-4/personal-effects.webp)

> Use case: photorealistic-natural. Asset type: TRANSPARENT photographic decal atlas for a 1998 dockside apartment and motor shop floor. A LANDSCAPE 3:2 canvas comprising six separate clusters positioned exactly at the centers of a 3-column by 2-row grid with generous transparent padding between clusters. Truly isolated transparent background, straight overhead orthographic viewpoint, diffuse neutral light, no background surface or drop shadow. TOP LEFT: one greasy faded charcoal-blue mechanic's jacket tossed down, body crumpled, sleeves bent asymmetrically, corduroy collar and an unlettered tan chest patch. TOP MIDDLE: a shabby folded paper street map opened halfway, black cartographic linework, two grease pencil circles, a curled corner, a small Polaroid of a sedan loose on one corner. TOP RIGHT: one heavy red shop rag, two dirty tan leather mechanic gloves resting askew, black grease smeared on fingertips. BOTTOM LEFT: small cluster of crumpled 1990s takeout wax paper, one open folded takeaway carton and two stained napkins, irregular silhouette. BOTTOM MIDDLE: a dog-eared local newsprint tabloid at a rakish angle with bold headline "RENT STRIKE", coarse monochrome portrait of adult dock tenants, a yellow utility slip stamped "PAST DUE" half over it. BOTTOM RIGHT: three grimy overlapping 1990s carbon-copy tow tickets in faded yellow, white and blue, with red stamp "ROOK & VENN" and the curled tape of a mechanic's adding machine. Each subject is separate and entirely contained in its cell. No captions, grid lines, colored background, modern logos, halos or painted shadows. The objects should look like period props shot for a prop department.

### breakwater-windows.webp

[Production WebP](../../../game/art/flat-4/breakwater-windows.webp)

> Use case: historical-scene. Asset type: panoramic painted backplate just outside the windows of a playable 1998 dockside apartment in Vesper Bay. Wide 3:1 composition. From an upper-floor tenement a few feet above a repair shop, straight across a narrow wet alley at night: a close brick gable facing us, faded painted advertisements, three old industrial windows with one sodium-amber pane lit, a thin silhouette of overhead telephone wires, a distant water tower and the tip of one dock crane. Muted petroleum blue, bruise violet and a few rusty sodium lights. One small red beacon in the far distance. Atmospheric oil-painted urban crime film matte, graphic large shapes mixed with real chipped brick, damp masonry and glazed tile, midnight rain on the other side of the alley. Vesper Bay is intimate and economically exhausted. Frame the facade all the way to the image edges, vista only, without foreground window frames, curtains, muntins or any interior. No modern signage, tall glass skyline, characters, text, UI or watermark. The dark city will show through the slats and dirty glass of two small windows in a game, so simple warm/cold shapes must hold at 150 pixels.

### workshop-surfaces.webp

[Production WebP](../../../game/art/flat-4/workshop-surfaces.webp)

> Use case: game-assets. Asset: one square, 2-by-2 equal-cell PBR albedo contact sheet of four worn man-made surfaces for a small adult crime drama set in a working-class US Atlantic port, 1998. Create one high resolution square PNG. Strict straight quadrant boundaries at horizontal and vertical midpoints, each square filled edge to edge with its material. Perfectly overhead orthographic macro material captures, neutral diffuse light, no perspective, frames, text or whitespace. Top left: nicotine-ochre pressed hardboard mechanic's pegboard, small regular holes all across the material, differently faded ghost silhouettes left by missing tools, traces of red oxide, dirty fingertips in the lower half, absolutely NO actual tools. Top right: EXACTLY four across by four down square vintage checkerboard linoleum tiles, alternating dirty sage green and warm putty cream. Hairlines, isolated brown chipped corners, black shoe scuffs, worn wax near the centre. The squares form the entire image quadrant flush to its edges. Bottom left: charcoal-brown fibrous ribbed rubber/coir boot scraper with a narrow fraying perimeter, extremely worn bald muddy center and thin light edge, horizontal grooves. Bottom right: flat top view of one old steel garage stair tread with fine worn anti-slip diamond relief, flat grey-green paint rubbed through to steel in the middle and orange oxide along the lip. Cinematic, practical handmade production art, large-scale physically believable marks legible from an overhead game camera, subtle grain. No ambient occlusion on edges, no lighting gradients, no labels or signatures.

</details>
