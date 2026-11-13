# Raa'i — Frontend Web Architecture

> **Scope:** Web only — **one application** (`apps/web`) with four workspaces: Vet, Farm, Research, Admin.
> The React Native mobile app stays under `06_ZIAD_ARCHITECTURE.md` and is out of scope here.
> **Author/Owner:** Zead (frontend web architecture) — building on Ziad's `06_ZIAD_ARCHITECTURE.md` §4–8.
> **Cross-checked against:** `01_SYSTEM_OVERVIEW_ARCHITECTURE.md`, `02_TECHNICAL_ARCHITECTURE_DETAILED.md`, `05_MAHMOUD_ARCHITECTURE.md`, `07_DATA_COLLECTION_ARCHITECTURE.md`, `08_UX_ARCHITECTURE.md`, `09_MASTER_ARCHITECTURE.md`, and the 8 Eraser.io diagrams.
> **Status:** v2 (Phase P8 of the UI/UX overhaul, `RAAI_UI_OVERHAUL_SPEC.md`). v1 described three separate apps; they were merged into one in P0 and rebuilt on a dark design system. Several items are still flagged `⚠ NEEDS CONFIRMATION` / `⚠ PROPOSED` where the source docs disagree or are silent. **§16 is unchanged and still authoritative.** What each phase did, with the commands run, is in `IMPLEMENTATION_NOTES.md`.

---

## 1. Where the Web Frontend Sits in the System

The web application only ever talks to the **Cloud API**, never to an edge device (the master diagram draws no line from the web layer to the edge).

```
apps/web (Vet · Farm · Research · Admin workspaces)
        ── HTTPS (REST + SignalR, JWT Bearer) ──▶ Cloud API (ASP.NET Core 8) ──▶ PostgreSQL / S3 / Redis / RabbitMQ
```

| Workspace | Path | Roles that see it | Status |
|---|---|---|---|
| **Vet** | `/vet` | ADMIN, VET | Specified in docs 06 and 08, redesigned in the overhaul |
| **Farm** | `/farm` | ADMIN, FARMER | New in the overhaul: the Vet herd pages, **read-only for every role** |
| **Research** | `/research` | ADMIN, RESEARCHER | Specified in docs 06 and 08 |
| **Admin** | `/admin` | ADMIN | Proposed pages (the diagrams show a third frontend box that no doc specified); needs a formal owner, see §16 item 5 |

A role never sees a workspace it cannot open; a forbidden URL redirects to that role's landing page with a toast.

---

## 2. Tech Stack

| Layer | Choice | Why |
|---|---|---|
| Framework | React 18.3 + TypeScript (strict) | Matches doc 01/06/09 |
| Build tool | Vite 8 | Matches doc 06 §4 |
| Routing | React Router 7, declarative `useRoutes` | One route table per workspace; every page lazy-loaded with preload on hover/focus |
| Server state | TanStack Query 5 | Query keys only from `queryKeys.ts`; 4xx never retried, 5xx and network errors twice |
| Client state | Zustand 4, persisted and versioned | `authStore`, `uiStore`, `farmStore`, `networkStore` (§9) |
| Styling | Tailwind CSS 4, CSS-first tokens in `packages/ui/src/theme.css`; **dark theme only** | One token file; no hex in components; CI guards (§15) |
| Primitives | Radix UI (dialog, dropdown, tooltip, tabs, popover, switch), class-variance-authority, clsx + tailwind-merge, lucide-react | Accessible behaviour without a third-party design system |
| Forms | react-hook-form 7 + zod 4 (`@hookform/resolvers` 5) | Validation on blur, then on change |
| Charts / maps | Recharts behind `@raai/ui/charts`, Leaflet behind `@raai/ui/map` | Heavy libraries load only on pages that draw them |
| Real-time | SignalR client, **loaded on demand** | ~16 kB gzip kept out of the `/login` bundle; never started in mock mode |
| i18n | i18next + react-i18next, EN/AR, RTL | Digits are Latin in both languages (`packages/i18n/src/format.ts`) |
| HTTP | Axios with the silent-refresh interceptor | Unchanged since v1 |
| Mocks | MSW 2 (`@raai/mocks`) | Whole app runs with no backend |
| Tests | Vitest 4 + Testing Library; Playwright + axe-core (WCAG 2.1 AA) | See §14 and the README |
| Fonts | Inter, Cairo, JetBrains Mono via `@fontsource-variable/*` | Self-hosted: farm networks can be offline |

---

## 3. Monorepo Structure

```text
raai-web/
├── apps/web/                       # @raai/web — the one application
│   ├── src/app/
│   │   ├── routes/                 # route table, RequireAuth / RequireWorkspace, landing(role), lazyWithPreload
│   │   ├── shell/                  # AppShell (lazy), TopNav, Sidebar, MobileNav, FarmSwitcher, AlertsBell, ProfileMenu …
│   │   ├── auth/  profile/         # Login, Forgot password, Profile
│   │   ├── state/  data/  hooks/   # stores, queryClient + queryKeys + QueryState, useCapabilities, useActiveFarm …
│   │   └── dev/                    # /__ui component gallery (dev and e2e builds only)
│   ├── src/features/               # pages shared by Vet and Farm: dashboard, vitals, alerts, cows, devices, reports, screen, farms
│   ├── src/workspaces/{vet,farm,research,admin}/   # nav.ts + routes.tsx (+ Research and Admin pages)
│   ├── e2e/                        # Playwright specs
│   └── public/                     # favicon, logo; mockServiceWorker.js and mock-media/ are mock-only (§15)
├── packages/
│   ├── ui/          # design system: primitives, theme.css, /charts, /map, /annotation subpath exports
│   ├── api-client/  # typed Cloud API functions + axios client + SignalR wrapper
│   ├── types/       # TypeScript interfaces mirroring the backend DTOs (single source of truth)
│   ├── i18n/        # en.json / ar.json + formatters
│   ├── mocks/       # MSW handlers, seeded fixtures, per-frame overlay generator
│   └── config/      # eslint / tsconfig / prettier presets
├── scripts/         # check-tailwind-syntax, verify-css-build, verify-prod-bundle
└── turbo.json
```

---

## 4. Page Map Per Workspace

**Vet** (`/vet`, sidebar groups) — *Monitor:* Dashboard, Screen, Health alerts · *Herd:* Cows (list and profile), Predictions · *Records:* Reports (list, detail, audit-trail tab) · *Farm setup:* Farms (list with map, detail), Devices.

**Farm** (`/farm`) — Dashboard, Screen, Health alerts, Cows, Predictions, Reports. The same components as Vet; `useCapabilities()` is workspace-aware and removes every write action under `/farm`, and each page shows a "Read-only" badge. There is no Farms or Devices page.

**Research** (`/research`) — Experiments (compare exactly two), Experiment detail, Datasets (COCO / YOLO / CSV export), Model registry (promote with confirmation), Analytics, Labeling tool (the only annotation tool).

**Admin** (`/admin`, proposed) — Users (create, deactivate with undo, manage farm access), Edge devices (register, one-time API key, revoke), Camera config, System logs, Role management (read-only matrix), Audit trail.

Page behaviour, states and acceptance checks are specified page by page in `RAAI_UI_OVERHAUL_SPEC.md` §7.

---

## 5. API Integration Layer

The app uses one Cloud API base URL (`VITE_CLOUD_API_URL`) and the versioned route tree from doc 01 §6. Only `.env.cloud` (a deployment template) and `.env.development` (mocks on) exist; `.env.edge` is mobile-only.

Existing endpoints from doc 01 (`/auth/login`, `/auth/refresh`, `/farms/{id}/dashboard-stats`, `/predictions`, `/animals/{id}/history`, `/animals/{id}/growth-curve`, `/veterinary/assessments`, `/veterinary/generate-llm-report`, `/veterinary/reports`, `/devices`, `/devices/register`, `/research/exports`, `/research/labeling-task`) are used as specified.

**Proposed by the overhaul** (⚠ PROPOSED — implemented only in `@raai/mocks`, typed in `@raai/api-client`; each needs confirmation from Mahmoud or Ahmed): cows (`/animals?…`, `/animals/{id}`, daily activity, timeline, notes), `/farms/{id}/health-summary`, `/farms/{id}/daily-vitals`, `/vitals`, health alerts (`/health-alerts`, `/{id}`, `/{id}/decision`), `/cameras`, servers (`/devices?farmId`), screen (`/screen/clips`, `/clips/{id}/overlay`, `/cameras/{id}/live`), `/detections/corrections`, reports (`/reports`, `/{id}`, `/{id}/export`, `/{id}/saved`), `/audit-logs` (paginated), `/me` and `/me/password`, `/auth/forgot-password`, labeling reject, analytics query, and the admin user, farm-access and activation endpoints. The full list is spec §4.7 plus the notes of phases P4 and P7.

**Auth flow (unchanged):** the request interceptor attaches `Authorization: Bearer <token>` from `authStore`; the response interceptor catches `401`, makes one silent refresh (single-flight), retries once, then forces a logout that returns to `/login` with the "session expired" notice. `packages/api-client/src/client.ts` must not be edited without re-testing this.

**Retry:** queries retry 5xx and network errors twice with back-off and never 4xx; mutations never retry, so a write is not duplicated.

**Mock mode:** `?mockError=<resource>` makes one resource return 500 so every error state can be seen; see `packages/mocks/README.md`.

---

## 6. Data Contracts (TypeScript)

> **v2 note.** The block below is the original v1 contract and is kept as written. The source of truth is now `packages/types/src/index.ts`, which also contains everything the overhaul added: `Cow`, `HealthStatus`, `ActivityKey` and `ActivityReading`, `DailyActivity`, `VitalsRow`, `HealthSummary`, `HealthAlert` and its decision types, `AlertReason` (codes and parameters in the overhaul spec Appendix A.2), `CameraInfo`, `ServerInfo`, `RecordedClip`, `ClipOverlay` and `Detection` (**`bbox` is `[x, y, w, h]` in source-video pixels**), `CowReport`, `Profile`, `Capabilities`, and the research and admin types. Every ⚠ PROPOSED type there is a frontend proposal.

These mirror the **PostgreSQL schema** in doc 01 §6 field-for-field, so there's one canonical shape instead of every page inventing its own. They live in `packages/types`.

```typescript
type Role = 'ADMIN' | 'VET' | 'RESEARCHER' | 'FARMER'; // see §8 for a naming inconsistency to resolve

interface User {
  id: string;
  email: string;
  role: Role;
  fullName?: string;
  createdAt: string;
  lastLogin?: string;
}

interface Farm {
  id: string;
  name: string;
  location?: string;
  contactInfo?: string;
  createdAt: string;
}

interface EdgeDevice {
  id: string;
  farmId: string;
  name: string;
  hardwareTier?: 'Tier1' | 'Tier2' | 'Tier3';
  lastSeen?: string;
  status: 'online' | 'offline' | 'degraded';
}

interface Animal {
  id: string;
  farmId: string;
  tagId?: string;
  species?: string;
  breed?: string;
  birthDate?: string;
}

interface Prediction {
  id: string;
  edgeDeviceId: string;
  animalId?: string;
  capturedAt: string;
  confidence: number;
  estimatedWeightKg: number;
  posture: 'STANDING' | 'LYING' | 'WALKING' | 'UNKNOWN';
  behaviorLabel?: string;
  anomalyScore?: number;
  imageUrl?: string; // resolved from image_s3_key via /predictions/{id}/image
  rawMetrics?: {
    poseKeypoints?: Array<{ x: number; y: number; score: number }>;
    segArea?: number;
    depthStats?: { mean: number; median: number };
  };
  source: 'edge' | 'cloud';
}

interface VetAssessment {
  id: string;
  predictionId: string;
  vetUserId: string;
  diagnosis?: string;
  treatmentPlan?: string;
  isLlmAssisted: boolean;
  createdAt: string;
}

// ⚠ See §16 item 6 — this shape is normalized from THREE slightly different
// LLM output schemas across docs 02, 03, and 07. Treat as provisional until
// Farouq confirms one canonical shape.
interface HealthObservation {
  type: string; // e.g. "Lameness", "Lesion", "Healthy"
  severity: 'None' | 'Low' | 'Medium' | 'High';
  confidence: number;
  recommendation?: string;
}

interface LabelingTask {
  id: string;
  imageUrl: string;
  qualityScore: number;
  isSideView: boolean;
  isSingleAnimal: boolean;
  occlusion: number;
  llmSuggestions: Partial<{
    weight: number;
    posture: string;
    bodyConditionScore: number;
    diseaseLabel: string;
  }>;
  status: 'pending' | 'approved' | 'rejected';
}

interface AuditLogEntry {
  id: string;
  userId: string;
  action: string;
  targetEntity: string;
  targetId: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
}
```

**⚠ NEEDS CONFIRMATION — JSON casing convention.** Doc 02's sync payload examples use `snake_case` (`estimated_weight_kg`), while Mahmoud's example controller output uses `camelCase` (`cowId`, `healthStatus`). ASP.NET Core's default `System.Text.Json` policy is camelCase, so these types assume camelCase — but this must be confirmed with Ahmed/Mahmoud before the shared types package is treated as final, since it affects every field name above.

---

## 7. Real-Time Layer

The Vet and Farm workspaces need in-app notifications (doc 08 §8): a new alert, a device going offline, a prediction, a model promotion. The shell calls `useNotificationsHub` once; it connects to one SignalR hub (`VITE_NOTIFICATIONS_HUB_URL`, recommended path `/hubs/notifications`) and fans events out to React Query invalidations and toasts. Events only invalidate or toast; they never write cache data directly.

Two properties worth knowing: the SignalR client is imported on demand so it is not part of the first load of `/login`, and nothing connects in mock mode. A connection attempt that is cancelled while the client is still loading (sign-out, StrictMode's double mount) never starts a hub.

**⚠ NEEDS CONFIRMATION** with Ahmed and Mahmoud: the hub is inferred from the diagrams and not specified anywhere in text (§16 item 7). The hook no-ops if the hub is unreachable.

---

## 8. Auth & RBAC in the UI

The RBAC matrix of doc 01 §8 is unchanged (ADMIN / FARMER / VET / RESEARCHER × dashboard, devices, health, vet notes, reports, export).

- **Workspace access** — `WORKSPACE_ROLES` maps each workspace to the roles that may open it. `RequireWorkspace` redirects a forbidden role to its landing page (`landing(role)`: VET and ADMIN → `/vet/dashboard`, FARMER → `/farm/dashboard`, RESEARCHER → `/research/experiments`) and the shell shows "You don't have access to that section." once.
- **Write actions** — `useCapabilities()` derives `reviewAlerts`, `addVetNotes`, `generateReports`, `viewReports`, `correctDetections`, `viewAuditTrail`, `manageDevices`, `exportData` from the role. Pages render the same layout without the action (not a disabled button). **Under `/farm` every write capability is off for every role** (`FARM_WORKSPACE_LIMITS` in `useCapabilities.ts`), so an admin who opens `/farm` sees what a farm user sees.
- The inline `RoleGuard` remains for hiding a single action.
- Sidebar items and workspace tabs are filtered by role (doc 08 §7).

**⚠ Still to resolve with the team** (§16 items 2 and 3): `FARMER` vs `farm_operator`, and whether Farm Worker and Farm Manager need different capabilities.

---

## 9. State Management

- **Zustand, persisted, versioned** — `authStore` (`raai-auth`: token, refresh token, user), `uiStore` (`raai-ui`: language, sidebar collapse, last page per workspace, screen overlay layers), `farmStore` (`raai-farm`: active farm id), `networkStore` (not persisted). Each persisted store has `version`, `partialize` and a `migrate` that resets unknown versions. There is no theme field: the app is dark only.
- **Active farm** — `useActiveFarm()` returns the stored farm if it is in the user's list and repairs itself to the first farm otherwise. No page hard-codes a farm.
- **React Query** — all server state, one `QueryClient`, keys only from `queryKeys.ts`. Every query-backed region renders through `QueryState`: skeleton, then error (with retry, **never shown as empty**), then empty, then data; stale data stays on screen with a warning when a refetch fails. Filters, search, sort and paging live in the URL.
- **Optimistic updates** — alert decisions, saving a report and activating or deactivating a user update the cache immediately, roll back on error and offer Undo for 8 seconds.
- **Data flow:** UI → React Query mutation → `@raai/api-client` → Cloud API → cache invalidated → UI. No edge/cloud switching exists on the web.

---

## 10. Design System Implementation

The tokens live in **one file**, `packages/ui/src/theme.css`, sampled from the original Raa'i screens: canvas `#060a11`, surface `#0d141e`, bright green `#00e676` (primary, "healthy"), amber (suspected), red (sick), and one palette per activity. It is imported by `apps/web/src/index.css`, which also adds `@source "../../../packages/ui/src"` so Tailwind scans the shared package. Components use utilities (`bg-surface`, `text-fg-muted`, `rounded-control`) and never a hex value; the only fixed colours outside the file are the video overlay palette, copied from the reference screenshot.

Rules that exist because they broke the product once, and are enforced in CI: no Tailwind v3 variable syntax such as `text-[--color-x]` (it compiles to invalid CSS without warning), no `dark:` variants, never an asterisk-slash or an apostrophe inside a CSS comment.

**RTL** — `<html lang dir>` follows the language; layout uses logical utilities only (`ps-*`, `pe-*`, `ms-*`, `me-*`, `start-*`, `border-s`); directional icons mirror with `rtl:-scale-x-100`; charts, the video player and the annotation surface stay LTR because time and geometry do not mirror; arrow keys follow what is on screen (in RTL `←` is "next" in the Labeling tool, as in `SegmentedControl`). Print switches the tokens to light values.

---

## 11. Shared Component Library (`packages/ui`)

Primitives are exported from the package root: `Button`, `Field`, `Input`, `PasswordInput`, `Select`, `Textarea`, `Switch`, `Badge`, `Card` and `Panel`, `StatCard`, `Tabs`, `SegmentedControl`, `DataTable`, `Dialog` and `Drawer`, `Tooltip`, `Popover`, `DropdownMenu`, `Toast`, `Skeleton`, `EmptyState` and `ErrorState`, `PageHeader`, `Timeline`, `ImageViewer`, `ScrollRegion`, `RoleGuard`. Three heavy modules are **subpath exports** so they only load where used: `@raai/ui/charts` (Recharts: line, bar, donut, horizontal bars, each with an accessible name and a hidden data table), `@raai/ui/map` (Leaflet with dark tiles) and `@raai/ui/annotation` (the bounding-box editor). `packages/ui/src/scanCanary.ts` plus `scripts/verify-css-build.mjs` prove Tailwind generates this package's classes. The `/__ui` gallery (dev and e2e builds only) shows every primitive in every state in both languages.

---

## 12. Labeling Tool Spec

The labeling tool exists **only in the Research workspace** (`/research/labeling`); the Vet workspace no longer has one. Implementation of doc 07 §6:

- **Bounding-box editor** (`@raai/ui/annotation`): move by dragging, eight resize handles, draw a new box on empty image, arrow keys nudge 1 px (`Shift` 10 px), `Esc` cancels a drag, the box never leaves the image, "Reset to suggestion". The surface is LTR in Arabic.
- Fields: weight (kg, validated 50–1200), posture, body condition score 1–5, disease class. Values the model filled show a "Suggested" chip that becomes "Edited" after a change.
- Shortcuts (not while typing): `Space` approve, `R` reject, `S` skip, `1`–`8` disease class, `←` / `→` previous / next (reversed in RTL). "Task N of 24" with a progress bar.
- The 24 queue frames in mock mode are real frames cut from the sample videos.

**⚠ NEEDS CONFIRMATION** — the inter-rater-reliability indicator and labeler dashboard of doc 07 §6 are not built; they need backend data (Farouq). The suggestion schema waits on §16 item 8.

---

## 13. Performance Practices

- **Route-level code splitting for every page**, with preload on hover and focus. The signed-in shell (`AppShell`) and the Profile page are lazy too, and the login page fetches the shell chunk while the person types, so signing in never lands on a loading state.
- **Budget: the JavaScript needed to render `/login` is at most 250 kB gzip** (entry script plus every modulepreload — what a cold visit downloads). Measured at the end of P8: about **199.5 kB** (it was 244.7 kB before SignalR and the shell left the entry bundle). `npm run verify:prod` enforces it, and also fails on any chunk above 500 kB.
- Charts and maps are subpath exports, so Recharts and Leaflet load only on pages that draw them.
- A real production build contains no mock or developer code: `__MOCKS__` and `__DEV_TOOLS__` are compile-time constants that remove MSW, the fixtures, the gallery and the devtools, and `vite.config.ts` deletes the mock-only `public/` files (`mockServiceWorker.js`, `mock-media/`, ~6.6 MB) from the output. The build went from 8.8 MB to about 2.0 MB.
- The Screen page draws the overlay on a canvas from refs and updates React state at most every 100 ms.
- Long card grids use `content-visibility: auto`; filters and search use `useTransition`; no request waterfalls (siblings are fetched together).

---

## 14. Accessibility & Localization

WCAG 2.1 AA (doc 08 §9), enforced by an axe sweep in Playwright for every route and every role, in English, Arabic (RTL) and on a phone, **plus** 1024×768 and 820×1180 in both languages and Arabic at 390×844, with dialogs, drawers and menus opened. The same suite checks that no page overflows sideways, that a failing resource shows an error state instead of an empty one, that nothing animates under `prefers-reduced-motion` (whole-DOM scan), and the RTL specifics above.

All text goes through `t()`; en.json and ar.json must have identical key sets (a test enforces it, and another checks that every key the code uses exists). Dates and numbers use only the formatters in `packages/i18n/src/format.ts`, so digits are Latin in both languages. Contrast tokens, 44 px targets (48 px on touch), visible focus rings, a skip link and named landmarks are part of the design system.

---

## 15. Build, CI/CD & Deployment

- `vite build` produces static assets for a CDN. One `.env` set for the app; `.env.cloud` is the deployment template.
- Three build flavours: **dev server** (mocks, gallery, devtools), **`--mode e2e`** (`npm run build:e2e`: a production build that keeps the mocks and gallery so Playwright can run on `vite preview`), and the **real production build** (none of them).
- Root scripts: `typecheck`, `lint` (ESLint plus `scripts/check-tailwind-syntax.mjs`), `test`, `verify:css`, `verify:prod`, `e2e`, and `verify` which runs all of them in CI order.
- **CI** (`ci-web.yml`, one job): Node from `.nvmrc` (22 — npm 12 needs 22.22.2+, 24.15+ or 26+; Node 20 and its bundled npm 10 fail on this tree, so `.npmrc` sets `engine-strict`), the npm pinned in `package.json`, then `npm ci`, `typecheck`, `lint`, `test`, `verify:css`, `verify:prod`, Chromium install, `npm run e2e` (which builds the e2e bundle first), and the Playwright report as an artifact. These are the pieces of `npm run verify`, so local and CI mean the same thing. The phone projects emulate an iPhone 14 on Chromium; `PW_WEBKIT=1` runs them on the Safari engine locally.
- **CD** (`cd-web-deploy.yml`, one job): builds `apps/web` with the repository variables for the API, hub and Grafana addresses, verifies the bundle, uploads it as an artifact, and publishes to S3 + CloudFront (hashed assets cached for a year, `index.html` revalidated, then an invalidation) only when `WEB_DEPLOY_S3_BUCKET` is set. **⚠ NEEDS CONFIRMATION:** the publish steps have not been run against a real account and the hosting target (CloudFront or Vercel, doc 06 §8) is still undecided.
- Security: `npm audit` has no high or critical findings in the shipped code. The remaining moderate findings are all in the ESLint 8 toolchain (minimatch, glob, rimraf) — development tools that never reach a bundle; no ESLint release available fixes them (ESLint 9 and 10 depend on affected minimatch versions too). The JWT is stored in `localStorage` (moving it to memory does not stop XSS; the real fix is an httpOnly cookie, which needs Mahmoud).

---

## 16. Cross-Team Compatibility Checklist

Things the frontend depends on that aren't fully nailed down yet in the other docs — flagging these now is cheaper than discovering them mid-build.

| # | Issue | Docs involved | Resolve with |
|---|---|---|---|
| 1 | JSON casing: `snake_case` (doc 02 sync examples) vs `camelCase` (Mahmoud's controller example) | 02, 05 | Ahmed, Mahmoud |
| 2 | RBAC role name: `FARMER` (doc 01) vs `farm_operator` (doc 09) | 01, 09 | Mahmoud |
| 3 | Doc 08 has two farm personas (Worker/Manager); backend has one `FARMER` role | 08, 01 | Product + Mahmoud |
| 4 | Auth route path: Mahmoud's example (`/api/Auth/login`) vs doc 01's versioned route (`/api/v1/auth/login`) | 01, 05 | Mahmoud |
| 5 | Admin Panel has no page spec or endpoint coverage beyond device registration | 06, 08, diagram 4 | Ziad/Zead, Mahmoud |
| 6 | Research Portal's Model Registry/Experiments/Analytics have no backend routes yet | 01, 06, 08 | Ahmed, Farouq |
| 7 | No cloud-side real-time channel is specified — only implied by diagrams | 08, 09 | Ahmed, Mahmoud |
| 8 | Three slightly different LLM output JSON shapes for what look like equivalent health/weight checks | 02 §4.2–4.3, 03 §6, 07 §4 | Farouq |
| 9 | PCA dimensionality mismatch (128→32 in diagram vs 2048→64 in doc 03) doesn't block frontend work directly, but any UI showing model confidence should wait for this to settle | 03, diagram 7 | Farouq, Ahmed |

---

## 17. Next Steps

1. Get sign-off from Ahmed and Mahmoud on §16 items 1, 2, 4 and 7, and on the many `⚠ PROPOSED` endpoints the overhaul added (§5) — they determine the final shape of `packages/types` and `packages/api-client`.
2. Choose the hosting target (CloudFront or Vercel), set the repository variables listed in `cd-web-deploy.yml` and run the deploy once against a real account; the publish steps are untested.
3. Replace the mock overlay with real per-frame model output (Farouq, Ahmed) — the `ClipOverlay` shape was designed so nothing in the UI changes.
4. Build the labeling-quality dashboard (inter-rater reliability, throughput) once the backend provides the data (§12).
5. Give the Admin workspace a formal owner and page sign-off (§16 item 5).
6. Do a human pass that automation cannot: video playback, print preview, touch dragging in the Labeling tool, Safari, and a native review of the Arabic copy.
7. Keep this document and `RAAI_PROJECT_REPORT.md` updated as items in §16 get resolved.
