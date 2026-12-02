# Combat presentation captures

These images were recorded from `scripts/combat-showcase/`, which imports the game's production simulation, weapon models, animation controller and effects. They contain no externally generated artwork or added animation.

- `weapon-handling.gif`: seed 1998; `reload-sidearm`, `reload-automatic` and `reload-scattergun`, in that order. Each sequence advances 48 frames of five fixed 60 Hz steps, rendered at 900 × 600 and encoded at 12 fps / 720 × 480. Each four-second segment includes firing, reloading and a subsequent shot. The GIF has no audio.
- `blood-impact.webp`: seed 1998; `scattergun`, action camera, after 29 fixed steps. This captures directional droplets, ground deposits, the facade splash and a falling character.

Rebuild the bench with `npm run combat:showcase`. Use its `window.__COMBAT_SHOWCASE__` API to `reset(scene)`, select `view('weapon')` or `view('action')`, and `advance(steps)` before taking screenshots. The captures hide the bench header/sidebar and retain its original scene caption; the game meshes and effects are unchanged. FFmpeg encodes the captured PNG frames into GIF/WebP. Optional Chromium automation setup is documented in the [bench guide](../../../scripts/combat-showcase/README.md).

The [presentation implementation and validation record](../../29-combat-presentation-polish.md) separates software WebGL checks from representative hardware performance and listening checks.
