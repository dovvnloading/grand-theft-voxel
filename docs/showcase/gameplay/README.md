# Vesper Bay — gameplay gallery

Still frames from the README’s gameplay clips. Open any **Watch the GIF** link for the animated version.

These are scripted gameplay replays rendered by the game itself, using the simulation, Three.js renderer and HUD from source revision [`eb76f5a`](https://github.com/dovvnloading/grand-theft-voxel/commit/eb76f5a1fb5beb0886f9681c29a50f59e3065642). The harbor cover on the main README is separately credited [promotional artwork](../../13-audio-and-asset-provenance.md#readme-showcase).

## The long way home

![The Aster hatchback on Breakwater’s freight road, with the vehicle HUD and street map visible.](night-drive.webp)

**[Watch the GIF](night-drive.gif)** · 10 seconds

The starting Aster accelerates north through Breakwater, passes the working waterfront and turns through the freight-road intersection. Traffic, vehicle handling, headlights and the following camera come from the running game.

## Answer the call

![Mara at the harbor payphone during the opening assignment.](street-life.webp)

**[Watch the GIF](street-life.gif)** · 9 seconds

Mara steps out of the Aster, walks around its rear to the harbor payphone, answers Denny, returns to the car and pulls away. The clip shows the actual transition between walking, physical interaction and driving. GIF playback is silent; the playable opening includes recorded dialogue.

## Lose the tail

![The Crown Regent in Blackglass during an active police pursuit.](after-hours.webp)

**[Watch the GIF](after-hours.gif)** · 9 seconds

The Crown Regent turns through Blackglass with a responding patrol, then breaks contact around the next block. Before recording, the replay completes the opening’s delivery, desk interaction and sedan collection through ordinary driving, walking and interaction inputs. Recording begins after approximately **95.33 simulation seconds** of that route, with the naturally spawned patrol already approaching.

## The whole city

[![The live street atlas with all six districts, job contacts, services and the current route.](city-atlas.webp)](city-atlas.webp)

The in-game atlas, captured after the Breakwater drive. It replaces the earlier showcase image whose large map panel was blank.

## How the footage is made

The [scene definitions](../../../scripts/showcase/scenes.ts) feed normal controls into the existing simulation. The [capture page](../../../scripts/showcase/page.ts) imports the shipped `GameRenderer` and `GameUI` modules and advances the scene explicitly. The chase route is based on the repository’s [input-driven opening playthrough](../../../tests/playthrough.test.ts); it does not place a patrol beside the player or set mission-completion flags.

The driving and phone scenes idle for six simulation seconds before recording so the initial district announcement can finish. The phone scene uses the game’s normal zoom range to bring the on-foot interaction closer. Gameplay, mission prompts and subtitles use the shipped HUD; audio playback and the radio readout are omitted from the silent capture harness.

| Capture property | Value |
| :--- | :--- |
| Simulation | 60 fixed steps per second |
| Source capture | 15 rendered frames per second |
| GIF playback | 12 frames per second, sampled from the source capture |
| Source viewport | 1280 × 800 pixels |
| GIF dimensions | 800 × 500 pixels |
| Still dimensions | 1280 × 800 pixels |
| Timing | One second of playback equals one simulation second |
| GIF encoding | Light grain reduction, a 96-color adaptive palette without dithering, Gifsicle optimization (`-O3 --lossy=60`), continuous loop |
| Still selection | A frame from the middle of each clip, encoded as WebP |
| Source frame counts | 150 for `night-drive`; 135 each for `street-life` and `after-hours` |
| GIF frame counts | 120 for `night-drive`; 108 each for `street-life` and `after-hours` |

The capture process can run more slowly than playback. Timing follows simulation steps, so these clips demonstrate gameplay and are **not performance benchmarks**. Rendering, font fallback and particle details can vary between machines even when the input route is the same.

## Regenerate the showcase

Use **Node.js 22+**, **FFmpeg** and **Gifsicle 1.93+** on `PATH`, and a Chromium installation with **WebGL 2** support. Run the commands from the repository root. Capture dependencies are kept under the ignored `artifacts/` directory, separate from the game’s dependencies.

```sh
npm ci
npm install --prefix artifacts/showcase-tools playwright@1.61.1
node artifacts/showcase-tools/node_modules/playwright/cli.js install chromium
node scripts/capture-showcase.mjs
```

The [capture runner](../../../scripts/capture-showcase.mjs) starts its own local Vite server, renders each scene, encodes the GIFs and creates the still frames. The driving capture also exports the city atlas. It writes the finished media to `docs/showcase/gameplay/`. Raw PNG frames and per-frame simulation records go to `artifacts/showcase-capture/<scene>/` for inspection.

To regenerate only one clip:

```sh
node scripts/capture-showcase.mjs after-hours
```

Accepted scene names are `night-drive`, `street-life` and `after-hours`. Multiple names can be supplied in one command.

To re-encode existing source frames without replaying the game:

```sh
node scripts/capture-showcase.mjs --encode-only after-hours
```

<details>
<summary><strong>Alternative Chromium and capture-tool locations</strong></summary>

The runner supports these optional environment variables:

| Variable | Purpose |
| :--- | :--- |
| `SHOWCASE_TOOLS` | Directory containing the capture dependencies; defaults to `artifacts/showcase-tools`. |
| `SHOWCASE_CHROMIUM` | Path to an existing Chromium executable. |
| `SHOWCASE_GIFSICLE` | Path to a Gifsicle executable when it is not on `PATH`. |
| `SHOWCASE_SERVERLESS=1` | Use the optional `@sparticuz/chromium` package and its software-rendering launch arguments. |

For a serverless environment without a system Chromium installation:

```sh
npm install --prefix artifacts/showcase-tools playwright-core@1.61.1 @sparticuz/chromium@158.0.0
SHOWCASE_SERVERLESS=1 node scripts/capture-showcase.mjs
```

If the environment requires temporary files to stay in the project directory, create a writable directory under `artifacts/` and set `TMPDIR` to its absolute path when launching the runner. The source game and capture routes remain the same.

</details>

After a recapture, inspect the animation and still frames, check the clip durations, and update captions if the recorded route changed. Keep capture tools and raw frames out of commits; commit the finished GIFs, WebP stills and any intentional script or documentation updates.

[Back to the game README](../../../README.md) · [Play in your browser](https://dovvnloading.github.io/grand-theft-voxel/)
