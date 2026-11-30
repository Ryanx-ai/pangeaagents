# Pangea Agents

Public demo of a visual agent office. Black landing page with restrained gold, purple and cyan accents with an interactive preview, two-step test access, and a full-screen Ryan HQ-style office. Includes floating chat, profiles/wardrobes, agent dock, mock workflows, reviews, Activity, a local blackboard/calendar, day/night lighting, animation controls, fullscreen, and sample tasks with XP.

## Local setup

```sh
npm ci
cp .env.example .env.local
# Set your demo ID, code, and a random session secret in .env.local.
npm run dev
```

Open http://127.0.0.1:3100/pangea-agents. Next.js is configured with `/pangea-agents` as its base path; `/` redirects there.

## Checks

```sh
npm run build
npm run typecheck
BASE_URL=http://127.0.0.1:3100 node --env-file=.env.local --test tests/auth.test.mjs
npx playwright install chromium
node --env-file=.env.local tests/browser.mjs
```

Run integration/browser checks against `npm run dev` locally. Production access requires HTTPS. Browser checks also accept BASE_URL (including `/pangea-agents`) and optional BROWSER_PATH. Auth tests use BASE_URL as origin only. Screenshots go to ignored `test-results/`.

## Demo boundaries

- Free plan: one manager plus two agents. Pro offers more agents and integrations; price is unannounced.
- Gmail permission screens and all agent actions are simulations. No Google OAuth, email API, AI API, billing, or private office data is connected.
- Team, outfits, mock connections, every task prompt/output, per-task review status, prompt visibility, and XP persist in this browser's local storage. Recent history shows up to 20 messages globally, preserving the 10 latest prompt/output pairs (an inflight output slot is reserved). Older pairs remain accessible in Archive. Only archived, explicitly done tasks expire 30 days after creation; unfinished tasks are kept regardless of age. Expiry is enforced on open/return and local mutations, since there is no background server process. The v2 record has a conservative 3 MiB UTF-16 budget; browser quota can be lower. Failed writes keep the prior history and unsent prompt, and show an error with backup/retry controls. Reset clears the current demo after confirmation; any v1 migration backup is retained. This is not an account database or cross-device sync. Clearing browser data or ending an incognito profile removes local history.
- The two steps use shared test credentials, not production MFA. Server-only credentials and signed, expiring, HttpOnly cookies protect entry. There is no durable distributed login rate limiter; add proper identity and abuse protection before real accounts or data.
- Landing/access pages are public; workspace entry checks the session server-side. Local demo state contains no private data.

## History regression checks

```sh
npm test
node --env-file=.env.local tests/history-browser.mjs
node --env-file=.env.local tests/office-browser.mjs
node --env-file=.env.local tests/recovery-browser.mjs
```

The history browser check uses a disposable persistent browser profile. It verifies migration without mount writes, interrupted simulation recovery, browser restart, sign-out/sign-in, independent per-task acknowledgement, prompt collapse/hide/reopen, concurrent tab edits, twelve retained outputs, the global recent window, archive access and expiry, quota failures, corruption preservation and phone layout. Run it with the same BASE_URL/BROWSER_PATH options as the basic browser check.

Tasks save their mock output and completion timestamp before the UI reports success. On return, due simulations complete once and receive XP once. Only an explicit Mark done clears that task's highlight; Reopen task restores it. Prompt visibility never removes agent output. The same Web Lock protects writes from concurrent tabs.

Blackboard notes use a separate 1 MiB local-storage record, with no automatic eviction. They survive team/history reset, and completed notes retain their details. Appearance settings also survive reset. Activity excludes pending simulation/progress entries and shows only finished task outputs with the responsible agent.

V1 had no per-task records or saved prompts, and previously truncated activity to eight lines. All surviving legacy activity is displayed verbatim in Archive, with unknown dates and no automatic expiry, without inventing task IDs/review status or prompts. Previously discarded output cannot be recovered. A read-only migration leaves the original v1 bytes intact.

## Deployment

Vercel project `pangea-agents`, Pangea team, linked to `Ryanx-ai/pangeaagents`. Production uses the `main` branch. Configure DEMO_ACCESS_ID, DEMO_ACCESS_CODE, and DEMO_SESSION_SECRET as server-only sensitive Vercel variables. Never commit `.env.local` or put these in `NEXT_PUBLIC_*` variables.

## Artwork

Ryan sprite sheets are copied from Ryan's existing `ryancagents` assets (192×208 cells, 8 columns × 11 rows). The public office uses Designer Agent's purpose-built one-floor, three-desk artwork. All characters and scenery share its 1100×800 coordinate system; manager center, team left/right. Asset manifest in `docs/office-art.json`.

The public hero uses an original generated sculpture. Prompt and provenance: `art/hero-sculpture.md`.
