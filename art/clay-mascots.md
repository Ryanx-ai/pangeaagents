# Clay-look Ryan and Jenn

30 November 2026. Generated with the built-in image generator from Ryan's approved clay-look character pair. These are transparent raster illustrations, not exported meshes, rigs, or native Blender renders.

## Published assets

Both files are 1536×1024 WebP with alpha preserved, converted at quality 92 / alpha quality 100. Source PNGs remain in the shared `pangea-character-art/clay-v3` art workspace. No color edits, masking or resculpting were applied during conversion.

| Asset | Bytes | SHA256 |
| --- | ---: | --- |
| `public/brand/ryan-jenn-clay-welcome-v1.webp` | 200712 | `8afe31bda1583c1167fa402cb78e0f64f42cebe05f8a398c2aff25892a52319b` |
| `public/brand/ryan-jenn-clay-poses-v1.webp` | 227420 | `5079628ce013cee86583845e6b0c0e7fe591a5bf277f200fcde910dc710dc6a8` |

The welcome pair uses the approved clay material refinement. Ryan waves; Jenn keeps her hands on her hips. They float independently in the hero. The pose atlas has Ryan on row one and Jenn on row two, with thinking / laptop-working / presenting columns. Each cell is 512×512.

## Placement

- Hero: welcome pair, with explicit rectangular SVG framing to separate the silhouettes without clipping the hair or fingers.
- Repetitive tasks: thinking Ryan.
- Prompt → Connect → Work: working Jenn.
- Visual agents: registered thinking, working and presenting poses with the existing task speech and handoff cycle.
- Connectors and final gateway: presenting poses. Jenn faces into the gateway composition.
- Workflow: cropped clay face portraits.

Working figures already contain a small laptop; the old drawn work surface has been removed. Task speech, timing, pause/reduced-motion behavior, workflow animation, skyline, room themes, copy and private gateway remain unchanged.

## Pose registration

Alpha silhouettes and shoe bounds were measured in the source. Use a common 489px reference height, with these local shoe centers and floor baselines:

| Character | Thinking center X | Working center X | Presenting center X | Floor Y |
| --- | ---: | ---: | ---: | ---: |
| Ryan | 288 | 255.5 | 262.5 | 499 |
| Jenn | 278.5 | 253.5 | 260.5 | 500 |

Standalone poses use a 400×512 SVG viewBox with a 60px cell inset, retaining the whole hair/hand/foot silhouette. Full scenes retain the fixed actor locations and shared camera transformation.

The PNG source alpha was verified in clear corners and row/column gaps. Format conversion retains that alpha. The prior clay pair passed dark, light and checker compositing review. Some image viewers expose unused RGB behind alpha; the browser compositing result is the relevant check.

## Prompts and retired work

Exact prompts are in `clay-mascot-prompts.txt`: the selected welcome material refinement and the six-pose generation. Earlier floating/work/walk sheets remain in the repository as history but are no longer requested by the landing. Native Blender studies remain outside the site and are not shipped.

## Validation

The production build, TypeScript check and 24 automated tests passed; two existing environment-dependent tests were skipped. Independent visual review compared the pose atlas to the approved clay pair. CUA checks on the local production build covered the desktop hero, thinking pose, agent work cycle and laptop, creation sequence, workflow portraits, connectors and gateway at 1280×720, plus hero/creation/gateway at 390×844. Full silhouettes and transparent compositing passed; no horizontal overflow or browser console errors were observed. The opening scroll still revealed the first landing section before subsequent scrolling.
