# The Pager Network

**Status:** implemented on `main` in `62ad336` (December 5, 2026). Sections 1–18 are the original design and implementation plan. [Appendix C · As built](#appendix-c--as-built) records the settled decisions, the shipped tunables and what was not built, and is current where they differ. Recorded pager thoughts for Mara and Kian were added after that appendix was written.
**Planned against:** `origin/main` at `63629e6` (December 5, 2026). File paths refer to that tree.
**Scope:** the owner’s brief: a persistent, optional communications network built around the pager, with the six example invitations and the design rule below. The owner sets the number of senders, messages, recorded lines and every tuning value. This plan names those choices (§17, §18) and does not fill them in.

> Missed pages shouldn't routinely punish players. The pager is an invitation to live in the city, not an obligation manager. *(owner’s design rule)*

---

## 1. The promise

Mara’s belt pager becomes the one place where the people of Vesper Bay reach her. A page is short and deliberately incomplete: a time, a number, a name and a few words. To learn what someone wants, she has to find a payphone and call. **The player decides whom to call back.** Some calls pay well, some are personal, and some lead nowhere much.

The network is not a new job system. It delivers what the game already has through one device with one look, one sound, one history and one verb: business regulars, rare-encounter appointments, the Bell Auto workshop, returned favors, criminal contacts, the second lead and the story’s own pages. It also cuts down how often the player has to check map icons and pause menus to find out what’s going on.

## 2. Pillars

1. **An invitation, not an obligation.** A page never starts, fails or ends anything by itself. Ignoring it costs nothing the player already had.
2. **One device.** Every message from a person reaches the player the same way, with the same presentation and history. The system that owns the opportunity, such as a business, an encounter or the workshop, stays the authority on what it means.
3. **True to 1998.** An alphanumeric belt pager on a local paging network, payphones and 555-01xx numbers. The pager has no map, no read receipts and no reply button. To answer, you call.
4. **Words before icons.** A page names a place the way people in the city would say it. A map route appears only when the player asks for one or after a call confirms a meeting.
5. **Wait for a quiet moment.** No page interrupts an authored scene, a pursuit, combat or an activity in progress. As docs/06 already says, the pager *"animates only when new job arrives, no persistent flashing."*

---

## 3. What already exists

The pager exists today, but only in scattered pieces. The plan joins them up. It does not start from zero.

### 3.1 The pager today

- `GameUI.notify(text, label = 'PAGER', duration = 5)` (`game/ui.ts`) drives a single toast (`#notification` in `game/ui-markup.ts`). Its heading always shows the pager pictogram. `game/main.ts` calls it 141 times with 106 different label expressions, from `PAGER · AUGIE` to `BAYLINK`, `SAVE NOTICE` and `ANIMAL ATTACK`. Every call passes its own label, so none relies on the `'PAGER'` default. Each call replaces the previous one, and nothing is kept.
- The `pager` audio cue (`fdbk-pager`, a 0.8 s belt-pager buzz in `game/city-audio.ts`, rate-limited in `game/audio.ts`) is played on 20 lines of `game/main.ts`, among them police scanner reports, transponder pings, Rampage offers, business arrivals, county travel and story pages.
- The session transcript (`GameUI.log`, 60 lines) feeds the atlas’s *Recent transmissions* list. It is cleared along with the dialogue and is never saved. The README tells players that *"the atlas also keeps recent transmissions if you miss a line"*.
- The pause overview already shows the payphone illustration (`display/payphone.webp`, `game/ui-pause.ts`) beside the current objective.

**The result:** the pager is everywhere but owns nothing. Its pictogram currently means "something happened", not "someone wants you".

### 3.2 Pages the story already sends

| Moment | Sender | Text (kept verbatim) | Source |
| --- | --- | --- | --- |
| P00 cancellation | Denny | NOT THAT FUCKING CAR. | `game/content.ts` (speaker `PAGER / DENNY`) |
| M03 payment | Denny | Breakwater guy just showed up. Says we’re family. For once the lights might stay on. | `game/m03-content.ts` |
| M05 invitation | Marr | KID. DISPATCH ARCHIVE, FRONT LOT. COFFEE’S ON ME. — L.M. | `game/m05-content.ts`; `m05_paged` in `game/core/mission05.ts` |
| The Late Drop | T | NICE WORK ON THE CROWN TRUCK. … PAYPHONE, CANAL ST MARKET. —T | `hx_paged` in `game/core/heist.ts` |
| Dead drops | Tally | TALLY · *n* OF *n* LEFT · *place* | `hx_drop_paged` in `game/core/heist.ts` |
| Fence installments | Augie | *amount* washed and paid. … | `ca_installment` in `game/core/armored.ts` |
| Finale pier | tone only | — | `ending_pager` in `game/core/finale.ts` |

`game/content.ts` also uses the speaker `PAGER` for a system message: *"Checkpoint restored. Your cash and story items are safe."* `GameUI.queueDialogue` already leaves `PAGER` lines unvoiced inside recorded scenes.

### 3.3 Phones already in the world

| Phone | Source |
| --- | --- |
| Street payphones: a lattice along the north–south roads north of Breakwater, at roughly every third crossing (Low Ward, Switchyard, Municipal Core, Blackglass, Crown Hill), plus the four harbor furniture sets in central Breakwater | `sidewalkFixtures()` in `game/sidewalk-fixtures.ts` (`foot-phone-*` colliders); `HARBOR_STREET_FURNITURE` in `game/city-content.ts` |
| Harbor Master payphone (P00) | `HARBOR_PHONE`, `game/content.ts` |
| Canal Street Market payphone (T) | `HEIST.payphone`, `game/heist.ts` |
| Mercer’s phone (Friday List, for Kian). It moves to Kofi’s counter once `story.mercer === 'moved'` | `fridayPhone()` and `FRIDAY.phone`, `game/friday-list.ts` |
| County exchange | `COUNTY_WORK.phone`, `game/county-businesses.ts`; `game/core/county-neighbors.ts` |
| The Other End (M07), harbor and garden phones | `game/rare-mara.ts`, `game/core/rare-mara.ts` |
| Story phones: Denny’s desk, motel room six, the 1989 dispatch telephone, Augie’s yard phone, the Act V yard phone, the finale phones | `game/people-like-us.ts`, `game/core/people-like-us.ts`, `game/high-water.ts`, `game/armored.ts`, `game/regions/act-v.ts`, `game/regions/finale.ts` |

The street set is already a shared world service: witnesses walk to the nearest one to report a crime (`routeToPhone` in `game/core/street-report.ts`). **Gap:** Breakwater outside its center has no street phone, so the South Ferry Terminal, Longshoremen’s Hall and Brine Ship Repair have none, and neither does most of Bellwether County (§8.2).

### 3.4 Systems that already create invitations

| System | What it offers | How the player finds out today | The pager’s role |
| --- | --- | --- | --- |
| Rare encounters (`game/core/rare-events.ts`) | First visits after 20–35 minutes of eligible quiet time; follow-ups are "promised appointments" | Only by driving near the site again | The encounter’s contact pages when a follow-up is ready. Proximity discovery stays as it is |
| Owned businesses (`game/core/businesses.ts`, `game/business-stories.ts`) | Open shifts rotate in a fixed order (`repeatable[record.repeats % length]`) with named regulars (Ellis Ward, Nella Pike, Sera Vale and others) | Pause → Local businesses, or the desk | Dispatch pages on behalf of the next regular, by name. The physical desk keeps authority (docs/41) |
| Repo dispatch (`game/dispatch-office.ts`) | Dispatch slips from Denny, or from Tess at Bell Auto from chapter 19 | Journal, or walking to the desk | The *"ordinary pager job"* from docs/09 |
| Bell Auto workshop (`game/workshop.ts`, `quoteWorkshop` in `game/core/workshop.ts`) | Fixed part prices for personal cars (`s.workshop.cars`). The engine group is gearing: `engine-torque` at $450, `engine-longleg` at $550 | Visiting | Tess pages a time-limited part offer |
| Street memory (`game/core/street-memory.ts`) | A resident Mara saved from a mugging or carjacking (`rescued`) may step in once, when she later returns on foot hurt or under attack: they turn the attacker around or dress her wound (`stepFavor`, chance-based), and `repaid` is set | Only by being there at the right moment | A thank-you by page, separate from the street rescue (decision 8) |
| Criminal contacts (heist, armored, the Rampage fixer, the crews in docs/40) | T, Tally and Augie already page; Rampage uses atlas **R** badges | Pages and atlas | Existing pages move into the inbox. Anything new is owner scope |
| Two leads (`game/protagonists.ts`) | No messages between the leads | — | Kian pages Mara |
| Venues and restaurants (Mercer Diner and others) | Places to eat and meet | Visiting | Acquaintances arrange to meet there |
| Night Work (`game/core/night-director.ts`) | Street leads within 110 m and a ◇ on the map | Driving | **Unchanged.** These are spontaneous street leads, not personal messages |
| Long events (branch `feat/long-events-build`, not on main) | Later chapters are appointments after 3–8 minutes of eligible time. *Return-visit discoverability* is a listed production gate, optional local rumors are its proposed fallback, and its dialogue plan already says *"pager messages remain written"* | Proximity | Once that branch lands, its appointments and rumors become pager sources under the same rules (§12.6) |

### 3.5 Story commitments the network must keep

- **P00 (docs/09):** the pager lights up with Denny’s cancellation. After the title card, *"Control returns on a small, uncomfortable silence, then an ordinary pager job."*
- **The June scene (docs/09):** *"The pager goes off. For once Mara lets it ring."* The story needs a page the player cannot answer in that moment.
- **December 12:** *"A familiar pager tone is not a mission trigger"* (docs/09). *"A familiar pager sounds once. Nobody gives Mara a job"* (docs/m36).
- **docs/06:** *"No side jobs execute during M31–E01."*
- **1998 is binding (docs/04, docs/40):** pagers and payphones, and no smartphones.
- **Kian:** nothing in the current content gives him a pager. Roz reaches him through Mercer’s phone (Friday List).
- **Pages belong to a lead:** `game/core/heist.ts` already prompts *"The page was for Mara · switch characters first"*.
- **No penalty for passing:** *"Passing an invitation does not cause an offscreen casualty"* (docs/rare-encounters).

---

## 4. The player’s experience

### 4.1 One evening

Mara signs off a repo at Rook & Venn. The pager buzzes against her hip and a small LCD slides up above the minimap for a few seconds: a regular at Cross Town has asked for her by name. She has other plans and keeps driving. Later a second page arrives, marked urgent: a number, Augie’s name and **CALL WHEN ALONE**. She parks beside a payphone on a Blackglass corner and steps out. The prompt reads *Return a page · 2 waiting*. She dials Augie, and the rain carries on while he talks. The cab regular will still be in the booking book tomorrow. She didn’t lose anything by passing on it.

### 4.2 The device

The canonical layout is the owner’s mockup:

```
VESPER TELECOM

23:47 — NEW MESSAGE 03
555-0148
URGENT · DENNY

CALL WHEN ALONE
```

- **Header:** the network name, or **OUT OF AREA** (§7.6).
- **Stamp row:** the time of receipt, taken from the HUD clock (§11.1), and the device message number: two digits as in the mockup, wrapping after 99.
- **Callback number:** 555-0100 to 555-0199 only, the range set aside for fiction. Each sender keeps one number for the whole game.
- **Tag row:** the urgency, if any, and the sender’s short name.
- **Body:** the message itself, uppercase, scrolling when it runs longer than the screen.

### 4.3 Reading

- **Glance (game keeps running):** the device slides up when a page arrives, holds long enough to read, then slides away. It never takes input, so the player keeps driving.
- **Device (paused, like the atlas):** opened with **P**, by holding **View** on a controller, or by tapping the header button or the glance. Shows a list and a detail view. Actions: *Keep*, *Clear*, *Route to nearest payphone*, and *Route to place* when the page names a place the source can resolve.

### 4.4 Calling back

Any working phone will do (§8). Walk up and press **E / Y / USE**, then choose a number. The phone dials, rings and is picked up. The call plays out in the world with captions, while traffic and rain continue. Walking away hangs up. The page stays unanswered, and that costs nothing.

### 4.5 What a call can lead to

A booking at a business, an appointment at a place and time, a held price, a returned favor, a piece of information, a conversation, or nothing at all: a busy signal, or someone who has already sorted it out.

### 4.6 When a page is missed

It sits on the device. It may lapse quietly when its window closes, and its time window counts only quiet free-roam time (§7.5). Any opportunity that also exists elsewhere, such as the business desk, a rare encounter’s site or a resident on the street, is still there.

---

## 5. Rules every page follows

These are invariants. Every source adapter must satisfy all of them before it ships.

| # | Rule |
| --- | --- |
| R1 | A page commits nothing. Only an action by the player commits anything: a call, an arrival or an interaction. |
| R2 | Ignoring or missing a page never costs money, standing, a relationship, health, an item or access. A sandbox opportunity may lapse. A critical-path story page never lapses. |
| R3 | No story progress is gated on reading a page. Story pages restate what the objective panel already shows. |
| R4 | A page never offers something its source no longer offers (§11.3). |
| R5 | Sandbox pages are held during authored scenes, pursuits (`wanted.phase !== 'clear'`), recovery, activities and M31–E01. Story pages are the beat, so they deliver. |
| R6 | One alert at a time. Pages queue, merge by opportunity (§7.4), respect per-sender and global pacing, and stop being generated once the unread queue is full. |
| R7 | Lapse windows count eligible quiet time, like `RareState.eligibleTime`. A busy evening of story missions never burns through the player’s pages. |
| R8 | Words before icons. No map marker for an unanswered page. A route appears only on request or after a confirmed meeting. |
| R9 | Calls are idempotent. A second call about the same opportunity never pays twice (§11.4). |
| R10 | A reload never re-rolls or re-delivers a page (§11.6). |
| R11 | Pages belong to a lead (§7.7). Kian cannot answer Mara’s pages. |
| R12 | Period-true. Uppercase LCD text, 555-01xx numbers, payphones, no smartphone affordances. Nothing may imitate M07 *The Other End*, whose wrong-number friendship is its own story. |

---

## 6. Senders: the brief mapped to the game

Each row reuses an existing system. "New writing" lists what the owner must approve before that source ships.

| Brief | Sender | Delivered when (existing state) | Calling back leads to | If ignored | New writing |
| --- | --- | --- | --- | --- | --- |
| *A previous taxi passenger needs another ride.* | Cross Town Cabs dispatch (Mina) on behalf of the regular in the **next** open shift | The business is owned, open shifts are unlocked (`record.chapter >= 1`), no shift is active, and the next `repeatable` mission’s first subject is a named regular | Mina confirms. *Route to place* leads to the cab office, and the desk starts the shift exactly as it does today | The shift stays on the board | A page template filled from `game/business-stories.ts` subjects, and a short confirmation call |
| *Tess found a cheap engine.* | Tess · Bell Auto | Mara has a personal car (`s.workshop.cars`) with no engine part fitted beyond factory gearing (`car.workshop.engine`) | Tess holds a gearing part at an offer price for a window. The player fits it at the counter as usual (`quoteWorkshop`) | The offer lapses with a closing line. Prices never go up | Offer terms and copy. The engine group holds gearing today, so a literal engine swap would be new content |
| *Someone you helped wants to repay the favor.* | The rescued resident (`residentName`) | `rescued(memory)`, Mara away from them (`visit === 'away'`), and the memory still exists (`retireResident` deletes it when the resident dies) | A one-time thank-you, recorded on the resident’s memory. The deed supplies the detail: the pay envelope or the car keys | Nothing. The street rescue in `stepFavor` can still happen | What the thank-you gives, and copy. The takes listed under docs/23’s *Neighborhood rescues and returned favors* may serve |
| *A criminal contact has a suspicious offer.* | T, Tally and Augie (existing). The Rampage fixer and the crews of docs/40 only if the owner adds them | Existing triggers | Existing flows, unchanged. T still rings the Canal Street payphone | Existing behavior | None for existing pages. Anything new is owner scope |
| *Kian leaves a message for Mara.* | Kian | Free switching is unlocked (after Friday List), Mara is in control, and Kian is idle | Owner scope: for example a short call, or an invitation to switch leads at a place | Nothing | Owner scope |
| *An acquaintance wants to meet at the diner.* | Existing acquaintances: rare-encounter contacts after their stories, People Like Us contacts | Relationship state from those systems | An appointment at Mercer Diner, or Kofi’s counter when `story.mercer === 'moved'`, inside a clock window. Arriving plays a short meeting | Re-offered later or quietly dropped | Owner scope |
| *Some lead nowhere particularly important.* | Background senders: misdialed pages, carrier notices | Lowest priority, only when nothing else is waiting | A short call or a busy signal | Nothing | Owner scope |
| Rare-encounter appointments (brief: *rare encounters*) | The encounter’s `RareDefinition.contact` | The existing follow-up predicate: `known && !completed && leftSite && eligibleTime >= nextAt`, with the owning lead in control | An optional confirming call. The encounter is offered on arrival, as it is today | Still offered by proximity | One page per follow-up |
| *An ordinary pager job* (docs/09) | Rook & Venn dispatch: Denny, or Tess from chapter 19 | A dispatch slip is ready (`dispatchVehicleReady` in `game/core/simulation.ts`) | Collect the slip at the desk, as today | The slip waits | One short template |
| Story pages (§3.2) | Denny, Marr, T, Tally, Augie | Existing beats | Unchanged | Unchanged. These never lapse | None |

**Not proposed:** paging for Night Work (spontaneous street leads), for city jobs (they keep the way players find them today), or for police and dispatch traffic (that is radio, §9.3).

---

## 7. Delivery: the switchboard

### 7.1 Two gates

- **Delivery gate (simulation):** `pagerQuiet(s)` decides whether a sandbox page may be delivered. It is built from the predicates the game already trusts, `rareAvailable(s)` and `cityCanStart(s)`, plus three conditions: not in the M31–E01 lockdown, not in the December epilogue, and inside the coverage area. Passive travel (Baylink rides, the county coach) **allows** delivery even though `cityCanStart` refuses it, because reading on the train is the right moment. Story pages bypass this gate.
- **Alert gate (UI):** delivery is recorded at once. The glance and buzz wait while a caption or recorded line is playing, a mission banner is up, or any menu is open. They then play.

### 7.2 Priority

Story first, then personal messages, regulars and appointments, then offers, then background pages. A higher-priority page can jump the queue but never cuts off an alert already playing.

### 7.3 Pacing (values in §18)

- At least a minimum quiet interval between alerts.
- A per-sender cooldown.
- After any activity ends, a grace period before the first sandbox page (docs/09’s *"small, uncomfortable silence"*).
- A cap on unread sandbox pages. At the cap, lower-priority sources stop generating rather than pile up.
- The pacing clock counts eligible quiet time, like the rare director’s `eligibleTime`, so menus and story missions never build up a backlog.
- Delivering, reading or lapsing a page never resets or extends the rare director’s shared quiet interval or any other source’s timer. The long-events plan makes the same promise for its rumors.

### 7.4 Message identity and merging

Each opportunity has a **stable key**, for example `story:m05-marr`, `business:taxi:repeat:7` or `favor:resident-213:1`. When a source offers a key that is already on the device, the entry is updated in place (new text and time, marked NEW again) instead of being added twice. Augie’s installments therefore update one entry rather than filling the memory.

### 7.5 Lapse and withdrawal

- **Lapse:** the sender’s window closed. The entry greys out and later scrolls off. It never produces a failure message. A later call may mention it in passing, and only kindly.
- **Withdrawal:** the source no longer offers it. The resident died, the shift was taken at the desk, the offer was used, or the story moved on. The entry archives silently. Calling that number gets a short *already sorted* line, never a dead line with no explanation.

### 7.6 Coverage

Vesper Telecom covers Vesper Bay and Bellwether County (owner decision, §17). On Saltwind Cay, and on the December far shore, the header reads **OUT OF AREA**. Pages wait and arrive on return, as paging networks of the time worked. In the December epilogue only the authored tone plays.

### 7.7 Which lead receives pages

Mara carries the pager (docs/01: *"nobody with a pager and a tow-yard key"*). While the player controls Kian, Mara’s pages are still recorded, but no alert plays. The header pager button keeps a quiet count, and switching back to Mara plays one summary alert. **Kian’s own messages are an owner decision (§17)**:

- (a) None in the first release. Kian keeps Mercer’s phone, as in Friday List. **Recommended default.**
- (b) Handwritten "While You Were Out" slips held at Mercer’s counter.
- (c) A pager of his own.

### 7.8 Story lockdowns

During authored beats and M31–E01, only story pages deliver. Sandbox sources pause their clocks, so nothing lapses while they are locked.

---

## 8. Calling back: the payphone network

### 8.1 Phone registry

Build the list once, at world creation, from data that already exists:

- the `phone` props from `sidewalkFixtures()`;
- the `HARBOR_STREET_FURNITURE` phones;
- the named public phones: the Harbor Master payphone, Mercer’s phone (wherever `fridayPhone()` puts it) and the county exchange.

A phone a story is using is excluded for as long as that story holds it. Examples: the Canal Street payphone while T’s page is live, M07’s phones during its visits, and Mercer’s phone during Friday List. Private story phones (Denny’s desk, motel room six, the yard phones) are never callback phones.

### 8.2 Coverage audit and gap fill

Run a read-only audit of the placement data, and list every district and regional destination with no phone within walking reach of its main streets. Fill each gap with a fixture at an existing public place, for example the ferry terminal, the union hall, the ship-repair gate, the county coach shelter or the Latchford weigh office. Use the spacing rules in `sidewalk-fixtures.ts` (`clearSite`, supply-site clearance, `unoccupied`). Final sites need owner and art review.

### 8.3 The interaction

1. **Prompt:** on foot, within reach of a registry phone, with at least one callable page for the active lead, the prompt reads *Return a page · N waiting*. In `interactionPrompt` (`game/core/simulation.ts`) it ranks after every story, activity, venue and service prompt and before vehicle entry. In blocked states it gives a reason, in the style of `game/core/city-life.ts` (*"Lose the tail before using the service"*).
2. **Dial:** a paused chooser with the same focus trap and controller navigation as the other menus. It lists each callable page with sender, number and age, plus *Hang up*.
3. **Call (game keeps running):** coin, dial tone, the number’s DTMF digits, ringback, pickup. Captions use the existing speaker convention (`NAME · PHONE`), so mastered takes get the handset treatment. When the source offers a choice (*accept* / *not tonight*), the call presents it. Walking away, damage, or a pursuit starting ends the call without committing anything.

### 8.4 CALL WHEN ALONE

A sender marked private can only be called back when Mara has no passenger, companion or escort with her and no pursuit. The prompt says why when the call isn’t possible. This is the mockup’s line put to work, at almost no cost (decision 18).

### 8.5 Call outcomes

| Outcome | Owner of the result |
| --- | --- |
| Booking (open shift reserved for a named regular) | `game/core/businesses.ts` |
| Appointment (place and optional clock window) | Pager appointment record, with the meeting content supplied by its source |
| Held price | `game/core/workshop.ts` |
| Favor | `game/core/street-memory.ts`: a one-time thank-you flag on the resident’s memory. Any reward is paid through existing paths |
| Information or conversation only | Pager (marks the page answered) |
| Busy, no answer or already sorted | Pager (withdrawn entries, background senders) |

### 8.6 Appointments

An appointment is a place plus an optional window on the world clock. One city day lasts 48 real minutes (`game/world-clock.ts`). Following the long-events rule, a window must never make the player wait through a full in-game day, and it counts eligible time. Arriving triggers the meeting. Missing it re-offers the meeting or drops it quietly. Several appointments can exist, but only one is routed at a time.

### 8.7 Telephone audio

Procedural, so it needs no new files: DTMF tone pairs from two oscillators, ringback and busy cadences, and handset clicks. Caller lines use the established handset band of 300–3,500 Hz (`style_of` in `scripts/master-late-drop-voices.py`; docs/23). The radio ducks through `radioPriority`, and the street stays audible because the call is outdoors.

---

## 9. Presentation

### 9.1 HUD

- **Glance:** sits above the minimap on the left edge, like a pager clipped to a belt, and appears only while alerting. How long it holds scales with text length and subtitle scale. No looping animation and no persistent flashing. It never covers subtitles or the interaction prompt. On compact and touch layouts it collapses to one header line.
- **Unread indicator:** a pager icon button in the header beside the map button, showing a static count. It opens the device for mouse and touch players.

### 9.2 Device screen

A list (newest first, with NEW, URGENT and KEPT markers; lapsed entries greyed) and a detail view (full text, sender, number, time, whether a callback is needed). The actions from §4.3 plus *Close*. Pausing, like the atlas and the other child screens (`screen()` in `game/main.ts`).

### 9.3 Separating pages from notices

The pager pictogram has to mean "a person". The toast stays, but each notice family gets its own pictogram:

| Family | Current labels (examples) | New surface |
| --- | --- | --- |
| Personal pages | `PAGER · AUGIE`, `PAGER · T`, `PAGER / DENNY`, story `PAGER` lines, business bookings outside a shift | **Pager** |
| Radio and dispatch inside an activity | `CITY DISPATCH`, `DISPATCH`, `POLICE DISPATCH`, `POLICE SCANNER`, `TRANSPONDER`, business dispatch during a shift | Toast with a radio pictogram |
| System | `SAVE NOTICE`, `SAVE UNAVAILABLE`, `PERFORMANCE`, `SHIFT RESUMED`, *Checkpoint restored* | Toast with a system pictogram |
| Places and services | `BAYLINK`, `BRASS & IRON`, `OPEN DOORS`, venue names, `SALTWIND CAY`, `BELL AUTO` | Toast with that place’s existing sign |

Phase 1 sorts all 106 label expressions in `game/main.ts` into these families. `notify()` also loses its `'PAGER'` default. No call relies on it today, and removing it keeps it that way. Code that checks labels, such as `clearYardNotice()`, keeps working.

### 9.4 Visual specification

- **Body:** graphite plastic in `--ink`, `--surface` and `--raised`.
- **LCD:** warm paper grey from the `--paper`, `--muted` and `--dim` family, with graphite characters.
- **Accents:** crimson (`--accent`) for NEW, URGENT and the alert LED. This matches docs/interface-art’s two-ink release grade, with graphite for structure and crimson for alerts.
- **Backlight:** a warm white glow at night (`worldClock(...).night`). It stays on steadily under reduced flashes.
- **Forbidden by AGENTS.md:** a green-blue LCD tint, teal, gold or brass in any part of the device.
- **Optional illustration:** a device illustration can go through the interface-art pipeline. Live text is drawn separately so contrast never depends on the image.

### 9.5 Sound and haptics

- **Buzz variants:** tone, vibrate and urgent. In a car it rattles against the seat; on foot it buzzes at the hip. It follows master volume.
- **Controller rumble:** Gamepad `vibrationActuator`, behind a setting, using the same `try/catch` guard that `game/input.ts` uses when an embedding policy blocks the Gamepad API.

### 9.6 Accessibility

- Subtitle scale applies to the LCD and the device screen.
- A polite live region announces each page in words, for example *page from Denny, urgent, call when alone*.
- Full keyboard and controller navigation.
- Reduced motion turns the slide into a cut, and reduced flashes keeps the LED steady.
- NEW and URGENT are always written as words, never shown by color alone.

### 9.7 Input

| Device | Binding |
| --- | --- |
| Keyboard | New remappable `pager` binding (`BindingAction` and the label table in `game/ui.ts`), default **P**, which is free today. Like **T** and **B** in `game/input.ts`, the default gives way if the player has assigned **P** to another action |
| Controller | **Hold View** opens the pager, and a **tap** still opens the atlas, now firing on release. Every other button is already in use. If the hold feels wrong in review, the fallback is a pager tab inside the atlas (owner decision) |
| Mouse and touch | The header pager button, or tapping the glance |
| In the device | The existing `onNavigate`, `onActivate` and `onBack` paths: arrows, D-pad or stick; Enter or A; Esc or B |

---

## 10. Map, journal and handbook

- **Atlas:** no markers for unanswered pages. Routes appear only for *Route to nearest payphone*, for *Route to place*, and for the routed appointment. The destination label uses the existing waypoint override pattern (`storeWaypoint`, `workshopWaypoint`, the helipad waypoint in `game/ui.ts`), so the story objective’s title is never replaced.
- **Journal:** Pause → Missions & Objectives stays the story record. The Friday List entry’s `PAGER` status becomes `MESSAGE`, because that was a call to Mercer’s phone.
- **Pause menu:** the command list (`commands` in `game/ui-pause.ts`) gains a *Pager* entry beside *Street atlas* and *Radio dial*.
- **Field guide (`game/ui-handbook.ts`):** a pager entry explaining how pages arrive, how to call back, and that missed pages never cost anything.
- **README:** add a Pager row to the controls table.

---

## 11. Data, saves and consistency

### 11.1 State

```ts
// game/pager-types.ts (sketch)
export type PagerStatus = 'new' | 'read' | 'answered' | 'lapsed' | 'withdrawn';
export interface PagerMessage {
  key: string;          // stable opportunity key, e.g. 'business:taxi:repeat:7'
  serial: number;       // shown as NEW MESSAGE 03; display wraps, the key is the identity
  owner: Protagonist;
  sender: string;       // roster id → short name, 555-01xx number, voice, privacy
  at: number;           // simulation seconds at receipt
  stamp: string;        // HUD clock text at receipt, frozen ('23:47', or the HUD's word during story mornings)
  urgent: boolean;
  text: string;         // body exactly as delivered; never re-templated afterwards
  status: PagerStatus;
  kept: boolean;
  callback: boolean;
  quietAt: number;      // eligible quiet time at receipt, for lapse windows (R7)
}
export interface PagerState {
  version: 1; rng: number; serial: number;
  quiet: number;        // eligible quiet seconds, the pacing clock
  messages: PagerMessage[];
  senders: Record<string, { lastQuiet: number; count: number }>;
  appointments: PagerAppointment[];
  revision: number;
}
```

Use one helper for the HUD clock and the pager stamp. `game/ui.ts` shows `MORNING` instead of a time during some story mornings and derives the HUD date from story state, so the two must never disagree.

### 11.2 Where it lives

`GameState.pager` is serialized beside `street` at the top level of the save. It "travels with play time" like street memories (`serializeSave` in `game/core/save.ts`), so restoring a checkpoint never re-delivers or un-delivers a page.

`readPager` follows the codebase’s pattern for optional save blocks:

- an absent block gives a fresh state, so `SAVE_VERSION` stays 1;
- keys are checked against per-source patterns, counts are bounded, serials must only increase, and statuses come from the enum.

`game/storage.ts` validates the exact bytes before it rotates the three slots, so a block the reader rejects would stop every save, not only the pager’s. The writer therefore clamps what it writes (memory size, text length, key patterns) and can never produce such a block. What an invalid block does on load is decision 16: fail the slot, as the nutrition and wardrobe readers do (loading then falls back to an older slot), or reset only the pager, which holds no authoritative progress (§11.3).

Main’s save-trigger pattern gains `pager.revision`, next to the existing rare, street and business revision checks in `inventoryNeedsSave()`.

### 11.3 The source decides

The pager stores what it delivered and what the player did with the device. What a page *means* is derived from its source each time the device or a phone looks at it, through `open(s, key)` (§12.3). On load, any entry whose source no longer offers it becomes *withdrawn*.

### 11.4 Transactions

Any call outcome that changes money, items, records or story state works like this:

1. The source system applies the change through its own code path, which already clamps cash.
2. It records a ledger id when it pays. Add a bounded `pager_…` family to the ledger pattern in `decodeSave` only for a payout that has no existing system id.
3. It captures the checkpoint in the same tick, as rare encounters do with `commit`.

The pager stores only that the call happened.

### 11.5 Restoring a checkpoint

| Situation | Result |
| --- | --- |
| A page was delivered, then the player restored an earlier checkpoint | The page stays. Its source re-derives its status. If the story emits it again, the same key prevents a duplicate |
| A call reserved a shift, then the player restored to before it started | The business record rolls back and the page reads as open again. Money never moves twice |
| A favor was redeemed by phone, then the player restored | The redemption was captured at call time, so the favor is neither lost nor paid twice |
| A story retry re-arms a page (for example M05) | Same key, refreshed and marked NEW |

### 11.6 Determinism

The pager uses its own random stream, seeded from `s.seed` the way `createRareState` does. It never draws from shared random state, so existing seeded runs and playthroughs are unaffected. A chosen page is never re-rolled, which is the same promise the rare director makes.

### 11.7 Size and migration

- **Size:** the device memory is bounded. Kept messages count against it, and lapsed and withdrawn entries go first. The pager must stay a small fraction of the 768,000-character save limit in `decodeSave`.
- **Migration:** existing saves start with an empty pager and no invented history. In a new game, Denny’s P00 cancellation naturally becomes message 01.

---

## 12. Architecture and integration

### 12.1 New modules

| File | Responsibility |
| --- | --- |
| `game/pager-types.ts` | State, message, source and appointment types |
| `game/pager-content.ts` | Sender roster (short name, 555-01xx number, privacy flag, voice), templates and call scripts as data |
| `game/core/pager.ts` | Delivery gates, pacing, queue, merging, lapse and withdrawal, phone registry, call state machine, appointments. No DOM access |
| `game/core/pager-save.ts` | `snapshotPager` and `readPager` |
| `game/ui-pager.ts` and `game/pager.css` | Glance, header indicator, device screen and dial chooser |
| `game/telephone-audio.ts` | Procedural DTMF, ringback, busy and clicks |

### 12.2 Changes to existing files

| File | Change | Risk |
| --- | --- | --- |
| `game/core/types.ts` | `GameState.pager` | Low |
| `game/core/simulation.ts` | Create the state; call `stepPager` in `stepGame`; payphone prompt and interaction in `interactionPrompt` and `interact`, in both the Mara path and the Kian path | **Medium.** The prompt chain is long and order-sensitive |
| `game/core/save.ts` | Serialize, read, restore; `readStreet` accepts the favor flag; ledger pattern only if needed | **Medium.** Strict validation |
| `game/main.ts` | One `pagerEvent()` handler like `crownEvent()`; revision-based saving; `pager` screen; input hook | Medium |
| `game/input.ts` | `pager` binding; controller View tap or hold | **Medium.** Changes when the atlas opens on a controller |
| `game/ui.ts`, `game/ui-markup.ts`, `game/interface.css` | Screen type, header button, glance mount, `notify()` families | Low to medium |
| `game/audio.ts`, `game/city-audio.ts` | Buzz variants, telephone bus | Low |
| `game/ui-map.ts` | Payphone and appointment routes | Low |
| Story emit sites (`core/mission05.ts`, `core/heist.ts`, `core/armored.ts`, the prologue content, `core/finale.ts`) | One `deliverPage(...)` call beside each existing emit. Their stages, prompts and objectives are untouched | Low |
| Sandbox sources (`core/rare-events.ts`, `core/businesses.ts`, `core/workshop.ts`, `core/street-memory.ts`, `dispatch-office.ts`) | A small adapter each (§12.3) | Low each |
| `game/mission-journal.ts`, `game/ui-pause.ts`, `game/ui-handbook.ts`, README | Status copy, the pause entry, the Field guide entry and the controls row | Low |

### 12.3 Source adapter

```ts
export interface PagerSource {
  id: string;
  /** Pure: what this source would page about right now, from its own state. */
  offers(s: GameState): PagerOffer[];
  /** Pure: is a delivered key still meaningful? False withdraws it quietly (R4). */
  open(s: GameState, key: string): boolean;
  /** Runs only from a phone and only when open; commits through the source's own hooks (§11.4). */
  call?(s: GameState, key: string, hooks: PagerCallHooks): PagerCallResult;
}
export interface PagerOffer {
  key: string; sender: string; owner: Protagonist; text: string;
  urgent?: boolean; callback: boolean; priority: 'story' | 'personal' | 'offer' | 'texture';
  lapseAfter?: number; // eligible seconds; absent = never lapses (story)
}
```

**Definition of done for a source:**

- copy approved by the owner;
- R1–R12 hold;
- `open()` covers every way the opportunity can end;
- `call()` is transactional;
- lapse behavior is defined;
- ownership and coverage are handled;
- map behavior is defined;
- the voice decision is recorded;
- the handbook is updated if the player-facing rules change.

### 12.4 Step order and performance

- **Step order:** call `stepPager` after `stepRareDirector`, `stepBusinesses`, `stepNightDirector`, `stepCityCrime` and `stepRampage` in `stepGame`, so every source has settled for the tick.
- **Cadence:** sources are polled on a fixed cadence of eligible time, not every frame.
- **Allocation:** no per-frame allocation.
- **UI:** redraws only when `pager.revision` changes.
- **Audio:** telephone audio nodes are created per call and released when it ends.

### 12.5 Events

`pager_received`, `pager_lapsed`, `pager_withdrawn`, `pager_call_started`, `pager_call_line`, `pager_call_ended`, `pager_out_of_area` and `pager_in_area`. Chapter-select and review entry modes (`?chapter=…`, `?review=…` in `game/main.ts`) keep sandbox sources off unless the mode opts in.

### 12.6 Work in flight

`feat/long-events-build` changes `game/ui.ts`, `game/ui-rare.ts` and `game/render/rare-events.ts`. Two things reduce conflicts with it:

- keep the pager UI in its own module and limit `game/ui.ts` to hooks;
- land after that branch, or rebase over it.

The two plans also meet in content. The long-events dialogue plan already lists *pager messages* as written text, its implementation plan proposes optional rumors as a discoverability fallback, and it promises that rumors never push back the shared quiet interval (§7.3). Once that branch merges, its appointments and rumors register as pager sources, so the city keeps one set of delivery rules and nothing reaches the player twice.

---

## 13. Delivery plan

Each phase is a reviewable pull request of its own, or a small set of them. The only automatic check is the TypeScript job (AGENTS.md).

| Phase | Scope | Done when |
| --- | --- | --- |
| **0 · Decisions** | The owner settles §17 and §18 | Answers recorded in this document |
| **1 · The device** | State, save, glance, device screen, input, buzz variants, notice families. Existing story pages (§3.2) move into the inbox with their current words | Every existing page appears on the device verbatim. Story stages, prompts and recorded-scene timing are unchanged. Old saves load with an empty pager. Nothing becomes a page by accident |
| **2 · Payphones** | Phone registry, coverage audit and gap fill, prompt, dial chooser, in-world call, telephone audio, CALL WHEN ALONE, *Route to nearest payphone* | Every district and regional destination has a reachable phone. Story phones are never double-booked. Hanging up commits nothing |
| **3 · Sandbox sources** | One pull request per source, in an order the owner chooses. Suggested order, starting where the data is already written: rare appointments, business regulars, dispatch slips, Tess, favors, offers, Kian, diner meetings, background pages | Each source meets the definition of done (§12.3) |
| **4 · Voice and finish** | Recorded calls within the owner’s scope, handbook, README, accessibility pass | Captions match the takes. The mix sits under the existing loudness targets |
| **5 · Verification and release** | §13.1 | The owner approves any publish explicitly |

### 13.1 Verification within project rules

- **Allowed without asking:** `npm run typecheck`, tracing callers for each touched path, and comparing inputs and expected outputs for the gates, pacing, merging and save reader.
- **Needs the owner’s explicit instruction and approval** (each is a headless task): running the existing suites the change touches, with `--test-concurrency=1` on this machine: `campaign-save`, `storage`, `street-memory`, `input`, `simulation`, `prologue`, `courtesy-call`, `people-like-us`.
- **Needs the owner’s approval before anything is written:** new tests or assertions. Candidates are a save round-trip, restoring a checkpoint across a call, and pacing invariants.
- **Can only be judged in the running game,** and so needs the owner’s instruction and approval before any session: whether the buzz is audible over rain, traffic and radio; whether the LCD is readable at gameplay zoom on desktop and on touch; and whether the hold-View timing feels right.
- **Publishing:** nothing goes to `main` or Pages without the owner’s explicit approval of that change and that destination.

---

## 14. Edge cases

| Case | Behavior |
| --- | --- |
| A page arrives during a recorded line | Delivered now. The alert waits for the line to end (§7.1) |
| A pursuit or damage during a call | The call ends. Nothing commits unless it had already committed |
| Kian at a phone while Mara has pages | *The pages are on Mara’s pager* |
| The resident who paged was later killed (`retireResident`) | The page is withdrawn and the number gets no answer, without comment |
| The shift was started at the desk before calling | Withdrawn. Calling gets Mina’s *already on the board* |
| A story phone sits next to a street phone | The story prompt wins by order in the chain |
| The player is on a train, a coach, a boat or in a helicopter | Pages arrive. Calling back needs a phone on foot |
| Saltwind Cay, the December far shore | OUT OF AREA. Pages wait, and only the epilogue’s authored tone plays |
| The June scene ("lets it ring") | An authored page arrives and the scene ignores it. It stays on the device afterwards |
| Restoring an older save slot | That slot’s pager state comes with it. There is a single source of truth |
| The device memory is full | Lapsed and withdrawn entries go first, then the oldest read entries. Kept messages are never dropped |
| A long message | The LCD scrolls. The detail view shows the full text |
| A page names a place the player has not discovered | The words stand. *Route to place* still works, because the city already knows the place |
| A chapter-select or review entry | Sandbox sources are off (§12.5) |
| Repeated calling and hanging up | Calls are idempotent (R9) |
| A player who never opens the pager | The game stays fully playable, because story pages restate existing objectives (R3) |

---

## 15. Writing and voice

- **Pager copy:** uppercase and terse. Each sender has a recognizable sign-off (Marr’s *— L.M.* and T’s *—T* set the pattern). Profanity follows existing content. Use 24-hour stamps to match the HUD. Bodies are written in the sender’s own voice.
- **Templates over prose:** where the data already exists (business subjects and places, resident names, rare contacts), pages are templates that fill in from it. Nothing is generated at runtime.
- **Voice, following AGENTS.md and the dialogue-scope memory:**
  - The callbacks work completely as text first.
  - Before any recording, check the takes on disk, for example Denny, Tess, Kian, T, Augie and the residents’ "Returning the favor" lines.
  - Edit copies for level, timing and excerpts, and keep the originals.
  - Record only lines that are specifically needed and within the owner’s approved scope, using the established cast in docs/23 and the session memories.
  - Use Auto-tag in ElevenLabs.
  - Master through the existing phone perspective.
- **Quantities:** the owner sets how many senders, pages and recorded calls exist. This plan proposes none.

---

## 16. Risks

| Risk | Mitigation |
| --- | --- |
| Notification fatigue | Pacing, merging, an unread cap, quiet gates and a silent setting (§7.3) |
| A page contradicts the world | Status derived from the source, withdrawal, a frozen delivered text and a polite *already sorted* (§11.3) |
| Save damage or bloat | Additive block, validated reader, bounded memory (§11.2, §11.7) |
| A pager bug blocks saving, because `game/storage.ts` validates the bytes before rotating slots | The writer clamps everything it writes. Decision 16 sets what an invalid block does on load (§11.2) |
| HUD clutter | One glance surface, header indicator, no persistent flashing (§9.1) |
| Controller atlas latency from the hold-View tap | Review in the game. The atlas tab is the fallback (§9.7) |
| Story beats break | Story pages only add a `deliverPage` call. Stages, prompts and timings are untouched (§12.2) |
| Changes to seeded runs | A separate random stream (§11.6) |
| Merge conflicts with long events | A separate UI module, and sequencing (§12.6) |
| Palette violation | Explicit tokens. No green-blue LCD, teal, gold or brass (§9.4) |
| Content scope creep | Each source ships behind owner-approved copy and quantities (§13, §15) |

---

## 17. Decisions for the owner

| # | Decision | Recommendation |
| --- | --- | --- |
| 1 | Which brief examples and sources go into the first release, and in what order | Phases 1–2 first, then rare appointments and business regulars, because their data is already written |
| 2 | Kian’s channel (§7.7) | (a) none at first |
| 3 | Move the existing story pages into the inbox (§3.2) | Yes, with their words unchanged |
| 4 | Move system notices off the pager pictogram (§9.3) | Yes |
| 5 | Controller binding: hold View, or an atlas tab (§9.7) | Hold View, subject to review |
| 6 | Coverage area and out-of-area behavior (§7.6) | Vesper Bay and Bellwether County. Pages wait outside the area |
| 7 | Tess’s offer: which parts, what price, how long. A literal engine swap would be new content (§6) | Owner sets |
| 8 | Favors: a paged thank-you separate from the street rescue, or one that uses up the same `repaid` flag, and what it gives (§6) | Separate, so the street rescue can still happen. What it gives is the owner’s call |
| 9 | Which criminal contacts page beyond T, Tally and Augie | Owner sets |
| 10 | Appointments: lapse, or re-offer (§8.6) | Re-offer once, then drop quietly |
| 11 | Whether a payphone call costs money | No charge. Keep the coin sound |
| 12 | Device art: CSS only, or an illustrated body (§9.4) | Start with CSS. An illustration can come later |
| 13 | Recorded calls in the first release, or text only (§15) | Text first, then voice by owner scope |
| 14 | A phone in Flat 4 as a home callback point | Owner sets |
| 15 | The §18 values | Owner sets |
| 16 | What an invalid pager block does on load: fail the slot (the codebase norm) or reset only the pager (§11.2) | Reset only the pager, with a warning in development builds. It holds no authoritative progress |
| 17 | Exceptions to R2. The brief says missed pages shouldn’t *routinely* punish; this plan makes that absolute | Absolute for sandbox pages. Any authored exception is the owner’s to add |
| 18 | Whether CALL WHEN ALONE is enforced at the phone (§8.4) or is only flavor text | Enforce it, with the reason in the prompt |

---

## 18. Tunables

Every value is owner-set, and none is chosen in this plan. Each one lives in `game/pager-content.ts` so tuning never touches logic.

| Tunable | Controls | Constraint |
| --- | --- | --- |
| `alertGap` | Minimum eligible quiet time between alerts | Long enough that the next page never lands on top of the last |
| `senderCooldown` | Minimum time between pages from one sender | — |
| `activityGrace` | Silence after an activity ends | docs/09’s "small, uncomfortable silence" |
| `unreadCap` | Unread sandbox pages before generation pauses | — |
| `memory` | Device capacity | A small fraction of the save limit (§11.7) |
| `glanceHold` | How long the glance stays up | Scales with text length and subtitle scale |
| `lapse` per source | Window before a sandbox page lapses | Counts eligible time only (R7) |
| `appointmentWindow` | Width of a meeting window on the clock | Never requires waiting a full in-game day (§8.6) |
| `holdView` | How long View must be held to open the pager | Short enough that the atlas tap feels the same |
| Settings | Alert style (tone, vibrate, silent) and controller rumble | Saved with the other settings |

---

## Appendix A · Device states

| State | Header | Body |
| --- | --- | --- |
| Idle | VESPER TELECOM | Clock, and the count of unread messages |
| Alert | VESPER TELECOM | The mockup layout (§4.2), with NEW and the backlight at night |
| Reading | VESPER TELECOM | Message *n* of the stored messages, scrolling |
| Out of area | OUT OF AREA | Clock, and the count of messages waiting |
| Silenced (setting) | VESPER TELECOM | As normal, with no buzz |

## Appendix B · Glossary

- **Page:** a message delivered to the device.
- **Key:** the stable identity of the opportunity behind a page.
- **Source:** the game system that owns the opportunity.
- **Callback:** a phone call made from a registry phone.
- **Appointment:** a confirmed meeting at a place and optional time window.
- **Lapse:** the sender’s window closed.
- **Withdrawal:** the source no longer offers the opportunity.
- **Eligible quiet time:** free-roam time that counts toward pacing and lapses (§7.1).

## Appendix C · As built

The network is built on `feat/pager-network` with every sender in §6. This appendix records what was settled while building it. Where it differs from an earlier section, this appendix is current.

### Settled decisions

- **Every sender in the brief is built.**
- **Kian carries his own pager.** Pages for the lead you are not playing wait without a sound. Switching to that lead sounds the alert once and shows how many are waiting.
- **Opening the pager.**
  - On a controller, holding View opens it and a tap still opens the map. The hold threshold is 450 ms.
  - On a keyboard, P opens it. The key can be rebound.
- **Call-backs are written lines with procedural telephone audio.** No new voice was recorded.
  - The keypad dials the number on the page, the line rings, and the conversation plays in the dialogue box.
  - A dead number plays the three information tones. A busy line plays the busy signal.
- **Missed pages follow the kind of page.**
  - Offers lapse quietly once they are gone: fares, contracts and held parts.
  - Personal, story and favor pages wait.
  - A missed meeting sends one follow-up page and reopens one city hour later.
  - A second miss closes the page as MISSED · NO HARM DONE. A missed favor can be offered again after its cooldown.
  - Nothing the player owns is ever taken.
- **A damaged pager block in a save resets only the pager and logs a console warning.** Rewards live in the ledger, so nothing earned is lost.
- **Pages survive retries.** The pager travels with played time, like street memory. Money paid through it is banked into the checkpoint at once.
- **Augie's installments, T's pages and the M05 page now arrive as pages** instead of banner notices.
- **Other notices no longer use the pager chirp.** They play a separate `notice` cue, so the pager tone always means a real page. The ending's page keeps the pager tone.

### Where it lives

- **New files:**
  - `game/pager-types.ts`, `game/pager-content.ts`, `game/payphones.ts`
  - `game/telephone-audio.ts`, `game/ui-pager.ts`, `game/pager.css`
  - `game/core/pager.ts`, `game/core/pager-sources.ts`, `game/core/pager-save.ts`
- **Changed files:**
  - Core: `game/core/simulation.ts`, `game/core/save.ts`, `game/core/types.ts`, `game/core/workshop.ts`
  - Input and audio: `game/input.ts`, `game/audio.ts`
  - Interface: `game/ui.ts`, `game/ui-markup.ts`, `game/ui-dialogs.ts`, `game/ui-pause.ts`, `game/ui-handbook.ts`, `game/ui-workshop.ts`
  - Other: `game/sidewalk-fixtures.ts`, `game/main.ts`, `README.md`

### Tunables as shipped

The owner did not set these values. They are the builder's defaults in `PAGER_TUNING` (`game/pager-content.ts`). One city hour is 120 s of play.

| Value | Default |
|---|---|
| First sandbox page | 150–240 s on the quiet clock |
| Between sandbox pages | 240–420 s on the quiet clock |
| Open pages that pause sandbox paging | 4 |
| Messages kept per pager | 20 |
| Meeting window | 360 s (three city hours) |
| Reopening after a missed meeting | 120 s |
| Unanswered offers and accepted holds | 2880 s (one city day) |
| Time a fixer call adds to a contract | 300 s |
| Least time left on a contract worth paging | 150 s |
| No diner meetup page within | 150 m of the diner |
| Tess's discount on a held part | 30% |
| A regular's tip | 20% of the fare, at least $10 |
| Favor gifts | $60 after a mugging, $120 after a carjacking |

Each source also has its own cooldown and weight.

### Payphone gap fill

Breakwater had too few phones for the coverage rule in §8.2. Phones were added along its vertical-road loop, through the same clearance checks as every sidewalk prop. Witnesses can use them to report crimes, as they can any phone.

### Not built

- **Alert-style setting.** There is no option for it. A page plays the tone and a short controller rumble.
- **Per-family notice icons.** `notify()` has none. Only the sound was separated.

### Verification

The TypeScript check is clean. As AGENTS.md requires, no tests were added. The game, a browser and headless runs were not started.
