import { lazy } from "react";

/**
 * Recharts is the heaviest dependency in the app, so pages that draw a chart
 * import it through these lazy wrappers and the library only loads with them
 * (spec §4.8 rule 2). Always render inside a <Suspense> with a skeleton.
 */
export const DonutChart = lazy(() =>
  import("@raai/ui/charts").then((m) => ({ default: m.DonutChart })),
);
export const LineTrendChart = lazy(() =>
  import("@raai/ui/charts").then((m) => ({ default: m.LineTrendChart })),
);
export const BarDistributionChart = lazy(() =>
  import("@raai/ui/charts").then((m) => ({ default: m.BarDistributionChart })),
);
