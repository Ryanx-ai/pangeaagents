# tethr — isometric preview

Historical receipt for the first accepted preview. The current opening, creator, typography and neon refinement are documented in [BOXHEAD-EXPERIENCE.md](./BOXHEAD-EXPERIENCE.md); the Trigger/Connect/Work foundation below is retained.

7 December 2026. Ryan commissioned a local website preview without Tripo. Jenn owns the page, Bucky owns the isolated Three.js scene. No release is implied by this preview.

## Design direction

The memorable element is a modular boxhead that assembles, then occupies connected office islands. Keep the exact wordmark, opening curtains and dark-to-light arc. Sparse stars replace buildings. Use one continuous synthetic meeting request, with DOM text and controls above the 3D layer.

Palette: sky #08070d, ink #211c2c, plum #342346, lilac #c5badc, ivory #f5efe5, gold #e6c582; cyan #85d9dd is reserved for connections. Outfit is the rounded display family already used by the site; DM Sans handles controls. Headlines are left aligned, generously sized, with no extra marketing paragraphs. The assembly and stacked offices provide the spectacle; surrounding UI stays quiet and translucent.

```
curtains → headline | assembling agent → shape / colour
         → Trigger | email / typed rule
         → Connect | readable workflow over rooms
         → Work    | connected floors + demo receipts
         → office themes / task drawer → warm ivory CTA
```

Review against brief: avoid the earlier unrelated style gallery and duplicate mascot scenes. One model, one task and shared materials make the story continuous. The 3D objects are procedural preview assets, not Tripo output, Spline exports or production-ready rigged characters. Workflow remains a synthetic visual demonstration; code does not execute tasks or connect accounts. Internal audience tiers stay off the page. Existing private app entry instructions remain honest.

No Tripo/Higgsfield usage, new jobs, private HQ edits, live messages, commit, push or deployment are part of this preview task.

## Implemented preview

- Local review URL: http://localhost:3106/pangea-agents
- Branch: `codex/tethr-isometric-preview`, based on published `d107819`.
- Exact existing opening/wordmark; reversible rigid-part assembly; three head shapes/four colours.
- Trigger → Connect → Work follows one synthetic meeting request. Six inspectable nodes illustrate permissions and expected outputs. Completion receipts appear only near the end of the scene. Conflict and missing-connection examples pause without success receipts or a cheer.
- Three stacked office islands and one selectable Midnight/Daylight/Courtyard/Workshop office. Task detail drawer, existing Free/Pro comparison and honest private-app instructions.
- Actual Three.js rendering with locally authored geometry, no paid asset requests. Page sections lazy-mount scenes near the viewport. Scene rendering stops offscreen/hidden/paused; reduced-motion uses assembled/fixed station poses. Simplified SVG fallback responds to head, colour and theme.

## Verification

Final production build and TypeScript passed. 29 unit regressions passed; the 2 optional access-route regressions were then run against the local production server and passed (31 total). `git diff --check` passed.

Browser review covered 1920×1080, 1280×800, 390×844, 320×740 and 844×390: opening gesture leaves scrollY=0; assembly, head/colour selection, Trigger/Connect/Work navigation, inspectable workflow node, conflict outcome, theme controls, task drawer, modal close/focus return and private-app entry instructions. No horizontal page overflow observed at 320/390. Narrow-screen mascot/UI overlap and top-office crop were corrected. Desktop/phone visual review repeated after corrections. Older dev-console shadow-map warnings were fixed in the final code; the review tab also recorded two browser-extension-style asynchronous message-channel errors, so this receipt does not claim a universally clean browser log.

Bucky's isolated real-Three geometry check verified continuous floor-boundary transforms, finite positions, fixed reduced-motion stations and disposal. He reports 7,108 hero triangles and 114,960 story triangles across 68 visible meshes before shadow passes. FPS was not benchmarked on physical phones. Forced WebGL context-loss/recovery and OS reduced-motion UI were not exercised in the browser; fallback/reduced-motion paths were reviewed in code and reduced-motion transforms checked separately.

These are procedural rigid-joint preview characters and illustrative floating floor handoffs, not final Tripo meshes or production skeletal rigs. No real workflow execution, integrations, private-HQ edits or changes to paused jobs. No commit/push/deploy performed; published site remains unchanged. One local production preview server is left running for Ryan's review. To restart: `npm run build` then `npm run start -- --port 3106` from this checkout.
