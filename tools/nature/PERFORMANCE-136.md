# V0.10.1.136 — original vegetation and isolated original island prototype

Scope: the user's new direction. No default MegaKit vegetation. No external models removed. Old terrain, world seed, IDs, storage and existing construction remain unchanged. Original procedural models/material palettes restored; 15m walking batches, LOD, shared far Lambert materials, one overview grass batch, photo, adaptive resolution and diagnostics retained. Original near paint/wind materials and plant harvesting/growth/seasonal flower tints retained. New land is not a migration and never reads an account save. It is a separate standalone read-only experiment from Homestead settings.

## Generated watershed
Default deterministic seed: 308m square terrain mesh, 224 subdivisions, approximately 32,050m² within coastline (including inland water), 9,093.9m² internal water / 28.37%; ocean excluded. Highest terrain 54.19m; camera exploration bound 136m vs 84m. Seven named lake/pool/wetland/spring bodies, seven connected downward routes, eight drop segments (3m or more). Terrain banks, slopes, wetness and rock/soil/moss vertex blending are authored procedurally. Inland water mesh follows terrain grid, water depth, water levels and directed flow, cascade whitening and limited spray. Falls are sloped experimental cascades, not final vertical sculpted artwork; no physical fluid or water-level simulation.

Forest, coast, mountain, riverbank, wetland and lake biomes classified using height, slope, wet edge and moisture. Plants scattered according to habitat; no trees under water, grass in very shallow wetland, mountain tree variant, shore driftwood, riverbank ferns/flowers. Existing licensed deer, fox, birds, frogs, fish and butterflies kept; test island expands frog/fish habitats across lakes and adds simple rest/approach-water state. Deterministic sapling growth and seasonal flower/rain mushroom visual scaling in experimental map; stage metadata for flowering/fruiting (no fruit meshes); season/daylight/rain low-frequency changes. These are first-pass rules, not full food web or reproduction. Missing bees, dragonflies, snails, crabs, distinct waterbirds, lilies, reeds and vines not claimed. Bird seed dispersal, forest restoration ecosystem recovery, full detailed lifecycle, tides, longer-term weather and water level are future stages.

## Measured performance — software raster only
Identical 390x844 device viewport, DPR 1, fixed 370x801 buffer, low mode, same old island fixed poses compared against V135 final in PERFORMANCE-135.md. No physical iPhone GPU available. Current sample interval 4.2s.

| Old island view | V135 FPS | V136 FPS | V135 triangles | V136 triangles | V136 draw calls |
|---|---:|---:|---:|---:|---:|
| Spawn | 14.94 | 18.07 | 315229 | 117455 | 155 |
| Forest | 10.12 | 17.11 | 304412 | 116272 | 184 |
| Overview | 11.19 | 8.78 | 586471 | 264856 | 9 |

First-person improvements; full overview software FPS regressed despite much lower submissions. Do not call 30 FPS acceptance. Earlier concurrent test discarded for comparison; clean run in performance-136-legacy.jsonl.

Independent test island, 10s samples from standalone page, variable resolution allowed (not directly comparable against fixed legacy poses):
| Scenario | Mean FPS | Draw calls | Triangles |
|---|---:|---:|---:|
| Overview | 9.79 | 8 | 336738 |
| Forest | 25.91 | 116 | 101471 |
| Water | 29.31 | 154 | 77752 |

See full raw performance-136-experimental.jsonl including renderer, buffer and CPU/GPU samples. Browser functional testing: map loads, overview/forest/water sample, landmark navigation, JSON download, no external nature GLTF request, no page errors. Test island does not make network sync or save calls. These first-pass prototype metrics are software only; real Safari performance remains a gate for replacing the old terrain.

16 Node tests pass, including existing old-save identities, source assets, regrowth, collision, furniture and house layouts, walking, profiler/LOD/trim, and new deterministic island, watershed, no-underwater trees, walk safety and phenology tests.

Actual lab.html isolated mock-account check: existing settings, one valid 10s overview diagnostic, JSON download, independent experiment popup and survey succeeded with no page errors. No player account data used. All source model assets remain in repo.
