# Living Waterfront

## Expansion intent

Make Vesper's waterways a playable part of the city: a varied aquatic fleet,
civilian skippers, opportunistic boarding and hijacking, and a marine police
response that follows the same wanted rules as the streets.

The expansion is being developed on `feat/living-waterfront`, with incremental
commits preserved in its pull request.

## Implementation goals

- Distinct jet ski, leisure, working and police vessels with readable silhouettes,
  individual handling, visible occupants, water motion, wakes and navigation lights.
- Water-only navigation, shoreline and dock collision, sensible boarding access,
  safe disembarkation, and bounded ambient traffic.
- Civilian cruising and reactions to theft; police patrol and pursuit on water.
- Integration with vehicle condition, interaction prompts, map markers, audio,
  checkpoints and recovery. Road and aircraft populations remain independently
  allocated.
- Verification through the existing TypeScript, build and relevant simulation
  checks plus a visible gameplay review. No new automated checks or test suites
  are introduced.

## Delivery notes

Implementation and verification results will be recorded here as work lands.
