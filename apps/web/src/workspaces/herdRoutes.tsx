import { Suspense } from "react";
import { Navigate, type RouteObject } from "react-router-dom";
import { lazyWithPreload } from "../app/routes/lazyWithPreload";
import { PageFallback } from "../app/routes/PageFallback";
import { registerPreload } from "../app/routes/preload";

/**
 * The herd pages exist once and are mounted under both /vet and /farm
 * (spec §7.9): there is no copy of any page for Farm. The Farm workspace gets
 * the same components in read-only mode through `useCapabilities()`.
 */
const DashboardPage = lazyWithPreload(
  () => import("../features/dashboard/DashboardPage"),
);
const CowsPage = lazyWithPreload(() => import("../features/cows/CowsPage"));
const CowProfilePage = lazyWithPreload(
  () => import("../features/cows/CowProfilePage"),
);
const ReportsPage = lazyWithPreload(
  () => import("../features/reports/ReportsPage"),
);
const ReportDetailPage = lazyWithPreload(
  () => import("../features/reports/ReportDetailPage"),
);
const ScreenPage = lazyWithPreload(
  () => import("../features/screen/ScreenPage"),
);
const AlertsPage = lazyWithPreload(
  () => import("../features/alerts/AlertsPage"),
);
const PredictionsPage = lazyWithPreload(
  () => import("../features/vitals/PredictionsPage"),
);

export function lazyPage(
  base: string,
  path: string,
  Lazy: ReturnType<typeof lazyWithPreload>,
): RouteObject {
  // Only list routes are warmed from the sidebar. A detail route such as
  // "cows/:cowId" shares its list's prefix, so registering it too would
  // replace the list's preloader with the detail page's (a P5 slip: hovering
  // "Cows" warmed the profile chunk instead of the list).
  if (!path.includes("/")) registerPreload(`${base}/${path}`, Lazy.preload);
  return {
    path,
    element: (
      <Suspense fallback={<PageFallback />}>
        <Lazy />
      </Suspense>
    ),
  };
}

export function herdRoutes(base: "/vet" | "/farm"): RouteObject[] {
  return [
    { index: true, element: <Navigate to="dashboard" replace /> },
    lazyPage(base, "dashboard", DashboardPage),
    lazyPage(base, "screen", ScreenPage),
    lazyPage(base, "alerts", AlertsPage),
    lazyPage(base, "cows", CowsPage),
    lazyPage(base, "cows/:cowId", CowProfilePage),
    lazyPage(base, "predictions", PredictionsPage),
    lazyPage(base, "reports", ReportsPage),
    lazyPage(base, "reports/:reportId", ReportDetailPage),
  ];
}
