import { createHttpClient } from "@raai/api-client";
import { useAuthStore } from "../state/authStore";

/**
 * The one axios instance for the whole app. Moved from the old
 * `apps/vet-dashboard/src/apiClient.ts` with the interceptor behavior in
 * `@raai/api-client`'s `createHttpClient` completely unchanged (spec §4.4) —
 * only the store it's wired to changed, from one app's local `authStore` to
 * the single merged one.
 */
export const apiClient = createHttpClient({
  baseURL: import.meta.env.MODE === "demo"
    ? ""
    : import.meta.env.VITE_CLOUD_API_URL,
  getAccessToken: () => useAuthStore.getState().token,
  getRefreshToken: () => useAuthStore.getState().refreshToken,
  onTokenRefreshed: (accessToken, refreshToken) =>
    useAuthStore.getState().setTokens(accessToken, refreshToken),
  onAuthFailure: () => useAuthStore.getState().expireSession(),
});
