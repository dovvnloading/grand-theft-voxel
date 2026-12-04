# Brass & Iron

Brass & Iron is Vesper Bay and Bellwether County's nine-branch weapons and field-equipment retailer, connected to the existing weapons, currency, progression and checkpoint systems.

## Find a counter

Open **Pause → Weapon stores**, or the **Brass & Iron** directory in the Street atlas. Choose **Route to nearest store** or an individual branch. Red handgun symbols identify the stores on both maps; the selected branch gets a highlighted marker and the ordinary street/foot route.

Park and approach either the doorway or the staffed counter on foot. Use **E**, controller **Y**, or touch **USE** to shop. The world pauses while the counter is open. **Escape**, controller back, or **Leave** returns to the street without passing menu input into combat.

| Branch | District / area | Address |
| --- | --- | --- |
| Dockside Supply | Breakwater | 28 West Quay |
| Canal Row | Low Ward | 112 Canal Row |
| Railspur Depot | Switchyard | 74 Railspur Avenue |
| Civic Exchange | Municipal Core | 16 Record Street |
| Highwater House | Crown Hill | 64 Highwater Terrace |
| Night Market | Blackglass | 92 Marquee Street |
| County Eight | Bellwether · County 8 | County 8, east of Heron Acres |
| Mill Road Trading | Bellwether · Mill Row | Mill Road, west of North Drain |
| Pinebreak Outfitters | Bellwether · Pinebreak Wood | Foresters Lane, Pinebreak Wood |

The three rural branches retain the existing county-pass requirement and appear locked in the directory until the county opens. Every branch shares prices and the player's inventory.

## Shopping

The counter stocks **53 items**: 45 catalog weapons and field items, plus eight street weapons. Browse departments, rotate the actual carried model, and inspect its gameplay specifications. Price, ammunition, ownership, items stored at Flat 4, progression clearance and insufficient cash are visible before purchase.

- **Purchase & equip** grants a new item, a full magazine and one reserve pack within capacity. The other weapon system is holstered.
- **Ammunition pack** adds the displayed quantity. A nearly full reserve gets a smaller pack and a proportional price.
- **Fill magazine & reserve** charges for only the missing ammunition and clears the associated reload.
- **Equip** selects an owned item at no charge.
- **Fit body armor** and **First aid** restore armor or health to 100, charging in proportion to the amount missing.

Already owned weapons, full ammunition, full armor and full health cannot be charged again. Street weapons retain their story/contract requirements. Stored equipment must be retrieved at Flat 4 before equipping or resupply. Pursuit changes the exterior sign to **Counter closed**; incompatible assignments, recovery and remote/in-vehicle transactions are also refused.

Keyboard/controller focus previews products without spending money. Touch uses horizontal department and inventory rows. The model preview is lazy and renders only on inspection, rotation or resize; preview failure leaves shopping usable. Shop door, purchase, equip and declined-purchase sounds use the interface bus while the world is paused.

## New games and existing saves

New campaigns start unarmed with eight owned items: the original sidearm, automatic and scattergun, knife, bat, medkit, repair kit and extinguisher. Additional catalog equipment is purchased. The field inventory marks unowned items **In store** and links to the directory.

Existing saves retain all previously available catalog equipment: missing ownership migrates to the complete former catalog. Authored chapter entries and rehearsals keep their supplied full loadouts. Street-weapon ownership and progression remain intact.

Ownership lives in the existing combat snapshot. Every transaction rechecks proximity, line of sight, eligibility, ownership, balance and capacity. Success captures cash, both inventories and the recovery point together, then uses the existing persisted-checkpoint workflow. A receipt never saves only one half of a financial transaction.

## World construction

Each branch is a walkable open-front voxel showroom with side/back walls, window sections, clear customer aisle, stocked racks, weapon pegboard, glass counter, till, safe, armor display and a clerk. The roof cuts away near the player. Illuminated fascia, roadside signs, welcome mats, parking markings and warm floor light establish the storefront.

City branches replace their own parcels while preserving generated address numbering and compatible neighbors. Rural branches connect to the authored road network; planting generation clears the premises and approach. Rendered geometry and physical collision share location definitions. Fixtures are merged, signage textures are shared, and branches are culled beyond 185 metres.

## Implementation map

| Responsibility | Source |
| --- | --- |
| Branch locations and collision | `game/weapon-stores.ts` |
| Stock, prices and packs | `game/weapon-store-stock.ts` |
| Offers and transactions | `game/core/weapon-stores.ts` |
| Interaction and atomic checkpoint command | `game/core/simulation.ts` |
| Ownership and migration | `game/core/combat.ts`, `game/core/save.ts` |
| Showroom rendering | `game/render/weapon-stores.ts` |
| Product preview | `game/render/store-studio.ts` |
| Shopping UI | `game/ui-weapon-store.ts`, `game/weapon-store.css` |
| Atlas directory and markers | `game/ui-store-atlas.ts`, `game/ui-map.ts`, `game/weapon-store-atlas.css` |

## Verification

The original delivery record below is retained for provenance. See [the severe QA record](43-weapon-store-qa.md) for the subsequent fixes, expanded owner-authorized coverage and live-browser findings.

Production build and TypeScript pass. **82 existing tests pass:** 54 combat, dual-arsenal, arsenal-integration, safehouse and storage cases, plus 28 world, city, county, navigation and railway cases. The county suite caught a Mill Road footprint intersecting Fen track; the branch was moved and the unchanged suite passed. No tests, assertions, fixtures, CI jobs or QA tools were added or expanded.

Visual gameplay review could not be completed: the managed preview relay is unavailable, and the review browser cannot initialize WebGL 2. The unchanged public build reproduces the same graphics-support notice. This records a verification limit, not a completed visual or performance acceptance pass.
