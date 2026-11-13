import { lazy, Suspense } from "react";
import {
  Navigate,
  Outlet,
  useRoutes,
  type RouteObject,
} from "react-router-dom";
import { ForgotPasswordPage } from "../auth/ForgotPasswordPage";
import { LoginPage } from "../auth/LoginPage";
import { LazyAppShell } from "../shell/LazyAppShell";
import { useAuthStore } from "../state/authStore";
import { adminRoutes } from "../../workspaces/admin/routes";
import { farmRoutes } from "../../workspaces/farm/routes";
import { researchRoutes } from "../../workspaces/research/routes";
import { vetRoutes } from "../../workspaces/vet/routes";
import { RequireAuth, RequireWorkspace } from "./guards";
import { lazyWithPreload } from "./lazyWithPreload";
import { landing } from "./landing";
import { NotFoundPage } from "./NotFoundPage";

// `__DEV_TOOLS__` is the literal `false` in a normal production build, so the
// gallery's dynamic import (and everything only it uses) is removed entirely.
const ComponentGallery = __DEV_TOOLS__
  ? lazy(() => import("../dev/Gallery"))
  : null;

const ProfilePage = lazyWithPreload(() =>
  import("../profile/ProfilePage").then((m) => ({ default: m.ProfilePage })),
);

/** `/` — straight to the person's own landing page (spec §4.2). */
function RootRedirect() {
  const role = useAuthStore((s) => s.user?.role);
  return <Navigate to={landing(role ?? "FARMER")} replace />;
}

function workspaceRoute(
  id: "vet" | "farm" | "research" | "admin",
  children: RouteObject[],
): RouteObject {
  return {
    path: id,
    element: (
      <RequireWorkspace id={id}>
        <Outlet />
      </RequireWorkspace>
    ),
    children,
  };
}

const routes: RouteObject[] = [
  { path: "/login", element: <LoginPage /> },
  { path: "/forgot-password", element: <ForgotPasswordPage /> },
  ...(ComponentGallery
    ? [
        {
          path: "/__ui",
          element: (
            <Suspense fallback={null}>
              <ComponentGallery />
            </Suspense>
          ),
        } satisfies RouteObject,
      ]
    : []),
  {
    element: (
      <RequireAuth>
        <LazyAppShell />
      </RequireAuth>
    ),
    children: [
      { index: true, element: <RootRedirect /> },
      { path: "profile", element: <ProfilePage /> },
      workspaceRoute("vet", vetRoutes),
      workspaceRoute("farm", farmRoutes),
      workspaceRoute("research", researchRoutes),
      workspaceRoute("admin", adminRoutes),
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];

export function AppRoutes() {
  return useRoutes(routes);
}
