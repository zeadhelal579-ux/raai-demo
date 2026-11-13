import { QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { useNetworkStore } from "../state/networkStore";

/** True for a real HTTP response (as opposed to a network/timeout failure). */
export function isHttpError(error: unknown): error is { status: number } {
  return isAxiosError(error) && typeof error.response?.status === "number";
}

function statusOf(error: unknown): number | undefined {
  return isAxiosError(error) ? error.response?.status : undefined;
}

/**
 * The one QueryClient for the whole app (spec §4.4). A 4xx (bad request,
 * unauthorized, not found, forbidden) will not fix itself on retry; a 5xx or
 * a network failure might, so those get up to 2 extra attempts.
 */
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 300_000,
      refetchOnWindowFocus: false,
      retry: (count, error) => {
        const status = statusOf(error);
        if (status !== undefined && status < 500) return false;
        return count < 2;
      },
    },
    mutations: { retry: 0 },
  },
});

// The connection badge's tooltip shows when data last arrived. Any successful
// query counts, so it needs no per-feature wiring.
queryClient.getQueryCache().subscribe((event) => {
  if (event.type === "updated" && event.action.type === "success") {
    useNetworkStore.getState().setLastSyncAt(new Date().toISOString());
  }
});
