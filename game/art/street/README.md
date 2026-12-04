# Street mineral atlas

`street-material-atlas.png` is an original image generated for this project on
4 December 2026. It contains four equal material swatches, with no lettering,
geometry, perspective, or baked directional lighting.

| Image quadrant | Surface |
| --- | --- |
| Top left | Aged aggregate asphalt |
| Top right | Pale poured concrete |
| Bottom left | Buff-grey curb stone |
| Bottom right | Compacted repair asphalt |

The delivered image is **1254 × 1254 pixels**, with **627 × 627 pixels per
swatch**. Its sRGB color is normalized against each swatch's mip average in
`city-surfaces.ts`; the district material palette remains the color reference.
The sampled variation also contributes to surface relief and roughness.
Mirrored repeats, explicit sampling gradients, slab-local rotations, and a
distance fade keep the material usable at the game's oblique camera angle.

`street-atlas.ts` loads and owns the texture. The city retains its procedural
mineral finish while loading, on an image failure, and in CPU-only construction.
This image is a material asset, not a screenshot or evidence of rendered quality.
