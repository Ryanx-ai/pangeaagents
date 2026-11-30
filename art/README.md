# Pangea public office art

An original single-floor, three-desk version of Ryan HQ's Blender perspective office. The warm oak, sage plaster, brass lamps, city facade materials and camera language are carried over. No upstairs platform or staircase remains. Ryan's personal HQ and its sprites are unchanged.

## Files

- `render_pangea.py`: complete procedural scene source; no downloaded textures or models.
- `art-direction.json`: composition and color contract.
- `publish.mjs`: validates the final pair and compresses the web plates.
- `renders/pangea-office-day.png` / `pangea-office-night.png`: full-resolution rendered plates.
- `renders/pangea-office-day.blend` / `pangea-office-night.blend`: editable Blender scenes.
- `renders/pangea-office-day.json` / `pangea-office-night.json`: geometry and camera verification receipts.
- `deliverables/pangea-office-day.webp` / `pangea-office-night.webp`: lightweight web plates after visual acceptance.
- `deliverables/render-manifest.json`: final image checksums and layout contract.

## Runtime coordinates

Use one shared 1100 × 800 logical coordinate space. The exported plates are 2200 × 1600. The camera is a 45mm perspective camera, horizon (550,100), and all three actors stand with feet at y600 (75% of image height).

| Seat | Desk origin | Actor feet | Monitor interior |
| --- | --- | --- | --- |
| Agent 1 | (270,598) | (270,600) | x271 y495 w53 h32 |
| Manager | (550,598) | (550,600) | x551 y495 w53 h32 |
| Agent 2 | (830,598) | (830,600) | x831 y495 w53 h32 |

Desk x positions are 24.545%, 50%, and 75.455%. Keep roaming centers approximately x190–910 to avoid the flank plants. Measure actor feet against visible sprite content, not the bottom of the atlas cell's transparent padding. Scale the scene and overlays together. For a narrower viewport, pan the complete shared scene; do not independently crop/stretch the image while leaving actor positions in viewport coordinates.

The art contains no characters, branding, clock, task names, chat IDs, customer content or working indicators. Keep these in the UI. Change lighting with a static image swap; no live Blender/WebGL, paid API, backend polling or Blob request is required.

## Reproduce

Use Blender 4.5 LTS:

```sh
Blender --background --factory-startup --disable-autoexec -t 4 --python-exit-code 1 --python render_pangea.py
```

Add `-- --preview --output previews` for a low-resolution review. `--day-only`, `--night-only`, and `--output DIRECTORY` are supported after the separator. The renderer asserts exactly three desks and no staircase/upper platform, checks representative camera projections, and records geometry checksums for comparing the final day/night pair.

After inspecting both final images, run `node publish.mjs`. If this art directory is outside the app checkout, pass `--sharp-from /absolute/path/to/app/package.json` to resolve the app's existing Sharp dependency. The publisher rejects previews, stale renders, mismatched geometry, a wrong desk count, and camera projection errors.

The Python source is the reproducible master. WebP compression preserves the rendered composition. Original Ryan sheets remain separate, with 192 × 208 cells and unchanged animation frames.
