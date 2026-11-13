import {
  FlaskConical,
  ShieldCheck,
  Stethoscope,
  Warehouse,
  type LucideIcon,
} from "lucide-react";
import type { Role, WorkspaceId } from "@raai/types";
import type { NavGroup } from "../../workspaces/vet/nav";
import { vetNavGroups } from "../../workspaces/vet/nav";
import { farmNavGroups } from "../../workspaces/farm/nav";
import { researchNavGroups } from "../../workspaces/research/nav";
import { adminNavGroups } from "../../workspaces/admin/nav";

export interface WorkspaceMeta {
  id: WorkspaceId;
  labelKey: string;
  icon: LucideIcon;
  /** Where a workspace tab goes when the person has not visited it yet. */
  firstPage: string;
  navGroups: NavGroup[];
}

export const WORKSPACES: Record<WorkspaceId, WorkspaceMeta> = {
  vet: {
    id: "vet",
    labelKey: "shell.workspaceVet",
    icon: Stethoscope,
    firstPage: "/vet/dashboard",
    navGroups: vetNavGroups,
  },
  farm: {
    id: "farm",
    labelKey: "shell.workspaceFarm",
    icon: Warehouse,
    firstPage: "/farm/dashboard",
    navGroups: farmNavGroups,
  },
  research: {
    id: "research",
    labelKey: "shell.workspaceResearch",
    icon: FlaskConical,
    firstPage: "/research/experiments",
    navGroups: researchNavGroups,
  },
  admin: {
    id: "admin",
    labelKey: "shell.workspaceAdmin",
    icon: ShieldCheck,
    firstPage: "/admin/users",
    navGroups: adminNavGroups,
  },
};

const WORKSPACE_TABS: Record<Role, WorkspaceId[]> = {
  ADMIN: ["admin", "farm"],
  FARMER: ["farm"],
  VET: ["vet"],
  RESEARCHER: ["research"],
};

export function visibleWorkspace(id: WorkspaceId, role: Role | undefined): WorkspaceId {
  return role === "ADMIN" && (id === "vet" || id === "research") ? "admin" : id;
}

/** Staff workspaces sit inside the Admin account menu. */
export function workspacesForRole(
  role: Role | null | undefined,
): WorkspaceMeta[] {
  return role ? WORKSPACE_TABS[role].map((id) => WORKSPACES[id]) : [];
}
