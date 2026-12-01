# Combat, blood and pedestrian impacts

## Delivery status

Work in progress on `codex/blood-and-impact-system`. This plan is committed first so the draft PR preserves the scope while implementation continues.

## Playable scope

- Deterministic impacts shared by melee, firearms and moving vehicles.
- Damageable street pedestrians, directional hit reactions, knockdown, fatal impacts and nearby panic.
- Fictional arcade firearms with aiming, weapon selection, ammunition, reloads and solid-cover occlusion.
- Directional voxel blood bursts, surface splashes, settling stains and pools with hard effect budgets and cleanup.
- Muzzle, tracer, impact and audio feedback plus blood intensity settings and existing reduced-motion/reduced-flash support.
- Authored mission failure/retry behavior and compatibility with legacy version 1 checkpoints.

## Implementation sequence

1. Inspect fixed-step simulation, actors, ambient rendering and input/settings contracts.
2. Establish renderer-independent combat and impact contracts and seeded pedestrian state.
3. Integrate firearms, melee and swept vehicle contacts.
4. Add bounded blood and character effects; wire controls, settings, HUD and sound.
5. Verify cover blocking, collision edges, deterministic behavior, mission recovery, saves and budgets.
6. Run the complete tests, production build and vehicle QA; record results and acceptance steps.

## Quality gates

Damage must not depend on render frame rate. Vehicles must not tunnel through people at speed; parked vehicles must not repeatedly damage overlap. One impact must not deal damage every tick. Hits must stop at solid cover and nearer vehicles. Effects and bodies need hard limits. Reset/retry clears stale feedback. Existing campaign tests and save fixtures remain regression gates.

## Continuation notes

Starting revision: `91954c2` on `main`. The game uses TypeScript, Three.js and Vite, with Node tests through tsx. Simulation lives in `game/core`; ambient pedestrians currently live in `game/render/street-life.ts`. Validation: `npm test`, `npm run build`, `npm run vehicles:qa`.

Final implementation, controls and validation evidence will replace this work-in-progress status before review.
