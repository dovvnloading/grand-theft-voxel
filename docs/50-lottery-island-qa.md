# Lottery and Saltwind Cay: follow-up QA

Requested after release of PR #142. Baseline: `b2a60b8`.

## Scope

Perform a human-operated visual review of the published game and an isolated copy of its unchanged production assets with disposable starting saves. Cover the island's complete walking route, all six attractions, coast/prop collision, both graphics modes, map/keepsakes, reload and free return. Inspect all six retailers, a complete prize wallet, legal lockout, round allowances, short/portrait layouts, and menu navigation. Review transaction and persistence boundaries independently.

Use existing regression suites where a concrete risk warrants them. Per `AGENTS.md`, do not add or expand automated checks, assertions, tests or workflows. Temporary rehearsal inputs remain outside the release. Record observed defects, fixes, evidence and remaining limits below; passing checks are not a guarantee of zero defects.

## Review record

Status: integrated with `main` at `1c164ee`. Source review complete. Runtime checks and the visual review have not been run yet; each needs owner approval under `AGENTS.md`.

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
- **City dressing count.** The expected `CITY_DRESSING.length` of 367 dates from the branch baseline. Since then, `main` has added the union-hall and recording-room landmark blocks and the industrial obstacles, and either can change the count. Confirm the value by running the existing `tests/city-dressing.test.ts` on this tree.

### Not yet verified

These need explicit owner instruction and approval before they run:

- `npm run typecheck`, and the existing targeted suites: city dressing, menu print, camera/render, simulation, storage/save, and combat/weapon handling.
- The visual review in the running game:
  - all six retailers and all six island attractions
  - a full wallet, plus short and portrait layouts
  - legal lockout, draw allowances, failed-save retry and reload
  - free return, collision and both graphics modes
  - keyboard and controller navigation
