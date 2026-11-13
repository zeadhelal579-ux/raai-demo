import { useTranslation } from "react-i18next";
import { cn } from "@raai/ui";
import type { ActivityKey } from "@raai/types";
import { ACTIVITY_META, ACTIVITY_ORDER, formatHoursMinutes } from "./activity";

/**
 * A day's minutes as one stacked bar in the activity colors (spec §5.1). The
 * accessible name and tooltip spell the numbers out, so color is never the
 * only signal.
 */
export function ActivityBar({
  minutes,
  className,
  height = "h-2",
}: {
  minutes: Partial<Record<ActivityKey, number>>;
  className?: string;
  height?: string;
}) {
  const { t } = useTranslation();
  const total = ACTIVITY_ORDER.reduce((s, k) => s + (minutes[k] ?? 0), 0);
  if (total === 0) return null;
  const summary = ACTIVITY_ORDER.filter((k) => (minutes[k] ?? 0) > 0)
    .map((k) => `${t(`activity.${k}`)} ${formatHoursMinutes(minutes[k] ?? 0)}`)
    .join(", ");
  return (
    <span
      role="img"
      aria-label={summary}
      title={summary}
      className={cn(
        "flex w-full overflow-hidden rounded-full bg-raised",
        height,
        className,
      )}
    >
      {ACTIVITY_ORDER.map((k) => {
        const m = minutes[k] ?? 0;
        return m > 0 ? (
          <span
            key={k}
            className={ACTIVITY_META[k].bg}
            style={{ width: `${(m / total) * 100}%` }}
          />
        ) : null;
      })}
    </span>
  );
}

/** Legend for the six activity colors: a dot and the name, never color alone. */
export function ActivityLegend({ className }: { className?: string }) {
  const { t } = useTranslation();
  return (
    <ul
      className={cn(
        "flex flex-wrap gap-x-4 gap-y-1 text-xs text-fg-muted",
        className,
      )}
    >
      {ACTIVITY_ORDER.map((k) => (
        <li key={k} className="inline-flex items-center gap-1.5">
          <span
            className={cn("size-2.5 rounded-full", ACTIVITY_META[k].bg)}
            aria-hidden="true"
          />
          {t(`activity.${k}`)}
        </li>
      ))}
    </ul>
  );
}
