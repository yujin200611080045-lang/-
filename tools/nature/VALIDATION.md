# Homestead ecology candidate — acceptance record (2026-12-09)
Base: 38d6557956a08a5150376aabe58f5a2bbeb30319 (V0.10.1.132).
**V0.10.1.133 partial release.** Owner explicitly requested merge after reviewing the candidate and outstanding acceptance items. This is not a completed ecology overhaul. Physical mobile performance remains unverified.

## Browser performance
Chromium, 390 x 844 CSS px, device scale 1, touch/mobile emulation, headless SwiftShader software GPU. Same seed, low profile and three camera positions. Local HTTP server. Results are not physical phone measurements. Run-to-run timing and FPS depend on host load. Model-ready time is navigation to initial nature resource queue completion, not full app navigation.

| Camera | Old FPS | Old calls | Old triangles | Candidate FPS | Candidate calls | Candidate triangles |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Spawn | 14.26 | 60 | 408863 | 7.74 | 85 | 541311 |
| Forest | 7.74 | 59 | 488312 | 8.03 | 103 | 617763 |
| Island overview | 7.32 | 101 | 306543 | 6.05 | 19 | 586471 |

Initial model-ready: old 902 ms, candidate 1773 ms. Candidate benchmark reported 33 successful plant mesh loads, zero failures/pending and zero page errors. Across all three positions, 87 unique requested nature/wildlife/animal assets (including existing) totaled 11,713,384 bytes on disk (uncompressed response payload; not initial download). Pack files: nature 10,668,162 bytes, wildlife 926,705, audio 810,653. Entire upstream nature archive is 104,088,529 bytes and is not part of first launch.
Before adding mobile source-derived small and far LOD, spawn drew 1,522,129 triangles and forest 1,830,727; candidate reduces these by 64.4% and 66.3% respectively. Compared to the old procedural placeholder renderer, triangle counts and some draw calls increase. 30 FPS on mobile is not established.

## Tests
`node --test be-preview/homestead/{ecology,space,walking,hair-head}.test.mjs`: 8 passed, 0 failed. Covers persistent object IDs, old removals, regrowth, actual glTF buffers and textures, protected buildings, reforestation, six building templates/furniture/stairs, hair attachment.
An isolated mock account was used to smoke-test the actual lab.html app. It reached the island, entered photo mode and downloaded a 936 x 2025 PNG from the WebGL canvas; it exited into first person. No real player account was modified.
For manual scene inspection: serve repository root with `python -m http.server 8790`, open `http://127.0.0.1:8790/tools/nature/preview.html` in Chromium.

## Pending acceptance
- Physical iOS/Android frame-rate, sustained memory/battery, touch interaction and full account save round-trip.
- End-to-end live harvesting, construction collision and gameplay regression (unit-level coverage does not replace integration testing).
- Smooth LOD transition beyond distance hysteresis; visual polishing including alpha edges, terrain and shadows near ground.
- Actual waterfall/mist, complete bird wing/manifold feeding animation, optional depth of field/glow, full season species changes and interfaces.
- Asset compression/decoder benchmarks (Meshopt/Draco/KTX2 not implemented in this candidate).
- Full ecology acceptance remains pending; the owner requested merging this partial release prior to completing those gates.
