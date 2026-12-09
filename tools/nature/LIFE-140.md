# Homestead V0.10.1.140 — household and independent actors

## Scope and save compatibility
- Add an optional island-scoped household roster. Existing saves keep their original identity, buildings, terrain, furnishings, ecology and appearance; no role is automatically invited. Three guests maximum in addition to the current mask. A visit expires after 4 hours; residency requires positive relationship evidence or accepted couple space, and explicit refusal/preferences override the local decision. Names and chat relationships are never rewritten.
- Existing 3D settings gain the household list, invite/leave settings, preferred residence/bed, opt-in ingredient/seed usage, and explicit prospective chat plan import. Actual avatar clicks expose contextual actions, not a new main screen.
- Each avatar independently loads the existing local-vault body and fitted assets, has its own navigation, activity, pose and appearance; occupancy checks reserve actual sofa/bed/chair spots and prevent duplicate claims. Separate motion and skin state, close animation vs throttled distant animation and offscreen state-only operation. The scheduler is bounded, one path selection per tick, chooses weighted activities using context, avoids repeating the previous activity, and is independent of wardrobe control mode. No background 3D.
- Local actual completed joint events carry participants, time, coordinates and result. A bounded per-role shared-experience list is retained even when cognitive experiment is off; opted-in cognitive branches receive structured events and meaningful novel events can enter the existing reflection pipeline; no automatic AI request or relationship delta. Chat plan stays pending until the activity actually completes.
- Household positions are persisted at periodic checkpoints and exit. Re-entry validates the saved point, expires old visits, and starts from current environment; no fabricated offline memory.

## Verification
- Node: `node --test be-preview/homestead/*.test.mjs be-preview/wardrobe.test.mjs be-preview/cognitive-reflection.test.mjs be-preview/role-life.test.mjs` — 37 passed.
- Headless real browser WebGL SwiftShader, isolated fixtures, actual privately installed Mochimochi VRM plus existing base/sailor/pig outfit resources. Three simultaneous actors, two separate sofa seats, third independently moved on the same floor, removed guest, and independent outfit switched from sailor to pig while mask unchanged. Shared sofa was completed through party scheduler and emitted the same verified event into CognitiveCore. Official lab settings tested insufficient-evidence residency refusal, visit acceptance and saved roster. Private asset data not committed/uploaded.
- Timing in same low quality 680×460 native buffer, same indoor overview camera (single/two standing; three includes two seated and one standing):
  | actors | avg FPS | calls | triangles | mean character CPU ms |
  | 1 | 8.70 | 215 | 235264 | 0.081 |
  | 2 | 8.52 | 241 | 270740 | 0.136 |
  | 3 | 7.66 | 253 | 304482 | 0.749 |
  Browser is ANGLE SwiftShader software renderer. 10-second samples; not native iPhone metrics. No assertion of 30 FPS; not a stress test of four actors all walking continuously.

## Still incomplete / limited
- Two-person joint action coordinator; simultaneous independent guests supported, but 3+ synchronized group activities are not finished. Handholding/hugging not implemented; these menu actions honestly report unavailable. Face-to-face chat is positioning/facing, not an actual dialogue exchange. Joint walk requires both moving nearby; group photo uses current framing. Shared plant/pet and table actions have basic code but not individually browser-verified.
- Book, utensil, cooking prop and arm targeting are original lightweight placeholders on the existing rig, not polished finger IK, contact, motion capture or comprehensive door/action transitions. Dual beds and table seat reservations exist, not all furniture combinations visually verified.
- No fishing subsystem; specific room/floor allocation and arbitrary preferred furniture remain limited (residence/bed available). Autonomous living uses local state and rule-weighted choices, not a continuous agent simulation; offscreen activities do not create imagined interactions. Separate true iPhone multi-actor performance and long-duration testing remain outstanding.
