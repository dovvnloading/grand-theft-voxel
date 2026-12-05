# Save / Load

A standard save screen: one autosave, eight save slots and automatic backups, with save files you can export and import. Open **Load Game** on the title screen, or **Pause → Save / Load** while playing.

[`?saves=1`](https://dovvnloading.github.io/grand-theft-voxel/?saves=1) opens the same screen without starting the renderer, audio engine or game simulation. Use it to export or load saves when the game's graphics cannot start. The graphics error screen links to it.

## The screen

One list, top to bottom:

| Section | What it holds | Actions |
| --- | --- | --- |
| **Autosave** | Your current game's latest checkpoint, updated automatically as you play. | **Load** (title screen) or **Reload** (in game), **More → Export** |
| **Saved games** | Slots 1–8. Each keeps its save until you overwrite or delete it. | **Save here** / **Save**, **Load**, **More → Rename, Export, Delete** |
| **Backups** | Automatic copies the game makes for you (below). | **Load**, **More → Export** (and **Delete** where allowed) |

Each save shows its mission, objective, protagonist, location, cash, play time and save date. A postgame save says **Free roam** and how many endings it has.

- **Saving.** In game, **Save here** on an empty slot saves at once, named after the mission and location. **Save** on a filled slot asks *Overwrite slot N?* first. Rename a save under **More**.
- **Loading.** On the title screen, **Load** starts that save immediately. In game it first asks for confirmation, because anything since your last autosave is lost. Your current game is always backed up first.
- **Deleting** asks for confirmation and cannot be undone. Export first to keep a copy.
- **Esc / controller Back** closes an open dialog first, then the screen. Destructive dialogs start with focus on **Cancel**.

A save restores a checkpoint, the same one Continue uses. It does not freeze the exact frame where you opened the menu. Saving is unavailable during a roadside stop or while you recover from injury; the screen says why.

### Backups

| Backup | Made when |
| --- | --- |
| **Before last load** | You load any save. It holds the game you left. |
| **Before new game** | You start a new main game. It holds the game you left. |
| **Earlier autosave 1 and 2** | The two previous checkpoints of your current game. |
| **Previous game** | The game you played before your last load or new game, still whole on this device. |
| **Older game** | A game from before that, still on this device. Your next load or new game may reuse its space, so export it to keep it. |
| **Unreadable autosave** | A checkpoint autosave could not read and set aside. Export it for support or delete it to free space. |

Loading **Previous game** or **Older game** makes that game your Continue game again in place: nothing is copied over another game, and no other game's space is reused.

If Continue loses track of which game is current (its selection record is missing or damaged), the screen says so and lists every game on the device under **Backups**. Loading one of them makes it the Continue game; nothing is guessed, copied or removed.

## Move a game to another browser

1. On the save you want, choose **More → Export save file**. The browser downloads `rising-tides-<name>.json`.
2. In the other browser, open **Load Game** and choose **Import save file** (up to 6 MB).
3. Check the preview, choose a slot (the first empty one is preselected) and choose **Import**. If the slot is full, the dialog says which save it replaces.
4. Load it when you are ready. Importing never changes your current game.

Unsupported versions, malformed files and incomplete South Ferry families are refused with an explanation before anything is written. **Export original data** on an unreadable save downloads its exact stored bytes; it does not claim to repair them.

Saves live in this browser at this address. Graphics, sound and key-binding preferences, and the atlas's favorites and pins, are not part of a save file.

### South Ferry and the three endings

A late-game save is a family: the campaign, its sealed South Ferry arrival, earned ending marks and the separate pre-finale free-roam copy, plus which of the two should resume. A save file carries the whole family. A free-roam copy without its matching campaign, ferry arrival and ending record is refused, and an earlier checkpoint does not pick up ending records from elsewhere in the browser.

## Storage space

Every game on `dovvnloading.github.io` shares one browser storage quota of about 5 MB. Autosave always has priority:

- Before a slot, import, backup or load grows the stored saves, the game checks that there would still be room for two more autosave checkpoints. If not, it refuses with *Browser storage is full*. Export what you want to keep, delete saves you no longer need, and try again.
- If an autosave itself cannot be written because storage is full, the game shows **STORAGE FULL** and tells you to free space from **Save / Load**.
- Releasing an old game's space removes everything stored for it, including records from abandoned ferry crossings.

## Implementation

| Component | Responsibility |
| --- | --- |
| [`save-archive.ts`](../game/save-archive.ts) | Save-file validation, summaries, slots, family capture, backups, storage headroom, staged activation and in-place selection. |
| [`storage.ts`](../game/storage.ts) | Autosave rotation and save times (`<prefix>saved-at`, keyed by a fingerprint of each copy, so the save bytes never change), the Continue selection record and ferry/postgame storage. |
| [`archive-controller.ts`](../game/archive-controller.ts) | Read/write orchestration, import, export, backups and stale-record handling. |
| [`archive-lock.ts`](../game/archive-lock.ts) | Cross-tab coordination for save changes. |
| [`ui-save-archive.ts`](../game/ui-save-archive.ts) and [`save-archive.css`](../game/save-archive.css) | The Save / Load screen in the shared printed-menu style. |
| [`archive-viewer.ts`](../game/archive-viewer.ts) and [`entry.ts`](../game/entry.ts) | The `?saves=1` entry point. |
| [`main.ts`](../game/main.ts) | In-game save gates, new-game backups, Continue checks and full restoration on load. |
| [`core/save.ts`](../game/core/save.ts) | Authoritative checkpoint validation and restoration. |

### Writes and selection

Each slot is one JSON value. A write validates the whole save file, compares the exact bytes the player saw, writes, then reads back and verifies. Renames and deletions also check the record as shown, so an old dialog cannot act on a newer save from another tab.

Loading a save file uses three campaign banks. It stages the complete family in an inactive bank, verifies every stored value, then switches one selection record. The current and previous banks are never reclaimed. Returning to a game that is already kept whole in a bank (the autosave, **Previous game**, **Older game**, or any game while the selection is lost) only switches the selection record.

Save changes are serialized across tabs with the browser's Web Locks API. A tab with an older game stops autosaving once another tab changes Continue. Without Web Locks (older browsers, or a page served without HTTPS), the game still works: every write compares the exact selection and record it read before writing.

### Validation boundaries

Every embedded checkpoint passes through `decodeSave`. A save file accepts only its known fields and version, bounds its size and name length, and checks that ferry and free-roam records share the campaign's world seed and ferry identity. Summaries come from validated checkpoint data, not file labels. Names are single-line text; the screen turns pasted control and direction-override characters into spaces.

## Verification

The original Campaign Archive release reported 52 passing tests (22 in [`save-archive.test.ts`](../tests/save-archive.test.ts) and 30 storage, campaign-save and finale tests). The Save / Load revision keeps the same public save functions and was checked by the TypeScript build in the Pages workflow; those tests were not rerun for it. Reproduce them with:

```sh
node --import tsx --test tests/save-archive.test.ts tests/storage.test.ts tests/campaign-save.test.ts tests/finale.test.ts
```
