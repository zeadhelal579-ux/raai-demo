import {
  Activity,
  FileText,
  LayoutDashboard,
  Tag,
  TriangleAlert,
  Video,
} from "lucide-react";
import type { NavGroup } from "../vet/nav";

/**
 * Farm is read-only and has no Farms/Devices settings pages (route table,
 * spec §4.2) — same Monitor/Herd/Records pages as Vet, same page
 * COMPONENTS even (spec §7.9: "There is no copy of any page for Farm"),
 * just no Farm-setup group here.
 */
export const farmNavGroups: NavGroup[] = [
  {
    labelKey: "nav.groupMonitor",
    items: [
      { path: "dashboard", labelKey: "nav.dashboard", icon: LayoutDashboard },
      { path: "screen", labelKey: "nav.screen", icon: Video },
      {
        path: "alerts",
        labelKey: "nav.healthAlerts",
        icon: TriangleAlert,
        badge: "alerts",
      },
    ],
  },
  {
    labelKey: "nav.groupHerd",
    items: [
      { path: "cows", labelKey: "nav.cows", icon: Tag },
      { path: "predictions", labelKey: "nav.predictions", icon: Activity },
    ],
  },
  {
    labelKey: "nav.groupRecords",
    items: [{ path: "reports", labelKey: "nav.reports", icon: FileText }],
  },
];
