import type { AxiosInstance } from "axios";
import type {
  CameraConfigEntry,
  Role,
  SystemLogEntry,
  User,
  UserFarmAccess,
} from "@raai/types";

// ---------------------------------------------------------------------------
// ⚠ NEEDS CONFIRMATION — architecture doc §16 item 5: the Admin Panel has no
// endpoint coverage in doc 01's route tree beyond device registration. Every
// path below is a frontend proposal for Mahmoud to confirm or replace.
// ---------------------------------------------------------------------------

export interface CreateUserRequest {
  fullName: string;
  email: string;
  role: Role;
  password?: string;
}

export interface CreateUserResponse extends User {
  /** Shown once when the server generates an initial password. */
  temporaryPassword?: string;
}

/** GET /api/v1/admin/users ⚠ PROPOSED */
export async function getAdminUsers(client: AxiosInstance): Promise<User[]> {
  const { data } = await client.get<User[]>("/api/v1/admin/users");
  return data;
}

/** POST /api/v1/admin/users ⚠ PROPOSED */
export async function createAdminUser(
  client: AxiosInstance,
  body: CreateUserRequest,
): Promise<CreateUserResponse> {
  const { data } = await client.post<CreateUserResponse>("/api/v1/admin/users", body);
  return data;
}

/** POST /api/v1/admin/users/{id}/deactivate — keeps history, blocks sign-in. ⚠ PROPOSED */
export async function deactivateAdminUser(
  client: AxiosInstance,
  userId: string,
): Promise<void> {
  await client.post(`/api/v1/admin/users/${userId}/deactivate`);
}

/** POST /api/v1/admin/users/{id}/activate — the inverse of deactivate. ⚠ PROPOSED */
export async function activateAdminUser(
  client: AxiosInstance,
  userId: string,
): Promise<void> {
  await client.post(`/api/v1/admin/users/${userId}/activate`);
}

/** GET /api/v1/admin/users/{id}/farm-access ⚠ PROPOSED */
export async function getUserFarmAccess(
  client: AxiosInstance,
  userId: string,
): Promise<UserFarmAccess[]> {
  const { data } = await client.get<UserFarmAccess[]>(
    `/api/v1/admin/users/${userId}/farm-access`,
  );
  return data;
}

/** PUT /api/v1/admin/users/{id}/farm-access — replaces the whole set. ⚠ PROPOSED */
export async function setUserFarmAccess(
  client: AxiosInstance,
  userId: string,
  farmIds: string[],
): Promise<UserFarmAccess[]> {
  const { data } = await client.put<UserFarmAccess[]>(
    `/api/v1/admin/users/${userId}/farm-access`,
    { farmIds },
  );
  return data;
}

/** GET /api/v1/admin/camera-config ⚠ PROPOSED */
export async function getCameraConfigs(
  client: AxiosInstance,
): Promise<CameraConfigEntry[]> {
  const { data } = await client.get<CameraConfigEntry[]>(
    "/api/v1/admin/camera-config",
  );
  return data;
}

/** PUT /api/v1/admin/camera-config/{id} — mirrors the edge `/api/device/config`. ⚠ PROPOSED */
export async function updateCameraConfig(
  client: AxiosInstance,
  id: string,
  patch: Partial<Omit<CameraConfigEntry, "id" | "edgeDeviceId">>,
): Promise<CameraConfigEntry> {
  const { data } = await client.put<CameraConfigEntry>(
    `/api/v1/admin/camera-config/${id}`,
    patch,
  );
  return data;
}

/** GET /api/v1/admin/system-logs ⚠ PROPOSED */
export async function getSystemLogs(
  client: AxiosInstance,
): Promise<SystemLogEntry[]> {
  const { data } = await client.get<SystemLogEntry[]>(
    "/api/v1/admin/system-logs",
  );
  return data;
}
