# LE14 — Everybody Gets a Stop

**Implemented · Kian · Bellwether County / Latchford and the working roads · Three chapters · 32–43 active minutes.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. [Plan index](../README.md) · [Implementation](../implementation-plan.md) · [VO preparation](../vo-and-dialogue.md). Targets are unmeasured.

## Dramatic promise

A driver makes one unauthorized final circuit of the stops her operator removed. A passenger has taken the farebox to force her to continue. The passengers do not agree about what the journey means: one wants a protest, one wants work, another simply wants to get off. The player must keep each person a person while deciding what, if anything, will remain of the route.

The final stop board is the memory. The names and waiting people beside it correspond to the actual settlement; a triumphant speech cannot replace the journey they need.

| New adult character | Want and contradiction |
| --- | --- |
| Etta Brill, driver | Wants to finish promises made to regular passengers, but refuses to be anybody's captive political symbol. |
| Bram Coe, passenger who took the farebox | Wants his removed stop restored. His theft has also deprived the other passengers of choice. |
| Yara Dent, passenger | Wants to get to her own destination and leave the argument. Her refusal is not cowardice. |
| Hollis Beck, operator | Wants a route he can afford to keep running. The proposed efficient route excludes people he actually knows. |

## Anchors and admission

Primary meeting: `COUNTY_WORK.coachBay`, **(1546, -317)**. Trial stops use `millStop` **(1053, -497)**, `milkDock` **(1349, -78)** and the town clinic frontage **(1549, -410.2)** from [county-businesses.ts](../../../game/county-businesses.ts), connected through [COUNTY_ROADS](../../../game/bellwether.ts). Stop pads, turning radii and their ordinary traffic bypasses need physical review.

Use a dedicated `intercity-coach` instance, a [real catalog model](../../../game/vehicle-roster.ts), **not** the existing `bellwether-coach` or free county service. `countyOpen`, Kian ownership and normal rare admission are required. The free coach remains available in every outcome.

Discovery is a destination blind with a handwritten extra stop and passengers disagreeing beside an open door. Etta asks Kian to help conduct and drive the trial while she handles boarding. The foreground route is player-driven; a new general passenger-command or bus-company simulator is not required. Nobody boards before explicit consent and acceptance.

## Chapter one — One more circuit · 10–14 minutes

Meet three adult passengers, hear their different destinations and arrange a stop order on a short labeled route board. The route has actual distances and seat/boarding constraints; it is not a test with one hidden morally correct ordering.

Drive the first two legs, stop where the vehicle and doors safely fit, and let passengers walk to and from actual seats. Changes of plan arise at safe stops. One passenger chooses to stay behind with a friend; Yara asks for the earlier exit. Honor those decisions even if the player would prefer a full bus at the last tableau.

Bram's missing farebox becomes visible when a passenger tries to pay. He reveals that he took it to make Etta keep running. Etta stops at the next safe bay and insists the door stay open. The player can persuade Bram to surrender it, offer to hold it pending a meeting, or knowingly back his demand. The last route option must remain an informed act of coercion with objections, not the default heroic path.

End with all passengers either at a consented destination or free to leave at the safe terminus. Nobody is held overnight between chapters. Record stop order, voluntary exits, money custody and who wants another meeting.

## Chapter two — Count the people, not the seats · 10–14 minutes

After **5 eligible minutes and departure**, Hollis brings the operator's proposed route to an outdoor table in Latchford. Etta brings the old handwritten board. Kian can walk the proposed stop pads, check real turning space and distance from the destinations, then place two alternative stop signs for the group to inspect.

The reversal is that the old route cannot simply be restored for everyone at its old frequency. Its lost journeys were real needs, but Bram's plan has counted unwilling passengers as supporters. Yara states plainly what she did and did not agree to.

Try one shorter route and one community transfer arrangement with the actual available volunteers. Show the compromise through boarding, a transfer walk and a missed connection that is explained in advance, not a hidden timer. A volunteer can refuse a rota they cannot keep. Return the farebox, maintain disclosed temporary custody, or sell the operator a dishonest show of support; record who knows which version.

The chapter ends with one feasible plan and its dissent visible. No mandatory spending fills an imaginary funding gap. A lack of volunteers leaves the operator route viable, with the exclusions acknowledged.

## Chapter three — This stop stays · 12–15 minutes

After **5 eligible minutes and departure**, perform the selected route once with the people who actually agreed. The climax is a changing passenger manifest and final public handover, not a bus chase.

| Outcome key | Playable result and cost | Returning stop |
| --- | --- | --- |
| `limited_public_route` | Complete a reduced, explicitly stated set of public stops and return the farebox. Hollis accepts the smaller service; Etta declines promises beyond it. Kian receives **$300 total**. Some direct journeys become transfers. | A board lists the agreed stops and limitations. One finite optional ride becomes available; the existing free coach is unaffected. People excluded from the new route do not appear celebrating. |
| `community_lifts` | Set a consented lift rota, physically demonstrate the transfer and place the board where participants can use it. Kian receives **$280 total**. Volunteers take on a limited obligation and the original direct loop ends. | A handwritten board and the willing drivers recur. Kian can consume one shared lift favor; it is not a passive-income business or endless escort generator. |
| `operator_contract` | Drive Hollis's efficient route, return the vehicle and let excluded passengers leave by their chosen alternatives. Kian receives **$420 total**. If he sold false support, that lie remains a separate fact and Etta confronts it. | A clean official board stands at the main stop. Yara may approve the reliable journey while Bram refuses to greet Kian. Honest acceptance and deceitful advocacy produce different callbacks. |

An outcome cannot claim universal support. Return-route crowd composition derives from actual participation. The last sound is the coach door closing after the last willing person steps off; with audio disabled, the empty seats and board tell the same story.

## Interruption and passenger agency

Planning suspends freely. A route suspends at the next verified safe stop; an emergency stop permits immediate safe disembarkation. A passenger asking to leave cannot be trapped to preserve a quest target. Driving away from an open boarding request records a departure rather than snapping the person into a seat.

Wanted status closes the social demonstration. Etta and the others choose safe exits; resume only after the scene is clear. Recovery restores actual manifest, farebox custody and vehicle damage. A disabled coach receives a provided smaller replacement only if its seats fit the consenting group; otherwise split the handoff at a safe stop without inventing missing passengers. It never takes over the player's garage or the free county coach.

An injured passenger can withdraw. Confirmed death yields `journey_harmed`, a reduced accountable closure and no celebratory full-bus ending. Death of Etta cannot be solved by renaming another driver. Explicit permanent withdrawal returns remaining passengers to agreed safe stops, settles actual money custody, and closes as `last_loop_only`. Choosing a later stop early cannot skip prior consent or transfers.

## State and scope

Persist `stopOrder`, `manifest`, `boardedSeats`, `voluntaryExits`, `fareboxCustody`, `actualFares`, `bramDisclosed`, `supportTruth`, `volunteerRota`, `routeAgreement`, `outcome` and fates. Route completion and each real disembarkation commit once. Farebox contents are finite event property; they never spawn more money on each chapter. Final pay and the one ride/lift token have separate receipts.

Reuse vehicle capacity, boarding, county routes, navigation and rare records. Add bounded itinerary editing, per-passenger consent/departure state, stop-board variants and a small manifest UI. Budget **six live adults maximum, one coach or seat-checked substitute, four stop/board props**. No hundreds of simulated riders, fixed real-time timetables or global transport rewrite.

Future VO must include every request to leave, Etta's refusal to be coerced, Yara's independent view and honest versus fabricated support. All travel dialogue is short; consequential discussion occurs at a safe stop. Route length is not extended to fill the target duration.

## Behavioral acceptance examples

1. Every passenger can disembark safely without the story softlocking.
2. Supported stop order changes actual routing and the recorded manifest.
3. Neither a replayed handoff nor a save/load duplicates farebox money.
4. A substitute vehicle never exceeds available seats.
5. The official free county coach and county gate remain unchanged.
6. Ending crowds and dialogue reflect consent, deaths, exits and truthfulness.

These are future behavior criteria, not additional test implementation.
