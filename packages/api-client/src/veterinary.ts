import type { AxiosInstance } from "axios";
import type { ReportKind, VetAssessment } from "@raai/types";

export interface CreateAssessmentRequest {
  predictionId: string;
  diagnosis?: string;
  treatmentPlan?: string;
  isLlmAssisted: boolean;
}

export interface LlmReport {
  id: string;
  farmId: string;
  reportTextAr: string;
  generatedAt: string;
}

/** POST /api/v1/veterinary/assessments — manual vet review, doc 01 §6 */
export async function postAssessment(
  client: AxiosInstance,
  body: CreateAssessmentRequest,
): Promise<VetAssessment> {
  const { data } = await client.post<VetAssessment>(
    "/api/v1/veterinary/assessments",
    body,
  );
  return data;
}

export interface GenerateReportRequest {
  farmId: string;
  kind?: ReportKind;
  animalId?: string;
  from?: string;
  to?: string;
}

/** POST /api/v1/veterinary/generate-llm-report — triggers async LLM generation, doc 01 §6 (`kind`, `animalId`, range ⚠ PROPOSED). */
export async function generateLlmReport(
  client: AxiosInstance,
  request: string | GenerateReportRequest,
): Promise<{ jobId: string }> {
  const body = typeof request === "string" ? { farmId: request } : request;
  const { data } = await client.post<{ jobId: string }>(
    "/api/v1/veterinary/generate-llm-report",
    body,
  );
  return data;
}

/** GET /api/v1/veterinary/reports — doc 01 §6 */
export async function getReports(
  client: AxiosInstance,
  farmId: string,
): Promise<LlmReport[]> {
  const { data } = await client.get<LlmReport[]>("/api/v1/veterinary/reports", {
    params: { farmId },
  });
  return data;
}
