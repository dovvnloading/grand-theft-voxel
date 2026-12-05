# Police identification and vehicle descriptions

Ordinary street pursuits now distinguish **seeing a vehicle** from **identifying the suspect inside it**. Witnesses and police retain the vehicle description they actually observed. Breaking contact and making an unseen vehicle change can give the player room to leave a search area, while nearby inspection, a matching description, a witnessed change or a new crime can expose the new car.

The wanted level, police search and vehicle identification are separate pieces of the same pursuit. An unconfirmed car does not clear the wanted level or end the search.

## Read the wanted panel

The identification card sits beneath the existing pursuit information. It uses the actual catalog name and a broad color description; it does not invent a license plate or display raw color values.

| Readout | Meaning | What the player can do |
| --- | --- | --- |
| **Vehicle reported** | Police have linked this physical vehicle to the suspect. | Break visual contact before trying a vehicle change. |
| **Vehicle unconfirmed** | The current vehicle has not yet been linked to the suspect. The search still continues. | Keep distance, drive calmly and avoid another witnessed offence. |
| **Driver being checked** | A police observer has a useful view and is accumulating recognition. | Break that sightline before the separate recognition meter fills. |
| **Recognition fading** | The observer no longer has a useful view; accumulated scrutiny is declining. | Stay out of sight rather than returning immediately. |
| **On foot · Recognizable** | A vehicle is no longer concealing the driver. | Use the existing streets and cover to remain unseen. |
| **Dispatch-wide alert** | An exceptionally long chain of confirmed vehicles has exhausted further vehicle anonymity for this pursuit. | Break contact and remain out of sight until the pursuit clears. |

When the player is in a new car, the card also shows the last confirmed description. Re-entering an older reported car correctly identifies the current car as known, even when the latest police report described a different vehicle.

The **Driver Recognition** bar measures identification progress. The original pursuit timer continues to measure the search or loss of contact. One is not a replacement for the other.

## Make an unseen change

1. **Break contact.** Put solid scenery between the suspect and police. Distance alone does not make a change unseen if an observer still has a useful view.
2. **Reach another vehicle without being observed.** The ordinary entry and exit controls still apply. A police observation during the transfer can connect the new vehicle to the suspect.
3. **Read the new status.** An unconfirmed vehicle creates an opportunity to move through the city. It is not immunity from inspection, damage, arrest or a fresh report.
4. **Leave the search carefully.** Keep distance from patrols. If scrutiny begins, break the sightline before identification completes.

The original reported car remains part of the pursuit's evidence. Switching back to it does not make it unknown again. Changing paint or clothing does not erase the identity of a physical car already reported to police.

## What attracts scrutiny

Police inspection uses actual physical observations, including observer availability, range, facing and obstruction. A hidden observer does not gain knowledge merely because the HUD is drawn or a timer advances.

An unfamiliar enclosed car is harder to link from a distance. A vehicle resembling a recorded model and paint color can draw closer attention sooner, including a description older than the latest report displayed on the HUD. An exposed driver in an open vehicle is easier to identify. Driving quickly can accelerate scrutiny where police already have a useful view; speed does not give them vision through a building.

Ground patrols, foot officers, air support and marine police use the identification layer with their own existing sight checks. Their opportunities to inspect an enclosed car or exposed driver differ. The strongest valid observation advances one shared meter; a larger group does not multiply progress simply by repeating the same frame's observation.

Recognition belongs to the current subject. Changing vehicles does not carry a nearly completed meter onto an unrelated car. When useful sight is lost, scrutiny decays. A completed identification adds the actual vehicle to the report and resumes ordinary recognition of that car.

## Reports keep their evidence

A witness report captures the subject at observation time. If a caller finishes reporting after the player has switched vehicles, the report still describes the vehicle or person originally seen. The delayed report cannot silently substitute the player's current position and current car.

A witnessed vehicle transfer can connect the replacement vehicle immediately. A new reported offence also supplies new evidence. None of these changes forgive the original crime or reduce the wanted level; they update what police can identify.

Traffic citations retain the vehicle originally stopped and the last subject actually observed. If failure to yield turns a civil stop into a criminal pursuit, those descriptions carry into the search. Leaving out of sight cannot reveal a replacement car, and a watched departure still gives officers truthful evidence. The citation, payment and surrender rules remain intact.

The identity record belongs to the current pursuit. When that pursuit clears, the record is cleared with it. This is not a permanent criminal-history database.

The pursuit keeps eight recent detailed appearances for resemblance checks and remembers up to 256 exact vehicle identities. An older appearance leaving the recent list never makes that physical vehicle unknown again. If a single pursuit exceeds the much larger identity limit, the card explicitly changes to **Dispatch-wide alert**: further swaps stop granting anonymity until the pursuit clears. Police still need physical sight to track or engage the player. This bounded fallback preserves known-vehicle recognition without allowing evidence to grow indefinitely.

## Campaign and recovery boundaries

The system is attached to eligible systemic pursuits using an optional identity record. Existing scripted pursuits without that record keep their authored recognition and escape rules. It does not silently change a mission's required vehicle, pursuit trigger, story timing or completion condition.

Checkpoint recovery keeps the existing conservative pursuit behavior. Identification state is transient; old saves do not need a new mandatory field, and loading a checkpoint cannot preserve a partially filled recognition meter as a new way around a story escape.

## Presentation and accessibility

The card stays inside the existing measured pursuit area on desktop, ahead of the containment information. On narrow screens it joins the field console. Short landscape windows use the interaction/subtitle column. This lets cover prompts and other HUD elements account for its real occupied area.

Text distinguishes reported, unconfirmed and actively inspected states. A blue-gray treatment for an unconfirmed car indicates uncertainty rather than a cleared wanted level. Scrutiny uses a steady amber meter; no flash or animation is needed to communicate the threat.

Screen readers receive state and description changes at a bounded pace. Percentages remain available on the progress bar without announcing every frame or every change of observing officer. The feature requires no additional key binding, menu or confirmation.

## Implementation map

| Responsibility | Source |
| --- | --- |
| Descriptions, pursuit identity contracts, tuning and read-only presentation | `game/police-identification.ts` |
| Evidence recording and recognition decisions | `game/core/police-identification.ts` |
| Incident, pursuit and vehicle transfer integration | `game/core/simulation.ts` |
| Captured witness evidence | `game/core/street-report.ts` |
| Pursuit HUD and accessibility | `game/ui-police-identification.ts`, `game/police-identification.css`, `game/ui.ts` |
| Player instructions | `game/ui-handbook.ts` |

The interface only reads the core's projection. It never advances a recognition meter, chooses an observer, updates a police target or creates vehicle evidence.
