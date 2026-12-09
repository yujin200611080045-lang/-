# Private VRM outfit extraction

The Candy Sailor archive is an editable VRoid custom-item package (three colors,
four categories), not a standalone mesh. This tool begins **after** VRoid Studio
exports a dressed VRM. It cannot generate the proprietary template geometry.

- Inspect: python extract_vrm_outfit.py DRESSED.vrm
- Extract one garment category (selector from inspection): python extract_vrm_outfit.py DRESSED.vrm --reference BASE.vrm --select NODE:PRIMITIVE --output /private/path/garment.glb
- Regression: python test_extract_vrm_outfit.py BASE.vrm FITTED_PIG.glb

Do not assume a particular mesh/material index for a new export. The selector
is explicitly reviewed for each asset. Preserve the original head/body rig;
inverse-bind matrices of shared named bones must agree within 0.1 mm numeric
tolerance (matrix component tolerance 0.0001). Additional bones are reported;
they need separate attachment and spring handling before runtime approval.
The extractor compacts indexed attributes and retains referenced images,
materials, morph deltas and skeleton. It does not transfer VRM spring metadata,
infer body coverage, repair clipping or perform animation/render acceptance.

Tests with the actual local base and fitted hoodie: 8,796 and 15,492 triangles
respectively, identical per-index vertex attributes, identical 59-joint
inverse-bind matrices, rejection of body skin extraction. The base's original
clothing primitive is an extraction test only, NOT the Candy Sailor asset.
The extracted test mesh also imported into Blender 4.3.2.

For Candy Sailor: generate the three actual color variants, identify upper
garment, lower garment, shoes, hat and hair-based accessories, then adapt the
exact body coverage and test independent combinations, hips, shoulders, knees,
elbows, head and hair collision. Do not place any unverified asset in the live
wardrobe. Keep all source and extracted models outside the repository.
