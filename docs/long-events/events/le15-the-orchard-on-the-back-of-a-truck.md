# LE15 — The Orchard on the Back of a Truck

**Implemented · Kian · Bellwether County / Wren Orchard · Three chapters · 32–42 active minutes.** Shipped with recorded dialogue in [#180](https://github.com/dovvnloading/grand-theft-voxel/pull/180) on 5 December 2026; this is the design specification, and the code is the reference where they differ. [Plan index](../README.md) · [Implementation](../implementation-plan.md) · [VO preparation](../vo-and-dialogue.md). All figures are proposed targets.

## Dramatic promise

Three mature nursery trees are ready to leave on a flatbed, their branches extending over the cab. Kian helps prepare the move before learning that the sale includes one tree the seller was not entitled to sell alone. The conflict is not solved by discovering a perfectly innocent owner: the grower needs the sale, her colleague has an honest claim, and the buyer has paid real money.

On a later visit, the familiar row has a gap—or the same three silhouettes appear in a new arrangement elsewhere. The player remembers the place because they helped move part of it.

| New adult character | Want and contradiction |
| --- | --- |
| Marta Quill, grower | Wants to keep the working nursery solvent. She concealed how much of the shared display grove she promised to sell. |
| Dev Ravel, arborist and co-owner of one tree | Wants his contribution recognized. He would rather lose income than let Marta call it hers alone. |
| Odile Senn, buyer | Wants the display grove she purchased. She is willing to renegotiate, but will not simply absorb everybody else's loss. |

## Geography and scope boundary

Primary anchor: **Wren Orchard (912, -618)** in [COUNTY_HAMLETS](../../../game/county-land.ts); loading uses the existing workyard around **(916, -614)** and `COUNTY_WORK.produceDesk` **(922, -615)** in [county-businesses.ts](../../../game/county-businesses.ts). A possible communal destination is an authored pad beside East Allotments **(1583, -120)**, reached through the actual county road network. Exact turning and unloading pads need placement review.

The three trees are **new event nursery specimens in movable root boxes**, already lifted by the workers. Do not uproot baseline scenery, mutate terrain, accelerate growth or imply a farming simulator. A carried-tree mesh is attached to an event flatbed with bounded load state; no freeform crane or rope physics is assumed.

Kian discovers a tree apparently driving past the orchard gate, followed by an argument about clearance height. Standard county and rare gates apply. No purchase or personally owned truck is required. Ignoring the invitation does not remove the grove offscreen.

## Chapter one — Take the left one last · 10–13 minutes

Walk the three trees with Marta and Dev. Each has an observable distinguishing feature: a repaired branch brace, an old graft tag, and a crooked training frame. The jointly owned tree carries Dev's maker mark and a different hand on its release tag. These are large, readable clues, not species knowledge tests.

Choose the loading order and orient the three root boxes on authored flatbed pads. This affects branch overhang and which unload becomes easy. Set the load only when helpers are clear. Drive a short trial past two known clearance points at normal careful speed; a poor line damages the branch brace and changes later appearance without instantly killing a tree.

Marta asks Kian to keep the truck loaded until the buyer returns. Dev objects when he sees all three release tags. The player can halt the disputed third load, leave it on the truck with its objection recorded, or take the paid full-load instruction. No blind dialogue click quietly transfers ownership.

End with the truck safely parked, load condition and orientation saved. The empty root-box pads in the old row are already visible.

## Chapter two — What exactly was sold? · 10–14 minutes

After **6 eligible minutes and departure**, Odile arrives. Her agreement includes all three trees. Dev's agreement covers only his own work and one separately sold specimen. Marta admits she promised more than she could personally release because a lender wanted an immediate payment. The story's wrongdoing is this concealed, coercive sale—not a newly discovered citywide conspiracy.

Lay out three possible destinations on an outdoor plan and let all three people physically inspect them. Moving the root boxes to temporary pads demonstrates what remains at the nursery, what the buyer receives and what can be shared publicly. Dev can consent to a revised arrangement; his consent cannot be bought with a player speech that erases his claim.

Try a short loaded turn and unloading order for the selected destination. Odile can accept fewer trees plus a future nursery order, a public/shared display with credited ownership, or insist on the original delivery. Kian may still choose to assist the disputed full transfer for money, with the objection clearly retained.

There is no mandatory personal buyout. The economic compromises belong to the parties and the written event settlement. A rich player can optionally contribute a disclosed fixed **$80** toward the public display; this changes its repair finish, not access to the best moral ending, and is deducted once with the ordinary affordability check.

## Chapter three — Put down roots · 12–15 minutes

Ready after **6 eligible minutes and departure**. The selected arrangement determines a different load order, real road route and final unloading sequence.

| Outcome key | Completion, payment and cost | Persistent landscape |
| --- | --- | --- |
| `grove_retained` | Return the disputed tree and one negotiated substitute to the nursery; deliver the individually released tree to Odile's inspected pad. Kian receives **$300 total**. Marta accepts a smaller immediate settlement and keeps working. | Two recognizable silhouettes remain, with a deliberate gap and Dev's credit tag. Dev offers one careful-load assistance token; the buyer's single tree is visible at its destination. |
| `shared_roots` | Deliver two consented specimens to a modest public display, retain one at the nursery, and position the ownership/maintenance board agreed by all three. Final settlement awards **$340 gross**. If Kian previously paid the optional $80 contribution, the arc's net cash gain is $260; **do not deduct the contribution again from this payment**. | The paired trees become a recognizable sitting place, with the damaged brace if it was damaged. Marta and Dev alternate a bounded maintenance pose; one small produce gift is available once. |
| `whole_sale` | Deliver the full grove despite Dev's unresolved objection if he has not consented, or under his later explicitly negotiated release if he has. Kian receives **$480 total**. A private arrangement may be lawful within the fiction or knowingly abusive; the saved consent distinguishes them. | Three bare pads remain at the orchard. The grove stands behind a buyer's display fence. Dev's presence, credit and greeting depend on consent; Mara and Kian never receive a generic “everyone happy” line. |

Every ending requires the actual loaded vehicle to reach a valid pad, helpers to clear the load, and each box to be unloaded once. No new ground excavation is animated as if simulated. The final interaction lets Kian stand between the trees in their new arrangement. It is optional, quiet, and brief.

## Damage, interruption and withdrawal

Preparation suspends freely. A loaded trip suspends at a verified roadside pad; persist the actual truck and load orientation. If a pursuit begins, the parties wait at safe places and the transport can resume later. A damaged truck can be exchanged for an event replacement after the player secures the cargo; damage to the trees remains, and a destroyed box is not rematerialized intact.

A lost specimen changes the sale and silhouette. With fewer than two viable trees, offer `partial_grove` settlement with reduced **$180 total** or `load_lost` closure if none remain. Neither repeats the full-sale reward. No offscreen plant death or real-time watering clock exists.

Injury suspends a person's physical work. Confirmed death locks their last explicit consent and property claim; an established estate handoff may return property, but cannot invent new consent to sell it. Permanent withdrawal secures recoverable boxes at the last agreed yard and records `left_at_yard`. Player recovery preserves custody, damage, optional spending and signed arrangements. Visiting the new grove early shows empty pads, not a premature completed display.

## State and production work

Persist `treeIds`, `features`, `rootBoxCondition`, `branchDamage`, `loadOrder`, `loadOrientation`, `custody`, `devConsent`, `saleDisclosure`, `destinationAgreement`, `contributionPaid`, `unloadedIds`, `outcome` and role fates. Tree transfer, contribution, settlement and one-use favor each have a stable receipt. Keep original and delivered trees from ever being materialized simultaneously.

Reuse existing flatbed/working-vehicle meshes, county roads, navigation, damage and rare state. Add three root-box tree variants, bounded load attachment and clearance feedback, safe unloading pads and three aftermath layouts. Budget **four actors including one loader, two vehicles, three tree assemblies plus five small props**. No crane simulation, destructive terrain, horticulture skill or new growing season.

Later VO covers the first objection, Marta's admission, Odile's genuine cost, every consent and each return. Leaves scraping the cab become leaves above a seat; motion and captioned contact make the motif understandable silently.

## Behavioral acceptance examples

1. Every tree remains identifiable by its original feature and actual damage.
2. A signed release, an objection and unknown consent remain distinct after reload.
3. A transferred tree never exists simultaneously in the yard and on the truck.
4. Cargo loss reduces the result without duplicating replacements or payouts.
5. The optional $80 contribution is never required, repeated or charged to an unaffordable balance.
6. The underlying orchard scenery, county transport and other stories remain usable.

These are proposed behavior specifications, not added tests or a claim of visual validation.
