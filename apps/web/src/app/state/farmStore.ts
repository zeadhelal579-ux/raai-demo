import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface FarmStoreState {
  activeFarmId: string | null;
  setActiveFarmId: (id: string | null) => void;
}

export const useFarmStore = create<FarmStoreState>()(
  persist(
    (set) => ({
      activeFarmId: null,
      setActiveFarmId: (id) => set({ activeFarmId: id }),
    }),
    {
      name: "raai-farm",
      version: 1,
      partialize: (state) => ({ activeFarmId: state.activeFarmId }),
      migrate: () => ({ activeFarmId: null }),
    },
  ),
);
