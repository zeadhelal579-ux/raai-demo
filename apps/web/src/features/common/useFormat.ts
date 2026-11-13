import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
  formatDate,
  formatDateTime,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatRelative,
  formatTime,
  formatWeight,
  isWithin24Hours,
  type SupportedLanguage,
} from "@raai/i18n";

/**
 * Dates and numbers are only ever formatted through `@raai/i18n/format`
 * (Latin digits in both languages, spec §4.6). This hook binds those
 * functions to the active language so pages never pass `lang` around.
 */
export function useFormat() {
  const { i18n } = useTranslation();
  const lang: SupportedLanguage = i18n.language === "ar" ? "ar" : "en";
  return useMemo(
    () => ({
      lang,
      date: (d: Date | string | number) => formatDate(d, lang),
      dateTime: (d: Date | string | number) => formatDateTime(d, lang),
      time: (d: Date | string | number) => formatTime(d, lang),
      relative: (d: Date | string | number) => formatRelative(d, lang),
      weight: (kg: number) => formatWeight(kg, lang),
      number: (n: number) => formatNumber(n, lang),
      decimal: (n: number, digits = 1) => formatDecimal(n, lang, digits),
      percent: (fraction: number) => formatPercent(fraction, lang),
      /** Relative within 24 h, absolute otherwise (spec §6.6). */
      smartTime: (d: Date | string | number) =>
        isWithin24Hours(d) ? formatRelative(d, lang) : formatDateTime(d, lang),
    }),
    [lang],
  );
}

export type Formatter = ReturnType<typeof useFormat>;
