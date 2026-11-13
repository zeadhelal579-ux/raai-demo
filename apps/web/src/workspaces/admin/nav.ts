import {
  Camera,
  ClipboardList,
  History,
  Server,
  ShieldCheck,
  Users,
} from "lucide-react";
import type { NavGroup } from "../vet/nav";

export const adminNavGroups: NavGroup[] = [
  {
    items: [
      { path: "users", labelKey: "nav.users", icon: Users },
      { path: "devices", labelKey: "nav.edgeDevices", icon: Server },
      { path: "cameras", labelKey: "nav.cameraConfig", icon: Camera },
      { path: "logs", labelKey: "nav.systemLogs", icon: ClipboardList },
      { path: "roles", labelKey: "nav.roleManagement", icon: ShieldCheck },
      { path: "audit", labelKey: "nav.auditTrail", icon: History },
    ],
  },
];
