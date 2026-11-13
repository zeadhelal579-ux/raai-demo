import type { AxiosInstance } from "axios";
import type {
  AlertLevel,
  AlertStatus,
  CameraInfo,
  HealthAlert,
  HealthAlertDecisionRequest,
  HealthAlertDetail,
} from "@raai/types";

/**
 * GET /api/v1/health-alerts?farmId&status — existing path, new shape
 * (`HealthAlert[]`, spec §4.7). ⚠ PROPOSED until Mahmoud confirms.
 */
export async function getHealthAlerts(
  client: AxiosInstance,
  params: { farmId: string; status?: AlertStatus; level?: AlertLevel },
): Promise<HealthAlert[]> {
  const { data } = await client.get<HealthAlert[]>("/api/v1/health-alerts", {
    params,
  });
  return data;
}

/** GET /api/v1/cameras?farmId — ⚠ PROPOSED (spec §4.7). */
export async function getCameras(
  client: AxiosInstance,
  params: { farmId: string },
): Promise<CameraInfo[]> {
  const { data } = await client.get<CameraInfo[]>("/api/v1/cameras", {
    params,
  });
  return data;
}

/** GET /api/v1/health-alerts/{id} — ⚠ PROPOSED: evidence plus weight and activity context. */
export async function getHealthAlert(
  client: AxiosInstance,
  alertId: string,
): Promise<HealthAlertDetail> {
  const { data } = await client.get<HealthAlertDetail>(
    `/api/v1/health-alerts/${alertId}`,
  );
  return data;
}

/**
 * POST /api/v1/health-alerts/{id}/decision — ⚠ PROPOSED, replaces `/status`.
 * `reopen` is the inverse used by the toast's Undo.
 */
export async function decideHealthAlert(
  client: AxiosInstance,
  alertId: string,
  body: HealthAlertDecisionRequest,
): Promise<HealthAlert> {
  const { data } = await client.post<HealthAlert>(
    `/api/v1/health-alerts/${alertId}/decision`,
    body,
  );
  return data;
}
