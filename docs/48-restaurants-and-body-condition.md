# Restaurants and body condition

## Intent and scope

Make dining useful during exploration: find a neighborhood kitchen, walk to its real counter, choose a meal, pay and recover health. Repeated excess food gradually changes the active protagonist’s weight and silhouette. Walking, sprinting and dancing use energy, allowing weight to decrease over time. These are arcade balance values, not a real-world dietary model.

The implementation adds seven menus with five choices each, two new walkable interiors, restaurant discovery, purchase receipts, and independent persistent body condition for Mara and Kian. The public-room roster grows from 20 to 22. Existing mission access, physical entrances, movement and checkpoint rules remain the foundation.

## The restaurant plan

The first roster covers four existing districts.

| Restaurant / venue ID | District and address | Placement and example choices |
| --- | --- | --- |
| Mercer Diner / `mercer-diner` | Breakwater · 12 Harbor Road | Existing diner counter. Chowder $6 / +18 health; night-shift supper $9 / +28; double-shift breakfast $16 / +48 |
| Quay Fish Market / `quay-fish-market` | Breakwater · 31 East Quay | Existing staffed market counter. Fruit pot $4 / +12; wrapped lunch $8 / +25; grilled catch $14 / +42; Quay fry $18 / +54 |
| Union Taproom Kitchen / `union-taproom` | Breakwater · 6 Foundry Lane | Existing narrow bar, with compact cooking and cold storage beside the pool room. Barley broth $6 / +18; union board $10 / +32; dockworker’s pie $17 / +52 |
| Canal Kitchen / `canal-kitchen` | Low Ward · 14 Canal Street Market | New room behind `city-canal-market`. Lentil soup $5 / +16; market rice $9 / +30; oven potato $13 / +42 |
| The Dispatch Canteen / `freight-exchange` | Switchyard · 74 Freight Road | Existing Freight Exchange break counter, now staffed by Jo Bell. Bean broth $5 / +16; crew lunch $9 / +28; overtime plate $15 / +46; coffee $2 / +6 |
| Lantern Noodle Bar / `lantern-noodle-bar` | Blackglass · 8 Lantern Court | New room behind `city-lantern-court`. Tofu broth $6 / +18; chicken noodles $10 / +32; crispy box $16 / +50 |
| The Palace Interval / `grand-palace` | Blackglass · 40 Marquee Street | Existing Grand Palace concession. Tomato soup $5 / +16; interval pastry $6 / +18; chicken roll $12 / +36 |

Mercer’s permanent story shutter after its m06 relocation still applies. Restaurant availability uses the venue’s existing access and story checks. Public rooms stay open independently of their live music or dance programs.

### Two new rooms

Both rooms use existing market buildings and their clear center approaches; no city lots are replaced. Each interior is 18 × 12 local units, with a marked south exit, clear central aisle, kitchen equipment, seated patrons and working staff.

| Room | Exterior standing point `(x, z)` | Local order point `(x, z)` | Composition |
| --- | --- | --- | --- |
| Canal Kitchen | `(-40, -215.15)` | `(3.2, 0.1)` | Sage booths on the west, rear serving counter and oven, supper table, ingredients and herbs |
| Lantern Noodle Bar | `(520, -695.15)` | `(1.4, -0.25)` | Open noodle pass, preparation bench and stock stove, shared table, side booth and warm suspended lanterns |

Countertops carry supported dishes, layered bowls, tills and menu stands. Tables carry place settings; small taproom tables use one setting. Extraction hoods sit above the authored stoves. These details share the venue’s static batches and label atlas, without extra dynamic lights or an asset dependency.

## Menu economy and counter flow

`game/food.ts` owns the 35 dishes. Each has a stable local ID, description, price, nominal healing, calories, fullness and a `light`, `meal`, `treat` or `drink` category. Every restaurant has an affordable lighter food choice, a substantial meal and a drink. Familiar suppers, lunches, pastries and restaurant drinks retain their previous prices and healing. Meals range up to $18 / 54 health; the strongest portions also carry substantial energy and fullness.

Players open **Restaurants & food** from pause, filter the places directory, and route to an actual entrance. Dining places use a shared utensil mark on the atlas/minimap, menu details in the directory, and food signage at the door. The directory plans a visit; it does not sell remotely.

At the counter, normal interaction opens a printed menu without charging. The menu pauses the game. Selecting a dish previews price, actual recoverable health, calories, fullness after eating, and the active character’s weight and trend. Keyboard, pointer, touch and the existing controller menu navigation share an explicit **Order & eat** action. Receipts have a visible result and a polite live announcement.

Every order revalidates the venue, physical counter, dish, money, fullness, cooldown, pursuit/hold-up state and checkpoint eligibility. Successful orders consume one portion, debit cash, heal up to 100 and capture nutrition in the same checkpoint transaction. Rejected orders change none of these values. Holding the world interact control cannot buy food repeatedly.

Eating at full health is allowed. Its preview explicitly says that the meal still costs money and adds calories/fullness; healing is zero. A six-second meal cooldown and the 100-point fullness limit prevent rapid repeat orders. Both run on simulation time: put the menu down before digestion or cooldown can advance. A smaller portion can remain available when a large portion no longer fits.

Complimentary water and tea remain non-healing atmosphere. Clinic care and coffee stops outside this seven-menu roster retain their existing services. Nutrition intake currently comes through the restaurant catalog.

## Gradual nutrition

Each protagonist owns `weightKg`, `fullness`, energy `reserve`, `mealCooldown`, `mealsEaten` and `distanceWalked`. Only the active, living protagonist advances. Switching preserves each character’s condition and outstanding cooldown.

| Tuning in `NUTRITION` | Current value |
| --- | --- |
| Starting weight | Mara 64 kg; Kian 82 kg |
| Weight bounds | Baseline −6 kg through baseline +30 kg |
| Initial energy / reserve cap | 650 / 6,000 game calories |
| Surplus threshold | Reserve above 1,800 can become additional weight |
| Energy-to-weight scale | 900 game calories per kg |
| Maximum gain | 1 kg per 300 simulation seconds; purchasing never adds kilograms immediately |
| Digestion | Fullness falls by 0.12 percentage points per simulation second |
| Passive energy use | 0.38 calories per simulation second |
| Walking / sprinting | Additional 0.14 / 0.24 calories per actual metre |
| Dancing | Additional 1.25 calories per simulation second |
| Meal cooldown | Six simulation seconds, persisted per protagonist |

Each update spends energy, then converts only sustained surplus at the capped rate. Once reserve is empty, further energy use reduces weight within its lower bound. Lighter meals support health recovery with less reserve; they do not remove weight instantly. Empty fullness causes no starvation damage. Body condition does not reduce movement speed or combat reach.

Movement is sampled after collision resolution in the correct coordinate space: street, current venue or current home room. Doors, rides, character switches and discontinuous position changes do not count as exercise. Pushing against a wall adds no walking distance. Updates use bounded simulation steps rather than wall-clock time; paused menus and offline time cannot change the body. Interior early-return paths still receive the nutrition update.

Readouts distinguish **Lean**, **Regular**, **Broad** and **Heavy**, relative to the protagonist’s baseline, with **Gaining**, **Steady** or **Losing** trends. At the weight limits the reported trend is steady. Fullness has separate **Light**, **Satisfied**, **Full** and **Very full** labels.

## Appearance and persistence

`applyBodyShape()` adjusts the existing clothed skinned mesh around the torso, waist, upper arms and thighs, shaping the upper sleeves to fit. Rig pivots and hand anchors stay fixed for weapons and handlebars, and the torso taper ends below the neck. Height, face, feet, collision, reach and mission timing remain unchanged. Visual shape ranges from full leanness at baseline −6 kg to full breadth at +20 kg; numeric weight can reach +30 kg. Every deformation starts from preserved bind-pose positions, making gain/loss reversible without cumulative scaling. Quantization avoids rebuilding geometry every frame; NPC rigs are unaffected.

The shared shape is applied on the street, while visibly riding motorcycles/scooters, in public rooms, in Flat 4/garage and in clothing previews. Changing clothes preserves body condition.

Nutrition is additive to the existing v1 checkpoint format. Missing nutrition receives both original builds and the initial reserve. Explicit records require known owners and fields, finite bounded values and valid counters; invalid records go through the existing save rejection path.

Purchase capture keeps cash, health and nutrition together. Serialization also snapshots current nutrition independently of the mission retry point, preserving subsequent exercise and digestion. Ordinary recovery keeps played body progress and cooldown; loading restores the saved snapshot. The inventory save lifecycle tracks dirty nutrition, including periodic saves. Browser storage failure is reported in the purchase receipt, rather than presented as durable success.

## Code ownership map

| Responsibility | Primary files |
| --- | --- |
| Restaurant identities, dishes and balance | `game/food.ts` |
| Body state, tuning, activity sampling and readouts | `game/nutrition.ts` |
| Floorplans, fixtures, staff and interactions | `game/venues.ts` |
| Counter eligibility and purchase transaction | `game/core/venues.ts` |
| Simulation updates, capture/recovery and command entry | `game/core/simulation.ts` |
| Save schema and validation | `game/core/types.ts`, `game/core/save.ts` |
| Menu, receipts, body HUD and responsive styles | `game/ui-restaurants.ts`, `game/restaurants.css` |
| Screen/input/event and save integration | `game/main.ts`, `game/ui.ts`, `game/ui-dialogs.ts`, `game/ui-markup.ts` |
| Discovery and routing presentation | `game/ui-venues.ts`, `game/ui-map.ts`, `game/ui-pause.ts`, `game/restaurant-sign.ts` |
| Restaurant art | `game/render/restaurant-details.ts`, `game/render/venue-props.ts`, `game/render/venue-details.ts` |
| Street doors and interior character rendering | `game/render/venues.ts` |
| Shared physique and consumers | `game/render/clothing-models.ts`, `game/render/renderer.ts`, `game/render/safehouse.ts`, `game/render/clothing-studio.ts`, `game/ui-clothing.ts` |

## Verification status

Before integration with newer upstream changes, the existing save and simulation suites passed all 60 cases. No tests, assertions, audits, CI jobs or workflow triggers were added or expanded for this feature.

Full-game visual review remains limited: unchanged production `main` reports WebGL 2 unavailable in the visible in-app browser. No generated screenshots or completed rendered walkthrough are claimed here. Final room, counter, physique and HUD appearance still needs observation at normal gameplay zoom on a graphics-capable client.
