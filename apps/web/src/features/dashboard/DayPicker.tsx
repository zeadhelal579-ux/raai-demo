import { ChevronLeft, ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@raai/ui";
import { localDateString, shiftDate } from "../common/dates";
import { useFormat } from "../common/useFormat";

/** ‹ date › and a "Today" button; the next-day button is disabled on today (spec §7.4). */
export function DayPicker({
  date,
  onChange,
}: {
  date: string;
  onChange: (date: string) => void;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const today = localDateString();
  const isToday = date >= today;
  const [y, m, d] = date.split("-").map(Number);

  return (
    <div
      role="group"
      aria-label={t("dashboard.dayPicker")}
      className="flex items-center gap-2"
    >
      <Button
        variant="secondary"
        size="icon"
        aria-label={t("dashboard.previousDay")}
        onClick={() => onChange(shiftDate(date, -1))}
      >
        <ChevronLeft className="size-5 rtl:-scale-x-100" aria-hidden="true" />
      </Button>
      <time
        dateTime={date}
        className="min-w-28 text-center text-sm font-medium text-fg tabular-nums"
      >
        {f.date(new Date(y, m - 1, d))}
      </time>
      <Button
        variant="secondary"
        size="icon"
        aria-label={t("dashboard.nextDay")}
        disabled={isToday}
        onClick={() => onChange(shiftDate(date, 1))}
      >
        <ChevronRight className="size-5 rtl:-scale-x-100" aria-hidden="true" />
      </Button>
      <Button
        variant="ghost"
        disabled={isToday}
        onClick={() => onChange(today)}
      >
        {t("dashboard.today")}
      </Button>
    </div>
  );
}
