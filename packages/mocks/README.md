# @raai/mocks

A mock Cloud API for local development, built with [MSW](https://mswjs.io/).
It intercepts every request the web app (`apps/web`) makes through
`@raai/api-client` and answers with realistic, internally-consistent fake
data -- so you can run the app and click through every page with **zero**
real backend running.

This matters right now because several endpoints the frontend calls do not
exist on any real server yet (architecture doc section 16 has the full list
-- Research Portal's Model Registry/Experiments/Analytics, most of the Admin
Panel, Health Alerts, Audit Log). The mock implements the frontend's own
assumed shape for those too, clearly marked "PROPOSED" in `handlers.ts`,
matching the same warnings already in `packages/api-client`.

## How it is wired in

`apps/web/.env.development` sets `VITE_ENABLE_MOCKS=true` (the default). `vite.config.ts` turns that
into the compile-time constant `__MOCKS__`, and `main.tsx` starts the worker before the first render:

```ts
if (!__MOCKS__) return;
const { worker } = await import("@raai/mocks/browser");
await worker.start({ onUnhandledRequest: "bypass", quiet: true });
```

`__MOCKS__` is the literal `false` in a real production build, so this import and all of `@raai/mocks`
are removed from the bundle. The mock-only files in `apps/web/public/` (`mockServiceWorker.js` and
`mock-media/`) are removed from the output too, and `npm run verify:prod` fails if any of it remains.

Nothing in `packages/api-client` or any page component changes -- MSW
intercepts at the network layer, so the app genuinely cannot tell the
difference between this and a real backend.

## Switching to a real backend later

Set `VITE_ENABLE_MOCKS=false` and point `VITE_CLOUD_API_URL` at the real
Cloud API, either in `apps/web/.env.development.local` (gitignored, for your own
machine) or `.env.production` (for a real deployed build). See
`apps/web/.env.cloud` for a template.

## Logging in

The login page offers `admin@raai.app` and `farmer@raai.app` for the public demo.
The mock recognizes exact seeded account emails and accepts any nonempty fixture
password except `wrong`. Disabled accounts and unknown emails return 401. Demo
credentials and session tokens are browser fixtures. Production builds use the
Cloud API and exclude the mock login code.

## What is mocked

Every endpoint `@raai/api-client` calls — see `src/handlers.ts` (all patterns start with `*` so they match in
the browser and in Node). `src/fixtures.ts` generates, from a seeded PRNG so the data is identical on every
run:

- 3 cattle farms with 100 / 90 / 80 cows, 60 days of daily activity per cow (minutes always sum to 1440),
  and the health split of Farm A (91 healthy, 6 suspected, 3 sick);
- 9 pending health alerts with reasons and 14 decided ones, 40 Arabic reports, cameras (one offline) and
  servers, recorded clips backed by the sample videos, and a per-frame detection overlay generated from
  `src/overlay-seed.json`;
- 24 labeling tasks, experiments, datasets, model versions, users for all four roles, camera configs,
  system logs and an audit trail.

Mutations (login, alert decisions, saved reports, user changes, promotions, ...) persist in memory for the
session; reload to reset to the seed data.

**Failure injection.** In the browser, `?mockError=<resource>` makes that resource return HTTP 500
(`alerts`, `devices`, `cameras`, `vitals`, `reports`, `audit`, `clips`, `overlay`, `animals`, `research`,
`labeling`, `admin`). It is remembered for the tab; `?mockError=none` clears it. Every handler also waits
about 200 ms in the browser (none under Vitest) so loading states are visible.

## Verifying the handlers work

`src/handlers.test.ts` runs the same handlers through MSW's Node
interceptor (`msw/node`) with real `axios` calls -- this is how the handler
logic itself is verified in this environment, since no headless browser is
available here to drive the actual browser worker end to end. Run with:

```bash
npm run test -w @raai/mocks
```
