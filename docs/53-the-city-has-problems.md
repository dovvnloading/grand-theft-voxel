# 53 · The City Has Problems — autonomous world incidents

Status: implemented and released to GitHub Pages on 2026-12-05, without a playtest. Sections 1–9 are the original plan. [§10, the implementation record](#10-implementation-record), is current where they differ, and [§11](#11-recorded-barks) covers the voiced barks.

The crime director (doc 40) gave Vesper Bay people who cause trouble. This system gives it trouble that nobody
caused on purpose: a fender bender on a Low Ward street, a car that will not start, a storefront that catches. The
incidents run on their own. Help, profit, watch, or keep driving; the city carries on either way.

> These aren't missions that begin when you press E. They happen whether you're interested or not.

## 1. Scope

**In this pass:** three incident families, one active scene at a time, and physical responders that drive in
from off screen, work the scene and drive away.

| Family | What the street sees | Player opportunities (from the brief) | Plus |
| --- | --- | --- | --- |
| Traffic collision | Two cars locked at the curb, a lane blocked, drivers arguing, a hurt passenger | Assist an injured person · clear the road · perform a recovery | Exploit: go through the wreck's glovebox |
| Vehicle breakdown | A smoking car on hazards at the curb, its driver stranded | Repair the stranded vehicle · provide transport | Exploit: lift the tool roll from the trunk |
| Shop fire | Flames in a storefront, people outside, one customer overcome at the door | Assist evacuation · use an extinguisher | Exploit: empty the till while everyone is outside |

Every family also supports the two verbs that need no prompt: **watch** (stop and let the services work) and
**continue driving** (leave; the scene finishes without you).

**Responders.** Beacon Medical's ambulance (`vesper-ambulance`), the Rook & Venn recovery truck
(`rook-recovery`), Patchwork Roadside's service pickup (`grid-service`) and the Vesper Pumper (`vesper-pumper`).
Each is one real vehicle with a crew of one or two people who get out, walk, work and climb back in.

**Not in this pass.** The other four rows of the proposal: police pursuit of an NPC, power outage, labor
protest and severe weather emergency. There is no emergency-services department model: no stations, rosters,
unit availability, hospital admissions or radio traffic beyond a single dispatch receipt per call. No new tests or
checks (AGENTS.md). No new voice work: barks and receipts are text captions only.

## 2. Contract

These rules mirror doc 40 and are the acceptance bar for the code.

1. **Nothing starts on E.** The director stages scenes on its own clock. Prompts exist only inside a scene that
   is already running.
2. **One scene at a time, including crime.** The incident director never stages while a crime scene is live,
   and the crime director and samaritan street scenes never stage while an incident is live. One HUD card and one
   map alert at a time keeps the street readable.
3. **Already happening.** Cars, people and fire are staged out of the camera's view, mid-incident. Nothing pops
   in on screen. Responders spawn out of view and drive in.
4. **Nothing owned is borrowed.** Incidents never use the player's car, owned or garaged cars, mission, story,
   business or county vehicles, ambient traffic, or authored actors. Every incident vehicle is spawned for the
   scene through the explicit reserved path (`world-incident` event tag, `recovery-truck` and `utility` mission
   tags, `medical` and `fire` emergency contexts).
5. **Prompts never seize interaction.** Incident prompts sit at the crime prompt's priority and only appear on
   foot, within a few metres of a specific person or spot.
6. **Consequences apply once.** Cash, community goodwill and heat are applied exactly once, and the journal
   record and its cash enter one checkpoint capture.
7. **Scenes are transient.** A scene is never saved. Load, recovery, entering a safehouse, venue, mission,
   business shift, race, rail ride or vacation cancels it. Only the director's progress persists: seed, serial,
   cooldown, recent families, journal and totals.
8. **Responders are physical.** They follow lane-correct routes, obey the traffic sensor, use sirens on the way
   in and park in the curb strip. A responder is repositioned only while it is out of view, and only if it has not
   arrived within its budget.
9. **What the player takes is theirs to keep.** Cleanup never deletes a vehicle the player is driving or has
   taken. It is released as an ordinary parked car.
10. **No blame without a choice.** Incident fire is not a combat hazard and never attributes burns to the player.
    Heat comes only from an exploit someone saw, or from stealing an incident vehicle.
11. **Stats are not invented.** Unseen scenes leave no journal entry and award nothing.

## 3. The director

`game/core/world-incidents.ts` owns `GameState.worldIncidents`. It follows the crime director: one seeded LCG in
the persistent progress, a one-second think, cooldowns, and receipts through hooks.

### 3.1 Availability

The director runs only when the crime director could (`crimeAvailable`) and also: no live crime scene, no
samaritan scene, ride or aid, wanted phase clear (for staging; live scenes continue), not swimming, and the
player is not standing on a protected pad (home, yard, repair services, campaign contacts, places). When this
stops holding, a live scene is cancelled quietly with `clearWorldIncidents`.

### 3.2 Cadence (tuning)

| Value | Setting |
| --- | --- |
| First scene after load or new game | ≥ 75 s |
| Cooldown after a scene the player discovered | 100–160 s |
| Cooldown after a scene nobody saw | 40–70 s |
| Failed staging retry | 4 s |
| Scene lifetime cap | 6 min |
| Player more than 230 m from the scene | close the scene. Remaining people and cars are removed out of view. |

These numbers are tuning values chosen for this implementation. They are not requirements from the brief.

### 3.3 Choosing the family

Weighted by roll: collision 1.0, breakdown 0.9, shop fire 0.7, then adjusted.

- **Weather.** Rain, fog or snow ×1.6 for collisions. Snow ×1.3 for breakdowns. Rain ×0.6 for fires.
- **District.** Low Ward ×1.25 and Crown Hill ×0.7 for all families.
- **Repetition.** The last family drops to ×0.25 and the one before it to ×0.6.

A family whose site search fails is dropped for that attempt.

### 3.4 Sites

- **Road sites (collision, breakdown).** A straight stretch of a city grid road 70–170 m from the player,
  weighted towards the direction the player is travelling. The stretch is at least 26 m from both junction
  centers, inside the playable grid, and in a district. It is outside the camera view (or, without view bounds,
  at least 70 m away) and more than 30 m from protected pads. There is no other vehicle in the staging
  footprint and no moving vehicle in the staged lane within 22 m behind it. Lane geometry follows the traffic
  system: right-hand traffic, lane centers ±3 m, curb strip at ±5.4 m.
- **Shop sites (fire).** Street-facing generic buildings (rowhouse, diner, club or office, no authored sign, not on
  a landmark, business, store or hospital block). The facade is within 10.5–15 m of a road centerline and at
  least 9 m long. The fire occupies the facade's center ±3.2 m. A named frontage keeps its name (CANAL PRESS
  becomes "Canal Press"). Others take a district shop name from the content table. The same distance and view
  rules apply, measured at the shop door.

### 3.5 Discovery and records

A scene is **discovered** when one of its people, vehicles or flames is within 60 m of the player with street
line of sight, or when the player hears its siren arrive within 45 m. Discovery emits `incident_started`
with the family's telegraph line and counts as witnessed.

At resolution an undiscovered scene closes as `unseen`, with no record and no reward. A discovered scene writes
one journal record:

- `serial`, `family`, `title`, `district`, `at`
- `outcome`: `assisted`, `exploited`, `cleared` (services handled it while you watched) or `passed` (you
  drove on)
- `deeds`: what the player did, from a fixed list
- `cash`: fares, fees and anything taken, always ≥ 0

Totals: witnessed, assisted, exploited, cleared, passed, cash earned.

### 3.6 Consequences

| Event | Effect |
| --- | --- |
| Any assist deed and no exploit | community goodwill +3 (+1 for first aid, evacuation or putting the fire out) |
| Exploit seen by a witness | delayed civilian report, heat tier 1, goodwill −6 |
| Exploit nobody saw | cash only |
| Incident car stolen | civilian report, tier 1 |
| Ambulance, fire engine or recovery vehicle stolen | immediate report, tier 2 |
| Recovery delivered | fee $60–110 |
| Lift delivered | fare $20 + $0.06/m (max $70) |
| Honest roadside repair | tip $10–25 |
| Glovebox | $25–70 |
| Tool roll | $30–70 |
| Till | $60–160 |

Goodwill is the crime director's `communityGoodwill`: one street reputation, shown in the existing atlas
line. A witness is a standing scene person or crew member within 18 m with line of sight who is facing within
110° of the player, or anyone within 4 m.

## 4. Families

Each family is a short script of states. Every state has a timeout, so a scene always ends.

### 4.1 Traffic collision — "Shunt on <street>"

**Staging.** A shunt in the scene lane: car A, which was hit, and car B, which hit it. Spawning has two stages.
Only the offscreen pose may intersect the lane.

- **Car A** in the curb strip (offset 5.4 m), nose turned 0.25–0.35 rad into the curb. Health 36–46, engine
  0.12–0.25, crushed rear, smoking, hazards on (`workLights`).
- **Car B** behind it, angled across the inner lane (offset 2.4 m, 0.4–0.55 rad). Health 56–68, engine 0.5,
  crushed front, hazards on. It blocks the lane, so traffic queues or passes when the opposite lane is clear.
  The sensor already does this.
- **Cast:** the owner of A and the driver of B, arguing between the cars; and the injured passenger of A,
  sitting on the sidewalk beside it.

**Natural run.** The passenger is reported after 4–8 s, and Beacon Medical's ambulance is dispatched
(§5). It parks in the opposite curb strip, siren off and beacons on. Two paramedics cross, treat for 8 s, walk
the passenger back, board and leave.

The argument ends 6 s after the medics reach the patient, or after 50 s. Driver B then gets into car B and
drives off.

Once car B is out of the lane, the Rook & Venn recovery truck is dispatched. It approaches in the scene lane,
swings past car A and pulls into the curb ahead of it. The operator walks to A's nose and hooks it (7 s), A's
owner climbs into the cab, and the truck tows A away.

The scene ends when the road is clear and every responder has gone, or when it is closed by distance.

**Opportunities**

- **Assist an injured person.** At the passenger: "Give first aid · uses 1 medkit" (needs a kit), otherwise
  "Stay with the passenger until help arrives" (5 s kneel). Either one stabilizes the patient. The medics
  still come for transport. Deed `first-aid` or `comfort`.
- **Clear the road.** At either arguing driver while B blocks the lane: "Calm the drivers · get the lane
  moving". Driver B then moves out at once. The lane also counts as cleared if the player physically moves
  B (shoves it, or drives it to the curb and leaves it) without driving it away. Deed `lane`.
- **Perform a recovery.** At A's owner before the hook: "Offer to drive the car to <garage>". The garage is the
  nearest of Union Garage, Brine Motor Service or Blue Hour Service Bay. Car A is handed over, and the
  recovery truck is cancelled or turned back. Deliver car A within 14 m of the garage at walking pace for the
  fee. Deed `recovery`. If A is destroyed, the recovery fails (goodwill −4). If it is abandoned more than 140 m
  away for 45 s, it lapses.
- **Exploit.** At A's door while its owner is not looking: "Go through the glovebox". Deed `glovebox`, plus
  the witness rule. Stealing car B, or car A after a recovery offer, is ordinary car theft that the scene
  notices.

### 4.2 Vehicle breakdown — "Broken down on <street>"

**Staging.** One car in the curb strip, aligned with the lane. Health 52–64, engine 0.05–0.14, smoking, hazards
on. Its driver stands on the curb beside it. Every 25–35 s they walk 10–14 m up the street to wave at traffic,
then come back. That is the window for the exploit.

**Natural run.** After 6–12 s the driver calls Patchwork Roadside. The service pickup parks in the curb strip
behind the car. The mechanic walks to the hood, works for 9 s and gets the car running (engine 0.75, health
+30), then walks back. The driver drives off, and the pickup follows 2 s later.

**Opportunities**

- **Repair the stranded vehicle.** At the hood: "Fix the engine · uses 1 repair kit" (needs a kit), otherwise
  "Look under the hood" (6 s, engine to 0.45: enough to limp home). Using the equipped repair kit on the car
  counts the same. Patchwork is cancelled or turned back. The driver tips and drives away. Deed `repair` or
  `patch`.
- **Provide transport.** At the driver: "Offer a lift to <destination>". The destination is a named city place
  220–650 m away. The driver follows the player on foot and boards when the player's vehicle stops beside
  them. A vehicle with one seat gets a "needs a passenger seat" receipt. Stopping within 14 m of the
  destination drops them off and pays the fare. Deed `lift`. The stranded car is collected off screen.
- **Exploit.** At the trunk when the driver is not looking: "Lift the tool roll from the trunk". Deed `tool-roll`.

### 4.3 Shop fire — "Fire at <shop>"

**Staging.** Three fire patches across the storefront, 0.8 m out from the facade: center heat 0.65, sides 0.45.
Each grows +0.008/s to 1.

- **Cast:** the shopkeeper on the curb, an evacuated customer beside them, and a customer overcome by smoke
  sitting at the door.
- **Heat.** Within 1.2 m + 1.4 × heat of a patch, the player takes 3 × heat fire damage every 0.5 s. An
  overcome customer who stays at the door loses health while the center burns above 0.75, but never drops below
  25.

**Natural run.** The shopkeeper calls the fire brigade after 3–6 s, and the Vesper Pumper is dispatched. It parks
at the curb on the shop's side, 7 m past the door. Two firefighters get out:

1. The first brings the overcome customer to the curb, if nobody has.
2. Both hose the patches from 4.5 m. Each hose takes 0.09 heat/s from its patch.
3. When every patch is out, they wait 4 s and leave.

**Opportunities**

- **Assist evacuation.** At the overcome customer: "Help the customer away from the smoke". They get up and
  walk to the curb. Deed `evacuation`.
- **Use an extinguisher.** Spray the storefront with the extinguisher. The existing tool emits a spray event.
  The director reads it, the way the Mara grill scene does, and removes 0.065 heat from every patch in the
  cone. A spray that hits only this fire charges one extinguisher unit, matching the tool's own rule. If the
  player's spray removed at least half the fire's heat, the fire is credited to the player. Deed
  `extinguished`. A smaller share earns `helped-fire`.
- **Exploit.** At the door once the center patch is below 0.3 heat and nobody is looking: "Empty the cash
  drawer". Deed `till`.

## 5. Responders

One scene carries a list of **units**: `{ service, vehicleId, crew[], stand, standHeading, state }`.

| State | Meaning |
| --- | --- |
| `dispatched` | Waiting to spawn. |
| `inbound` | Driving to the stand, siren for ambulance and engine, beacons for the others. |
| `on-scene` | Parked, beacons on, siren off, crew out. |
| `working` | Family script. |
| `boarding` | Crew walking back. |
| `outbound` | Driving out, carrying its patient, the owner or a tow. |
| `gone` | Despawned. |
| `lost` | The vehicle was stolen or destroyed; the crew walks off. |

- **Spawn.** A lane point on a grid road 110–220 m from the stand, out of view, more than 80 m from the
  player, with a lane-correct `trafficRoadRoute` to a point 12 m before the stand. The curb approach is appended
  to that route. The spawn uses `spawnReservedVehicle` (population limit and placement checks included). If no
  point works, it retries every 3 s.
- **Driving.** Units drive as `driver: 'traffic'`, role `mission`, empty `route`. A hook in `aiInput`
  (`worldIncidentVehicleInput`) follows a built traffic path. It uses the ambient driver's steering and speed
  model, `senseTraffic` for vehicles, people and walls, and a reverse-and-retry for unintended stops. Ambient
  traffic already yields to `siren` vehicles.
- **Parking.** At the stand the unit brakes to a stop. `driver` becomes `null` (crew out), `siren` goes off,
  and `beacons` and `workLights` stay on. A new optional `beacons` field flashes the lightbar without siren
  audio.
- **Budget.** If a unit has not arrived 70 s after spawning and is out of view, it is moved to its approach
  point when that point is clear and also out of view.
- **Leaving.** The crew walks to the driver's door and disappears into the cab, and the vehicle drives an exit
  route ahead along the road. It is removed once more than 90 m from the player and out of view, or 80 s
  after leaving when out of view.
- **Towing.** A hooked car gets `towedBy`. It sits behind the truck's tow point every step, swinging to follow
  like a trailer. The pair resolver skips that one pair.
- **Theft.** A unit's vehicle that becomes the player's goes to `lost`. The vehicle is released and the theft
  reported (tier 2). Its crew walks off. Any job that needed it ends with the scene.

## 6. Presentation

- **HUD card.** It uses the crime card's slot and style, which is safe because the two never overlap. It shows
  the family, title, phase ("Unfolding", "Services en route", "Services on scene", "Clearing") and the
  responder line, such as "Beacon Medical · 24 s". It also shows what you can do and the distance.
- **Map.** One alert marker for a discovered live scene within 160 m. A marker for the lift or recovery
  destination while that job is active.
- **Objective.** Only while the player has taken a job: the lift, the recovery, an evacuation in progress, or
  standing in the fire.
- **Atlas.** A "City incidents" section under the crime section: totals, plus the journal of the last 24
  records with outcome and deeds.
- **Receipts.** `incident_started`, `incident_dispatch`, `incident_arrived`, `incident_deed`,
  `incident_exploit`, `incident_bark` and `incident_resolved`. Text goes through notify and dialogue, and audio
  reuses the `alert`, `pager`, `pickup` and `repair` cues.
- **Rendering.**
  - Scene people use the encounter actor path, with incident wardrobes: paramedic, firefighter, mechanic,
    tow operator and civilians.
  - The patient, the overcome customer and the comforter use the existing poses (sitting, down, working).
  - Fire patches are added as heat sources to `VehicleEffects`, which gives flames, smoke and firelight.
  - Hoses use the existing extinguisher spray effect.
  - The fire's crackle goes through the vehicle-fire audio channel.
- **Palette.** The crime card's greys and ivory only. No teal and no gold (AGENTS.md).

## 7. Persistence

- `Checkpoint.worldIncidents?: WorldIncidentProgress` holds `rng`, `serial`, `cooldown`, `recent`, `history`
  and `stats`.
- `save.ts` reads it with a strict validator in the style of `readCrime`. An old save without it starts a fresh
  director.
- Captures happen at staging (roll and cooldown), at discovery (witness count) and at resolution (record, cash
  and goodwill together with crime progress).

## 8. Implementation map

| File | Change |
| --- | --- |
| `game/core/world-incident-types.ts` | Types: progress, scene, cast, unit, views, markers. |
| `game/world-incident-content.ts` | Family table, titles, names, barks, shop names, deeds, tuning. |
| `game/core/world-incident-kit.ts` | Shared helpers: road sites, shop sites, spawn and approach points, unit driving input, towing. |
| `game/core/world-incidents.ts` | The director, the three families, prompts and actions, views, markers, objective, fire sources. |
| `game/core/types.ts` | `GameState.worldIncidents`, `Checkpoint.worldIncidents`, `Objective.incident`, `VehicleState.beacons` and `towedBy`. |
| `game/core/simulation.ts` | Create/restore/capture; hooks; `aiInput` hook; pair resolver skip; step order beside crime; prompt and interact chains; objectives; clears wherever crime clears. |
| `game/core/city-crime.ts`, `game/core/samaritan.ts` | Wait while an incident scene is live. |
| `game/core/save.ts` | `readIncidents`. |
| `game/vehicle-roster.ts` | `world-incident` event tag on a set of everyday cars. |
| `game/render/models.ts`, `game/render/renderer.ts`, `game/render/vehicle-effects.ts`, `game/render/world-incident-actors.ts` | Beacons, incident actors and poses, structure fire. |
| `game/ui-world-incidents.ts`, `game/world-incidents.css`, `game/ui-markup.ts`, `game/ui-dialogs.ts`, `game/ui.ts`, `game/ui-map.ts` | Card, atlas, map. |
| `game/main.ts` | Receipts, audio, fire crackle. |
| `README.md` | Feature line. |

## 9. Manual acceptance (for a later approved playtest; not run by agents)

1. Drive around Low Ward for five minutes. A shunt, breakdown or fire is found already in progress, never
   appearing on screen.
2. Ignore a shunt. The ambulance arrives with its siren and parks across the road, the medics take the
   passenger, car B leaves, and the recovery truck tows car A away. The lane reopens.
3. Give first aid, calm the drivers, and offer the recovery. The tow does not come, and the delivery pays once.
4. Fix a breakdown with the repair kit. Patchwork turns back, and the driver tips and leaves. Offer a lift
   instead, and the fare pays once at the destination.
5. Put out a shop fire with the extinguisher before the engine arrives, and the fire is credited to the player.
   Wait instead, and the firefighters bring the customer out and hose the fire.
6. Take the till in front of the shopkeeper, and a report follows. Take it unseen, and there is no report.
7. Load a save mid-scene. No incident people or cars remain, and the journal and totals are intact.
8. Crime scenes and incident scenes never overlap.

## 10. Implementation record

Implemented 2026-12-05 on branch `claude/world-incidents` and released to GitHub Pages the same day on the owner's instruction, without a playtest. Where this record
differs from §1–9, the code and this record win.

**Not implemented.** The proposal's other four rows (police pursuit of an NPC, power outage, labor protest, severe
weather emergency) are out of scope here. A city map marker for live scenes and an atlas history section were also
left out. The HUD card and the objective target cover the scene and any job destination.

**Files**

| File | Role |
| :--- | :--- |
| `game/core/world-incidents.ts` | Director, the three family scripts, responders, actions, resolution, teardown, views. |
| `game/core/world-incident-kit.ts` | Road and shop sites, curb geometry, responder approach and exit routes, incident driving, towing, walking, sight. |
| `game/core/world-incident-types.ts` | State and view types, and `worldIncidentJob`, which the crime director imports without a cycle. |
| `game/world-incident-content.ts` | Tuning, family text, responder names, barks, deed and outcome labels, shop names. |
| `game/core/simulation.ts` | Create, capture and restore; `worldIncidentHooks`; incident driving ahead of ambient AI; tow pairs skip contact; step after crime; prompts, interactions, objectives, impacts; `clearStreetScenes` clears both directors. |
| `game/core/city-crime.ts`, `game/core/samaritan.ts` | An open incident blocks new crime scenes and passerby jobs; an incident job counts as busy. |
| `game/core/save.ts` | `readWorldIncidents` validates progress; anything malformed starts the director fresh. |
| `game/core/types.ts` | `GameState.worldIncidents?`, `Checkpoint.worldIncidents?`, `Objective.incident?`, `VehicleState.beacons?` and `towedBy?`. |
| `game/render/world-incident-actors.ts`, `renderer.ts`, `models.ts` | Crew uniforms and muted civilian colors (no teal or gold), sitting and working poses, beacons flash lightbars, fire patches draw as fire voxels. |
| `game/ui-crime.ts`, `game/main.ts` | The street card shows the incident when no crime scene does; `incident_*` receipts notify, save and queue barks. |

**Design changes from the plan**

- Incident cars use the existing `recovery` mission tag, filtered to ordinary passenger cars. The roster is unchanged.
- Protected pads block staging only; they never cancel a live scene. The district factor divides the cooldowns.
- Exploit prompts are always offered. Anyone at the scene who sees the player reports it (tier 1, delayed).
- The tow truck parks about 9 m ahead of the struck car. The operator hooks it (2.5 s) and winches it in (4.5 s).
- A responder that cannot get through after 70 s is moved, out of sight, to its approach point and tries again.
- Firefighter hose spray reuses the extinguisher receipt with the firefighter as instigator, so it never counts as
  the player's.

**Verification**

| Check | Result |
| :--- | :--- |
| `npm run typecheck` | Passes (2026-12-05). The first run ran out of memory; on the user's instruction it was rerun, found two type errors (a literal-typed default distance and a widened outcome string), and passed after the fix. |
| Signatures and imports | Checked by reading every called function's declaration before use. |
| Tests, build, browser, game | Not run. No tests were added (AGENTS.md). |

## 11. Recorded barks

All 28 bark lines are voiced. They were recorded on 2026-12-05 in Chrome with ElevenLabs Text to Speech: Eleven v4, English, 50% stability and 75% similarity. Auto-tag ran on every line before it was generated. Each line has one take, in the voice of the person it was written for. The five voices are new to the game and were cast by Claude. The owner has not reviewed the cast. [Cast and voice IDs](23-character-voice-cast.md#city-incidents--doc-53)

| Speaker | Lines |
| :--- | :--- |
| Driver | You were on your phone, I saw you. · Look at my bumper. Look at it! · I want your insurance. Now. · Don't walk away from me. · Hey! What are you doing? |
| Other driver | You came out of nowhere! · You stopped dead in the road! · Fine. Fine. Let's just get out of the road. · All right. I'll move it. Happy? |
| Injured passenger | My neck. I can't turn my head. · I'm fine. I think I'm fine. · Is somebody coming? · Thank you. Really. |
| Stranded driver | Come on, come on… · Anybody know anything about engines? · They said forty minutes. Forty! · It just died. Right here. · Please, somebody stop. · Really? Thank you. Lead the way. · You didn't have to stop. Thank you. · I saw that. I'm calling it in. |
| Shopkeeper | Everything I own is in there! · Is everyone out? Is everyone out? · Somebody call the fire department! · The register, the stock… oh, God. · Get back! Get back from the door! · I owe you one. · Put that back! |

- **Choosing a line.** During the argument, each driver picks from their own lines. Thanks and witness lines go to a speaker who has a recording of one. A speaker with no recording of these lines, such as a firefighter, the customer or the driver after a recovery, still gets a caption.
- **Playback.** The bark plays as recorded dialogue at the speaker's position. It is panned, filtered with distance and muffled inside a car. The existing caption gate still applies: within 32 m, and never over other dialogue.
- **Masters.** The masters are mono 48 kHz Opus files in `public/audio/incidents/`. They measure −18.3 to −19.0 LUFS-I with true peaks of −1.95 dBTP or lower, and run 1.4–5.3 s. Each keeps its breath and gets a rumble roll-off, light saturation and two street reflections. [Recipe](../scripts/master-incident-voices.py) · [Lengths](../game/incident-voice-takes.ts)
- **Originals.** Both variations of every generation are kept, with the text sent and the voice IDs, in the gitignored `artifacts/audio/raw/elevenlabs/vo-incidents/` of the `gtv-world-incidents` worktree.
- **Not checked.** No one listened to the masters, and no speech-recognition pass was run. The game was not run.
