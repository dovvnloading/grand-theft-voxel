# Night Work recordings

Ten street contacts and ten physical props were recorded in ElevenLabs on December 2, 2026. Each actor gets one short turn when Mara accepts the job. The clue, warning or admission lands before the player needs to act. The prop answers the relevant interaction from its position in the street.

The native speech editor ran Eleven v4 at 50% stability and 75% similarity with English text, a delivery tag and 44.1 kHz MP3 export. Each effect was generated in SFX v3 from a brief describing the material, motion, setting and end of the gesture. The sessions used a fixed length, 72% prompt influence, looping off and 48 kHz WAV export. [ElevenLabs speech guidance](https://elevenlabs.io/docs/overview/capabilities/text-to-speech/best-practices) · [ElevenLabs sound effects guidance](https://elevenlabs.io/docs/overview/capabilities/sound-effects)

## Cast

| Contact | Performer | Stable voice ID | Performance direction |
| --- | --- | --- | --- |
| Edie | Ruthie Jo | `MgqVq3OCTPeVHCEDr4HU` | Project the shutter warning across the landing. Drop the volume on “my brother.” |
| Lena | Camilla Montgomery | `IU69j3wyvZEJus9nCIiG` | Count out the two materials with the precision of a clinic worker on a deadline. |
| Mick | Tony – Tough, Confident and Cocky | `ICwKbPHDHAM3eal5tHEZ` | Call the rules over a crowd. Leave a clear break before “gun.” |
| Nessa | Andrea – Gravitas & Authority | `wXZKk4EhEzHawTjXbicB` | Quiet accusation first, then a clerk's satisfaction at having kept both copies. |
| June | Aurelia – Sarcastic, Playful and Raspy | `thfYL0Elyru2qqTtNQsE` | Push through the tension and hold the stress on “voice.” |
| Ivo | Pauly – Brooklyn Wise Guy | `OBLxU3DhFiBOh33EeRvi` | Give the room number quietly, with a beat before the accusation. |
| Kit | Jett – Gritty and Spunky Young Hero | `6IwYbsNENZgAB1dtBZDp` | Irritation gives way to a dare on “yourself.” |
| Bo | Austin – Deep, Raspy and Authentic | `Bj9UqZbhQsanLzgalpEG` | Start with the crew. Deliver the last sentence as a decision already made. |
| Vi | Dusty Garner – Sarcastic Southern Mom | `EMYWJ6jws25NB7xJgDxG` | A dry recollection, with “eviction” carrying the hurt. |
| Sal | Matthew Schmitz – Old Outlaw Cowboy | `dWi43pgmQOjZTMYtl9lg` | A sore, clipped admission followed by a practical instruction. |

Fourteen casting sessions covered the ten roles. Elinor and Ruthie Jo read Edie's ferry warning. Rob, Jerry B. and Tony tried Mick's ring announcement. Marshal and Matthew Schmitz read Sal's press handoff. The initial transcription checks blurred “that shutter,” “gun” and “they broke.” The selected callbacks recovered all three phrases. Other roles were selected from the project's established voice bank with character previews and take comparisons. [Shipped lines and caption timing](../game/street-job-takes.ts)

## Encoded masters

Each file is mono, 48 kHz Opus. Speech recognition recovered the ten hook scripts and the three-turn testimony from the encoded voices. The table measures the shipped files after encoding. LUFS-I is integrated loudness and dBTP is true peak.

| Job and prop | Voice s | Voice LUFS-I | Voice dBTP | Foley s | Foley LUFS-I | Foley dBTP |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Last Boat · steel roller shutter | 4.077 | −18.77 | −1.77 | 2.200 | −22.37 | −2.39 |
| Red Tag · icebox cam latch and vials | 3.752 | −19.19 | −2.10 | 1.278 | −23.53 | −2.32 |
| House Rule · ringside brass bell | 4.459 | −18.89 | −2.29 | 1.902 | −22.04 | −13.09 |
| Carbon Copy · hand stamp and duplicate sheets | 3.394 | −19.00 | −2.32 | 1.200 | −24.09 | −2.45 |
| Dead Air · analog tuner locking onto the carrier | 3.553 | −18.51 | −2.70 | 1.600 | −21.98 | −6.10 |
| Night Audit · cassette latch and capstan | 3.659 | −18.51 | −3.64 | 1.518 | −23.45 | −2.50 |
| Short Count · till opening and coins settling | 2.818 | −18.32 | −4.20 | 1.760 | −24.16 | −2.36 |
| Last Shift · freight gate pawl and lever catch | 3.151 | −18.47 | −3.64 | 2.280 | −22.78 | −2.05 |
| White Glove · pearl clasp and beads on felt | 2.808 | −18.85 | −2.43 | 1.168 | −23.68 | −2.18 |
| Cold Type · platen, grippers and paper release | 3.545 | −18.51 | −3.76 | 2.400 | −21.99 | −8.35 |

Dead Air adds a three-turn native Eleven v4 Dialogue performance when June goes on air. Aurelia returns as June and the campaign's Emma – Wry, Gritty Hero (`dmWfLQZJq7wNPv9WmtiM`) returns as Mara. June's street microphone has a 240–4,200 Hz passband, saturation and a 42 ms reflection. Mara stands off-mic, with a wider passband and shorter reflection. Per-turn level correction brings up Mara's quiet question. The exchange runs 7.811 seconds at −18.52 LUFS-I and −2.46 dBTP. The changeovers at 4.56 and 6.09 seconds sit in the recorded gaps. [Broadcast recording](../public/audio/street-jobs/dead-air-testimony.ogg)

Speech mastering preserves the breath before the first word, rolls off rumble and close-mic brightness, gently saturates the direct voice and adds two filtered early reflections. Their spacing varies between the quay, canopy, ring, counter and loading yard. The game positions each voice and prop, filters voices across distance and through the car body, ducks the city during speech and sends the result through the master compressor. [Mastering recipe](../scripts/master-street-jobs.py) · [Recordings](../public/audio/street-jobs)

## Mix checks

Three eight-second offline renders exercised the production Web Audio graph using decoded game samples. The master was 60%, the listener was 1.55 metres from the contact, rain was 83%, and a passing vehicle crossed during the line. The second scene also played a nearby patrol siren, swing and contact. The third put the listener inside a moving car with the same siren and a Blue Hour track at the default 48% music setting. Each render included the job's prop after the line. The voice margin compares median 100 ms speech-active intervals at the inputs to the master compressor. The mono column compares an equal-weight stereo fold with stereo RMS during the line.

| Render | Voice over other game audio | Mix LUFS-I | Mix dBTP | Mono level change |
| --- | ---: | ---: | ---: | ---: |
| Last Boat · rain and traffic | +11.99 dB | −20.58 | −6.85 | −0.08 dB |
| House Rule · patrol and contact | +17.15 dB | −22.87 | −6.42 | −0.06 dB |
| Dead Air · closed car, music and pursuit | +4.21 dB | −22.56 | −8.65 | −0.06 dB |

Speech recognition recovered every word from all three mono mixes, including June's line behind the closed car window. These measurements use an offline Web Audio implementation. Browser gameplay acceptance is tracked separately in the release check.
