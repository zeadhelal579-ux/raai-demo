import type { ReactNode } from "react";
import { cn } from "./cn";

export function Kbd({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <kbd
      className={cn(
        "rounded-md border border-line-strong bg-control px-1.5 font-mono text-xs text-fg-muted",
        className,
      )}
    >
      {children}
    </kbd>
  );
}
