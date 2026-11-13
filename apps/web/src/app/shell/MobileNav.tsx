import { Menu } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button, Dialog, DialogTrigger, DrawerContent, cn } from "@raai/ui";
import { useWorkspaceId } from "../hooks/useWorkspacePath";
import { useAuthStore } from "../state/authStore";
import { useUiStore } from "../state/uiStore";
import { SidebarGroups } from "./Sidebar";
import { WORKSPACES, visibleWorkspace, workspacesForRole } from "./workspaces";

/**
 * Below `md`, the workspace tabs and the sidebar collapse into this drawer
 * (spec §4.3): a Radix Dialog sliding in from the START edge, holding a
 * radio-style workspace list and the current workspace's page groups. Picking
 * any link closes it.
 */
export function MobileNav() {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const role = useAuthStore((s) => s.user?.role);
  const current = useWorkspaceId();
  const lastRoute = useUiStore((s) => s.lastRouteByWorkspace);
  const close = () => setOpen(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("shell.openMenu")}
          className="md:hidden print:hidden"
        >
          <Menu className="size-5" aria-hidden="true" />
        </Button>
      </DialogTrigger>
      <DrawerContent
        side="start"
        title={t("shell.openMenu")}
        description={t("shell.mobileMenuDescription")}
        closeLabel={t("common.close")}
        className="w-[280px] gap-1 p-4"
      >
        <div
          role="radiogroup"
          aria-label={t("shell.workspaceList")}
          className="mb-2 flex flex-col gap-1"
        >
          {workspacesForRole(role).map((ws) => {
            const active = ws.id === visibleWorkspace(current, role);
            const Icon = ws.icon;
            return (
              <Link
                key={ws.id}
                to={lastRoute[ws.id] ?? ws.firstPage}
                role="radio"
                aria-checked={active}
                onClick={close}
                className={cn(
                  "flex h-11 items-center gap-3 rounded-control px-3 text-sm font-medium",
                  active
                    ? "bg-primary/12 text-primary"
                    : "text-fg-muted hover:bg-control hover:text-fg",
                )}
              >
                <Icon className="size-5" aria-hidden="true" />
                {t(ws.labelKey)}
              </Link>
            );
          })}
        </div>
        <hr className="border-line" />
        <div className="flex flex-col gap-1">
          <SidebarGroups
            groups={WORKSPACES[current].navGroups}
            base={`/${current}`}
            collapsed={false}
            onNavigate={close}
          />
        </div>
      </DrawerContent>
    </Dialog>
  );
}
