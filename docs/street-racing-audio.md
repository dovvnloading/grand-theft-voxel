# After Hours · racing dialogue and sound

The racing feature adds an authored organizer and three rival identities. Dialogue follows a specific racing incident; it is never a random stream of abuse. Sal lays out the rules, Switch respects a clean pass, Dime values getting home alive, and Fuse responds to sustained provocation. Threats are separate from the simulation's account of what actually happened: position, purse, penalties and bans remain visible in the race interface.

## Delivered recordings

Five already-shipped street performances are reused intact through a cabin CB filter. They are existing stock-voice performances in new supporting roles, not newly recorded racing dialogue. None of the reused words names an unrelated pedestrian, their belongings or a campaign character. The original scripts remain unchanged. The racing captions reproduce the original recorded text exactly.

| Racing role / incident | Recorded words | Existing file under `public/audio/pedestrians/` | Original performer |
| --- | --- | --- | --- |
| Switch / contact | Shit. Hear that crack? | `reactions/eggs/bump.ogg` | Ruthie Jo |
| Dime / contact | Give me some fucking room, darling. | `reactions/cab/warning.ogg` | Freddy Quicksilver |
| Fuse / warning | One more. See how far your ass bounces. | `reactions/carpet/warning.ogg` | Rob · Tough & Calloused |
| Dime / gun violence | Please. I have a kid asleep at home. | `reactions/cab/aim.ogg` | Freddy Quicksilver |
| Fuse / gun violence | Yeah. A gun changes the conversation. | `reactions/carpet/aim.ogg` | Rob · Tough & Calloused |

The source casting IDs and original dialogue are in [pedestrian-dialogue.json](../game/pedestrian-dialogue.json), [pedestrian-encounters.json](../game/pedestrian-encounters.json), and the [pedestrian recording notes](33-pedestrian-encounters-plan.md). No extra binary copies are required. The contact lines are for actual car-to-car impacts, not routine passing or a player's mere proximity.

The script contains 34 line variants across 23 incident keys: five reused recordings and 29 original caption-only lines. The remaining organizer, course and result lines do **not** have new recorded performances in this release. The ElevenLabs connector failed during production. A direct `creative_generate_speech` request during the December 4, 2026 quality review used the documented Rob stock voice (`2ajXGJNYBR0iNHpS4VZb`), `eleven_v4`, and one take of Fuse’s authored retaliation line. It returned MCP `-32603: Internal error`, with no generation ID, flow ID, playback URL or audio. The earlier browser fallback required sign-in; the quality review did not retry browser login or seek credentials. No usable new take is represented as completed. Adding a future matching take requires its exact asset path in `RACING_RECORDINGS`; unrecorded lines never request nonexistent files or use browser speech synthesis.

## Playback behavior

[racing-voice.ts](../game/racing-voice.ts) supplies one channel with no more than two waiting lines. Gun violence and disqualification interrupt ordinary chatter. Countdown, green and result transitions discard obsolete chatter; a settlement retains the violence or retirement reply that explains it. Short-lived opportunities expire; a late audio response never restarts a caption the player already read. Each line has a nine-second repeat gap, reset when starting or recovering a session. Countdown repeats do not repeat the spoken instruction.

The five reaction files load only after discovering or entering a meet. The original samples play through a 270 Hz high-pass (Q 0.6) and 3.9 kHz low-pass (Q 0.7) CB treatment. Per-take gain trims correct their original loudness differences without modifying the source recordings. The channel shares the game's master limiter and volume controls. Actual voiced reactions duck the vehicle and weather buses. It acquires the shared subtitle channel immediately before a line starts, silences pending pedestrian recordings, and yields immediately to campaign dialogue or recovery.

Captions remain available when audio is muted, initialization fails, or a source cannot start. Fast takes retain enough subtitle reading time. Pause and focus loss freeze the caption clock and preserve the recording offset; re-enabling audio resumes an unfinished take at the current offset. A naturally ended take does not replay its tail. Partially constructed audio nodes are disconnected on failure and terminal disposal releases the active source immediately.

### Voice level measurements

Manual FFmpeg EBU R128 measurements used the same CB filter frequencies and Q values. The gain target is approximately −22 LUFS before the shared master limiter; the quietest original take needed 10.5 dB of gain. These measurements describe the files and filter, not a completed live listening acceptance pass.

| Recording | Duration | Filtered original | Applied trim | Estimated trimmed true peak |
| --- | ---: | ---: | ---: | ---: |
| Switch contact | 2.36 s | −25.8 LUFS | +3.8 dB | −5.9 dBFS |
| Dime contact | 2.59 s | −32.5 LUFS | +10.5 dB | −4.2 dBFS |
| Fuse warning | 3.40 s | −19.2 LUFS | −2.8 dB | −7.5 dBFS |
| Dime violence | 3.48 s | −21.9 LUFS | −0.1 dB | −2.8 dBFS |
| Fuse gun violence | 3.56 s | −23.0 LUFS | +1.0 dB | −3.5 dBFS |

The countdown has a short low tone, green has a longer octave lift, and a valid gate has a quieter timing click. These are synthesized by the existing bounded audio engine. Rival engines, tire slip, body impacts, police sounds and the player's radio continue through the ordinary vehicle and city sound systems.

## Script

[street-racing-content.ts](../game/street-racing-content.ts) is the single source for the incident lines, their variants, priority and expiry. Contact, retaliation and rival retirement keep the affected driver's identity. Gun-specific speech requires a gun incident; other violence has a neutral organizer reply. Destroyed cars are called out by Sal instead of receiving a driver's self-retirement line, and taking a crew car has its own theft response. Player retirement, losses and the clean-driving bonus use the organizer so an absent rival cannot speak. Stable line IDs keep each subtitle attached to the correct take. The queue does not decide hostility, cheating, awards or police response; it presents events committed by the race simulation.

## Verification performed

TypeScript and the 17 existing audio, opening-voice and pedestrian-voice regression cases passed. Manual playback probes exercised countdown replacing queued contact, results clearing old chatter while retaining a violence response, the same-frame campaign handoff, pause and mute resume offsets, natural completion without tail replay, late-decoded recordings, source-start failure cleanup, and session repeat-history reset. The five asset paths exist and all five captions match their original source scripts verbatim. No test cases, permanent QA tools or CI changes were added.
