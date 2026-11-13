import { useEffect, useRef, type CSSProperties } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { WorkspaceId } from "@raai/types";
import { useToast } from "@raai/ui";
import { useNotificationsHub } from "../hooks/useNotificationsHub";
import { WORKSPACE_ROLES } from "../routes/workspaceRoles";
import { useAuthStore } from "../state/authStore";
import { useUiStore } from "../state/uiStore";
import { PageTransition } from "./PageTransition";
import { Sidebar } from "./Sidebar";
import { TopNav } from "./TopNav";

const WORKSPACE_IDS: WorkspaceId[] = ["vet", "farm", "research", "admin"];

/**
 * Everything an authenticated page lives inside (spec §4.3): a "Skip to
 * content" link as the first focusable element, the top bar, the sidebar, and
 * `<main id="main" tabindex="-1">`, which receives focus after each route
 * change so screen readers announce the new page.
 */
export function AppShell() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { pushToast } = useToast();
  const mainRef = useRef<HTMLElement>(null);
  const previousPath = useRef(location.pathname);
  const handledDenial = useRef<string | null>(null);
  const role = useAuthStore((s) => s.user?.role);
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const rememberRoute = useUiStore((s) => s.rememberRoute);

  useNotificationsHub();

  // RequireWorkspace redirects with `state.denied`; show the toast once, then clear the state.
  useEffect(() => {
    const denied = (location.state as { denied?: WorkspaceId } | null)?.denied;
    if (!denied || handledDenial.current === location.key) return;
    handledDenial.current = location.key;
    pushToast({ title: t("shell.accessDenied"), tone: "warning" });
    navigate(`${location.pathname}${location.search}`, {
      replace: true,
      state: null,
    });
  }, [location, navigate, pushToast, t]);

  // The workspace tabs reopen the last page visited in each workspace.
  useEffect(() => {
    const segment = location.pathname.split("/")[1] as WorkspaceId;
    if (
      role &&
      WORKSPACE_IDS.includes(segment) &&
      WORKSPACE_ROLES[segment].includes(role)
    ) {
      rememberRoute(segment, location.pathname);
    }
  }, [location.pathname, role, rememberRoute]);

  // Move focus to <main> after a real navigation. Comparing against the previous
  // pathname (rather than a "first render" flag) keeps React StrictMode's doubled
  // dev effects from stealing focus on the very first load.
  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    mainRef.current?.focus({ preventScroll: true });
  }, [location.pathname]);

  return (
    <div
      className="min-h-screen bg-canvas"
      style={{ "--sidebar-w": collapsed ? "72px" : "256px" } as CSSProperties}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:start-4 focus:top-4 focus:z-50 focus:rounded-control focus:bg-primary focus:px-4 focus:py-2 focus:text-sm focus:font-semibold focus:text-primary-fg"
      >
        {t("shell.skipToContent")}
      </a>
      <TopNav />
      <div className="flex">
        <Sidebar />
        <div className="min-w-0 flex-1">
          <main
            id="main"
            ref={mainRef}
            tabIndex={-1}
            className="mx-auto w-full min-w-0 max-w-[1720px] p-4 outline-none md:p-6 lg:p-8"
          >
            <PageTransition />
          </main>
        </div>
      </div>
    </div>
  );
}
