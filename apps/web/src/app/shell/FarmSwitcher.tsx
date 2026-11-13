import { ChevronDown } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Skeleton,
} from "@raai/ui";
import { useActiveFarm } from "../hooks/useActiveFarm";

/**
 * A DropdownMenu of the user's farms. Selecting one updates `farmStore`; every
 * farm-scoped query key includes the farm id, so data refetches on its own —
 * no toast, no reload (spec §4.3).
 */
export function FarmSwitcher() {
  const { t } = useTranslation();
  const { farm, farms, setFarm, isLoading } = useActiveFarm();

  if (isLoading) return <Skeleton className="h-11 w-40" />;
  if (!farm) return null;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          variant="secondary"
          aria-label={`${t("shell.farmSwitcherLabel")}: ${farm.name}`}
          trailingIcon={
            <ChevronDown className="size-4 shrink-0" aria-hidden="true" />
          }
          className="max-w-64 justify-between"
        >
          <span className="flex min-w-0 flex-col items-start text-start leading-tight">
            <span
              dir="auto"
              className="max-w-[18ch] truncate text-sm font-medium text-fg"
            >
              {farm.name}
            </span>
            {farm.location && (
              <span
                dir="auto"
                className="max-w-[18ch] truncate text-xs font-normal text-fg-muted"
              >
                {farm.location}
              </span>
            )}
          </span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuRadioGroup value={farm.id} onValueChange={setFarm}>
          {farms.map((f) => (
            <DropdownMenuRadioItem key={f.id} value={f.id}>
              <span className="flex flex-col">
                <span dir="auto">{f.name}</span>
                {f.location && (
                  <span dir="auto" className="text-xs text-fg-muted">
                    {f.location}
                  </span>
                )}
              </span>
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
