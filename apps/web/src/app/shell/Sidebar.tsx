import { PanelLeftClose, PanelLeftOpen } from "lucide-react";
import { NavLink } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Tooltip, cn } from "@raai/ui";
import type { NavGroup, NavItem } from "../../workspaces/vet/nav";
import { useAttentionCounts } from "../hooks/useAttentionCounts";
import { useWorkspaceId } from "../hooks/useWorkspacePath";
import { preloadRoute } from "../routes/preload";
import { useUiStore } from "../state/uiStore";
import { WORKSPACES } from "./workspaces";

/** Health alerts shows the pending-review count; Devices the open-issue count (spec §4.3). */
function NavBadge({
  kind,
  collapsed,
}: {
  kind: NonNullable<NavItem["badge"]>;
  collapsed: boolean;
}) {
  const { pendingAlerts, deviceIssues, isLoading, isError } =
    useAttentionCounts();
  const count = kind === "alerts" ? pendingAlerts.length : deviceIssues.length;
  if (isLoading || isError || count === 0) return null;

  return (
    <span
      className={cn(
        "flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-solid px-1.5 text-[11px] font-semibold text-white tabular-nums",
        collapsed ? "absolute end-1 top-1" : "ms-auto",
      )}
    >
      {count > 9 ? "9+" : count}
    </span>
  );
}

export function SidebarItem({
  item,
  base,
  collapsed,
  onNavigate,
}: {
  item: NavItem;
  base: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  const label = t(item.labelKey);
  const to = `${base}/${item.path}`;
  const Icon = item.icon;

  const link = (
    <NavLink
      to={to}
      aria-label={collapsed ? label : undefined}
      onPointerEnter={() => preloadRoute(to)}
      onFocus={() => preloadRoute(to)}
      onClick={onNavigate}
      className={cn(
        "relative flex h-11 items-center gap-3 rounded-control px-3 text-sm font-medium text-fg-muted transition-colors duration-150 ease-standard",
        "hover:bg-control hover:text-fg",
        "aria-[current=page]:bg-primary/12 aria-[current=page]:text-primary",
        // The 3 px primary bar on the start edge, visible only when this is the current page.
        "before:absolute before:start-0 before:top-2 before:bottom-2 before:w-[3px] before:rounded-full before:bg-primary before:opacity-0 aria-[current=page]:before:opacity-100",
        collapsed && "justify-center px-0",
      )}
    >
      <Icon className="size-5 shrink-0" aria-hidden="true" />
      {!collapsed && <span className="truncate">{label}</span>}
      {item.badge && <NavBadge kind={item.badge} collapsed={collapsed} />}
    </NavLink>
  );

  return collapsed ? (
    <Tooltip content={label} side="end">
      {link}
    </Tooltip>
  ) : (
    link
  );
}

/** The group captions + items, shared by the desktop sidebar and the mobile drawer. */
export function SidebarGroups({
  groups,
  base,
  collapsed,
  onNavigate,
}: {
  groups: NavGroup[];
  base: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  const { t } = useTranslation();
  return (
    <>
      {groups.map((group, index) => (
        <div key={group.labelKey ?? index} className="flex flex-col gap-1">
          {group.labelKey &&
            (collapsed ? (
              index > 0 && <hr className="mx-3 my-3 border-line" />
            ) : (
              <p className="px-3 pb-1 pt-5 text-xs font-semibold uppercase tracking-wider text-fg-subtle">
                {t(group.labelKey)}
              </p>
            ))}
          {group.items.map((item) => (
            <SidebarItem
              key={item.path}
              item={item}
              base={base}
              collapsed={collapsed}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      ))}
    </>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceId();
  const workspace = WORKSPACES[workspaceId];
  const collapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggle = useUiStore((s) => s.toggleSidebar);
  const mocks = __MOCKS__;

  return (
    <nav
      aria-label={t("shell.sidebarLabel", { workspace: t(workspace.labelKey) })}
      className="sticky top-16 hidden h-[calc(100vh-4rem)] w-(--sidebar-w) shrink-0 flex-col overflow-y-auto border-e border-line bg-canvas px-2 pb-3 transition-[width] duration-200 ease-standard md:flex print:hidden"
    >
      <div className="flex flex-1 flex-col">
        <SidebarGroups
          groups={workspace.navGroups}
          base={`/${workspaceId}`}
          collapsed={collapsed}
        />
      </div>

      <div
        className={cn(
          "flex items-center gap-2 border-t border-line pt-3",
          collapsed ? "flex-col" : "justify-between px-1",
        )}
      >
        {mocks && (
          <span className="rounded-full border border-warning/45 bg-warning/12 px-2 py-0.5 text-[11px] font-medium text-warning">
            {t("shell.demoData")}
          </span>
        )}
        <Tooltip
          content={
            collapsed ? t("shell.expandSidebar") : t("shell.collapseSidebar")
          }
          side="end"
        >
          <button
            type="button"
            onClick={toggle}
            aria-label={
              collapsed ? t("shell.expandSidebar") : t("shell.collapseSidebar")
            }
            aria-expanded={!collapsed}
            className="flex size-11 items-center justify-center rounded-control text-fg-muted transition-colors duration-150 ease-standard hover:bg-control hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {collapsed ? (
              <PanelLeftOpen
                className="size-5 rtl:-scale-x-100"
                aria-hidden="true"
              />
            ) : (
              <PanelLeftClose
                className="size-5 rtl:-scale-x-100"
                aria-hidden="true"
              />
            )}
          </button>
        </Tooltip>
      </div>
    </nav>
  );
}
