# Pangea Agents

Pangea’s public website and gateway to Ryan’s existing private office. A quiet, blurred skyline with sparse stars stays behind eight focused scroll chapters. Only Ryan and Jenn appear, as 3D-style chibi artwork. The hero contains the floating pair; lower feature sections demonstrate collaboration in a native Blender cutaway office and an animated workflow.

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

- Opening waits for deliberate scroll, touch or keyboard input. Skip, replay, reduced motion and a global pause control remain available.
- Only visible, active scenes animate. Ryan and Jenn approach, exchange a task in speech bubbles, reveal integration previews, return and rest in a 16-second loop. The workflow travels through five steps and rests before repeating. Pause, resume and replay preserve progress; reduced motion defaults to a still view.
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
