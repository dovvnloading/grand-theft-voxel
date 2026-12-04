# Clothing retail — three ways to wear Vesper Bay

## Creative brief

Clothing makes the city's different economies tangible. Second Shift sells the clothes that survive a working week; STATIC dresses the hours after it; Vale & Row sells the appearance of never having worked one. These are three independent businesses, with original brands, distinct architecture and stock, and the same dependable purchase and wardrobe rules.

The feature stays within LOW WATER's October 1998 setting and overhead voxel language. The quality target is authored silhouettes, readable street composition, character continuity, careful interaction and reliable saves. Complete looks provide a coherent fit without a disconnected clothing-slot editor.

## Locations and identity

| Store | District / block centre | Street entrance | Direction |
| --- | --- | --- | --- |
| Second Shift | Low Ward, `(-40, -280)` | `(-40, -279)`, approached from the south street at `z=-240` | Faded brick, green enamel, canvas, crowded rails, a repair counter and practical window displays. Denim, chore jackets, knitwear and work boots. |
| STATIC | Blackglass, `(360, -680)` | `(360, -679)`, approached from the south street at `z=-640` | Dark storefront, luminous graphic signage, chrome rails, a listening corner and dramatic mannequins. Leather, sportswear, graphic layers and late-night color blocking. |
| Vale & Row | Crown Hill, `(-120, -600)` | `(-120, -599)`, approached from the south street at `z=-560` | Pale masonry, dark joinery, brass, restrained displays, dress forms and tailoring details. Suits, long coats, fine knitwear and polished shoes. |

These are unreserved 59 × 59 m blocks outside the protected original mission area. The showroom footprint is 24 × 18 m, with a real front opening and shared rendering/collision dimensions. Existing surrounding addresses are retained and fitted to the remaining parcel; the whole block is not erased. Roads, sidewalk approaches and the public aisle remain usable.

## Shopping experience

1. Discover a branded storefront or find its clothing marker and entry in the atlas retail directory.
2. Set a route to the physical entrance. Existing assignments retain control of their destinations.
3. Approach on foot and interact at the entrance or customer side of the counter. Pursuit, dangerous conditions, recovery and incompatible activities explain why shopping is unavailable.
4. Browse that store's six complete looks. A fitting-room studio shows the exact character model used in the street, on the currently controlled protagonist. Selection and rotation are free inspection actions.
5. Read the authored price, material, cut and colorway. Purchase and wear an unowned look, or wear an owned look for free.
6. Use **Your wardrobe** at any clothing store to return to a previous purchase or the protagonist's original clothes.
7. Leave with the chosen outfit visible in gameplay. Purchases are shared; Mara and Kian independently remember what they wear.

The three catalogs span affordable workwear, mid-priced streetwear and expensive tailoring. Clothes are cosmetic: no hidden armor, stat bonuses or pursuit reset. Original outfits remain available without payment. New looks preserve the protagonist's recognizable face, hair and identity details.

## Technical plan

### Catalog and state

`clothing-catalog.ts` owns the renderer-independent outfit descriptions, prices, silhouettes and colors. `GameState.wardrobe` contains owned IDs, independently equipped Mara/Kian IDs and a revision. Checkpoints capture the wardrobe together with cash. Existing version-one saves without this additive field receive the original appearances; explicit malformed wardrobe data follows the existing save rejection and backup recovery rules.

### Authoritative transactions

The simulation rechecks the store, stock, ownership, current activity, funds, on-foot reach and line of sight for every purchase/equip command. It also requires checkpoint eligibility before mutation. Duplicate purchases cannot charge again. A successful command captures the cash and wardrobe change in one checkpoint and immediately asks the existing storage layer to persist it. If browser storage fails, the receipt identifies the change as session-only. Pending wardrobe changes use the existing periodic, pause, quit and page-hide save retries; a successful retry clears the fitting room's storage warning.

### Character art

Clothing is built into the procedural character before geometry is baked, including garment-specific panels, collars, hems, cuffs and footwear. Arm and leg details follow the actual animation pivots. Gameplay and the fitting studio share one factory. Character bodies rebuild only when the equipped appearance changes, and old GPU resources are disposed.

Mara is a 31-year-old woman. Her model follows the character bible and retained title portrait: short, swept dark hair, a distinct cheek and jaw profile, practical workwear and the red key fob. Her body and garment proportions have their own fit; oversized pieces retain their intended volume. The explicit protagonist profile keeps her recognizable from the front, side and overhead while leaving Kian and generic city actors unchanged. Her original clothes and all eighteen retail looks use this same identity in the street, apartment, active motorcycle rider and fitting room.

### World art

Store metadata is shared by parcel reservation, collision, physical interaction and map routing. Custom walls and furniture are excluded from generic building rendering. The shop renderers use merged fixture geometry, cached signs, distance culling, separate roof/fascia cutaways and explicit cleanup. Each store has a different composition, material palette and merchandise arrangement.

### Interface and navigation

The fitting room uses the existing modal lifecycle, pausing simulation and clearing pending movement/combat input. Product rows retain their DOM identity during updates, keyboard/controller focus remains inside the dialog, and purchase actions stay visible. A renderer failure leaves textual shopping controls available. Preview rendering is on demand and stops when the fitting room closes.

The city backdrop is retained while clothing is open instead of redrawn behind every fitting-room frame. Viewport or canvas resizing, pixel-ratio changes, settings, restored graphics context and returning focus invalidate that backdrop. Leaving the fitting room resumes the normal rendering path immediately. The complete model and rotation controls remain visible above checkout on desktop and compact landscape screens, with independently scrollable garment details; portrait layouts keep the fitting and purchase flow usable at narrow widths.

The existing store-locations action becomes a retail directory with both clothing stores and Brass & Iron branches. Clothing gets its own vector garment symbol on the atlas and local map. Routing uses the real entrance and unobstructed public approach, with only one optional shopping route active at a time.

## Production sequence

1. Read the game design, district layout, existing retail feature, character rig, save format, input lifecycle and release rules.
2. Fix the three sites, brands, content scope and shared interfaces.
3. Implement world art, the authoritative wardrobe/model system, and fitting-room presentation in parallel; integrate the atlas, HUD and main loop.
4. Run relevant existing checks and the production build. Review the streets and shopping behavior in the visible game, within the repository's existing manual review workflow. No new checks, tests or CI jobs are introduced.
5. Integrate current `main`, publish through the existing GitHub Pages workflow, follow deployment, and verify the public game. Record observed limits honestly rather than treating a successful build as a hardware performance claim.
