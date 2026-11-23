import { ChevronDown, LogOut, User as UserIcon } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { SupportedLanguage } from "@raai/i18n";
import {
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@raai/ui";
import { logOutEverywhere } from "../data/logout";
import { useActiveFarm } from "../hooks/useActiveFarm";
import { useAuthStore } from "../state/authStore";
import { useUiStore } from "../state/uiStore";
import { initialsOf } from "./initials";
import { useFarmSwitcherVisible } from "../hooks/useFarmSwitcherVisible";
import { WORKSPACES } from "./workspaces";

/** Avatar with initials (`bg-primary/12 text-primary font-semibold`), reused by the Profile page. */
export function Avatar({
  fullName,
  email,
  size = 40,
}: {
  fullName?: string;
  email: string;
  size?: 40 | 64;
}) {
  return (
    <span
      aria-hidden="true"
      style={{ width: size, height: size }}
      className={`flex shrink-0 items-center justify-center rounded-full bg-primary/12 font-semibold text-primary ${size === 64 ? "text-xl" : "text-sm"}`}
    >
      {initialsOf(fullName, email)}
    </span>
  );
}

/**
 * Avatar + name (hidden below `lg`) + chevron. Menu header: name, email, role
 * chip; items: Profile, Sign out. Below `md` the menu also carries the farm
 * switcher and the language toggle, which leave the top bar at that width
 * (spec §4.3).
 */
export function ProfileMenu() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const language = useUiStore((s) => s.language);
  const lastRoute = useUiStore((s) => s.lastRouteByWorkspace);
  const setLanguage = useUiStore((s) => s.setLanguage);
  const farmScoped = useFarmSwitcherVisible();
  const { farm, farms, setFarm } = useActiveFarm();

  if (!user) return null;

  async function signOut() {
    await logOutEverywhere();
    navigate("/login", { replace: true });
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={t("common.signedInAs", {
            name: user.fullName ?? user.email,
          })}
          className="flex h-11 items-center gap-2 rounded-control px-1.5 hover:bg-control focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Avatar fullName={user.fullName} email={user.email} />
          <span
            dir="auto"
            className="hidden max-w-32 truncate text-sm font-medium text-fg lg:inline"
          >
            {user.fullName ?? user.email}
          </span>
          <ChevronDown className="size-4 text-fg-muted" aria-hidden="true" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <div className="flex flex-col gap-1 px-3 py-2">
          <span dir="auto" className="truncate text-sm font-semibold text-fg">
            {user.fullName ?? user.email}
          </span>
          <span dir="auto" className="truncate text-xs text-fg-muted">
            {user.email}
          </span>
          <Badge tone="info" className="mt-1 w-fit">
            {t(`roles.${user.role}`)}
          </Badge>
        </div>
        <DropdownMenuSeparator />

        <div className="md:hidden">
          <DropdownMenuLabel>{t("profile.language")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={language}
            onValueChange={(v) => setLanguage(v as SupportedLanguage)}
          >
            <DropdownMenuRadioItem value="en">English</DropdownMenuRadioItem>
            <DropdownMenuRadioItem value="ar">العربية</DropdownMenuRadioItem>
          </DropdownMenuRadioGroup>
          {farmScoped && farm && (
            <>
              <DropdownMenuLabel>{t("nav.farms")}</DropdownMenuLabel>
              <DropdownMenuRadioGroup value={farm.id} onValueChange={setFarm}>
                {farms.map((f) => (
                  <DropdownMenuRadioItem key={f.id} value={f.id}>
                    {f.name}
                  </DropdownMenuRadioItem>
                ))}
              </DropdownMenuRadioGroup>
            </>
          )}
          <DropdownMenuSeparator />
        </div>

        {user.role === "ADMIN" && (
          <>
            {(["vet", "research"] as const).map((id) => {
              const workspace = WORKSPACES[id];
              const Icon = workspace.icon;
              return (
                <DropdownMenuItem key={id} asChild>
                  <Link to={lastRoute[id] ?? workspace.firstPage}>
                    <Icon className="size-4" aria-hidden="true" />
                    {t(workspace.labelKey)}
                  </Link>
                </DropdownMenuItem>
              );
            })}
            <DropdownMenuSeparator />
          </>
        )}

        <DropdownMenuItem asChild>
          <Link to="/profile">
            <UserIcon className="size-4" aria-hidden="true" />
            {t("shell.profile")}
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={signOut} className="text-danger">
          <LogOut className="size-4" aria-hidden="true" />
          {t("auth.logout")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
