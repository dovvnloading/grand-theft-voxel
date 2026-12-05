# OPEN FILE — the report survives the chase

The stars clear. The city still has a report.

OPEN FILE adds a persistent investigation to serious, actually reported free-roam crime. Its case belongs to the incident the city witnessed: the person or vehicle described, the location, the time, and the reports that reached the police. An assigned investigator gives that record a name. The player can keep out of fresh trouble, follow a physical evidence transfer, or spend real intelligence about an underworld crew to close their own file.

The existing driving, foot movement, aiming, combat, witnesses and pursuit rules remain in control. This is an optional layer of criminal consequence and counterplay, not a separate police campaign.

## Read the file

Open **Pause → Open File**, or select the compact **OPEN FILE** button beneath the active objective while a case is open.

The dossier separates the report from the chase:

- **Pending:** the original pursuit is still live. Escape first.
- **Open:** the chase has ended, but a follow-up can remain.
- **Field copy in motion:** you chose to trace the case’s physical transfer.
- **Closed:** the result moves into the archive with the case number and its outcome.

The ivory dossier shows its assigned investigator, received observations, personally identified leads, recorded vehicles, remaining quiet time and the actions currently available. Disabled actions explain the physical or activity requirement that is missing. An empty dossier explains how a case arises naturally; the player does not have to start a special mission or select an investigation difficulty.

### What the police actually know

A file begins only when an eligible serious incident has an acquired suspect description. A witness must complete the existing report, or a real officer must have the required sight. An unseen crime does not produce a file simply because the simulation knows it occurred. Ordinary traffic citations do not become criminal investigations.

The recorded description belongs to the sighting, including a delayed phone call. A witness who saw an old car does not learn the replacement car when the call ends. A vehicle report alone does not identify its hidden driver. An observed Mara and an observed Kian are separate personal identities; a visible partner does not identify the unseen controlled lead by association.

The dossier says **driver not identified** when the record only establishes vehicles. Its evidence timeline uses city clock times and identifies witness reports separately from police observations. The file never displays an invented forensic match, hidden camera, criminal charge or homicide finding that the incident system did not establish.

## Three ways to get breathing room

### 1. Let it go cold

The investigation closes after **12 minutes of eligible quiet free roam**. Paused menus, other activities, protected story work, recovery and live pursuit do not run down that clock. A fresh, genuinely reported serious crime restarts the quiet time; ordinary observation of an existing suspect does not. The dossier shows the remaining quiet time explicitly; it is not a wall-clock appointment or an offline deadline.

While a file is open, a real patrol can recognize a known person or the exact vehicle already on its record. Recognition has a visible warning and a four-second confirmation interval. Breaking the actual sightline prevents that confirmation. Taking an unlinked vehicle changes what can be matched.

A confirmed match can begin a normal **two-star follow-up**, using the ordinary police pursuit. The file gets **one** such follow-up. Escaping it does not give the same case an unlimited supply of renewed chases.

The file cannot take cash from an unseen bank account, seize an owned vehicle offscreen, close a story service, or lock the campaign. Ignoring the optional transfer and contact is a supported response.

### 2. Follow the paper

Choose **Trace the transfer** in the dossier. This marks the departure address of an unmarked Marlow carrying a field copy. The transfer is placed on valid roads outside the player’s immediate view. Approach from another block and acquire the actual car in sight.

The Marlow then drives through the existing physical traffic system. Follow it to its stop. The destination is learned through that journey; the file does not provide remote tracking of a car behind buildings. Losing it for too long, destroying it, or taking the car prevents that delivery and makes another attempt available after a short interval.

At the handoff, an ivory document pouch with dark carbon sheets, binding tape and a red intake seal appears at the actual pickup position beside the curb. Reach it **on foot** and use the normal interaction control. The pickup and its renderer share the same position. The item leaves the pavement when taken, and the dossier advances from **Trace → Tail → Take → Escape**.

The physical courier can report a pickup they actually see. An unnoticed take does not invent an automatic alarm. Leave the handoff area and clear any real pursuit. The result archives the case as **Transfer intercepted**. The field copy is missing and the follow-up is dormant; the game does not pretend the original crime never happened or erase an unrelated active police search.

The transfer requires no cash payment and no kill quota. A player can follow and take the copy without attacking its courier. **Leave this transfer** ends the attempt while retaining the file, evidence and existing police pursuit.

### 3. Give them a name

Choose **Route to the liaison**, then go on foot to **the Archive steps**, on the west pavement beside the Municipal Dispatch Archive. The investigator’s physical liaison must be present, alive and within reach; the dossier cannot perform a remote handoff.

Select a discovered crew whose living collector has at least **two intelligence** in the existing Underworld Rivals system. These must be leads the player actually earned through street encounters. An unknown crew is not a free bargaining chip.

**Review the deal** displays the exact crew, cost and consequences. A separate **Hand over the intelligence** button commits the choice; **Keep their name to yourself** backs out. Merely choosing a crew or setting the route changes no relationship.

| The handoff | Consequence |
| --- | --- |
| Two crew intelligence | Consumed once. |
| Your investigation | Closed and archived as **A name traded**. |
| The named crew’s power | Reduced by 18, bounded at zero. |
| Its street activity | Suppressed for at least five minutes of played time through the existing rival director. |
| Its collector’s grudge | Increased by 20, bounded by the existing maximum. |
| The record | Both the investigation archive and the crew history retain the deal. |
| Cash | No payment or reward. |

The liaison is an ordinary damageable adult. Injuring them does not delete the file or become a shortcut to settlement. If the contact becomes unavailable, the transfer and quiet-time options remain.

## Controls and presentation

| Action | Control |
| --- | --- |
| Open the dossier | Pause → Open File, or the active-case HUD button. |
| Choose a trace or a route | The labeled dossier buttons; ordinary menu keyboard, controller and touch navigation. |
| Take the field copy | Normal **USE** interaction on foot: default **E**, controller **Y**, or touch **USE**. |
| Review an informant deal | Select a known crew, then **Review the deal**. |
| Commit the betrayal | **Hand over the intelligence**, in the separate confirmation. |
| Back out of the deal | **Keep their name to yourself**. |
| Leave an evidence transfer | **Leave this transfer** in the dossier. |
| Close the dossier | Close button or the normal back/pause control. |

The existing camera remains active. The compact HUD entry follows the objective panel’s footprint. A separate **Case recognition** instrument appears only during actual recognition, keeping investigation warning distinct from the wanted stars. Its screen-reader announcement occurs when the warning begins rather than on every percentage change.

The dossier uses ivory, ink and vermilion, clear source labels, a restrained chronology and full-sized controls. At narrow widths its columns stack into a single scrollable document. The confirmation defaults focus to the option that keeps the information private. Closing a case or changing an eligible action moves focus away from newly hidden controls.

The field copy is generated geometry, with no external image dependency. Its handoff marker appears only where the physical liaison exists. Neither prop uses pulsing lights, flashing textures or continuous animation.

## Persistence and ownership

Investigation history is saved as played world history, independently of mission retry footing. Ordinary recovery does not silently roll evidence back. Starting a new game begins a new record; genuinely loading an older campaign timeline follows the existing save/archive semantics.

The durable data retains the current case, known people and vehicles, bounded reports, investigator assignment, quiet time, whether its one follow-up was used, chosen operation and recent closed files. The record keeps at most **12 closed investigations**, **six recent report receipts**, **eight vehicle descriptions** and both possible protagonists per case.

Live vehicle controllers, transient observation meters, actor navigation and current line of sight are rebuilt. An unfinished physical transfer returns to its marked departure on load; loading never fabricates a completed tail, packet delivery or successful escape. An unresolved original report remains unresolved. Acquired evidence and completed intelligence trades remain committed.

Arrest can settle a file as **Custody recorded**. Injury, abandoning a transfer or retrying a mission does not pay out a reward or erase the acquired evidence. A handoff commits its intelligence cost, rival consequence and closed-case receipt together.

Story work and existing activity ownership retain priority. A passive case does not take over the objective. Navigation belongs to the investigation only when the player deliberately marks its transfer or contact.

## Implementation and validation boundaries

| Module | Responsibility |
| --- | --- |
| `game/open-file-types.ts`, `game/open-file.ts` | Typed records, bounded tuning, investigator identities, physical contact address and outcome wording. |
| `game/core/open-file.ts` | Report acquisition, quiet-time progression, real recognition, physical transfer, contact eligibility and exactly-once case closure. |
| `game/core/open-file-save.ts`, `game/core/save.ts` | Validation, legacy save compatibility and durable world-history restoration. |
| `game/core/simulation.ts` | Existing witness/police reporting, real vehicle input, USE, objective precedence, recovery and atomic integration. |
| `game/ui-open-file.ts`, `game/open-file.css` | Dossier, known evidence, archive, action reasons, explicit betrayal review, compact HUD and recognition warning. |
| `game/render/open-file.ts` | The physical field copy and the actual liaison’s pavement marker. |

Focused regression coverage lives in `tests/open-file.test.ts`, `tests/open-file-save.test.ts` and `tests/open-file-integration.test.ts`. It exercises actual shop reporting, pursuit clearance, witness provenance, patrol occlusion, the courier's physical drive through the production world, handoff reach, one-time informant consequences and save continuity. Existing campaign, archive and NO SCRIPT checks cover compatibility at the shared boundaries.

Simulation checks establish the state transitions and physical positions. Dossier readability, visible pickup presentation, controller/touch feel, audio balance and representative frame times require separate observations in the running game. Follow the repository's current approval rules before starting any review.
