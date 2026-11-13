import type { Role, WorkspaceId } from "@raai/types";

/** Which roles can open which workspace (spec §4.5). ADMIN can open all four. */
export const WORKSPACE_ROLES: Record<WorkspaceId, Role[]> = {
  vet: ["ADMIN", "VET"],
  farm: ["ADMIN", "FARMER"],
  research: ["ADMIN", "RESEARCHER"],
  admin: ["ADMIN"],
};
