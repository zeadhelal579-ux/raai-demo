import { useLocation } from "react-router-dom";
import type { WorkspaceId } from "@raai/types";
import { useAuthStore } from "../state/authStore";
import { landing } from "../routes/landing";

const KNOWN: WorkspaceId[] = ["vet", "farm", "research", "admin"];

/**
 * Returns `/vet` or `/farm` (etc.) from the current URL — lets one page component
 * serve two workspaces (spec §7.9). Outside any workspace (the Profile page) it
 * falls back to the signed-in role's own workspace.
 */
export function useWorkspacePath(): `/${WorkspaceId}` {
  const { pathname } = useLocation();
  const role = useAuthStore((s) => s.user?.role);
  const segment = pathname.split("/")[1];
  if (KNOWN.includes(segment as WorkspaceId))
    return `/${segment as WorkspaceId}`;
  // /profile and other workspace-less pages: the person's own workspace.
  const own = role ? (landing(role).split("/")[1] as WorkspaceId) : "vet";
  return `/${own}`;
}

/** Same thing as just the id, when the leading slash isn't wanted. */
export function useWorkspaceId(): WorkspaceId {
  return useWorkspacePath().slice(1) as WorkspaceId;
}
