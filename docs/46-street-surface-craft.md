# Street Surface Craft

## Delivered scope

This pass rebuilds the relationship between road, drainage edge, curb, sidewalk and the objects people use beside them. The emphasis is visible construction and material depth at the ordinary game camera: continuous paving courses, bounded road repairs, open furniture frames and grounded details. The implementation builds on [Lived-in Streets](39-lived-in-streets.md) and retains the city's existing routes, district layout and shared weather treatment.

## Street materials and construction

An original **1254 × 1254 pixel mineral atlas** supplies four surface swatches for the street materials. It is a material asset used by the renderer; gameplay images belong to the rendered-review record below. [The atlas loader](../game/render/street-atlas.ts) shares the texture across the city, retains procedural material while loading, and disposes the resource with the city. [Surface shading](../game/render/city-surfaces.ts) combines that mineral texture with relief, roughness, broad asphalt age, traffic wear and the existing wetness response.

Roads have restrained wheel-path polish, turning wear at actual intersections and braking wear on their approaches. Repairs carry different aggregate and sealed edges. Sidewalks have slab courses, selected replacement variation, shallow joints and quieter deposits near their margins. Tactile paving uses a dedicated mineral finish with an ordered warning-dome pattern.

[Street construction](../game/render/street-network.ts) gives ordinary sidewalks three physical courses: a curb-side border, a **2.22 m walking field**, and a frontage border. The courses meet at a shared surface height. Ramps and corner landings retain their full connected surfaces. Curb stones have shaped street faces and restrained district stone colors. Segmented shallow V channels establish a drainage edge that meets the asphalt, with openings coordinated with the actual inlets and street access.

Existing utility details include recessed drain wells, hollow casting frames, repaired access collars and sparse maintenance marks. Their placement remains tied to the shared street plan.

## Maintenance that belongs to the street

[Structured maintenance](../game/render/street-maintenance.ts) now contains **15 resurfacing bays, 45 utility cuts and 35 loading-entrance repairs**, assembled from **296 shallow pieces**. The larger bays give resurfacing a readable street-scale footprint. Older ends and saw-cut joints distinguish separate interventions without covering every road with the same motif.

These compositions use real service covers and working entrances. Their complete footprints account for crossings, road markings, gutters, rails, utilities and other repairs. The replaced arbitrary road scatter retains its consumed random sequence so unrelated generated scenery remains stable.

## Furniture and contact with the ground

[Street furniture](../game/render/city-dressing.ts) received three construction changes that alter its visible shape:

- Café tables have separated timber boards on cast supports. Chairs have individual legs, open frames, slatted seats and back rails.
- Planters are hollow stone troughs with fitted coping, recessed soil, mulch and uneven planting. Irrigation tubing and supported nursery labels remain attached to the vessel and soil bed.
- Market crates have corner posts, separate slats, handle openings and layered produce. Covered lower crates no longer intersect their contents with the crate above.

[Contextual details](../game/render/street-context.ts) include chair-drag traces, occasional draped clothing and napkins, planter deposits, bicycle locks and repair bands, tire contact marks, and tied produce packing. Seeded omissions leave some settings clear. Raised additions fit the existing furniture footprints.

Floating generic scraps and raised arbitrary courtyard rectangles were removed. Court channels and surface marks now use the actual lane or paving receiver, with placements omitted at incompatible surface transitions and nearby obstacles. Existing random consumption is preserved where removed scatter previously affected later scenery.

## Rendered review

The production WebGL city review was inspected through a private preview: Low Ward in clear and overcast conditions at normal and detail zoom, the café near **(-368, -180)**, and rainy Breakwater at normal zoom. No console shader errors were observed during these reviewed views. The following unretouched game frames were captured on 4 December 2026 using the high-quality renderer and normal parked camera. Both use the existing review's seed 1998 and fixed simulation time of 43 seconds.

**Low Ward, clear weather:** the walking field, darker edging, curb construction and asphalt meet through the ordinary street junction.

![Low Ward streets in the production renderer](reviews/street-materials/low-ward-clear.jpg)

**Breakwater, rain:** the same materials retain their separate wet responses around the recovery street and working entrances.

![Breakwater streets in rain in the production renderer](reviews/street-materials/breakwater-rain.jpg)

## Build and delivery

`npm run build` passed, including TypeScript, the Vite production bundle and the corresponding-source archive. **Nineteen existing targeted tests passed** across city construction, street topology, street utilities, climate rendering and street furniture. No tests, audits or CI jobs were added or expanded.

**Release record:** [pull request #36](https://github.com/dovvnloading/grand-theft-voxel/pull/36). The repository's existing Pages workflow publishes `main` to the [public game](https://dovvnloading.github.io/grand-theft-voxel/).
