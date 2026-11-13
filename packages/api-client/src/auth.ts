import type { AxiosInstance } from "axios";
import type { Role } from "@raai/types";

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: {
    id: string;
    email: string;
    role: Role;
    fullName?: string;
  };
}

export interface RefreshResponse {
  accessToken: string;
  refreshToken: string;
}

/** POST /api/v1/auth/login — doc 01 §6 */
export async function login(
  client: AxiosInstance,
  body: LoginRequest,
): Promise<LoginResponse> {
  const { data } = await client.post<LoginResponse>("/api/v1/auth/login", body);
  return data;
}

/** POST /api/v1/auth/refresh — doc 01 §6 */
export async function refresh(
  client: AxiosInstance,
  refreshToken: string,
): Promise<RefreshResponse> {
  const { data } = await client.post<RefreshResponse>("/api/v1/auth/refresh", {
    refreshToken,
  });
  return data;
}

/**
 * POST /api/v1/auth/forgot-password — ⚠ PROPOSED (overhaul spec §4.7).
 * The server answers 202 whether or not the address has an account, so the
 * caller can show one confirmation message without revealing which it was.
 */
export async function forgotPassword(
  client: AxiosInstance,
  email: string,
): Promise<void> {
  await client.post("/api/v1/auth/forgot-password", { email });
}
