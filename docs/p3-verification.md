# P3 verification — 30 November 2026

Verified the final production build locally at port3104, after the speech/logo collision fix and removal of automatic workflow live-region announcements.

- `npm run build`: production compilation, TypeScript and static routes pass.
- `npm test`:24 history/archive regression tests pass. Two server-dependent tests are separately run against the built server.
- `BASE_URL=http://127.0.0.1:3104 node --test tests/auth.test.mjs`:2/2 pass. Retired entry paths redirect to the exact private HQ origin without query/credential forwarding; the old access endpoint returns410 and expires only old demo cookies.
- `tests/landing-browser.mjs`:11 groups pass at1440×900,390×844 and320×844, zero page errors. Scroll/touch/keyboard opening, exact wordmark, floating pair, workflow loop/rest/local and global pause/replay, inactive-scene freeze, reduced motion, page layout, truthful CTAs, no credential/integration calls, no pixel/vector/extra-agent requests. Existing v1/v2 local-history sentinels remain byte-for-byte intact.
- `tests/diorama-browser.mjs`: two 3D-style actors, changing walk frames/positions, both task handoff speech states, integration reveals, ready-for-review message, return home and loop; exact pause/resume, offscreen freeze, only one active scene, no room plate in connector chapter, phone fit and reduced-motion still. Passes against built server.
- Independent visual inspection: desktop and phone hero/office/connectors, plus speech/tool overlap at the same loop phase. Raised the agents' integration lane from y235 to175; labels and speech are now unobscured. Character identities, alpha edges, feet, shadows and room placement pass. No native character mesh or ZBrush render is claimed.
- `git diff --check`:pass. Private Ryan HQ files are unchanged by this implementation.

Browser tools used an already installed Chromium1248 through `BROWSER_PATH`; no new browser, renderer, Spline connection or paid3D job was installed/purchased. Fresh captures and machine-readable checks are local review artifacts, outside the production bundle. Scripts support `PANGEA_REVIEW_URL`, `PANGEA_REVIEW_OUT` and `BROWSER_PATH` overrides.
