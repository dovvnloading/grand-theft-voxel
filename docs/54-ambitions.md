# Ambitions

Optional midgame stories for Mara and Kian, available after **M16 · Paid in Full**. Each has three short visits: an opening, a small paid success, then a personal loss that closes the next booking. The player keeps a reminder afterward. These are finite personal stories, with no career ladder, celebrity meter or repeatable performance income.

The scripts and stable scene IDs live in [game/ambitions.ts](../game/ambitions.ts). **VO is written and awaiting recording.** No recordings or invented audio timings accompany this addition. The spoken text works as captions in the meantime.

## Kian · A Voice for Radio

A casting agent hears Kian on the dispatch set and sends an invitation to Vesper Radio. At the recording setup in its open forecourt, he tries a local hardware advertisement. He earns a proper session, a modest fee and another booking. His older brother asks for a copy for the car. Before the next recording, Kian returns a family call. His mother tells him his brother has died by suicide. He calls Mara, cancels the booking and goes home with the finished cassette still in his pocket.

| Visit | Player-facing beat | Scene IDs |
| --- | --- | --- |
| Opportunity | Meet Lena outside Vesper Community Radio; try the microphone; keep her card. | `amb_k_offer`, `amb_k_audition` |
| First success | Record the ad; collect the $120 fee and finished cassette. The next booking is real. | `amb_k_session`, `amb_k_take`, `amb_k_paid` |
| The call | Return for that booking; take the family call; speak to Mara; cancel; bring the cassette home. | `amb_k_call`, `amb_k_news`, `amb_k_cancel`, `amb_k_home` |
| Later | Handle the retained cassette. | `amb_k_memory` |

The brother exists in the happy part before the loss. His death is offscreen. There is no method, body, note, rescue countdown, player blame or investigation. Kian's earlier performance was good; he is grieving and cannot do this job. Do not turn the loss into a red mission-failed banner or pay a bonus for it. The already-earned fee remains his.

**The remaining object:** the good cassette, meant for his brother. Its later line is simply: “He never heard the good take.”

## Mara · One Good Room

Nia remembers hearing Mara sing and sends her an invitation to Saint Electric's stage entrance. They rehearse without an audience at the microphone in the open side passage. Mara later performs a short paid set, receives $70 and accepts another opening slot. She puts both names on the handbill. Her estranged father then calls for the first time. She briefly hopes he heard her sing; he wants money. At the microphone she cannot begin. Nia brings her away from it, and the venue books someone else. Mara takes the marked set list home.

| Visit | Player-facing beat | Scene IDs |
| --- | --- | --- |
| Opportunity | Meet Nia beside the stage entrance; rehearse without an audience; keep the rehearsal sheet. | `amb_m_offer`, `amb_m_rehearsal` |
| First success | Perform the short set; receive the $70 fee; put Mara Venn on the next handbill. | `amb_m_session`, `amb_m_song`, `amb_m_paid` |
| The call | Answer her father; return to the microphone; leave with Nia; learn the booking is filled; bring the set list home. | `amb_m_call`, `amb_m_stage`, `amb_m_cancel`, `amb_m_home` |
| Later | Handle the retained set list. | `amb_m_memory` |

Nia remains a singer with her own work and ambitions. This opportunity comes through their established acquaintance; Mara does not inherit Nia's role or venue. Her father's call turns an unusually vulnerable public moment into another demand. Show the impact in her inability to start, rather than a speech diagnosing her. The lost booking is final; it does not erase her talent.

**The remaining object:** the set list with her full name. Its later line is: “I used my real name. That was new.”

## Pacing and continuity

All participants are adults. Kian's older brother and the brief call with his mother are new family material. Mara's younger brother Eli still died in the 1989 flood; nothing here replaces that established history. Mara's first contact with her estranged father is new information.

Visits are appointments the player chooses to take. Exploring, switching protagonists or leaving an invitation waiting must not cause the family events offscreen or silently cancel a gig. A later visit follows a departure and a free-roam interval so the first success has room to settle. The actual loss and cancellation are authored scenes, not performance grades.

The ledger retains which visits occurred, the paid success, the final closure and the keepsake. Later callbacks refer only to the experienced story. They should be scarce and chosen by the player, rather than looping grief whenever someone gets into a car. No permanent ability penalty follows either arc. The main campaign and the other protagonist's ambition remain available.

### Written appointment callbacks

Initial discovery is a message with a destination, not an encounter occurring across the city. The character meets Lena or Nia only on arrival. The following one-line pages identify subsequent appointments without spoiling what happens there. They are written messages and are **not VO**.

| Message | Stable key |
| --- | --- |
| Lena confirms the first paid session at Vesper Radio. | `amb_k_callback_session` |
| Lena confirms the next spot at Vesper Radio. | `amb_k_callback_next` |
| Nia confirms the first paid slot at Saint Electric. | `amb_m_callback_session` |
| Nia asks Mara back to Saint Electric. | `amb_m_callback_next` |

## Recording directions

Keep the exchanges conversational. Let a silence carry what a second sentence would explain. Directions below are for recording; they are not subtitle text.

| Role / scene | Direction |
| --- | --- |
| Kian, first visits | Use his established friendly voice. The commercial is ordinary local work, not an announcer parody. At payment he is trying, unsuccessfully, to sound casual. |
| Lena | An adult working casting agent. Direct, attentive, pleased when the read works. She is not selling fame and does not become cruel when he cancels. |
| Kian's mother | An adult parent giving the news over the telephone. Speak plainly, with room before the answer. No added account of the death. |
| Kian, family call | His question is literal. “We just talked” is disbelief, not an explanation or accusation. Leave silence at the end. |
| Kian, news | He is getting the words out because Mara needs to know where he is. No dramatic scream and no added explanation. |
| Mara on Kian's call | Present and practical. “I’m here” is a promise to stay on the line. |
| Kian, cassette | Private and unperformed. Give the thought space afterward; no musical uplift. |
| Mara, rehearsal | The first line of `amb_m_rehearsal` is sung, tentatively but in tune. The remaining lines are spoken. |
| Mara, paid performance | Both lines of `amb_m_song` are sung, more openly than the rehearsal. They are original lyrics. Record this short authored excerpt for the scene; no full song is required. |
| Nia | Recognizes a good voice without making a discovery speech. Her concern after the call stays matter-of-fact. |
| Mara, payment | “They asked for me?” is an unguarded question. “Both names” is her decision to be seen. |
| Father | An adult estranged parent. Familiarity he has not earned; an ordinary request for money, without a villain voice. |
| Mara, father's call | A small opening on “You heard me sing?” Then let his answer end the exchange. |
| Mara, microphone | Quiet, frustrated, unable to start. She does not explain the whole call to Nia. |
| Home calls | Telephone perspective for the remote speaker, close perspective for the playable lead. Neither phone call requires the other protagonist to teleport to the scene. |

The established Mara, Kian and Nia performers should return when these lines are recorded. Lena, Kian's mother and Mara's father require casting at that time. Each spoken scene key can receive an audio master and measured turn boundaries later; do not manufacture timing entries or reference nonexistent files now. The four pager callback keys stay unvoiced.

## Verification scope

The runtime is in [game/core/ambitions.ts](../game/core/ambitions.ts). The existing encounter ledger carries IDs `K13` and `M14`; these are independent of the numbered campaign missions. First discovery bypasses the random encounter delay after M16. Later visits require leaving the previous scene and 180 seconds of eligible free roam, with no expiry. Active rescues, unresolved confrontations and Founders' Night defer invitations.

Leaving or recovery shelves the current visit without closing it. Save/Continue retains its stage and unfinished exchange. A caption interruption replays that exchange; only completion advances the scene. Existing per-visit receipts protect the $120/$70 payments from duplication. Earlier saves need no new top-level state or version migration.

The last visit quiets the score and car radio while preserving street ambience. Each keepsake stays on the Flat 4 landing and in its owner's Ambitions notebook. After leaving and spending time in the city, a deliberate return offers one short recollection. The other lead can see the physical object. The gigs do not reopen or pay again.

This addition does not add or expand tests, audits or CI jobs. No game session, browser playtest or headless check is authorized by this document. Release verification follows the repository's existing Pages workflow and the checks permitted by its root instructions.
