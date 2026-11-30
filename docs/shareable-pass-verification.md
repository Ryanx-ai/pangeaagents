# Shareable presentation pass — 30 November 2026

The opening previously released document scrolling at the start of its curtain animation. A trackpad/touch/key gesture could therefore skip the hero. The arrival now holds one lock through the reveal and consumes the gesture tail until touch/key release and 280ms of quiet. A new gesture navigates natively. The original wordmark remains unchanged.

The public page now has nine focused chapters, including **Easy to create — Prompt → Connect → Work**. Native mandatory section snapping follows the observed ryanc.design portfolio pattern. The translucent sticky header contains only the wordmark, Download pkg and Open in browser. Download feedback is shared and visible at any scroll position. Section links and the hero scroll cue are removed.

The HQ-style workflow preview uses a translucent window, dotted canvas, compact nodes and branching dashed routes. Manager and Outreach examples include playback, replay, zoom, fit, diagram scrolling and node inspection. Public constants replace private runtime data; role glyphs and the two approved mascots preserve the public scope. It makes no calls to HQ or connected services.

The two lower room sequences are distinct: agents read, think, connect, prepare and review in a 15-second loop using the new six-pose atlas; the workspace preview fades across the same registered night/day/factory/minimal-white/Japanese-inspired room. Pose and automatic room fades are driven by the scene clock and freeze when paused, inactive, offscreen or reduced-motion. Manual style choices remain available. Source/provenance: `art/working-pose-prompts.md`, `art/office-themes.md`, `docs/office-themes.json`.

## Verification

- Production build and TypeScript pass.
- 24 existing history/archive tests pass; 2 gateway tests pass against the production server, including exact private-origin redirects and no-referrer headers.
- `tests/landing-browser.mjs`: 12 groups pass at 1440×900, 390×844 and 320×844, zero page errors. Sustained wheel burst across the curtain, held PageDown, touch release, replay/skip/Escape and exact hero scrollY 0; subsequent native snap; persistent header controls; shared package notice; creation animation pause; both workflow views and playback; tall pricing access; phone diagram keyboard scrolling; reduced motion; no real APIs/writes and preserved v1/v2 history sentinels.
- `tests/diorama-browser.mjs`: complete thinking/working/handoff/review sequence, fixed shoe registration, clock-driven pose-opacity pause, automatic loop, all five manual styles, auto-resume from chosen style, crossfade, offscreen freeze, mobile fit, reduced-motion selection, no missing office assets.
- Independent visual QA inspected both HQ workflow references and actual desktop/phone browser images. New working poses preserve identity, clean alpha, readable bubbles and feet; typing hands meet the glass work surface. A CSS transition that could outlast pause was replaced by clock-driven opacity before the final build.
- All four additional native room renders visually inspected. The five room plates share opaque bounds [50, 99, 2149, 1231], transparent outer corners and unchanged camera/three desk anchors. Maximum projection error 0.000052 logical pixels. Four added WebPs total 327,512 bytes. Blender exited successfully before final browser checks.
- `git diff --check` passes. No private HQ files, auth semantics or integrations changed. Download pkg remains honestly unavailable.

The initial dev timing checks ran while Blender was rendering. Final checks were repeated against the built server after rendering exited; no application changes were needed. Screenshots and check output are local review artifacts outside the web bundle. Test scripts accept `PANGEA_REVIEW_URL`, `PANGEA_REVIEW_OUT` and `BROWSER_PATH`.
