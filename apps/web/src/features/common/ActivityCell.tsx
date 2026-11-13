import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Tooltip } from "@raai/ui";
import type { ActivityReading } from "@raai/types";
import { formatHoursMinutes } from "./activity";

/** One activity cell: `h:mm` in mono; outside the range it also carries an arrow and a tooltip with the reference (spec §7.6.1). */
export function ActivityCell({ reading }: { reading: ActivityReading }) {
  const { t } = useTranslation();
  const text = formatHoursMinutes(reading.minutes);
  if (reading.status === "normal") {
    return <span className="font-mono tabular-nums text-fg">{text}</span>;
  }
  const Arrow = reading.status === "low" ? ArrowDown : ArrowUp;
  const reference = `${formatHoursMinutes(reading.referenceMinMinutes)}–${formatHoursMinutes(reading.referenceMaxMinutes)}`;
  return (
    <Tooltip
      content={t("vitals.referenceTip", {
        status: t(`status.${reading.status}`),
        range: reference,
      })}
    >
      <span
        className="inline-flex items-center gap-1 font-mono tabular-nums text-warning"
        aria-label={t("vitals.referenceTip", {
          status: t(`status.${reading.status}`),
          range: reference,
        })}
      >
        {text}
        <Arrow className="size-3.5" aria-hidden="true" />
      </span>
    </Tooltip>
  );
}
