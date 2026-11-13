import { Children, cloneElement, isValidElement } from "react";
import type { ReactElement, ReactNode } from "react";
import { TrendingDown, TrendingUp } from "lucide-react";
import { Skeleton } from "./Skeleton";
import { cn } from "./cn";

const TONE_VALUE = {
  neutral: "text-fg",
  ok: "text-primary",
  warn: "text-warning",
  danger: "text-danger",
} as const;

export interface StatCardDelta {
  direction: "up" | "down";
  /** Already formatted, e.g. "4%" — callers format with the i18n number helpers. */
  percent: string;
  /** Whether this movement is good news; a rising alert count is `bad` even though it points up. */
  sentiment: "good" | "bad" | "neutral";
  /** Screen-reader words for the direction, localized by the caller (defaults to English). */
  directionLabel?: string;
}

export interface StatCardProps {
  label: ReactNode;
  /** A StatCard ALWAYS renders a value: while loading a skeleton, when absent an em dash with a label — never blank (spec §5.6, §6.6). */
  value?: ReactNode;
  unit?: ReactNode;
  tone?: keyof typeof TONE_VALUE;
  delta?: StatCardDelta;
  footer?: ReactNode;
  isLoading?: boolean;
  /** Accessible text for the em dash shown when `value` is absent (localized by the caller). */
  missingLabel?: string;
  /**
   * Clickable variant: pass a single link element as the only child
   * (`<StatCard asChild …><Link to="…" /></StatCard>`) and it receives the
   * card styling, hover `bg-raised` and a focus ring.
   */
  asChild?: boolean;
  children?: ReactNode;
  className?: string;
}

const DELTA_COLOR = {
  good: "text-primary",
  bad: "text-danger",
  neutral: "text-fg-muted",
} as const;

const CARD_CLASSES =
  "flex flex-col gap-3 rounded-card border border-line bg-surface p-5";
const CLICKABLE_CLASSES =
  "transition-colors duration-150 ease-standard hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

export function StatCard({
  label,
  value,
  unit,
  tone = "neutral",
  delta,
  footer,
  isLoading = false,
  missingLabel = "No data",
  asChild,
  children,
  className,
}: StatCardProps) {
  const hasValue = value !== undefined && value !== null && value !== "";

  const content = (
    <>
      <span className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
        {label}
      </span>
      <div className="flex items-baseline gap-2">
        {isLoading ? (
          <Skeleton className="h-10 w-24" />
        ) : hasValue ? (
          <span
            className={cn(
              "font-mono text-4xl font-semibold leading-none tabular-nums",
              TONE_VALUE[tone],
            )}
          >
            {value}
          </span>
        ) : (
          <span className="font-mono text-4xl font-semibold leading-none text-fg-subtle">
            <span aria-hidden="true">—</span>
            <span className="sr-only">{missingLabel}</span>
          </span>
        )}
        {!isLoading && hasValue && unit && (
          <span className="text-base text-fg-muted">{unit}</span>
        )}
      </div>
      {!isLoading && delta && (
        <span
          className={cn(
            "flex items-center gap-1 text-sm font-medium",
            DELTA_COLOR[delta.sentiment],
          )}
        >
          {delta.direction === "up" ? (
            <TrendingUp className="size-4" aria-hidden="true" />
          ) : (
            <TrendingDown className="size-4" aria-hidden="true" />
          )}
          <span className="tabular-nums">{delta.percent}</span>
          <span className="sr-only">
            {delta.directionLabel ??
              (delta.direction === "up" ? "increase" : "decrease")}
          </span>
        </span>
      )}
      {footer && <span className="text-xs text-fg-muted">{footer}</span>}
    </>
  );

  if (asChild) {
    const child = Children.only(children);
    if (!isValidElement(child)) return null;
    const element = child as ReactElement<{ className?: string }>;
    return cloneElement(
      element,
      {
        className: cn(
          CARD_CLASSES,
          CLICKABLE_CLASSES,
          className,
          element.props.className,
        ),
      },
      content,
    );
  }

  return <div className={cn(CARD_CLASSES, className)}>{content}</div>;
}
