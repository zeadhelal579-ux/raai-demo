import type { ReactNode } from "react";
import type { Role } from "@raai/types";

export interface RoleGuardProps {
  /** Roles allowed to view the wrapped content. */
  roles: Role[];
  /** The current user's role — read from each app's authStore. */
  userRole: Role | null;
  children: ReactNode;
  /** Rendered when the user's role isn't in `roles` (or userRole is null). Defaults to a simple message. */
  fallback?: ReactNode;
}

/**
 * Element-level RBAC guard — hides one piece of UI (a button, a form
 * section, a whole panel) the current role can't use, e.g. the "Confirm
 * condition" / "Reject alert" actions on Health Alerts, which the Farm role
 * must not even find in the DOM (spec §7.5). For whole-ROUTE gating with a
 * redirect and a toast, see `RequireRole` in `apps/web/src/app/routes` —
 * that one is a routing concern and doesn't belong in the design system.
 */
export function RoleGuard({
  roles,
  userRole,
  children,
  fallback = null,
}: RoleGuardProps) {
  if (!userRole || !roles.includes(userRole)) {
    return <>{fallback}</>;
  }

  return <>{children}</>;
}
