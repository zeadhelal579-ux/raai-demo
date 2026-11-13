import type { DemoRole } from "./helpers";

/** Every route a role can open (spec §4.2), shared by the axe sweep and the P8 matrix. */
export const ROUTES: Record<DemoRole, string[]> = {
  vet: [
    "/vet/dashboard",
    "/vet/screen",
    "/vet/alerts",
    "/vet/cows",
    "/vet/cows/cow-1-1014",
    "/vet/predictions",
    "/vet/reports",
    "/vet/reports/rep-1-001",
    "/vet/reports?tab=audit",
    "/vet/alerts?open=alert-1-001",
    "/vet/farms",
    "/vet/farms/farm-1",
    "/vet/devices",
  ],
  farm: [
    "/farm/dashboard",
    "/farm/screen",
    "/farm/alerts",
    "/farm/cows",
    "/farm/cows/cow-1-1014",
    "/farm/predictions",
    "/farm/reports",
    "/farm/reports/rep-1-001",
  ],
  research: [
    "/research/experiments",
    "/research/experiments/exp-8",
    "/research/datasets",
    "/research/models",
    "/research/analytics",
    "/research/labeling",
  ],
  admin: [
    "/admin/users",
    "/admin/devices",
    "/admin/cameras",
    "/admin/logs",
    "/admin/roles",
    "/admin/audit",
  ],
};
