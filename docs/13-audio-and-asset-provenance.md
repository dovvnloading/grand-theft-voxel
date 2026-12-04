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

The cancellation pager message and callback-cassette line follow the repository's treatment. The other runtime banter, objective wording, checkpoint summaries, and Blue Hour station text were written for this implementation. P00 plays ten locally mastered ElevenLabs Dialogue recordings across the main route and three reactive scenes. The cancellation pager is written. [Opening cast and recording provenance](23-character-voice-cast.md)

The `CHECKPOINT_LOG` export gives the interface a spoiler-safe recap for each restored story stage. The `EVENT_DIALOGUE` export contains short optional reactive lines. The interface should avoid replaying the full opening conversation every time a checkpoint is restored.

## Procedural sound sources

The layers below are local Web Audio synthesis. Each one now stands in for a packaged recording and plays only while that file is missing or still loading; the music bed and mission chord have no recording. The game also plays packaged radio recordings and a separate bank of weapon samples.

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
| Rewards and completion | Bill count, handoff sounds, and a theme cue on selected completions | Feedback for payment and a musical ending for earned milestones |

The music is a small procedural demo composition, not a recording of a complete radio station or a commissioned soundtrack. Station captions are fictional original text; they are not spoken over the audio. The sound palette takes broad direction from the game's existing noir/industrial/trip-hop brief without reproducing a particular recording or artist.

## Audio lifecycle and limits

Sound starts only after the interface calls `AudioEngine.start()` from a user gesture. Unsupported or unavailable audio devices do not stop gameplay. The engine exposes separate master and music levels, an enabled flag, a paused flag, and terminal cleanup.

Continuous oscillators and noise sources are allocated once. Music is scheduled with a short lookahead from the game update; a stalled frame does not create a backlog of overdue notes. Short voices are capped, their envelopes finish before disconnection, and `dispose()` stops both current and scheduled sources. Parameters use smooth gain and frequency changes. The output passes through a dynamics compressor, although this is not a substitute for device-specific loudness and accessibility review.

The mix uses stereo panning. Weapon impacts play from the contact point. A nearby building can return one filtered reflection of the firing sound. The five driving stations have their own audio chain and controls.

## Weapon sound sources

The 19 local Opus files in `public/audio/arsenal` come from 48 kHz WAV takes generated with ElevenLabs Sound Effects v3 in Chrome. These cover eight weapons, handling, impacts, detonations and the gravity field. Local mastering trimmed silence and applied short fades, and the automatic and shotgun slots alternate takes. The game decodes the files from its own distribution. [Weapon locker QA](21-arsenal-qa.md)

## City sound sources

The 147 local Opus files in `public/audio/sfx` cover all 83 ElevenLabs Sound Effects briefs in the [audio asset list](18-audio-asset-list.md): the 58 city briefs and a 25-brief coverage pass for two-wheelers, weapon handling, feedback stings, crowd, thunder, the payphone and menus. Each brief was generated once in Chrome with Sound Effects v3 at the default 30% prompt influence, with Looping set on the rows marked Loop. All four takes of every batch are kept under the ignored `artifacts/audio/raw/elevenlabs/<asset-id>/` tree: 332 files in total. 125 are the 48 kHz WAV export. The other 207 are the 48 kHz MP3 export, used because the page's in-browser WAV conversion kept stalling; the whole coverage pass is MP3. A WAV/MP3 pair of the same take correlates at 0.9995, with its difference about 30 dB below the signal. `scripts/master-city-sfx.py` copies each download there with its hash. It then scores every take and keeps the best one per loop, plus one to four variants per one-shot. Loop scoring looks at seam level, seam jump and level swing; one-shot scoring looks at onset, noise floor and clipping. The script trims and fades the one-shots and closes each loop with an equal-power crossfade. Beds and textures are levelled to a shared loudness reference, and the files are encoded to Opus. Stereo is kept only for the six district beds, the two rain beds and the thunder rolls. Feedback stings and menu clicks keep a single take, so the same event always sounds the same. The selection report is `artifacts/audio/city-sfx-master.json`, and the game reads the generated `game/city-sfx-manifest.ts`.

`game/city-audio.ts` plays them:

- **District beds** crossfade at district edges after a short dwell.
- **Landmark emitters** play from their forecourts. One-shots are spaced, and the loudest due source wins.
- **Weather layers** follow the rain and wind, with a muffled exterior and a windshield bed inside the car.
- **Engine, tyre and rattle loops** follow speed, throttle and damage. Motorcycles and scooters run their own engine loops and use a mount sound in place of the door. The player's horn loops while H or L3 is held, and a disabled car makes its wreck sound where it happens.
- **The patrol siren** sits on the nearest sounding patrol.
- **Traffic passes, a rare horn reaction and drain-grate and rail crossings** come from mapped positions.
- **Footsteps** follow road, kerb, the metal yards and the garden gravel.
- **Gameplay foley** covers doors, handoffs, repairs, first aid, finds, the radio toggle, the M03 alarm and impacts scaled by collision impulse.
- **Weapon handling** covers drawing, holstering and the end of a reload for both arsenals, suppressed shots, throws, bullet hits on people, medkits and armour. The flamethrower and extinguisher streams loop while the trigger is held.
- **Stings** mark an arrest, going down, a failed job and every payment.
- **Street life** adds a burst of crowd panic when pedestrians scatter, recorded thunder in storms and the harbor payphone ring.
- **Menus** click on focus moves, selections and backing out. These clicks bypass the pause mute, so they are heard on the pause screen.

Every recorded layer keeps its procedural stand-in for a missing or failed file. Creative listening, loop-seam approval in play and the release review in the [audio plan](18-radio-and-city-audio-plan.md#downloads-provenance-and-release-boundaries) remain open.

### Street gameplay batch

Chrome Sound Effects v3 generated four variants per brief at 72% prompt influence. Original downloads and hashes are in the local archive. The mastering pass selected 64 Opus files from 39 briefs. Engine, tire and ambience loops were closed with equal-power crossfades and one-shots were trimmed and level matched. The nonverbal voice Foley uses generation history and take numbers for continuity.

The padded contact and the voice reaction play separately at the character, with a brief delay on the voice. Brakes follow actual service-brake deceleration. Foot and tire splashes follow the street renderer's water basin and drainage data. Three engine families blend idle, low load, high load and coast. The existing samples cover the other chassis classes.

| Sound | ElevenLabs generation | Selected takes |
| --- | --- | --- |
| `sfx-foot-puddle` | [History](https://elevenlabs.io/app/sound-effects/history?id=9olOwaUbe2n8wJIAuEjX) | 03, 04, 01 |
| `sfx-car-road-puddle` | [History](https://elevenlabs.io/app/sound-effects/history?id=Dlkls2pUMuDlzK364JEl) | 02, 03 |
| `sfx-foot-contact-heavy` | [History](https://elevenlabs.io/app/sound-effects/history?id=KKLQJiplwafESET26TD4) | 02, 04, 01 |
| `sfx-voice-contact-oh` | [History](https://elevenlabs.io/app/sound-effects/history?id=PyOdiKEHyebU0pn67Sml) | 01, 04, 03 |
| `sfx-voice-contact-pain` | [History](https://elevenlabs.io/app/sound-effects/history?id=Iw9O7yGdp4ifTTbdDXD6) | 04, 01, 02 |
| `sfx-voice-final-breath` | [History](https://elevenlabs.io/app/sound-effects/history?id=1iJXOiAO0Lut8DBGf33x) | 03, 04 |
| `sfx-car-brake-service` | [History](https://elevenlabs.io/app/sound-effects/history?id=BcJDJYVUCp3kBvHmkzpn) | 01, 04 |
| `sfx-car-brake-hard-dry` | [History](https://elevenlabs.io/app/sound-effects/history?id=65jH0O2zar20HnwUuNwb) | 04, 01 |
| `sfx-car-brake-hard-wet` | [History](https://elevenlabs.io/app/sound-effects/history?id=Oac5BJDVDuT8TvhkcnET) | 04, 02 |
| `sfx-car-slip-dry` | [History](https://elevenlabs.io/app/sound-effects/history?id=1bXoEz0jpBXEcBCZBiTB) | 01, 03 |
| `sfx-car-engine-compact-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=62qXLZyuqK3xe2vkvmJr) | 04 |
| `sfx-car-engine-compact-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=6azkdVX5KcJHYFYH0AHN) | 04 |
| `sfx-car-engine-compact-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=37eOdN3izvGcLBfROYKH) | 02 |
| `sfx-car-engine-compact-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=14GnVm8dBgHuZeXC3Ee1) | 03 |
| `sfx-car-engine-fleet-sedan-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=EKzn911JqNICYvS5Iia7) | 02 |
| `sfx-car-engine-fleet-sedan-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=GmVdFduu9AiIVqMUuiY7) | 03 |
| `sfx-car-engine-fleet-sedan-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=1HdhvTRsac97Twy4Kyf3) | 01 |
| `sfx-car-engine-fleet-sedan-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=4HHM72pOY2CmiiD1BJrn) | 02 |
| `sfx-car-engine-delivery-diesel-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=57TBSJ1vlY01kM8QUozI) | 01 |
| `sfx-car-engine-delivery-diesel-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=Jy56GED4XScmqV33zBya) | 04 |
| `sfx-car-engine-delivery-diesel-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=4uibOm8etR0FKZaXmrvG) | 02 |
| `sfx-car-engine-delivery-diesel-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=EIDBSYzieA1kPpCP4NVq) | 03 |
| `sfx-car-roll-dry` | [History](https://elevenlabs.io/app/sound-effects/history?id=UgrrYRerBTUBs17GpOYT) | 03 |
| `sfx-street-walla-small` | [History](https://elevenlabs.io/app/sound-effects/history?id=G125MESXuxjmD2ydcIRu) | 01 |
| `sfx-street-walla-busy` | [History](https://elevenlabs.io/app/sound-effects/history?id=MUtzFfm8L0jZDrD8APqB) | 01 |
| `sfx-traffic-bed-arterial` | [History](https://elevenlabs.io/app/sound-effects/history?id=jtbYX28QW4bbDgy9G2aT) | 03 |
| `sfx-traffic-pass-car-dry` | [History](https://elevenlabs.io/app/sound-effects/history?id=FNYVwwQl6LZxTBuKXtB3) | 03, 01 |
| `sfx-traffic-pass-van` | [History](https://elevenlabs.io/app/sound-effects/history?id=1rcKKiatAdXkJ9HQ4QSZ) | 01, 03 |
| `sfx-traffic-pass-bus` | [History](https://elevenlabs.io/app/sound-effects/history?id=69oSsPARbxGbDmfXtJSX) | 02, 04 |
| `sfx-foot-dry-asphalt` | [History](https://elevenlabs.io/app/sound-effects/history?id=GcTFCaWq7rqevVAJKTqJ) | 01, 02 |
| `sfx-foot-sprint-concrete` | [History](https://elevenlabs.io/app/sound-effects/history?id=G1P3vJDvMUz7fUITg3qu) | 04, 01 |
| `sfx-car-road-curb` | [History](https://elevenlabs.io/app/sound-effects/history?id=1b414J5H39lsK41gWLai) | 03, 02 |
| `sfx-car-door-open` | [History](https://elevenlabs.io/app/sound-effects/history?id=4t3QOSSBCbtprW4vEZBa) | 01, 03 |
| `sfx-car-starter-compact` | [History](https://elevenlabs.io/app/sound-effects/history?id=6eDpzpws5KYlbOyS76r1) | 02, 01 |
| `sfx-car-starter-fleet-sedan` | [History](https://elevenlabs.io/app/sound-effects/history?id=JLj439KEUwuOq8BKYh6V) | 03, 01 |
| `sfx-car-starter-delivery-diesel` | [History](https://elevenlabs.io/app/sound-effects/history?id=XAW5L9PBbJiVey50ZJY3) | 04, 02 |
| `sfx-car-side-scrape` | [History](https://elevenlabs.io/app/sound-effects/history?id=I5BUBTrxVBNSVh2jtVz0) | 02, 01 |
| `sfx-car-slip-sustain-dry` | [History](https://elevenlabs.io/app/sound-effects/history?id=F0kblUwB8otCCPbLR6GX) | 01 |
| `sfx-car-slip-sustain-wet` | [History](https://elevenlabs.io/app/sound-effects/history?id=9TXzJT2fkLVTCbT4fQ6J) | 02 |

### Full street and fleet pass

ElevenLabs Sound Effects v3 in integrated Chrome generated four takes per brief. All 308 downloads were archived under their asset IDs before mastering. The game ships 36 loops and 82 one-shot variants. Close sounds use mono placement. Heavy rain and distant residential traffic preserve stereo. The raw archive records original filenames, hashes and selected take measurements.

| Asset | Generation history or original download ID | Selected takes |
| --- | --- | --- |
| `sfx-car-engine-muscle-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=NzRCUrzQdifEeX19NV6Y) | 04 |
| `sfx-car-engine-muscle-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=bZr0ctijutwW5fLIq968) | 04 |
| `sfx-car-engine-muscle-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=5Y7Elu1ck83NEJragIuQ) | 04 |
| `sfx-car-engine-muscle-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=VTWGFiPBCIuaetICbupo) | 03 |
| `sfx-car-engine-sport-turbo-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=0Q50hretWCNB40VMQjjP) | 02 |
| `sfx-car-engine-sport-turbo-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=5DxDJCw3qaR0yTXlEYgx) | 03 |
| `sfx-car-engine-sport-turbo-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=49Wt13EQfw3IVu5JNc7q) | 03 |
| `sfx-car-engine-sport-turbo-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=4MC2MSkeqEGh2y8Ss2ft) | 01 |
| `sfx-car-engine-utility-petrol-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=7ffGwKAm0sf7QSBhsRZI) | 02 |
| `sfx-car-engine-utility-petrol-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=KSMDRtsBFkzzzqf2LOTT) | 03 |
| `sfx-car-engine-utility-petrol-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=0IaC74q4jxdEKVYQHJ3o) | 01 |
| `sfx-car-engine-utility-petrol-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=4MfQ5ZmnAWlVEwh2NDdq) | 03 |
| `sfx-car-engine-heavy-diesel-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=UwqGpcsggYY1v551dJao) | 02 |
| `sfx-car-engine-heavy-diesel-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=1ObfGAaY0lABShZ05OnT) | 01 |
| `sfx-car-engine-heavy-diesel-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=4MM1XwBrcjqzsePIqRJe) | 04 |
| `sfx-car-engine-heavy-diesel-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=Kemp7aXYN6D1FIjjF3Xi) | 01 |
| `sfx-car-engine-motorcycle-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=WU9N46akVy6xhnlY3YTy) | 01 |
| `sfx-car-engine-motorcycle-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=AyEjQfzqmSXSKaWt4pBG) | 01 |
| `sfx-car-engine-motorcycle-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=0yOXsipyLBOsFygT5omy) | 02 |
| `sfx-car-engine-motorcycle-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=B5MO6HyDtbGq3ytLBIEA) | 04 |
| `sfx-car-engine-scooter-idle` | [History](https://elevenlabs.io/app/sound-effects/history?id=6pBUR99tztJooPupwiBY) | 04 |
| `sfx-car-engine-scooter-pull-low` | [History](https://elevenlabs.io/app/sound-effects/history?id=7hMbEXNifec6pe7JzaBI) | 01 |
| `sfx-car-engine-scooter-pull-high` | [History](https://elevenlabs.io/app/sound-effects/history?id=7ucz6mbKRoQSjZzltt4B) | 03 |
| `sfx-car-engine-scooter-coast` | [History](https://elevenlabs.io/app/sound-effects/history?id=JxFCFTN8dldnbXqGnhJH) | 01 |
| `sfx-car-roll-gravel` | [History](https://elevenlabs.io/app/sound-effects/history?id=3h9F6QAQnCWwdBvvMhij) | 01 |
| `sfx-car-roll-snow` | [History](https://elevenlabs.io/app/sound-effects/history?id=Jw2tmWSZeP5eX4FdOdg5) | 04 |
| `sfx-car-reverse-whine` | [History](https://elevenlabs.io/app/sound-effects/history?id=CEtpKV5HHEOzNkF98V3C) | 04 |
| `sfx-car-cabin-speed` | [History](https://elevenlabs.io/app/sound-effects/history?id=Fue3utv5GsahYpPCFvqJ) | 02 |
| `sfx-car-engine-damaged` | [History](https://elevenlabs.io/app/sound-effects/history?id=FKXubkBTyPTolJopROSa) | 02 |
| `sfx-car-fire` | [History](https://elevenlabs.io/app/sound-effects/history?id=LwogHsELz8mofMJXQOqQ) | 04 |
| `sfx-traffic-emergency-ambulance` | [History](https://elevenlabs.io/app/sound-effects/history?id=NtWmNzyxjQTFlgUYUlvE) | 04 |
| `sfx-traffic-emergency-fire` | [History](https://elevenlabs.io/app/sound-effects/history?id=2VAlCM7HVVDfXH5wsntt) | 01 |
| `sfx-wx-roof-runoff` | [History](https://elevenlabs.io/app/sound-effects/history?id=25FvKaQ4ZmsOCmskdZe6) | 02 |
| `sfx-loc-terrace-wind` | [History](https://elevenlabs.io/app/sound-effects/history?id=52afPF0dlhcTW9DI70Dk) | 01 |
| `sfx-traffic-bed-side-street` | [History](https://elevenlabs.io/app/sound-effects/history?id=8kXQEuk4YXn1dHAQ1T8L) | 03 |
| `sfx-wx-rain-heavy` | [History](https://elevenlabs.io/app/sound-effects/history?id=6P5BsMjona2bI3F0TxST) | 04 |
| `sfx-foot-scuff` | [History](https://elevenlabs.io/app/sound-effects/history?id=3k0q0Su5Xt8zHeytTVQ4) | 02, 03 |
| `sfx-foot-stone-step` | [History](https://elevenlabs.io/app/sound-effects/history?id=KxQaMDSaSXzbiIxOINJW) | 01, 02 |
| `sfx-car-handbrake-lever-pull` | [History](https://elevenlabs.io/app/sound-effects/history?id=6UI7cU5v3vI5JHqhQCe8) | 04, 03 |
| `sfx-car-handbrake-lever-release` | [History](https://elevenlabs.io/app/sound-effects/history?id=6hbAkrihMEluonr206mr) | 02, 03 |
| `sfx-car-cabin-controls-indicator` | [History](https://elevenlabs.io/app/sound-effects/history?id=1iILmLlBj0YcmoCLERPd) | 01, 04 |
| `sfx-car-cabin-controls-buckle` | [History](https://elevenlabs.io/app/sound-effects/history?id=49dOHNYfAiu6WV1rBAx2) | 01, 03 |
| `sfx-car-cabin-controls-switch` | [History](https://elevenlabs.io/app/sound-effects/history?id=VyzrLRyCcgXawc4JqRAC) | 01, 03 |
| `sfx-foot-snow` | [History](https://elevenlabs.io/app/sound-effects/history?id=BPG3NwCuMJ8s9SicwmA3) | 02, 03 |
| `sfx-car-brake-creep` | [History](https://elevenlabs.io/app/sound-effects/history?id=XPh7TEvBudFwHIcTUMsc) | 03, 01 |
| `sfx-car-road-bridge` | [History](https://elevenlabs.io/app/sound-effects/history?id=2CFyTKk08bUfgx3LNoXN) | 01, 02 |
| `sfx-car-shift-up` | [History](https://elevenlabs.io/app/sound-effects/history?id=OJ1Hdbt2H441XmOxbbIx) | 03, 04 |
| `sfx-car-shift-down` | [History](https://elevenlabs.io/app/sound-effects/history?id=UHrhr1M5hj5RNVxU5YUY) | 02, 04 |
| `sfx-car-hit-curbside-bollard` | [History](https://elevenlabs.io/app/sound-effects/history?id=n4x0Q6LZmNv9CTLfjc28) | 03, 04 |
| `sfx-car-hit-curbside-fence` | [History](https://elevenlabs.io/app/sound-effects/history?id=FeBDerDLQKKXJ1KJavSA) | 03, 01 |
| `sfx-car-hit-curbside-crate` | `Wooden_crate_bumper__#1-1796302386603.mp3` | 04, 03 |
| `sfx-car-hit-curbside-bin` | `Hollow_trash_bin_con_#1-1796302406575.mp3` | 03, 04 |
| `sfx-car-road-rail` | `Wheels_across_railwa_#1-1796302431651.mp3` | 04, 02 |
| `sfx-car-glass-break` | [History](https://elevenlabs.io/app/sound-effects/history?id=2283stbIEmXVTpSsFAaq) | 01, 02 |
| `sfx-traffic-horn-heavy` | [History](https://elevenlabs.io/app/sound-effects/history?id=5wa2BhN0jQo7GZ2HIe6m) | 01, 02 |
| `sfx-car-engine-shutdown-petrol` | [History](https://elevenlabs.io/app/sound-effects/history?id=ANNjYl4eSBQxIc0LzVK0) | 03, 02 |
| `sfx-car-engine-shutdown-diesel` | [History](https://elevenlabs.io/app/sound-effects/history?id=HgIBgxz7xJesESQVc4Qa) | 03, 01 |
| `sfx-car-van-door` | [History](https://elevenlabs.io/app/sound-effects/history?id=0JFmvVgIcFw3WbAuhx9L) | 01, 03 |
| `sfx-traffic-horn-double` | [History](https://elevenlabs.io/app/sound-effects/history?id=2NHqNmo5Dq1cz1F9j27K) | 01, 02 |
| `sfx-car-air-brake` | [History](https://elevenlabs.io/app/sound-effects/history?id=JT95kFlOOPxND259kXlS) | 04, 02 |
| `sfx-car-bus-door` | [History](https://elevenlabs.io/app/sound-effects/history?id=BCIMSXvqGW5D5cC7qXxI) | 04, 03 |
| `sfx-street-shop-door` | [History](https://elevenlabs.io/app/sound-effects/history?id=0wizRpzU653NmjtotMZJ) | 04, 02 |
| `sfx-street-crowd-detail-laugh` | [History](https://elevenlabs.io/app/sound-effects/history?id=1Gywq1Gh6OuZWpC7hgVU) | 02, 03 |
| `sfx-street-crowd-detail-walk-by` | [History](https://elevenlabs.io/app/sound-effects/history?id=DWgDzPgTN6Vnpl4BiSZ3) | 02, 03 |
| `sfx-street-loading-door` | [History](https://elevenlabs.io/app/sound-effects/history?id=10n81Gx7nthNP8RJMoRW) | 01, 03 |
| `sfx-loc-court-window` | [History](https://elevenlabs.io/app/sound-effects/history?id=0h8mvHLIblk6wS1iNevq) | 02, 01 |
| `sfx-traffic-pass-bike-motorcycle` | [History](https://elevenlabs.io/app/sound-effects/history?id=8d1mgnD9PBwfMBYrM2po) | 01, 02 |
| `sfx-traffic-pass-bike-scooter` | [History](https://elevenlabs.io/app/sound-effects/history?id=02hHEaMrOGmYDxinPr5N) | 04, 03 |
| `sfx-street-litter-wind` | [History](https://elevenlabs.io/app/sound-effects/history?id=3pTVPMIOCu6lc9vNcCfi) | 03, 04 |
| `sfx-wx-tarp-gust` | [History](https://elevenlabs.io/app/sound-effects/history?id=iQWPsu7Qy2nAepwcYtPh) | 04, 02 |
| `sfx-loc-quay-rope` | [History](https://elevenlabs.io/app/sound-effects/history?id=3fLH9oP5qoH9pvv7thE4) | 01, 02 |
| `sfx-loc-market-work` | [History](https://elevenlabs.io/app/sound-effects/history?id=1Tap9kMtjymzObane2kY) | 02, 04 |
| `sfx-loc-bus-corner` | [History](https://elevenlabs.io/app/sound-effects/history?id=8aShwJkxfRjHTVj2pFo0) | 04, 02 |
| `sfx-loc-theater-queue` | [History](https://elevenlabs.io/app/sound-effects/history?id=IB7rZAiDhEMFbfBuoGIM) | 03, 04 |
| `sfx-loc-quay-gulls` | [History](https://elevenlabs.io/app/sound-effects/history?id=FlF3BRoCvM3S0AagDV7g) | 01, 02 |
| `sfx-traffic-pass-truck` | [History](https://elevenlabs.io/app/sound-effects/history?id=0QtSWxj6y5IICjFWmRUi) | 02, 03 |
| `sfx-loc-rail-yard` | [History](https://elevenlabs.io/app/sound-effects/history?id=BRZH0F6D8fHnCDk7mwcv) | 01, 03 |

### Wet-skid replacements

ElevenLabs Sound Effects v3 in Google Chrome generated the wet-asphalt skid replacements. Game variants 1–3 use takes 04, 02 and 03 from the [generation history](https://elevenlabs.io/app/sound-effects/history?id=H7Iyy3KuBoYKFlhmPcvx). The original clips and the four source WAVs are archived locally. The three game files use mono 48 kHz Opus.

### Vehicle puddle splashes

The car puddle cue uses 8 new takes from [generation 1](https://elevenlabs.io/app/sound-effects/history?id=WcmfWLDPc8ZUQbnsrPrK) and [generation 2](https://elevenlabs.io/app/sound-effects/history?id=CJPdDqnN9egVYNKoxVWi) in ElevenLabs Sound Effects v3. Both used the prompt “Car tires drive through a puddle.” The original files and source WAVs are archived locally. The new one-shots use mono 48 kHz Opus.

## Vehicle fleet geometry

The [vehicle expansion](24-vehicle-expansion.md) adds 172 models to the five original vehicles, for 177 fictional models across 29 procedural body families. Model names, specifications, paint, liveries, and availability rules are authored in `game/vehicle-roster.ts`; `game/render/models.ts` builds their geometry locally from voxel primitives. The fleet imports no vehicle meshes, image textures, manufacturer logos, franchise models, or external runtime assets. Its renderer uses the project's existing Three.js dependency.

The [fleet contact sheet](screenshots/vehicle-fleet.svg) is a deterministic offline orthographic rendering of the generated geometry. It is review artwork derived from the production model code, not a captured gameplay frame or a new external asset source. The development showroom likewise constructs models through the production renderer. This expansion does not introduce new audio recordings, a per-model recorded engine library, or changes to the repository license.

## Asset and licensing boundaries

The [city beauty pass](30-city-beauty-pass.md) adds original furniture, facade and rooftop details constructed from the existing voxel primitives, plus eight original fictional neighborhood poster designs drawn into one local canvas atlas. The artwork and lettering are generated locally from code, use system fonts, and import no images, meshes, logos or fonts. The six bespoke opening-address details follow the existing world fiction. Review screenshots are captures of the production renderer, with a fixed seed, camera and weather; they are not concept art.

This audio/content pass imports no raster images, fonts, music, recordings, character likenesses, or franchise assets. The implementation does not change the repository's existing `LICENSE` file. Source dependencies retain their own licenses and must be included in a release dependency/notice review; this document does not assert that a code license clears the working title or future contributed art and music.

The original project's full-game scope and proposed art/audio targets remain design targets. Runtime behavior and verified test results take precedence over an unimplemented target in the design bible.

## Main theme

The title music and gameplay score come from the supplied Suno Studio stereo export `Untitled Project [0m00s-3m08s].wav` (48 kHz, 3:07.721, SHA-256 `c7640f0dddfd49f1cb0eff6e52e52c395b20981a0c0f2bdf3942a9ffb5602c44`). The build includes a streaming MP3 of the full theme and four short Opus edits produced with [the mastering script](../scripts/master-theme.py).

| Edit | Source range (seconds) | Placement |
| --- | --- | --- |
| Full theme | 0–187.721 | Title menu after the player interacts |
| Opening | 0–22.360 | First moments of a new game |
| Pursuit | 41.565–54.365 | Eight-bar loop for active chases and selected scripted confrontations, softer and filtered through search and cooldown |
| Escape | 108.765–115.165 | Dispatch confirms the pursuit has cleared |
| Success | 180.765–187.721 | Campaign mission passed after the final exchange, and selected city, night work, and county jobs |

The music slider governs score and radio. The radio switch controls the station only. The score dips under dialogue. The radio goes silent before a score cue starts and fades back in after the cue releases.

## README showcase

The [harbor cover](showcase/rising-tides-syndicate.webp) is promotional artwork created with the built-in OpenAI image generator. The final edit used the following prompt.

> Add the exact title “RISING TIDES: SYNDICATE” to this wide voxel harbor illustration for the game README. Set “RISING TIDES:” in large condensed ivory capitals and “SYNDICATE” below in amber, with a subtle worn print texture. Place the two lines over the dark water at upper left. Keep the car, cranes, rain, framing and wide aspect ratio. Add no other words or logos.

### Gameplay replays

The current README uses three real gameplay clips: [driving through Breakwater](showcase/gameplay/night-drive.gif), [answering the harbor payphone](showcase/gameplay/street-life.gif) and [a police pursuit through Blackglass](showcase/gameplay/after-hours.gif). They are scripted input replays rendered by the game’s existing simulation, Three.js renderer and HUD modules, using source revision [`eb76f5a`](https://github.com/dovvnloading/grand-theft-voxel/commit/eb76f5a1fb5beb0886f9681c29a50f59e3065642).

The capture harness advances normal inputs at 60 simulation steps per second and records actual rendered frames at 15 fps. Source frames are 1280 × 800; the GIFs sample that footage at 12 fps and 800 × 500, using light grain reduction, a 96-color palette and Gifsicle optimization. The driving clip lasts 10 seconds; the phone and pursuit clips last 9 seconds each. Playback follows simulation time and does not measure the capture machine’s performance. The driving and phone scenes idle for six simulation seconds before recording to let the initial district announcement finish.

The pursuit is reached through approximately 95.33 seconds of input-driven opening play, including the first delivery, Denny’s desk and acquisition of the Crown sedan. It uses the police response created by the simulation, without relocating actors or setting mission-completion flags. The small development-only capture entry is separate from the production game entry point.

The [still-image gallery and regeneration guide](showcase/gameplay/README.md) includes WebP frames, tool requirements and reproduction commands. Scene definitions are in [`scripts/showcase/scenes.ts`](../scripts/showcase/scenes.ts); [`scripts/capture-showcase.mjs`](../scripts/capture-showcase.mjs) produces the media. The existing harbor cover remains promotional artwork; the new GIFs and still frames show rendered gameplay.

### Earlier showcase assets

The [street](showcase/street-traffic.jpg), [atlas](showcase/atlas.jpg) and [Mercer Diner](showcase/mercer-briefing.jpg) JPEGs are earlier v0.4.0 Chrome captures retained as historical assets. The current README uses the newer gameplay clips instead. The small [object icons](showcase/icons) and [district postcards](showcase/districts) are original pixel illustrations drawn for the earlier README.
