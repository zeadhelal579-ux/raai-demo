import { create } from "zustand";

export interface NetworkState {
  isOnline: boolean;
  lastSyncAt: string | null;
  setOnline: (isOnline: boolean) => void;
  setLastSyncAt: (timestamp: string) => void;
}

/** Not persisted (spec §4.4) — reflects live browser connectivity, not something to remember across sessions. */
export const useNetworkStore = create<NetworkState>((set) => ({
  isOnline: typeof navigator === "undefined" ? true : navigator.onLine,
  lastSyncAt: null,
  setOnline: (isOnline) => set({ isOnline }),
  setLastSyncAt: (timestamp) => set({ lastSyncAt: timestamp }),
}));

if (typeof window !== "undefined") {
  window.addEventListener("online", () =>
    useNetworkStore.getState().setOnline(true),
  );
  window.addEventListener("offline", () =>
    useNetworkStore.getState().setOnline(false),
  );
}
