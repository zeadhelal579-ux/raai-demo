import { describe, expect, it } from "vitest";
import {
  formatDate,
  formatDateTime,
  formatDecimal,
  formatNumber,
  formatPercent,
  formatRelative,
  formatWeight,
  isWithin24Hours,
} from "./format";

const FIXED_DATE = new Date(2026, 8, 20, 21, 0);
const NOW = new Date(2026, 8, 20, 20, 48); // 12 minutes before FIXED_DATE

describe("format.ts", () => {
  it("formats dates in both locales with Latin digits", () => {
    expect(formatDate(FIXED_DATE, "en")).toMatchSnapshot();
    expect(formatDate(FIXED_DATE, "ar")).toMatchSnapshot();
  });

  it("formats date-times in both locales, 24-hour clock", () => {
    expect(formatDateTime(FIXED_DATE, "en")).toMatchSnapshot();
    expect(formatDateTime(FIXED_DATE, "ar")).toMatchSnapshot();
  });

  it("formats relative time in both locales", () => {
    expect(formatRelative(FIXED_DATE, "en", NOW)).toMatchSnapshot();
    expect(formatRelative(FIXED_DATE, "ar", NOW)).toMatchSnapshot();
  });

  it("formats weight with the localized unit", () => {
    expect(formatWeight(412, "en")).toBe("412.0 kg");
    expect(formatWeight(412, "ar")).toBe("412.0 كجم");
  });

  it("never emits Eastern Arabic-Indic digits in Arabic", () => {
    const arabicIndicDigits = /[\u0660-\u0669]/;
    expect(formatDate(FIXED_DATE, "ar")).not.toMatch(arabicIndicDigits);
    expect(formatDateTime(FIXED_DATE, "ar")).not.toMatch(arabicIndicDigits);
    expect(formatNumber(1024, "ar")).not.toMatch(arabicIndicDigits);
    expect(formatWeight(412, "ar")).not.toMatch(arabicIndicDigits);
  });

  it("formats large numbers with grouping separators in both locales", () => {
    expect(formatNumber(1024, "en")).toBe("1,024");
    expect(formatNumber(1024, "ar")).toBe("1,024");
  });

  it("formats percentages", () => {
    expect(formatPercent(0.42, "en")).toBe("42%");
  });

  it("classifies a 12-minute-old timestamp as within 24 hours, and an 8-day-old one as not", () => {
    expect(isWithin24Hours(FIXED_DATE, NOW)).toBe(true);
    const eightDaysBefore = new Date(NOW.getTime() - 8 * 24 * 60 * 60 * 1000);
    expect(isWithin24Hours(eightDaysBefore, NOW)).toBe(false);
  });
});

describe("formatDecimal", () => {
  it("always shows the same number of decimals, with Latin digits in both languages", () => {
    expect(formatDecimal(3, "en")).toBe("3.0");
    expect(formatDecimal(3, "ar")).toBe("3.0");
    expect(formatDecimal(2.14, "en")).toBe("2.1");
    expect(formatDecimal(1234.5, "en", 2)).toBe("1,234.50");
    expect(formatDecimal(9.8, "ar")).not.toMatch(/[\u0660-\u0669]/);
  });
});
