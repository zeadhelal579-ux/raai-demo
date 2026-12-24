import type { AxiosInstance } from "axios";
import type { Farm, FarmDailyVitals, HealthSummary } from "@raai/types";

export interface DashboardStats {
  totalAnimals: number;
  measuredAnimals?: number;
  avgWeightKg?: number;
  activeAlerts?: number;
  weightTrend: Array<{ date: string; avgWeightKg: number }>;
  postureSplit: Array<{ posture: string; count: number }>;
}

/** GET /api/v1/farms/ — doc 01 §6 */
export async function getFarms(client: AxiosInstance): Promise<Farm[]> {
  const { data } = await client.get<Farm[]>("/api/v1/farms");
  return data;
}

/** GET /api/v1/farms/{id} — doc 01 §6 */
export async function getFarm(
  client: AxiosInstance,
  farmId: string,
): Promise<Farm> {
  const { data } = await client.get<Farm>(`/api/v1/farms/${farmId}`);
  return data;
}

/** POST /api/v1/farms/ — doc 01 §6 (Admin Panel / onboarding wizard) */
export async function createFarm(
  client: AxiosInstance,
  body: Pick<Farm, "name" | "location" | "contactInfo">,
): Promise<Farm> {
  const { data } = await client.post<Farm>("/api/v1/farms", body);
  return data;
}

/** PUT /api/v1/farms/{id} — doc 01 §6 */
export async function updateFarm(
  client: AxiosInstance,
  farmId: string,
  body: Partial<Pick<Farm, "name" | "location" | "contactInfo">>,
): Promise<Farm> {
  const { data } = await client.put<Farm>(`/api/v1/farms/${farmId}`, body);
  return data;
}

/** GET /api/v1/farms/{id}/dashboard-stats — doc 01 §6, cached 5min in Redis (doc 02 §3.3) */
export async function getDashboardStats(
  client: AxiosInstance,
  farmId: string,
): Promise<DashboardStats> {
  const { data } = await client.get<DashboardStats>(
    `/api/v1/farms/${farmId}/dashboard-stats`,
  );
  return data;
}

/** GET /api/v1/farms/{id}/health-summary?date= — ⚠ PROPOSED (spec §4.7). */
export async function getHealthSummary(
  client: AxiosInstance,
  farmId: string,
  date: string,
): Promise<HealthSummary> {
  const { data } = await client.get<HealthSummary>(
    `/api/v1/farms/${farmId}/health-summary`,
    { params: { date } },
  );
  return data;
}

/** GET /api/v1/farms/{id}/daily-vitals?date= — ⚠ PROPOSED (spec §4.7). */
export async function getFarmDailyVitals(
  client: AxiosInstance,
  farmId: string,
  date: string,
): Promise<FarmDailyVitals> {
  const { data } = await client.get<FarmDailyVitals>(
    `/api/v1/farms/${farmId}/daily-vitals`,
    { params: { date } },
  );
  return data;
}
