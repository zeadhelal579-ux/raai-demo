import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { TriangleAlert } from "lucide-react";
import { cn } from "./cn";

export interface EmptyStateProps {
  icon: LucideIcon;
  /** Specific, never "No results" — e.g. "No cows match these filters" (spec §5.6, §6.1). */
  title: ReactNode;
  /** One sentence explaining why it is empty and what to do next. */
  description?: ReactNode;
  action?: ReactNode;
  className?: string;
}

/** A centered column in a card: 48 px icon in a 64 px `bg-raised` circle, H3 title, sentence, optional action. */
export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center gap-3 rounded-card border border-line bg-surface px-6 py-12 text-center",
        className,
      )}
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-raised">
        <Icon
          className="size-12 text-fg-subtle"
          strokeWidth={1.25}
          aria-hidden="true"
        />
      </span>
      <h3 className="text-lg font-semibold leading-7 text-fg">{title}</h3>
      {description && (
        <p className="max-w-md text-sm text-fg-muted">{description}</p>
      )}
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}

export interface ErrorStateProps {
  /** "Couldn't load {thing}" */
  title: ReactNode;
  /** One plain-language sentence — never a raw error message or stack trace. */
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  /** The raw technical message, tucked into a <details> for support/debugging. */
  technicalMessage?: string;
  detailsLabel?: string;
  className?: string;
}

/**
 * Same layout as EmptyState with a `text-danger` TriangleAlert, so a failed
 * request can never be mistaken for "nothing here" (RC6, spec §6.1).
 */
export function ErrorState({
  title,
  description,
  onRetry,
  retryLabel = "Try again",
  technicalMessage,
  detailsLabel = "Technical details",
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center gap-3 rounded-card border border-line bg-surface px-6 py-12 text-center",
        className,
      )}
    >
      <span className="flex size-16 items-center justify-center rounded-full bg-raised">
        <TriangleAlert
          className="size-12 text-danger"
          strokeWidth={1.25}
          aria-hidden="true"
        />
      </span>
      <h3 className="text-lg font-semibold leading-7 text-fg">{title}</h3>
      {description && (
        <p className="max-w-md text-sm text-fg-muted">{description}</p>
      )}
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-2 inline-flex h-11 items-center justify-center rounded-control border border-line-strong bg-control px-4 text-sm font-medium text-fg transition-colors duration-150 ease-standard hover:bg-control-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {retryLabel}
        </button>
      )}
      {technicalMessage && (
        <details className="mt-1 max-w-md text-start">
          <summary className="cursor-pointer text-xs text-fg-muted">
            {detailsLabel}
          </summary>
          <p className="mt-2 break-words font-mono text-xs text-fg-subtle">
            {technicalMessage}
          </p>
        </details>
      )}
    </div>
  );
}
