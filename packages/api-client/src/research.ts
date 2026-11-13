import type { AxiosInstance } from "axios";
import type {
  AnalyticsQuery,
  AnalyticsResult,
  Dataset,
  Experiment,
  ExperimentDetail,
  LabelingSubmission,
  LabelingTask,
  ModelVersion,
} from "@raai/types";

export interface ExportRequest {
  datasetId: string;
  format: "coco" | "yolo" | "csv";
}

export interface LabelingTaskRequest {
  imageIds: string[];
  assignTo?: string;
}

/** GET /api/v1/research/exports — CSV/JSON datasets, doc 01 §6 */
export async function getExports(
  client: AxiosInstance,
  params: ExportRequest,
): Promise<{ downloadUrl: string }> {
  const { data } = await client.get<{ downloadUrl: string }>(
    "/api/v1/research/exports",
    {
      params,
    },
  );
  return data;
}

/** POST /api/v1/research/labeling-task — doc 01 §6 */
export async function postLabelingTask(
  client: AxiosInstance,
  body: LabelingTaskRequest,
): Promise<{ taskId: string }> {
  const { data } = await client.post<{ taskId: string }>(
    "/api/v1/research/labeling-task",
    body,
  );
  return data;
}

// ---------------------------------------------------------------------------
// ⚠ NEEDS CONFIRMATION — architecture doc §16 item 6.
// Model Registry, Experiments, and Analytics have NO backend routes defined
// anywhere in doc 01's route tree. The functions below hit *proposed* paths
// only (`/api/v1/research/experiments`, etc.) so the Research Portal has
// something concrete to code against — do NOT ship against these until
// Ahmed/Farouq confirm real routes. Each throws loudly in dev if the
// endpoint 404s so this isn't mistaken for a working integration.
// ---------------------------------------------------------------------------

/** ⚠ PROPOSED, unconfirmed route — see comment above. */
export async function getExperiments(
  client: AxiosInstance,
): Promise<Experiment[]> {
  const { data } = await client.get<Experiment[]>(
    "/api/v1/research/experiments",
  );
  return data;
}

/** ⚠ PROPOSED, unconfirmed route — see comment above. */
export async function getExperimentDetail(
  client: AxiosInstance,
  experimentId: string,
): Promise<ExperimentDetail> {
  const { data } = await client.get<ExperimentDetail>(
    `/api/v1/research/experiments/${experimentId}`,
  );
  return data;
}

/** ⚠ PROPOSED, unconfirmed route — see comment above. */
export async function getDatasets(client: AxiosInstance): Promise<Dataset[]> {
  const { data } = await client.get<Dataset[]>("/api/v1/research/datasets");
  return data;
}

/** ⚠ PROPOSED, unconfirmed route — see comment above. */
export async function getModelRegistry(
  client: AxiosInstance,
): Promise<ModelVersion[]> {
  const { data } = await client.get<ModelVersion[]>("/api/v1/research/models");
  return data;
}

/** ⚠ PROPOSED, unconfirmed route — see comment above. */
export async function promoteModel(
  client: AxiosInstance,
  modelVersionId: string,
  stage: ModelVersion["stage"],
): Promise<ModelVersion> {
  const { data } = await client.post<ModelVersion>(
    `/api/v1/research/models/${modelVersionId}/promote`,
    { stage },
  );
  return data;
}

/** ⚠ PROPOSED, unconfirmed route — see comment above. */
export async function runAnalyticsQuery(
  client: AxiosInstance,
  query: AnalyticsQuery,
): Promise<AnalyticsResult> {
  const { data } = await client.post<AnalyticsResult>(
    "/api/v1/research/analytics/query",
    query,
  );
  return data;
}

/**
 * GET /api/v1/research/labeling-task — the labeling queue, oldest first.
 * ⚠ PROPOSED: `limit` caps how many tasks come back.
 */
export async function getLabelingQueue(
  client: AxiosInstance,
  limit = 100,
): Promise<LabelingTask[]> {
  const { data } = await client.get<LabelingTask[]>(
    "/api/v1/research/labeling-task",
    { params: { limit } },
  );
  return data;
}

/** POST …/labeling-task/{id}/approve with the labeler's corrected values. ⚠ PROPOSED. */
export async function approveLabelingTask(
  client: AxiosInstance,
  taskId: string,
  submission: LabelingSubmission,
): Promise<void> {
  await client.post(
    `/api/v1/research/labeling-task/${taskId}/approve`,
    submission,
  );
}

/** POST …/labeling-task/{id}/reject — the frame is unusable for training. ⚠ PROPOSED. */
export async function rejectLabelingTask(
  client: AxiosInstance,
  taskId: string,
): Promise<void> {
  await client.post(`/api/v1/research/labeling-task/${taskId}/reject`);
}
