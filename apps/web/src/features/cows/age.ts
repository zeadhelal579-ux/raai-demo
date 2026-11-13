import { useTranslation } from "react-i18next";

/** "3 y 2 m" / "11 m" from a birth date, in the active language (spec §7.6.3). */
export function useAge(): (birthDate?: string) => string {
  const { t } = useTranslation();
  return (birthDate) => {
    if (!birthDate) return t("common.noData");
    const born = new Date(birthDate);
    const now = new Date();
    const months = Math.max(
      0,
      (now.getFullYear() - born.getFullYear()) * 12 +
        (now.getMonth() - born.getMonth()),
    );
    const y = Math.floor(months / 12);
    const m = months % 12;
    return y === 0 ? t("units.ageMonths", { m }) : t("units.age", { y, m });
  };
}
