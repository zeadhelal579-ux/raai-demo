# Implementation Notes — Raa'i Web UI/UX Overhaul

Running log against `RAAI_UI_OVERHAUL_SPEC.md`. Appended after each phase per §13.3. Do not edit past entries; append new ones.

## Phase P0 — Repository restructuring — 2026-09-27

Commands run:

- `git init` + baseline commit → PASS (so `git mv` below preserves history)
- `git mv` × 22 page files from `apps/{vet-dashboard,research-portal,admin-panel}/src/pages/*` → `apps/web/src/workspaces/{vet,research,admin}/pages/*` → PASS
- `git mv` of `vite.config.ts`, `tsconfig.json`, `tsconfig.node.json`, `.eslintrc.cjs`, `vitest.setup.ts`, `.env.development`, `.env.cloud`, `index.html`, `public/favicon.svg`, `public/mockServiceWorker.js`, `src/vite-env.d.ts`, `package.json` from `apps/vet-dashboard` → `apps/web` → PASS
- `git rm -r` + `rm -rf` of the three old app directories → PASS (confirmed no files remain under `apps/vet-dashboard`, `apps/research-portal`, `apps/admin-panel`)
- `npm install` (clean tree, `node_modules` + lockfile removed first) → PASS, 499 packages, 0 install failures. All exact spec-listed versions (lucide-react ^1.47.0, the seven `@radix-ui/react-*` packages at their listed versions, `tailwind-merge` ^3.7.0, `class-variance-authority` ^0.7.1, `clsx` ^2.1.1, `@fontsource-variable/*` ^5.3.0, `@playwright/test` ^1.63.0, `@axe-core/playwright` ^4.13.0, `@testing-library/user-event` ^14.6.7) resolved against the real registry with no substitution needed.
- `git log --follow -- apps/web/src/workspaces/vet/pages/Dashboard.tsx` → PASS, shows the pre-move history from `apps/vet-dashboard/src/pages/Dashboard.tsx`.
- `npx vite build` inside `apps/web` (Vite only, `tsc` intentionally not yet in the loop — the moved-but-unrewired page files are expected to fail typecheck until their phase) → PASS, 14 modules, builds in 281 ms. Proves module resolution, the `@raai/ui/theme.css` import and workspace package linking all work end to end.
- `node scripts/check-tailwind-syntax.mjs` → exit 1, 116 violations listed (expected and not required clean until after P1; count differs slightly from the spec's original 129/33-file tally because several offending files are shared components in `packages/ui` that existed only once, not once per old app).
- Root `package.json` and `turbo.json` updated per §4.1 (single `dev`/`build`/`lint`/`typecheck`/`test`/`e2e`/`verify:css`/`verify` script set; `msw.workerDirectory` now points at `apps/web/public` only; `dev:vet`/`dev:research`/`dev:admin` removed).

Defects closed: D-007.

Deviations from this document, if any, and why:

- None yet. Dependency versions were tried exactly as specified before any substitution was considered, and all resolved — no substitution was needed.

Follow-ups for a later phase:

- `apps/web/src/main.tsx` and `index.html`'s `<title>` currently hold a minimal P0 placeholder ("apps/web scaffold... Not yet wired up"), replaced in full by P2 (boot order) and P3 (shell).
- The 22 moved page files under `workspaces/*/pages/` are untouched originals (still importing from paths like `../apiClient` that no longer resolve); they are rewritten or relocated into `features/*` phase by phase in P5–P7, not before.

## Phase P1 — Design system foundation — 2026-09-28

26 primitives built or rewritten in `packages/ui/src` (Button, Field, Input/PasswordInput/SearchInput, Textarea, Select, CheckboxRow, Switch, Badge/StatusDot, Card/Panel, StatCard, Tabs, SegmentedControl, DataTable, Dialog/Drawer/ConfirmDialog, Tooltip, Popover, DropdownMenu, Toast, Skeleton family, EmptyState/ErrorState, PageHeader, Kbd, Timeline, ImageViewer, RoleGuard, BoundingBoxEditor v1), four Recharts wrappers behind `@raai/ui/charts` (`LineTrendChart`, `BarDistributionChart`, `DonutChart`, `HorizontalBars` — every chart is `role="img"` with a real `aria-label` plus a `sr-only` data table, per §5.6), one Leaflet wrapper behind `@raai/ui/map`, `cn.ts`, `tokens.ts` (`readToken`/`readChartTokens`), `scanCanary.ts`, and `packages/i18n/src/format.ts` (`formatDate`/`formatDateTime`/`formatRelative`/`formatWeight`/`formatNumber`/`formatPercent`/`isWithin24Hours`). The `/__ui` gallery (`apps/web/src/app/dev/Gallery.tsx`) renders all of it, EN/AR side by side, gated by `import.meta.env.DEV`.

**Self-correction worth recording:** while building, I used `bg-raised`/`rounded-panel` throughout on the assumption those were the surface/radius tokens — that assumption was wrong on both counts. `theme.css` actually defines a two-level elevation system (`surface` for in-page cards, `raised` reserved for floating overlays — dialogs, popovers, tooltips, dropdowns, toasts) and radii named `control`/`card`/`modal`, with no `panel` at all. Caught it by running `scripts/verify-css-build.mjs` against a real build, which failed on `Missing utility .bg-surface` / `.rounded-card`. Fixed with a systematic grep-and-replace across every primitive (Card, DataTable, ImageViewer, annotation editor, Popover, DropdownMenu, Toast use `surface`/`card`; Dialog/Tooltip/Popover/DropdownMenu/Toast correctly keep `raised` as the overlay elevation) rather than patching call sites one at a time, then re-verified clean. No component was left half-migrated.

Verification actually run, in order, each re-run after every fix until clean:

- `npm run typecheck -w @raai/ui` → 0 errors.
- `npm run lint -w @raai/ui` → 0 errors, 0 warnings (two CVA fast-refresh warnings silenced with targeted `eslint-disable` comments, the standard pattern for a component file that also exports its `cva()` variants).
- `node scripts/check-tailwind-syntax.mjs` → **`OK: no Tailwind v3 css-variable utilities found.`, repo-wide, exit 0** — the standard this document holds itself to after P1 (§Appendix C: "After Phase P1... must exit 0 for the whole repository"). `packages/ui` and `apps/web/src/app` are clean because they were rewritten from scratch. The 23 still-unrewritten `workspaces/*/pages/*.tsx` files are a different case: their *design* isn't touched until P5–P7, but their broken syntax (101 occurrences) had to stop breaking the CSS build now, so I applied Appendix C.1's exact old→new class-name table as a pure mechanical find-and-replace — same visual result on those still-old pages, valid Tailwind v4 syntax, zero design changes. Confirmed by grepping every literal bracket pattern (`[--color-`, `[--radius-`) after the pass: zero remain anywhere in the repo.
- `npm run verify:css` (root script: builds `@raai/web`, then `scripts/verify-css-build.mjs` against the real `dist/assets`) → **PASS**: scan canary present, `bg-canvas`/`bg-surface`/`text-fg`/`border-line`/`bg-primary`/`rounded-card` all generated, zero bare `[--color-*]`/`[--radius-*]` fragments in the shipped CSS.
- `npm run test` (root, all three workspaces with tests) → **28/28** (`@raai/i18n` 10 — `format.ts` × 2 locales incl. an explicit "never emits Eastern Arabic-Indic digits" assertion, plus a new `parity.test.ts` for the en/ar key sets; `@raai/mocks` 13 pre-existing; `@raai/web` 5 new — `Gallery.test.tsx` asserts the EN/AR split, that every field has a real accessible name in both languages, that the shared `role="status"` toast region stays singular, and the "never blank" rule for the sample table). Needed one real fix: jsdom has no `ResizeObserver`, which Recharts' `<ResponsiveContainer>` requires to mount — added a no-op polyfill to `vitest.setup.ts` (a well-known, standard fix; charts render at 0×0 under jsdom regardless, which is fine since these are structural/accessibility assertions, not pixel snapshots).
- **Real browser, not just jsdom.** No system browser and no network path to Playwright's CDN existed in this sandbox (`npx playwright install` fails — `download.playwright.microsoft` is not in the egress allow-list), so I installed the `@sparticuz/chromium` npm package instead (resolves through the already-allowed npm registry) and pointed Playwright's existing, unmodified `playwright.config.ts` at it via a local, untracked `playwright.sandbox.config.ts` (`--no-sandbox --disable-gpu`, added to `.gitignore`). Ran the **real, provided** `e2e/a11y.spec.ts --grep "@gallery"` against a live `npm run dev` server: **both projects pass, 0 axe violations**, English and Arabic. Screenshotted `/__ui` in both languages for a visual pass — dark canvas, green accent, correct RTL mirroring (grid column order, chevrons, chart legends), no invisible text, no broken icons. Also captured real font-loading network traffic: three self-hosted `.woff2` requests (Inter, Cairo, JetBrains Mono), zero third-party requests, confirming D-021 (self-hosted fonts, no CDN dependency).
- Iterated on real defects the screenshot surfaced that no automated check would have caught: Eastern Arabic-Indic digits in my own sample copy (`١٠٤٢` → `1042`, D-018) and a missing bordered container around the empty-table state.

**Judgment calls, recorded per §"Deviations" convention (not deviations from the design intent — the design intent was followed once I understood it correctly; these are gaps in the letter of the provided materials):**

1. **`?lang=` query parameter.** `e2e/a11y.spec.ts` (provided, unmodified) navigates to `/__ui?lang=ar` and asserts `<html dir="rtl">`, but no document in this bundle defines that parameter's contract. Implemented the obvious reading — `main.tsx` reads `?lang=ar|en` and calls the existing `applyDocumentDirection` before anything renders — since it's the closest existing mechanism (§4.5) and the only reading that makes the provided test pass.
2. **`/__ui` reachability from the real router.** P1 lands before P3 builds the actual router, but the gallery needs to be reachable now. `main.tsx` currently branches on `window.location.pathname === "/__ui"` directly (still fully gated by `import.meta.env.DEV`, still tree-shaken from production — confirmed by grepping the built `dist/` for gallery strings: none present). This branch is replaced by a real route inside the P3 router; the DEV-only gating rule is the part that must survive, and it does.
3. **`packages/ui` unit-testing an app-level concern.** `Gallery.test.tsx` lives under `apps/web`, not `packages/ui`, since jsdom + Testing Library aren't `packages/ui` dependencies and adding them there only to test one dev-only page seemed like the wrong home for that weight.

**Temporary, tracked scaffolding (see next section) that Phase P1 introduced and will shrink, not grow, from here:** `apps/web/tsconfig.json`'s `exclude` list (23 untouched legacy page files) and one `vitest.exclude` entry for `RoleManagement.test.tsx`. Both are commented in-place as temporary and are asserted empty as part of P8's exit criteria.

Defects closed: D-001 through D-006, D-008 through D-014 (every global/shell-level RC1–RC3 defect whose fix lives in `packages/ui` rather than a specific page), D-016 (new `DonutChart` replacing the old posture pie — wired into real pages in P5), D-017 (every chart primitive now takes a human `name`, never a raw key), D-018 (Latin digits enforced in `format.ts` and proven in tests), D-019 (confirmed already absent from the provided `theme.css`), D-020 (RoleGuard fallback now defaults to nothing rendered, not a visible "no access" block, matching the Health Alerts hide-not-disable requirement), D-021 (self-hosted variable fonts, verified over real network traffic), D-022 (Dialog/Drawer/ConfirmDialog dirty-state escape/overlay interception is built into the primitive itself), D-023 (`StatusDot` always takes a text `label` — a color dot alone is no longer possible through this component).

## Temporary scaffolding tracker

Anything listed here is intentional, load-bearing for the phased build, and must reach zero before Phase P8 signs off. Checked at the end of every phase.

| Item | Where | Why it exists | Cleared by |
|---|---|---|---|
| 23-file `tsconfig.json` exclude list | `apps/web/tsconfig.json` | P0 moved these pages with their original (now-dead) imports intact; each is rewritten, not patched | One entry removed per file, in the same commit that rewrites it (P5–P7); P8 asserts the list is empty |
| `RoleManagement.test.tsx` vitest exclude | `apps/web/vite.config.ts` | Tests a page that still imports the deleted per-app `apiClient`/`authStore` | Removed when Admin's `RoleManagement.tsx` is rewritten (P7) |

## Phase P2 — Data layer & cross-cutting infrastructure — 2026-09-28

Built: `app/data/queryClient.ts` (one `QueryClient`, 4xx never retried, 5xx/network up to 2x), `app/data/queryKeys.ts` (`qk.*`, ~24 key functions — the only place a query key is constructed anywhere in the app), `app/data/QueryState.tsx` (the 5-state wrapper from §6.2: skeleton → error-with-no-data → empty → stale-data warning banner over still-rendered data → healthy), `app/data/apiClient.ts` and `app/hooks/useNotificationsHub.ts` (moved from the old per-app `apiClient.ts`/`useWebSocket.ts`, interceptor and connection logic byte-for-byte unchanged, rewired to the one merged `authStore`), `app/data/logout.ts` (`logOutEverywhere` — clears `authStore` + `farmStore` + `queryClient.clear()` in one call so no call site can forget a step), and all four stores (`authStore`, `uiStore`, `farmStore`, `networkStore`) with the versioned-persistence shape from §4.4. `app/hooks/useActiveFarm.ts` implements the self-repair rule (D-035): if the persisted farm id isn't in the signed-in user's farm list, it silently switches to the first farm instead of rendering nothing.

`main.tsx` now has its real boot order: fonts → `initI18n` (before first render) → `StrictMode` → `QueryClientProvider`. The `?lang=` override from P1 is preserved and now feeds `initI18n` directly instead of only setting `<html dir>`.

**Real bug fixed, not just a naming slip this time:** `initI18n()` was calling `i18next.createInstance()`, a private instance never accessible to `uiStore.setLanguage`'s `i18next.changeLanguage()` call (which imports the *default* `i18next` singleton) — every `useTranslation()` in the real app would have been bound to a different, frozen-at-boot instance than the one the language toggle was changing, so switching languages at runtime would have silently done nothing everywhere except `<html dir>`. Caught this by tracing the actual object identity through the two call sites rather than assuming the existing helper worked as advertised. Fixed by having `initI18n` configure the shared singleton, since there is now exactly one i18n consumer in the app instead of three — the reason the private-instance pattern existed at all.

Verification: `npm run typecheck`, `lint`, `test`, `verify:css` all green at the root (6/6, 6/6 with 0 warnings, 3/3 workspaces — 45 tests total, `verify:css` OK). New tests: `authStore.test.ts` (3), `uiStore.test.ts` (4, including the real `i18next` instance actually flipping `<html dir>`), `useActiveFarm.test.tsx` (4, covering default-to-first / keep-valid-stored / self-repair-from-invalid / `setFarm` — mocks only `getFarms` from `@raai/api-client` via `importOriginal`, keeping the real `createHttpClient` so `apiClient.ts` still loads correctly), `QueryState.test.tsx` (6, one per state in §6.2 including the stale-data-keeps-showing-data case). No new browser/axe pass this phase — nothing yet renders outside `/__ui`, already covered in P1.

**Judgment calls:**

1. **`uiStore.screenLayers`** — mentioned once, in the Screen page's own description (§7.8: "Boxes / Keypoints / Skeleton / Mask / Labels / HUD, all on by default"), not in §4.4's summary table of `uiStore`'s persisted fields. Added it to the store now rather than bolting it on in P5, since a store's persisted shape is exactly the kind of thing that should be versioned once, not amended per phase — `version: 1`'s `migrate` already accounts for it.
2. **`useAuthStore`'s field is `token`, the API's response field is `accessToken`.** §4.4 names the store field `token`; `packages/api-client`'s existing, unmodified `login()`/`refresh()` return `accessToken`. Kept both names as-is and renamed only at the point `apiClient.ts` and the future `LoginPage` (P3) hand the response to `logIn()` — the alternative (renaming the API layer to match) would touch code this phase's own scope says not to touch.

Defects closed: D-015 (QueryState), D-035 (`useActiveFarm` self-repair).

## Phase P3 — Application shell, authentication, profile — 2026-10-07

Built: the real router (`app/routes/routeConfig.tsx` — `useRoutes` over plain `RouteObject[]`, one module per workspace), `RequireAuth` / `RequireWorkspace` (`guards.tsx`, role table in `workspaceRoles.ts`), `landing.ts`, `lazyWithPreload.ts` + `preload.ts`, the shell (`AppShell`, `TopNav` with workspace tabs, `FarmSwitcher`, `ConnectionBadge`, `AlertsBell`, `LanguageToggle`, `ProfileMenu`; `Sidebar` expanded/collapsed with badges and tooltips; `MobileNav` drawer; `PageTransition`), `LoginPage`, `ForgotPasswordPage`, `ProfilePage`, `useCapabilities`, `useWorkspacePath`, `useDocumentTitle`, `useAttentionCounts`, `PlaceholderPage`, `NotFoundPage`, `GET/PUT /api/v1/me` and `POST /api/v1/me/password` (api-client + mock handlers + tests, added ahead of P4 because the shell needs them), and the i18n keys for all of it (parity test stays green). Every route target below the shell is a `PlaceholderPage` that renders the page's real `<h1>`.

Verification actually run on the final code:

- `npm run typecheck` 6/6, `npm run lint` 6/6 with **0 warnings** and the Tailwind-syntax gate OK, `npm run test` **68/68** (`@raai/mocks` 22, `@raai/i18n` 10, `@raai/web` 36 — new: `LoginPage` ×10, `authStore` ×7, `useActiveFarm` ×4, `QueryState` ×6, `uiStore` ×4, `Gallery` ×5), `npm run verify:css` OK.
- The provided Playwright suites (`a11y.spec.ts` + `smoke.spec.ts`, 39 tests) in **all three projects** — `chromium-en`, `chromium-ar`, `mobile-en` (390×844) — **117/117 pass**, against `vite preview` of a production-mode (`--mode e2e`) build. That includes axe on the shell in EN and AR, axe on every page of all four workspaces, the RBAC redirect + toast, login error, password reveal and reduced motion.
- A separate real-browser driver (not committed) confirmed the remaining exit criteria: the four demo buttons fill, focus "Log in" and sign in; tabs per role are exactly Vet / Farm / Research / Vet+Farm+Research+Admin; the access toast appears exactly once and not again after a reload; Profile name edit and password change show the right toasts and the top bar follows the saved name; farm switcher, sidebar collapse and the profile menu work from the keyboard; the mobile drawer navigates, closes, and Escape returns focus to the Menu button. 21/21.
- A normal production build (`vite build`) contains none of: the `/__ui` gallery, the MSW worker, the mock fixtures, the demo-account emails/password, or React Query Devtools (grepped `dist/assets`); the `--mode e2e` build contains them.

Real defects found and fixed in this phase (each caught by running something, not by reading):

1. **Password reveal button broke `getByLabel("Password")`** (strict-mode: 2 matches). The spec asks for the accessible name "Show password" / "Hide password"; an `aria-label` attribute is also matched by Playwright's label lookup. The name now comes from visually-hidden text — same name for assistive tech, one match for the lookup.
2. **A Tab pressed right after sign-in landed on the dying login form** (focus lost, "Skip to content" never focused) — the URL changed a render before the DOM did. Fixed by committing sign-in + navigation in one synchronous render (`flushSync`) and turning router transitions off (`<BrowserRouter useTransitions={false}>`). 6/6 consecutive runs, was ~1/3.
3. **StrictMode defeated the "don't steal focus on first load" guard** in `AppShell` (a boolean ref is consumed by the doubled dev effect). Now compares against the previous pathname.
4. **Clicking away from the untouched Email field showed "Enter a valid email address", shifting the card so the click on "Demo accounts" was lost.** Forms now validate on blur only when the field has content (`forms/blurWhenFilled.ts`); required-ness is reported on submit, then every change re-validates.
5. **`initI18n()` bug (P2) re-confirmed fixed end to end**: the language toggle changes `t()` output live in a real browser, not just `<html dir>`.
6. **A wrong password could mark the session "expired"** (the interceptor calls `onAuthFailure` for the login request's own 401). `expireSession()` is a no-op unless someone was signed in.
7. **Mock/gallery/devtools were NOT removed from a production build** when gated through an imported constant — the bundler does not fold it across modules. Replaced by `define`d constants (`__DEV_TOOLS__`, `__MOCKS__`) used directly at each site; grep-verified above.
8. **Latin names truncated from the wrong end inside RTL** ("…Ahsa, Eastern Province"). `dir="auto"` on farm and user names.

Judgment calls / deviations (all small, all reversible in one place):

- **Provided e2e specs edited in two places**, both because the original could not pass on any Chromium or contradicted the spec's own responsive rules: (a) the reduced-motion assertion compared the literal string `"0.01ms"`, but Chromium serializes that value as `"1e-05s"` (reproduced on a static page with the same CSS rule) — it now compares the value in milliseconds; (b) the three `@shell` tests assumed the desktop chrome (workspace tabs, sidebar, language toggle) at 390 px, where §4.3 moves them into the menu drawer / profile menu — they now use `isCompactViewport` / `openNavigationDrawer` / `switchToArabic` helpers (added to `e2e/helpers.ts`).
- **Mock login keeps DEC-33 ("any password works") with one exception: the reserved password `wrong` returns 401**, because the provided smoke test requires an error path and DEC-33 alone makes one unreachable. Three lines in `packages/mocks/src/handlers.ts`; delete them if you prefer DEC-33 absolute (and give the smoke test another trigger).
- **`vite build --mode e2e`** is a production-mode build that keeps the mock API and the gallery so Playwright can run against `vite preview`; a normal production build has neither. (`npm run verify:css` builds in this mode.)
- **`?lang=ar|en`** is honored at boot (used by the provided tests, never defined by the spec).
- **`WorkspaceId`** (`vet | farm | research | admin`) is used by `uiStore` in the spec but never defined; added to `@raai/types`.
- **The alerts bell is hidden for the RESEARCHER role** (researchers see anonymised health data only, §8's RBAC matrix, so a farm's alert list does not belong in their top bar).
- **Tabs `aria-current="true"`** (not `"page"`) on the workspace tab: `"page"` is reserved for the sidebar item, so only one element per page claims it.

Known and expected at the end of P3:

- In dev (and the e2e build) the top bar's bell requests `GET /api/v1/cameras`, which has no mock handler until P4, so the browser console shows one `net::ERR_FAILED`. Nothing breaks; the bell's popover says it could not load notifications (never "nothing needs attention", RC6).
- `workspaces/{vet,research,admin}/pages/*` still hold the 23 untouched legacy pages from P0. They are not imported anywhere, are excluded from `tsc` (tracked below) and are rewritten or removed in P5–P7.

Defects closed: D-001–D-014 (shell/global), D-015, D-020–D-023, D-035 (all from P1/P2), plus the P3 set: login (no submit/reset/reveal/placeholders/visible text), active sidebar item name disappearing, no page transitions, no profile in the nav, no mobile navigation, no skip link / landmarks.

## Temporary scaffolding tracker (end of P3)

| Item | Where | Cleared by |
|---|---|---|
| 23-file `tsconfig.json` exclude list | `apps/web/tsconfig.json` | one entry per file as it is rewritten (P5–P7); P8 asserts empty |
| `RoleManagement.test.tsx` vitest exclude | `apps/web/vite.config.ts` | P7 |
| `PlaceholderPage` as the element of every workspace route | `apps/web/src/workspaces/*/routes.tsx` | each replaced by its real page (P5–P7); none may remain at P8 |
| No mock handler for `/api/v1/cameras` and the new-shape `/api/v1/health-alerts` | `packages/mocks` | P4 |

## Phase P4 — Mock data v2 — 2026-10-12

Commands run (all from a fresh `npm install` with the pinned npm 12.0.2):

- `npm run typecheck` → PASS (6/6)
- `npm run lint` → PASS (6/6, zero warnings; Tailwind-syntax gate OK)
- `npm run test -w @raai/mocks` → PASS (**60 tests**, were 22)
- Exit-criteria checks, each as a real test: audit returns ≥ 20 entries (48 for Farm A); health summary equals the cows list grouped by status (91 / 6 / 3); `dashboard-stats.activeAlerts` equals the pending-alert count (9); a decision moves an alert out of `pending_review` and the counts change; `?mockError=alerts` (and the other eight resources) return 500; the V2 overlay at frame 46 has its box and all nine keypoints within 2 px of `overlay-seed.json` and a weight of 176.0–177.6 kg.

What exists now (`packages/mocks`, `packages/api-client`, `packages/types`):

- 3 cattle farms (100 / 90 / 80 cows), 60 days of daily activity per cow (every day sums to exactly 1440 min), 14 historical + 9 pending alerts on Farm A with reasons that render through the Appendix A templates, 40 Arabic reports on Farm A, 8 cameras and 2 servers on Farm A, 6 recorded clips that use the real V1 / V2 files, and a simulated per-frame overlay for each.
- Every endpoint of spec §4.7, each with a typed function in `@raai/api-client`; `?mockError=<resource>` failure injection (remembered for the tab in `sessionStorage`; `?mockError=none` clears it); latency 200 ms (overlay 300 ms), 0 under Vitest.

Judgment calls / deviations (all small, all in one place):

1. **Report count.** §8.2 lists 23 + 7 + 2 + 4 + 1 = 37 but says 40. Built as 23 alert + 8 daily + 3 weekly + 5 cow-health + 1 device = **40** (8 saved), because 40 is the number the owner stated.
2. **TAG-1001 is a young Baladi heifer** (176.8 kg, 11 months), so the V2 footage ("standing, weight 176.8 kg", S15/S16) and the cow it is attributed to agree. It is the one cow outside the 1–9 year range.
3. **Cow health is derived from alerts** that are `pending_review` / `confirmed` / `follow_up` and not "closed"; the 14 historical decisions start closed. Rejecting an alert makes the cow healthy again, confirming it does not. This keeps the 91 / 6 / 3 summary equal to the cows list after any decision.
4. **Mock dates follow the viewer's local calendar** (the day picker's calendar), not UTC, so "today" always has today's deviations. Seeded times that must be in the past (weighings, clip start times) are relative to "now", never a fixed UTC hour (a fixed 07:00 UTC is in the future early in the day; a test caught it).
5. **Additive `⚠ PROPOSED` type fields:** `Cow.todayMinutes`, `HealthAlert.reportId`, `FarmVitalsDeviation.reportId`, `AlertDecisionAction` `"reopen"` (the inverse used by Undo), `ReportListItem.params` (localized titles), `AuditLogEntry.userName` / `targetLabel`, `LiveSource.overlayClipId` / `simulated`. `GET /audit-logs` is now paginated and `POST …/decision` replaces `…/status` (the old handler is removed).
6. `packages/config/tsconfig.base.json` `lib` is now `ES2023` (`toSorted`, as §4.8 asks).

Defects closed: D-034, D-054, D-072 (mock side), D-081 (regression test), D-091.

## Phase P5 — Vet workspace pages — 2026-10-12

Commands run (fresh install, npm 12.0.2, headless Chromium 153 — see "Verification environment"):

- `npm run typecheck` → PASS (6/6) · `npm run lint` → PASS (6/6, zero warnings, Tailwind gate OK) · `npm audit` → 0 vulnerabilities
- `npm run test` → PASS: `i18n` 10 + `mocks` 60 + `web` 48 = **118** (were 68). New: i18n-key existence test (700+ literal `t("…")` keys all exist in `en.json`; every dynamic key family checked), CSV export, overlay renderer.
- `npm run verify:css` → PASS · production build contains **no** mock, gallery or devtools code · `/login` JS **222 kB gzip** (budget 250).
- **e2e, three projects, all green: 174 passed, 0 failed** (en 63, ar 47, phone 64; the rest skip by design). axe reports zero violations on every Vet and Farm route (plus detail pages, the open review drawer and the audit tab), English, real Arabic/RTL, and 390 px.

Pages built (`apps/web/src/features/*`, mounted once in `workspaces/herdRoutes.tsx` for both `/vet` and `/farm`): Dashboard, Farms, Farm Detail, Predictions (vitals log), Health Alerts (+ review drawer, optimistic decisions with Undo), Cows (+ profile with four tabs), Devices, Reports (+ detail, audit trail, generate dialog, print / PDF / CSV / share / save), Screen (live / recorded, data-driven overlay, layers, snapshot, correct-detection dialog). The 8 legacy Vet pages are deleted; their `tsconfig` excludes are gone.

Bugs found only by running the app (the reason §12 exists):

| # | Where | Problem | Found by |
|---|---|---|---|
| 1 | `packages/ui` charts (P1) | The screen-reader data table was `class="sr-only"` **on the `<table>`**; a table ignores `width: 1px`, so it widened every page with a chart (Dashboard, Farm Detail) to 531–674 px on a phone | a phone-width overflow check |
| 2 | Reports | The "Report ready" toast appeared 2–3 times (the toast re-renders the page, re-running the effect before `setJob(null)` landed) | e2e (strict-mode locator) |
| 3 | Mock | Seeded weighings at "today 07:00 UTC" were in the future before 07:00 UTC, so a cow's newest timeline entry was wrong | a time-of-day-dependent test |
| 4 | Dashboard / Screen (phone) | Grids with only `lg:grid-cols-*` size their column to content; the player control bar could not wrap → pages 636–674 px wide | overflow check |
| 5 | axe | Recharts' focusable root, Leaflet pins with no name, a tab with no content element, scrollable tables not keyboard-reachable, an `aria-label` on a role-less `div`, 3.25:1 white-on-green badge | axe |
| 6 | e2e suite | The `chromium-ar` project only set the browser locale — the UI stayed English, so the "Arabic" sweep never ran in Arabic. The sweep now loads `?lang=ar` and asserts `dir="rtl"` | reading the spec against §12.3 |

Judgment calls / deviations:

1. **Vitals drawer.** §7.6.1 asks for a 24-hour time-of-day timeline and up to four snapshots; the API has neither. It shows how the day was shared between the six activities (a proportional bar, tooltips, a table with the reference ranges) and links to the cow and its reports. Time-of-day segments and snapshots need a backend field (Section 9).
2. **Dashboard vitals** read all six activities from the API and render the four the owner listed, in the owner's order.
3. **Posture badge `#17802a`**, not S15's `#1fa51f` (white on it is 3.25:1; WCAG AA needs 4.5:1). The other three badge colors are S15's.
4. **Live view in the mock** replays a looping recording with the overlay of the clip named by `LiveSource.overlayClipId`, labelled "Live" + "Simulated". A real live overlay would come from the edge (Section 9).
5. **Search boxes** write to the URL after 300 ms; `ErrorState` appears only after the 5xx retries (two, with back-off), so with `?mockError=` it shows after a few seconds.
6. **Changes to shared UI** (all additive): `DonutChart.hideLegend`, `FarmsMap` pin color by health, `PageHeader.renderLink` (router breadcrumbs), charts set `accessibilityLayer={false}` / `rootTabIndex={-1}` and hide the drawn SVG from assistive tech (the label and data table carry the information), `DataTable`'s scroll area is a focusable labelled region.
7. `vitest`/`lint` unchanged. `PlaceholderPage` no longer appears in the Vet or Farm routes; it remains for Research and Admin until P7.

Known / not verified by eye (be honest about it):

- **No headless Chromium here can decode H.264**, so video *playback* was not exercised. Verified instead: the overlay on the poster / frame 0, the renderer's unit tests, the frame-index maths, and the data (frame 46 matches S15/S16). Please play `V2` and `V1` once in a real browser (Space, arrows, F, M, scrubbing, snapshot, fullscreen).
- **Print preview** (`window.print()`, A4, light tokens) and **real touch / Safari** were not inspected. The report page carries `print:hidden` on its toolbar and `@page { size: A4; margin: 16mm }`.
- The map tiles need internet (CARTO); offline they are grey and the pins still show.
- The Farm workspace uses the same pages in read-only mode and its read-only behaviour is covered by an e2e test, but P6 still needs its own pass.

Defects closed: D-030, D-031, D-032, D-033, D-040, D-041, D-042, D-050, D-051, D-052, D-053, D-060 (Vet Labeling removed; Research rebuild is P7), D-061, D-070, D-071, D-080, D-083, D-090, D-100, D-101, D-117 (print layout in place, preview still to be seen), D-082 (audit empty/error), D-016, D-017 and D-018 on every Vet page.

## Temporary scaffolding tracker (end of P5)

| Item | Where | Cleared by |
|---|---|---|
| 14-file `tsconfig.json` exclude list (Admin 7, Research 7) | `apps/web/tsconfig.json` | one entry per file as it is rewritten (P7); P8 asserts empty |
| `RoleManagement.test.tsx` vitest exclude | `apps/web/vite.config.ts` | P7 |
| `PlaceholderPage` on Research and Admin routes | `apps/web/src/workspaces/{research,admin}/routes.tsx` | P7 |

## Review of the P0–P5 delivery — 2026-10-25

Before building P6 and P7 the whole P0–P5 tree was re-checked against the spec on a clean install (`npm ci`, npm 12.0.2): typecheck, lint, 118 unit tests, `verify:css` and a rebuilt e2e bundle. The baseline matched the P5 report. What the review found and fixed:

| # | Where | Finding | Fix |
|---|---|---|---|
| 1 | dependencies | `npm audit` was no longer clean: four advisories published after the P5 report (`vite` 8.3.0–8.3.2, `vitest` / `@vitest/mocker` ≤ 4.1.11, `follow-redirects` 1.16.0) | `npm audit fix` inside the existing semver ranges; minimums raised to `vite ^8.3.5`, `vitest ^4.1.12` (still the 4.x line, so the jest-dom type augmentation does not break). **0 vulnerabilities** |
| 2 | `AlertsBell` | Linked to `?alert=<id>` while the Alerts page reads `?open=<id>` — clicking a notification never opened the review drawer | Bell now uses `?open=`; covered by an e2e test |
| 3 | `packages/ui` | Hex fallbacks (`#f5a524`, `#00e676`, `#04150c` …) in `ImageViewer`, the annotation editor and the map pins, against §5.1 ("no hex in components") | One fallback table inside `tokens.ts` (used only when `theme.css` is not loaded, e.g. jsdom); components call `readToken(name)` |
| 4 | `Field` | The "(required)" suffix was hard-coded English | `requiredLabel` prop, localized by every caller |
| 5 | `workspaces/herdRoutes` | A detail route (`cows/:cowId`) registered its preloader under the list's key, replacing the list's — hovering "Cows" warmed the profile chunk | Only list routes register a preloader |
| 6 | Farm pages | Only 3 of 8 shared pages showed the "Read-only" badge | One `ReadOnlyBadge` used by all eight (P6) |
| 7 | dependencies | A fifth advisory appeared during the work (`zod` < 4.6.6, memory exhaustion on oversized constrained collections; fixed only in the 4.x line) | `zod ^4.6.7` with `@hookform/resolvers ^5.9.2` (6.x refuses to install next to the optional peers). The forms only validate short strings, so the advisory was not reachable, but the repo is now at **0 vulnerabilities** again. All 175 unit tests and the form flows in e2e pass unchanged |
| 8 | `public/` | `mock-media/` (now ~6 MB with the labeling frames) and `mockServiceWorker.js` are copied into the production `dist` even though no code uses them there | Not changed here — logged for P8/P9 (exclude them from production builds) |

## Phase P6 — Farm workspace — 2026-10-25

The Farm pages were already mounted (P5); this phase made the workspace read-only as a property of the workspace, and proved it.

- `useCapabilities()` is now workspace-aware: under `/farm` every write capability (`reviewAlerts`, `addVetNotes`, `generateReports`, `correctDetections`, `viewAuditTrail`, `manageDevices`) is off **whatever the role**. Reading stays as the role allows.
- `ReadOnlyBadge` + `useReadOnly()` (`features/common`): the header badge on Dashboard, Screen, Alerts, Cows, Cow profile, Predictions, Reports and Report detail.
- New `e2e/farm.spec.ts` (6 tests): the sidebar is exactly Monitor / Herd / Records and `/farm/devices`, `/farm/farms` are "Page not found"; every page says Read-only and none of the seven write controls exists; a pending case opens as evidence with no decision form, a decided one shows its summary; dashboard issues are plain text, not links to Devices; the bell opens the alert it names; an admin opening `/farm/*` sees it read-only too and keeps every action in `/vet/*`.

Judgment call: DEC-03 says the Farm workspace "reuses the Vet pages in read-only mode". §4.5 derives capabilities from the role alone, which would let an admin edit from inside `/farm`. Read-only is treated as the workspace's property (an admin sees exactly what a farm user sees). One place to change if the owner wants otherwise: `FARM_WORKSPACE_LIMITS` in `useCapabilities.ts`.

Defects closed: D-116.

## Phase P7 — Research and Admin workspaces — 2026-10-25

All twelve pages were rewritten on the design system (`QueryState`-style loading / empty / error everywhere, `DataTable`, themed charts, `Field`, i18n AR/EN, Latin digits). The 14 legacy files, the two logins, `PlaceholderPage` and every temporary `tsc` / vitest exclusion are gone.

Research (`workspaces/research/pages`): **Experiments** (tick two → Compare, side-by-side metrics + MAE bars + validation-loss lines; the tick does not open the row), **Experiment detail** (stat cards, loss curve, hyperparameters, confusion matrix whose tint never carries the meaning alone — each cell shows its count, and the tint is capped at 50 % so the text stays ≥ 4.5:1), **Datasets** (3 stat cards, per-row COCO / YOLO / CSV with per-button loading and a download), **Model registry** (named confirmation to promote; promoting to production sends the old production version back to staging), **Analytics** (metric / farm / range builder, chart, summary cards, table; axis padded so a steady series reads as steady), **Labeling Tool** (below).

**BoundingBoxEditor v2** (`@raai/ui/annotation`, pure geometry in `geometry.ts`): move, eight handles, draw on the empty picture, arrow = 1 px / Shift+arrow = 10 px, Esc cancels a drag, clamped to the image, reset to the model's suggestion, left-to-right inside an Arabic page. **Labeling Tool**: 24 real frames cut from V1/V2 (no placeholder image), model box + weight / posture / BCS / disease pre-filled with "Suggested" → "Edited" chips, `Task N of 24` + progress bar, Space approve / R reject / S skip / 1–9 disease class / ←→ previous-next, weight validated 50–1,200 kg, sticky action bar on a phone, focus returns to the picture after each decision.

Admin (`workspaces/admin/pages`): **Users** (search shows typed text, names the query when nothing matches; create dialog with validation and duplicate-email error; manage farm access; deactivate with a named confirmation, optimistic update and Undo; never offered on yourself), **Edge devices** (register → the API key is shown once with a warning and Copy; revoke is a named destructive confirmation), **Camera config** (one form per camera, Save only when something changed, RTSP address validated, farm named under the title because two farms reuse a camera name), **System logs** (level toggles with counts, Refresh, "Open Grafana" with `rel="noreferrer noopener"`), **Role management** (read-only matrix, each cell Check / X / chip with an accessible name), **Audit trail** (`/admin/audit`, the Reports component at full scope).

Mock backend (`packages/mocks`, 60 → 79 tests): 24 labeling tasks with approximate boxes; 8 improving weight experiments with falling loss curves and confusion matrices whose rows add up; deterministic analytics (average weight comes from the same cows the Dashboard counts and matches `dashboard-stats`); user activate / deactivate (the old handler deleted the user), inactive users cannot sign in, an admin cannot deactivate themselves; camera-config validation; an audit entry for every admin write; `?mockError=research|labeling|admin`.

Changes to shared UI (additive): `LineTrendChart.yDomain`, `SegmentedControl` wraps instead of clipping, `DropdownMenu` is non-modal (see bug 3), `formatDecimal` / `f.decimal` (fixed decimals, Latin digits).

Bugs found only by running the app:

| # | Where | Problem | Found by |
|---|---|---|---|
| 1 | Labeling Tool | The Posture control ("Unknown") was clipped in the form column | a screenshot |
| 2 | System logs | Message column drifted line to line (badge column had no fixed width) | a screenshot |
| 3 | Menus | axe reported the focusable controls behind an open row-actions menu as hidden-but-focusable (Radix menus are modal by default; an APG menu is not) | axe with the menu open |
| 4 | Analytics | A near-flat series (541.3–542.0 kg) was auto-scaled into what looked like a cliff | a screenshot |
| 5 | Camera config | Two farms reuse the camera name "Barn 1 – Feed lane", so two forms looked identical | an e2e strict-mode locator |
| 6 | e2e | My own helper put the drag start on the box's top-left corner (so every "move" was a resize) | logging the box at each step |

Defects closed: D-026, D-060 (Research rebuild), D-062, D-110 (verified in context), D-111, D-112, D-113.

Judgment calls / deviations:

1. **Experiment data are all weight-estimation runs** (MAE in kg, confusion matrix over three weight bands), so Compare is meaningful; classifier models have no benchmark MAE in the registry (shown as "—").
2. **Disease label is a radio list**, not a `<select>`, so each class can carry its `Kbd` hint (1–8). The key order is the legacy `DISEASE_CLASSES` order, now in `workspaces/research/diseaseClasses.ts`.
3. **←/→ previous / next task** act only when focus is not in the picture or a control (the picture owns the arrows for nudging); two icon buttons offer the same thing.
4. **Manage farm access** is offered only for vets and farm users — admins and researchers see every farm by role.
5. Reports tab **Audit trail** and the Admin page share one component; only the Admin page is unscoped by farm.
6. New proposals, all marked `⚠ PROPOSED`: `User.isActive`, `LabelingBox`/`LabelingSubmission`, `ExperimentDetail.classLabels`, `AnalyticsQuery`/`AnalyticsResult`, `POST …/labeling-task/{id}/reject`, `POST …/admin/users/{id}/activate`, `GET|PUT …/admin/users/{id}/farm-access`, `POST …/research/analytics/query`.
7. `README.md` still describes three apps; it is rewritten in P8 with the architecture doc.

### Verification (end of P7, clean `npm ci` tree, npm 12.0.2)

| Check | Result |
|---|---|
| `npm run typecheck` | 6/6 workspaces, 0 errors |
| `npm run lint` | 6/6, 0 warnings; Tailwind-syntax gate `OK` |
| `npm run test` | **175** unit tests: i18n 11 · mocks **79** (was 60) · web **85** (was 48) |
| `npm run verify:css` | passed |
| `npm audit` | **0 vulnerabilities** |
| Playwright e2e (`chromium-en`, `chromium-ar`, `mobile-en`) | **259 passed, 0 failed** (en 108 · ar 61 · phone 90; the rest are skips by design: English flows are not repeated in Arabic or on a phone) |
| axe | 0 violations on every Research / Admin / Farm route in EN, AR (RTL) and 390 px, **and** with the create-user dialog, farm-access dialog, row-actions menu, register-device dialog, one-time key, revoke confirmation, model-promotion dialog, experiment comparison, camera-config error and edited labeling form open |
| Production bundle | `/login` entry JS **234 kB gzip** (budget 250; was 222 at P5 — the new api-client modules and the form libraries); no MSW, gallery or devtools in `dist/assets` |

How the e2e was run here: the official Playwright browser download is not reachable in the sandbox, so a side config (not committed) runs the project's own `playwright.config.ts` on the Chromium from `@sparticuz/chromium`, one worker, with a 15 s assertion timeout; the phone project keeps the iPhone 14 viewport and user agent but runs on Chromium, not WebKit. No test was weakened to pass: two failures in the first full run were a race in my own helper (measuring the picture before the editor knew its size) and a phone-only test scope; both were fixed in the tests. Beyond the above, one real bug (a scrolling matrix not reachable by keyboard on a phone) was fixed in the product: new `ScrollRegion`.

### Not checked by a human — please look yourself

1. **Drag feel with a real mouse and a finger** on the Labeling Tool (the e2e drives it with synthetic mouse events; touch dragging was not exercised).
2. **Safari / WebKit** (the phone project ran on Chromium).
3. **Print preview** and **video playback** from P5 are still unchecked.
4. The Arabic wording of the new strings was written by me, not reviewed by a native proofreader.
5. "Open Grafana" points at `VITE_GRAFANA_URL` (default `https://grafana.raai.app/d/raai-fleet`, a placeholder).

### Follow-ups for later phases

- P8: README and `RAAI_FRONTEND_WEB_ARCHITECTURE.md` for the one-app structure; exclude `public/mock-media` and `mockServiceWorker.js` from production builds; assert the temporary-scaffolding tracker is empty (it now is: no `tsc` or vitest exclusions remain).
- P9: CI (`ci-web.yml` / `cd-web-deploy.yml`) for the single app.
- Backend asks added by P7 (all `⚠ PROPOSED`, see item 6 above).

## Temporary scaffolding tracker (end of P7)

Empty. The `tsc` exclusion list, the vitest exclusion for the legacy `RoleManagement` test, the 23 legacy pages, the two legacy logins and `PlaceholderPage` are all gone. `grep -rn "TEMPORARY\|PlaceholderPage" apps packages` finds nothing.

## Phase P8 — Full verification and hardening pass — 2026-11-03

Commands run (clean `npm ci` tree, npm 12.0.2, Node 22) on the final code:

- `npm run typecheck`  → PASS (6/6 workspaces, 0 errors)
- `npm run lint`       → PASS (6/6, 0 warnings; Tailwind-syntax gate `OK`)
- `npm run test`       → PASS (**175**: i18n 11 · mocks 79 · web 85)
- `npm run verify:css` → PASS
- `npm run verify:prod` → PASS (new): `/login` first load **199.5 kB gzip** (17 scripts; budget 250; headroom 50.5 kB), output folder 135 files / **2.0 MB**
- `npm audit` → 0 critical, 0 high; **16 moderate**, all in the ESLint 8 toolchain (see judgment call 1)
- Playwright, default projects (`chromium-en`, `chromium-ar`, `mobile-en`; run as 20 shards) → **259 passed, 0 failed** (the rest are skips by design)
- Playwright, new P8 projects on the final build → **46 passed, 0 failed**:
  1440×900 ×8 · 1024×768 ×8 (axe) · 820×1180 ×8 (axe) · `?mockError` ×7 · shell/reduced-motion/RTL ×11 · Arabic at 390×844 ×4 (axe)

What was checked, beyond the P7 gate:

| Axis (spec §12.3) | How |
|---|---|
| Role × route × language × viewport | `e2e/p8-matrix.spec.ts`: every route of every role at 1440×900, 1024×768, 820×1180 in English **and** Arabic, plus Arabic at 390×844. Each page must have a title, no sideways page overflow and (below 1440) zero axe violations. The default projects now use the spec's own viewports (1440×900 and 390×844; Playwright's presets were 1280×720 and 390×664). |
| Network | `?mockError=` for devices, cameras, vitals, reports, animals, clips: an error state, never an empty state, axe-clean. `overlay` keeps the video playable and says the overlay is missing. (alerts, audit, research, labeling and admin were already covered.) |
| Motion | With `prefers-reduced-motion: reduce`, a scan of **every element in the DOM** finds no CSS animation or transition longer than 1 ms on the dashboard, cows, alerts, an open review drawer and a collapsed sidebar. A control test with motion allowed proves the page transition does animate (so the scan is not vacuous). |
| RTL | Static: no physical Tailwind direction class (`pl-`, `mr-`, `left-`, `text-right`, …) anywhere in `apps/web/src` or `packages/ui/src`. Runtime: charts and the video player stay LTR; every `rtl:-scale-x-100` icon is mirrored in Arabic and none in English; in Arabic the content sits left of the sidebar; Labeling Tool arrow keys (see below). |
| Production hygiene | `scripts/verify-prod-bundle.mjs` (`npm run verify:prod`) fails on: the MSW worker or `mock-media/` in the output, mock/dev code markers (MSW, fixtures, demo password, React Query devtools, the `/__ui` gallery), source maps, any chunk above 500 kB, and a `/login` first load above 250 kB gzip. Proven both ways: it **fails** on the `--mode e2e` build and **passes** on a real build. |

Defects closed: D-011 (reduced motion verified across the DOM) and D-118 (skip link, landmarks, live regions — the shell axe tests stay green in EN, AR, 1024, 820 and 390 px) are now closed in full; no residual defect from §10 remains open.

Real problems found and fixed in this phase:

| # | Where | Problem | How it was found |
|---|---|---|---|
| 1 | Production build | `public/mockServiceWorker.js` and `public/mock-media/` (~6.6 MB) were copied into every build although nothing in a real build uses them (8.8 MB → 2.0 MB). Vite copies all of `public/` unconditionally, so `vite.config.ts` now deletes them after the copy unless the build is the dev server or `--mode e2e`. | Listing `dist` of a real build |
| 2 | `/login` budget | The first load was **244.7 kB** gzip (the P7 report said 234; that figure used a different method) with 5 kB of headroom. SignalR (~16 kB) and the whole signed-in shell (Radix menus, tooltips, popper — ~20 kB) were in the entry bundle. Both load on demand now → **199.5 kB**. The login page fetches the shell chunk while the person types. | Attributing gzip bytes per package from source maps |
| 3 | Labeling Tool, Arabic | `→` meant "next task" in both languages although in Arabic the next button is on the left. Arrow keys now follow what is on screen, like `SegmentedControl`. | RTL review of keyboard handlers |
| 4 | **A regression introduced in this phase, caught by the existing a11y test** | After making the shell lazy, signing in committed a loading skeleton for one tick (`React.lazy` suspends even when the chunk is already in memory), so a Tab pressed right after sign-in missed "Skip to content" — the bug `flushSync` in the login page was written to prevent. The shell is now rendered directly once its chunk has been preloaded; `React.lazy` remains only for a deep link into a signed-in session. | `a11y: application shell @shell` failed on desktop |
| 5 | Dependencies | New advisories after the P7 report: `follow-redirects` (high) and `seroval`. Fixed with `npm audit fix`, lockfile only. | `npm audit` |
| 6 | Docs | `README.md`, `packages/mocks/README.md`, `RAAI_FRONTEND_WEB_ARCHITECTURE.md` and `RAAI_PROJECT_REPORT.md` still described three apps. Rewritten for the single app. **§16 of the architecture doc is byte-identical to before.** | Review |

Deviations from the spec, and judgment calls:

1. **ESLint 8 was not upgraded.** The 16 moderate advisories are `minimatch` / `glob` / `rimraf` inside ESLint 8's own tree. I checked the alternatives: ESLint 9 still depends on `minimatch ^3`, ESLint 10 on `minimatch ^10`, and the advisory covers everything below 11.0.1, so no ESLint release clears it; migrating every package to flat config would have bought nothing. They are development tools that never reach a bundle (`verify:prod` proves it). Revisit when ESLint ships a fixed dependency.
2. **`FARM_WORKSPACE_LIMITS`** (an admin is read-only under `/farm`) and the **mock login `wrong` → 401** are unchanged from P6 and P3 and still await the owner's decision.
3. **A `p8-matrix` and a `p8-ar-mobile` Playwright project** run only `e2e/p8-matrix.spec.ts`; the three default projects ignore it. This keeps the spec's matrix automated without tripling the default run. The spec suggested adding `chromium-ar-mobile`; the project is named `p8-ar-mobile` because it is tied to that file.
4. The Arabic ← / → rule is my reading of §4.6 ("mirror directional icons") applied to keyboard keys; the spec's §6.10 lists the keys without direction.
5. The sandbox side config `playwright.sandbox.config.ts` (gitignored) runs the project's own config on a Chromium binary that is on disk, one worker, 15 s assertion timeout, because the official Playwright download is not reachable here. The phone projects ran on Chromium with the iPhone 14 user agent, not WebKit. No test was weakened to pass: two failures in new tests were my own mistakes (a guessed Arabic navigation label, and focus returning to the picture between key presses, which is by design).

Follow-ups for a later phase:

- **P9:** `cd-web-deploy.yml` still builds `@raai/vet-dashboard`, `@raai/research-portal` and `@raai/admin-panel`, which no longer exist, so it fails today. `ci-web.yml` does not yet run `verify:css`, `verify:prod` or Playwright; add them and upload the Playwright report.
- **Not checked by a human — please look yourself:** video playback and print preview (P5); drag feel with a real mouse and a finger on the Labeling Tool; Safari/WebKit; the Arabic wording of the new strings (written by me, not proofread); "Open Grafana" still points at the placeholder `VITE_GRAFANA_URL`.

## Temporary scaffolding tracker (end of P8)

Empty. `grep -rn "TEMPORARY\|PlaceholderPage" apps packages` finds nothing.

## Phase P9 — CI/CD and repository hygiene — 2026-11-03

Commands run in a **fresh `git clone` of the committed repository** (Node v22.22.2, npm 12.0.2, `CI=true`), in the order `ci-web.yml` runs them:

- install the npm pinned in `package.json` (`npm install -g "$(node -p "require('./package.json').packageManager")"`) → npm 12.0.2
- `npm ci` (with the new `engine-strict`) → PASS, 491 packages; `git status` clean afterwards, so the `msw` install-script approval (`allowScripts`) survives and `public/mockServiceWorker.js` is untouched
- `npm run typecheck` → PASS (6/6) · `npm run lint` → PASS (6/6, Tailwind guard `OK`) · `npm run test` → PASS (**175**)
- `npm run verify:css` → PASS · `npm run verify:prod` → PASS (`/login` 199.5 kB gzip, 2.0 MB)
- e2e step: `npm run build:e2e -w @raai/web` → PASS; the official `playwright.config.ts` loads under `CI=true` (5 projects, 500 tests listed); the smoke spec in real CI mode (html + github reporters) → **16 passed**, and the HTML report is written to `apps/web/playwright-report/`, the path the workflow uploads
- `actionlint 1.7.7` on both workflows → **0 findings**
- Node 20 check: Node v20.20.2 with npm 12 and the new `.npmrc` → `EBADENGINE … Required: ^22.22.2 || ^24.15.0 || >=26.0.0, Actual: v20.20.2`, i.e. a clear failure at install

**What this phase could not prove, stated plainly:**

1. The exit criterion "CI is green on the PR" needs GitHub. Nothing here ran on a GitHub runner; the workflows were linted and their steps were executed by hand in a clean clone.
2. "Fresh clone, `npm ci`, `npm run verify` with no manual steps" is not demonstrated as one run. The browser needs a one-time `npx playwright install chromium`, and the e2e step was exercised as the full matrix in P8 (259 + 46 tests, same specs) plus a CI-mode smoke here, not as a single 60-minute `npm run verify`.
3. The deploy steps of `cd-web-deploy.yml` have never run against a real AWS account (see judgment call 3).

Findings and fixes:

| # | Where | Problem | Fix |
|---|---|---|---|
| 1 | `.nvmrc`, `engines`, both workflows, README | **Every CI run would have failed at `npm ci`.** `package.json` pins `npm@12.0.2`, which supports only Node `^22.22.2 \|\| ^24.15.0 \|\| >=26`, yet everything said Node 20, where the bundled npm 10 crashes on this tree (P0 notes). Unnoticed until now because nothing ever ran on a runner. | `.nvmrc` → 22; `engines.node` → npm 12's own range; new `.npmrc` with `engine-strict=true`; workflows install the pinned npm explicitly; README states it |
| 2 | `cd-web-deploy.yml` | Three jobs built `@raai/vet-dashboard`, `@raai/research-portal` and `@raai/admin-panel`, which were deleted in P0, and the "deploy" step was an `echo "TODO"` that would have reported success. | One job for `apps/web`: build, `verify-prod-bundle`, artifact; real publish steps gated on `WEB_DEPLOY_S3_BUCKET`; an explicit "NOT deployed" notice when unset |
| 3 | `ci-web.yml` | Ran only lint, typecheck, tests and the build: no CSS check, no production-bundle check, no browser tests; `paths` ignored `scripts/`, the lockfile and the toolchain pins. | One job, the steps of `npm run verify` in order, Playwright report uploaded (traces and videos too on failure), paths extended, `permissions: contents: read`, `timeout-minutes`, `workflow_dispatch` |
| 4 | `playwright.config.ts` | The two phone projects used the iPhone 14 descriptor, whose default browser is **WebKit**, while the spec's CI installs only Chromium: they would have failed on a runner. (Everything so far had been run on Chromium through a sandbox wrapper, so it never showed.) | Phone projects emulate the iPhone 14 on Chromium; `PW_WEBKIT=1` opts into the Safari engine |
| 5 | root `package.json` | `npm run e2e` worked only if `verify:css` had built the e2e bundle earlier. | `e2e` builds the e2e bundle first |
| 6 | commit history | Final pass against §13, see below. | Only the one undelivered offender fixed |

**Commit-history pass (spec §13) over the 35 commits between the baseline and the start of P9:** 10 are clean. **25 are not**, in two groups (no commit has both problems):

- **Subject longer than 72 characters (the hard limit): 18 commits**, from 74 to 91 characters. Seven of them are my own P8 commits (`fix(apps/web): render the preloaded shell directly so focus after sign-in is not lost` is 85); the rest come from P1–P7.
- **Scope that is not a path (spec: "the full path is the scope, not a short nickname"): 7 commits** — `feat(ui)`, `feat(app)`, `feat(shell)` and four `chore(deps)` (one of them from P8). A dependency bump should be `chore:` without a scope or scoped by the workspace it touches.
- No banned attribution text, no missing `BREAKING CHANGE` footer on the P0 `!` commit, no trailing periods, no uppercase subjects. (An "imperative mood" heuristic flagged `bring`; that is a false positive.)

I did **not** rewrite these. The history has already been delivered in four zips, and rewording changes every later hash, which breaks anyone who has pushed or branched from them. The four P9 commits are clean (one 74-character subject was shortened before delivery). If you want the old 25 fixed, it is a message-only rewrite whose trees can be proven identical; say so and I will do it.

Deviations from the spec, and judgment calls:

1. **Node 22, not 20, and `engine-strict`.** Forced by finding 1; the spec's own tooling pin (`packageManager`) leaves no alternative.
2. **One browser in CI (Chromium), as the spec's `playwright install --with-deps chromium` implies.** Real WebKit has never been run against this suite; consider it unverified, not passing.
3. **The deploy is a gated S3 + CloudFront publish, not a vendor-neutral stub, and it is untested.** The spec says only "builds and deploys `apps/web/dist`", and the docs say "CloudFront / Vercel" without a decision. I chose to build and verify unconditionally and publish only when `WEB_DEPLOY_S3_BUCKET` is set, rather than keep the old `echo "TODO"` (which reported success without deploying) or invent credentials. Switching to Vercel means replacing the last four steps.
4. `cd-web-deploy.yml` re-runs only the bundle check, not the full gate, and does not wait for `ci-web`; it relies on `main` being protected by `ci-web` as a required check, which is a repository setting I cannot make.
5. Action versions are pinned to major tags (`@v4`), not commit SHAs.
6. **`npm run format:check` is not in CI**: 38 files fail Prettier today (including READMEs). That predates this phase; formatting everything would produce a large, unrelated diff, so it is left for you to decide.
7. `ci-web.yml` runs the five Playwright projects with the config's CI settings (2 workers, one retry). Expect roughly 25 to 40 minutes on a GitHub runner; `timeout-minutes` is 45. Unmeasured: I could only run on one CPU.

Defects closed: D-115 (one deploy job for the single app).

Follow-ups (outside the frontend repo or needing a decision):

- Make `ci-web` a required status check on `main` (repository setting).
- Choose the hosting target, create the repository variables listed at the top of `cd-web-deploy.yml`, and run the deploy once for real.
- Decide whether to rewrite the 25 commit messages, and whether to add `format:check` to CI after a one-off `npm run format`.

## Post-P9 review against the overhaul spec — 2026-11-11

Read the spec end to end and checked the delivered tree against it: the do-not-do list (§12.1), the token file (§5.1), the Arabic glossary and alert-reason templates (Appendix A), the shell, routing and capabilities (§4), and the page specs (§7). The raai-ui-overhaul-package zip itself was not available for this review; the spec file was used.

Commands run (final tree):
- `npm ci` (npm 12.0.2, Node 22) → clean
- `npm run typecheck` → PASS (6/6)
- `npm run lint` → PASS (6/6, Tailwind-syntax guard OK)
- `npm run test` → PASS (180 tests: i18n 11, mocks 79, web 90; was 175)
- `npm run verify:css` → PASS
- `npm run verify:prod` → PASS (`/login` first load 200.2 kB gzip, budget 250)
- Playwright, every project, against a bundle built from this exact tree → **0 failures**: `chromium-en` (smoke 8, farm 7, herd 17, research-admin 31, a11y 45), `chromium-ar` (smoke 8, herd 1, research-admin 13, a11y 39), `mobile-en` (smoke 8, farm 6, herd 18, research-admin 13, a11y 45), `p8-matrix` (42), `p8-ar-mobile` (4). Run in resumable chunks because one sandbox command is limited to 300 s; the Chromium came from `@sparticuz/chromium`, as in earlier phases.

Findings and fixes:

| # | Where | Problem | Fix |
|---|---|---|---|
| 1 | `ForgotPasswordPage`, `packages/api-client` | The page only set `sent = true`; it never called `POST /auth/forgot-password` (spec §4.7), and no typed `forgotPassword()` existed although the mock handler and its test did. | Added `forgotPassword()`; the page calls it and shows the network-error banner on failure. 3 new tests. |
| 2 | the four `nav.ts` files | Sidebar icons did not follow the fixed mapping in §5.5 (8 differences). Not recorded as a deviation anywhere. | Screen `Video`, Health alerts `TriangleAlert`, Cows `Tag`, Devices `Cctv`, Models `Boxes`, Analytics `TrendingUp`, Labeling `ScanEye`, System logs `ClipboardList`. |
| 3 | `Toast` | Toast container was not `print:hidden` (§4.3). | Added. |
| 4 | `App.tsx` | Query devtools toggle was not `bottom-left` (D-012). | Added `buttonPosition`. |
| 5 | `herdRoutes.tsx`, `ExperimentDetail` | The Suspense fallback of every lazy page had an English screen-reader label even in Arabic (D-016). | `PageFallback` uses the UI language. |
| 6 | `Timeline` | Used `toLocaleString()` (D-018, §4.6 says Latin digits through one formatter). | Latin-digit `Intl` default, overridable `formatTimestamp`, real `<time dateTime>`. |
| 7 | `RoleManagement` | The only page that did not set the document title (§4.3). | `useDocumentTitle`, with a test. |
| 8 | `exportCsv` | Free text starting with `=`, `+`, `-` or `@` (a vet's diagnosis or note) would be read as a formula by Excel. Not in the spec; hardening. | Such text cells get a leading apostrophe; real numbers are left alone. Test added. |

Checked and left as is:
- `tokens.ts` keeps a table of token fallbacks (needed where there is no CSS, such as jsdom). It matches `theme.css`; §5.1 says not to duplicate hex values in TypeScript, so this is a small judgment call.
- `QueryState`'s stale-data banner is a second `role="status"` region when a refetch fails with data on screen; allowed by §6.2.
- Ten `api-client` functions have no caller (`createFarm`, `getAnimalHistory`, `getDeviceTelemetry`, `getFarm`, `getPredictionImageUrl`, `getPredictions`, `getReports`, `postAssessment`, `postLabelingTask`, `updateFarm`). They are the original doc 01 endpoints; nothing in the overhaul pages needs them.
- `npm audit` reports moderate advisories only (no high or critical); not investigated further here.

Not done here: the human checks (video playback, print preview, touch, Safari, Arabic copy review) and a real `ci-web` run on GitHub.

## Temporary scaffolding tracker (end of P9)

Empty.
