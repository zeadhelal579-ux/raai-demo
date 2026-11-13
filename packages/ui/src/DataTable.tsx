import { useMemo, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ChevronsUpDown,
  Inbox,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Button } from "./Button";
import { EmptyState, ErrorState } from "./EmptyState";
import { Select } from "./Select";
import { Skeleton } from "./Skeleton";
import { cn } from "./cn";

export interface DataTableColumn<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number;
  /** Numeric columns are end-aligned with tabular numerals — header and cells alike (spec §5.6). */
  numeric?: boolean;
  /** Kept for API compatibility; prefer `numeric`. Header and cells always share this alignment. */
  align?: "start" | "end" | "center";
  /** Tailwind width class for this column's loading skeleton, e.g. `w-24`. */
  skeletonWidth?: string;
}

export interface DataTablePagination {
  /** 1-based. */
  page: number;
  pageSize: number;
  total: number;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
}

export interface DataTableLabels {
  /** "Showing 1–50 of 214" */
  showing: (from: number, to: number, total: number) => string;
  previous: string;
  next: string;
  rowsPerPage: string;
  /** Header text for the trailing chevron column of clickable rows (screen readers only). */
  actions: string;
}

const DEFAULT_LABELS: DataTableLabels = {
  showing: (from, to, total) => `Showing ${from}–${to} of ${total}`,
  previous: "Previous",
  next: "Next",
  rowsPerPage: "Rows per page",
  actions: "Actions",
};

export interface DataTableError {
  title: string;
  description?: string;
  technicalMessage?: string;
}

export interface DataTableProps<T> {
  columns: DataTableColumn<T>[];
  rows: T[];
  getRowId: (row: T) => string;
  /** Makes rows keyboard-focusable; Enter/Space opens. A trailing chevron marks them as clickable. */
  onRowClick?: (row: T) => void;
  isLoading?: boolean;
  /** In-table error state with Retry (RC6: an error is never rendered as an empty result). */
  error?: DataTableError | null;
  onRetry?: () => void;
  retryLabel?: string;
  /** Specific copy, never "No results". */
  emptyMessage?: string;
  emptyDescription?: string;
  emptyIcon?: LucideIcon;
  emptyAction?: ReactNode;
  pagination?: DataTablePagination;
  labels?: Partial<DataTableLabels>;
  /** Screen-reader caption — every table needs one even with a visible PageHeader above it. */
  caption?: string;
  className?: string;
}

const NUMBER_FORMAT = new Intl.NumberFormat("en-GB", {
  numberingSystem: "latn",
});

function alignClass(column: {
  numeric?: boolean;
  align?: "start" | "end" | "center";
}): string {
  if (column.numeric) return "text-end tabular-nums";
  if (column.align === "end") return "text-end";
  if (column.align === "center") return "text-center";
  return "text-start";
}

/**
 * Shared table for Predictions, Cows, Devices, Reports, Experiments, Users…
 * (spec §5.6, §6.5). Upgraded in place: `columns`, `rows`, `isLoading` and
 * `emptyMessage` keep their meaning; everything else is additive. Sorting is
 * client-side over the rows it is given (page-local when the API paginates).
 */
export function DataTable<T>({
  columns,
  rows,
  getRowId,
  onRowClick,
  isLoading = false,
  error = null,
  onRetry,
  retryLabel,
  emptyMessage = "Nothing to show yet",
  emptyDescription,
  emptyIcon = Inbox,
  emptyAction,
  pagination,
  labels,
  caption,
  className,
}: DataTableProps<T>) {
  const text = { ...DEFAULT_LABELS, ...labels };
  const [sortKey, setSortKey] = useState<string | null>(null);
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");

  const sortedRows = useMemo(() => {
    if (!sortKey) return rows;
    const column = columns.find((c) => c.key === sortKey);
    if (!column?.sortValue) return rows;
    const value = column.sortValue;
    return [...rows].sort((a, b) => {
      const av = value(a);
      const bv = value(b);
      if (av < bv) return sortDir === "asc" ? -1 : 1;
      if (av > bv) return sortDir === "asc" ? 1 : -1;
      return 0;
    });
  }, [rows, sortKey, sortDir, columns]);

  function toggleSort(column: DataTableColumn<T>) {
    if (!column.sortValue) return;
    if (sortKey === column.key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(column.key);
      setSortDir("asc");
    }
  }

  function handleRowKeyDown(event: KeyboardEvent<HTMLTableRowElement>, row: T) {
    // Only when the row itself is focused — Enter on a nested link/button must not also open the row.
    if (event.target !== event.currentTarget) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      onRowClick?.(row);
    }
  }

  if (error) {
    return (
      <ErrorState
        title={error.title}
        description={error.description}
        technicalMessage={error.technicalMessage}
        onRetry={onRetry}
        retryLabel={retryLabel}
        className={className}
      />
    );
  }

  if (!isLoading && rows.length === 0) {
    return (
      <EmptyState
        icon={emptyIcon}
        title={emptyMessage}
        description={emptyDescription}
        action={emptyAction}
        className={className}
      />
    );
  }

  const total = pagination?.total ?? rows.length;
  const from = pagination ? (pagination.page - 1) * pagination.pageSize + 1 : 1;
  const to = pagination
    ? Math.min(pagination.page * pagination.pageSize, total)
    : rows.length;
  const lastPage = pagination
    ? Math.max(1, Math.ceil(total / pagination.pageSize))
    : 1;
  const clickable = Boolean(onRowClick);
  const stickyFirst = "max-md:sticky max-md:start-0 max-md:z-[1]";

  return (
    <div
      className={cn(
        "overflow-hidden rounded-card border border-line bg-surface",
        className,
      )}
    >
      {/* A scrolling region must be reachable by keyboard (WCAG 2.1.1), so it is a labelled, focusable region. */}
      <div
        className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        tabIndex={0}
        role="region"
        aria-label={caption}
      >
        <table className="w-full border-collapse text-sm">
          {caption && <caption className="sr-only">{caption}</caption>}
          <thead>
            <tr>
              {columns.map((column, index) => {
                const sorted = sortKey === column.key;
                const ariaSort = column.sortValue
                  ? sorted
                    ? sortDir === "asc"
                      ? "ascending"
                      : "descending"
                    : "none"
                  : undefined;
                return (
                  <th
                    key={column.key}
                    scope="col"
                    aria-sort={ariaSort}
                    className={cn(
                      "sticky top-0 h-11 bg-raised px-4 text-xs font-semibold uppercase tracking-wider text-fg-muted",
                      alignClass(column),
                      index === 0 && stickyFirst,
                    )}
                  >
                    {column.sortValue ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(column)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-control uppercase tracking-wider hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                          (column.numeric || column.align === "end") &&
                            "flex-row-reverse",
                        )}
                      >
                        {column.header}
                        {sorted ? (
                          sortDir === "asc" ? (
                            <ChevronUp
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          ) : (
                            <ChevronDown
                              className="size-3.5"
                              aria-hidden="true"
                            />
                          )
                        ) : (
                          <ChevronsUpDown
                            className="size-3.5 opacity-40"
                            aria-hidden="true"
                          />
                        )}
                      </button>
                    ) : (
                      column.header
                    )}
                  </th>
                );
              })}
              {clickable && (
                <th
                  scope="col"
                  className="sticky top-0 h-11 w-10 bg-raised px-2"
                >
                  <span className="sr-only">{text.actions}</span>
                </th>
              )}
            </tr>
          </thead>
          <tbody>
            {isLoading
              ? Array.from({ length: 6 }).map((_, rowIndex) => (
                  <tr key={rowIndex} className="h-14 border-t border-line">
                    {columns.map((column, index) => (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4",
                          index === 0 && `${stickyFirst} bg-surface`,
                        )}
                      >
                        <Skeleton
                          className={cn(
                            "h-4",
                            column.skeletonWidth ?? "w-3/4",
                            column.numeric && "ms-auto",
                          )}
                        />
                      </td>
                    ))}
                    {clickable && <td className="px-2" />}
                  </tr>
                ))
              : sortedRows.map((row) => (
                  <tr
                    key={getRowId(row)}
                    onClick={clickable ? () => onRowClick?.(row) : undefined}
                    onKeyDown={
                      clickable ? (e) => handleRowKeyDown(e, row) : undefined
                    }
                    tabIndex={clickable ? 0 : undefined}
                    className={cn(
                      "h-14 border-t border-line text-fg hover:bg-raised/60",
                      clickable &&
                        "cursor-pointer focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary",
                    )}
                  >
                    {columns.map((column, index) => (
                      <td
                        key={column.key}
                        className={cn(
                          "px-4",
                          alignClass(column),
                          index === 0 && `${stickyFirst} bg-surface`,
                        )}
                      >
                        {column.render(row)}
                      </td>
                    ))}
                    {clickable && (
                      <td className="px-2 text-fg-subtle" aria-hidden="true">
                        <ChevronRight className="size-4 rtl:-scale-x-100" />
                      </td>
                    )}
                  </tr>
                ))}
          </tbody>
        </table>
      </div>

      {pagination && !isLoading && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-surface px-4 py-3">
          <p className="text-sm text-fg-muted tabular-nums">
            {text.showing(from, to, total)}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {pagination.onPageSizeChange && (
              <label className="flex items-center gap-2 text-sm text-fg-muted">
                {text.rowsPerPage}
                <Select
                  value={pagination.pageSize}
                  onChange={(e) =>
                    pagination.onPageSizeChange?.(Number(e.target.value))
                  }
                  className="w-24"
                >
                  {(pagination.pageSizeOptions ?? [25, 50, 100]).map((size) => (
                    <option key={size} value={size}>
                      {NUMBER_FORMAT.format(size)}
                    </option>
                  ))}
                </Select>
              </label>
            )}
            <Button
              variant="secondary"
              disabled={pagination.page <= 1}
              onClick={() => pagination.onPageChange(pagination.page - 1)}
            >
              {text.previous}
            </Button>
            <Button
              variant="secondary"
              disabled={pagination.page >= lastPage}
              onClick={() => pagination.onPageChange(pagination.page + 1)}
            >
              {text.next}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
