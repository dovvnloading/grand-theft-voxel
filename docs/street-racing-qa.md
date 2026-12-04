# After Hours · release hardening QA

Review date: December 4, 2026.

**Status: release hardening, with acceptance gates still open.** The build, existing regressions and manual investigations below provide evidence for the implemented systems. They do not establish AAA quality, responsive live gameplay, GPU performance or a completed voice production pass.

## Build and regression evidence

The production build passed. Across the hardening pass, **160 distinct pre-existing test cases** passed; repeat runs are not counted as additional coverage.

| Existing suite | Cases |
| --- | ---: |
| `combat.test.ts` | 17 |
| `dual-arsenal.test.ts` | 3 |
| `violence-integration.test.ts` | 19 |
| `arsenal-integration.test.ts` | 22 |
| `audio.test.ts` | 11 |
| `city-audio.test.ts` | 10 |
| `city-life.test.ts` | 20 |
| `climate.test.ts` | 4 |
| `render-climate.test.ts` | 3 |
| `storage.test.ts` | 5 |
| `vehicle-save.test.ts` | 12 |
| `vehicle-damage-save.test.ts` | 5 |
| `input.test.ts` | 22 |
| `opening-voice.test.ts` | 3 |
| `pedestrian-voices.test.ts` | 3 |
| `vehicle-traffic.test.ts` | 1 |
| **Distinct total** | **160** |

An initial combined run finished **124/126**. Both failures reproduced on the unchanged `db4bc5e` baseline:

- **First witnessed shot after a collision:** the firearm trace raised a pursuit before recording its incident. The subsequent damage and noise callbacks then coalesced against the earlier collision, losing the shot from the incident history. Recording the first report when that trace starts the pursuit retains the collision plus exactly one shot; damage, noise and additional pellets do not count it again.
- **Combat snapshot key list:** the existing assertion omitted `owned`, introduced by Brass & Iron. Its expected keys were corrected. Ownership, ammunition and equipment already round-tripped correctly, transient state reset, and the live inventory did not mutate the checkpoint.

The affected combat, arsenal, audio, climate and city rerun passed **86/86**. After the final traffic correction was frozen, the production build passed again and the existing traffic/city-life rerun passed **21/21**. These repeat cases are included in the 160 distinct total above. No new test cases, permanent QA programs or CI jobs were added. These are regression gates, not a claim of exhaustive race coverage.

Existing commands for reproducing the build and listed suites:

```sh
npm run build
node --import tsx --test \
  tests/combat.test.ts tests/dual-arsenal.test.ts \
  tests/violence-integration.test.ts tests/arsenal-integration.test.ts \
  tests/audio.test.ts tests/city-audio.test.ts tests/city-life.test.ts \
  tests/climate.test.ts tests/render-climate.test.ts tests/storage.test.ts \
  tests/vehicle-save.test.ts tests/vehicle-damage-save.test.ts tests/input.test.ts \
  tests/opening-voice.test.ts tests/pedestrian-voices.test.ts tests/vehicle-traffic.test.ts
```

## Manual system investigations

These were manual simulation and playback probes, using the existing implementation. They are not newly installed automated checks.

| Area | Behavior examined and corrections made |
| --- | --- |
| Course and timing | Ordered directional gates, skipped/reversed gates, penalty-adjusted placing and settlement order. Position alone cannot replace the required gate sequence. |
| Money and recovery | Entry commitment, blocked entry without charge, one settlement, clean bonus, paid-entry reload forfeiture and preservation of cash/receipts through recovery. |
| Provocation | Attributed player contact, warning and retaliation escalation, weapon violence, pre-entry disruption/theft, police consequences and bans that cannot be shortened by a later lesser incident. |
| Physical aftermath | Safety near a player on foot, acquired rival-car retention, released-crew cleanup, and wreck/fire lifecycle. |
| Weapon context | Missed swings and the act of throwing are distinguished from gunfire; actual hits and detonations retain consequences. Gun-specific dialogue requires the corresponding source. |
| Speaker identity | Clean-pass replies require a living participating driver. Destroyed rivals receive organizer callouts; theft, retirement and settlement use context-appropriate lines. |
| Audio lifecycle | Queue capacity and expiry; countdown/result replacement; critical-response priority; campaign handoff; pause and mute offsets; natural completion; late decoding; source/initialization failures; disposal and session repeat-history reset. |

### Six-seed driving matrix before the final traffic correction

These controller rehearsals used the actual `stepGame` pipeline, ordinary traffic and vehicle physics, with manual reverse interventions where noted. They document the findings that led to the final traffic correction, rather than acceptance results for that correction. They are not a substitute for a player controlling the game in a responsive browser. Crew finish times below are in **Switch / Dime / Fuse** order unless named individually. Health is the entered car's remaining condition.

| Seed | Course / entered car | Entered-player result | Rival outcome at observation |
| --- | --- | --- | --- |
| 7 | Last Ferry / Pebble Mini | Clean 2nd, 51.52 s, $75 returned, 92.29 health | Switch 45.87 s; Fuse 56.87 s; Dime still at 4/5 gates when the 14 s result window ended, with no false timed finish. |
| 42 | Last Ferry / Vandal GT | Clean 3rd, 41.67 s, $30 returned, 100 health | All finished: 33.72 / 43.08 / 37.97 s. |
| 1998 | Shift Change / Union Panel | Original controller stalled before the first gate. After one 1.5 s manual reverse intervention: clean 4th, 85.87 s, $25 returned, 100 health. | All finished: 58.23 / 61.80 / 66.48 s. |
| 1 | Shift Change / Crown Regent | Controller initially stalled before the first gate. Follow-up with backing reached 3/5 gates, then retired at 123.03 s, 97.25 health. | Switch finished in 47.60 s; Dime and Fuse retired at 3/5 gates. **Real gridlock found; corrected full-race results below.** |
| 73 | Afterimage / Aster Hatch | Clean 3rd, 76.47 s, $80 returned, 100 health | All finished: 68.15 / 72.47 / 78.67 s. |
| 1848 | Afterimage / Vandal Circuit | Clean 4th, 68.95 s, $40 returned, 100 health | All finished: 61.38 / 62.75 / 66.38 s. |

Each run produced one settlement receipt; settled results remained unchanged during the 14 s continuation. A retirement receipt is not a prize payment.

An intermediate repair replay of the actual captured seed 1 jam cleared through `stepGame`: Dime finished at **73.30 s**, 9.77 s after the snapshot, and Fuse at **81.15 s**, 17.62 s after the snapshot. Switch's earlier 47.60 s finish remained unchanged. Recovery added no damage: Dime retained 100 health and Fuse retained 94.605. Review then tightened signed retreat stopping distance, braking room, lateral drift rejection and continuous merge checks before the final replays below.

### Final traffic correction and full-race acceptance

The final source passed the exact failing seed and a previously successful control seed from normal race entry. All merge, retaliation and reverse-braking refinements were present before these runs, and no source changes followed them.

| Seed / course / entered car | Player finish | Switch | Dime | Fuse |
| --- | ---: | ---: | ---: | ---: |
| 1 / Shift Change / Crown Regent | 3rd, 76.3833 s | 46.7000 s | 81.7500 s | 68.5667 s |
| 42 / Last Ferry / Vandal GT | 3rd, 49.6833 s | 32.9500 s | 36.0833 s | 54.1167 s |

In both runs, all four cars passed all five mandatory gates, recorded physical finishes and retained **100% condition**. The helper player needed **zero manual corrections**. There were no penalties, police interruptions or retirements. Exactly one `race_pay_1` settlement was created, results and cash remained unchanged through 14.0167 seconds of post-result simulation, and the active race cleared normally. Shift Change returned $50 including its $25 clean bonus; Last Ferry returned $30 including its $15 clean bonus. With a $1,000 starting balance, the respective ending balances were $925 and $955 after entry fees.

Seed 1 used one automatic Dime recovery. The control used two automatic Fuse recoveries and one Dime recovery after Dime had already finished. These used ordinary driving controls, collision clearance and vehicle physics. The final controller preserves its approach lane until the bend, senses from the actual car, maintains swept clearance throughout passing and merging, and applies emergency braking. It can select a shorter validated retreat from a stationary vehicle or junction conflict and stops for signed remaining distance, braking room, lateral drift, obstruction or timeout. Recovery is bounded, and the nearby on-foot player stop takes priority. An intended retaliation attempt clears ordinary passing state while retaining unrelated-vehicle and pedestrian sensing.

**The identified seed 1 rival-gridlock gate is closed.** These focused simulation results do not replace the live gameplay, visual and audio acceptance gates below.

## Rendering and live-browser limits

Scene geometry work reduced the counted meet meshes from **80 to 29**, and active-race meshes from **134 to 65**. Those are geometry counts. They do not measure GPU frame time, draw calls or performance on a player's device.

The managed preview relay was unavailable. The cloud browser could not initialize WebGL 2 on the public game. The extension browser did render the actual nighttime city at normal gameplay zoom, but observed cadence was approximately **one frame per second**, with **16–31 seconds of dropped simulation time** reported during the attempted review. The page reported `visibilityState: "visible"` and `hidden: false`; background-tab throttling is not an established explanation. The cause of this environment/performance constraint remains unproven. A rendered city frame does not establish that racing is responsive or that its UI and sound work correctly in motion.

**Live race, responsiveness, visual acceptance during driving and live listening remain incomplete.** These browser observations are verification limits; no GPU-performance or live-play acceptance result is inferred from them.

## Voice production and playback evidence

The script has **34 variants across 23 incident keys**. Five existing stock-voice performances are reused intact; **29 authored variants remain caption-only**. All five source files exist, decode as 48 kHz mono audio, and match their racing captions verbatim.

Manual EBU R128 measurements found a 13.3 LU spread after the CB filters. Per-take runtime trims now target approximately **−22 LUFS** before the shared master limiter, with estimated trimmed true peaks at or below **−2.8 dBFS**. Source files were not modified. Playback probes and the existing voice regressions passed; a controlled live listening pass is still required.

A direct ElevenLabs `creative_generate_speech` request using the documented existing Rob stock voice returned **MCP `-32603: Internal error`**, without a generation ID, flow ID, audio URL or usable take. No new performance is claimed. Browser login, external credentials and authentication workarounds were not used to bypass that failure. See [the audio provenance and measurements](street-racing-audio.md).

## Remaining acceptance gates

1. In a responsive WebGL browser, play discovery → entry → countdown → race → result on all three courses. Review actual player controls, traffic, night-to-dawn behavior, menus, on-foot interruption and hostile outcomes at normal gameplay zoom, including narrow layouts.
2. Establish representative device performance; the constrained browser cadence and mesh counts cannot establish a frame-rate target.
3. Listen to the five working performances with engines, traffic and music, including mute/pause/resume and volume balance. Produce and review the 29 missing authored performances when the voice service is available.

Until these gates are resolved, the correct status is **hardened implementation with the identified simulation defects repaired, and live-play acceptance and VO-production gates still open**.
