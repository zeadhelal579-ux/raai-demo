import {
  Boxes,
  Database,
  FlaskConical,
  ScanEye,
  TrendingUp,
} from "lucide-react";
import type { NavGroup } from "../vet/nav";

export const researchNavGroups: NavGroup[] = [
  {
    items: [
      { path: "experiments", labelKey: "nav.experiments", icon: FlaskConical },
      { path: "datasets", labelKey: "nav.datasets", icon: Database },
      { path: "models", labelKey: "nav.modelRegistry", icon: Boxes },
      { path: "analytics", labelKey: "nav.analytics", icon: TrendingUp },
      { path: "labeling", labelKey: "nav.labelingTool", icon: ScanEye },
    ],
  },
];
