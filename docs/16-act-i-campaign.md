# 16 — Act I campaign implementation

**LOW WATER | Playable campaign v0.2.0 | P00 → M01 → M02**

The prologue now continues into two Act I jobs in the existing Vesper Bay district. M01 makes Tess an active contact and opens her workshop. M02 introduces Vince and Breakwater freight, then asks the player to choose between bonus cargo and collecting a stranded partner. These jobs change cash, trust, services and the next objective; their committed state survives reloads.

This is an early campaign foundation. The full graph in [document 11](11-progression-and-narrative-state.md) remains the longer-term design. M03 and later story missions are not implemented in v0.2.0.

## Finding the jobs

Complete P00, or continue a completed-prologue save, then follow the objective to Tess at Bell Auto. Stop at contacts or delivery pads and use the current interact binding. Enter the marked job vehicle when instructed. **Pause → Story & Contacts**, also linked from the atlas, shows completed jobs, the next contact, services, trust and evidence custody.

Bell Auto, the freight apron, dock recovery, east receiving, the east slip and Mercer have matching world markings and map locations. The freight briefing pad is separate from the van’s parking pad so accepting the job leaves room for the arriving vehicle.

## M01 — Outstanding Balance

Tess needs her customer’s damaged hatchback recovered from the docks to Rook & Venn. The customer and Tess’s dialogue establish its existing damage. At the yard, a stranger asks about property left in the Crown sedan. Mara still does not know the Red Book’s full meaning, the cassette voice’s identity or Lark’s fate.

| Stage | Playable action and committed result |
| --- | --- |
| `m01_offer` | Available after P00. Visit Bell Auto and accept Tess’s job. |
| `m01_collect` | Find and enter the dedicated `m01-recovery` compact at the docks. The objective follows the actual vehicle. |
| `m01_return` | Bring that car to Rook & Venn, stop with the pursuit clear, and interact. A substitute car cannot complete the handover. |
| `m02_offer` | Commit payment, open Bell Auto, stage the stranger scene and offer the next job. |

The hatchback starts at **62% condition**. The base payment is **$220**. Keeping condition at or above **57%** preserves the **$80 careful-delivery bonus**, for $300 total. Once lost during the run, repairing the car does not restore the bonus; the base payment remains available for a successful delivery.

**Workshop consequence:** Bell Auto now repairs damaged vehicles for up to **$35**, capped at Mara’s available cash, compared with up to $60 at the yard after P00. A zero-cash player can still use it. The contextual prompt shows the actual cost and the journal shows access.

## M02 — Harbor Rate

Mara meets Inez’s runner and **Vince Rallo** at the northern freight apron. The marked Union Panel van can cross by the main streets or wider waterfront route. Travel/proximity triggers Lou’s call and a rival courier’s low-speed interception. The rival moves and collides through the existing vehicle/routing system; it stops pursuing after Lou is collected or the job ends. There is no combat encounter.

| Stage | Playable action and committed result |
| --- | --- |
| `m02_offer` | Meet Vince and the runner; accept the freight job. |
| `m02_collect` | Enter the dedicated `m02-freight` van. |
| `m02_drive` | Cross toward east receiving until the pressure event triggers. |
| `m02_choice` | Commit the pressure checkpoint; after dialogue, present both outcomes in the choice panel. |
| `m02_assist` | Partner route: stop the freight van beside Lou and interact to bring him aboard. |
| `m02_deliver` | Complete the selected delivery at east receiving or Mercer. |
| `complete` | Commit payment/trust, unlock freight work and return to free roam. |

### Two outcomes

| Decision | Required finish | Payment | Breakwater trust | Lou’s outcome |
| --- | --- | --- | --- | --- |
| **Keep the shipment** | Deliver the full load to east receiving. | $300 base + $120 bonus = **$420** | **+1** | Vince collects Lou; dialogue confirms he is safe at Mercer. |
| **Make room for Lou** | Leave bonus cargo, collect Lou and deliver him with the base shipment at Mercer. | **$300** | **+3** | Mara brings Lou home in the mission van. |

The choice panel shows cash and trust before selection. Selecting a route saves the decision and changes the objective; payment still requires its delivery. A reload retains the committed choice. Both routes leave Lou safe and open the same continuation. Vince’s cargo-route rescue is established in dialogue, not a separately simulated escort.

**Freight consequence:** the existing repeatable $175 job loop becomes Breakwater freight work after M02. An uncollected contract is renamed, subsequent contract vehicles are vans, and freight-specific radio lines accompany the work. Deliveries still return to Rook & Venn. This reuses the existing bounded contract loop rather than adding a separate freight economy.

## Visible contacts

Eight bounded story-contact models have distinct accessories and stage-dependent visibility: Tess, the customer, Vince, the runner, Lou, the receiver, the stranger and Lou’s safe destination appearance. Lou disappears when boarding and appears at Mercer after either outcome. The stranger is visible during M01’s return, lingers after handover and leaves through the west gate.

Contact idle movement freezes when paused and is suppressed by reduced motion. Dialogue uses captions and Recent Transmissions. Recorded performances, a general dialogue editor and a visible passenger body inside the van remain future work.

## Checkpoints and existing saves

The format remains **version 1**, with additive optional `campaign` and `campaignVehicles` fields. Old saves receive initial campaign defaults: unfinished P00 continues its saved stage, while completed P00 makes M01 available. Existing cash, evidence and reward history remain intact.

Campaign checkpoints preserve stage, completion flags, condition-bonus eligibility, M02 choice/rescue state, pressure progress, service unlocks, trust and last payout. Dedicated mission-car snapshots retain identity, type, position, heading and condition, including abandoned cars or wrecks. Both campaign cars are protected from contract eviction. Active campaign-car recovery does not receive the generic 35% health floor.

Acceptance, collection, M02 pressure, choice, partner pickup, delivery and service use are committed milestones. The application persists those checkpoints through the existing rotating browser slots; it does not save every frame. A disabled active campaign vehicle retries the last safe job checkpoint after the recovery delay. P00 retains its separate Crown-satchel recovery path.

The reward ledger uses `m01_pay`, optional `m01_bonus`, `m02_pay` and optional `m02_cargo_bonus`. Repeated handovers, reloads and recovery cannot duplicate a committed reward. Validation rejects unknown stages, contradictory completion/service/reward combinations, incompatible choices/rescue flags, incorrect trust/payouts and invalid mission vehicles. Three rotating slots preserve unreadable originals and attempt an older valid checkpoint.

## Code ownership

| Module | Responsibility |
| --- | --- |
| [campaign-content.ts](../game/campaign-content.ts) | Mission definitions, dialogue, rewards, contacts and locations. |
| [core/types.ts](../game/core/types.ts), [core/campaign.ts](../game/core/campaign.ts) | Campaign contracts/defaults, active vehicle, objectives and destinations. |
| [core/simulation.ts](../game/core/simulation.ts) | Acceptance, collection, handover, condition reward, interception, choice/rescue, services and payment. |
| [core/save.ts](../game/core/save.ts), [storage.ts](../game/storage.ts) | Legacy compatibility, validation, vehicle snapshots and browser fallback. |
| [main.ts](../game/main.ts) | Event-driven captions, checkpoint persistence and choice/completion screens. |
| [ui-campaign.ts](../game/ui-campaign.ts), [ui.ts](../game/ui.ts), [ui-map.ts](../game/ui-map.ts) | Journal, explicit consequences, service/trust readouts and map/objective presentation. |
| [world.ts](../game/world.ts), [render/city.ts](../game/render/city.ts), [render/renderer.ts](../game/render/renderer.ts) | Footprints, signage and visible story contacts. |
| [campaign.test.ts](../tests/campaign.test.ts), [campaign-save.test.ts](../tests/campaign-save.test.ts) | Both outcomes, services/recovery, legacy migration and persistence invariants. |

The renderer and UI present state; the simulation commits outcomes. [Document 14](14-engine-architecture.md) describes the runtime, and [document 15](15-first-playable-validation.md) separates automated coverage from historical browser observations.

## Next: M03 — Everybody Eats

Bring Mara to Inez at Mercer. Build worker extraction with a direct route and alternate exit, checkpointed companion state, and Inez’s favor-and-obligation scene. Completion establishes **provisional protection of the existing Rook & Venn yard**; the later M06 milestone confirms ongoing protection in the full story.

Either M02 route must enter M03 with its cash, trust and evidence intact, without requiring bonus money or high trust. The next pass should finish that playable extraction/protection milestone and point the journal toward M04. The larger city, combat, interiors and remaining campaign stay future scope.
