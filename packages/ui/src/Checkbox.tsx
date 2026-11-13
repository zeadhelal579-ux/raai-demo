import { forwardRef } from "react";
import type { InputHTMLAttributes, ReactNode } from "react";
import { cn } from "./cn";

interface CheckboxRowProps extends Omit<
  InputHTMLAttributes<HTMLInputElement>,
  "type"
> {
  label: ReactNode;
  type?: "checkbox" | "radio";
}

/**
 * A native checkbox/radio sized explicitly (`size-5 accent-primary`) rather
 * than relying on the removed global `min-height` rule (RC8/D-019 — that
 * rule used to inflate every checkbox and radio in the app). Wrapped in a
 * 44px-tall label row so the whole row is the touch target, not just the
 * 20px box.
 */
export const CheckboxRow = forwardRef<HTMLInputElement, CheckboxRowProps>(
  function CheckboxRow({ label, type = "checkbox", className, ...props }, ref) {
    return (
      <label
        className={cn(
          "flex min-h-11 cursor-pointer items-center gap-3 text-sm text-fg",
          className,
        )}
      >
        <input
          ref={ref}
          type={type}
          className="size-5 accent-primary"
          {...props}
        />
        {label}
      </label>
    );
  },
);
