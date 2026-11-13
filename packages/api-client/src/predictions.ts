import type { AxiosInstance } from "axios";
import type { PaginatedResponse, Posture, Prediction } from "@raai/types";

export interface PredictionFilters {
  farmId?: string;
  dateFrom?: string;
  dateTo?: string;
  posture?: Posture;
  hasAnomaly?: boolean;
  page?: number;
  pageSize?: number;
}

/** GET /api/v1/predictions — filter by farm/date/anomaly, doc 01 §6 */
export async function getPredictions(
  client: AxiosInstance,
  filters: PredictionFilters = {},
): Promise<PaginatedResponse<Prediction>> {
  const { data } = await client.get<PaginatedResponse<Prediction>>(
    "/api/v1/predictions",
    {
      params: filters,
    },
  );
  return data;
}

/** GET /api/v1/predictions/{id}/image — fetches from S3, doc 01 §6 */
export function getPredictionImageUrl(
  baseURL: string,
  predictionId: string,
): string {
  return `${baseURL}/api/v1/predictions/${predictionId}/image`;
}
