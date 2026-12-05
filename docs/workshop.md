# Bell Auto — personal garage and workshop

## A car worth coming back to

Bell Auto connects the existing driving, damage, racing and income systems through a persistent personal collection. An ordinary car can become a keeper: register it, choose its finish and handling, drive it across the city, and return it to storage or bring it back for service. The vehicle keeps its identity, fitted parts, condition and odometer.

The collection begins with **two spaces**. Four additional spaces can be purchased, up to a total of **six**. Bell also offers six civilian road cars; buying one places it in the collection for a later handover. Personal cars can also use Flat 4's private bay and the later Crown motor pool without losing their identity or fitted parts.

## Finding the workshop

Open **Pause → Bell Auto · Personal garage**, then choose the route to Bell Auto. The workshop uses the garage's existing **south-facing apron**, reached through the driveway from the road south of the building. A marked handover bay sits in front of the right garage shutter. The personal-garage sign and service counter are beside the personnel entrance.

Park in the marked bay, step out, and use **E / controller Y / touch USE** at the signed service counter. You can also walk to the counter to buy or retrieve a car. Purchases, fitting and collection services require a physical visit between assignments, with pursuit and immediate danger clear. The collection ledger can be browsed from elsewhere; it provides a route back to the workshop.

The inspection model is the production vehicle, including its current damage. Rotate it to look over the bodywork. A finish or part selected for inspection is a preview until its explicit purchase or fitting action succeeds. Every service shows its price; insufficient funds and unavailable services explain why the action cannot proceed.

## Building a collection

| Service | Cost and behavior |
| --- | --- |
| Register a car | **$150**. An eligible ordinary civilian road car becomes a persistent personal vehicle. |
| First two collection spaces | Included. |
| Third / fourth / fifth / sixth space | **$600 / $850 / $1,100 / $1,400**. Each adds one permanent collection space. |
| Store a personal car | Put the actual vehicle into the collection, retaining its damage and fitted parts. |
| Retrieve a stored car | Take delivery in the marked handover bay. The space must be clear. |
| Recover an unattended car | **$175** for a working car; **$350** for a wreck. Recovery transports it to storage. Repairs are a separate service. |
| Repair | Quoted from condition, damaged tires, broken lamps and wreck state, with a **$650 ceiling**. Lifetime distance remains recorded. |
| Release a stored car | Permanently removes that car and its purchased parts after a separate confirmation. **No refund**; frees one collection space. |

Registration is for ordinary civilian hatchbacks, saloons, estates, coupes, convertibles, SUVs, pickups, vans and suitable minibuses. Special liveries, emergency vehicles, aircraft, boats, machinery and oversized vehicles keep their own systems. A vehicle assigned to a mission, business, race, companion or another character cannot be taken out of that activity's control. The workshop does not sell cars back for cash.

To make room for a different car, first store or recover the old one at Bell Auto. Choose its release action, then confirm the explicit permanent-release notice. The car and every part purchased for it leave the collection together; your purchased collection spaces remain available. Cars on the street or kept in another garage must return to Bell's storage first.

### Bell's available cars

| Model | Price | Character |
| --- | ---: | --- |
| Aster Hatch | $950 | A small, nimble first keeper. |
| Crown Regent | $1,850 | A comfortable road car with room for passengers. |
| Meridian Touring | $2,600 | A useful estate for the long route. |
| Union Panel | $2,200 | A working van for carrying the load. |
| Vandal Sport | $3,650 | A lively coupe for deliberate driving. |
| Kestrel RS | $6,200 | A lighter sports car with a higher entry price. |

Buying reserves the car in an available collection space. Taking delivery is a separate action, so an occupied apron does not swallow a purchase or force a car into traffic.

## Choose a setup, not a higher number everywhere

Each personal car owns its purchased parts. The original parts and previously bought parts can be fitted again without another parts charge. Only one choice in each of the four groups is installed at a time. The comparison uses the same effective specification as the driving simulation.

| Package | Price | Mechanical tradeoff |
| --- | ---: | --- |
| **Short-ratio gearing** | $450 | 12% stronger acceleration; 6% lower top speed. |
| **Long-leg gearing** | $550 | 8% more top speed; 8% softer acceleration. |
| **Touring grip** | $380 | 15% more grip; 7% calmer steering. |
| **Loose-tail setup** | $380 | 16% less grip; 10% quicker steering. |
| **Vented brake kit** | $320 | 18% stronger braking; 2% less acceleration and 3% more mass. |
| **Reinforced shell** | $650 | 25% more damage resistance; 12% more mass, 8% less acceleration and 4% slower steering. |
| **Lightweight panels** | $650 | 12% less mass, 7% stronger acceleration and 3% quicker steering; 18% less damage resistance. |

Percentages are relative to the vehicle's base specification for that package; effects from different groups multiply. A heavier reinforced build still needs room to brake and turn. A loose-tail setup makes rotation easier and demands countersteering. The original model continues to matter: tuning an Aster does not turn it into a different vehicle.

The packages alter actual acceleration, speed, grip, steering, braking, mass and impact resistance. Component damage, flat tires, road surfaces and weather continue to affect the resulting car. Fitting parts does not secretly repair a damaged vehicle.

### Finish and visible hardware

Twelve named finishes span Porcelain, Night Ink, Pewter, Oxblood, Worklight Ochre, Harbor Teal, County Moss, Midnight Blue, Burnished Copper, Blackglass Plum, Saltwater Mint and Signal Red. Resprays cost **$125–$225**. Paint changes preserve body damage, tire wear, lamp failures and mileage.

Registration also retains an ambient car's original trim, roof treatment, glass tint and accessories. An explicit respray uses the selected palette color without rerolling those details. Returning to the original finish restores its original paint variation.

Touring-grip cars receive graphite wheel finishes; loose-tail cars receive warm bronze finishes. Reinforced cars have restrained bumper rails, and lightweight cars have replacement lower valances. These details use the same production model in the inspection room, on the street and in Flat 4. Fitted parts follow the chassis; crushed bodywork, rim damage and wrecks still determine their presentation. No package changes the collision dimensions or covers a failed tire with an intact replacement graphic.

## Persistence and recovery

Workshop purchases and committed services save money and vehicle state together. Previewing does not write to the collection. Each owned car has one persistent identity; stored cars are absent from street simulation, and deployed personal cars are protected from ordinary ambient-traffic recycling.

The collection records whether a car is stored or out. A car kept in Flat 4 or the Crown motor pool remains listed as out of Bell Auto's collection storage; recovery transfers it into Bell's storage and clears its previous bay. Street damage updates the personal record at checkpoints. A wreck remains owned and can be recovered rather than disappearing from the collection. Recovery and repair have separate prices, and a blocked handover refuses delivery without losing the car.

Existing saves without workshop data start with the two free empty spaces. The added state is bounded and validated, including model eligibility, build choices, purchased-part ownership and agreement between duplicate references to the same vehicle. Existing mission, companion, lottery and home-garage ownership rules remain in force.

## Implementation map

| File | Responsibility |
| --- | --- |
| `game/workshop.ts` | Collection and build contracts, stock, paint, parts, prices and effective handling. |
| `game/core/workshop.ts` | Physical access, ownership, transaction validation, service actions and snapshot synchronization. |
| `game/core/workshop-save.ts` | Bounded, additive saved-state reading. |
| `game/core/simulation.ts` | World access, checkpoint integration, safe placement and vehicle retention. |
| `game/ui-workshop.ts` · `game/workshop.css` | Collection ledger, inspection, previews, quotes and service feedback. |
| `game/render/workshop-studio.ts` | Production-model inspection and independent renderer lifecycle. |
| `game/render/workshop.ts` | Physical Bell Auto signs, service lamp and handover markings. |
| `game/render/vehicle-workshop.ts` | Per-instance fitted hardware and rim finishes, shared by street, home and inspection rendering. |

The original catalogue stays immutable. Effective tuning specifications are cached by model and package combination. Static frontage details are instanced; hardware is batched by material and remains attached to the existing sprung chassis. The inspection view renders on changes and releases its renderer, model and textures when closed.

Validation uses the repository's existing checks and manual review paths. No tests, audit suites or CI triggers are added by this feature.
