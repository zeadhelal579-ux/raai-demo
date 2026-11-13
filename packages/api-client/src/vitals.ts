import type { AxiosInstance } from "axios";
import type { HealthStatus, PaginatedResponse, VitalsRow } from "@raai/types";

export interface VitalsFilters {
  farmId: string;
  /** `YYYY-MM-DD`, inclusive. */
  from?: string;
  to?: string;
  animalId?: string;
  /** Tag or body-number search. */
  q?: string;
  status?: HealthStatus;
  deviationsOnly?: boolean;
  page?: number;
  pageSize?: number;
}

/** GET /api/v1/vitals — ⚠ PROPOSED per-cow daily vitals log (spec §4.7, §7.6.1). */
export async function getVitals(
  client: AxiosInstance,
  filters: VitalsFilters,
): Promise<PaginatedResponse<VitalsRow>> {
  const { data } = await client.get<PaginatedResponse<VitalsRow>>(
    "/api/v1/vitals",
    { params: filters },
  );
  return data;
}
