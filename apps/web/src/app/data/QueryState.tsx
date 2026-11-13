import type { ReactNode } from "react";
import type { UseQueryResult } from "@tanstack/react-query";
import { TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ErrorState } from "@raai/ui";

export interface QueryStateProps<T> {
  query: Pick<
    UseQueryResult<T, unknown>,
    "data" | "isPending" | "isError" | "error" | "refetch"
  >;
  /** Matches the final layout and sizes — no layout shift when data arrives. */
  skeleton: ReactNode;
  /** True when the loaded data should be treated as "nothing here". */
  isEmpty?: (data: T) => boolean;
  empty?: ReactNode;
  /** All of these default to the translated `common.*` strings; override per page only when a more specific message helps. */
  errorTitle?: string;
  errorDescription?: string;
  retryLabel?: string;
  staleWarningTitle?: string;
  staleRetryLabel?: string;
  children: (data: T) => ReactNode;
}

/**
 * The one loading/empty/error wrapper for every query-backed region (spec
 * §6.2, fixes RC6/D-015). An error is NEVER rendered as an empty state, and a
 * background refetch failure never blanks out data the user already has:
 *
 *   1. First load, no data yet             -> `skeleton`
 *   2. Failed and never got data           -> `ErrorState` ("Try again" refetches)
 *   3. Has data, `isEmpty(data)` is true    -> `empty`
 *   4. Has data, background refetch failed -> a small warn banner ABOVE the
 *      still-rendered data, not a replacement for it
 *   5. Has data, healthy                   -> `children(data)`
 *
 * `isFetching` (a background refetch while data is already on screen) is
 * deliberately NOT this component's concern — never re-shows the skeleton
 * for it, per §6.2. A page that wants the small header spinner for it reads
 * `query.isFetching` itself and passes a `Loader2` into its own
 * `<PageHeader actions>`, since PageHeader lives outside QueryState.
 */
export function QueryState<T>({
  query,
  skeleton,
  isEmpty,
  empty,
  errorTitle,
  errorDescription,
  retryLabel,
  staleWarningTitle,
  staleRetryLabel,
  children,
}: QueryStateProps<T>) {
  const { t } = useTranslation();
  if (query.isPending) return <>{skeleton}</>;

  if (query.isError && query.data === undefined) {
    return (
      <ErrorState
        title={errorTitle ?? t("common.errorTitle")}
        description={errorDescription ?? t("common.errorBody")}
        onRetry={() => query.refetch()}
        retryLabel={retryLabel ?? t("common.tryAgain")}
        detailsLabel={t("common.technicalDetails")}
        technicalMessage={
          query.error instanceof Error ? query.error.message : undefined
        }
      />
    );
  }

  const data = query.data as T;

  if (isEmpty?.(data)) return <>{empty}</>;

  return (
    <>
      {query.isError && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-control border border-warning/45 bg-warning/12 px-3 py-2 text-sm text-warning"
        >
          <TriangleAlert className="size-4 shrink-0" aria-hidden="true" />
          <span className="flex-1">
            {staleWarningTitle ?? t("common.staleWarning")}
          </span>
          <button
            type="button"
            onClick={() => query.refetch()}
            className="font-semibold underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {staleRetryLabel ?? t("common.retry")}
          </button>
        </div>
      )}
      {children(data)}
    </>
  );
}
