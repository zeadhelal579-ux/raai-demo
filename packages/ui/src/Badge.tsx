import { cva, type VariantProps } from "class-variance-authority";
import type { ReactNode } from "react";
import { cn } from "./cn";

// eslint-disable-next-line react-refresh/only-export-components
export const badgeVariants = cva(
  "inline-flex h-6 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium",
  {
    variants: {
      tone: {
        ok: "border-primary/40 bg-primary/12 text-primary",
        warn: "border-warning/45 bg-warning/12 text-warning",
        danger: "border-danger/45 bg-danger/12 text-danger",
        info: "border-info/40 bg-info/12 text-info",
        neutral: "border-line-strong bg-control text-fg-muted",
      },
      mono: { true: "font-mono", false: "" },
    },
    defaultVariants: { tone: "neutral", mono: false },
  },
);

export interface BadgeProps extends VariantProps<typeof badgeVariants> {
  children: ReactNode;
  /** Optional leading 6 px dot in the tone color. */
  dot?: boolean;
  /** Optional leading icon (decorative — the text always carries the meaning). */
  icon?: ReactNode;
  className?: string;
}

/**
 * A chip never relies on color alone: it always contains text (spec §5.6).
 * `mono` is for machine pills such as `ready`, `idle`, `cuda:0`.
 */
export function Badge({
  tone,
  mono,
  dot,
  icon,
  children,
  className,
}: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ tone, mono }), className)}>
      {dot && (
        <span
          className="size-1.5 shrink-0 rounded-full bg-current"
          aria-hidden="true"
        />
      )}
      {icon}
      {children}
    </span>
  );
}

const DOT_TONE = {
  online: "bg-primary",
  offline: "bg-fg-subtle",
  degraded: "bg-warning",
  healthy: "bg-primary",
  suspected: "bg-warning",
  sick: "bg-danger",
} as const;

export interface StatusDotProps {
  tone: keyof typeof DOT_TONE;
  /** Visible text label — a color dot alone never carries meaning (spec §6.6). */
  label: ReactNode;
  className?: string;
}

export function StatusDot({ tone, label, className }: StatusDotProps) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-2 text-sm text-fg",
        className,
      )}
    >
      <span
        className={cn("size-2.5 shrink-0 rounded-full", DOT_TONE[tone])}
        aria-hidden="true"
      />
      {label}
    </span>
  );
}
