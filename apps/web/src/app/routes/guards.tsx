import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router-dom";
import type { WorkspaceId } from "@raai/types";
import { useAuthStore } from "../state/authStore";
import { landing } from "./landing";
import { WORKSPACE_ROLES } from "./workspaceRoles";

/** Wraps everything except /login and /forgot-password (spec §4.5). */
export function RequireAuth({ children }: { children: ReactNode }) {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const sessionExpired = useAuthStore((s) => s.sessionExpired);
  const location = useLocation();

  if (!isAuthenticated) {
    // `reason: "expired"` makes the login page show the "Your session expired" notice (spec §7.1).
    return (
      <Navigate
        to="/login"
        state={{
          from: location,
          reason: sessionExpired ? "expired" : undefined,
        }}
        replace
      />
    );
  }
  return <>{children}</>;
}

/**
 * Wraps each workspace's routes. A role that cannot open workspace `id` is
 * sent to their own landing page with `state.denied = id`; `AppShell` reads
 * that once (then clears it) to show the "You don't have access to that
 * section." toast exactly once, replacing the old RoleGuard's text dead end.
 */
export function RequireWorkspace({
  id,
  children,
}: {
  id: WorkspaceId;
  children: ReactNode;
}) {
  const role = useAuthStore((s) => s.user?.role);
  const allowed = role ? WORKSPACE_ROLES[id].includes(role) : false;

  if (!allowed) {
    return (
      <Navigate to={landing(role ?? "FARMER")} replace state={{ denied: id }} />
    );
  }
  return <>{children}</>;
}
