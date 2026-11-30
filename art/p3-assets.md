# P3 artwork provenance

30 November 2026. Current direction: floating Ryan/Jenn in the hero; one illustrated point per lower scroll section. Only the main two mascots in 3D style. No hero diorama, vector/pixel style chooser, checklist prop or isometric scene.

## Selected image assets

Created with the built-in image_gen tool, then format-converted to WebP with alpha preserved:

| File under `public/brand/` | Size | Role |
| --- | --- | --- |
| `night-sky-stars-v4.webp` | 1672×941 | Ryan’s original quiet blurred skyline, edited only to add sparse faint stars. Fixed page background. |
| `ryan-jenn-floating-v3.webp` | 1536×1024 | Approved chibi identity, bent/staggered legs and slight floating poses. Hero, routine and final gateway. |
| `ryan-jenn-walk-v1.webp` | 2172×724 | Two rows × six frames; Ryan then Jenn. 3D-style walking cycle used in the lower feature scenes. |
| `clean-city-night-v3.webp` | 1672×941 | Texture in the native office windows only; no longer the page background. |

The character assets are raster 3D-style artwork, not editable character meshes, rigged models or ZBrush renders. No mesh generation, Spline connection or paid external rendering job was started. `docs/p3-3d-options.md` records the separately researched model pipeline.

All character variations use the approved short, head-heavy Ryan/Jenn master as identity reference. Preserve brown almond eyes, eyebrow shape, small closed smiles, swept Ryan hair, Jenn’s long side-part waves, black outfits and subtle gold/purple/cyan accents. No checklist/notepad. Current exact prompts are in `art/p3-current-image-prompts.md`; earlier explorations are in `art/p3-image-prompts.md`; full-resolution review masters remain in the shared `pangea-character-art` workspace and Codex generated-image archive.

The walk sheet has 362×362 cells. Full-opacity alpha measurements give Ryan heights330–335px and Jenn336–339px. Each row uses one fixed scale; foot baselines are local y351/352. Runtime clips actual cells without stretching. The six-frame motion plays only while traversing, with a still passing/down pose between routes; the characters retain the same facial expressions. The shared clock also controls speech bubbles and integration reveals, with no looping live-region announcements.

## Native environment

`public/office/pangea-diorama-night.webp` is a real Blender render, 2200×1300 with alpha. It reuses the approved one-floor, three-desk environment and exposes its frontal cutaway boundaries. No desktop monitor frame is included. `render_pangea.py` reproduces the original geometry; `render_diorama.py` loads its night scene, changes framing and introduces a bounded city view behind the windows. Blender4.5.17 LTS, CPU,32samples.

`docs/diorama-art.json` records the native projection contract:1100×650, desk-ground y407, desk centers390.4/550/709.6. The new chibi actors walk in the clear foreground lane at y470, x410–690; their142px logical height and speech placement are explicitly separate from the desk anchor coordinates. Characters and all text are separate layers.

Reproduce from `art/`: run `render_pangea.py -- --night-only`, then load `renders/pangea-office-night.blend` and run `render_diorama.py`. Editable .blend and PNG remain outside the web bundle. The scene packs its city texture.

## Previews and retired artwork

Gmail/Slack/GitHub marks identify integration previews only. No accounts are connected and no affiliation or authorization is asserted. Original HQ pixel sheets and retired demo components stay unchanged, but the current landing does not load them. Earlier flat/vector artwork, the rejected dirty Kowloon background and rejected primitive character blockout are not in the current landing.

## ZBrush attempt

ZBrush2022 and2021 were opened during review, but computer control repeatedly failed to bind/deliver canvas input, including after Ryan cleared the popup and reopened the app. No BPR render was produced. The current direction explicitly uses other tools; no further ZBrush attempts are pending.
