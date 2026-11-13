import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { cn } from "./cn";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

export interface SegmentedControlProps<T extends string> {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (value: T) => void;
  "aria-label": string;
  className?: string;
}

/**
 * Single choice among 2–4 options (date range, live/recorded, EN/AR report
 * language). Same look as the Tabs list; `role="radiogroup"` with roving
 * tabindex and arrow-key selection (spec §5.6).
 */
export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
  className,
  ...props
}: SegmentedControlProps<T>) {
  const refs = useRef<Array<HTMLButtonElement | null>>([]);

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const forward = ["ArrowRight", "ArrowDown"];
    const backward = ["ArrowLeft", "ArrowUp"];
    if (![...forward, ...backward].includes(event.key)) return;

    event.preventDefault();
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    // In RTL the visual "next" option is to the left, so ArrowLeft advances.
    const isNext = rtl
      ? event.key === "ArrowLeft" || event.key === "ArrowDown"
      : forward.includes(event.key);
    const current = options.findIndex((o) => o.value === value);
    const nextIndex =
      (current + (isNext ? 1 : -1) + options.length) % options.length;
    onChange(options[nextIndex].value);
    refs.current[nextIndex]?.focus();
  }

  return (
    <div
      role="radiogroup"
      onKeyDown={handleKeyDown}
      className={cn(
        "inline-flex max-w-full flex-wrap gap-0.5 rounded-control bg-control p-1",
        className,
      )}
      {...props}
    >
      {options.map((option, index) => {
        const active = option.value === value;
        return (
          <button
            key={option.value}
            ref={(el) => {
              refs.current[index] = el;
            }}
            type="button"
            role="radio"
            aria-checked={active}
            tabIndex={active ? 0 : -1}
            onClick={() => onChange(option.value)}
            className={cn(
              "h-9 rounded-md px-3 text-sm font-medium transition-colors duration-150 ease-standard",
              "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
              active ? "bg-raised text-fg" : "text-fg-muted hover:text-fg",
            )}
          >
            {option.label}
          </button>
        );
      })}
    </div>
  );
}
