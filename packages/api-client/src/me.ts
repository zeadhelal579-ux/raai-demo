import type { AxiosInstance } from "axios";
import type { Profile } from "@raai/types";

export async function getMe(client: AxiosInstance): Promise<Profile> {
  const { data } = await client.get<Profile>("/api/v1/me");
  return data;
}

export async function updateMe(
  client: AxiosInstance,
  patch: { fullName: string },
): Promise<Profile> {
  const { data } = await client.put<Profile>("/api/v1/me", patch);
  return data;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export async function changePassword(
  client: AxiosInstance,
  payload: ChangePasswordPayload,
): Promise<void> {
  await client.post("/api/v1/me/password", payload);
}
