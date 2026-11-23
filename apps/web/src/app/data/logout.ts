import { queryClient } from "./queryClient";
import { useAuthStore } from "../state/authStore";
import { useFarmStore } from "../state/farmStore";
import { apiClient } from "./apiClient";

/**
 * Everything logout must clear, in one place, so no call site can forget a
 * step (spec §4.5). Navigating to `/login` afterwards is the caller's job —
 * this stays router-free so it's usable from anywhere, including outside a
 * component (e.g. a future non-401 forced-logout path).
 */
export async function logOutEverywhere(): Promise<void> {
  try {
    if (!__MOCKS__) await apiClient.post("/api/v1/auth/logout");
  } catch {
    // Offline sign-out still clears this browser. Server sessions expire independently.
  }
  useAuthStore.getState().logOut();
  useFarmStore.getState().setActiveFarmId(null);
  queryClient.clear();
}
