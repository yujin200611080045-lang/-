# V0.10.1.139 — 家具生活交互与自主穿搭

## Implementation and compatibility
- The existing island, asset sources, body, rig, furniture catalog, and player save data are retained. The selected mask/card supplies the canonical appearance3d; the legacy mask look remains a migration fallback. No private vault assets are committed.
- Card profiles default to manual. Auto/recommended choices use installed, owned, supported outfits only; actual fitted parts are preserved. Cognitive life profiles are per role, bounded, and use local decisions by default.
- Existing contextual furniture actions approach through bounded collision-aware search, then align to an activity anchor and pose the existing rig. Exit interpolates to the walk pose. Offline catch-up evaluates the current phase without pretending to simulate the missing time.
- The foreground scheduler only runs the selected avatar, pauses during editing/diagnostics/hidden views, and throttles decision/path searches. Actual mobile performance has not been measured.

## Verification
- Node: `node --test be-preview/homestead/*.test.mjs be-preview/wardrobe.test.mjs be-preview/cognitive-reflection.test.mjs be-preview/role-life.test.mjs` — 34 passed, 0 failed.
- Isolated local browser WebGL at 844×600; official lab UI and real local-vault Mochimochi VRM (54 bones, 14 expressions), sailor outfit, mixed hair and muffler. Verified shared outfit after card save, unchanged mask, recorded local autonomous choice in the actual house, collision-aware approach to wardrobe, bed lying, smooth exit, sofa sitting. Private asset bytes were neither committed nor uploaded.
- Unit tests include explicit mode/role isolation, availability, recommendation rejection, profile integration and offline phase, furniture anchor and cooking/meal inventory round-trip.
- Software-rendered browser validation is functional evidence only, not a real iPhone Safari performance test.

## Scope still incomplete
- One visible avatar at a time; simultaneous autonomous actors and shared dining are not implemented.
- Mirror is an appearance/pose preview, not a real-time reflection; dresser reuses existing hair/accessory resources, no new makeup asset system.
- Reading, cooking, eating and bathing use basic activity poses, not dedicated hand/prop sequences; automatic meals do not spend ingredients. Not all individual furniture types or autonomous routes were end-to-end tested.
- Special occasions are included in local context and cognition records; no dedicated special-event AI decision request is added. No invented pajamas, work outfits, or rainwear.
- Real-device performance, extended action transitions, and all furniture geometry combinations require further validation.
