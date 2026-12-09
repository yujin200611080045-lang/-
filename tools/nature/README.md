Original resource archive: Quaternius-Stylized-Nature-MegaKit-Standard-original.zip, SHA-256 298f6732b872e4cf7b30e6e7abf9641c7f6dc6b326df37ac089533ed7e3d58c9. The 99 MB original archive is kept separately, not sent on phone startup.
Run Blender background on original glTF copies to create the mid-distance meshes:
`blender -b -t 2 --python tools/nature/generate-lod.py -- be-preview/homestead/assets/nature`
The source meshes are preserved; generated files use Decimate with material separation to preserve UVs and use the same PNG texture files.
The final web runtime selects original / middle / far variants at different distances; no changes to deterministic plant IDs.

## Performance investigation
See [PERFORMANCE-134.md](PERFORMANCE-134.md) and raw measurements. Serve repository root with `python -m http.server 8790`. If Playwright is installed, run `node tools/nature/profile.cjs local` with an available Chromium binary; optionally set `CHROMIUM_EXECUTABLE`, `SOFTWARE_GPU=1` for SwiftShader reproduction. Without SOFTWARE_GPU, do not force software rendering. The isolated preview uses a fixed resolution; the real app allows quality/pixel adaptation. The profile script temporarily hides modules for diagnostics only.
