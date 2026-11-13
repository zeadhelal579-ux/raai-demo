import { useTranslation } from "react-i18next";
import { useFormat } from "./useFormat";

/**
 * Relative time within 24 h, absolute otherwise; the absolute value is always
 * available in the tooltip (`title`) and `dateTime` (spec §6.6).
 */
export function TimeValue({
  value,
  className,
}: {
  value?: string | null;
  className?: string;
}) {
  const f = useFormat();
  if (!value) return <MissingValue />;
  return (
    <time dateTime={value} title={f.dateTime(value)} className={className}>
      {f.smartTime(value)}
    </time>
  );
}

/** A missing value is an em dash with an accessible label, never blank (spec §6.6). */
export function MissingValue({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <span className={className} role="img" aria-label={t("common.noData")}>
      —
    </span>
  );
}
