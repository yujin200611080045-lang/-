# Original avatar garment fitting trial

Source: Mint, Red Summer Dress, CC0 1.0 Universal.
Page: https://mint.gg/free-3d-models/red-summer-dress
Download: https://mint.gg/free-3d-models/download/red-summer-dress
SHA-256: 747c185779107dbc938f43e0f4f82a7011bd40c721beba339c350638ed5a1e76
License: https://creativecommons.org/publicdomain/zero/1.0/

Run from repo root with Blender 4.3.2:
```sh
curl -L https://mint.gg/free-3d-models/download/red-summer-dress -o dress.glb
blender -b -t 2 --python tools/blender/avatar-clothing/fit_dress.py -- be-preview/avatar-assets/hand-painted.glb dress.glb candidate.glb report.json
```

The candidate is intentionally not added to the live wardrobe. The source is a static realistic mesh, not a fitted garment. The report counts overlapping surface triangle pairs, not physical penetration depth. All vertices received normalized bone weights, UVs remain, but standing and four synthetic leg poses have surface intersections. A production dress requires edited armholes, bodice and skirt clearance, pose-specific weighting and visual approval. The original body is not edited.

Tool research: Avatar Cloth Fit (https://github.com/Peppxrr/avatar-cloth-fit) requires Blender 5.0+, GPL-3.0-or-later; OpenSew (https://github.com/MarcelloMorettoni/opensew-2) is built/tested on Blender 5.2. Both repositories were cloned and their docs inspected, not run: installed Blender is 4.3.2. This trial uses native Blender Python instead.
