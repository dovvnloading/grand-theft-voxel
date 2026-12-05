# Expanded-region environment detail

This pass develops the four later campaign regions across all sixteen districts. Vesper Bay and lower Bellwether keep their established art treatment. The new work follows the game's existing overhead voxel scale, materials and muted coastal palette.

## Places and character

| Region | Neighborhood treatment | Landmark work |
| --- | --- | --- |
| Northbank | Brick piers, plinths and cornices; window sills aligned to the existing facade bays; sawtooth mill roofs; loading-door surrounds; terrace dormers, porch brackets, gutters and selected balconies. | Foundry clock courses and additional dial; Weaver roof tank; Sisters Covered Market roof lantern; St Agnes service plant. |
| Upper Bellwether | Cottage repairs and sill planters; barn gables, braced doors and cupolas; field headlands, paired tractor tracks, stubble and pasture variation; gravel shoulders, creek reeds and riprap. | County Transit roof monitor; pump vessels and manifold hardware; fire-hall hose tower; school bell cupola; Ridge Motor Oils roof sign. |
| Saltmere Reach | Metal gables, ridge caps, eaves, selected dormers and shutters; salt staining, rainwater pipes and utility meters; working-quay refrigeration and loading detail; beach strandlines, pebbles and coastal grass. | Netmarket condensers and service pipes; Gull Head lookout and hollow life ring; Headland School bell turret; co-op glass roof; clinic rooflights. |
| Charter City | Limestone cornices and facade piers; mansard roofs, selected window rails and roof gardens; warmer masonry around Founders Market and Cedar Courts. | Enclosed ribbed Exhibition Hall vault; Meridian Hotel stepped crown; Exchange copper lantern; paired Cedar Pool glass roofs; railway and freight skylights. |

Street detail connects these buildings to their neighborhoods. Roads gain gutters, stone curb courses, drain grates, utility covers and restrained resurfacing patches. Crossings appear only at actual shared street junctions. County lanes retain gravel tracks and softer verges. Short business fascias give unsigned shops local identities, while landmark names and entrances remain prominent.

Existing benches, kiosks, clocks, trams, arches and shelters gain attached joinery and hardware. Existing trees gain branching, broken crown silhouettes, bark and litter. Service courts receive low surfaces where road, building, fixture and boundary clearance permit them. Boilers, pumps, livestock pens, crates and oil tanks receive details appropriate to their existing function.

## Rendering and gameplay integration

The new architecture, landscape, street and fixture modules feed the existing `RegionalStreets` tile scheduler. Static geometry is built when a 128-unit tile loads and uses the existing `CityBatch` material and instance system. The pass adds no per-frame geometry generation. New signs belong to their tile groups and use the existing disposal path; small fascia and street labels use half-resolution canvas dimensions to limit texture cost.

Roof shapes replace conflicting generic caps where necessary. Window surrounds follow the original shader's bay and floor spacing. The Foundry roof name, Gull Head lookout and Netmarket condensers are positioned clear of existing roof elements. Cedar Pool keeps its central headhouse between its new glazed roofs.

The Exchange's animated office glazing, the canteen hatch, market counters, Palace Strand shutters and laundry, the ice chute, passenger doors, exhibition entrances and crossing gates retain their existing behavior. New standing detail is attached to existing buildings or fixtures, within existing tree crowns, or beyond impassable boundaries. Open-ground additions remain low or flush. The pass does not change collision data, route geometry, campaign progression or save formats.

## Validation and limits

The existing TypeScript check, production build and 19 regional campaign tests pass. Those tests cover regional save isolation and restoration, bus and canteen activity, boarding doors, crossing gates and both exhibition entry arrangements. No checks, tests, dependencies or workflows were added or expanded.

Source review corrected shop fascia clearance, a field-variation selector that could never choose pasture, bench orientation, and roof-element intersections. The visible public game rendered correctly at its normal gameplay camera. The browser could not reach the isolated local development server, and automatic approval rejected an external preview-server launch. The four new regions therefore have **not received a complete street-level visual or frame-rate sign-off in this session**. The existing development-only regional checkpoint picker remains unchanged for that review.
