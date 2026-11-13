import type { ReactNode } from "react";
import { cn } from "./cn";

export interface TimelineEntry {
  id: string;
  timestamp: string;
  title: ReactNode;
  description?: ReactNode;
  tone?: "neutral" | "warning" | "danger";
  /** Wraps the entry in a link (e.g. to the full report) when provided. */
  href?: string;
}

/**
 * Latin digits and a 24-hour clock whatever the browser locale is (spec §4.6).
 * Callers that have the app formatters pass `formatTimestamp` instead.
 */
const DEFAULT_TIMESTAMP_FORMAT = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium",
  timeStyle: "short",
  hour12: false,
  numberingSystem: "latn",
});

const DOT_TONE = {
  neutral: "bg-primary",
  warning: "bg-warning",
  danger: "bg-danger",
} as const;

/** A vertical timeline — the Cow profile's health history, and similar chronological views (§5.6, §7.6). */
export function Timeline({
  entries,
  emptyMessage = "No events yet.",
  formatTimestamp = (iso) => DEFAULT_TIMESTAMP_FORMAT.format(new Date(iso)),
}: {
  entries: TimelineEntry[];
  emptyMessage?: string;
  formatTimestamp?: (iso: string) => string;
}) {
  if (entries.length === 0) {
    return <p className="text-sm text-fg-muted">{emptyMessage}</p>;
  }

  return (
    <ol className="relative border-s border-line ps-4">
      {entries.map((entry) => {
        const body = (
          <>
            <time dateTime={entry.timestamp} className="text-xs text-fg-subtle">
              {formatTimestamp(entry.timestamp)}
            </time>
            <p className="text-sm text-fg">{entry.title}</p>
            {entry.description && (
              <p className="text-xs text-fg-muted">{entry.description}</p>
            )}
          </>
        );
        return (
          <li key={entry.id} className="mb-6 ms-2">
            <span
              className={cn(
                "absolute -start-1.5 mt-1.5 size-3 rounded-full",
                DOT_TONE[entry.tone ?? "neutral"],
              )}
              aria-hidden="true"
            />
            {entry.href ? (
              <a
                href={entry.href}
                className="block rounded-control -m-1 p-1 hover:bg-control"
              >
                {body}
              </a>
            ) : (
              body
            )}
          </li>
        );
      })}
    </ol>
  );
}
