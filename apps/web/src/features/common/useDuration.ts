import { useTranslation } from "react-i18next";

/** Human durations ("12 min", "2 h 5 min") in the active language, Latin digits (spec §6.6). */
export function useDuration() {
  const { t } = useTranslation();
  const minutes = (total: number): string => {
    const rounded = Math.max(0, Math.round(total));
    if (rounded < 60) return t("units.minutesOnly", { m: rounded });
    const h = Math.floor(rounded / 60);
    const m = rounded % 60;
    return m === 0
      ? t("units.duration", { value: h, unit: t("units.hoursShort") })
      : t("units.hoursMinutes", { h, m });
  };
  return {
    minutes,
    since: (iso: string): string =>
      minutes((Date.now() - Date.parse(iso)) / 60_000),
  };
}
