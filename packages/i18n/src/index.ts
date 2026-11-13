import i18next, { type i18n as I18nInstance } from "i18next";
import { initReactI18next } from "react-i18next";
import en from "./en.json";
import ar from "./ar.json";

export {
  formatDate,
  formatDateTime,
  formatTime,
  formatRelative,
  formatWeight,
  formatDecimal,
  formatNumber,
  formatPercent,
  isWithin24Hours,
} from "./format";

export type SupportedLanguage = "en" | "ar";

export const RTL_LANGUAGES: SupportedLanguage[] = ["ar"];

export function isRtl(lang: string): boolean {
  return RTL_LANGUAGES.includes(lang as SupportedLanguage);
}

/**
 * Initializes the app's i18next instance. `apps/web/src/main.tsx` calls this
 * once during boot (spec §4.5).
 *
 * Configures the default `i18next` singleton (rather than a private
 * `createInstance()`) so that `i18next.changeLanguage()` — called by
 * `uiStore.setLanguage` on every language toggle — reaches the exact same
 * instance every `useTranslation()` call is bound to. Full AR/EN translation
 * with RTL mirroring and locale-aware date/number formatting (`format.ts`,
 * spec §4.6).
 */
export function initI18n(
  defaultLanguage: SupportedLanguage = "en",
): I18nInstance {
  void i18next.use(initReactI18next).init({
    resources: {
      en: { translation: en },
      ar: { translation: ar },
    },
    lng: defaultLanguage,
    fallbackLng: "en",
    interpolation: { escapeValue: false },
    returnNull: false,
  });

  applyDocumentDirection(defaultLanguage);

  return i18next;
}

/** Sets <html lang dir> to match the active language — architecture doc §10 RTL note. */
export function applyDocumentDirection(lang: string): void {
  if (typeof document === "undefined") return;
  document.documentElement.lang = lang;
  document.documentElement.dir = isRtl(lang) ? "rtl" : "ltr";
}
