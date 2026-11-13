import { useTranslation } from "react-i18next";
import { formatNumber, type SupportedLanguage } from "@raai/i18n";
import type { AlertReason } from "@raai/types";

/**
 * Renders an `AlertReason` through its Appendix A.2 template. Every numeric
 * param is formatted through `format.ts` first, so the sentence reads in Latin
 * digits in both languages (spec §4.6, D-018) — i18next only ever sees strings.
 */
export function useReasonText(): (reason: AlertReason) => string {
  const { t, i18n } = useTranslation();
  const lang = (i18n.language === "ar" ? "ar" : "en") as SupportedLanguage;

  return (reason) => {
    const params: Record<string, string> = {};
    for (const [key, value] of Object.entries(reason.params ?? {})) {
      params[key] =
        typeof value === "number" ? formatNumber(value, lang) : String(value);
    }
    return t(`alertReason.${reason.code}`, params);
  };
}
