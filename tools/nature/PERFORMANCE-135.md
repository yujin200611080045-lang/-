# V0.10.1.135 — diagnostic and graphics performance stage

**Not physical iPhone Safari acceptance.** Do not unlock further large ecological work. No new ecology objects or storage schema; no source model replacement or deletion.

## V134 deployment verification

PR #80 merged on main d20fddfd675375be4dd385e60b9a175bccb4f59e, tree 8b7a0c30c937fc318476917536e958c17bf79b81. GitHub Pages run 48246136811 succeeded. HTTP 200 for version manifest 101134; SHA-256 of online HTML, scene, app and profiler matched local V134 bytes. No Service Worker registration in be-preview; unrelated app's SW not touched. V135 update verifies the actual target HTML version before offering new-version redirect; stale manifest, stale page, and successful redirect branches tested with isolated mocks. Cache-busting module versions updated; no cache or saved-data deletion.

## Fixed-camera raster performance comparison

Same seed, 390×844 CSS, native DPR 1, 370×801 actual, fixed low mode, Chromium ANGLE Vulkan SwiftShader software renderer. All 4.2-second comparison runs use same camera poses (spawn, x=-35 z=-27.2 yaw=1 forest, default overhead). GPU timer query availability is not evidence of physical acceleration. Small variations in draw calls occur due to wildlife/model loading timing.

| View | Baseline, no card trim | Card trim only | 30m chunks + trim | Final 15m + water/art | Final calls | Final triangles |
|---|---:|---:|---:|---:|---:|---:|
| Spawn | 14.94 | 16.32 | 13.60 | 14.94 | 189 | 315229 |
| Forest | 10.53 | 11.22 | 7.74 | 10.12 | 231 | 304412 |
| Overhead | 9.96 | 10.80 | 10.89 | 11.19 | 19 | 586471 |

No across-the-board final speedup is established: forest final -3.9%, spawn unchanged, overhead +12.3% in this software test. Alpha-trim isolation itself improved all three views. Actual 30m chunk trial reduced draw calls but increased forest triangles to 594529; kept 15m rather than trading away raster performance. Overhead remains global instances. CPU frame p50 final 3.7/4.1/1.9ms; software GPU query p50 68.05/95.04/74.86ms (16/8/8 queries, asynchronous and sparse). Raw JSONL includes worst frame, 1% low, timings, DPR, resolution, LOD, errors and model count. 33 natural asset variants loaded, zero failed. Baseline has instrumentation changes but is V134 rendering with trim disabled, before further water/art changes, not an isolated physical run.

## Changes
- Conservative padded alpha bounds for original PNG masks; isolated two-triangle planar affine UV cards only (2,515 loaded card templates, trimmed UV area 2,510.07 → 1,991.98, 20.6% of those card areas). Preserves source positions in the opaque region, UV mapping, index count, original assets and world ecology. Does not remove visible leaf cards. FrontSide remains for opaque bark/rocks, DoubleSide retained for foliage cards, alpha-test and depth write retained. Existing source-derived medium/far models retained; no new impostor atlas or additional hidden-card decimation.
- Existing ground vertex palette gains moss/litter/rock variations; near-mid fern/moss/flower layers gently increased; soften leaf vertex lighting. No change to terrain shape, placement rules or saves.
- Water broad ripple waves moved to vertex interpolation, near fine detail and approximate grazing reflection, with no RTT reflection/refraction. Original shoreline depth gradient and water levels retained.
- Adaptive scale 0.68–1.0, two consecutive slow windows, four good windows and 8s/16s asymmetric cooldown; auto tiers can recover from capped 30 FPS. Photo restores original scale and tier; capture restores buffer in finally.
- Seven-scenario 10-second local sample with frame interval statistics, worst/1% low, long frames, CPU and asynchronous GPU (when available), render dimensions/DPR/current settings, starting/ending LOD and asset state, per-frame calls/triangles, aggregate local resources, path motion and validation conditions. Hidden, invalid or interrupted sample marked for retesting. JSON export/copy from existing settings; no diagnostic upload or save change. Existing background pet save and commit disabled during sampling.

## Tests
13 Node tests passed: old save deterministic object IDs, source assets, ground protection/regrowth, collision/house layout/furniture/stairs, hair attachment, surface geometry and new profiler metrics, scene validation, quality adaptation and card-trim topology. Real lab.html mock-account touch viewport verified full-island 10s valid sample (12.48 FPS, software), JSON download, photo download, exit and first-person switch, zero page errors. Update script branches tested; source query versions and manifest match. Sources, saved object IDs and storage schema untouched. Test fixture is isolated in tools preview, not player save.

## Seven-scene functional sampling (software only)
All seven valid 10s samples in isolated fixture with a real preset furnished with four pieces. First-person test initially correctly rejected zero movement because the test harness canvas was not focusable; after fixing harness focus, reran and measured 13.81m walking. Original fallback 3D avatar moved 8.77m with the real source model. Building sample has four placed furnishings. No page errors. Not a comparative benchmark (fixture and movement differ, walk retried separately).

| Scenario | Duration s | Avg FPS | Min FPS | 1% Low | Camera m | Avatar m | Nearby furniture |
|---|---:|---:|---:|---:|---:|---:|---:|
| spawn | 10.01 | 14.45 | 6.67 | 6.67 | 0.00 | 0.00 | 0 |
| forest | 10.01 | 11.35 | 5.00 | 5.22 | 0.00 | 0.00 | 0 |
| water | 10.01 | 16.44 | 5.46 | 6.00 | 0.00 | 0.00 | 0 |
| overview | 10.02 | 10.35 | 5.00 | 5.22 | 0.00 | 0.00 | 0 |
| walk | 10.24 | 6.73 | 2.61 | 2.61 | 13.81 | 0.00 | 0 |
| avatar | 10.38 | 9.18 | 0.91 | 0.91 | 0.00 | 8.77 | 0 |
| building | 10.01 | 9.65 | 2.61 | 2.61 | 0.00 | 6.36 | 4 |

Raw: performance-135-suite.jsonl. These samples validate the flow and counters, not iPhone performance.

## Remaining gate
Use a real iPhone Safari and Settings → 真机性能诊断（7个场景）, choose low quality, position each scene then collect 10s, repeat medium as device permits; export JSON locally. If no avatar or furnished area, explicitly skip, not pass. Do not treat masked renderer as proven hardware. Minimum/1% low, long frames and loading are important in addition to mean. No 30 FPS physical acceptance, no new terrain/water systems/ecology gameplay. New leaf atlas/impostors, further art polishing, true mobile profiling and expanded original island remain pending.
