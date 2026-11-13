import { queryClient } from "./queryClient";
import { useAuthStore } from "../state/authStore";
import { useFarmStore } from "../state/farmStore";

/**
 * Everything logout must clear, in one place, so no call site can forget a
 * step (spec §4.5). Navigating to `/login` afterwards is the caller's job —
 * this stays router-free so it's usable from anywhere, including outside a
 * component (e.g. a future non-401 forced-logout path).
 */
export function logOutEverywhere(): void {
  useAuthStore.getState().logOut();
  useFarmStore.getState().setActiveFarmId(null);
  queryClient.clear();
}
