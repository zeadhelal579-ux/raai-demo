import { useTranslation } from "react-i18next";
import type { HealthAlert } from "@raai/types";
import { TimeValue } from "../common/TimeValue";
import { useFormat } from "../common/useFormat";

/** Who decided what and when, plus the treatment and follow-up date (shown instead of the form once decided, and to read-only roles). */
export function DecisionSummary({ alert }: { alert: HealthAlert }) {
  const { t } = useTranslation();
  const f = useFormat();
  const d = alert.decision;
  if (!d) return null;
  const rows: Array<[string, string | undefined]> = [
    [t("alerts.diagnosis"), d.diagnosis],
    [t("alerts.treatmentPlan"), d.treatmentPlan],
    [t("alerts.followUpDate"), d.followUpAt ? f.date(d.followUpAt) : undefined],
    [t("alerts.note"), d.note],
  ];
  return (
    <div className="flex flex-col gap-2 rounded-control border border-line bg-sunken p-3 text-sm">
      <p className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
        {t(`alerts.tab.${alert.status}`)} · {d.decidedBy} ·{" "}
        <TimeValue value={d.decidedAt} />
      </p>
      <dl className="grid grid-cols-1 [&>*]:min-w-0 gap-x-4 gap-y-1 sm:grid-cols-[auto_1fr]">
        {rows
          .filter(([, value]) => value)
          .map(([label, value]) => (
            <div key={label} className="contents">
              <dt className="text-fg-muted">{label}</dt>
              <dd className="text-fg">{value}</dd>
            </div>
          ))}
      </dl>
    </div>
  );
}
