import { Link, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { cn } from "@raai/ui";
import { landing } from "../routes/landing";
import { preloadRoute } from "../routes/preload";
import { useAuthStore } from "../state/authStore";
import { useUiStore } from "../state/uiStore";
import { AlertsBell } from "./AlertsBell";
import { ConnectionBadge } from "./ConnectionBadge";
import { FarmSwitcher } from "./FarmSwitcher";
import { useFarmSwitcherVisible } from "../hooks/useFarmSwitcherVisible";
import { LanguageToggle } from "./LanguageToggle";
import { MobileNav } from "./MobileNav";
import { ProfileMenu } from "./ProfileMenu";
import { visibleWorkspace, workspacesForRole } from "./workspaces";
import { useWorkspaceId } from "../hooks/useWorkspacePath";

function Brand() {
  const role = useAuthStore((s) => s.user?.role);
  return (
    <Link
      to={role ? landing(role) : "/"}
      aria-label="Raa'i"
      className="flex shrink-0 items-center gap-2 rounded-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
    >
      <img src="/logo.svg" alt="" width={32} height={32} />
      <span className="hidden text-lg font-semibold text-fg sm:inline">
        Raa&apos;i
      </span>
    </Link>
  );
}

/** One tab per workspace the role can open; each remembers the last page visited in it (spec §4.3). */
function WorkspaceTabs() {
  const { t } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const lastRoute = useUiStore((s) => s.lastRouteByWorkspace);
  const current = useWorkspaceId();
  const { pathname } = useLocation();
  const inWorkspace = pathname.startsWith(`/${current}/`);

  return (
    <nav
      aria-label={t("shell.workspacesLabel")}
      className="hidden items-center gap-1 md:flex"
    >
      {workspacesForRole(role).map((ws) => {
        const active = inWorkspace && ws.id === visibleWorkspace(current, role);
        const Icon = ws.icon;
        const target = lastRoute[ws.id] ?? ws.firstPage;
        return (
          <Link
            key={ws.id}
            to={target}
            aria-current={active ? "true" : undefined}
            onPointerEnter={() => preloadRoute(target)}
            onFocus={() => preloadRoute(target)}
            className={cn(
              "relative flex h-10 items-center gap-2 rounded-control px-3.5 text-sm font-medium transition-colors duration-150 ease-standard",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              active
                ? "bg-primary/12 text-primary"
                : "text-fg-muted hover:bg-control hover:text-fg",
            )}
          >
            <Icon className="size-5" aria-hidden="true" />
            {t(ws.labelKey)}
            {/* 2 px underline sitting on the bar's bottom border */}
            {active && (
              <span
                aria-hidden="true"
                className="absolute inset-x-3 -bottom-3 h-0.5 rounded-full bg-primary"
              />
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/**
 * 64 px sticky top bar (spec §4.3), left to right and mirrored in RTL:
 * brand, workspace tabs, spacer, farm switcher, connection badge, alerts bell,
 * language toggle, profile menu. Below `md` the tabs move into the mobile
 * drawer and the farm switcher / language toggle move into the profile menu.
 */
export function TopNav() {
  const role = useAuthStore((s) => s.user?.role);
  const farmScoped = useFarmSwitcherVisible();
  const showBell = role !== "RESEARCHER";

  return (
    <header className="sticky top-0 z-40 h-16 border-b border-line bg-canvas/85 backdrop-blur print:hidden">
      <div className="flex h-full items-center gap-2 px-4 md:gap-3 md:px-6">
        <MobileNav />
        <Brand />
        <WorkspaceTabs />
        <div className="flex-1" />
        {farmScoped && (
          <div className="hidden md:block">
            <FarmSwitcher />
          </div>
        )}
        <ConnectionBadge className="hidden lg:inline-flex" />
        {showBell && <AlertsBell />}
        <LanguageToggle className="hidden md:inline-flex" />
        <ProfileMenu />
      </div>
    </header>
  );
}
