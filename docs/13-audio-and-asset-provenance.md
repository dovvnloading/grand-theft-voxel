# 13 — First playable: audio and content provenance

**LOW WATER | Engine pass 01 | Implementation record**

This document records the source of the first playable's narrative and sound. It does not certify title clearance, distribution rights, a final soundtrack, or a release-ready mix.

## Narrative source

`game/content.ts` implements **P00 — The Wrong Car** from the existing v0.3 design bible, chiefly [05 — Campaign and mission design](05-campaign-and-missions.md), [09 — Cinematic campaign treatment](09-cinematic-campaign-treatment.md), and [03 — Characters](03-characters.md). Its mission IDs and knowledge boundaries are intentional:

- Mara starts with an ordinary repossession delivery at Rook & Venn, in Breakwater.
- Denny assigns a Crown fleet sedan in Blackglass; the cancellation arrives after the taking.
- Denny knows that the ticket was canceled. He does not yet understand why the sedan matters.
- The garage reveal identifies Edwin Lark's satchel, the Red Book **E1**, and an unidentified woman's callback cassette.
- P00 does not identify that woman as Ada, establish Lark's death to Mara, or explain the ledger's conspiracy. Those discoveries remain later campaign material.
- The optional repeatable recovery contract is a sandbox activity after P00, not an implementation of M01 or a new canonical story branch.

The cancellation pager message and callback-cassette line follow the repository's treatment. The other runtime banter, objective wording, checkpoint summaries, and Blue Hour station text were written for this implementation. P00 uses ten mastered ElevenLabs Dialogue recordings. The cancellation pager appears in writing. [Cast, stable voice IDs and recording details](23-character-voice-cast.md)

The `CHECKPOINT_LOG` export gives the interface a spoiler-safe recap for each restored story stage. The `EVENT_DIALOGUE` export contains short optional reactive lines. The interface should avoid replaying the full opening conversation every time a checkpoint is restored.

## Procedural sound source

All sound in `game/audio.ts` is generated locally with the browser's Web Audio API. The implementation contains no downloaded audio, sampled recordings, external media URLs, commercial music, voice clones, or third-party sound library.

| Layer | How it is made | Runtime behavior |
| --- | --- | --- |
| Engine | Triangle and sawtooth oscillators through a low-pass filter, plus filtered noise | Pitch and brightness follow vehicle speed and throttle; entry and exit fade the layer |
| Wet road and tire slip | Filtered deterministic noise | Road level follows speed; the handbrake adds a narrow-band skid texture |
| Rain | Two filtered noise layers with modest stereo separation | Continuous low-level bed, independent of vehicle movement |
| Harbor | Two low sine tones with a decaying envelope | Occasional distant horn during clear conditions |
| Pursuit | Two smoothly modulated sine tones | Alert and pursuit are audible; searching becomes much quieter; clear/cooldown fade to silence |
| Pager and interaction | Brief enveloped oscillator tones | Distinct, bounded feedback; repeated events are rate limited |
| Collision and repair | Short noise bursts and low oscillator transients | Rate limits prevent pileups from producing uncontrolled peaks |
| M03 foot actions | Filtered footstep/cloth noise, a short low impact transient and detuned alert tones | Walking, sprinting and sneak have different step cadence/level; swings, contact, dodges and guard alarms have separate cues |
| Blue Hour music bed | Original generated four-part harmonic cycle, bass, synthesized kick, noise percussion, and sparse upper notes | Restrained 82 BPM pulse with a small additional layer during pursuit |
| Rewards and completion | Original short note sequences and a sustained closing chord | Positive feedback without licensed stingers |

The music is a small procedural demo composition, not a recording of a complete radio station or a commissioned soundtrack. Station captions are fictional original text; they are not spoken over the audio. The sound palette takes broad direction from the game's existing noir/industrial/trip-hop brief without reproducing a particular recording or artist.

## Audio lifecycle and limits

Sound starts only after the interface calls `AudioEngine.start()` from a user gesture. Unsupported or unavailable audio devices do not stop gameplay. The engine exposes separate master and music levels, an enabled flag, a paused flag, and terminal cleanup.

Continuous oscillators and noise sources are allocated once. Music is scheduled with a short lookahead from the game update; a stalled frame does not create a backlog of overdue notes. Short voices are capped, their envelopes finish before disconnection, and `dispose()` stops both current and scheduled sources. Parameters use smooth gain and frequency changes. The output passes through a dynamics compressor, although this is not a substitute for device-specific loudness and accessibility review.

This is stereo presentation with approximate panning, not a measured 3D acoustic simulation. It has no recorded dialogue, dedicated room reverberation, interior occlusion, tire-surface material table, five-station library, or production radio scheduler. The main mix should be auditioned with headphones, speakers, and quiet playback before any release claim.

## Asset and licensing boundaries

This audio/content pass imports no raster images, fonts, music, recordings, character likenesses, or franchise assets. The implementation does not change the repository's existing `LICENSE` file. Source dependencies retain their own licenses and must be included in a release dependency/notice review; this document does not assert that a code license clears the working title or future contributed art and music.

The original project's full-game scope and proposed art/audio targets remain design targets. Runtime behavior and verified test results take precedence over an unimplemented target in the design bible.

## README showcase

The [harbor cover](showcase/rising-tides-syndicate.webp) is promotional artwork created with the built-in OpenAI image generator. The final edit used the following prompt.

> Add the exact title “RISING TIDES: SYNDICATE” to this wide voxel harbor illustration for the game README. Set “RISING TIDES:” in large condensed ivory capitals and “SYNDICATE” below in amber, with a subtle worn print texture. Place the two lines over the dark water at upper left. Keep the car, cranes, rain, framing and wide aspect ratio. Add no other words or logos.

The [street](showcase/street-traffic.jpg), [atlas](showcase/atlas.jpg) and [Mercer Diner](showcase/mercer-briefing.jpg) images are captures of v0.4.0 running in Chrome. The small [object icons](showcase/icons) and [district postcards](showcase/districts) are original pixel illustrations drawn for the README.
