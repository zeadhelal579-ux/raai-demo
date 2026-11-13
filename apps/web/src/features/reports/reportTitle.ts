import { useTranslation } from "react-i18next";
import type { ReportListItem } from "@raai/types";

/**
 * The title in the UI language: built from the kind, level and the values the
 * API supplies (`params`); the server's English `title` is only the fallback.
 */
export function useReportTitle(): (
  r: Pick<ReportListItem, "kind" | "level" | "title" | "params">,
) => string {
  const { t } = useTranslation();
  return (r) => {
    const key = r.kind === "health_alert" ? `health_alert_${r.level}` : r.kind;
    return t(`reports.title.${key}`, {
      ...(r.params ?? {}),
      defaultValue: r.title,
    });
  };
}
