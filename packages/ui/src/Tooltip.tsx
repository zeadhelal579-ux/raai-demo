import * as RadixTooltip from "@radix-ui/react-tooltip";
import type { ReactNode } from "react";
import { cn } from "./cn";

export const TooltipProvider = RadixTooltip.Provider;

export interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  className?: string;
  /** `start`/`end` are logical (they flip in RTL); Radix itself only knows physical sides. */
  side?: "top" | "bottom" | "start" | "end";
}

function resolveSide(
  side: NonNullable<TooltipProps["side"]>,
): "top" | "bottom" | "left" | "right" {
  if (side === "top" || side === "bottom") return side;
  const rtl =
    typeof document !== "undefined" && document.documentElement.dir === "rtl";
  return (side === "end") === rtl ? "left" : "right";
}

/**
 * Opens after 300 ms, closes on Escape, also opens on keyboard focus (Radix
 * defaults). Never the only source of a label — icon buttons also carry aria-label.
 */
export function Tooltip({
  content,
  children,
  className,
  side = "top",
}: TooltipProps) {
  return (
    <RadixTooltip.Root delayDuration={300}>
      <RadixTooltip.Trigger asChild>{children}</RadixTooltip.Trigger>
      <RadixTooltip.Portal>
        <RadixTooltip.Content
          side={resolveSide(side)}
          sideOffset={6}
          className={cn(
            "z-50 max-w-xs rounded-control border border-line-strong bg-raised px-2.5 py-1.5 text-xs text-fg shadow-popover data-[state=delayed-open]:animate-fade-in motion-reduce:animate-none",
            className,
          )}
        >
          {content}
        </RadixTooltip.Content>
      </RadixTooltip.Portal>
    </RadixTooltip.Root>
  );
}
