# Reactive lighting and reflections

## What changed

Emergency lightbars previously animated emissive lenses without projecting light into the scene. The fleet now shares a separate warning-light pool. It reads each already-posed lens's actual emission and transform, so cast light, the visible lens and its reflection keep the same phase through braking, suspension movement, pauses and damage. Police and rescue watercraft participate too. Beacons remain powered when a response crew leaves its vehicle.

Four headlamp projectors remain shared by the two most relevant vehicles. Their reach increases from 32 to 36 metres with a wider, softer dipped beam. A rear projector for each selected vehicle adds a local red pool: braking increases intensity from 15 to 62 and reach from 5.5 to 8 metres. Rear lamp damage affects the projected spill.

Environmental fixtures now use two overlapping projectors selected from the authored city, county and streamed regional lights. Hysteresis and short fades stabilize selection. Sources follow owner visibility and lifetime, including opening canteen and market counters. The previous single nearest streetlamp could fade out between equally close fixtures. Four permanent city point lights have become baked sources that can also receive a pooled projector.

The district light field now fades to neutral sky visibility outside its bounds. It no longer extends the last row of city light colors over unrelated regional scenery.

## Reflections and materials

The existing screen-space pass now starts with shorter steps, refines intersections, rejects excessive depth thickness and applies blur without mixing unrelated foreground silhouettes. It keeps HDR lamp radiance until bloom and tone mapping. It reads the current frame, without a history buffer that would leave a previous flash behind.

Harbor and surveyed county water can reflect nearby geometry and lamps in dry weather. Wet pavement still depends on weather and shelter; snow suppresses its reflection. The material shading distinguishes smooth puddles from wet aggregate, and gives county glazing, tin and water their own finish.

Vehicle mesh batching previously replaced source roughness and metalness with one body finish. A three-byte normalized vertex attribute now preserves the authored surfaces within the same skinned draw. Paint still honors the vehicle's finish selection; tires, upholstery and metal trim retain their own responses. This adds no texture sampler or material batch.

Venues, the flat and the garage capture a small filtered room environment on entry or a venue lighting-program change. Two cached captures are the maximum. Characters, vehicles, job cues and moving bank props are excluded so they cannot leave frozen images. Moving colored venue lights continue to shade surfaces directly. Primary ceiling fixtures use downward shadowed spots; performance graphics skips room reflection captures and uses the existing global shadow setting.

## Fixed budgets

| Lighting component | High | Performance |
| --- | --- | --- |
| Vehicle headlamps | Four projectors; primary pair updates shadows at 30 Hz, secondary at 15 Hz | Primary pair, obstacle-clipped reach |
| Emergency signals | Four projectors for two vehicles; nearest pair has 512 px shadows at 24 Hz | One pair with obstacle-clipped reach |
| Rear lamp spill | Two unshadowed, obstacle-clipped projectors | One projector |
| Environmental practicals | Two 512 px shadowed projectors, updated at 20 Hz | Two unshadowed projectors |
| Interior ceiling fixtures | Two per venue; one in the active safehouse room | Same direct lights, global shadows disabled |
| Interior reflections | 128 px room capture, at most two cached | Disabled |

The outdoor reflection pass uses at most 20 march steps and five intersection refinements. It adds no scene render and no extra texture sampler. Interior captures render the room's six views only on a cache miss, not each frame.

GPUs exposing fewer than 24 fragment texture slots retain cookies and shadows for only the primary headlight pair. Helicopter searchlights use the existing receiver-clipped beam and pool on those GPUs; the unrestricted path retains actual shadowed projectors. This reserves sampler capacity for environment, district, weather and street material textures.

## Limits and validation

Screen-space reflections can only reflect geometry present in the camera's color/depth buffers. The harbor sky and cached interior environment provide approximate background reflections; these are not ray-traced global reflections. Interior captures do not track moving furniture or characters. Rear and secondary emergency projectors use three-ray obstacle clipping, so only the nearest emergency pair has full shadow-map occlusion. Environmental wall occlusion requires High graphics.

The implementation was checked with the existing TypeScript build and focused lighting, climate, model, vehicle presentation, vehicle effect, architecture and city-dressing suites. Of 57 tests, 54 passed. The three failures also occur on the unchanged starting revision `d81259d`: `quay-forklift: 9 material batches`, the city roof coverage assertion and the duplicate ordinary-address roof arrangement assertion. No test, assertion or CI configuration was changed.

The production bundle and corresponding source archive build successfully. Visual acceptance and GPU frame-time measurements remain unverified: the available visible browser reports `GL_VENDOR = Disabled, GL_RENDERER = Disabled` and cannot initialize even the pre-change public game. The fixed budgets above describe allocation and update limits, not a measured frame-rate guarantee.
