import type { AxiosInstance } from "axios";
import type { AuditLogEntry, PaginatedResponse } from "@raai/types";

export interface AuditFilters {
  farmId?: string;
  userId?: string;
  action?: string;
  /** `YYYY-MM-DD`, inclusive. */
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}

/** GET /api/v1/audit-logs — paginated (⚠ PROPOSED change from a bare array), newest first. */
export async function getAuditLogs(
  client: AxiosInstance,
  filters: AuditFilters = {},
): Promise<PaginatedResponse<AuditLogEntry>> {
  const { data } = await client.get<PaginatedResponse<AuditLogEntry>>(
    "/api/v1/audit-logs",
    { params: filters },
  );
  return data;
}
