# Campaign witness performances

| Gameplay cue | Speakers | Duration | LUFS-I | True peak |
| --- | --- | ---: | ---: | ---: |
| [Depot confession](../public/audio/witness/depot.ogg) | Denny, Mara, Denny, Mara | 16.765 s | −18.11 | −3.02 dBTP |
| [Recorded testimony](../public/audio/witness/testimony.ogg) | Ruth Baird | 7.108 s | −18.16 | −2.87 dBTP |

## Cast and recording

| Character | ElevenLabs performer | Voice ID |
| --- | --- | --- |
| Denny | Boom Mike – Gentle, Chill | `2UyW0L6yjNuo3ZH3XnoV` |
| Mara | Emma – Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` |
| Ruth Baird | Elinor – The Gruff Aunt | `gDQfVolj9RbmXgumLcOq` |

Denny and Mara return from the campaign. This is Baird’s first credited performance in the reviewed cast records. Elinor gives the 56-year-old former emergency engineer a mature speaking voice. The direction keeps her close to the recorder as she identifies her signature and hands over the copy. Elinor has a credited municipal commuter recording in the project. [Character brief](03-characters.md) · [Act V cast](act-v-m26-m30.md) · [Commuter credit](../game/pedestrian-dialogue.json)

Recorded December 4, 2026, in the ElevenLabs native dialogue editor in Google Chrome, using Eleven v4. The editor’s voice assignments and tagged lines were checked before generation. Denny and Mara share one continuous performance. A Denny pickup replaces only “Baird’s at Netmarket Ice.” The first take blurred the surname. Provider previews were skipped.

The untouched 44.1 kHz source exports are archived in `artifacts/witness-voice/originals/` in the regional campaign worktree.

| Source export | SHA-256 |
| --- | --- |
| `ElevenLabs_2026-12-04T22_05_51__s50_sim75_v4.mp3` · Depot | `06d2a699fb68f1208a407b38572ed9df99ba847654777c070635e02e54049221` |
| `ElevenLabs_2026-12-04T22_09_23__s50_sim75_v4.mp3` · Denny pickup | `87f968326579a681f10c85a8c2a4899c0ff66ff38854cc125a383d9805e7f21d` |
| `ElevenLabs_2026-12-04T22_06_03__s50_sim75_v4.mp3` · Baird | `08304053827d87c7a96b38cdf0905b09053fd0b596e4e87aeffdc7ac40c309be` |

## Mastering and verification

Both masters are mono 48 kHz Opus, encoded at a 96 kb/s target. The depot voices share short room reflections. Baird’s recorder uses a 90 Hz–9.5 kHz passband and mild de-essing. Loudness and true peak were measured on the decoded deliveries. The depot caption changes fall at 10.060, 12.208 and 14.025 seconds. Both final caption ends match their decoded durations to within half a millisecond. [Script and turn ends](../game/regional-statements.json)

Independent transcription recovered Baird’s full statement and Denny’s street number and address. With a vocabulary of campaign names and competing surnames, it also recovered the complete depot script. Without that vocabulary, the recognizers disagreed on Baird’s surname in Denny’s line. The caption retains the approved spelling. A comparison against earlier recordings matched the opening Denny turn, both Mara turns and Baird’s testimony to their assigned performers. The short under-the-breath Denny turn was inconclusive acoustically. Its speaker assignment was verified in the original session. In-game playback against ambience is part of the campaign playthrough.
