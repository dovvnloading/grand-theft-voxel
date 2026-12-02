# Combat visual bench

Run `npm run dev`, then open `/scripts/combat-showcase/`. This developer entry uses the shipped combat rays, civilian damage/knockdown/vehicle-contact logic, crowd batch, character and weapon models, and `ViolenceEffects`. It is not imported by the production game and does not load or modify player saves.

Six repeatable scenes cover the sidearm, automatic, scattergun, a fatal hit, a 28 m/s vehicle crossing, and a vehicle blocking a shot. The car's trajectory is scripted; injury and hit reactions are calculated by the actual core systems. Seed 1998 and a 60 Hz fixed step keep replays comparable. Presentation switches persist between replays. Pause and frame-step allow close inspection of short tracers and muzzle flashes.

For a single file that runs without external requests:

```sh
npm run combat:showcase
```

This uses the already installed esbuild dependency and writes `artifacts/combat-showcase.html` (ignored by git). No server, deployment, new package, or network asset is needed to open the resulting HTML. A browser with WebGL 2 is required.

## Visual acceptance

Check the muzzle meets the weapon, traces stop at the first hit, metal impacts produce no blood, facade splashes do not paint through the nearer wall, a fatal pool follows the body while settling, and particles become ground drops. Inspect full/reduced/off blood and both accessibility toggles. Pause must freeze state and effect aging. Replay must clear previous blood. High/low quality must retain readable hits within the displayed three-batch effect budget.

The status panel reports renderer shader errors. For reproducible browser automation, this page alone exposes `window.__COMBAT_SHOWCASE__` with `reset(scene)`, `advance(steps)`, and `snapshot()`. `reset` and `advance` pause realtime playback. An empty `shaderErrors` array is useful only after drawing each scene/settings combination on an actual GPU; building this file or passing the unit tests does not prove GPU compilation or visual quality.
