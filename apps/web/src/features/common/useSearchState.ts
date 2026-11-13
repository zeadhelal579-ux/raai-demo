import { useCallback, useMemo, useTransition } from "react";
import { useSearchParams } from "react-router-dom";

/**
 * Filter, search, sort and page state live in the URL query string, so a view
 * is shareable and Back restores it (spec §6.5). Values equal to their
 * default are dropped from the URL; writes use `replace` so typing in a
 * search box does not fill the history; `useTransition` keeps typing snappy
 * on long lists.
 */
export function useSearchState<T extends Record<string, string>>(defaults: T) {
  const [params, setParams] = useSearchParams();
  const [isPending, startTransition] = useTransition();

  const values = useMemo(() => {
    const out: Record<string, string> = {};
    for (const key of Object.keys(defaults)) {
      out[key] = params.get(key) ?? defaults[key];
    }
    return out as T;
  }, [params, defaults]);

  const update = useCallback(
    (patch: Partial<Record<keyof T | string, string | null>>) => {
      startTransition(() => {
        setParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            for (const [key, value] of Object.entries(patch)) {
              if (
                value === null ||
                value === undefined ||
                value === (defaults as Record<string, string>)[key]
              ) {
                next.delete(key);
              } else {
                next.set(key, value);
              }
            }
            return next;
          },
          { replace: true },
        );
      });
    },
    [defaults, setParams],
  );

  return { values, update, isPending };
}
