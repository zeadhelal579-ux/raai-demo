# Raa'i (راعي) — Web Frontend Monorepo

Web frontend for **Raa'i**, an AI-driven livestock monitoring platform. This repo contains **one web
application** (`apps/web`) with four workspaces — **Vet, Farm, Research, Admin** — selected from a top
navigation bar, plus the shared packages it is built from. It does **not** contain the mobile app
(React Native, owned separately) or any backend or edge code.

The application talks **only** to the Cloud API, never to an edge device directly (architecture doc §1).

- [`docs/RAAI_PROJECT_REPORT.md`](./docs/RAAI_PROJECT_REPORT.md) — read first if you are new: the
  self-contained project briefing.
- [`docs/RAAI_FRONTEND_WEB_ARCHITECTURE.md`](./docs/RAAI_FRONTEND_WEB_ARCHITECTURE.md) — the web
  architecture, updated for the single-app structure. Its §16 holds the open cross-team items.
- [`docs/IMPLEMENTATION_NOTES.md`](./docs/IMPLEMENTATION_NOTES.md) — what each phase of the UI/UX
  overhaul (P0–P9) did, the commands run and their results, and every judgment call.

> **Status:** UI/UX overhaul phases P0–P9 are done. This copy includes Vercel demo settings. Several
> backend contracts are still frontend proposals. Search the code for `⚠ NEEDS CONFIRMATION` and
> `⚠ PROPOSED`: each maps to an item the owning teammate has to confirm. Do not treat those shapes as final.

---

## Structure

```text
raai-web/
├── apps/
│   └── web/                     # @raai/web — the one application
│       ├── src/app/             # shell (top bar, sidebar), routing, auth, profile, state, data layer
│       ├── src/features/        # pages shared by the Vet and Farm workspaces:
│       │                        #   dashboard, vitals, alerts, cows, devices, reports, screen, farms
│       ├── src/workspaces/      # per-workspace navigation + routes: vet, farm, research, admin
│       ├── e2e/                 # Playwright + axe (see "Verification")
│       └── public/              # favicon, logo, and the mock-only service worker and sample media
├── packages/
│   ├── ui/                      # design system (dark theme tokens, primitives) + charts / map / annotation
│   ├── api-client/              # typed Cloud API client (axios, token refresh, SignalR)
│   ├── types/                   # TypeScript interfaces mirroring the backend DTOs
│   ├── i18n/                    # en.json / ar.json, formatters (Latin digits in both languages)
│   ├── mocks/                   # MSW mock Cloud API for backend-free development and QA
│   └── config/                  # shared eslint / tsconfig / prettier presets
├── scripts/                     # CI guards (Tailwind syntax, CSS build, production bundle)
├── docs/
└── .github/workflows/
```

| Workspace | Roles | Pages |
|---|---|---|
| **Vet** `/vet` | ADMIN, VET | Dashboard, Screen, Health alerts, Cows, Predictions, Reports, Farms, Devices |
| **Farm** `/farm` | ADMIN, FARMER | The same herd pages, **read-only for everyone** (no Farms, no Devices) |
| **Research** `/research` | ADMIN, RESEARCHER | Experiments, Datasets, Model registry, Analytics, Labeling tool |
| **Admin** `/admin` | ADMIN | Users, Edge devices, Camera config, System logs, Roles, Audit trail |

## Getting started

Requires **Node 24.15 or newer 24.x** (`.nvmrc` says 24) and **npm 12.0.2** (`packageManager`). npm 12 only runs on those Node versions, and the npm bundled with Node 20 crashes on this dependency tree, so `.npmrc` sets `engine-strict` and a wrong Node fails at `npm ci` with a clear message.

```bash
npm install
npm run dev          # http://localhost:5173
```

### Running with no backend (mocks)

`apps/web/.env.development` sets `VITE_ENABLE_MOCKS=true`, which starts an MSW mock Cloud API
(`@raai/mocks`) in the browser. Open **Demo accounts** on the login page and choose
**Admin** (`admin@raai.app`) or **Farm Owner** (`farmer@raai.app`). Admin lands
on the monitoring dashboard and can open Vet and Research from the account menu.
The farm owner's workspace is read-only. The seeded staff accounts are used by
the Admin user-management screens and by role regression tests.

The cattle registry uses local breed reference photos with simulated animal
records. See [sources and credits](./docs/DEMO_CATTLE_SOURCES.md).

Useful URLs while developing: `?lang=ar` (Arabic, RTL) · `?mockError=<resource>` (make a resource return
500 to see its error state; `?mockError=none` clears it) · `?devtools` (React Query devtools, dev only) ·
`/__ui` (component gallery, dev only). See [`packages/mocks/README.md`](./packages/mocks/README.md).

To use a real backend: set `VITE_ENABLE_MOCKS=false` and `VITE_CLOUD_API_URL` in
`apps/web/.env.development.local` (gitignored) or `.env.production`. `.env.cloud` is a template.

### First real backend flow

The companion `Raa-i_project` backend now supports real login/profile, farm selection, animal list/detail, measured history, and growth curves. Its `docs/WEB_INTEGRATION.md` gives the setup and current limits. Real cows can be `unknown` (shown as Unassessed); mock clinical summaries retain their existing meaning.

For the live browser check, run API + Vite with mocks disabled, seed the backend example user, then opt in from this repository root:

```sh
RAAI_LIVE_USER_FILE=../Raa-i_project/.local/example-user.json \
npx playwright test --config apps/web/playwright.live.config.ts
```

The live test does not run in the normal mock suite. Other demo features still require backend services; disabling mocks does not make the whole application complete.

## Scripts (run from the repository root)

| Script | What it does |
|---|---|
| `npm run dev` | Dev server for `apps/web` with the mock API |
| `npm run build` | Build every workspace (Turborepo) |
| `npm run typecheck` / `lint` / `test` | TypeScript, ESLint (+ the Tailwind-syntax guard), Vitest, everywhere |
| `npm run verify:css` | Build in `e2e` mode and check the generated CSS (scan canary, no invalid values) |
| `npm run verify:prod` | Build a **real production** bundle and check it: no mock or dev code, no mock media, no source maps, `/login` first load within 250 kB gzip |
| `npm run e2e` | Builds the `e2e` bundle, then runs Playwright + axe on it (needs `npx playwright install chromium` once) |
| `npm run verify` | Everything above, in CI order |
| `npm run format` | Prettier |

## Verification

CI-style checks cannot see colour, contrast or layout, so the gate includes a real browser:

```bash
npx playwright install chromium
npm run e2e
```

The phone projects emulate an iPhone 14 (touch, mobile user agent, 390×844) **on Chromium**, so CI needs one
browser. To run them on the real Safari engine instead: `npx playwright install webkit` and `PW_WEBKIT=1 npm run e2e`
(not part of CI and not yet verified).

Playwright projects: `chromium-en`, `chromium-ar` (RTL), `mobile-en` — every role × route with axe
(WCAG 2.1 AA) plus behaviour tests, at 1440×900 and 390×844 — and two projects that run only
`e2e/p8-matrix.spec.ts`: `p8-matrix` (1440×900, 1024×768 and 820×1180 in English and Arabic,
`?mockError` for each resource, reduced motion across the whole DOM, right-to-left specifics) and
`p8-ar-mobile` (every route in Arabic on a phone).

A production build never contains the mock API, the sample media, the component gallery or the devtools:
`vite.config.ts` removes the mock-only `public/` files from any build that is not the dev server or
`--mode e2e`, and `npm run verify:prod` fails if anything slips through.

## GitHub and Vercel

Upload this folder's contents to the root of a new GitHub repository. In Vercel,
import the repository with Root Directory set to `.`. The committed
`vercel.json` sets the build and output directory and enables direct SPA links.

The Vercel deployment uses simulated data and the two demo sign-in choices.
It requires no environment variables. The demo build includes MSW and its
local media, with the component gallery and React Query devtools disabled.
Use demo accounts and fictional data for this deployment.

Reproduce the build locally using Node 24.15 or newer 24.x.

```sh
npx --yes npm@12.0.2 ci --include=dev
npm run build:demo
npm run preview -w @raai/web
```

To connect a Cloud API later, change the Vercel build command to
`npm run build -w @raai/web` and set `VITE_CLOUD_API_URL` to the backend origin.
Set `VITE_NOTIFICATIONS_HUB_URL` when SignalR is available. The Cloud API build
excludes the demo login, data and media.

## Tech stack

React 18 · TypeScript · Vite 8 · React Router 7 · TanStack Query 5 · Zustand · Tailwind CSS 4
(tokens in `packages/ui/src/theme.css`, dark theme only) · Radix UI · lucide-react · react-hook-form + zod ·
Recharts · Leaflet · i18next (EN/AR, RTL) · Axios · SignalR · MSW · Vitest + Testing Library ·
Playwright + axe-core. Fonts (Inter, Cairo, JetBrains Mono) are self-hosted.

## Open cross-team items that affect this code

Flagged inline (`⚠ NEEDS CONFIRMATION` / `⚠ PROPOSED`) wherever they touch code; the full list with owners
is architecture doc §16:

1. JSON casing (`snake_case` vs `camelCase`) — affects every field in `packages/types`.
2. RBAC role naming (`FARMER` vs `farm_operator`).
3. Two farm personas (worker / manager) map to one backend `FARMER` role.
4. Auth route path mismatch (`/api/Auth/login` vs `/api/v1/auth/login`).
5. Admin endpoints beyond device registration do not exist yet.
6. Research endpoints (model registry, experiments, analytics, labeling) do not exist yet.
7. No confirmed real-time channel; this code assumes a SignalR hub at `/hubs/notifications`.
8. Three divergent LLM output JSON shapes — `HealthObservation` is provisional.
9. PCA embedding dimensionality mismatch.

The overhaul added many more proposed endpoints (cows, vitals, health-alert decisions, cameras, servers,
screen clips and overlays, reports, audit pagination, `me`, labeling, analytics). They are listed in the
overhaul spec §4.7 and in `docs/IMPLEMENTATION_NOTES.md`, and need Mahmoud's and Ahmed's confirmation.

## Contributing

- One logical change per commit, Conventional Commits, scoped by path (`apps/web`, `packages/ui`, …).
- Run `npm run verify` locally before pushing changes.
- Update architecture doc §16 when you resolve one of the open items above.
