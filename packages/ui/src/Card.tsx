import type { HTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

/** `rounded-card border border-line bg-surface` — cards carry structure with borders, never shadows (spec §5.3). */
export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn("rounded-card border border-line bg-surface", className)}
      {...props}
    />
  );
}

export interface PanelProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  "title"
> {
  /** Eyebrow title at the start edge of the header row. */
  title: ReactNode;
  /** Optional pill or action buttons at the end edge. */
  actions?: ReactNode;
  /** Pass `false` for edge-to-edge content such as a table or a map. */
  padded?: boolean;
}

/** A Card with a `bg-raised` header row — eyebrow title at the start, optional pill/actions at the end (spec §5.6, ref. S03). */
export function Panel({
  title,
  actions,
  padded = true,
  className,
  children,
  ...props
}: PanelProps) {
  return (
    <Card className={cn("flex flex-col overflow-hidden", className)} {...props}>
      <div className="flex h-12 shrink-0 items-center justify-between gap-3 border-b border-line bg-raised px-5">
        <h2 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
          {title}
        </h2>
        {actions && <div className="flex items-center gap-2">{actions}</div>}
      </div>
      <div className={cn("flex-1", padded && "p-5")}>{children}</div>
    </Card>
  );
}
