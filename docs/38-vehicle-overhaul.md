# Vehicle systems — 0.5.0

This release upgraded the shared vehicle systems across the then-existing 177-model fleet. The later [regional-vehicle addition](40-regional-vehicles.md) brings the catalogue to 187 models and 30 body families using the same lighting, damage and save systems. The game keeps its overhead camera, rigid vehicle footprints, authored missions and version-one save format.

## Lighting and bodywork

Decorative headlight planes are removed. Four pooled Three.js spotlights provide two pairs of dipped halogen projectors: the player's car and the nearest eligible moving vehicle. On foot the nearest two eligible cars receive the pairs. Each lamp uses its actual lens transform, including chassis movement and crash displacement, plus a generated cutoff texture. The high preset updates bounded 512/256-pixel shadow maps at up to 30 Hz. The low preset uses one pair, disables shadow maps and limits its reach against the world collision geometry. Low mode's center-ray approximation is less precise at corners than high mode's shadows.

Cars without an active driver switch off their lamps. The scheduled county coach keeps its existing ignition behavior. Headlamp integrity follows both the front panel and the relevant side, so one corner can go dark before the other. Brake and service lights retain their existing meanings.

Crash direction is transformed into vehicle-local front/rear/left/right damage. Original model vertices are retained and deformation is always rebuilt from them, preventing cumulative drift. Crushed ends, buckled panels, scraped paint, shattered glass strips and blackened wreck shells remain visible without changing the authoritative collision body. Repairs restore the original geometry and lamps. Garaged models use the same saved panel damage with the ignition off.

## Mechanical feedback

Collision severity uses the change in velocity and each model's existing mass/resistance. The body has a bounded damped suspension response to measured acceleration, braking and cornering. Wheel joints counter the chassis movement to keep the tires on the road. Reduced Motion removes sprung body motion.

Engine power falls progressively below 42% condition. The existing arcade drivetrain and steering model remain authoritative. A shared presentation calculation derives automatic gear selection, RPM and side-slip from the actual vehicle velocity and model specification. Both the recorded engine loops and procedural fallback follow those revs; a wreck's engine goes silent. The HUD shows the gear, tachometer, condition and a persistent fire warning. Tire audio responds to sideways sliding as well as the handbrake.

## Fire and destruction

Actual critical damage, sustained incendiary damage or a sufficiently powerful nearby blast can ignite a vehicle. Existing low-condition saves and authored disabled vehicles start cold; they do not spontaneously explode on load.

Ignition provides a two-second grace period before secondary engine damage and eight seconds before the explosion. The player receives an engine-fire warning and can leave the car normally. Fire damage and blast damage are simulation events, not rendering effects. A car explodes only once. Nearby vehicles receive radial damage and outward impulses; people can be injured and the crowd reacts. Solid world geometry blocks the blast. A secondary ignition gets a new full escape window, so a pileup cannot recursively explode in one tick.

The extinguisher clears the vehicle fire and countdown, then suppresses immediate re-ignition for twelve seconds. Field repair kits restore damage proportionally; full workshop repairs restore the body and thermal state. A wreck cannot be resurrected by a repair kit. An actively burning or overheated vehicle cannot be stored in the garage to freeze its fire timer. Mission vehicle recovery waits for the active explosion before restoring the last safe checkpoint.

## Effects and limits

The effects renderer uses fixed instance buffers for procedural engine smoke, flames, embers, fireballs, fragments, scorch marks, shockwaves and tire tracks. Smoke trails respond to vehicle velocity and wind. Fire remains audible after the driver leaves the car. High mode limits presentation to 128 smoke particles, 72 flame particles, 144 sparks, 80 debris fragments, 192 surface marks and six shockwaves. Low mode reduces those budgets. Two fire lights are shared across all sources.

Reduced Motion and Reduced Flashes govern the new presentation. Pause freezes its timers. Reset, quality changes and disposal release or retire the relevant transient state. Presentation randomness is separate from the simulation RNG.

## Save compatibility

The optional `VehicleSnapshot.damage` record is additive to save version one. It stores panel condition, heat, burning/exploded state, elapsed fire time and suppression. Snapshot/restore paths copy it, including county parking, mission transports and the safehouse garage. Validation rejects non-finite or out-of-range panel/timer values and contradictory shared snapshots. A saved active fire resumes its elapsed fuse rather than receiving a new escape window. Legacy snapshots without the record remain accepted. Automatic failure recovery extinguishes a restored fire while preserving the damaged body and health, preventing a trapped burning checkpoint from becoming an endless retry loop.

## Validation

- `npm test`: the existing campaign, county, save, collision, fleet, audio and rendering contracts, plus targeted damage/fire, persistence, presentation, suspension and bounded-effects tests.
- `npm run build`: TypeScript compilation and the production bundle/source archive.
- `npm run vehicles:qa`: the deterministic catalogue-wide road/impact/entry-exit matrix, reserved spawn boundaries and seeded city traffic soak. The original overhaul covered 177 models; the command reads the current catalogue.
- `npm run vehicles:render-qa` exercises production headlight, model and effects shaders in Chromium WebGL, lighting and occlusion probes, normal-scale game frames, high/low and comfort settings, and repeated effect cycles. Select `vehicle-rendering` in Manual game QA to generate the report and frames. They are available in that run’s `vehicle-rendering` artifact.

The simulation remains a planar arcade driving model with authored deformation, not a soft-body vehicle solver. The graphics budgets intentionally prioritize the player's vehicle and nearby traffic. These limits keep the improvements suitable for the browser game without changing its rendering architecture or adding a new runtime dependency.
