# Living Waterfront

## Expansion intent

Make Vesper's waterways a playable part of the city: a varied aquatic fleet,
civilian skippers, opportunistic boarding and hijacking, and a marine police
response that follows the same wanted rules as the streets.

The expansion shipped through PR #147, with incremental implementation commits
preserved on `feat/living-waterfront`. PR #149 completes compatibility with the
regional campaign that landed during release.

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

### Implemented

- Seven authored hulls: jet ski, speedboat, fishing skiff, cabin cruiser, diesel
  workboat, rescue RIB and marine interceptor. The fleet stays outside road
  selection pools and uses full hull footprints, water drag, reverse thrust,
  speed-dependent rudder authority and wave response.
- Seven signed shore access points, dock ladders, navigation buoys, pier and
  freighter collision, and cached water navigation. Civilian skippers cruise,
  call at berths, depart, yield and recover from traffic blockages.
- Shore, swimmer and alongside boarding; occupied-boat hijacking; visible
  displaced skippers; swimming stamina, hull contact and safe ladder clearance.
- Dedicated marine-police role and bounded dispatch, pursuit, warnings, boarding
  arrests and conditional armed escalation. Quay targets remain visible only
  with clear sightlines. Road missions keep their existing patrol allocation.
- Handcrafted voxel vessels and seated occupants, the player's actual clothing,
  animated drives and helm, damage-aware navigation lamps, emergency lights,
  pooled wakes and swimmer visuals. Audio has a bounded four-voice marine mixer.
- Marine chart, berth routing, knots and compass HUD, and compatible saves.
  Up to 32 authored/acquired vessels are retained per checkpoint; total marine
  population is capped at 48 and also obeys the global vehicle ceiling. At the
  retention limit, new acquisitions have explicit temporary-use status, remain
  saved while active, and can be reclaimed only after abandonment offscreen.
  Civilian replenishment reserves three marine-police slots.
- Road dispatch cannot remove acquired watercraft. Required companion extractions
  stay on land. Swimming cannot overwrite a safe recovery checkpoint.

### Verification record

The first implementation passed the production build and all 37 existing vehicle
presentation, catalog, effects and feedback cases. The six existing simulation,
save, capacity, destruction and storage suites ran 73 cases: 69 passed initially.
Three failures identified road/harbor patrol role coupling and led to a dedicated
marine-police role and an explicit water-response gate. All three now pass their
focused reruns. The final capacity suite passes all five cases, and the final
presentation/catalog/effects/feedback rerun again passes all 37 cases. The integrated
production build passes after preserving main's PR #148 crane-control improvements.

The fourth case, `legacy low-health cold car`, also fails unchanged on the original
main commit `0abf99fa5b4e26b91412529c4e6b62681c628b16`: it expects an absent burning
flag while the existing wear path creates `burning: false`. No test was modified.

A manual core-simulation rehearsal covered boarding the jet ski, departure,
turning, braking, offshore checkpoint round-trip, swimming, hijacking an occupied
fishing boat and dispatch into marine pursuit. A stationary stolen skiff was hailed
and arrested at 23.05 seconds; a moving stolen jet ski broke sight, entered search
and cleared pursuit at 24.02 seconds with full health. Ambient-vessel save/reload,
blocked-ladder clearance and swimmer/hull contact were also rehearsed.
Browser visual review of localhost
was blocked by the browser URL policy; hosted gameplay review is tracked separately.
No new automated checks, assertions, test cases or CI jobs were added.

### Regional campaign integration

The expansion shipped in PR #147. The concurrent regional campaign release now
preserves harbor support through regional world wrappers and accepts the union of
marine and regional road coordinates in protagonist saves. A follow-up keeps
marine officers eligible as witnesses in the new street-report system while
retaining pier and building sightline checks. Marine boarding and swimming entry
honor the December epilogue's existing foot-only simulation.
Marine engine, horn and fire audio, wakes and castaway effects are suppressed while
that simulation is paused. Far Shore hides mainland vessels and marina effects
without changing saved ownership, hull condition or position.

The existing street-report and finale suites pass all 15 cases. Manual checkpoint
round-trips restored an offshore Needle jet ski and all seven authored vessels in
chapters 19, 23 and 25, and restored a Saltmere road car at Z=900 alongside that
retained fleet. Marine officers reported a visible incident in both original and
expanded worlds; an intervening pier correctly prevented the report. December
boarding and ladder-entry attempts left the player safely on foot.

The public Pages deployment completed successfully. Live visual review remains
blocked because the visible review browser reports its graphics renderer as
disabled and cannot create a WebGL 2 context, including after a reload. The
simulation rehearsals above are not a visual gameplay sign-off.
