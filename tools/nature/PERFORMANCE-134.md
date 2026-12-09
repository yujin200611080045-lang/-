# V0.10.1.134 — Rendering and art quality pass (2026-12-09)

Scope: no added ecosystems, terrain topology changes, storage schema changes or plant object deletion. Existing natural assets, IDs and harvest/animal/house systems remain. **Physical iPhone/Android 30 FPS is not established.** Do not proceed with the planned large ecology expansion until it is.

## Reproducible measurements

390 × 844 CSS px, DPR 1 device, touch and mobile emulation, low quality, fixed actual render buffer 370 × 801. Same seed and starting camera; forest camera x=-35,z=-27.2,yaw=1. No physical GPU device (/dev/dri/nvidia absent). Browser reported ANGLE Google Vulkan SwiftShader Subzero. GPU timer-query extension is present, but these are software backend measurements, not actual mobile GPU timings. Median query samples vary; use sampled frame intervals as the primary FPS calculation. See raw `performance-before.jsonl`, `performance-after.jsonl` (ablation after main changes), `performance-release.jsonl` (final three fixed views), and `performance-walking.log`.

| Camera | V133 FPS (sample mean) | V134 final FPS | V133 triangles | V134 triangles | V133 calls | V134 calls |
|---|---:|---:|---:|---:|---:|---:|
| Spawn | 7.98 | 14.27 | 541311 | 315769 | 85 | 194 |
| Forest | 6.80 | 9.54 | 641741 | 305587 | 106 | 238 |
| Overview | 6.05* | 12.39 | 586471 | 586471 | 19 | 19 |

*Overview V133 from prior same-camera low-quality software run (not the current ablation run); timing is less directly comparable. V134 walking-mode chunks switched off in overview; independent end-to-end check reported 19 calls.

At spawn final CPU update median 0.6ms; submission 3.4ms; combined CPU 4.1ms. Software GPU query median 65.47ms (15 completed samples). V133 submission 1.7ms, software GPU query 129.82ms (only one sample; indicative, not a reliable standalone speedup estimate). Forest final CPU total 4.4ms, software GPU query 97.20ms (8 samples). Spatial culling trades additional draw calls for much less vertex processing; this remains a mobile driver overhead item to observe.

## Independent ablations (V134 main pipeline, fixed spawn)

| Module toggle | Sample mean FPS | Software GPU query median | Interpretation |
|---|---:|---:|---|
| All enabled | 15.29 | 61.21ms / 8 | reference |
| Hide alpha-cutout foliage | 23.01 | 40.58ms / 16 | major contributor to raster workload |
| Hide all natural vegetation | 30.00 | 8.39ms / 104 | diagnostic only, not a production option |
| Hide water | 16.52 | 63.02ms / 13 | smaller and variable effect |
| Hide/skip wildlife | 15.15 | 72.78ms / 8 | no stable improvement |
| Skip wildlife, pets, farm, collision-camera updates | 14.93 | 64.41ms / 8 | CPU is not dominant on this empty-save test |
| Explicit GPU fence, full | 13.62 | 67.35ms / 8 | extra diagnostic pass |
| Same fence, 75% linear resolution | 19.52 | 48.12ms / 16 | confirmed useful pixel scaling |

GPU queries are asynchronously completed and can be sparse when software backend is saturated. High mode is much heavier (about 4–5 FPS in software, 1M submitted triangles). Cached/disabled/refreshed high shadows did not yield reliable GPU query samples, so cannot isolate high-shadow cost conclusively. Low and medium have shadows disabled. A moving forest test traveled about 5 m in 2.5s, camera/collision median 0.1ms and p95 0.4ms. This measures an empty-save path, not a complex populated house.

## Changes
- Actual tree/grass/fern/flower textures, alpha masks, vertex colors, normal-derived soft vertex lighting and original geometry preserved; replace foliage PBR per-fragment lighting with stylized vertex lighting. Correct alpha thresholds; retain closed bark/rock front surfaces; avoid counting inactive furniture lights.
- 15 m vegetation chunks and visible surface index chunks; all geometry source and save object IDs retained. Near small plants use full density; middle small plant density raised; use true spatial frustum culling for terrain/ocean without removing world geometry. Overhead combines surfaces to avoid excess calls. Actual LOD tier counters show simultaneously selected high/middle/far and shared instancing in walking, distant variants in overview. These counters count eligible mesh-part instances, not unique plants.
- Painted ground detail texture, terrain palette, soil/wet transitions; less regular low-frequency ocean wave shimmer; opaque ocean with shallow colors, transparent interior water preserved.
- Dynamic pixel scale 0.68–1.0 (DPR cap and pixel budget retained), gradual adaptation in auto and mobile low/medium. High/photo preserved. Actual app reached DPR 0.76 on software under load.
- Single guarded animation loop; app navigation aborts, hidden tabs stop; no repeated scene traversal added per frame. Diagnostic only traversal for counters; timer queries opt-in.
- App Settings → 渲染性能诊断 → 开始采样 captures 10 seconds locally with hardware identification, CPU/GPU timing if supported, actual render buffer, FPS and counters, then allows copy. No save mutation or upload. Use physical device and first-person walking on low/auto to validate sustained performance.

## Acceptance
9 Node tests pass (ecology, original IDs/old saves, regrowth and protected construction, six house layouts and stairs, hair attachment, exact terrain/surface triangle and shared-buffer preservation). Actual lab.html simulated-touch app using isolated mock account passed settings, diagnostic capture, photo download and first-person switch without page errors. Fixed-camera final first person, forest and overhead rendered with zero asset/page errors, 33 successful nature loads. Real device and high-quality polish not yet fully accepted; shader raster cost, draw calls in dense forest, and long sessions on physical mobile remain next gating work. No new ecology feature was added.
