# Act V · From the clinic run to Mara’s tape

**Local campaign build · December 4, 2026.** Continue a completed *Guest List* save, including either way of getting Sel’s pass. An unfinished delivery resumes at the clerk. Once the clerk has issued the pass, switch to Kian at a safe stop. A player with no cash can complete the entire sequence.

| Mission | Playable route and decision | What persists |
| --- | --- | --- |
| M26 · The Last Open Door | Sign at the landward door of Netmarket Ice. Bring the co-op window van around, stop for the patient and her mother, then drive the cold boxes and passengers to Low Ward. The day ledger ends the job. The night slip adds a Canal Street Market supply run. | Boarding assigns the group and boxes to that vehicle. Leaving the van on foot directs Kian back to it. A wreck restores the last safe load. The extra trip supplies the night clinic. |
| M27 · Closing Costs | Switch to Mara. Meet Cross at the Exchange in Charter, collect the originals at Crown Title in Vesper, and choose the staff exit or the guarded canopy. A claimant can physically turn Mara back. Deliver the copies to Ada at the Municipal Core radio desk. | Mara has the original escrow exhibits. Ada has copies beside the earlier records and Baird’s testimony. A blocked exit reopens both routes without duplicating the file. |
| M28 · Terms of Affection | Walk inside the Breakwater union hall. Offer Inez a ride in exchange for public cooperation, collect her at the curb and take her to her driver. Alternatively, decline at the empty chair and walk back out. | Inez’s decision is independent of the bay lease. Baird’s eligibility is fixed when this job ends and M29 opens. |
| M29 · Out of Town | Switch to Kian. Read Roz’s books against the older wage and shutter receipts. Keep the key and open for the dispatcher, or give Roz the key and join the crew at the shutter. Drive the Switchyard household to Mill Row. Take Baird’s household from Heron to the cottage beside the Company Row bus shelter. A spared Denny can help on the Heron leg. | The lease, Denny’s answer, Baird’s decision and each completed relocation survive Continue. Each group has a specific front door for the return journey in M34. |
| M30 · For the Record | As Mara, enter Ada’s private booth in Blackglass. Inspect the exhibits, start the recorder, then use the separate tape deck to hear Mara’s admission. Walk out onto Palace Street. | Ada keeps the sealed master, Mara keeps the papers, and the October 30 journal lists their position before Founders’ Night. |

**Names on the Wall.** After M20, Mara can bring paint to the Low Ward memorial. Once Baird is safe after M23, Mara can take her to the survivors and attend the gathering. Finish the gathering before M29 to give Baird the opportunity to testify in public. A later gathering keeps the visit, the current lodging address and Baird’s earlier decision.

## Performances

The five native ElevenLabs dialogue sessions were recorded in Chrome with character direction tags. The downloaded originals were retained. The local edit uses separate cues where the player can choose a branch. The line heard on Ada’s deck comes from Mara’s actual statement, with a narrower frequency range for the tape speaker.

| Performer in the game | ElevenLabs voice | Voice ID |
| --- | --- | --- |
| Kian | Jesse | `rLl4PSDTzX3VHL4wjSFI` |
| Mara | Emma | `dmWfLQZJq7wNPv9WmtiM` |
| Reva | Andrea | `wXZKk4EhEzHawTjXbicB` |
| Evelyn Cross | Hope | `WZlYpi1yf6zJhNWXih74` |
| Ada | Cameo | `Rm14i2uPTqCL0k0wW7KI` |
| Inez | Beth | `y3UNfL9XC5Bb5htg8B0q` |
| Roz | Lauren | `DODLEQrClDo8wCz460ld` |
| Denny | Boom Mike | `2UyW0L6yjNuo3ZH3XnoV` |

Roz uses Lauren for her first recorded appearance. The edit was mastered in two passes for a target of −18 LUFS and a −2 dBTP ceiling, delivered as mono 48 kHz Opus. The longest continuous performance in the game is the 18.13-second statement. [Dialogue and delivery tags](../game/act-v-dialogue.json) · [Edited cue timings](../game/act-v-times.json) · [Mastering script](../scripts/master-act-v.py)

The ten decoded delivery files measure −19.47 to −18.00 LUFS integrated. The highest true peak is −2.01 dBTP. The tape speaker is an edited 3.68-second excerpt of Mara’s performance.

## QA record

**In-game dialogue.** The clinic exchange starts when both passengers have boarded. During a normal-zoom in-app browser drive with the radio on, 80 voiced frames had median levels of −20.1 dBFS for Reva and Kian, −35.5 for the van and −55.1 for the street. In other scenes the median voice and street levels were −22.3 and −50.9 for Cross, −26.0 and −43.0 for Ada’s archive exchange, −19.4 and −41.7 for Inez, −22.1 and −41.6 for Roz and Kian, and −24.5 and −42.4 for the tape deck. These measurements come from the running game’s audio buses. [In-game meter](../scripts/regional-review/act-v-mix.ts)

**Visible play.** At Netmarket the two passengers walked into the van. Mara returned the staff badge at Crown Title and carried the original packet 164 metres on foot to Ada’s desk, where filing it advanced the story. Kian brought the two households to different doors. The Mill Row host waits at the second house. The Company Row cottage is beside the bus shelter. Mara started her statement in Blackglass and pressed Play on the separate in-game deck while the statement was still running. The excerpt waited its turn. After she walked into the rain and playback finished, the October 30 preparation journal opened.

**Save and branch coverage.** The mission tests stage the vehicle at each stop, run the regular interaction and passenger simulation, and restore serialized checkpoints. They exercise both five-mission branches, both pass sources, a wrecked clinic van, interrupted boarding, Baird’s early and late memorial visits, Denny’s offer and the independent Inez and lease choices. Separate continuous drives use steering, throttle and brakes through the ordinary traffic simulation. [Mission regressions](../tests/act-v.test.ts) · [Route clearance](../tests/act-v-roads.test.ts) · [Continuous driving rehearsal](../scripts/regional-review/drive-act-v.ts)

**Roads.** All 12 instrumented drives reached their curbs, covering 11,429 metres. Each began at its departure point, then used the player’s steering, throttle and brakes for the entire leg with ordinary traffic and vehicle damage enabled. The first Blackglass drive exposed a dashboard route that cut through fixtures beside Union Garage. With the physical obstacles included in the map, the sedan completed the drive at full health.

| Journey | Distance driven | Arrival health |
| --- | ---: | ---: |
| Netmarket to Low Ward | 2,669 m | 100% |
| Low Ward to the night supplier and back | 384 m each way | 100% both ways |
| Cross’s appointment to Crown Title | 2,811 m | 100% |
| Crown Title to Ada’s archive | 225 m | 100% |
| Archive to Breakwater hall | 854 m | 90% |
| Inez’s escort to the union driver | 782 m | 85% |
| Freight route sheets to the Switchyard pickup | 233 m | 100% |
| Switchyard to Mill Row | 984 m | 100% |
| Mill Row to Heron Acres | 353 m | 100% |
| Heron Acres to Company Row | 1,291 m | 98% |
| Union Garage to the recording booth | 459 m | 100% |

In a separate, continuous normal-zoom in-app browser run, Kian boarded both passengers at Netmarket, turned the loaded van around, crossed Bellwether County and drove into Low Ward. He parked after 2,684 metres with 100% vehicle health. The passengers walked around the existing clinic stretcher and the night-shift choice opened. The moving van measured −36.3 dBFS against −19.5 dBFS for the exchange. The local review drove through the regular player controls at a display cap of 12 fps.

The Mill Row handoff also advanced from the paved shoulder at normal zoom. In the furnished rooms, the hall’s empty chair triggered Mara’s refusal, offering Inez a ride triggered her escort, and leaving the booth after using the deck opened the preparation journal. The journal showed all five completed missions, both addresses, the witness decisions and the condition on releasing Mara’s tape.

All 59 cases passed across the Act V, road clearance, campaign-save, High Water and regional campaign suites. A separate title-screen Continue restored the completed Act V save. The journal put the three South Ferry options, available memorial visit and settled arrangements above the earlier job history.
