# Pangea Agents

Public demo of a visual agent office. Landing page, two-step test access, Manager Ryan, guided onboarding, custom agents, outfit selection, mock Gmail permissions, and sample tasks with XP.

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
- Team, outfits, mock connections, activity and XP persist in this browser's local storage. Reset demo clears them. This is not an account database or cross-device sync.
- The two steps use shared test credentials, not production MFA. Server-only credentials and signed, expiring, HttpOnly cookies protect entry. There is no durable distributed login rate limiter; add proper identity and abuse protection before real accounts or data.
- Landing/access pages are public; workspace entry checks the session server-side. Local demo state contains no private data.

## Deployment

Vercel project `pangea-agents`, Pangea team, linked to `Ryanx-ai/pangeaagents`. Production uses the `main` branch. Configure DEMO_ACCESS_ID, DEMO_ACCESS_CODE, and DEMO_SESSION_SECRET as server-only sensitive Vercel variables. Never commit `.env.local` or put these in `NEXT_PUBLIC_*` variables.

## Artwork

Ryan sprite sheets are copied from Ryan's existing `ryancagents` assets (192×208 cells, 8 columns × 11 rows). The public office uses Designer Agent's purpose-built one-floor, three-desk artwork. All characters and scenery share its 1100×800 coordinate system; manager center, team left/right. Asset manifest in `docs/office-art.json`.
