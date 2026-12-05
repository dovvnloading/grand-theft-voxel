# Palace Boardwalk

Palace Strand now has a 340-metre timber promenade and a pleasure pier extending into Saltmere Bay. The architectural language follows the game's coastal setting: weathered timber, cream and teal ironwork, brass trim, coral paint, pitched shop roofs, and warm festoon lighting.

## Visiting

Use **Visit Palace Boardwalk** on the title screen or open `?chapter=palace-boardwalk`. This starts a free-roam seaside visit at the main entrance in the early evening. It uses the `low-water:palace-boardwalk:` save namespace, independent of the regular campaign. The title-screen return link restores the normal campaign entry.

The same physical boardwalk is present in the campaign when Saltmere opens. The visit defaults automatic weather and season settings to a clear summer evening; explicit player settings still apply.

## The promenade

Six individually built shopfronts line the east side: Strand Ices, Salt & Batter, Lucky Tide, Paper Moon, The Pearl, and Gull & Line. They have distinct roof shapes, enamel lettering, canopies, shutters, service details, and modeled merchandise or equipment. Their entrances face the clear walking aisle.

The south end has a copper-roofed bandstand with a glazed clerestory, braces, a patterned floor, and stage equipment. Cast-iron benches, lanterns, bunting, arched gateways, brass compass inlays, life rings, and pier ladders connect the larger landmarks.

The deck has a dedicated material finish with staggered plank joints, elongated grain, knots, bleaching, paired fasteners, and wet-weather response. Timber footfalls use the existing audio synthesis and preserve swimming, interior, and snow handling.

## Palace Pier

The observation wheel has twin braced rims, a fixed axle and hub, twelve upright suspended cabins, seated silhouettes, a loading platform, and an operator's hut. Its slow rotation is accompanied by restrained warm rim lighting.

The carousel has a striped segmented canopy, gilded trim, a mirror organ, ten modeled horses, brass poles, a rotating platform, and gentle vertical horse movement. The attractions are animated scenery, with physical enclosures and clear pedestrian routes around them.

Reduced Motion pauses the rides and light chase. Reduced Flashes holds the lamps steady while allowing the wheel and carousel to move. Lantern pools and attraction lighting follow the game clock.

## Integration

`game/boardwalk.ts` is the shared physical plan for deck outlines, shops, railings, lamps, benches, and attractions. The region's navigable land, collision geometry, map drawing, and timber footstep selection use that plan. Water geometry and its collision bodies are cut around the actual deck footprint; adjoining water keeps its existing boundary.

Art is streamed through `RegionalStreets`. Static structures use the existing `CityBatch`; moving ride components use instanced meshes. Lantern pools are instanced overlays, with no additional point lights. Tile teardown owns the sign textures, ride geometry, materials, and animation callbacks.

The legacy Palace Strand bench, ice hut, and narrow jetty are replaced by this connected precinct. Beach vegetation and shoreline surface details are kept clear of the deck.
