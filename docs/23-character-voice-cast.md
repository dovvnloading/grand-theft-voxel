# Character voice cast

The M06–M10 register includes the returning leads, the two competing club and garage contacts, Nia, Kit, Vera and the guards. [People Like Us voice cast and directing notes](37-people-like-us.md#voice-production)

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

## M01 · Outstanding Balance

Five native English Eleven v4 dialogue takes, 21 spoken turns. Recorded in Chrome on December 1, 2026, with 50% stability and 75% similarity. Mara and Denny return with the P00 voice IDs above.

| Character | ElevenLabs performer | Stable voice ID | Direction |
| --- | --- | --- | --- |
| Tess Bell | Camilla Montgomery | `IU69j3wyvZEJus9nCIiG` | The 46-year-old mechanic gives the price plainly and lets the register joke land. Her library profile describes a husky alto with clear diction. She is physically present at Bell Auto and on dispatch during the pickup, damage response and settlement. |
| Dock customer | Jason - Deep | `5twnJltlSSdyUY8dfVUR` | Relaxed American low-mid register. The line about the starter is a lived-in observation. |
| Stranger | Silas - Weathered Villain | `WzVKtqQpTUUQ2JNx8YxI` | Unhurried and courteous. His interest in the back seat gives him away. He leaves the yard after his final response. |

| Scene | Original export time | Speakers | LUFS-I | dBTP |
| --- | --- | --- | ---: | ---: |
| Shop briefing | 16_06_08 | Tess, Mara, Tess, Denny (radio), Tess, Mara | −17.92 | −1.45 |
| Dock pickup | 16_08_08 | Customer, Mara, Tess (radio) | −17.03 | −1.35 |
| Condition bonus lost | 16_09_50 | Mara, Tess (radio) | −17.72 | −1.11 |
| Stranger at the yard | 16_10_18 | Stranger, Mara, Stranger, Mara, Stranger, Denny, Mara | −17.31 | −1.02 |
| Payment and freight lead | 16_11_18 | Tess (radio), Denny, Mara | −17.15 | −1.30 |

The shop ratchet, the hatchback’s struggling starter, a loose-panel rattle and the visitor’s departing steps are original synthesized foley. A short radio tail gives the payment call a clear sign-off. One stray vocalization between the damage-branch turns was removed at silent boundaries. The victory cue follows the last spoken line. Rebuild from the five named MP3 exports using `scripts/master-opening-voices.py --mission M01 SOURCE OUTPUT`.

## M02 · Harbor Rate

Eight native English conversations, 33 spoken turns. Each scene is one ElevenLabs Dialogue export recorded in Chrome on December 1, 2026 with Eleven v4, 50% stability and 75% similarity. Mara uses the same Emma performer and voice ID as P00 and M01.

| Character | ElevenLabs performer | Stable voice ID | Performance and perspective |
| --- | --- | --- | --- |
| Mara Venn | Emma - Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` | Close to the player. The quick “Lou?” at East Receiving checks that Vince followed through. |
| Vince Rallo | Justin - Calm, Fun & Friendly | `q8LPG9jwtX7MRuAmvkLs` | Easygoing at the depot. His jokes get shorter when he hears Lou is stranded. In person for the introduction, then on dispatch. |
| Lou | Tony - Tough, Confident and Cocky | `ICwKbPHDHAM3eal5tHEZ` | The Brooklyn character voice distinguishes him from Vince over the same radio. He uses humor to deflect embarrassment. On rescue his first question comes from the passenger seat. |
| Breakwater Runner | Meaghan | `mrmaApeLxpgZi4RK7oGq` | Clear, even delivery through the two prices and the change of destination. At the loading apron for the offer, then on the van radio. |

| Scene | Original export time (UTC) | Sound design | LUFS-I | dBTP |
| --- | --- | --- | ---: | ---: |
| Depot offer | 16:42:05 | Cargo strap winds tight and its buckle catches | −17.10 | −1.68 |
| Van collected | 16:42:40 | Cab door closes, latch follows | −17.22 | −1.83 |
| Lou’s call | 16:43:15 | Short squelch opens the distressed transmission | −16.77 | −1.45 |
| Keep the load | 16:43:45 | Two uneven knocks from the loaded crate | −17.05 | −1.65 |
| Make room | 16:44:05 | Buckle releases and webbing slips | −17.04 | −1.47 |
| Lou boards | 16:44:26 | Sliding door, closure, seat-belt click. Lou moves off radio | −17.66 | −1.71 |
| Mercer settlement | 16:44:54 | Cup touches a saucer under Lou’s coffee offer | −16.84 | −1.71 |
| East Receiving settlement | 16:45:17 | Pallet lands and a loose chain settles | −17.69 | −1.84 |

The individual actors share the original scene clock. Turn boundaries fall in gaps measured against the source waveform and word timings. The delivery stinger follows the final exchange on either branch. To reproduce the mono 48 kHz Opus masters, name the source MP3s by event key and run `scripts/master-opening-voices.py --mission M02 SOURCE OUTPUT`.

## M03 · Everybody Eats

Eight shipped native English Eleven v4 Dialogue takes, recorded in Chrome on December 1, 2026. The 29 spoken turns use 50% stability and 75% similarity. Denny’s written page occupies a separate 4.8-second caption cue before Mara’s final reply.

| Character | ElevenLabs performer | Stable voice ID | Direction |
| --- | --- | --- | --- |
| Mara Venn | Emma - Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` | Returning lead. She answers the guard with two words. At Mercer her last reply is under her breath. |
| Inez Calder | Beth - Bold and Smooth Narrator | `y3UNfL9XC5Bb5htg8B0q` | The library’s smoky, assertive register suits the former cargo clerk. She states the rescue fee plainly and lowers her voice when naming what Mara owes her. |
| Kofi Mercer | Desmond - Persuasive and Reliable | `TQ1YahPcaDMsoIPw34oE` | Conversational storyteller. Give the directions as someone who knows the yard, then welcome Kian by name before talking about the food. |
| Kian | Jesse - Animation Character, Friendly | `rLl4PSDTzX3VHL4wjSFI` | A clear, youthful voice. Suspicion in the shelter gives way to a breathless call from the car. He can finally say what he fears at Mercer. |
| Crown guard | Rusty Malone | `507tTFX0IPtqFzGd1CAL` | A rough, weathered voice issuing a familiar order across the yard. Only the confrontation triggers this exchange. |

| Scene | Original export time (UTC) | Mix | LUFS-I | dBTP |
| --- | --- | --- | ---: | ---: |
| Inez’s offer | 17:17:01 | Chair feet scrape as Inez offers Mara a seat | −17.09 | −1.52 |
| Recruit Kian | 17:17:52 | Short shelter reflections and a clothing rustle | −17.00 | −1.75 |
| Guard challenge | 17:18:13 | Heel on concrete and a short reflection off the yard steel | −17.00 | −1.75 |
| Quiet exit | 17:18:28 | Gate catch and two footfalls on wet pavement | −17.59 | −1.80 |
| Kian boards | 17:18:47 | Car door, belt latch and close cabin reflections | −17.04 | −1.60 |
| Back at Mercer | 17:26:29 | A plate slides into place after Mercer offers Kian his usual booth | −17.41 | −1.63 |
| Payment and page | 17:19:29 | Banknotes, two pager tones and time to read Denny’s message | −17.28 | −1.92 |
| Kian down | 17:19:55 | Boot and fabric against the ground. The exchange continues across automatic checkpoint recovery | −17.12 | −1.88 |

The original 17:19:05 welcome was replaced after two transcription passes misheard “dry seat.” The eight 48 kHz mono Opus masters use measured turn boundaries. The victory cue follows Mara’s last reply. Rebuild with `scripts/master-opening-voices.py --mission M03 SOURCE OUTPUT`, using one named MP3 export per scene.

## M04 — Siren Test

Tess Bell returns with Camilla Montgomery (`IU69j3wyvZEJus9nCIiG`). Mara Venn returns with Emma - Wry, Gritty Hero (`dmWfLQZJq7wNPv9WmtiM`). Five native Eleven v4 multi-speaker exchanges cover fourteen spoken turns. The warning begins on its own subtitle cue, 2.8 seconds before Tess speaks. The horn's motor and wall reflections, timing beam, relay contacts and workshop handling sounds share the dialogue playback clock.

| Scene | Export time (UTC, 2026-12-01) | LUFS-I | dBTP |
| --- | --- | ---: | ---: |
| m04_started | 17:46:33 | -17.76 | -1.09 |
| m04_line | 17:49:23 | -17.02 | -1.89 |
| m04_siren | 17:49:36 | -17.77 | -1.42 |
| m04_relay | 17:49:56 | -17.04 | -1.72 |
| m04_completed | 17:50:10 | -17.64 | -1.54 |

Rebuild with `scripts/master-opening-voices.py --mission M04 SOURCE OUTPUT`.

## M05 · Courtesy Call

Six native English Eleven v4 Dialogue exports, recorded in Chrome on December 2, 2026 with 50% stability and 75% similarity, cover 23 spoken turns. Marr’s written page is an unvoiced caption before Mara’s line.

| Character | ElevenLabs performer | Stable voice ID | Direction |
| --- | --- | --- | --- |
| Mara Venn | Emma - Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` | Returning lead. Flat, short answers to Marr. Under her breath when the page arrives. |
| Leonard Marr | Frank - Wise, Deep and Motivational | `V2bPluzT7MuirpucVAKH` | A warm mentor’s voice that never rises. The threat is how reasonable he sounds, at the car and on dispatch. |
| Denny Rook | Boom Mike - Gentle, Chill | `2UyW0L6yjNuo3ZH3XnoV` | Same performer as P00. Quiet after a call he does not mention. The pistol speech is plain, not sentimental. |
| Marr’s officer | Min Diesel | `q3pCVYOxlOb5G3l2O13o` | One shouted order across the forecourt. |

| Scene | Export time (UTC) | Mix | LUFS-I | dBTP |
| --- | --- | --- | ---: | ---: |
| m05_paged | 13:01:19 | Close and dry | −17.62 | −2.04 |
| m05_offer | 13:03:52 | Marr through the open driver’s door, Mara close | −17.78 | −1.91 |
| m05_seize | 13:04:44 | Two knocks on the roof 0.85 s before Marr speaks. The officer’s shout carries off the archive frontage | −17.70 | −2.02 |
| m05_dispatch | 13:05:06 | Radio band, squelch tails, and a key-up before the second line | −16.92 | −1.87 |
| m05_clear | 13:05:28 | The same radio treatment | −17.77 | −1.42 |
| m05_denny | 13:05:49 | Handset into its cradle. A 1.25 s pause before “Here.” holds the cash drawer and the pistol set on the desk | −17.49 | −1.67 |

The first seizure take was replaced because both transcription passes heard “Hit on the car.” All M05 turns go through a split-band de-esser above 4.8 kHz, because Marr’s sibilants run two to three times hotter than Mara’s. One consonant burst in the offer still overshot after encoding. The script now lowers the limiter ceiling only for a scene that would otherwise fail the −1 dBTP gate. Marr’s knocks replace the two-tone alert at the seizure. Rebuild with `scripts/master-opening-voices.py --mission M05 SOURCE OUTPUT`. Pass `--ffmpeg` if the FFmpeg on PATH has no loudnorm filter.

## Flat 4 · the call after The Wrong Car

Tess Bell returns as Camilla Montgomery, voice ID `IU69j3wyvZEJus9nCIiG`. Recorded in Chrome on December 2, 2026 at 20:43 UTC with native Eleven v4, English, 50% stability and 75% similarity. The second of two readings gives the flat number room to register. Tess lowers her voice for the warning and softens when she mentions the clean sheets. Mara listens throughout.

The 25.881-second mono scene includes a double ring, pickup, handset gain control, a 305–3470 Hz voice band and a release click. The encoded call measures −17.73 LUFS-I and −2.00 dBTP. A capture from the game’s output at default settings in Breakwater rain measured −18.18 LUFS-I and −6.05 dBTP. Transcription of that capture recovered Bell Auto, both keys, number four, the garage, the cabinet and Tess’s sign-off.

The key ring and roller shutter use original ElevenLabs Sound Effects v3 recordings. The Foley reel builds separate key, latch, shutter and steel-cabinet cues and measures −23.77 LUFS-I and −1.74 dBTP. Rebuild with `python scripts/master-safehouse.py VOICE KEYS SHUTTER public/audio/safehouse --ffmpeg FFMPEG`.

## Neighborhood rescues and returned favors

Six solo street lines recorded in Chrome with ElevenLabs v4. Each resident keeps the same performer after a reload and across different encounters. Cast Rusty Malone for a worker who takes a moment to admit what losing a week's pay would mean. Meaghan gives the owner a quicker release of tension on seeing the keys and a direct, reassuring greeting when Mara needs help.

| Performer | Stable ElevenLabs voice ID | Returned pay | Returned keys | Returning the favor |
| --- | --- | --- | --- | --- |
| Rusty Malone | `507tTFX0IPtqFzGd1CAL` | That was my whole week. Thank you. | Keys and all. Owe you one. | You looked out for me. My turn. |
| Meaghan | `mrmaApeLxpgZi4RK7oGq` | Rent was due tomorrow. Thank you. | My keys. Oh, thank God. | Hey. Remember me? I got you. |

The 2.35–2.77 second takes use mono 48 kHz Opus with a −18 LUFS mastering target. They play at the resident's position through the outdoor ambience bus. The named subtitle follows the clip and the existing notification describes what happened.

## M11 · Retaliation Rate

Recorded December 3, 2026 at 18:55 UTC in Chrome using native English Eleven v4 Dialogue, 50% stability and 75% similarity. The cast recorded the rewrite in one pass. Mara’s alternate exits have separate passages in the same master. The game takes each line from the [timed script](../game/retaliation-dialogue.json) when its action occurs.

| Character | Performer | Stable voice ID | Performance and perspective |
| --- | --- | --- | --- |
| Inez | Beth | `y3UNfL9XC5Bb5htg8B0q` | Gives the job beside the truck release. |
| Shift watchman | Rusty Malone | `507tTFX0IPtqFzGd1CAL` | Recognizes a former shiftmate at the gate. |
| Kian | Jesse | `rLl4PSDTzX3VHL4wjSFI` | The alarm catches him off guard. In the lift he knows his ground. |
| Cress | Marshal | `KMjDragTYnXfFE5NOvAo` | Issues the freight order over dispatch. |
| Mara | Emma · Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` | Reacts from the cab to the corner she drove. |
| Luis | Jeremy B | `btaSeNTVh1pGx4pjFzub` | Talks to the people around his patient at the clinic. |

The 19.722-second mono Opus master measures −17.52 LUFS-I and −1.70 dBTP. Editing and metering used the source waveform without preview playback. Source MP3 SHA-256 `9a5256abcdecba1c0e495317fbace2f4a4b7329d1977618367cc7f121ee17c38`. Rebuild with `scripts/master-opening-voices.py --mission M11 SOURCE OUTPUT`.

## Crown Armored and The Late Drop

Seventeen native English Eleven v4 dialogue takes, 48 spoken turns. Recorded in Chrome on December 5, 2026, 02:24–02:43 UTC, with 50% stability and 75% similarity. Auto-tag ran on every take.

Mara, Kian, the Crown guard, Silas and Jason return with the voice IDs above. Silas plays T, because T is the M01 stranger. Augie, Lorraine, Otis and Gordon were cast by Claude for this feature and have not been reviewed by the owner. Otis and Gordon are new to the cast. [Script, cast reasons and mastering](51-armored-cash-and-the-late-drop.md#script-and-cast)

| Character | Performer | Stable voice ID | Performance and perspective |
| --- | --- | --- | --- |
| T (Tally) | Silas - Weathered Villain | `WzVKtqQpTUUQ2JNx8YxI` | The courteous Bell Auto stranger, now on the Canal Street payphone. A chuckle, then the job laid out unhurried. |
| Augie Moret | Jason - Deep | `5twnJltlSSdyUY8dfVUR` | The fence on the yard phone at drum six. Amused about the dye, serious about spending. |
| Crown guard | Rusty Malone | `507tTFX0IPtqFzGd1CAL` | Taunts over the sealed truck's loudspeaker and gives up at the breached doors. Both play from the truck. |
| Otis Bramwell | Bill - Wise, Mature, Balanced | `pqHfZKP75CvOlQylNhV4` | Vesper Mutual's guard, sixty-one. Fond and tired, and no hero. |
| Gordon Pell | Eric - Smooth, Trustworthy | `cjVigY5qzO86Huf0OWal` | The manager. Angry over the key, then pleading for box 1121. |
| Lorraine Hatch | Meaghan | `mrmaApeLxpgZi4RK7oGq` | The inside teller. Whispers her cue, gives the code, takes the blow. |
| Mara | Emma · Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` | Takes the payphone call and the banking hall, then calls Kian on the radio from the loading door. |
| Kian | Jesse | `rLl4PSDTzX3VHL4wjSFI` | At the wheel. Jokes at the rally, pants at the handoff, whispers after the getaway. |

| Scene | Original export time | Speakers | LUFS-I | dBTP |
| --- | --- | --- | ---: | ---: |
| Lockdown | 02_41_54 | Guard (loudspeaker) ×2 | −16.88 | −1.27 |
| Breach | 02_42_33 | Guard | −17.77 | −2.05 |
| First drop at drum six | 02_43_31 | Augie (yard phone) ×3 | −17.48 | −1.62 |
| The payphone | 02_24_28 | T (payphone), Mara, T, Mara, T, T, Mara, T | −17.37 | −1.43 |
| The rally | 02_26_16 | Kian, Mara, Kian, Mara, Kian | −17.71 | −1.61 |
| The vestibule | 02_36_30 | Otis, Mara, Otis | −17.56 | −1.83 |
| The takeover | 02_37_31 | Mara, Otis | −17.09 | −1.60 |
| Gordon's key | 02_39_05 | Gordon, Mara, Lorraine | −17.97 | −1.47 |
| Dual control, struck | 02_39_59 | Lorraine, Mara, Lorraine | −17.60 | −1.88 |
| Dual control, refused | 02_41_02 | Mara, Lorraine, Lorraine | −17.75 | −1.92 |
| The scanner | 02_29_58 | Kian (radio) | −17.15 | −3.17 |
| The handoff | 02_31_53 | Mara (radio), Kian | −16.99 | −1.84 |
| Late at the door | 02_32_43 | Mara (radio) | −17.01 | −5.93 |
| The pickup | 02_31_00 | Mara, Kian, Mara | −16.75 | −1.20 |
| The cold car | 02_27_28 | Kian, Mara | −17.87 | −2.20 |
| Clear | 02_28_23 | Kian, Mara | −17.92 | −1.82 |
| Flat 4 | 02_29_12 | Kian, Mara, Kian, Mara | −17.60 | −1.99 |

- **Late at the door.** Auto-tag censored the swearing. Its rewrite was undone, and its `[angry]` tag was kept on the original words.
- **Dual control, refused.** The counter slam is recorded heavy contact foley, placed between "Then look away." and the code with the banking hall's reflections.
- **Turn boundaries.** These were placed from each take's pauses and pitch and from the audio tags in its recorded text, without preview playback.
- **Rebuilding.** The 17 originals are in `artifacts/audio/raw/elevenlabs/vo-late-drop/`. Rebuild with `scripts/master-late-drop-voices.py SOURCE public/audio/late-drop --ffmpeg FFMPEG`.

## City incidents · doc 53

These are the 28 bark lines for collisions, breakdowns and shop fires. Each was recorded on 2026-12-05 in Chrome with Eleven v4 single-voice Text to Speech, English, 50% stability and 75% similarity, with Auto-tag on every line. Claude chose all five voices from library voices that no other part of the game uses. The owner has not reviewed them. [Lines and playback](53-the-city-has-problems.md#11-recorded-barks)

| Character | Performer | Stable voice ID | Lines |
| --- | --- | --- | ---: |
| Driver | Wyman – Conversational, Relaxed, Podcast | `OF8aycveTXJGiYWzf5IN` | 5 |
| Other driver | Katie – Authentic and versatile | `T720RsqorTx4ZZWohrNN` | 4 |
| Injured passenger | Ryan – Product Reviewer | `4e32WqNVWRquDa1OcRYZ` | 4 |
| Stranded driver | Lena – Engaging and Relatable Mom | `roYauZ4bOLAKvVZTPLre` | 8 |
| Shopkeeper | Frank Sullivan – Warm & Authentic | `bRlp5mUWs01wX4H4oW4X` | 7 |

## Long events · LE01–LE15

Recorded December 5, 2026, in Chrome using ElevenLabs Text to Speech in Dialogue mode: Eleven v4, English, 50% stability and 75% similarity, with auto-tag on every take. Conversations were generated together, one block per turn; the grouping is in the VO brief. Mara and Kian keep their established voices. Every other role is new to this expansion and stays distinct within its event. Some performers recur across events whose casts never meet, and `Rhea` and `Sabine` each name two different people, cast separately. These castings have not yet been reviewed by the owner. Recording status, budget and the mastering chain are in the [VO brief](long-events/vo-and-dialogue.md#recording-status).

| Event | Character (speaker label) | ElevenLabs performer | Voice ID |
| --- | --- | --- | --- |
| LE01–LE12 | Mara Venn (`Mara`) | Emma - Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` |
| LE13–LE15 | Kian (`Kian`) | Jesse - Animation Character, Friendly | `rLl4PSDTzX3VHL4wjSFI` |
| LE01 | Lenora Vey (`Lenora`) | Sarah - Mature, Reassuring, Confident | `EXAVITQu4vr4xnSDxMaL` |
| LE01 | Jonah Vey (`Jonah`) | Alexander-Clear - Warm and Youthful | `7uSWXMmzGnsyxZwYFfmK` |
| LE01 | Garin Halden (`Garin`) | Severin - Powerful & Commanding | `ib8aaABAPZQpTo6hx8Jr` |
| LE02 | Iona Morren (`Iona`) | Alessandra Grey - Bright, Warm & Real | `ZghUpjl7YBiyT1L4X9B7` |
| LE02 | Basil Quade (`Basil`) | Jarnathan - Confident and Versatile | `c6SfcYrb2t09NHXiT80T` |
| LE02 | Hester Dacre (`Hester`) | Ivanna - Sassy, Condescending and Clear | `gE0owC0H9C8SzfDyIUtB` |
| LE02 | Teodor Brask (`Teodor`) | W. Clint Oxley | `fbIG6gEosVIM95R5qOna` |
| LE02 | Anton Skell (`Anton`) | Callum - Husky Trickster | `N2lVS1w4EtoT3dr4eOWO` |
| LE03 | Delia Fane (`Delia`) | Clara - Loud, Pushy and Energetic | `k9KXsQFJqzAoomTCOrJB` |
| LE03 | Tamsin Rell (`Tamsin`) | Alice - Clear, Engaging Educator | `Xb7hH8MSUJpSbSDYk0k2` |
| LE03 | Omar Pritt (`Omar`) | Kai - Clean, Modern, Global | `hfqsl1OMbiWsgPpht3el` |
| LE04 | Celia Rusk (`Celia`) | Elise Hart - Warm, Clear & Engaging | `8fwYhwfiWkLjR4FKLHSQ` |
| LE04 | Nuri Pell (`Nuri`) | Ember - Energetic, Confident Protagonist | `WtA85syCrJwasGeHGH2p` |
| LE04 | Mads Olven (`Mads`) | Mark - Casual, Relaxed and Light | `1SM7GgM6IMuvQlz2BwM3` |
| LE04 | Hookline collector (`Collector`) | Taras Vovk - Tactical Game NPC | `11JUpgNlQsWfppULB2T8` |
| LE05 | Petra Lott (`Petra`) | Kira - Video Game, Bold & Cinematic | `W3C2vBPukr5b5jvoXhPK` |
| LE05 | Mirek Dace (`Mirek`) | Rollin - Midwest US voice actor and narrator | `lh03wW2cCRf05ksqPizq` |
| LE05 | Alden Saye (`Alden`) | Jeremy - Friendly Guy Next Door | `snODv2VnG1inLn1Ba0dk` |
| LE06 | Rhea Toller (`Rhea`) | Matilda - Knowledgable, Professional | `XrExE9yKIg1WjnnlVkGX` |
| LE06 | Pascal Nott (`Pascal`) | David - Deep, Southern, Cowboy | `0hh7H4ZVAtaGpm1VZyEN` |
| LE06 | Dora Lusk (`Dora`) | Kristen - Natural, Upbeat and Focused | `dfeOmy6Uay63tNhyO99j` |
| LE06 | Willem Eames (`Willem`) | Pablo Marshal - Easygoing and Lispy | `OhisAd2u8Q6qSA4xXAAT` |
| LE06 | Lenny Paige (`Lenny`) | Roger | `CwhRBWXzGAHq8TQ4Fs17` |
| LE07 | Miriam Keswick (`Miriam`) | Kristen - Warm, Corporate and Steady | `CvD6hF1BJzAFN428j1cO` |
| LE07 | Agnes Tolliver (`Agnes`) | Mandi - Calm & Warm | `U99T7N2DMCzaCyEvzyD5` |
| LE07 | Lyle Dray (`Lyle`) | Grandpa Spuds Oxley | `NOpBlnGInO9m6vDvFkFC` |
| LE07 | Otto Brenn (`Otto`) | Grampa Werthers - Old & Cranky | `MKlLqCItoCkvdhrxgtLv` |
| LE08 | Rhea Tern (`Rhea`) | Emma - Professional Commercial | `9HBoEQ8LqyvVZFYDodnr` |
| LE08 | Galen Voss (`Galen`) | Chris | `iP95p4xoKVk53GoZ742B` |
| LE08 | Orla Flint (`Orla`) | Lauren - Friendly, Comforting and Soft | `DODLEQrClDo8wCz460ld` |
| LE08 | The intermediary (`Intermediary`) | Adam - Dominant, Firm | `pNInz6obpgDQGcFmaJgB` |
| LE09 | Esther Mott (`Esther`) | Carol - Relatable, Real, Cool, Senior | `5u41aNhyCU6hXOcjPPv0` |
| LE09 | Sabine Merrit (`Sabine`) | Lily - Velvety Actress | `pFZP5JQG7iQjIQuC4Bku` |
| LE09 | Lotte Brandt (`Lotte`) | Laura - Enthusiast, Quirky Attitude | `FGY2WhTYpPnrIDTdsKH5` |
| LE09 | Arlo Cates (`Arlo`) | Daniel - Steady Broadcaster | `onwK4e9ZLuTAKqWW03F9` |
| LE09 | Linus Garrow (`Linus`) | George | `JBFqnCBsd6RMkjVDRZzb` |
| LE09 | Femi Adeyemi (`Femi`) | Michael - Soft-Spoken and Meditative | `x2zJGVIS9prXpHRMJWFn` |
| LE09 | Cass Whitlow (`Cass`) | Sarah - Mature, Reassuring, Confident | `EXAVITQu4vr4xnSDxMaL` |
| LE10 | Veda Hask (`Veda`) | Ivanna - Expressive, Articulate and Bold | `4NejU5DwQjevnR6mh3mb` |
| LE10 | Grant Orsell (`Grant`) | Russ – Deep, Smooth and Articulate | `HKFOb9iktHA85uKXydRT` |
| LE10 | Tavian Fen (`Tavian`) | Matt Landon - Steady and Cheerful | `AiVXo6AkAsMPEX0qNgmP` |
| LE11 | Sabine Trask (`Sabine`) | Hope - Professional, Clear and Natural | `WZlYpi1yf6zJhNWXih74` |
| LE11 | Nev Rowen (`Nev`) | Ryan - Trustworthy, Genuine, Natural | `bO5h0vChrZCBN2GYUhC5` |
| LE11 | Edgar Kest (`Edgar`) | Walter - Serious News Anchor | `9ZbFvrGBxO3uSmsw6wdI` |
| LE11 | Ilse Varga (`Ilse`) | Kristen - Warm, Corporate and Steady | `CvD6hF1BJzAFN428j1cO` |
| LE11 | Lidia Kowal (`Lidia`) | Mandi - Calm & Warm | `U99T7N2DMCzaCyEvzyD5` |
| LE11 | Ruben Salas (`Ruben`) | River | `SAz9YHcvj6GT2YYXdXww` |
| LE11 | Tamar Oyelaran (`Tamar`) | Ayla - Bubbly, Cute & Expressive | `b8JMPeNuVrqqWExQc8e9` |
| LE12 | Mavis Dorr (`Mavis`) | Cruella - Dangerously charming | `WMKg7TxPpPWCryaXE42r` |
| LE12 | Felix Hume (`Felix`) | Joseph Ortman - Deep & Raspy | `TTyZrDYo6LQowrH8mixJ` |
| LE12 | Claudia Rane (`Claudia`) | Ember - Energetic, Confident Protagonist | `WtA85syCrJwasGeHGH2p` |
| LE13 | Cora Fenwick (`Cora`) | Iris - Warm, Intimate & Narrative | `tSFrmifcoKA2lXImR5MW` |
| LE13 | Joss Fenwick (`Joss`) | Liam | `TX3LPaxmHKxFdv7VOQHJ` |
| LE13 | Edwin Shaw (`Edwin`) | Will - Relaxed Optimist | `bIHbv24MWmeRgasZH58o` |
| LE13 | Ruth Calder (`Ruth`) | Carol - Relatable, Real, Cool, Senior | `5u41aNhyCU6hXOcjPPv0` |
| LE14 | Etta Brill (`Etta`) | Kira - Video Game, Bold & Cinematic | `W3C2vBPukr5b5jvoXhPK` |
| LE14 | Bram Coe (`Bram`) | Joe - Confident Idiot | `qA5SHJ9UjGlW2QwXWR7w` |
| LE14 | Hollis Beck (`Hollis`) | Brian | `nPczCjzI2devNBz1zQrb` |
| LE14 | Yara Dent (`Yara`) | Alessandra Grey - Bright, Warm & Real | `ZghUpjl7YBiyT1L4X9B7` |
| LE14 | Dot Ainsley (`Dot`) | Carol - Relatable, Real, Cool, Senior | `5u41aNhyCU6hXOcjPPv0` |
| LE15 | Dev Ravel (`Dev`) | Evan - Calm, Grounded & Reflective | `TWutjvRaJqAX89preB4e` |
| LE15 | Marta Quill (`Marta`) | Lauren - Friendly, Comforting and Soft | `DODLEQrClDo8wCz460ld` |
| LE15 | Odile Senn (`Odile`) | Emma - Professional Commercial | `9HBoEQ8LqyvVZFYDodnr` |

## Slack Water (docs/54)

Claude-cast, unreviewed. Eleven v4, stability 50%, similarity 75%.

| Role | Voice | Voice ID |
|---|---|---|
| Nettie | Harriet - British Actress | `aAsWcN5jdLdiYG7Hq0YL` |
| Mara | Emma - Wry, Gritty Hero | `dmWfLQZJq7wNPv9WmtiM` |
| Kian | Jesse - Animation Character, Friendly | `rLl4PSDTzX3VHL4wjSFI` |
| Iggy | J Thomas - Warm, Raspy & Real | `f5gk6ENs9vgDBvfkTj7e` |
| Milo | Dylan Malc – Authentic Social Voice | `aKUMgdkpitgitOAQ9gZN` |
| Dale Finch | Odd Todd - Nervous Professor | `SDARFhQygpPvpLh7Ad1B` |
| Luis | Jeremy B. - Casual, Warm, Natural | `btaSeNTVh1pGx4pjFzub` |
| Mr. Dunn | Declan - Horror, Narrator | `1BfrkuYXmEwp8AWqSLWk` |
| Crown counter | Marv | `3HVqMrtg7gWyWkIQWUAC` |
| Crown guard, Dunn’s man | Rusty Malone | `507tTFX0IPtqFzGd1CAL` |
| Courier | Zane Wild | `Fa7xv08ZtH6IacqgMGLh` |
| Freight foreman | David - Documentary | `ppLqTilh7rH7fbUVlXsf` |
| Man in the box | wisdom | `JCXxkK4PSaz3Hm0bg0RY` |
| Milo’s mother | Dawn - Straightforward and Relatable | `0IdiDzv8s1u4MJX5rxvj` |
| Mrs. Finch | Savvy - Warm, Grounded & Natural | `ogwqBH5bbF03DSbNiRNN` |
