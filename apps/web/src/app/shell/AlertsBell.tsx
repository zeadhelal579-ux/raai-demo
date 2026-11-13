import { Bell } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { formatRelative, type SupportedLanguage } from "@raai/i18n";
import {
  Badge,
  Button,
  Popover,
  PopoverContent,
  PopoverTrigger,
  Skeleton,
} from "@raai/ui";
import { useAttentionCounts } from "../hooks/useAttentionCounts";
import { useAuthStore } from "../state/authStore";
import { useCameraIssueText } from "../../features/common/cameraIssue";
import { useReasonText } from "../../features/alerts/useReasonText";

const MAX_ITEMS = 6;

/**
 * Bell with a count badge (`pendingAlerts + deviceIssues`, "9+" above nine,
 * hidden at zero) and a popover of up to six items that need attention
 * (spec §4.3). A failed load is said out loud in the popover — never shown as
 * "nothing needs attention" (RC6).
 */
export function AlertsBell() {
  const { t, i18n } = useTranslation();
  const role = useAuthStore((s) => s.user?.role);
  const reasonText = useReasonText();
  const issueText = useCameraIssueText();
  const { pendingAlerts, deviceIssues, total, isLoading, isError, refetch } =
    useAttentionCounts();
  const lang = (i18n.language === "ar" ? "ar" : "en") as SupportedLanguage;

  const alertsPath = role === "FARMER" ? "/farm/alerts" : "/vet/alerts";
  const badge = total > 9 ? "9+" : String(total);
  const label =
    total > 0
      ? t("shell.notificationsLabel", { count: total })
      : t("shell.notificationsLabelEmpty");

  const alertItems = pendingAlerts.slice(0, MAX_ITEMS);
  const deviceItems = deviceIssues.slice(0, MAX_ITEMS - alertItems.length);

  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          aria-label={label}
          className="relative print:hidden"
        >
          <Bell className="size-5" aria-hidden="true" />
          {total > 0 && (
            <span
              aria-hidden="true"
              className="absolute -end-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-danger-solid px-1 text-[11px] font-semibold text-white tabular-nums"
            >
              {badge}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="end"
        className="w-[360px] max-w-[calc(100vw-2rem)] p-0"
      >
        <div className="max-h-96 overflow-y-auto p-2">
          {isLoading ? (
            <div className="flex flex-col gap-2 p-2">
              <Skeleton className="h-12 w-full" />
              <Skeleton className="h-12 w-full" />
            </div>
          ) : isError ? (
            <div
              role="alert"
              className="flex flex-col items-start gap-2 p-3 text-sm text-fg-muted"
            >
              <p>{t("shell.attentionError")}</p>
              <Button size="sm" variant="secondary" onClick={refetch}>
                {t("common.retry")}
              </Button>
            </div>
          ) : alertItems.length === 0 && deviceItems.length === 0 ? (
            <p className="p-3 text-sm text-fg-muted">
              {t("shell.noAttention")}
            </p>
          ) : (
            <ul className="flex flex-col">
              {alertItems.map((alert) => (
                <li key={alert.id}>
                  <Link
                    to={`${alertsPath}?open=${alert.id}`}
                    className="flex flex-col gap-1 rounded-control p-3 hover:bg-control focus-visible:outline-2 focus-visible:outline-primary"
                  >
                    <span className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-fg">
                        {alert.tagId}
                      </span>
                      <Badge
                        tone={alert.level === "sick" ? "danger" : "warn"}
                        dot
                      >
                        {t(`alertLevel.${alert.level}`)}
                      </Badge>
                      <span className="ms-auto text-xs text-fg-subtle">
                        {formatRelative(alert.detectedAt, lang)}
                      </span>
                    </span>
                    {alert.reasons[0] && (
                      <span className="line-clamp-2 text-sm text-fg-muted">
                        {reasonText(alert.reasons[0])}
                      </span>
                    )}
                  </Link>
                </li>
              ))}
              {deviceItems.map((camera) => (
                <li
                  key={camera.id}
                  className="flex flex-col gap-1 rounded-control p-3"
                >
                  <span className="text-sm text-fg">{issueText(camera)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="border-t border-line p-2">
          <Link
            to={alertsPath}
            className="flex h-10 items-center justify-center rounded-control text-sm font-medium text-primary hover:bg-control focus-visible:outline-2 focus-visible:outline-primary"
          >
            {t("shell.viewAllAlerts")}
          </Link>
        </div>
      </PopoverContent>
    </Popover>
  );
}
