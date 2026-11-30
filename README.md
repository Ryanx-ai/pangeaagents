# Pangea Agents

Pangea’s public website and gateway to Ryan’s existing private office. A quiet, blurred skyline with sparse stars stays behind nine focused scroll chapters. Only Ryan and Jenn appear, as 3D-style chibi artwork. The hero contains the floating pair; lower feature sections show a working/thinking team, Prompt → Connect → Work, HQ-style Manager/Outreach workflows and five matching native office themes.

## Develop and check

```sh
npm ci
npm run dev
# http://127.0.0.1:3100/pangea-agents
npm run build
npm run typecheck
npm test
BASE_URL=http://127.0.0.1:3100 node --test tests/auth.test.mjs
node tests/landing-browser.mjs
node tests/diorama-browser.mjs
```

The landing and gateway require no demo credentials. `/pangea-agents` is the configured base path. Browser regressions use Playwright and save captures under ignored `test-results/`. Install its Chromium runtime with `npx playwright install chromium`, or set `BROWSER_PATH` to an existing compatible browser. Set `PANGEA_REVIEW_URL` to test a different development/production URL.

## Current behavior

- Opening consumes the initiating scroll/touch/key gesture through the curtain transition and its momentum tail, then lands at exact hero top. A fresh gesture navigates naturally. Native mandatory section snapping matches Ryan’s portfolio, with oversized sections still scrollable. The glass header keeps the original wordmark and both CTAs visible; section navigation and the hero scroll cue are removed. Skip, replay, reduced motion and global pause remain available.
- Only visible, active scenes animate. Ryan and Jenn read, think, connect, prepare a draft and review it in a15-second loop using new registered poses. The workspace chapter separately fades Night → Day → Factory → Minimal white → Asian (Japanese-inspired), with manual style selection. The creation chapter shows Prompt → Connect → Work. The HQ-style glass workflow includes Manager/Outreach examples, moving route dots, zoom, pan, inspection and playback. Reduced motion defaults to still views; manual choices remain available.
- Integrations and the workflow are visual previews. No OAuth, Gmail, Slack, GitHub, AI or billing API is called.
- Open in browser navigates to `https://www.ryancagents.app/` with no referrer. HQ owns its existing sign-in; keys, tokens and credentials are never collected or passed by this app.
- Download pkg gives truthful coming-soon feedback. There is no fabricated installer.
- Free means one manager plus two agents and limited integrations. Pro expands agents/integrations; pricing is unannounced.
- Furniture customization is a future direction, not an available editor.

## Retired public test

`/access` and `/workspace` now redirect to the existing private office, including previously authenticated demo browsers. `/api/access` returns 410 and expires the old demo cookies without reading credentials or issuing sessions. Arbitrary query parameters are not forwarded.

Existing demo history, prompts, review state and preferences in local storage are untouched. The retained history code and unit tests preserve the earlier 20-recent-message/global archive policy. The current website does not mount the demo or migrate/clear that data. The earlier implementation guide is archived in `docs/RETIRED-DEMO.md`; its demo browser flows are no longer current entry paths.

## Artwork and deployment

`art/p3-assets.md` records image provenance and the distinction between native environment geometry and raster character artwork. `docs/diorama-art.json` is the projection contract. Source environment scripts live under `art/`.

Vercel project `pangea-agents`, Pangea team, repository `Ryanx-ai/pangeaagents`, production branch `main`. No private HQ code, documents, keys or account data is included.
