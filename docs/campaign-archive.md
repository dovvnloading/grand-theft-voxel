# Campaign Archive

**Keep a checkpoint, take another road, and bring your campaign with you.**

Campaign Archive adds eight named records alongside Continue, automatic recovery copies and portable campaign files. Open **Campaign Archive** on the title screen, or **Pause → Campaign Archive · Save & load** while playing.

The [standalone archive](https://dovvnloading.github.io/grand-theft-voxel/?saves=1) opens without starting the renderer, audio engine or game simulation. Use it to manage progress on another device or recover a save when the game's graphics cannot start. The graphics error screen also links to it.

## Keep a place in the story

Choose **Keep this checkpoint**, or select an empty space in **Kept checkpoints**. Review the checkpoint, accept the suggested name or enter your own, then confirm. Names can contain up to 64 characters.

Each record shows its protagonist, story chapter, recorded objective, location, cash, played time and archive date. A postgame record identifies its free-roam mode and carries its completed ending records. Automatic checkpoint generations have no historical wall-clock timestamp; the archive labels that date as unavailable rather than inventing one.

Kept checkpoints stay in their chosen spaces until you explicitly replace or delete them. Continue does not rotate through these eight spaces. Renaming a record changes its label without changing its checkpoint or date.

To replace an occupied space, inspect it and choose **Replace with current checkpoint**. The confirmation names the record being replaced. Export it first if you want to keep both versions.

### What a checkpoint restores

The archive uses the same checkpoint contract as ordinary Continue. Campaign choices, committed activity progress, owned cars and their saved condition, businesses, equipment, wardrobe, street memories and other saved systems travel with that checkpoint. Existing mission retry positions, recovery rules and activity restoration behavior still apply.

During an assignment, the current recoverable checkpoint may be an earlier safe stage. An archive does not suspend every traffic car, projectile, pursuit or animation at the exact frame where the menu opened. Its preview describes the recorded checkpoint. Saving never bypasses a roadside stop or a pending recovery, and a failed save does not acknowledge an archived copy.

## Return without losing the run you leave

Select a readable record and choose **Return to this checkpoint**. Review its details and confirm the load. The game preserves the current recoverable campaign in the automatic **Before last load** safety record before selecting the replacement. Starting another main campaign similarly creates **Before new game**.

The selected archive remains in its named space. Playing after loading advances a separate Continue; it does not edit the archive you loaded. This makes a named record useful before a story decision, an expensive purchase or a favorite chapter.

The **Recovery** tab contains:

| Record | Purpose |
| --- | --- |
| Current Continue | The latest stored checkpoint, updated by ordinary game saves. |
| Recovery 1 and 2 | Earlier automatic checkpoint generations, when available. |
| Before last load | The recoverable campaign left by the most recent archive load. |
| Before new game | The recoverable campaign left by the most recent new main campaign. |
| Previous campaign records | Checkpoints from the preceding selected campaign while its recovery bank is retained. |

Safety records are replaced by the corresponding future operation. To keep one longer, export it and import that file into a named space, or load it and then choose **Keep this checkpoint**. There is no direct copy-to-slot action on a safety record. A safety record can be explicitly deleted through its named confirmation, including when unreadable data or a full browser store needs attention. Continue's rotating generations are managed by the game.

If a safety copy cannot be written, the switch stops. Resolve the displayed storage problem and retry. Unreadable records remain available for export; the archive requires explicit deletion before reusing an unreadable named or safety slot.

Standalone loading selects the saved campaign and returns to the game title, where **Continue** starts it. Loading from a separate boardwalk or development chapter returns to the main story page. Those visits retain their existing separate saves and cannot be mistaken for the main campaign shown in the archive.

### When Continue loses its campaign selection

If the active selection record is missing or damaged while campaign banks still contain data, the archive does not guess which campaign should become Continue. **Recovery** instead exposes the retained checkpoints as **Unselected campaign 1–3**, alongside original and legacy campaign records when present. These entries are available for export; they are not direct load targets. A readable entry exports a complete campaign file, while an unreadable entry exports its original bytes for safekeeping. **Keep this checkpoint** stays unavailable until Continue has a valid selection.

Export the records you want to retain, then import the readable campaign files into named spaces here or in another browser. If an unused campaign bank is available, loading a named archive can establish a valid selection without reclaiming an unidentified campaign. If all three banks contain data, the game refuses to overwrite them. Use the exported files in another browser, or retain those files before deliberately resetting this game's site data. Resetting site data removes local saves and preferences; the archive does not perform that reset automatically.

## Move a campaign between browsers

1. Select the record to take with you and choose **Export a copy**. The browser downloads a `rising-tides-<name>.json` campaign file.
2. Open Campaign Archive in the destination browser. **Import file** accepts one exported campaign file, up to 6 MiB.
3. Review the incoming checkpoint and choose one of the eight archive spaces. The destination confirmation names any record it will replace.
4. Confirm the import. It creates an archive record while leaving Continue as it was.
5. Select the imported record and load it when ready.

Import preview performs no save writes. Unsupported versions, malformed files and incomplete campaign families produce an explanation before a slot or Continue changes. An unreadable record's **Export original file** action downloads its original bytes for safekeeping; that export does not claim to repair it.

Keep exported files outside the browser to retain them when changing devices or clearing site data. The archive is local to this browser and game address. Graphics, sound and key-binding preferences, and the atlas's separate favorites and personal-pin notebook, are not part of the campaign file.

### South Ferry and the three endings

A late-campaign save is a family of records. A portable archive carries the saved campaign, its original sealed South Ferry arrival, earned ending marks, and its separate pre-finale free-roam copy when present. It also records which mode should resume.

The arrival remains the original decision point. Loading an archive preserves access to the endings earned by that campaign and keeps postgame exploration separate from the story copy. A free-roam file without its matching campaign, ferry arrival and earned ending record is refused. An earlier checkpoint taken before the ferry was sealed does not acquire later ending records simply because they exist elsewhere in the browser.

## Controls and recovery access

Mouse, touch and the game's existing keyboard/controller menu navigation select records and operate confirmations. **Tab** moves between controls; **Enter** submits a name or activates the focused button; **Esc / controller Back** first dismisses the open confirmation and then leaves the archive. A controller user can accept the suggested checkpoint name without typing. Importing and choosing a download destination use the browser's native file controls.

Confirmation sheets keep focus inside the decision. The record name, status and action text communicate the operation without depending on color. Small screens use a horizontal record index and a separately scrollable detail sheet. Text input and filenames are treated as text throughout the interface.

The standalone page is a recovery route for graphics failures, not a second save location. It reads the same records as the game at that address. It can list, validate, name and export checkpoints without constructing a game world.

## Persistence and implementation

The archive introduces a versioned envelope around the existing version-1 game save. It does not replace the game's save decoder or migrate old checkpoints destructively.

| Component | Responsibility |
| --- | --- |
| [`save-archive.ts`](../game/save-archive.ts) | Envelope validation, checkpoint summaries, fixed slots, family capture, recovery records and staged activation. |
| [`storage.ts`](../game/storage.ts) | Existing Continue rotation, explicit campaign selection and ferry/postgame storage. |
| [`archive-controller.ts`](../game/archive-controller.ts) | Read/write orchestration, import preview, file export, safety copies and stale-record handling. |
| [`archive-lock.ts`](../game/archive-lock.ts) | Exclusive browser coordination for archive operations. |
| [`ui-save-archive.ts`](../game/ui-save-archive.ts) and [`save-archive.css`](../game/save-archive.css) | Record index, detail cards, confirmation sheets and responsive presentation. |
| [`archive-viewer.ts`](../game/archive-viewer.ts) and [`entry.ts`](../game/entry.ts) | The independent `?saves=1` entry point. |
| [`main.ts`](../game/main.ts) | Live checkpoint gates, new-game preservation, selected-campaign checks and full runtime initialization on load. |
| [`core/save.ts`](../game/core/save.ts) | Authoritative validation and actual gameplay restoration. |

### Writes and selection

Each archive slot is one JSON value. A write validates the complete envelope, compares the exact previously viewed bytes, writes the replacement and verifies its stored bytes. Renames and deletions also check the viewed record so an old confirmation cannot silently operate on a newer record from another tab.

Activation uses three bounded campaign banks. It stages the complete validated family in an inactive bank, checks every stored value, then changes one explicit selection record. The active and immediately previous banks are excluded from reclamation. Staging owns only a small allowlist of checkpoint, ferry, ending and free-roam keys; imported data cannot supply arbitrary browser-storage destinations.

The browser's exclusive save-operation lock serializes archive changes across cooperating tabs. The live game also watches the selected-campaign record and checks its selection before saving. A tab with an older campaign stops writing when another tab changes Continue. Refresh the archive or return to the main menu and Continue the selected campaign to resolve that conflict.

The current browser must support the exclusive save-operation API to perform those changes. An unavailable lock or denied/full browser storage is reported without silently falling back to an uncoordinated write. Readable records remain exportable. If acknowledgement of the final selection fails, the old campaign data is retained and the interface asks the player to refresh before continuing.

### Validation boundaries

Every embedded game checkpoint passes through `decodeSave`. The envelope accepts only its known fields and version, bounds the total file size and name length, and checks that ferry and free-roam records belong to the same world seed and ferry identity. Completed-ending records have a fixed three-route vocabulary. Metadata is derived from validated checkpoint data rather than trusted file labels.

The integrated release passed **all 52 tests**: **22 archive tests** in [`save-archive.test.ts`](../tests/save-archive.test.ts) and **30 existing storage, campaign-save and finale tests**. The archive cases cover portable ferry/ending/free-roam round trips, stale-record rejection, malformed imports, quota and read-back failures, bounded bank reuse, missing or damaged selection records, legacy migration and partner-state preservation.

The production build passed, including TypeScript validation, Vite bundling and the corresponding-source package. Reproduce the focused checks with:

```sh
npm run build
node --import tsx --test tests/save-archive.test.ts tests/storage.test.ts tests/campaign-save.test.ts tests/finale.test.ts
```

These automated checks validate persistence and save compatibility. They do not measure browser frame time or certify every device and input method.

### Visible browser validation

The live GitHub Pages archive was checked on December 5, 2026 using a [deterministic fresh-campaign fixture](../tests/fixtures/campaign-archive/first-night-v1.json), containing no player data. The following flows completed through the actual interface:

- Open the independent archive directly and from the graphics-error recovery link.
- Import a file, inspect its checkpoint, edit its name, return from destination confirmation without losing the edit, and confirm the chosen slot.
- Rename a record with the keyboard, download its exported file, and import that downloaded file into a second slot.
- Cancel a load with Escape without changing Continue, then explicitly select a campaign and return with browser Back.
- Keep the selected Continue in a new named slot, then load another record and inspect the **Before last load**, **Current Continue** and **Previous campaign** recovery entries.
- Edit one record in two tabs: the older confirmation was rejected and the newer name remained intact.

The visible browser did not provide WebGL 2, so it could not render the city. The live checks establish the standalone archive and file workflows; they do not constitute an in-game playtest of the resumed world. The automated restoration and finale tests exercise that saved-state contract separately.
