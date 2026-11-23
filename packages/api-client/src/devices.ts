import type { AxiosInstance } from "axios";
import type { EdgeDevice, ServerInfo } from "@raai/types";

export interface RegisterDeviceRequest {
  farmId: string;
  name: string;
  hardwareTier?: EdgeDevice["hardwareTier"];
}

export interface RegisterDeviceResponse extends EdgeDevice {
  /** Shown once at registration time — never persisted client-side beyond this response. */
  apiKey: string;
}

export interface DeviceTelemetryPoint {
  timestamp: string;
  simulated?: boolean;
  receivedAt?: string;
  cpuUsage?: number;
  ramUsage?: number;
  temperature?: number;
  gpuUsage?: number;
  diskUsedGb?: number;
  diskTotalGb?: number;
}

/** POST /api/v1/devices/register — generates API key, doc 01 §6 */
export async function registerDevice(
  client: AxiosInstance,
  body: RegisterDeviceRequest,
): Promise<RegisterDeviceResponse> {
  const { data } = await client.post<RegisterDeviceResponse>(
    "/api/v1/devices/register",
    body,
  );
  return data;
}

/** GET /api/v1/devices/ — doc 01 §6 */
export async function getDevices(
  client: AxiosInstance,
  farmId?: string,
): Promise<EdgeDevice[]> {
  const { data } = await client.get<EdgeDevice[]>("/api/v1/devices", {
    params: { farmId },
  });
  return data;
}

/** GET /api/v1/devices/{id}/telemetry — doc 01 §6 */
export async function getDeviceTelemetry(
  client: AxiosInstance,
  deviceId: string,
): Promise<DeviceTelemetryPoint[]> {
  const { data } = await client.get<DeviceTelemetryPoint[]>(
    `/api/v1/devices/${deviceId}/telemetry`,
  );
  return data;
}

/**
 * ⚠ NEEDS CONFIRMATION — architecture doc §16 item 5: no endpoint for revoking
 * a device's API key exists in doc 01's route tree yet. This is a proposed
 * shape for the Admin Panel's "Edge Devices" page pending Mahmoud's sign-off.
 */
export async function revokeDeviceKey(
  client: AxiosInstance,
  deviceId: string,
): Promise<void> {
  await client.post(`/api/v1/devices/${deviceId}/revoke-key`);
}

/**
 * GET /api/v1/devices?farmId — the same route as `getDevices`, read as the
 * richer `ServerInfo` the Devices page needs (CPU, RAM, storage…). ⚠ PROPOSED.
 */
export async function getServers(
  client: AxiosInstance,
  farmId: string,
): Promise<ServerInfo[]> {
  const { data } = await client.get<ServerInfo[]>("/api/v1/devices", {
    params: { farmId },
  });
  return data;
}
