# Lottery and Saltwind Cay: follow-up QA

Requested after release of PR #142. Baseline: `b2a60b8`.

## Scope

Perform a human-operated visual review of the published game and an isolated copy of its unchanged production assets with disposable starting saves. Cover the island's complete walking route, all six attractions, coast/prop collision, both graphics modes, map/keepsakes, reload and free return. Inspect all six retailers, a complete prize wallet, legal lockout, round allowances, short/portrait layouts, and menu navigation. Review transaction and persistence boundaries independently.

Use existing regression suites where a concrete risk warrants them. Per `AGENTS.md`, do not add or expand automated checks, assertions, tests or workflows. Temporary rehearsal inputs remain outside the release. Record observed defects, fixes, evidence and remaining limits below; passing checks are not a guarantee of zero defects.

## Review record

Status: integrated with `main` at `63629e6` for release. The owner approved publishing to the public GitHub Pages game on 2026-12-05. Source review is complete. The typecheck and the targeted existing tests ran locally with owner approval on 2026-12-04, against `main` at `1c164ee`. Three failures are in data this branch doesn't touch. The visual review has not been run.

The second integration rebuilt the lottery changes on `main`'s restyle of the counter (print palette, Saltwind art and postcard faces). This branch adds back:

- the scrolling page wrapper, now using `main`'s scrollbar colours
- the receipt status messages
- the island-only counter note

The pause-overview expectation now also includes `main`'s new `workshop` entry. No world or city-dressing input changed between `1c164ee` and `63629e6`.

### Fixes in this branch

- **Menu return path.** Nested child menus (Pause → Lottery → Places → Lottery) now unwind one level at a time instead of returning to the wrong parent.
- **Short viewports.** At 700 px tall or less, the whole counter page scrolls between the masthead and the receipt footer, so a full wallet no longer hides the selected receipt. The page is not a focus stop: controls scroll it into view, and a controller reaches the product tabs directly from Close.
- **Narrow masthead.** At 520 px wide or less, the cash total moves under the title and the Close button gets a 44 × 48 px target.
- **Receipt status.** The footer clears stale messages when the terminal opens and reports pending and completed saves. On Saltwind Cay the counter explains that licensed counters are on the mainland instead of offering a retailer route.
- **Filling-station canopies.** The broad roof panels cut away while the player is beneath them, and the fascia, edging and structure stay. They are hidden in place inside their existing spatial batches. Only the changed matrices are uploaded.
- **Bungalows.** The roof slope now meets the gable and eaves exactly. The west path runs straight up to Bungalow No. 2's porch steps, and the BUNGALOWS signpost moves off the realigned path.
- **Low Tide Café.** An open rafter section over the serving side keeps the counter visible from above.
- **Island camera.** The camera clears a roof immediately and eases back afterwards, matching the mainland camera.
- **Ferry boarding.** Boarding clears transient foot, combat and arsenal actions (dodge, burst, reload, aim), so none resume on return.

### Integration with `main`

- `CityView.update` keeps `main`'s seventh argument, `northbankOpen`, which controls the far bank. The player position is added as an eighth argument for the canopy cutaway.
- The menu return stack replaces the single `returnScreen` field and keeps `main`'s `'water'` route mode.
- Boarding keeps `main`'s South Ferry restriction during the storm (`s.regional?.storm` in `vacationPrompt`). `vacationInteract` only boards through that prompt.
- The pause-overview assertion in `tests/menu-print.test.ts` now lists both `rail-directory` and `lottery` in `game/ui-pause.ts` order. This corrects an existing expected value; no test was added.

### Source-review notes

- **Zero-scale cutaway matrices.** The city shader divides by instance extent, so hidden instances produce non-finite per-vertex values. Their position is still finite and every triangle has zero area, so no fragments are rasterized in the colour or shadow pass. The only raycasts in the renderer intersect ground planes, not city meshes. The bounds stay full-size, so culling stays conservative.
- **City dressing count.** The expected `CITY_DRESSING.length` of 367 still holds on the integrated tree. `tests/city-dressing.test.ts` passes, including after `main` added the union-hall, recording-room and industrial obstacles.

### Local checks on the integrated tree

| Check | Result |
| --- | --- |
| `npm run typecheck` | Pass |
| `tests/city-dressing.test.ts` | Pass |
| `tests/menu-print.test.ts` | Pass |
| `tests/render-camera.test.ts` | Pass |
| `tests/storage.test.ts` | 5 / 5 pass |
| `tests/campaign-save.test.ts` | 12 / 12 pass |
| `tests/combat.test.ts` | 17 / 17 pass |
| `tests/weapon-handling.test.ts` | 10 / 10 pass |
| `tests/city-world.test.ts` | 2 / 4 pass |
| `tests/simulation.test.ts` | 35 / 36 pass |

In `city-world`, the passing cases include the one that builds the whole city through `createCity`, so it exercises this branch's canopy cutaway. The two failures are about two landmarks added on `main`:

- Longshoremen's Hall has no four-metre interaction pad.
- `city-blackglass-private-booth-1` breaks horizontal street and sidewalk clearance.

The `simulation` failure is *a responding patrol reaches the yard through the west gate instead of its southern fence* ("the actual AI must drive into the yard").

This branch changes none of the world, landmark, navigation or police files these cases read. Its only simulation-side change runs at ferry boarding. These files were not run against `main` itself, so the failures are attributed by inspection, not by a run.

### Not yet verified

These need explicit owner instruction and approval before they run:

- The visual review in the running game:
  - all six retailers and all six island attractions
  - a full wallet, plus short and portrait layouts
  - legal lockout, draw allowances, failed-save retry and reload
  - free return, collision and both graphics modes
  - keyboard and controller navigation
