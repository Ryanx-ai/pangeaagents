# Matching native office themes

30 November 2026. Four additional variants of the already approved native cutaway office, built and rendered in Blender 4.5.17 LTS. These are editable geometry/material/light changes, not AI-painted image edits. The original night image is reused unchanged.

Every variant preserves the registered perspective camera, 1100×650 logical canvas, 2200×1300 output, one floor, three workstation/desk anchors and alpha background. The renderer asserts all three desk-ground projections to within 0.01 logical pixel; observed maximum 0.000052px. UI, agent sprites, names and status are separate frontend layers.

- **Day:** warm oak/sage office in daylight, genuine layered native city geometry seen only through the three openings. Native holdout surfaces keep exterior geometry out of the cutaway alpha.
- **Factory:** concrete floor, steel workstations, a foreground roller conveyor with kraft parcels, storage cabinets and restrained safety-yellow guides.
- **Minimal white:** pale mineral plaster, microcement, ivory furniture, soft daylight and fewer loose props.
- **Asian:** specifically Japanese-inspired cedar/shoji panels, paper lanterns and tatami; warm natural materials rather than generic pan-Asian decoration.

Files: `public/office/pangea-diorama-{day,factory,white,asian}.webp`. The shared night plate remains `pangea-diorama-night.webp`.

The source `art/render_themes.py` loads the existing `pangea-diorama-night.blend` without modifying it. Use the Blender runtime to run:

```sh
Blender -b --disable-autoexec -t 4 --python-exit-code 1 --python art/render_themes.py -- --source /path/to/pangea-diorama-night.blend --output /path/to/themes
```

Add `--preview` for 1100×650 review renders, or `--theme day`/`factory`/`white`/`asian` for one variant. Final master PNGs, editable .blend files and individual receipts remain in the shared `pangea-office-art/themes` directory outside the web bundle. After visually inspecting all final PNGs, run `node art/publish_themes.mjs /path/to/themes`; it verifies render receipts, dimensions and alpha, converts the selected images to WebP, and writes checksums to `docs/office-themes.json`. No downloaded model, paid external rendering job or private HQ data is included.

## Verified delivery

All four final images were visually inspected before publishing. Every plate, including the unchanged night original, is 2200×1300 with opaque bounds `[50,99,2149,1231]` and fully transparent outer corners. Day/factory/white/Asian WebPs total 327,512 bytes. The renderer exited successfully; editable masters are retained outside the application bundle. Exact per-file checksums and native projection receipts are in `docs/office-themes.json`.
