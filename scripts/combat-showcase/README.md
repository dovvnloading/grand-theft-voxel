# Combat visual bench

Run `npm run dev`, then open `/scripts/combat-showcase/`. This developer entry uses the shipped combat rays, civilian damage/knockdown/vehicle-contact logic, crowd batch, character and weapon models, and `ViolenceEffects`. It is not imported by the production game and does not load or modify player saves.

Ten repeatable scenes cover the sidearm, automatic, scattergun, a fatal hit, a 28 m/s vehicle crossing, metal and concrete impacts, and a complete fire/reload/fire sequence for each weapon. The car's trajectory is scripted; injury and hit reactions are calculated by the actual core systems. Seed 1998 and a 60 Hz fixed step keep replays comparable. Presentation switches persist between replays. Pause, frame-step and slow motion allow close inspection of tracers, muzzle flashes and mechanical animation. Action, arena and weapon cameras expose impact placement and handling details. The optional sound toggle enables the shipped procedural audio.

For a single file that runs without external requests:

```sh
npm run combat:showcase
```

This uses the already installed esbuild dependency and writes `artifacts/combat-showcase.html` (ignored by git). No server, deployment, new package, or network asset is needed to open the resulting HTML. A browser with WebGL 2 is required.

## Repeatable browser QA

`npm run combat:qa` builds that same standalone file, opens it in headless Chromium and writes `artifacts/combat-qa/report.json` plus screenshots. It runs the actual WebGL shaders and production simulation/render modules. Browser automation tools are optional development dependencies kept under the ignored `artifacts` directory, outside the game's dependency tree:

```sh
npm install --prefix artifacts/showcase-tools --no-save --package-lock=false playwright
npx --prefix artifacts/showcase-tools playwright install chromium
npm run combat:qa
```

An existing Chromium installation can be selected with `SHOWCASE_CHROMIUM=/absolute/path/to/chromium`. Set `SHOWCASE_TOOLS` to use another directory containing Playwright or Playwright Core. On a Linux host requiring a bundled serverless Chromium:

```sh
npm install --prefix artifacts/showcase-tools --no-save --package-lock=false playwright-core @sparticuz/chromium
mkdir -p artifacts/tmp
TMPDIR="$PWD/artifacts/tmp" SHOWCASE_SERVERLESS=1 npm run combat:qa
```

The test exits with a nonzero status and preserves a report/failure screenshot when an assertion fails. Missing optional tools produce an installation hint; the script does not install software or change the game on its own. It reads the bench through `file://`, requires no server and checks that the standalone page makes no external HTTP requests.

The report covers:

- Frames 22, 30, 80 and 240 of all ten scenes, with shader checks, finite weapon poses and high/low effect-budget assertions.
- Completed reloads that refill each magazine and conserve total ammunition, and metal/concrete hits that create no blood or civilian damage.
- All 24 combinations of blood intensity, quality, reduced motion and reduced flashes in both scattergun and metal-impact scenes: 48 cases, each checked at four frames against the default gameplay outcome.
- Pause stability across animation frames, immediate blood-off changes while paused, deterministic replay, and expiry of every effect after 106 simulated seconds.
- A 390px mobile viewport with a visible canvas and no horizontal overflow.

These checks establish browser execution, lifecycle correctness and reproducible captures. Inspect the images and listen in the interactive bench for artistic acceptance. A headless software-rendered pass does not establish frame rate on representative player hardware.

## Visual acceptance

Check the muzzle meets the weapon, traces stop at the first hit, metal impacts produce no blood, facade splashes do not paint through the nearer wall, a fatal pool follows the body while settling, and particles become ground drops. Inspect full/reduced/off blood and both accessibility toggles. Pause must freeze state and effect aging. Replay must clear previous blood. High/low quality must retain readable hits within the displayed three-batch effect budget.

The status panel reports renderer shader errors. For reproducible browser automation, this page alone exposes `window.__COMBAT_SHOWCASE__` with `reset(scene)`, `advance(steps)`, `view('action' | 'arena' | 'weapon')`, `configure(settings)`, and `snapshot()`. `reset` and `advance` pause realtime playback. Each `advance` call is capped at 6,000 fixed steps; the QA script chunks longer expiry checks. Snapshots include ammunition, reload time, weapon pose, presentation settings, effect counts and shader errors. An empty `shaderErrors` array is useful only after drawing the relevant scene/settings combinations in a WebGL browser; building this file or passing the unit tests does not prove shader execution or visual quality.
