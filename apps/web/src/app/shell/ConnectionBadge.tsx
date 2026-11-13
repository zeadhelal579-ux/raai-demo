import { useTranslation } from "react-i18next";
import { formatRelative, type SupportedLanguage } from "@raai/i18n";
import { Tooltip, cn } from "@raai/ui";
import { useNetworkStore } from "../state/networkStore";

/** 8 px dot + "Online"/"Offline"; the tooltip says when data last arrived (spec §4.3). */
export function ConnectionBadge({ className }: { className?: string }) {
  const { t, i18n } = useTranslation();
  const isOnline = useNetworkStore((s) => s.isOnline);
  const lastSyncAt = useNetworkStore((s) => s.lastSyncAt);
  const lang = (i18n.language === "ar" ? "ar" : "en") as SupportedLanguage;

  const tooltip = lastSyncAt
    ? t("common.lastSynced", { time: formatRelative(lastSyncAt, lang) })
    : t("common.lastSynced", { time: "—" });

  return (
    <Tooltip content={tooltip}>
      <span
        tabIndex={0}
        className={cn(
          "inline-flex items-center gap-2 rounded-control px-2 text-sm text-fg-muted focus-visible:outline-2 focus-visible:outline-primary",
          className,
        )}
      >
        <span
          className={cn(
            "size-2 rounded-full",
            isOnline ? "bg-primary" : "bg-warning",
          )}
          aria-hidden="true"
        />
        {isOnline ? t("common.online") : t("common.offline")}
      </span>
    </Tooltip>
  );
}
