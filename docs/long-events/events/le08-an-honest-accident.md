# LE08 — An Honest Accident

**Implemented · Mara · Municipal Core · Three chapters · 31–40 active minutes.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. [Plan index](../README.md) · [Implementation](../implementation-plan.md) · [VO preparation](../vo-and-dialogue.md). All budgets and durations are provisional.

## Dramatic promise

Mara is paid to clear two damaged cars from an ordinary collision. Moving them is useful work—and also removes the positions a witness needs to explain what happened. Later she puts the scene back together with cones and chalk, refusing or accepting the temptation to turn an uncertain account into a convenient certainty.

No one was killed in the authored collision. The point is responsibility without a cartoon villain. The returning image is a repaired bumper used as a planter beside two old chalk marks that nobody quite scrubs away.

| New adult character | Need and concealed fact |
| --- | --- |
| Orla Flint, street cleaner and owner of the second, parked car | Wants her own damage acknowledged without blaming the easiest person. She heard the crash while working, saw only the aftermath, and initially speaks too confidently. Correcting herself risks her own claim. |
| Galen Voss, owner-driver of the delivery car | Wants to keep working and has authority to settle his vehicle's repairs. He knew it needed attention, but did not deliberately cause a crash. |
| Rhea Tern, municipal claims clerk | Wants an agreement that will survive scrutiny. Her office pressures her to clear the disputed file quickly. |

## Geography and discovery

Anchor at `civic-hall`, **(-200, -495)**, with a leased nearby bus-bay frontage and later meeting at `dispatch-archive`, **(-360, -415)**. These are [runtime landmarks](../../../game/city-content.ts); final pads and a quiet demonstration route require placement review. No existing bus, campaign vehicle, main-plot evidence or archival interior is taken over.

Discovery shows two stopped event cars, a cleaner's cart, an open lane and a tired driver waving people around. Rhea requests clearance. The scene is stable until accepted. No deadline, injury or fault decision occurs because Mara drives past. Ordinary rare eligibility applies. Supply both event cars; no tow physics or owned recovery truck is needed.

## Chapter one — Clear the road · 9–12 minutes

Before moving either car, the player can inspect its location, damage and a displaced street marker. Clear, persistent labels distinguish **observed**, **reported** and **unknown** facts. Inspection is useful but not mandatory; rushing is a genuine approach with a later information cost.

Move each operable car into a marked lay-by using normal driving and the actual collision footprint. If a car is disabled, direct a scene worker through a bounded recovery transition after the player clears its destination. Nothing teleports through an occupied lane. Orla asks Mara to mark the original wheel positions; doing so leaves four readable marks instead of a hidden precision challenge.

After the first move, an After-Hours intermediary offers extra money to “make the second one match the form.” The clerk has not asked for this. The player must knowingly choose to preserve the observed positions, accept a suggested account, or decline to make any claim about the collision.

End with the road genuinely clear and both actual vehicles retained in their bays. Chapter-one settlement pays a disclosed **$60 clearance advance** through `rare_pay_le08_0`, credited against every final arc total. It is not paid before this settlement. The observation gap does not close the story; it makes the later account less certain.

## Chapter two — What did you actually see? · 10–13 minutes

After **5 eligible minutes and departure**, meet Rhea and the two affected people. Orla corrects herself: she heard the crash, then turned. Galen admits the maintenance problem. Neither admission proves every detail the intermediary wants on the form.

The player reconstructs what can be reconstructed, using chalk vehicle outlines and lightweight cones on a reserved work pad. Move a silhouette to match saved observations; overlay each witness's account separately. The game explains contradictions in words and patterns, not a cryptic color match. It must never represent a reconstruction as a time machine or forensic certainty.

Galen demonstrates stopping the repaired car at walking pace on the closed pad, with no person in its path. His actual current condition matters. This confirms whether the repair now works, not the exact cause of the earlier collision. A player who missed the original marks can still produce a truthful limited account and a repair agreement.

The reversal is Orla's willingness to weaken her own statement so that it becomes honest. Mara may keep uncertainty visible, negotiate a private repair settlement with both parties, or accept the intermediary's confident false version. End with a saved annotated reconstruction and explicit consent or refusal.

## Chapter three — The account you can live with · 12–15 minutes

Ready after **5 eligible minutes and departure**. The player carries out an agreement, rather than merely selecting a verdict.

| Outcome key | Playable resolution and cost | Later consequence |
| --- | --- | --- |
| `public_account` | Present only supported facts at the outdoor claims desk, then clear the demonstration pad and help position the repaired vehicle for its owner. Mara receives **$260 total**. Galen accepts a maintenance obligation; responsibility remains explicitly limited where facts are unknown. | A readable public account, the bumper planter and corrected road marker remain. Rhea offers one future event-only inspection; no immunity or campaign evidence unlock. |
| `repair_agreement` | Secure both owners' consent, return their actual cars and complete a short repair demonstration. Mara receives **$340 total**. They keep the dispute private without claiming it never happened. | The planter remains, but no public attribution does. Galen gives a single workshop referral token; Orla remains willing to speak but does not call this a public victory. |
| `clean_story` | Accept the false account knowingly and give the intermediary the scene sketch. Return only vehicles the owners actually release. Mara receives **$520 total**. A harmed claimant's refusal is retained, not overridden for completion. | A polished notice contradicts the player's saved factual recap. Orla turns her cart away on return; the intermediary's one-time favor is a small explicit fee reimbursement, never wanted cancellation. |

The conclusion revisits the lane at normal gameplay scale. A driver now slows around the planter. Whether the notice tells the truth depends on the saved outcome. The world does not produce an automatic revenge chase to make the decision matter.

## Interruption, violence and uncertainty

Inspection and reconstruction suspend safely. During movement, stop or use an announced safe-clearance withdrawal; released brakes and traffic never keep running against a paused menu. A pursuit pauses the meeting and reopens it when clear. Player recovery preserves observations, actual damage, advance money and any already delivered account.

Destroying a car loses its remaining physical evidence but not observations already recorded. Injured witnesses cannot deliver an in-person line. A confirmed death produces `account_incomplete` or a surviving person's limited account; there is no replacement witness who knows the missing facts. Killing the intermediary does not erase a false statement already handed over. Explicit permanent withdrawal leaves the cars where safely cleared and a notebook entry of what remains unknown.

Arriving at the desk early cannot produce a signed agreement. The player can state “I did not see it” at every testimony boundary and still complete a modest, truthful resolution.

## Implementation and state

Persist `initialPositionsObserved`, `marksPlaced`, `observedDamage`, `reportedClaims`, `unknownFacts`, `carsMoved`, `maintenanceAdmitted`, `repairDemonstrated`, `partyConsents` keyed to Orla and Galen, `accountDelivered`, `advancePaid`, `outcome` and role fates. Orla owns the parked car; Galen owns the delivery car. Initial accident facts are authored and fixed on admission; reloading cannot reroll guilt. Outcomes never invent campaign evidence.

Chapter two settles with zero through `rare_pay_le08_1`. Final settlement through `rare_pay_le08_2` is **selected arc total minus the $60 already paid**: $200, $280 or $460 for the three principal outcomes. The gross totals remain $260, $340 and $520. Early closure settles only the reached chapter, adds no payout and preserves a prior advance; it never fabricates receipts for unplayed chapters.

Reuse vehicle movement/damage, inspection, saved text and rare actors. New work: a bounded **reconstruction board expressed in world space**, factual/claimed/unknown labels, two silhouette props, cone placement and an account tableau. Budget **four actors including intermediary, two cars, six marker/desk props**. No global crash forensics, procedural law, court simulation or automated driving replay.

VO later covers Orla's correction, Galen's admission, the difference between observation and inference, each consent, and the final return. The opening repeated hazard click becomes a plant-pot tap as Orla waters the salvaged bumper; captions and the changed prop carry the motif silently.

## Behavioral acceptance examples

1. Moving a car before marking it loses precision but never blocks an honest route.
2. Statements clearly distinguish player observations from NPC claims.
3. The reconstruction never changes original damage or physical history.
4. A dead or absent witness cannot speak from a queued line.
5. Paying, loading and returning cannot duplicate advances or the final agreement.
6. All routes keep city transport and main-plot evidence unaffected.

These examples specify future behavior; no check or test implementation is added here.
