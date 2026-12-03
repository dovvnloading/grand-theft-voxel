# High Water gameplay and audio QA

Local Windows build, December 3, 2026. M12 starts when the M11 yard payment is settled. The local review launcher uses its own checkpoint slots. It can start at Mercer’s or restore an individual objective without touching the player's regular campaign.

## Playthrough and recovery

The five missions were played in the visible Codex browser at normal gameplay zoom. The review used keyboard input for driving, walking, entering vehicles and interacting. Separate checkpoint starts let the reviewer repeat a collision, a traffic encounter or a line under the same conditions. The simulation tests also place actors at authored sites to exercise branches directly.

| Mission | Seen in the running game | Additional regression coverage |
| --- | --- | --- |
| M12 · A City Worth Saving | Picked up Kofi, drove past the shutters and reached Civic Hall. Walked both sides of the exhibit as Kian and Mara. Restored the model checkpoint from the pause menu. | A settled M11 save opens the chapter. The exhibition requires a clean arrival. A disabled passenger car leaves a viable recovery checkpoint. |
| M13 · The Better View | Checked the coat with Cress, visited the dinner table and bond schedule, took the offer and left in the arrival car. Restored during dinner. | The valet retains the original vehicle. The Red Book persists through dinner. The Crown Hill garage, waybills, relief car and both M11 payment histories have regression coverage. |
| M14 · Dead Air | Intercepted the sedan, got out for the equipment, picked up Ada, crossed the roadblock, cleared the police search and delivered her to Reva. Restored during the pursuit. | Both inspection approaches, a low-speed touch, a forceful collision, a sustained box-in, witnessed and unwitnessed officer deaths, and the state of the inspection vehicle on reload. |
| M15 · Carbon Copy | Answered the dispatch phone, inspected the signed receipt, drove the period pool car home and took the carbon in the present. Restored at the signature. | The receipt is already signed on recovery. Taking E2 twice yields one evidence entry. The present-day car survives the memory. |
| M16 · Paid in Full | Picked up Inez at the quay, drove the repaired waterfront, parked at payroll, reached the admission and challenged her. Restored at the response and walked out on the alternate pass. Both reached the chapter conclusion. | Challenging Inez and leaving quietly each write the correct persistent outcome. Reload retains the admission and evidence. |

One curbside pickup failed during play. At an angled stop, Inez’s waiting collider stayed in the navigation cache after she started walking to the passenger door. The cache now changes when boarding begins or ends. The visible pickup and delivery passed after the fix. The regression recreates the same curb, vehicle heading and pre-populated collision cache.

The final street rehearsal also caught a mismatch between the map pin and its text. Near the two M14 inspection approaches, the HUD could name the inspector while pointing to the sedan. M14 and the two M16 responses now derive the pin and the label from the same site. The visible recheck changed the label on crossing the street, started the sedan pursuit from the alternate approach and displayed “Paid in Full · Complete” after leaving the wage office. All four approaches have regression assertions.

## In-game voice and environment

These readings came from the running sound graph at its default mix. Median RMS levels below are in dBFS over voiced frames. The recordings include the post-limiter game output. The engine column applies when the player was driving. Street audio includes the environmental sounds active at the location.

| Mission and scene | Voice | Engine | Street |
| --- | ---: | ---: | ---: |
| M12 · Kofi at Mercer’s, engine running | −19.7 | −35.4 | −48.5 |
| M13 · Cress and Mara at the coat stand | −21.1 | — | −45.9 |
| M14 · Ada after the escape, car moving | −22.3 | −37.7 | −45.6 |
| M15 · Mara and June at the return from the commute | −19.8 | −33.9 | −46.6 |
| M16 · Inez and Mara at payroll | −19.8 | — | −42.1 |

Speech recognition on the five mixed recordings recovered Kofi’s full question, the coat exchange, Ada’s lead to June, Mara’s admission and Inez’s answer. The M14 transcription joined Reva’s name to the following word. A second transcription recovered “I signed it. I took the money” in the M15 mix and omitted June’s short “Good.” That word was present in the source take. This is instrumented intelligibility evidence. Speaker hardware, listening rooms and individual hearing can change the result.

The recorded performances use native ElevenLabs direction tags. Captions contain the spoken words. The packaged dialogue has ordered caption boundaries for each speaker change. Every dialogue and Foley asset in the build matches its mastered source file byte for byte.

## Local build and regression checks

In a separate loopback production preview, the ordinary Continue button loaded a settled M11 save and offered “Give Kofi a lift.” Using the pickup advanced the HUD to “Take Canal Street,” displayed Kofi’s matching caption and loaded the 37,974-byte mastered voice asset. The production console reported no errors during this handoff.

The production build completed TypeScript checking, generated the Vite assets and packaged the corresponding source. Vite reported its size advisory for the shared engine and game bundles. The combined High Water, M11, campaign-save and storage run passed 51 tests, with zero failed or skipped.

```sh
npm run build
node --import tsx --test tests/high-water.test.ts tests/retaliation-rate.test.ts tests/campaign-save.test.ts tests/storage.test.ts
```

[Mission flow](high-water-m12-m16.md) · [Voice cast and recording record](high-water-performances.md)
