# The Wrong Car — desktop playtest

## Before the changes

A fresh Chrome session started Denny’s delivery on the title-screen button press. The title also exposed a direct jump to Everybody Eats and a separate city shift. The atlas offered twelve clickable contract rows. The Crown pickup described as Blackglass was parked in the old Saint Electric alley.

## Player-facing checks

| Scenario | Observed result |
| --- | --- |
| Fresh game | New Game puts Mara in the Aster at Harbor Master with $250. The phone rings while she is off duty. She can drive away or approach the handset. |
| Taking the job | Walking to the phone and interacting starts the conversation with Denny. Holding the button used to leave the car cannot answer the phone. |
| Yard delivery | The stopped Aster earns $80. Denny waits at the bench with the paper ticket. Taking it on foot reveals the Grand Palace pickup. |
| Crown collection | The car is in the Blackglass loading court. A patrol responds when Mara takes it. Arrest restores the checkpoint beside the Crown with the first $80 retained. |
| Wrecks | Losing the Aster retries the delivery. A wrecked Crown leaves a recoverable bag outside the car. The recovered bag persists across a checkpoint restore. |
| Debrief | Bringing the car or bag to the yard opens the bench handoff. Opening the satchel with Denny commits the evidence and $450. Tess becomes the next local contact. |
| Pause | The Missions & Objectives tab shows the current contact, revealed objectives and job record. The simulation clock stops in both pause tabs. Keyboard arrows switch tabs. |
| Street work | Curbside contacts issue the twelve repeatable jobs. A driving job accepts the current vehicle or a working car parked beside the contact. Denny’s repeatable repo and freight runs start with his dispatch slip. |
| Continue | A completed intro reloads with $780. The production build also resumed a legacy city courier job and an old Mercer chapter save through the same Continue button. |

[View the pause notebook in the running game](showcase/intro-mission-journal.webp).

## Verification

The desktop Chrome run used a 1920 × 1080 viewport, default gameplay zoom, ordinary interaction input and a virtual controller driving the live game. It traversed approximately 2.17 km, escaped the pursuit, finished at the workbench and continued the saved ending after a reload. The browser reported zero runtime errors.

Screenshot review exposed an empty first frame when opening the atlas. The atlas now draws immediately from the current state when opened.

The automated suite includes an independent fixed-step playthrough using only movement and interaction inputs, plus targeted tests for arrest, disabled vehicles, physical reach, checkpoint rotation, evidence and duplicate payments. Both Harbor Rate outcomes are exercised at their street destinations. The production build and all 168 tests passed.
