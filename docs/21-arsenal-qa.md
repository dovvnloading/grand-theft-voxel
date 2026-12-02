# Vesper Bay weapon locker

## City pickups and ammunition

Before the acquisition pass, every slot could be equipped from a fresh save and an empty magazine refilled itself. The first street playtest also found a partly obscured ammo label by Harbor Master and several cases occupying the same position relative to their forecourts. The final pass moved the tin clear of the roof and placed cases at identifiable features including a stage door, a stairwell and a garage workbench. [Six districts at gameplay zoom](showcase/city-weapon-pickups.webp)

The 1920 × 1080 production playtest started a fresh city shift, collected the Mercer P9 and 18 light rounds, fired once and reloaded. Continuing the save restored 9 loaded and 17 in reserve. Both locker route buttons guided the player to the appropriate pickup. Collecting the item restored the existing ticket route. The atlas also cleared a supply route on request.

For later districts, the test used checkpoint fixtures earned through simulated contract handoffs and record collections. The browser finished a contract to unlock new leads, then approached and claimed the remaining weapons with normal controls. Crown Development stayed sealed on a fresh shift. At Quinn Scrapworks, the player claimed one launcher round, spent it and retried the checkpoint. The empty launcher and the depot’s resupply time both survived.

The full suite passed 160 tests. Acquisition checks cover street and pedestrian access to all 20 sites, distinct contract counts, both campaign and free-roam gates, partial tins, interrupted reloads, reserve limits, legacy equipment and depleted supplies across retries. The Chrome pass reported zero console or page errors.

## Findings before the revision

At normal driving zoom, bright tracer lines and concentric rings dominated the impacts. In the locker the rocket tube carried gilt stars, the machine pistol wore turquoise enamel, and a suspended crystal filled the gravity mortar. Oversized nameplates and repeated grip profiles made the eight objects look like a set. The previous audio path used pitched oscillators for the rocket, the thrown charge and the gravity field.

## Inspection and street tests

The locker and the character now use the same eight revised models. Yaw and pitch checks covered three extreme angles per model. The first close-up pass caught a blocked muzzle and overly flat grips. The second pass checked the open recess, rounded grips, trigger bows and material response under the inspection lights. Steel, canvas, walnut and porcelain have separate roughness and surface treatments. [Eight models](showcase/vesper-arsenal.webp) · [Locker at 1080p](showcase/weapon-locker.webp)

The production playtest equipped and fired all eight slots in Chrome at 1920 × 1080 and the default camera zoom. It exercised the locker, mouse drag, rotation buttons, keyboard selection, reload, holster and pause. It also fired the Dock Charge with low quality, reduced flashes and reduced motion enabled. The console and shader checks returned zero errors.

| Check | Observed result |
| --- | --- |
| Drive-by | The Quay M12 fired through the reload cycle at 104 km/h. Selecting the Ward Double in the car preserved its two shots. |
| Arc | Two Third Rail discharges reduced a parked hatchback from 100% condition to 36%. |
| Rocket | The Marlowe R4 displaced the hatch and left it at 9% condition. A second impact wrecked it. Inspection of consecutive frames led to a brighter combustion core surrounded by rolling dust. |
| Gravity | Undertow drew the hatch sideways before its final collapse. The hatch retained 53% condition. |
| Persistent effects | Confirmed actor damage leaves blood on the pavement. Blast locations retain soot after the smoke clears. A regression test follows a downed guard through a checkpoint restore. |
| City drive | A continuous 1.84 km drive crossed Breakwater, Low Ward, Municipal Core, Crown Hill, Blackglass and Switchyard. Twelve captures record two locations in each district at gameplay zoom. |

The drive-by and eight-slot test used the production build. The targeted vehicle checks used the same source with read-only development telemetry for position, speed and health. [Gameplay reel with sound](showcase/vesper-arsenal-in-action.mp4)

## Audio

Fifteen generated effects yielded 19 selected takes. The game ships 125,508 bytes of mono Opus audio and pans the sounds into its stereo effects bus. Brick impacts, car panels, throwing the charge and its eventual detonation trigger independently. Nearby walls return short, filtered echoes. The source WAVs were generated in Chrome, then trimmed and mastered locally. ElevenLabs recommends a concise description of the audible event for a simple one-shot. [ElevenLabs prompting guide](https://elevenlabs.io/docs/overview/capabilities/sound-effects#prompting-guide)

The browser decoded all 19 files and started decoded sample voices for every slot. All 19 files passed finite-sample, signal-level and peak checks. The 16.68-second gameplay reel contains the recorded stereo game mix and peaks at −5.7 dBFS. These measurements cover digital playback.

## Desktop timing

On an RTX 3060 Ti, the high-quality 1080p build averaged 60.0 FPS while firing and switching through all eight slots in autumn rain. The 60.02-second capture contained 3,601 frames, a 16.8 ms 99th-percentile frame time and zero dropped simulation time. An independent frame observer saw a 217 ms frame during warm-up, before the measured minute.

## Regression coverage

The production build and 151 automated tests passed. Coverage includes first-surface identification, sample variation, spatial playback, silence on pause, guard state, save compatibility, line of sight, magazine counts, vehicle damage and mission recovery.
