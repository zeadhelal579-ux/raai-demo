import type { SupportedLanguage } from "./index";

/**
 * The only allowed way to display a date, a timestamp, a relative time, a
 * weight, or a count anywhere in the app (spec §4.6, §6.9, D-018). Digits
 * are always Latin in both languages — Arabic uses `ar-EG-u-nu-latn` so
 * Eastern Arabic-Indic digits never appear next to Latin cattle-tag numbers.
 */

function resolveLocale(lang: SupportedLanguage): string {
  return lang === "ar" ? "ar-EG-u-nu-latn" : "en-GB";
}

/** `20 Sep 2026` / `20 سبتمبر 2026` */
export function formatDate(
  date: Date | string | number,
  lang: SupportedLanguage,
): string {
  const d = new Date(date);
  return new Intl.DateTimeFormat(resolveLocale(lang), {
    day: "numeric",
    month: "short",
    year: "numeric",
    numberingSystem: "latn",
  }).format(d);
}

/** `20 Sep 2026, 21:00` / `20 سبتمبر 2026، 21:00` */
export function formatDateTime(
  date: Date | string | number,
  lang: SupportedLanguage,
): string {
  const d = new Date(date);
  return new Intl.DateTimeFormat(resolveLocale(lang), {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    numberingSystem: "latn",
  }).format(d);
}

/** `21:00` in both languages, 24-hour clock. */
export function formatTime(
  date: Date | string | number,
  lang: SupportedLanguage,
): string {
  const d = new Date(date);
  return new Intl.DateTimeFormat(resolveLocale(lang), {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    numberingSystem: "latn",
  }).format(d);
}

const RELATIVE_UNITS: Array<{
  unit: Intl.RelativeTimeFormatUnit;
  seconds: number;
}> = [
  { unit: "year", seconds: 31536000 },
  { unit: "month", seconds: 2592000 },
  { unit: "day", seconds: 86400 },
  { unit: "hour", seconds: 3600 },
  { unit: "minute", seconds: 60 },
];

/** `12 min ago`, `in 2 days` / `منذ 12 دقيقة`. Falls back to whole seconds ("just now") under a minute. */
export function formatRelative(
  date: Date | string | number,
  lang: SupportedLanguage,
  now: Date = new Date(),
): string {
  const d = new Date(date);
  const diffSeconds = (d.getTime() - now.getTime()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(resolveLocale(lang), {
    numeric: "auto",
    style: "narrow",
  });

  for (const { unit, seconds } of RELATIVE_UNITS) {
    if (Math.abs(diffSeconds) >= seconds) {
      return rtf.format(Math.round(diffSeconds / seconds), unit);
    }
  }
  return rtf.format(Math.round(diffSeconds / 60) || 0, "minute");
}

/** Whether `date` is within the last (or next) 24 hours — the cutoff for showing relative vs. absolute time (§4.6). */
export function isWithin24Hours(
  date: Date | string | number,
  now: Date = new Date(),
): boolean {
  return (
    Math.abs(new Date(date).getTime() - now.getTime()) < 24 * 60 * 60 * 1000
  );
}

/** `412.0 kg` / `412.0 كجم` — one decimal place, unit spelled out in the active language. */
export function formatWeight(kg: number, lang: SupportedLanguage): string {
  const value = new Intl.NumberFormat(resolveLocale(lang), {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
    numberingSystem: "latn",
  }).format(kg);
  return `${value} ${lang === "ar" ? "كجم" : "kg"}`;
}

/** `1,024` in both languages — Latin digits and Latin grouping separators throughout. */
export function formatNumber(n: number, lang: SupportedLanguage): string {
  return new Intl.NumberFormat(resolveLocale(lang), {
    numberingSystem: "latn",
  }).format(n);
}

/** A fixed number of decimals (`9.8`, `2.0`), Latin digits and separators in both languages. */
export function formatDecimal(
  n: number,
  lang: SupportedLanguage,
  fractionDigits = 1,
): string {
  return new Intl.NumberFormat(resolveLocale(lang), {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
    numberingSystem: "latn",
  }).format(n);
}

/** `42%` / `٪42` layout handled by the locale; digits stay Latin. */
export function formatPercent(
  fraction: number,
  lang: SupportedLanguage,
): string {
  return new Intl.NumberFormat(resolveLocale(lang), {
    style: "percent",
    maximumFractionDigits: 0,
    numberingSystem: "latn",
  }).format(fraction);
}
