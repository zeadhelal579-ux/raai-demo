import type { AxiosInstance } from "axios";
import type {
  CowReport,
  PaginatedResponse,
  ReportKind,
  ReportLevel,
  ReportListItem,
} from "@raai/types";

export interface ReportFilters {
  farmId: string;
  kind?: ReportKind;
  level?: ReportLevel;
  /** `YYYY-MM-DD`, inclusive. */
  from?: string;
  to?: string;
  animalId?: string;
  /** Partial cow tag, e.g. `1014`. */
  tag?: string;
  saved?: boolean;
  /** Title or tag text. */
  q?: string;
  page?: number;
  pageSize?: number;
}

/** GET /api/v1/reports — ⚠ PROPOSED (spec §4.7), newest first. */
export async function getReportList(
  client: AxiosInstance,
  filters: ReportFilters,
): Promise<PaginatedResponse<ReportListItem>> {
  const { data } = await client.get<PaginatedResponse<ReportListItem>>(
    "/api/v1/reports",
    { params: filters },
  );
  return data;
}

/** GET /api/v1/reports/{id} */
export async function getReport(
  client: AxiosInstance,
  reportId: string,
): Promise<CowReport> {
  const { data } = await client.get<CowReport>(`/api/v1/reports/${reportId}`);
  return data;
}

/** GET /api/v1/reports/{id}/export?format=pdf — the file itself, as a Blob. */
export async function downloadReportPdf(
  client: AxiosInstance,
  reportId: string,
): Promise<Blob> {
  const { data } = await client.get<Blob>(
    `/api/v1/reports/${reportId}/export`,
    { params: { format: "pdf" }, responseType: "blob" },
  );
  return data;
}

/** PUT /api/v1/reports/{id}/saved */
export async function setReportSaved(
  client: AxiosInstance,
  reportId: string,
  saved: boolean,
): Promise<{ saved: boolean }> {
  const { data } = await client.put<{ saved: boolean }>(
    `/api/v1/reports/${reportId}/saved`,
    { saved },
  );
  return data;
}
