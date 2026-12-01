# Character voice cast

## P00 · The Wrong Car

Production reference. The player first hears Ada anonymously on a cassette.

| Character | ElevenLabs performer | Stable voice ID | Opening performance |
| --- | --- | --- | --- |
| Mara Venn | Emma – Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` | Nine turns. Present with the player on the call and in the car. Reads the name and the ledger in the garage. |
| Daniel “Denny” Rook | Boom Mike – Gentle, Chill | `2UyW0L6yjNuo3ZH3XnoV` | Thirteen turns. The payphone and dispatch use different bandwidths. At the desk, his voice shares Mara’s room. |
| Ada Kline | Cameo – Sophisticated and Smooth | `Rm14i2uPTqCL0k0wW7KI` | One turn. The subtitle reads **CASSETTE / UNKNOWN WOMAN**. Retain this ID for her later appearance. |

Recorded December 1, 2026 in ElevenLabs Dialogue in Chrome, using Eleven v4, English dialogue, 50% stability and 75% similarity. Each row below names one original take, in game order within each exchange. The timestamp is from its ElevenLabs download filename. The cancellation pager appears in writing before the escape exchange.

| Scene | Speakers in order | Export timestamp | Master LUFS-I | True peak (dBTP) |
| --- | --- | --- | ---: | ---: |
| Harbor phone | Denny, Mara, Denny | 15_16_51 | −16.99 | −1.80 |
| First payment | Denny | 15_17_13 | −17.05 | −1.93 |
| Carbon ticket | Denny, Mara, Denny | 15_17_20 | −17.27 | −1.72 |
| Cancellation | Denny, Mara | 15_17_43 | −17.05 | −3.74 |
| Clear to return | Denny, Mara | 15_17_52 | −17.04 | −1.92 |
| Bag on the bench | Denny | 15_18_00 | −18.11 | −1.67 |
| Ledger and cassette | Mara, Denny, Mara, Ada, Denny, Mara | 15_18_20 | −17.92 | −2.02 |
| Wreck detour | Mara, Denny | 15_18_47 | −17.61 | −2.30 |
| Yard repair | Denny | 15_18_54 | −17.08 | −1.91 |
| Patrol searching | Denny, Mara | 15_19_02 | −17.46 | −1.88 |

The 44.1 kHz source exports preserve the actors’ timing. The shipped 48 kHz mono Opus scenes have per-turn gain correction and peak control. Denny’s handset passband is 300–3,500 Hz and dispatch uses 220–4,200 Hz. The garage has short early reflections. Ada’s cassette adds transport transients, low-level hiss, soft saturation and pitch drift during her turn. In the game, the vehicle, weather and siren beds ease down under speech. Speakers and progress follow the scene’s audio clock.

[Subtitle script](../game/content.ts) · [Cue times](../game/prologue-cues.ts) · [Game-ready recordings](../public/audio/prologue/dialogue)

## Reproducing the mix

Name the ten original MP3s by their scene keys, such as `delivery.mp3` and `complete.mp3`. Run the mastering script with the source and destination directories. It measures the encoded output and prints duration, integrated loudness and true peak for each scene. The checked-in recipe reproduced all ten shipped files sample-for-sample after decoding. [Mastering script](../scripts/master-opening-voices.py)

The desktop Chrome playthrough covered the harbor phone, both vehicles, the pursuit, the garage, pause/resume during dialogue and checkpoint reload. A separate browser exercise drove the repair and wreck exchanges through the game mixer with full rain, throttle and an active siren. The cassette reveal captured at the default master setting measured −17.85 LUFS integrated and −5.96 dBTP. These checks used playback instrumentation, signal measurements and speech recognition.

