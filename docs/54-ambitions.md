# Ambitions

**Optional midgame stories · Full spoilers · VO awaiting recording**

After **M16 · Paid in Full**, Mara and Kian each get an opportunity to earn money doing something they did not believe anyone would pay them for. The work goes well. A further booking makes a different life briefly imaginable. Then a family event leaves them unable to continue, and that booking closes.

Each story has three short visits. There is no career ladder or repeatable performance income. The first paid work remains a real achievement after the opportunity ends. The player decides who keeps its physical reminder; neither choice repairs the loss or penalizes the character.

[Script and catalog](../game/ambitions.ts) · [Playable visits and persistence](../game/core/ambitions.ts)

## Kian · A Voice for Radio

Lena hears Kian on Roz's freight set and gets his number. She is casting a local hardware advert. Her portable booth in Vesper Radio's forecourt has acoustic baffles, a recording table and a take lamp. This is modest local work with an actual client, not a promise of celebrity.

Kian tries the read. Lena makes no guarantee: the client still has to pick it. When he returns, his ordinary voice has won the job. He records the spot and calls **Ash, his older brother**, before collecting the $120 envelope. Ash takes the piss, then asks Kian to leave side B of the cassette free for a football replay. They sound like brothers who expect to have this conversation again.

At the next booking Kian returns a family message. His mother tells him Ash has died by suicide; his aunt is with her. He calls Mara, then tries to finish the same ordinary hardware line. He knows it, but cannot get it out. Lena lets him stop. Kian gives up the booking, knowing the remaining spots will be recast. He asks her not to erase his first take.

| Visit | What the player does | Scene keys |
| --- | --- | --- |
| The audition | Meet Lena; pick up the copy; read at the microphone; keep the appointment card. | `amb_k_offer`, `amb_k_audition` |
| The paid take | Check in; record the spot; call Ash; collect the fee and cassette. | `amb_k_session`, `amb_k_take`, `amb_k_brother`, `amb_k_paid` |
| The booking closes | Return the family call; call Mara; try the read; hand back the booking; bring the cassette to Flat 4. | `amb_k_call`, `amb_k_news`, `amb_k_try_again`, `amb_k_cancel` |
| At home | Keep the cassette personally, or ask Mara to hold it. | `amb_k_home` / `amb_k_entrust` |
| A later visit | Deliberately return to the retained cassette. | `amb_k_memory` / `amb_k_memory_entrusted` |

The failed read uses the beginning of the copy the player already heard him perform successfully. Its ordinary words do the work; no new monologue is needed. Ash's death stays offscreen. There is no method, note, investigation, missed rescue opportunity or suggestion that Kian could have prevented it by playing differently. His mother reports what happened; his call to Mara asks for company instead of repeating the explanation.

**The lasting detail is side B.** Ash asked for the space casually. It remains blank. If Kian keeps the cassette, his later line is: “Side B. Still waiting for that match.” If he entrusts it to Mara, he notices that she left the other side blank. The earlier joke becomes an ordinary thing he can no longer finish.

## Mara · Both Names

Nia needs an opener for Saint Electric's small courtyard set. She heard Mara singing during their ride and offers a rehearsal. There is a modest riser, a monitor and room for a few people; Nia is offering seventy dollars, not a ticket out of Vesper.

Mara's first rehearsal is private. Nia marks a breath on the sheet. At the paid performance, the audience listens and Mara gets through the song. Her first question about the envelope is whether there are deductions. Nia wants her for the rest of the run. Mara takes the pen and writes **Mara Venn**, both names, underlining it twice.

Her father sees that name and calls the club's public number. They have never spoken. He compares her voice to her mother's; she briefly hopes he came to hear her sing. He wants three hundred dollars. Mara refuses further calls. That boundary does not make her ready to perform. At the microphone she starts the familiar lyric and cannot continue. Nia brings the band forward, and the venue gives the run back to its regular opener. Mara takes the marked sheet instead of letting it go in the bin.

| Visit | What the player does | Scene keys |
| --- | --- | --- |
| The rehearsal | Meet Nia; try the opening line; keep her marked rehearsal sheet. | `amb_m_offer` or `amb_m_offer_guarded`, then `amb_m_rehearsal` |
| The paid set | Check in; sing the short excerpt; collect $70 and put her full name on the next bill. | `amb_m_session`, `amb_m_song`, `amb_m_paid` |
| The booking closes | Answer her father; try the song; collect the sheet after the slot is reassigned; bring it to Flat 4. | `amb_m_call`, `amb_m_stage`, `amb_m_cancel` |
| At home | Keep the sheet personally, or ask Kian to hold it. | `amb_m_home` / `amb_m_entrust` |
| A later visit | Deliberately return to the retained sheet. | `amb_m_memory` / `amb_m_memory_entrusted` |

Nia has her own history with Mara. When `story.privacy === 'sold'`, her opening line makes clear this professional offer does not settle Mara's sale of her rehearsal-room address to Sel in M09. It is possible to value someone's voice while still distrusting them. The opportunity remains available, without rewriting that outcome or awarding forgiveness.

Mara's call ends with a firm refusal. The collapse appears in what happens when she next tries to sing, not in a diagnosis or a speech about her childhood. Nia's practical help cannot hold the booking indefinitely. The run is lost; there is no cheery rescheduling promise.

**The lasting detail is her name on the sheet.** Keeping it lets Mara remember the paid performance: “They went quiet on the second line.” Entrusting it to Kian leads to a different observation: “He left the name showing.” The sheet preserves the moment she was heard, along with the canceled booking. Neither response declares her healed or promises a new career.

## What the player controls

The player takes each appointment when ready and performs its physical steps. The bad news and lost bookings are authored outcomes, not grades for an audition or singing challenge. The player can decide where to leave the reminder afterward: their own landing table or the other lead's. The chosen custody is saved and determines the single physical keepsake's location and later exchange. Neither choice has a cash, trust or ability advantage.

There is no failure countdown. Exploring, taking other work or changing leads between visits does not kill Ash, trigger Mara's call or silently cancel either booking. Later appointments require departure and 180 seconds of eligible free roam, with no expiry. This gap lets the paid success exist as a separate part of play.

Walking away during a visit preserves that active visit. An explicit **leave action in the pause menu**, or recovery, suspends it at its saved step. Returning does not pretend an unheard exchange finished. Active rescues, unresolved confrontations and Founders' Night keep the invitations waiting.

Only the paid ad and paid set add to completed-job statistics. The audition, family news and putting an object away do not count as another job or award a completion bonus. Neither arc removes money already earned or adds a permanent performance penalty.

## Invitations and telephone callbacks

The first invitation and both later appointments produce saved pager entries, once per lead and visit. Discovery is deterministic after eligibility; it does not rely on the random encounter delay. A map marker appearing does not consume the page. Directions remain available until the visit begins.

Pager display text is written. The following script entries are the **spoken telephone callbacks** reached by returning those pages. Their `/ PHONE` speakers and future recording requirements are intentional.

| Appointment | Kian's callback | Mara's callback |
| --- | --- | --- |
| First invitation | `amb_k_callback_offer` | `amb_m_callback_offer` |
| Paid visit | `amb_k_callback_session` | `amb_m_callback_session` |
| Next booking | `amb_k_callback_next` | `amb_m_callback_next` |

## Continuity and recording

All participants are adults. Ash is Kian's older brother; the mother and aunt mentioned on the call belong to his family. Mara's younger brother **Eli still died in the 1989 flood**. This addition does not replace that history. Mara's father reaching her for the first time is new family information.

**All new VO remains unrecorded.** Runtime uses the authored captions. No nonexistent audio file, generated take or invented timing entry should be presented as a recorded performance. Keep acting directions out of subtitle text.

| Performer / scene | Direction |
| --- | --- |
| Kian, audition | The hardware copy is mundane. His humor covers the embarrassment of being evaluated for something personal. |
| Lena | A working casting contact listening for an ordinary believable voice. The client makes the selection. Sympathy later does not give her the power to hold its schedule. |
| Ash | Returning his little brother's teasing. He cares enough to want the tape, and still wants the other side for the football. No ominous delivery or added hints of crisis. |
| Kian and Ash | Keep the call brisk. Their easy interruptions and familiarity establish the relationship. Do not play it as a farewell. |
| Mother | Plain news over the telephone. Leave space before the answer. Her sister is with her; no account of how the death happened follows. |
| Kian, news and failed read | The same performer who could say the copy easily now struggles with its first few words. Stop the utterance; do not turn it into a crying monologue. |
| Mara supporting Kian | Practical presence. Her voice stays with him without offering a lesson. |
| Mara, rehearsal | The first line of `amb_m_rehearsal` is sung, tentative but in tune. Nia's note is useful musical direction. |
| Mara, paid set | Both lines of `amb_m_song` are sung more openly. These are original lyrics; record this short authored excerpt, not an additional full song. |
| Nia | A singer managing a small set, with her own schedule and limits. The guarded opening retains her anger about the key. Later care does not erase it. |
| Mara, payment | The question about deductions is reflex. Asking for the pen is the unusual moment. Let her enjoy putting down both names. |
| Father | Familiarity he has not earned. He uses a resemblance to her mother before asking for money. No villain voice. |
| Mara, father | Brief hope on “You heard me sing?” Her final refusal is firm. Keep the pause afterward. |
| Mara, broken opening | The start of `amb_m_stage` is an attempted sung lyric. She knows the words. Let the attempt fail before she asks for the band. |
| Keepsake exchanges | Close and ordinary. The custody choice changes what they say, not the severity of their grief. Leave the last observation alone. |

Mara, Kian and Nia retain their established performers. Lena, Ash, Kian's mother and Mara's father need casting when recording is requested. The six telephone callbacks are spoken material; their pager display text is not.

## Implementation and verification scope

The existing encounter ledger carries IDs `K13` and `M14`, independently of similarly numbered campaign missions. It retains visit progress, the first paid job, the closed booking, keepsake custody and the later recollection. The receipt for the paid visit remains the single payout boundary. No new top-level save version is required.

The final visit quiets the score and car radio while retaining street ambience. A later return to the keepsake offers one brief recollection. The other lead can see the physical object; it is not duplicated between tables. The Ambitions notebook retains the actual outcome and chosen custody. The gigs do not reopen or pay again.

Source inspection is permitted for this work. No tests, audits, CI jobs, browser review, game session or headless checks are added or authorized by this document. Release verification follows the repository's existing Pages workflow and the root instructions.
