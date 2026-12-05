# M36 and December dialogue

Sixteen spoken turns cover October 31 and the three December 12 endings. In *Open the Books*, Ada asks Mara’s permission off air. After `end_release` finishes, the broadcast uses the existing 3.680-second M30 deck excerpt. Emma’s original admission is “I took money to sign a piece of paper I knew was wrong.” [Directed recording sheet](m36-finales-and-epilogues.md#directed-recording-sheet) · [M30 tape](../public/audio/act-v/av_playback.ogg)

## Cast

| Character | ElevenLabs performer | Stable voice ID |
| --- | --- | --- |
| Ada Kline | Cameo | `Rm14i2uPTqCL0k0wW7KI` |
| Mara Venn | Emma | `dmWfLQZJq7wNPv9WmtiM` |
| Evelyn Cross and the WVB Civic newscaster | Hope | `WZlYpi1yf6zJhNWXih74` |
| Reva | Andrea | `wXZKk4EhEzHawTjXbicB` |
| Denny Rook | Boom Mike | `2UyW0L6yjNuo3ZH3XnoV` |
| Kian | Jesse | `rLl4PSDTzX3VHL4wjSFI` |
| First caller | Caty | `54Cze5LrTSyLgbO6Fhlc` |
| Second caller | Rob | `2ajXGJNYBR0iNHpS4VZb` |
| Third caller | Ruthie Jo | `MgqVq3OCTPeVHCEDr4HU` |
| Harbor office aide | Meaghan | `mrmaApeLxpgZi4RK7oGq` |
| Ferry clerk | Jason – Deep | `5twnJltlSSdyUY8dfVUR` |
| Waterfront lease dispatcher | Rusty Malone | `507tTFX0IPtqFzGd1CAL` |

The three callers, aide, clerk and lease dispatcher receive their first credits in these scenes. Caty questions the delay, Rob wants a trial, and Ruthie Jo holds onto the time her brother’s name was read. Jason gives the ticket clerk a dockworker’s everyday delivery. The original WVB Civic South Ferry schedule announcement in ElevenLabs History credits Hope, who also plays Cross in the campaign. [Campaign cast](act-v-m26-m30.md#performances) · [Original WVB station read](../public/radio/vo-wc-01-1.mp3)

## Edit and playback

Recorded December 4, 2026 in Google Chrome using the ElevenLabs native conversation editor, English Eleven v4, 50% stability and 75% similarity. Each editor turn was checked against its stable ID and directed text. The native exports are mono 44.1 kHz MP3 at 192 kb/s. The game masters are mono 48 kHz Opus at a nominal 96 kb/s. [Audio files](../public/audio/finale) · [Speaker and subtitle rows](../game/finale-dialogue.json) · [Cue timings](../game/finale-times.json)

| Cue | Scene | Seconds | LUFS-I | dBTP |
| --- | --- | ---: | ---: | ---: |
| `end_release` | M36A · Ada and Mara, off air | 4.202 | −18.98 | −2.40 |
| `end_calls` | E01 · Low Ward memorial radio | 10.577 | −18.94 | −2.47 |
| `end_terms` | M36B · Cross takes the file | 4.015 | −18.15 | −2.59 |
| `end_reva` | M36B · Reva on the receiver | 4.305 | −19.00 | −2.53 |
| `end_office` | E01 · Resident’s callback | 6.521 | −18.56 | −2.47 |
| `end_denny` | M36C · Conditional farewell | 4.270 | −19.07 | −2.20 |
| `end_clerk` | M36C · Ticket window | 2.297 | −18.47 | −2.51 |
| `end_news` | E01 · Far-shore shop radio | 5.375 | −18.41 | −2.56 |
| `end_dispatch` | E01 · Financed waterfront run | 3.295 | −18.10 | −2.83 |
| `end_crew` | E01 · Crew-owned waterfront run | 2.834 | −17.99 | −4.67 |

Ada’s booth stays dry enough to hear Mara draw breath. Her consent subtitle appears at 2.470 s on “No.” The harbor office holds 1.32 s between the aide’s last sound and Mara’s reply. Reva and the callers use the established 300–3,500 Hz telephone band. The waterfront sets use 220–4,200 Hz and the Civic bulletin uses 165–5,100 Hz. The game supplies the surrounding ambience.

The fifth field in each dialogue row is the start on its mission group’s edit clock. The timing file gives local subtitle starts and the decoded end of each cue. In E01 the memorial, office and far-shore cues belong to different endings. The two waterfront transmissions are lease alternatives.

## Local source and QA record

The source exports are in `artifacts/finale-voice/originals/` under their original filenames. The native session timestamps are 19:04:52 UTC for *Open the Books*, 19:05:24 for *Buy the City* and 19:05:36 for *Leave Before Dawn*. The office uses the 19:05:28 alternate. Denny’s “There’s a coat on the rail” comes from his 19:16:16 pickup. “Gets cold out there” comes from his 19:05:41 ferry reading. Both edits preserve the original exports. Source timecodes for each cut are in `artifacts/finale-voice/edit-decisions.json`.

Levels in the table were measured on the decoded game files. A local speech decoder recovered Denny’s full farewell, including “coat” and “Gets cold out there.” It also checked the other nine complete cues and the M30 admission. Every speaker, word and direction in the subtitle data agrees with the sheet. The cue and mission clocks agree to the millisecond. An independent speaker comparison ranked the credited archival voice first for every line by a returning principal and for the Civic bulletin. The campaign team handles in-game mix and checkpoint verification.
