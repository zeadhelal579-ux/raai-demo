import {
  Activity,
  Cctv,
  FileText,
  LayoutDashboard,
  type LucideIcon,
  MapPin,
  Tag,
  TriangleAlert,
  Video,
} from "lucide-react";

export interface NavItem {
  /** Relative to the workspace base path, e.g. "dashboard" -> /vet/dashboard. */
  path: string;
  labelKey: string;
  icon: LucideIcon;
  /** Sidebar badge: pending-review count (Health alerts) or open-issue count (Devices). */
  badge?: "alerts" | "deviceIssues";
}

export interface NavGroup {
  /** Omitted = flat list with no group caption (Research, Admin). */
  labelKey?: string;
  items: NavItem[];
}

export const vetNavGroups: NavGroup[] = [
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
  {
    labelKey: "nav.groupFarmSetup",
    items: [
      { path: "farms", labelKey: "nav.farms", icon: MapPin },
      {
        path: "devices",
        labelKey: "nav.devices",
        icon: Cctv,
        badge: "deviceIssues",
      },
    ],
  },
];
