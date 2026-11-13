import { cloneElement, isValidElement, useId } from "react";
import type { ReactElement, ReactNode } from "react";
import { CircleAlert } from "lucide-react";
import { cn } from "./cn";

export interface FieldProps {
  label: ReactNode;
  helperText?: ReactNode;
  error?: string;
  required?: boolean;
  /** Visible suffix for required fields; pass the localized string (default English). */
  requiredLabel?: string;
  className?: string;
  /** A single form control element (Input, Textarea, a native select, etc.). */
  children: ReactElement<{
    id?: string;
    "aria-describedby"?: string;
    "aria-invalid"?: boolean;
  }>;
}

/**
 * Wraps one control with a visible label, optional helper text and an error
 * line. Required fields show a visible "(required)" suffix rather than only
 * an asterisk (§5.6). The error line has role="alert" and is linked to the
 * control with aria-describedby so screen readers announce it.
 */
export function Field({
  label,
  helperText,
  error,
  required,
  requiredLabel = "(required)",
  className,
  children,
}: FieldProps) {
  const controlId = useId();
  const helperId = useId();
  const errorId = useId();
  const describedBy =
    [helperText ? helperId : null, error ? errorId : null]
      .filter(Boolean)
      .join(" ") || undefined;

  const control = isValidElement(children)
    ? cloneElement(children, {
        id: children.props.id ?? controlId,
        "aria-describedby": describedBy,
        "aria-invalid": Boolean(error),
      })
    : children;

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <label
        htmlFor={children.props.id ?? controlId}
        className="text-sm font-medium text-fg"
      >
        {label}
        {required && (
          <span className="ms-1 font-normal text-fg-subtle">
            {requiredLabel}
          </span>
        )}
      </label>
      {control}
      {helperText && !error && (
        <p id={helperId} className="text-sm text-fg-subtle">
          {helperText}
        </p>
      )}
      {error && (
        <p
          id={errorId}
          role="alert"
          className="flex items-center gap-1.5 text-sm text-danger"
        >
          <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
          {error}
        </p>
      )}
    </div>
  );
}
