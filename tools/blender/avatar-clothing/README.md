# Q-style wardrobe resource review (2026-12-08)

Adult Mint dress experiments removed; original hand-painted.glb and built-in outfits remain. Unknown saved outfit IDs fall back to casual, preserving valid colors and other island data.

- ななな屋: https://booth.pm/en/items/6385888 — 800 JPY; product page permits commercial app/game use and modification, prohibits distribution of original or modified data and transfer of rights. No purchase made. Package license and web delivery conditions not verified.
- Virtual Quokka: https://booth.pm/en/items/8842015 — free B_v1.0.0.zip; official free download redirects to BOOTH sign-in. Product page permits commercial games and modification, prohibits asset redistribution/resale and AI training or NFT use; possible credit. User supplied B_v1.0.0(1).zip; SHA256 dcdface01a422a5f8fdf034d9266476e7191d3903e879e6fcaf720caf7ae8060. ZIP includes blend, FBX, Unity package, UV PNG and textures, but no standalone license document. Third-party rights and browser delivery not confirmed. Do not import until verified.
- おしるこうどん屋: https://booth.pm/en/items/6464185 — candidate only; commercial modification permitted on listing, web redistribution terms not established. Not imported.

Static browser GLB can be retrieved by technical means. No source archives or restricted GLBs may be published into this repository before rights and deployment conditions are confirmed. No paid purchase or bypass. No new wardrobe entry until real asset fitting and visual/motion tests pass.

Local fit trial: source T-pose converted to original avatar rest pose, original mesh and UV retained. 1,512 vertices, 3,002 triangles, all vertices weighted. Collision report includes covered body meshes; head collision persists. Full-body source recommends hiding covered body geometry; this is only a preview visibility toggle, not a body alteration. Candidate is not approved and no source or GLB is published.
Run: blender -b --python tools/blender/avatar-clothing/fit_kipfel_b.py -- /private/B.blend be-preview/avatar-assets/hand-painted.glb /private/output
