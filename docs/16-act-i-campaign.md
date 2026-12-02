# 16 — Act I campaign implementation

**LOW WATER | Playable campaign | P00 → M01 → M02 → M03 → M04**

The prologue continues into four Act I jobs. M01 opens Tess’s workshop. M02 establishes Breakwater freight and records the cargo/partner decision. M03 expands the city eastward and introduces on-foot confrontation, guard perception, an accessible work shelter and a physical companion extraction. The jobs change cash, trust, services and the next objective; committed state survives reloads.

This is an early campaign foundation. The full graph in [document 11](11-progression-and-narrative-state.md) remains the longer-term design. M05 and later story missions remain unimplemented.

## Finding the jobs

After the handoff at Rook & Venn, meet Tess on foot at Bell Auto. Speak to Vince at the freight apron after the recovery job, then find Inez at Mercer after the freight run. Pause → Missions & Objectives records the active objective, contact and completed jobs.

Bell Auto, the freight apron, dock recovery, east receiving, the east slip and Mercer have matching world markings and map locations. The freight briefing pad is separate from the van’s parking pad so accepting the job leaves room for the arriving vehicle.

## P00 — The Wrong Car

Mara starts off duty at Harbor Master. Answer the payphone on foot to take Denny’s delivery. Bring the yellow Aster to Rook & Venn, park it for $80, and take the paper repo ticket from Denny at his bench. The Crown Regent is in the Grand Palace loading court in Blackglass.

Taking the sedan triggers the pursuit. An arrest returns Mara to the loading court. A wreck drops Lark’s satchel beside the car. Mara can pick it up and use another ride or walk home. Return the sedan or the recovered bag, then open the satchel with Denny at the bench to secure the Red Book, cassette and $450. The city keeps running through the closing dialogue. Tess waits at Bell Auto.

## M01 — Outstanding Balance

Tess needs her customer’s damaged hatchback recovered from the docks to Rook & Venn. The customer and Tess’s dialogue establish its existing damage. At the yard, a stranger asks about property left in the Crown sedan. Mara still does not know the Red Book’s full meaning, the cassette voice’s identity or Lark’s fate.

| Stage | Playable action and committed result |
| --- | --- |
| `m01_offer` | Available after P00. Visit Bell Auto and accept Tess’s job. |
| `m01_collect` | Find and enter the dedicated `m01-recovery` compact at the docks. The objective follows the actual vehicle. |
| `m01_return` | Bring that car to Rook & Venn, stop with the pursuit clear, and interact. A substitute car cannot complete the handover. |
| `m02_offer` | Commit payment, open Bell Auto, stage the stranger scene and offer the next job. |

The hatchback starts at **62% condition**. The base payment is **$220**. Keeping condition at or above **57%** preserves the **$80 careful-delivery bonus**, for $300 total. Once lost during the run, repairing the car does not restore the bonus; the base payment remains available for a successful delivery.

**Workshop consequence:** Bell Auto now repairs damaged vehicles for up to **$35**, capped at Mara’s available cash, compared with up to $60 at the yard after P00. A zero-cash player can still use it. The contextual prompt shows the actual cost and the completed-job record identifies the workshop.

## M02 — Harbor Rate

Mara meets Inez’s runner and **Vince Rallo** at the northern freight apron. The marked Union Panel van can cross by the main streets or wider waterfront route. Travel/proximity triggers Lou’s call and a rival courier’s low-speed interception. The rival moves and collides through the existing vehicle/routing system; it stops pursuing after Lou is collected or the job ends. There is no combat encounter.

| Stage | Playable action and committed result |
| --- | --- |
| `m02_offer` | Meet Vince and the runner; accept the freight job. |
| `m02_collect` | Enter the dedicated `m02-freight` van. |
| `m02_drive` | Cross toward east receiving until the pressure event triggers. |
| `m02_choice` | Commit the pressure checkpoint; mark Lou’s roadside location and describe the direct delivery to East Receiving. |
| `m02_assist` | Partner route: stop the freight van beside Lou and interact to bring him aboard. |
| `m02_deliver` | Complete the selected delivery at east receiving or Mercer. |
| `m03_offer` | Commit payment/trust, unlock freight work and offer Inez’s extraction job at Mercer. |

### Two outcomes

| Decision | Required finish | Payment | Breakwater trust | Lou’s outcome |
| --- | --- | --- | --- | --- |
| **Keep the shipment** | Deliver the full load to east receiving. | $300 base + $120 bonus = **$420** | **+1** | Vince collects Lou; dialogue confirms he is safe at Mercer. |
| **Make room for Lou** | Leave bonus cargo, collect Lou and deliver him with the base shipment at Mercer. | **$300** | **+3** | Mara brings Lou home in the mission van. |

Mara commits to the outcome at the curb. Stop the freight van and interact beside Lou to collect him, or hand over the full load at East Receiving. The handoff saves the decision. Both routes open the next contact at Mercer.

**Freight consequence:** the existing repeatable $175 job loop becomes Breakwater freight work after M02. An uncollected contract is renamed, subsequent contract vehicles are vans, and freight-specific radio lines accompany the work. Deliveries still return to Rook & Venn. This reuses the existing bounded contract loop rather than adding a separate freight economy.

## M03 — Everybody Eats

Inez asks Mara to bring **Kian** out of Crown’s east quay service yard. The yard is an authored physical space beyond the old city edge: two new north/south streets, a guarded west entrance, a narrow south service gate, container cover, and an open-roof shelter with usable doors. Buildings, walls and containers share collision footprints with the actor sight and movement systems.

| Stage | Required action |
| --- | --- |
| `m03_offer` | Meet Inez outside Mercer on foot. The briefing establishes the worker, guarded entrance and service gate. |
| `m03_reach_worker` | Drive or walk to the Crown yard. Approach Kian physically; speak to him at close range with clear access and space from pursuing guards. |
| `m03_escort` | Kian follows around obstacles. Command him to wait or follow, create space from guards and get him through an actual gate. |
| `m03_return` | Kian must physically leave the perimeter. Walk him to Mercer or stop nearby and wait for him to reach the car and board. Park at Mercer, step out with him, and meet Inez together. |
| `complete` | Kian is safe; pay $400 once, add four Breakwater trust, and enable provisional protection at the existing yard. |

### Actions and perception

Mara can aim independently of movement, strike at close range, dodge in her movement direction, sprint or sneak. Strikes and dodges have visible ready indicators. Guards patrol using pedestrian navigation, see within a directional range, build suspicion, investigate/chase, telegraph an attack, stagger when hit, and retreat when defeated. Walls and container cover block sight. This is an initial melee system; there are no firearms or weapon inventories in this build.

There is no approach-selection menu. A guard alarm or confrontation records the confrontational approach. Getting Kian outside without it records the quiet approach. Both earn **$400 and +4 trust**. Quiet movement and waiting behind cover can avoid a fight; the west entrance supports a direct confrontation.

Kian is an authoritative simulation actor with position, condition, navigation, follow/wait state and a vehicle attachment. He does not appear inside a distant car when a flag changes. He boards only after reaching a stopped player vehicle and leaves with Mara. A downed worker initiates encounter recovery. The HUD and map display that same actor state.

### Consequence and next contact

Provisional protection reduces Rook & Venn repairs from up to $60 to **up to $25**, capped by available cash. The existing yard gains a visible Breakwater presence. M06’s later ongoing-protection milestone and Vince’s later arc are unchanged.

Continue can resume an existing chapter checkpoint at Mercer. Fresh games reach Inez through the freight job. The pause notebook records the current contact, objective and finished work.

## M04 — Siren Test

After Kian is safe, return to Tess in person at Bell Auto. Enter the blue Vandal GT and cross the stripe on the old weighbridge west of the shop. Each gate records a split. The two-note flood test breaks into the lap finish while Mara retains control. Take Tess and the spare relay to the East Electric service cabinet, stop, and interact. Its lamp turns green. Bring Tess back to the shop to keep the coupe. On the apron, interact to swap road and sport handling. At the stripe, interact to start another timed lap. Both setup and best time persist.

## M04 — Siren Test

After Kian is safe, return to Tess in person at Bell Auto. Enter the blue Vandal GT and cross the stripe on the old weighbridge west of the shop. Each gate records a split. The two-note flood test breaks into the lap finish while Mara retains control. Take Tess and the spare relay to the East Electric service cabinet, stop, and interact. Its lamp turns green. Bring Tess back to the shop to keep the coupe. On the apron, interact to swap road and sport handling. At the stripe, interact to start another timed lap. Both setup and best time persist.

## Visible contacts

Eight bounded story-contact models have distinct accessories and stage-dependent visibility: Tess, the customer, Vince, the runner, Lou, the receiver, the stranger and Lou’s safe destination appearance. Lou disappears when boarding and appears at Mercer after either outcome. The stranger is visible during M01’s return, lingers after handover and leaves through the west gate.

Contact idle movement freezes when paused and is suppressed by reduced motion. Dialogue uses captions and Recent Transmissions. Recorded performances, a general dialogue editor and a visible passenger body inside the van remain future work.

## Checkpoints and existing saves

The format remains **version 1**, with additive `campaign`, `campaignVehicles`, `playerPose`, `peds` and `companionVehicle` fields. Old saves receive initial campaign defaults: unfinished P00 continues its saved stage, while completed P00 makes M01 available. A valid v0.2.0 terminal M02 checkpoint migrates to `m03_offer`. Existing cash, evidence and reward history remain intact.

Campaign checkpoints preserve stage, completion flags, condition-bonus eligibility, M02 choice/rescue state, pressure progress, service unlocks, trust and last payout. Dedicated mission-car snapshots retain identity, type, position, heading and condition, including abandoned cars or wrecks. Both campaign cars are protected from contract eviction. Active campaign-car recovery does not receive the generic 35% health floor.

Acceptance, collection, M02 pressure, choice, partner pickup, delivery and service use are committed milestones. The application persists those checkpoints through the existing rotating browser slots; it does not save every frame. A disabled active campaign vehicle retries the last safe job checkpoint after the recovery delay. P00 retains its Crown-satchel recovery path. The delivery car and accepted dispatch vehicle have independent snapshots so leaving them on foot preserves their condition and location.

M03 adds committed checkpoints at acceptance, arrival outside the worksite, recruitment, extraction, boarding and completion. Player pose preserves on-foot mode instead of placing Mara in a fallback car. Actor snapshots retain guard condition, awareness and timers, Kian’s actual position/mode, and any car he is riding in. Validation rejects impossible role/mode, attachment and mission combinations.

The reward ledger uses `m01_pay`, optional `m01_bonus`, `m02_pay`, optional `m02_cargo_bonus` and `m03_pay`. Repeated handovers, reloads and recovery cannot duplicate a committed reward. Validation rejects unknown stages, contradictory completion/service/reward combinations, incompatible choices/rescue flags, incorrect trust/payouts and invalid mission vehicles. Three rotating slots preserve unreadable originals and attempt an older valid checkpoint.

## Code ownership

| Module | Responsibility |
| --- | --- |
| [campaign-content.ts](../game/campaign-content.ts) | Mission definitions, dialogue, rewards, contacts and locations. |
| [core/types.ts](../game/core/types.ts), [core/campaign.ts](../game/core/campaign.ts) | Campaign contracts/defaults, active vehicle, objectives and destinations. |
| [core/simulation.ts](../game/core/simulation.ts) | Acceptance, collection, handover, condition reward, interception, choice/rescue, services and payment. |
| [core/save.ts](../game/core/save.ts), [storage.ts](../game/storage.ts) | Legacy compatibility, validation, vehicle snapshots and browser fallback. |
| [core/actors.ts](../game/core/actors.ts), [core/foot-navigation.ts](../game/core/foot-navigation.ts) | Guard perception/combat, player melee/dodge, pedestrian routes and companion movement/boarding. |
| [core/mission03.ts](../game/core/mission03.ts), [core/chapter.ts](../game/core/chapter.ts), [m03-content.ts](../game/m03-content.ts) | Physical extraction stages, legacy checkpoint fixtures, authored locations and dialogue. |
| [main.ts](../game/main.ts) | Event-driven captions, a single Continue entry, checkpoint persistence and in-game completion banners. |
| [ui-campaign.ts](../game/ui-campaign.ts), [ui.ts](../game/ui.ts), [ui-map.ts](../game/ui-map.ts) | Journal, explicit consequences, service/trust readouts and map/objective presentation. |
| [world.ts](../game/world.ts), [render/city.ts](../game/render/city.ts), [render/renderer.ts](../game/render/renderer.ts) | Footprints, signage and visible story contacts. |
| [campaign.test.ts](../tests/campaign.test.ts), [campaign-save.test.ts](../tests/campaign-save.test.ts) | Both outcomes, services/recovery, legacy migration and persistence invariants. |

The renderer and UI present state; the simulation commits outcomes. [Document 14](14-engine-architecture.md) describes the runtime, and [document 15](15-first-playable-validation.md) separates automated coverage from historical browser observations.

## Remaining production scope

M05 and later authored campaign jobs, the broader reputation/economy design, firearms, general interiors, extensive ambient NPC behavior and cinematics remain future work. The five playable campaign missions have recorded dialogue. See the [character voice cast](23-character-voice-cast.md) for performers and source takes. The on-foot system and worksite are the first connected implementation of these mechanics, not a completed open-world combat game. M02’s Lou handoff still uses its earlier scripted passenger representation; M03’s Kian extraction uses the new physical companion simulation.
