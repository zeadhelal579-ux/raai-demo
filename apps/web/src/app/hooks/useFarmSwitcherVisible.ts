import { useWorkspaceId } from "./useWorkspacePath";

/** Only the Vet and Farm workspaces are farm-scoped (spec §4.3). */
export function useFarmSwitcherVisible(): boolean {
  const workspace = useWorkspaceId();
  return workspace === "vet" || workspace === "farm";
}
