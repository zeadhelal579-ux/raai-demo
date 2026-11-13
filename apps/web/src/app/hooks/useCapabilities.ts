import type { Capabilities, Role } from "@raai/types";
import { useAuthStore } from "../state/authStore";
import { useWorkspaceId } from "./useWorkspacePath";

const BY_ROLE: Record<Role, Capabilities> = {
  ADMIN: {
    reviewAlerts: true,
    addVetNotes: true,
    generateReports: true,
    viewReports: true,
    correctDetections: true,
    viewAuditTrail: true,
    manageDevices: true,
    exportData: true,
  },
  VET: {
    reviewAlerts: true,
    addVetNotes: true,
    generateReports: true,
    viewReports: true,
    correctDetections: true,
    viewAuditTrail: true,
    manageDevices: "view",
    exportData: "limited",
  },
  FARMER: {
    reviewAlerts: false,
    addVetNotes: false,
    generateReports: false,
    viewReports: "read",
    correctDetections: false,
    viewAuditTrail: false,
    manageDevices: false,
    exportData: false,
  },
  RESEARCHER: {
    reviewAlerts: false,
    addVetNotes: false,
    generateReports: false,
    viewReports: false,
    correctDetections: false,
    viewAuditTrail: false,
    manageDevices: false,
    exportData: true,
  },
};

/** What the Farm workspace takes away from any role. */
const FARM_WORKSPACE_LIMITS: Partial<Capabilities> = {
  reviewAlerts: false,
  addVetNotes: false,
  generateReports: false,
  correctDetections: false,
  viewAuditTrail: false,
  manageDevices: false,
};

/**
 * Derives what the signed-in role may DO on a shared page (spec §4.5 table).
 * A page with `capabilities.reviewAlerts === false` renders the action
 * buttons absent (not disabled) and shows a "Read-only" badge in its
 * PageHeader — never a page the role simply cannot reach at all (that's
 * `RequireWorkspace`'s job, one level up).
 */
export function useCapabilities(): Capabilities {
  const role = useAuthStore((s) => s.user?.role);
  const workspace = useWorkspaceId();
  const own = role ? BY_ROLE[role] : BY_ROLE.FARMER;
  // The Farm workspace is a read-only view for everyone (spec DEC-03, §7.9):
  // an admin who opens it sees exactly what a farm user sees, with every write
  // action absent. Reading stays as the role allows.
  return workspace === "farm" ? { ...own, ...FARM_WORKSPACE_LIMITS } : own;
}
