# Friday List and Kian’s M07 handoff

| Cue | Performance | Seconds | LUFS-I | dBTP |
| --- | --- | ---: | ---: | ---: |
| [friday_phone](../public/audio/early-leads/friday_phone.ogg) | Roz calls Mercer’s diner. Kian takes the receiver at the booth. | 10.148 | −18.94 | −2.28 |
| [m07_relay_offer](../public/audio/early-leads/m07_relay_offer.ogg) | Sel, Reva on the radio, then Sel through “Second one’s on your time.” | 16.854 | −18.63 | −2.34 |
| [m07_kit_kian](../public/audio/early-leads/m07_kit_kian.ogg) | Kit talks about the shoe. Kian checks on the foot. Kit gets the last word. | 9.532 | −17.70 | −2.45 |

## Cast and sources

| Character | ElevenLabs performer | Stable voice ID | Source |
| --- | --- | --- | --- |
| Roz | Lauren | `DODLEQrClDo8wCz460ld` | New diner call |
| Kian | Jesse | `rLl4PSDTzX3VHL4wjSFI` | New diner and car lines |
| Sel Danton | Frankie Slim | `eWmswbut7I70CIuRsFwP` | Original M07 offer |
| Reva | Andrea | `wXZKk4EhEzHawTjXbicB` | Original M07 offer |
| Kit | Jett | `6IwYbsNENZgAB1dtBZDp` | Both original M07 car lines |

The December 4 recordings used the native ElevenLabs dialogue editor in Google Chrome, English Eleven v4, 50% stability and 75% similarity. Roz and Kian recorded the diner call together. Lauren supplied a pickup of “I had three envelopes” to make the past tense clear over the receiver. Jesse’s reply to Kit uses the same short reflections as the M07 car recording. The original exports are archived locally under `artifacts/early-leads-voice/originals/`. [Returning leads](act-v-m26-m30.md#performances) · [Original M07 cast](37-people-like-us.md#voice-production)

## Master and timing checks

All three files are mono 48 kHz Opus. Roz uses the established 300–3,500 Hz receiver band. Kian stays in the diner with the player. Sel’s edit copies the original Opus packets. All 808,968 decoded samples match the start of the game’s existing M07 offer exactly.

Kit’s lines come from the archived 24-bit scene. Both match their original integrated levels within 0.01 LU after encoding. Two speech decoders recovered the complete Friday exchange, including “I had three envelopes,” and Kian’s exact car reply. They gave different readings of Kit’s breathless opening on both the original and the edit. The caption preserves Kit’s approved wording.

An independent voice comparison against earlier acts identified Lauren and Jesse on their new lines. Each cue’s last timestamp is within half a millisecond of its decoded end. The campaign team handles playback in the running missions. [Captions](../game/early-leads-dialogue.json) · [Cue times](../game/early-leads-times.json)
