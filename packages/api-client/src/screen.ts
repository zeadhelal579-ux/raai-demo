import type { AxiosInstance } from "axios";
import type {
  ClipOverlay,
  DetectionCorrectionRequest,
  LiveSource,
  RecordedClip,
} from "@raai/types";

/** GET /api/v1/screen/clips?cameraId&from&to — ⚠ PROPOSED, newest first. */
export async function getClips(
  client: AxiosInstance,
  params: { cameraId: string; from?: string; to?: string },
): Promise<RecordedClip[]> {
  const { data } = await client.get<RecordedClip[]>("/api/v1/screen/clips", {
    params,
  });
  return data;
}

/** GET /api/v1/screen/clips/{id}/overlay — ⚠ PROPOSED per-frame detections. */
export async function getClipOverlay(
  client: AxiosInstance,
  clipId: string,
): Promise<ClipOverlay> {
  const { data } = await client.get<ClipOverlay>(
    `/api/v1/screen/clips/${clipId}/overlay`,
  );
  return data;
}

/** GET /api/v1/screen/cameras/{id}/live — ⚠ PROPOSED; live video exists only on the farm network. */
export async function getLiveSource(
  client: AxiosInstance,
  cameraId: string,
): Promise<LiveSource> {
  const { data } = await client.get<LiveSource>(
    `/api/v1/screen/cameras/${cameraId}/live`,
  );
  return data;
}

/** POST /api/v1/detections/corrections — ⚠ PROPOSED. */
export async function postDetectionCorrection(
  client: AxiosInstance,
  body: DetectionCorrectionRequest,
): Promise<void> {
  await client.post("/api/v1/detections/corrections", body);
}
