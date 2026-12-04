# State of Fortune and Saltwind Cay

## Brief and production contract

Add a complete optional lottery loop to LOW WATER: visit a licensed retailer, buy with earned game cash, reveal a fixed result, collect cash or useful items, take delivery of a real prize car, or redeem an island holiday. The destination is a small authored place the player can explore and leave freely. This plan is committed before production and remains in the same pull request through implementation and review.

The feature belongs to Vesper Bay: printed receipts, worn counters, a bureaucratic reopening notice, a modest tourism campaign, and a ferry departure. Quality means authored environments, clear interactions, durable ownership, accessible presentation, reliable recovery, and a coherent economy. Use the existing voxel art, inventory, vehicles, public interiors, and checkpoint architecture. All money and prizes are fictional game content.

## Narrative and progression gate

The State Lottery Commission's terminal contract is caught in a procurement-fraud case. A court injunction suspends sales during an independent audit. Shops stay open, carry explanatory notices, and allow players to inspect the prize rules. Terminals cannot charge or issue tickets during the suspension.

Completing **A Bad Investment**, the existing Act I finale (`rewardLedger.includes('m06_pay')`), authorizes recertified sales. A one-time Commission bulletin announces the reopening. This puts access after the prologue and substantial Act I progression; money, elapsed time, side jobs, or early free-roam previews alone cannot unlock tickets. Authored later-act chapter saves retain their seeded campaign milestones and can use the lottery. Both leads share the wallet and allowance. Main-story work remains the dependable source of income.

## Products and exact odds

Each ticket has exactly one outcome. Display the full table before purchase. Higher prize tiers are progressively rarer but every outcome is possible on the first eligible ticket. No paid rerolls, changing odds, artificial near misses, or hidden pity adjustments.

### Fortune — $50

| Outcome | Chance | Frequency |
| --- | ---: | ---: |
| No prize | 60% | 3 in 5 |
| $25 | 25% | 1 in 4 |
| $100 | 10% | 1 in 10 |
| Roadside supplies | 3% | 3 in 100 |
| $500 | 1.25% | 1 in 80 |
| Compact prize car | 0.4% | 1 in 250 |
| Coupe prize car | 0.2% | 1 in 500 |
| $2,500 | 0.1% | 1 in 1,000 |
| $15,000 jackpot | 0.05% | 1 in 2,000 |

Cash-only expected return is $32.50 per $50 ticket, before noncash rewards. Supplies are real medkit, armor-kit, and repair-kit inventory. Cars use actual catalog models and durable ownership. Retain at most one of each prize-car identity; repeat wins pay a clearly published cash alternative without overwriting the first car. A blocked delivery or full inventory leaves the receipt claimable.

### Saltwind Escapes — $150

| Outcome | Chance | Frequency |
| --- | ---: | ---: |
| No prize | 72.5% | 29 in 40 |
| $25 travel rebate | 20% | 1 in 5 |
| Travel supplies | 5% | 1 in 20 |
| Saltwind Cay return holiday | 2.5% | 1 in 40 |

Fortune reveals immediately after the purchase is saved. Escapes entries reveal when the current five-minute Commission round closes; their outcome is already fixed at purchase. Show the draw countdown, announce available results, and retain them until collected. A holiday grants one departure with unlimited island time and an included return; repeat wins grant further visits. No expiry or return fee.

### Shared allowance and clocks

Allow **six Fortune tickets and two Escapes entries per five minutes of active simulation play** across every store and protagonist. The round timer is independent of the city's day/night clock: menus, sleep, store-hopping, switching leads, and reloading cannot reset it. Persist timer/counts and display remaining allowance. Invalid transactions never consume allowance, debit cash, or advance the private lottery RNG.

Bound outstanding receipts at 24 and recent settled history at 12. A full wallet gives an actionable message; winning receipts never expire silently. The rare holiday remains realistically attainable: 1 in 40 entries, not a multimillion-entry real-world jackpot.

## Purchase, reveal, claim, and persistence

1. Enter a licensed shop through its physical street door and walk to the terminal.
2. Read status, price, odds, remaining allowance, draw timer, and owned receipts.
3. Purchase one selected product. Validate the story milestone, exact retailer and counter reach, cash, safe recovery state, allowance, and wallet capacity first.
4. Fix the outcome with a separate persisted random stream. Commit price, serial, retailer, exact result, quota, RNG, and checkpoint together. Neither animation nor reveal chooses a prize.
5. Reveal explicitly using a button; no precision scratch gesture is required. Identify product, serial, retailer, prize, and status. Respect keyboard/controller focus and reduced motion.
6. Claim once at a licensed counter. Cash reaches the real wallet; supplies reach the existing inventory; holidays increment vouchers; cars spawn in a clear handover location and retain saved ownership. Move settled tickets into bounded history so replaying a claim cannot pay twice.
7. If supplies cannot fit or the handover is obstructed, preserve the claim and explain how to complete it.

Storage failure is visible. Keep the staged transaction intact for retry and block subsequent lottery mutations until storage succeeds. Never show an unsaved receipt as durably settled. Replaying a saved purchase reveals the same result. This is single-player save consistency, not a claim that locally editable saves cannot be altered.

Keep schema version 1 additive. Legacy saves receive empty lottery state, with existing missions, vehicles, clothing, food, and businesses unchanged. Decode bounded counts, valid product/prize pairings, unique receipt identities, ownership, and valid trip state. Preserve prize vehicles through capture/reset, garage storage, traffic population management, and the save decoder's shared-vehicle reconciliation.

## Six authored retailers

| Retailer | Type | Block center |
| --- | --- | --- |
| West Quay Fuel | Gas station | (-360, -40) |
| Harbor Light Service | Gas station | (-280, 40) |
| Blackglass Motors | Gas station | (520, -440) |
| Canal Corner | Convenience store | (-280, -360) |
| Civic Late Shop | Convenience store | (40, -440) |
| Marquee Mini Mart | Convenience store | (360, -520) |

These full-size procedural blocks avoid the original mission rectangle, reserved businesses/retailers/landmarks, and the railway sidings. Preserve procedural address serials and compatible neighboring buildings. Reserve the entrance and necessary forecourt; substantial rendered fixtures receive matching collision without obstructing the door.

Stations include low glazed kiosks, branded canopies, supports, pump islands, hoses, nozzles, price totems, bollards, markings, waste/wash stations, roof ventilation, and restrained night lighting. Convenience shops receive distinct signs, awnings, stocked glazing, delivery clutter, and lit doors.

Reuse the regular `VenueDefinition` system for real interiors, room movement, residents, Places directory, and map routing. Each interior contains coherent aisles, refrigeration, clerk, checkout, lottery display, legal notice, and tourism poster, with individual colors and flavor copy. Retailer IDs also identify their venues; buildings use `city-lottery-{id}`. Shared terminal position `(5.8, -2.1)` on the customer side of the counter drives art, reach checks, and interaction `lottery-terminal`. Opening the terminal is free and never purchases a ticket by itself.

## Saltwind Cay: travel and place

Depart through the existing South Ferry boarding/ticket area. The winning receipt and wallet can route the player there. Require a voucher, healthy player on foot, clear wanted status, and no active mission, race, holdup, encounter, ride, danger, or recovery. Validate departure before consuming one voucher.

Build an isolated outdoor scene following the public-interior architecture. Preserve the mainland player's ferry pose and parked transport; keep island coordinates in a separate persistent trip. Freeze mainland traffic/crime/mission simulation while visiting. Block character changes and unrelated city actions. A free return is always available at the island pier. Returning finds a clear mainland landing before finishing the trip. Save/load resumes the active visit; recovery cannot charge another voucher or strand the player.

Author a roughly **110 × 80 metre** walkable island:

- Arrival jetty and ferry launch with ropes, fenders, attendant, baggage and clear return sign.
- Sandy coastal loop, turquoise shallows, palms, rocks, paths, seats, and a few guests.
- A bungalow and furnished porch with one rest/heal benefit per trip; saving stays available.
- A small open café with one complimentary cooler per trip using existing nutrition.
- Weathered lighthouse, tide-pool overlook, and sunset deck, each with authored observations and a unique postcard keepsake.
- A persistent three-postcard scrapbook with no repeat cash farming.

Use the protagonist's existing outfit/model, normal gameplay camera scale, warm island lighting, shadows, modest animated surf/boat/flags, and reduced-motion support. Share coastline, obstacles, walkability, and interaction coordinates between simulation and art. Show a local map and a clear return objective. Suppress mainland police, traffic, radio, and combat presentation while away. Dispose the separate render resources when returning.

## Implementation map and ownership

**Economy/persistence:** `lottery.ts`, `core/lottery.ts`, `core/lottery-save.ts`, additive `core/types.ts` and `core/save.ts` changes. Types include private RNG/serial, five-minute round, quotas, receipts/history, owned vehicle snapshots, reopening notice, and `vacation: { vouchers, visits, postcards, trip }`. Trip contains local `x`, `z`, `heading`, and once-per-visit refresh/rest flags.

**Retail:** `lottery-retailers.ts`, `lottery-venues.ts`, `render/lottery-retailers.ts`; world lot reservations, venue registration, and city rendering. Reuse city batching and disposal.

**Island:** `vacation-island.ts`, `core/vacation-island.ts`, `render/vacation-island.ts`; renderer scene selection. Export boarding point/access/prompt/interact, local movement/objective, postcard IDs, collision and footing recovery.

**Integration/UI:** `simulation.ts` transaction wrappers and checkpoint ownership; `ui-lottery.ts` and `lottery.css`; main/UI/markup, venue terminal interception, map, audio, protagonist and nutrition gates. Keep all production changes on the plan's PR branch.

## Work sequence and review

1. Commit this design and open the draft PR before production.
2. Build economy/persistence, retailer locations, island scene, and presentation in parallel against the agreed contracts.
3. Integrate transaction and storage boundaries, travel isolation, ownership protection, and focus/input handling.
4. Run existing TypeScript/build gates and relevant existing simulation/save/store/world suites. Per `AGENTS.md`, do not add or expand tests, audits, checks, or workflows without the owner's explicit approval.
5. Review the actual game in the visible Codex in-app browser. Inspect each retailer at normal street zoom and the interiors; use the terminal and responsive panels; travel, walk around all island destinations, save/reload, and return. Record actual evidence and remaining limits.
6. Reconcile latest main without losing concurrent work. Update the same PR with implementation and verification. Follow the repository release policy through Pages when shipping; report deployment and public verification only when observed.

## Acceptance

Six detailed new retailers exist and are reachable. Early players see a sensible legal lock and cannot buy; the durable Act I milestone opens both products. Prices/odds/limits match behavior. Every prize tier can occur; claims pay once and failed deliveries remain pending. Items are usable and both prize cars are drivable/persistent. A holiday provides a real, explorable island with keepsakes, activities, free return, and save continuity. Tickets, allowance, vehicles, vouchers and visits survive reload. Legacy saves load, existing shops and missions remain functional, and the same PR contains the plan and completed production work.
