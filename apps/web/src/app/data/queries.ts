import { useQuery, keepPreviousData } from "@tanstack/react-query";
import {
  getCameraConfigs,
  getCameras,
  getDashboardStats,
  getDatasets,
  getDevices,
  getExperimentDetail,
  getExperiments,
  getFarmDailyVitals,
  getHealthAlerts,
  getHealthSummary,
  getModelRegistry,
  getServers,
  getSystemLogs,
  getAdminUsers,
} from "@raai/api-client";
import type { AlertStatus } from "@raai/types";
import { apiClient } from "./apiClient";
import { qk } from "./queryKeys";

/**
 * Query hooks shared by several pages (Dashboard, Farms, Devices, the shell's
 * bell). Page-specific queries live next to their page. Polling runs only
 * while the tab is visible (`refetchIntervalInBackground` stays false, spec
 * §4.4): alerts, cameras and servers every 30 s, dashboard summaries every 60 s.
 */
const THIRTY_SECONDS = 30_000;
const SIXTY_SECONDS = 60_000;

export function useDashboardStats(farmId: string) {
  return useQuery({
    queryKey: qk.dashboardStats(farmId),
    queryFn: () => getDashboardStats(apiClient, farmId),
    enabled: Boolean(farmId),
    refetchInterval: SIXTY_SECONDS,
  });
}

export function useHealthSummary(farmId: string, date: string) {
  return useQuery({
    queryKey: qk.healthSummary(farmId, date),
    queryFn: () => getHealthSummary(apiClient, farmId, date),
    enabled: Boolean(farmId),
    refetchInterval: SIXTY_SECONDS,
    placeholderData: keepPreviousData,
  });
}

export function useDailyVitals(farmId: string, date: string) {
  return useQuery({
    queryKey: qk.dailyVitals(farmId, date),
    queryFn: () => getFarmDailyVitals(apiClient, farmId, date),
    enabled: Boolean(farmId),
    refetchInterval: SIXTY_SECONDS,
    placeholderData: keepPreviousData,
  });
}

/** `status` omitted → every alert of the farm; the Alerts page splits them into tabs client-side. */
export function useAlerts(farmId: string, status?: AlertStatus) {
  return useQuery({
    queryKey: qk.alerts(farmId, status),
    queryFn: () => getHealthAlerts(apiClient, { farmId, status }),
    enabled: Boolean(farmId),
    refetchInterval: THIRTY_SECONDS,
  });
}

export function useCameras(farmId: string) {
  return useQuery({
    queryKey: qk.cameras(farmId),
    queryFn: () => getCameras(apiClient, { farmId }),
    enabled: Boolean(farmId),
    refetchInterval: THIRTY_SECONDS,
  });
}

export function useServers(farmId: string) {
  return useQuery({
    queryKey: qk.servers(farmId),
    queryFn: () => getServers(apiClient, farmId),
    enabled: Boolean(farmId),
    refetchInterval: THIRTY_SECONDS,
  });
}

// ---------------------------------------------------------------------------
// Research and Admin workspaces. Read once per visit; the pages refetch
// explicitly after a write instead of polling.
// ---------------------------------------------------------------------------

export function useExperiments() {
  return useQuery({
    queryKey: qk.experiments(),
    queryFn: () => getExperiments(apiClient),
  });
}

export function useExperiment(id: string | undefined) {
  return useQuery({
    queryKey: qk.experiment(id ?? ""),
    queryFn: () => getExperimentDetail(apiClient, id ?? ""),
    enabled: Boolean(id),
    retry: false,
  });
}

export function useDatasets() {
  return useQuery({
    queryKey: qk.datasets(),
    queryFn: () => getDatasets(apiClient),
  });
}

export function useModels() {
  return useQuery({
    queryKey: qk.models(),
    queryFn: () => getModelRegistry(apiClient),
  });
}

export function useAdminUsers() {
  return useQuery({
    queryKey: qk.users(),
    queryFn: () => getAdminUsers(apiClient),
  });
}

/** Every registered edge device across all farms (the Admin view, not one farm's). */
export function useEdgeDevices() {
  return useQuery({
    queryKey: qk.edgeDevices(),
    queryFn: () => getDevices(apiClient),
  });
}

export function useCameraConfigs() {
  return useQuery({
    queryKey: qk.cameraConfigs(),
    queryFn: () => getCameraConfigs(apiClient),
  });
}

export function useSystemLogs() {
  return useQuery({
    queryKey: qk.systemLogs(),
    queryFn: () => getSystemLogs(apiClient),
  });
}
