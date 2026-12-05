# LE13 — The Light on Salt Lane

**Implemented · Kian · Bellwether County / Salt Landing · Three chapters · 32–42 active minutes.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. [Plan index](../README.md) · [Implementation](../implementation-plan.md) · [VO preparation](../vo-and-dialogue.md). Targets are unmeasured.

## Dramatic promise

What looks like a ghost light is a practical promise: someone will mark the safe approach when a driver is late. Kian helps restore that promise, discovers it has also been used to direct stolen machinery, and eventually needs the route he prepared for a real land-side recovery. The lasting image is his lamp arrangement at the edge of the county, with one light reserved for him—or deliberately missing.

| New adult character | Want and contradiction |
| --- | --- |
| Cora Fenwick, keeper of the local approach lights | Wants nobody stranded on the lane. She let her adult child use the same arrangement for stolen loads and calls it helping family. |
| Joss Fenwick, machinery thief and Cora's adult child | Wants enough money to leave; still comes back whenever Cora needs the lamps maintained. |
| Edwin Shaw, contract worker | Wants his vehicle and ordinary work gear back safely. He is neither an undercover cop nor a surprise gang member. |

## Real location and discovery

Salt Landing is **(744, -584)** in [COUNTY_HAMLETS](../../../game/county-land.ts), beside the Salt Lane approach in [COUNTY_ROADS](../../../game/bellwether.ts). The small existing workyard is centered near **(744, -583)** in [WORK_YARDS](../../../game/county-businesses.ts). Keep all authored movement on validated dry ground. Lamp pad offsets and the alternate turnout must be reviewed against `tidalEdge`, real collision and the road surface.

Apply `countyOpen`, Kian ownership and the shared rare gate. The event never opens Bellwether early. Discovery is a lamp lit beside a perfectly ordinary road, another aimed the wrong way, and Cora working with a stool. The visual arrangement works in daylight; fog and night are optional atmosphere. No initial distress clock or offscreen casualty.

## Chapter one — A way home · 10–13 minutes

Accept Cora's request to restore three route markers. Walk the approach and identify where a driver actually loses sight of the next safe marker. Position lamps at authored pads, clear one loose crate and make a slow provided-vehicle trial along the route. The chosen positions matter: a lamp aimed at the landing instead of the turnout gives the wrong instruction.

Use distinct shapes and steady/slow states rather than a memorized flashing code. Kian can ask Cora to explain again, and all meaning appears on a simple route diagram. This is navigation and stewardship, not the melody-composition mechanic from *The Bell in the Reeds*.

Joss returns with a covered machine whose ownership marking has been removed. Cora tells Kian not to worry. A tool from the same model lies beside the lamp stand; the link is observable, not a surprise inserted later. End after the safe approach works and Cora performs the familiar “all home” routine. Save Kian's actual lamp configuration.

## Chapter two — The other traffic · 10–14 minutes

After **6 eligible minutes and departure**, a lamp is facing the private workyard. Kian sees Joss unload a machine and hears an owner ask where it came from. Cora admits she knew the route was being used for theft, while insisting the public light has still helped people.

Inspect two finite machine identities and the actual load arrangement. Separate the rightful owners' claims from Joss's story; no main-campaign evidence is involved. Choose whether to confront both Fenwicks, negotiate a private restitution of the recoverable equipment, or accept Joss's paid offer to protect the operation.

The practical middle is to separate public safety from the stolen load. Reposition one lamp, park the loaded event truck clear of the public turn, and establish a safe place for the later return. Joss will voluntarily cooperate with one arrangement but refuses to surrender an unrelated personal vehicle. Violence is possible under normal systems; it does not magically restore ownership.

Edwin now agrees to a later recovery appointment for his disabled work vehicle on the land-side turnout. Nothing happens until the player accepts that chapter. The interim ends with the route stable and no “return by midnight” demand.

## Chapter three — Keep one lit · 12–15 minutes

After **6 eligible minutes and departure**, explicitly accept Edwin's recovery. It works in clear weather too: an awkward loaded vehicle and limited sightlines create the task. No new fog is forced onto the city clock.

Use the route markers Kian placed, move the obstruction to the agreed pad, guide Edwin along the dry pedestrian approach, and bring a provided replacement work vehicle to his handoff. There is **no swimming, boating, tow cable or dynamic tide simulation**. The disabled vehicle's recovery is a bounded clear-pad transition; its recorded condition survives.

| Outcome key | Resolution and price | Return to Salt Lane |
| --- | --- | --- |
| `public_light` | Hand the recoverable stolen equipment to its established owners, give an accurate local report, and place the public lamp independently of Joss's yard. Kian receives **$320 total** for recovery work. Cora loses her private arrangement but keeps the public task. | The public lamp and a plain handover notice remain. Cora saves a working lantern for Kian as a one-time event item. No automatic police custody simulation is implied. |
| `quiet_restitution` | Complete consented equipment returns privately and leave Joss a real, unpaid maintenance duty rather than erasing the debt with dialogue. Kian receives **$360 total**. The wrongdoing remains known to those affected, without a public accusation. | Two people maintain the lights. A service card offers one vehicle assistance handoff; Cora's gratitude is mixed with resentment. |
| `paid_silence` | Accept Joss's payment, finish Edwin's promised recovery, and explicitly choose the reduced public layout that keeps the private yard lit. Kian receives **$500 total**. The original owners do not magically receive their machines. | The brighter yard and missing public lamp show the compromise. Edwin acknowledges only his actual rescue. Cora refuses the keepsake; the journal names the equipment left unreturned. |

The rescue cannot be held hostage to a later moral choice: any accepted route must either complete Edwin's safe handoff or record an honest withdrawal. The final quiet action is looking back from the lane at the saved lights.

## Loss, departure and continuity

Lamp work and negotiations suspend. During accepted recovery, a “stop at the turnout” action secures Edwin before releasing the activity lock; abandoning him in an active hazard records `recovery_withdrawn` and keeps him in the last verified safe refuge. No offscreen death is rolled.

Damage or removal of a lamp leaves a visible broken fitting and a captioned temporary marker; it cannot silently become a pristine light after reload. Injured Joss cannot unload equipment. His death permits physical return of reachable equipment but removes the restitution-duty ending. Cora's death leaves an unattended signal and a limited `keeper_lost` closure. Edwin's death is remembered without paying a rescue reward. Player recovery preserves injuries, custody, payments and the chosen pattern.

The event truck is replaceable only for a surviving agreed handoff, with lost cargo still lost. A player-owned vehicle is never requisitioned. Early arrival at the recovery site reveals no fabricated emergency or completed handover.

## State and content budget

Persist `lampPads`, `lampCondition`, `routeTrialPassed`, `theftKnown`, `coraAdmission`, `equipmentCustody`, `jossCommitment`, `edwinConsent`, `recoveryStage`, `outcome`, person fates and event vehicle snapshots. Every custody change, final payment and one-use assistance token has a receipt. Durable light state derives from committed facts; distant lamps need no active AI.

Reuse county roads, vehicles, ordinary navigation, rare actors and snapshots. Add three authored lamp props, route readability feedback, a blocked-turnout setup, equipment tags and optional aftermath work poses. Budget **four actors including one owner, two vehicles, eight principal props**. Asset placement must coexist with nearby county stories and workyards.

VO cues cover Cora's practical lesson, Joss's evasions, the admitted complicity, Edwin's consent and each ending. A slow lamp swing and labeled shape replace all essential sound information. There are no supernatural confirmations or campaign revelations.

## Behavioral acceptance examples

1. Daylight and audio-off play make the safe route fully understandable.
2. Crossing the actual water boundary is never required for progression.
3. A promised recovery waits for acceptance without secretly harming Edwin.
4. Returned equipment stays returned after reload; the payment cannot repeat.
5. Joss cannot promise future maintenance after a confirmed death.
6. Both protagonists can see the final light pattern; only Kian resumes the story.

These are proposed behavior criteria, not new checks or a completed gameplay review.
