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

The remaining organizer, course and result lines are original authored captions. They do **not** have new recorded performances in this release. The ElevenLabs connector failed during production, including a direct speech-generation attempt with an existing documented stock voice; its browser fallback required sign-in. No usable new take was returned or represented as completed. Adding a future matching take requires its exact asset path in `RACING_RECORDINGS`; unrecorded lines never request nonexistent files or use browser speech synthesis.

## Playback behavior

[racing-voice.ts](../game/racing-voice.ts) supplies one channel with no more than two waiting lines. Gun violence and disqualification interrupt ordinary chatter. Short-lived opportunities expire; a late audio response never restarts a caption the player already read. Each line has a nine-second repeat gap, and countdown repeats do not repeat the spoken instruction.

The five reaction files load only after discovering or entering a meet. The original samples play through a 270 Hz high-pass and 3.9 kHz low-pass CB treatment. The channel shares the game's master limiter and volume controls. Actual voiced reactions duck the vehicle and weather buses. Race chatter silences nearby ambient pedestrian speech and yields immediately to campaign dialogue or recovery. Captions remain available when audio is muted or Web Audio is unavailable; pause and focus loss freeze their clock and preserve an active recording's offset.

The countdown has a short low tone, green has a longer octave lift, and a valid gate has a quieter timing click. These are synthesized by the existing bounded audio engine. Rival engines, tire slip, body impacts, police sounds and the player's radio continue through the ordinary vehicle and city sound systems.

## Script

[street-racing-content.ts](../game/street-racing-content.ts) is the single source for the incident lines, their variants, priority and expiry. Contact, retaliation and rival retirement keep the affected driver's identity. Stable line IDs keep each subtitle attached to the correct take. The queue does not decide hostility, cheating, awards or police response; it presents events committed by the race simulation.
