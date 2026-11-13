import { forwardRef, useState } from "react";
import type { InputHTMLAttributes } from "react";
import { Eye, EyeOff, Search, X } from "lucide-react";
import { cn } from "./cn";

export const inputClassName =
  "h-11 w-full rounded-control border border-field bg-sunken px-3 text-base text-fg placeholder:text-fg-subtle focus-visible:border-primary focus-visible:outline-2 focus-visible:outline-primary aria-[invalid=true]:border-danger disabled:opacity-50";

export const Input = forwardRef<
  HTMLInputElement,
  InputHTMLAttributes<HTMLInputElement>
>(function Input({ className, ...props }, ref) {
  return (
    <input ref={ref} className={cn(inputClassName, className)} {...props} />
  );
});

/** Password field with a Show/Hide reveal toggle at the end edge (§5.6, §7.1). */
export const PasswordInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & {
    showLabel: string;
    hideLabel: string;
  }
>(function PasswordInput({ className, showLabel, hideLabel, ...props }, ref) {
  const [revealed, setRevealed] = useState(false);
  return (
    <div className="relative">
      <input
        ref={ref}
        type={revealed ? "text" : "password"}
        className={cn(inputClassName, "pe-11", className)}
        {...props}
      />
      {/*
        The accessible name ("Show password" / "Hide password") comes from visually
        hidden TEXT, not an aria-label attribute. Same name for assistive tech, but
        a `getByLabel("Password")` lookup (which also matches aria-label attributes)
        then finds only the input — the provided e2e login helper depends on that.
      */}
      <button
        type="button"
        onClick={() => setRevealed((v) => !v)}
        aria-pressed={revealed}
        className="absolute inset-y-0 end-0 flex w-11 items-center justify-center text-fg-muted hover:text-fg focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        {revealed ? (
          <EyeOff className="size-4" aria-hidden="true" />
        ) : (
          <Eye className="size-4" aria-hidden="true" />
        )}
        <span className="sr-only">{revealed ? hideLabel : showLabel}</span>
      </button>
    </div>
  );
});

/** Search field: leading Search icon, trailing clear button when non-empty (§5.6, §6.5). */
export const SearchInput = forwardRef<
  HTMLInputElement,
  Omit<InputHTMLAttributes<HTMLInputElement>, "type" | "value" | "onChange"> & {
    value: string;
    onChange: (value: string) => void;
    clearLabel: string;
  }
>(function SearchInput(
  { className, value, onChange, clearLabel, ...props },
  ref,
) {
  return (
    <div className="relative">
      <Search
        className="pointer-events-none absolute inset-y-0 start-3 my-auto size-4 text-fg-subtle"
        aria-hidden="true"
      />
      <input
        ref={ref}
        type="search"
        enterKeyHint="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={cn(
          inputClassName,
          "ps-9",
          value ? "pe-9" : undefined,
          className,
        )}
        {...props}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label={clearLabel}
          className="absolute inset-y-0 end-0 flex w-9 items-center justify-center text-fg-muted hover:text-fg"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
});
