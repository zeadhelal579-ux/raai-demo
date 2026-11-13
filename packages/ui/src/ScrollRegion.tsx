import type { ReactNode } from "react";
import { cn } from "./cn";

/**
 * A box that scrolls sideways when its content is wider than the screen (a
 * wide table or matrix on a phone). Content that scrolls must be reachable by
 * keyboard (WCAG 2.1.1), so the box itself takes focus and carries a name.
 */
export function ScrollRegion({
  label,
  className,
  children,
}: {
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role="region"
      tabIndex={0}
      aria-label={label}
      className={cn(
        "overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
        className,
      )}
    >
      {children}
    </div>
  );
}
