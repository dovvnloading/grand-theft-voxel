# Interior quality pass and cash-counter hold-ups

## Scope and acceptance status

This change reviews all 20 authored public rooms, all nine Brass & Iron branches, all three clothing stores, Flat 4 and its private garage. The weapon and clothing preview studios and street-side business dispatch furniture were also inspected in source. The established muted voxel palette, collision plans and authored room identities remain the foundation.

This is a source, geometry and gameplay verification record. It is **not a completed rendered visual sign-off**. The visible review browser reached the public game but reported that WebGL 2 was unavailable. The connected gameplay-browser tool was also unavailable. No new gameplay screenshot or claim of a successful room walkthrough is included. Historical Flat 4/garage images were used only as references.

## Public room findings and corrections

| Interior | Defect or quality issue addressed |
| --- | --- |
| Mercer Diner | Metalworking vise dressing on a food preparation bench replaced with ingredient trays, preparation board and coffee urn. Floating wall crockery now has a shelf and brackets. Header clearance corrected. |
| Saint Electric | Coat check now holds garments and ticket tabs instead of bottles. Dance tiles and character footing agree. |
| Blue Hour | Opaque shelf backing no longer hides the authored backbar mirror. Supporting rails and stock remain. Rug and header clearance corrected. |
| The Palace | Dance floor and character soles now agree; title clears tall rear fixtures. |
| Harbor Hotel | Lounge rug grounded; redundant decorations behind the key wall suppressed. |
| Quay Fish Market | Packing bench now has a mounted scale, wrapping paper and cutting edge. Stock uses palletized crates rather than travel luggage. |
| Union Taproom | Pool corner now holds cues rather than bottles. Narrow back wall, windows and header no longer compete. |
| Breakwater Union Hall | Thin grounded runner; rear-wall plaque and fixture clearance improved. |
| Harbor Master's Office | Secondary monitor supported on its desk rather than rooted through the floor. Back-wall dressing respects fixtures. |
| South Ferry Terminal | Supported luggage racks with strapped cases; timetable and header clearance corrected. |
| Low Ward Clinic | Linen and medical supplies on shelves; waiting-room reading material; long screens face the correct direction. |
| Sutter Washhouse | Folded laundry replaces dinnerware. Tall washer housings contain properly proportioned stacked machines with separate controls. Detergent and lost-property baskets suit the room. |
| Union Garage | Parts bins replace generic stock. Keep-clear marking is painted floor striping rather than a domestic fringed rug. |
| Freight Exchange | Parcel stock and pallets replace books/travel luggage; long partitions orient their detail toward the aisle. |
| Municipal Dispatch Archive | Flat-file drawers and a map surface replace a generic computer on the map cabinet; runner grounded. |
| Vesper Civic Hall | Forms display faces the aisle; runner, header and noticeboard clearance corrected. |
| Vesper Community Radio | Long divider panels align with the studio glazing above. |
| Crown Development Lobby | Lounge rug grounded; divider and rear-wall clearance corrected. |
| Grand Palace | Program display carries stacked programs; title is in front of the curtain valance and above the backdrop. |
| Blue Hour Arcade & Records | Runner grounded; tall backboard and room title clear each other. |

Shared construction fixes include footprint-aware back-wall glazing, clerestory windows above stocked walls, properly backed room signs, wall/cornice height appropriate to the sign, and suppression of hidden duplicate plaques. Furniture reservations, authored circulation and resident positions are retained. New wall alarm casings and lenses are mounted against their backing.

## Specialist interiors

All Brass & Iron showrooms and Second Shift now derive checkerboard colors from integer tile indices; the old world-coordinate parity produced a single color. Vale & Row timber now has restrained indexed color variation and staggered joins.

The clothing shops' east merchandise cabinets are open joinery with shallow backing, dividers, supported shelves and plinths. Their former solid cuboids embedded displayed clothes, shoes and bags. Broad worktables have four legs and braces within their existing collision reservations.

Brass & Iron side shelves now have backing along the wall and four posts per bay. Carton tickets sit on the box faces, cartons rest on the shelf, and upright display weapons sit above the countertop on grounded cradles instead of penetrating it by 14–20 cm.

No definite defect justified changing the existing Flat 4, garage or preview studio art. Those spaces retain their authored assets. Business markers are street-side dispatch equipment, not additional enclosed rooms.

## Hold-up play loop

There are 22 exact customer-side targets: ten public venue tills, nine Brass & Iron counters and three clothing counters. Private homes and non-cash public offices are not targets.

- At an available till, hold the remappable command key (Q by default), controller X, or the on-screen HOLD UP button.
- A fresh press must start in the actionable counter context. Ordinary companion commands remain available elsewhere and during informational blocked/escape states.
- Reporting begins after 0.8 seconds. A shorter released demand produces no cash and no report.
- Keep holding for 4.2 seconds to collect the authored $70–$225 take. Movement, including small analog input, release or dodging cancels collection. Starting a demand cancels queued attacks.
- A committed report raises tier-2 heat through the existing patrol/pursuit systems. Cancelling after the report does not undo it.
- Reported tills lock for six minutes of simulation time. A held command cannot pay repeatedly.
- Normal pursuit clearance secures the take. Arrest, injury or manual recovery forfeits unsecured proceeds immediately and preserves the till lockout.

The public-room simulation retains its existing model: the street freezes while inside. Reporting creates the wanted alert immediately; patrol pursuit advances after the player exits. Waiting inside cannot clear the report. Open retail showrooms remain part of the active street simulation.

The HUD shows the target, take, progress and police consequence. Staff raise their hands, patrons stop ordinary activities, the player faces the clerk, a physical alarm indicates reporting, and the cash-counter floor cue is suppressed during an incident/cooldown. Reduced-motion and reduced-flash settings carry into the new poses and alarms. The directory, room plan and field guide explain the feature.

## Persistence and integration review

Hold-up records are additive to existing saves. Legacy checkpoints remain compatible. Temporary gesture progress is not saved; per-till lockouts and unresolved reports are. Reloading after payout restores both cash and police consequence. The report resumes at its recorded location.

Independent review caught and corrected four integration risks: county counters initially used the unexpanded collision world in HUD/input; blocked counter cards could suppress companion commands; the recovery animation initially left a reload window before cash forfeiture; and a failed storage write initially lacked a durable retry marker. County status now normalizes the world, contextual presses retain ownership until release, recovery settles on its first event, and hold-up receipts are acknowledged only after a successful write with timed/pause/quit/pagehide retries. Manual recovery does not acknowledge an unwritten receipt.

## Verification record

The existing input, weapon-store transaction, weapon-store world, safehouse, camera, lighting and storage suites passed all 56 cases after implementation. TypeScript and the application bundle completed successfully. The local full asset-copy build exceeded workspace disk capacity; a local bundle with public asset copying disabled verified compilation. The unchanged Pages workflow remains the gate for the complete standard production build, source archive and deployment.

Manual simulation observations covered all 22 counter positions, short-release and committed-cancellation behavior, exactly-once payment, genuine patrol dispatch, normal pursuit clearance, cooldown persistence, legacy saves, immediate arrest/injury save/reload, repeat recovery and county status through the public HUD function. A Dockside hold-up dispatched two patrols. All three county counters reported ready when called with the base city WORLD, then retained payout/report/lockout after save/reload. Saving on the first actual officer-capture frame (1.4 seconds of recovery remaining) had already forfeited the $180 take; continuing recovery and resetting again did not subtract twice.

No tests, assertions, automated audit scripts, CI jobs or triggers were added. The normal room/retail source and geometry review does not replace a final graphics-capable visual pass at gameplay zoom, especially for narrow rooms, desktop/mobile HUD overlap, signage legibility, lighting and the new animated reactions.
