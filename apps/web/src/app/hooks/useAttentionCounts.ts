import { useQuery } from "@tanstack/react-query";
import { getCameras, getHealthAlerts } from "@raai/api-client";
import type { CameraInfo, HealthAlert } from "@raai/types";
import { apiClient } from "../data/apiClient";
import { qk } from "../data/queryKeys";
import { useActiveFarm } from "./useActiveFarm";

export interface AttentionCounts {
  pendingAlerts: HealthAlert[];
  deviceIssues: CameraInfo[];
  /** pendingAlerts + deviceIssues — the bell badge. */
  total: number;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
}

/**
 * Feeds the top-bar bell AND the sidebar badges from the same two queries
 * (spec §4.3: "Data comes from the alerts and cameras queries (no new
 * endpoint)"), so React Query dedups them into one request each. An error is
 * surfaced as `isError` — never silently turned into a zero count (RC6).
 */
export function useAttentionCounts(): AttentionCounts {
  const { farm } = useActiveFarm();
  const farmId = farm?.id ?? "";

  const alerts = useQuery({
    queryKey: qk.alerts(farmId, "pending_review"),
    queryFn: () =>
      getHealthAlerts(apiClient, { farmId, status: "pending_review" }),
    enabled: Boolean(farmId),
    refetchInterval: 30_000,
  });
  const cameras = useQuery({
    queryKey: qk.cameras(farmId),
    queryFn: () => getCameras(apiClient, { farmId }),
    enabled: Boolean(farmId),
    refetchInterval: 30_000,
  });

  const pendingAlerts = (alerts.data ?? []).filter(
    (a) => a.status === "pending_review",
  );
  const deviceIssues = (cameras.data ?? []).filter(
    (c) => c.status !== "online",
  );

  return {
    pendingAlerts,
    deviceIssues,
    total: pendingAlerts.length + deviceIssues.length,
    isLoading: Boolean(farmId) && (alerts.isPending || cameras.isPending),
    isError: alerts.isError || cameras.isError,
    refetch: () => {
      void alerts.refetch();
      void cameras.refetch();
    },
  };
}
