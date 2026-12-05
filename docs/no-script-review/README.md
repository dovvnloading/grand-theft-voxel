# NO SCRIPT review saves

These are separate sample city-exploration campaigns for reviewing the feature in a graphics-capable browser. They contain no user campaign data and do not award story milestones. The `.gtvsave` files use the game's normal portable save format, imported through Save / Load.

**Visual verification is blocked in the available review browser:** it cannot create a WebGL2 context, including for the existing public game. These fixtures passed archive decoding and full save restoration in the production code. That establishes state validity, not the appearance or feel of gameplay.

## Import a review scene

1. Open **Load Game** from the title menu or **Save / Load** from the pause menu. From pause, use **Save** on an empty slot before importing if you want a separate named copy of your current game; a saved row's **More** menu also offers **Export save file**.
2. Choose **Import save file** and select one of the `.gtvsave` files below.
3. In the import dialog, choose an empty numbered slot under **Import into**, then select **Import**. Importing stores the review save in that slot without replacing or starting the current game. Choosing an occupied slot replaces that slot's record.
4. Select **Load** on the imported slot's row. From the pause menu, confirm **Load** in the dialog; from the title menu, the row loads directly. Loading another game preserves the current game under **Backups** first.
5. Review the scene in a browser with WebGL2 support. Controls below assume the default bindings; the HUD follows any remapped controls.

If the import reports that storage is full, use **More → Export save file** for saves you want to retain, then delete an unwanted saved record and retry. The save system reserves room for future autosaves before adding a stored record; a rejected import does not load the review scene.

| File | Starting scene | Useful review checks |
| --- | --- | --- |
| [second-shift-doorway.gtvsave](second-shift-doorway.gtvsave) | Mara at Second Shift's open doorway; ordinary adult occupants, intact goods, no active incident or wanted response. | Walk inside at normal zoom. Check shop circulation, actor grounding, physical goods, and contextual instructions. Press **Q** near an occupant to make a demand; **E** uses a reachable item. Confirm that starting an incident grants no cash. |
| [vale-row-partner-ready.gtvsave](vale-row-partner-ready.gtvsave) | Mara and a physically present Kian at Vale & Row. Kian is enrolled through the regular partner invitation and meeting flow and is holding position. | Confirm both bodies are visible and independently positioned. Enter the shop and start a confrontation. Use the partner controls to follow or hold; review participant reactions and then switch characters during the active incident. The outgoing lead should stay at their actual position. |
| [vale-row-known-car-escape.gtvsave](vale-row-known-car-escape.gtvsave) | An active shared Vale & Row incident: Mara carries the tailoring cases, Kian holds near the doorway, and the alarm has been reported. Police remember an existing street vehicle from a staged prior observation. No goods have settled into cash. | Inspect the police description and the partner marker, try the physical character handoff, and bring both leads away from the scene. Losing the pursuit and leaving with the goods should pay once. Reload before settlement to confirm the carried value, depleted stock, real partner and known vehicle survive. Reload after settlement to confirm no second payout. |

The active escape fixture deliberately preserves an alert and its historical evidence, while live observers and search assignments start fresh. It does not spawn a police officer beside the player or fabricate current sight. Kian initially holds close to the shop, so moving Mara alone cannot finish the shared escape after she has handed control over or while Kian carries goods.

For hostage review, begin with either quiet shop scene, make a demand, approach an eligible adult and use the contextual **Q** action. Verify slow attached movement, a clear release action, and release on damage. Saving and loading a held state should release the attachment while retaining the incident, injuries, goods and police evidence. No fixture imports a still-attached hostage: release on load is intentional.

## Regenerate

From the repository root, after dependency installation:

```sh
node --import tsx scripts/no-script-review-fixtures.ts
```

The generator uses `createCityExplorationState`, normal partner enrollment, the contextual incident input, production checkpoint capture/serialization, and the portable archive encoding used by Save / Load. It validates every generated archive with `decodeArchive`, restores it with `restoreSave`, and checks that the relevant incident, partner and evidence survived. It writes only these sample files and never accesses browser storage.
