import type { AxiosInstance } from "axios";
import type {
  Cow,
  CowTimelineEvent,
  CowTimelineEventKind,
  DailyActivity,
  GrowthCurvePoint,
  CowHealthStatus,
  PaginatedResponse,
  Prediction,
} from "@raai/types";

export type CowSort = "attention" | "tag" | "weight" | "age" | "lastSeen";

export interface CowFilters {
  farmId: string;
  q?: string;
  status?: CowHealthStatus;
  breed?: string;
  sort?: CowSort;
  page?: number;
  pageSize?: number;
}

/** GET /api/v1/animals — ⚠ PROPOSED paginated cow list (spec §4.7). */
export async function getCows(
  client: AxiosInstance,
  filters: CowFilters,
): Promise<PaginatedResponse<Cow>> {
  const { data } = await client.get<PaginatedResponse<Cow>>("/api/v1/animals", {
    params: filters,
  });
  return data;
}

/** GET /api/v1/animals/{id} — a cow's full profile. */
export async function getAnimal(
  client: AxiosInstance,
  animalId: string,
): Promise<Cow> {
  const { data } = await client.get<Cow>(`/api/v1/animals/${animalId}`);
  return data;
}

/** GET /api/v1/animals/{id}/history — doc 01 §6 */
export async function getAnimalHistory(
  client: AxiosInstance,
  animalId: string,
): Promise<Prediction[]> {
  const { data } = await client.get<Prediction[]>(
    `/api/v1/animals/${animalId}/history`,
  );
  return data;
}

/** GET /api/v1/animals/{id}/growth-curve?days=90 — oldest point first. */
export async function getGrowthCurve(
  client: AxiosInstance,
  animalId: string,
  days = 90,
): Promise<GrowthCurvePoint[]> {
  const { data } = await client.get<GrowthCurvePoint[]>(
    `/api/v1/animals/${animalId}/growth-curve`,
    { params: { days } },
  );
  return data;
}

/** GET /api/v1/animals/{id}/daily-activity?days=7 — ⚠ PROPOSED, oldest day first. */
export async function getDailyActivity(
  client: AxiosInstance,
  animalId: string,
  days = 7,
): Promise<DailyActivity[]> {
  const { data } = await client.get<DailyActivity[]>(
    `/api/v1/animals/${animalId}/daily-activity`,
    { params: { days } },
  );
  return data;
}

/** GET /api/v1/animals/{id}/timeline?limit=50 — ⚠ PROPOSED, newest first. */
export async function getCowTimeline(
  client: AxiosInstance,
  animalId: string,
  limit = 50,
  kind?: CowTimelineEventKind,
): Promise<CowTimelineEvent[]> {
  const { data } = await client.get<CowTimelineEvent[]>(
    `/api/v1/animals/${animalId}/timeline`,
    { params: kind ? { limit, kind } : { limit } },
  );
  return data;
}

/** POST /api/v1/animals/{id}/notes — ⚠ PROPOSED. */
export async function addCowNote(
  client: AxiosInstance,
  animalId: string,
  text: string,
): Promise<CowTimelineEvent> {
  const { data } = await client.post<CowTimelineEvent>(
    `/api/v1/animals/${animalId}/notes`,
    { text },
  );
  return data;
}
