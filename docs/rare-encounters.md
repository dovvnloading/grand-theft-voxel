# Rare encounters and permanent protagonists

The rare-encounter director is separate from the original ten Night Work jobs. The county pass still uses the original opening story and Night Work requirements. Existing campaign, county and Night Work saves remain additive version-1 saves.

## Playing

Press **T** or the character button to switch between Mara and Kian in free roam. **Tab remains the map shortcut.** The protagonists retain separate positions, health and vehicle attachments. Their money, story unlocks and equipment belong to the same single-player campaign.

An active encounter is exclusive to its protagonist. The switch button explains the lock. Finish the current visit, or use **Pause → Leave activity → End this encounter**. A multi-visit story releases the lock between visits. Leaving or recovering cannot undo injuries, a committed duel signal, spent money or a paid outcome.

The miniature-building encounter has an explicit safe stopping point: **Keep the model for later** shelves its exact progress for Mara. The activity releases its lock while shelved and resumes only when Mara accepts it again.

Walk up to a discovered scene and use the ordinary interaction key (**E** / controller **Y**). Driving, walking, braking, horns, combat and vehicle entry use their normal controls. Kian’s forklift uses **Q** for its bounded pallet action, and his reversing lesson uses the command input to signal. Bell interactions have matching captions and visual pulses. The notebook shows only discoveries belonging to the current character.

The director counts eligible, peaceful free-roam time. New opportunities have a saved 20–35 minute quiet interval and require proximity to their location. Switching, reloading or crossing a boundary does not reroll a chosen opportunity. Once a story promises another visit, returning after time away makes it available without a second random draw. Passing an invitation does not cause an offscreen casualty.

## Implemented encounter roster

| Mara · Vesper Bay | Principal interaction |
| --- | --- |
| After Hours | Align real headlights with a barber’s chair and maintain useful light. |
| Nobody’s Backing Up | Move the actual vehicles into usable bays; retain their condition. |
| Small Part | Perform driving takes and return for the resulting screening. |
| Still Listening | Recognize an actually damaged, relinquished car from Mara’s history. |
| Three Feet of Road | Clear and protect the ambulance approach to an injured worker. |
| The Sleeping Car | Identify a deceased occupant and make a report. |
| The Other End | Return for a finite wrong-number friendship across several calls. |
| Hold My Place | Keep a place in a queue that physically advances, or accept another deal. |
| Honest Appraisal | Inspect three readable vehicle clues before giving an appraisal. |
| Release Fee | Deliver a paid-up car and decide how to handle its owner. |
| Borrowed Time | Accept, lend and recover or relinquish a particular estate. |
| A City That Fits in a Boot | Observe a working frontage and choose physical miniature components. |
| Curbside Cuisine | Recognize a bonnet grill, help the cook or deal with spoiled supper. |

| Kian · Bellwether County | Principal interaction |
| --- | --- |
| Harvest King | A bounded produce game with throwing, dodging and a contested crown. |
| Quiet Work | Operate the forklift, knowingly assist a burglary or obstruct the van. |
| Reverse Gear | Guide an adult learner into a bay or demonstrate the reverse. |
| Still Running | Shut down a saw, protect the scene and remain with the witness. |
| Last Lot | Demonstrate the actual auction vehicle and influence the final sale. |
| Uninvited Guest | Use the feed vehicle’s horn and positioning to lead a ram home. |
| Off the Clock | Meet an identified, surviving Crown guard away from work. |
| The Very Long Lunch | Make time for an ordinary acquaintance and an unhurried conversation. |
| Wrong Uniform | Distinguish a thief, an uninformed day hire and the real depot keeper. |
| Bell in Reeds | Discover, compose and hear a stored three-bell phrase. |
| A Proper Witness | Refuse, interrupt or explicitly commit a duel with real consequences. |
| Orbit Zero | Join a ground-based space-club exercise and its later county expedition. |

## Implementation boundaries

`game/rare-types.ts` defines the persisted state and renderer contracts. `game/rare-mara.ts` and `game/rare-county.ts` contain the authored locations; their `game/core/` counterparts implement the distinct interactions and outcomes. `game/core/rare-events.ts` owns discovery, owner checks, episode transitions, reward receipts and the activity lock. `game/core/rare-save.ts` validates loaded encounter state, cast, transport and protagonist ownership.

Encounter actors and vehicles are real simulation entities. The renderer consumes state and creates presentation; it never awards money or advances a choice. Actor identities use a dedicated namespace so another Night Work scene cannot erase the cast. Follow-ups retain episode memory and authored vehicle identities. A separate history records vehicle damage attributed to the controlled protagonist, so Still Listening cannot invent an incident or use Kian’s history.

The renderer has authored voxel props for the 25 scenes, bounded scene distance, disposal for removed geometry, and reduced-motion handling. The UI keeps the current objective and local action labels in the existing HUD, with owner-specific discoveries in the journal.

## Release verification · 0.6.0

The integrated production build, TypeScript compilation and source packaging passed. The existing full simulation suite completed with 580 of 587 tests passing. All seven remaining failures were reproduced on the unchanged starting commit `608c14f`: Courtesy Call capture/retry, Red Tag, White Glove, P00 walking, diagonal movement, patrol recovery and witnessed-shot reporting. Five save/capture regressions introduced during implementation were corrected; eight existing focused checkpoint and legacy-save cases passed afterward.

Manual simulation rehearsals covered useful headlight positioning, the ambulance approach and patient transfer, committed duel shots, the estate gift/loan/return/sale, model suspension and resumption across character switches, all three bell visits with mid-composition and mid-playback saves, and all three Orbit visits with actual crew boarding and pathfinding. Post-merge rehearsals also covered Kian's crime interaction and mutual exclusion between street incidents, rare activities and character switching. Long-distance travel and appointment waits were repositioned or advanced during these rehearsals; they were not complete route-driving reviews.

Visual gameplay signoff remains outstanding: the available visible browser could not create a WebGL2 context even for the previously published build. No headless substitute was used. No tests, assertions, audit scripts, dependencies or workflow triggers were added for this release.
