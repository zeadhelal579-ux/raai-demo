import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { getFarms } from "@raai/api-client";
import type { Farm } from "@raai/types";
import { apiClient } from "../data/apiClient";
import { qk } from "../data/queryKeys";
import { useFarmStore } from "../state/farmStore";

export interface UseActiveFarmResult {
  farm: Farm | null;
  farms: Farm[];
  setFarm: (farmId: string) => void;
  isLoading: boolean;
}

/**
 * The one source of "which farm is active" (spec §4.4, fixes D-035 — no page
 * may hard-code `farms[0]`). If the persisted farm id isn't in the user's
 * farm list (revoked access, a fresh account, stale localStorage from a demo
 * reset), it repairs itself to the first farm rather than showing nothing.
 */
export function useActiveFarm(): UseActiveFarmResult {
  const farmsQuery = useQuery({
    queryKey: qk.farms(),
    queryFn: () => getFarms(apiClient),
  });
  const activeFarmId = useFarmStore((s) => s.activeFarmId);
  const setActiveFarmId = useFarmStore((s) => s.setActiveFarmId);
  const farms = useMemo(() => farmsQuery.data ?? [], [farmsQuery.data]);

  useEffect(() => {
    if (farms.length === 0) return;
    const stillValid = farms.some((f) => f.id === activeFarmId);
    if (!stillValid) setActiveFarmId(farms[0].id);
  }, [farms, activeFarmId, setActiveFarmId]);

  const farm = farms.find((f) => f.id === activeFarmId) ?? farms[0] ?? null;

  return {
    farm,
    farms,
    setFarm: setActiveFarmId,
    isLoading: farmsQuery.isPending,
  };
}
