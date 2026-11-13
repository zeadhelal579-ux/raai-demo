import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Farm } from "@raai/types";
import type * as ApiClientModule from "@raai/api-client";
import { useFarmStore } from "../state/farmStore";
import { useActiveFarm } from "./useActiveFarm";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return { ...actual, getFarms: vi.fn() };
});

const FARMS: Farm[] = [
  { id: "farm-1", name: "Al-Noor Farm", createdAt: "2026-01-01T00:00:00Z" },
  { id: "farm-2", name: "Al-Baraka Farm", createdAt: "2026-01-01T00:00:00Z" },
];

function wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

describe("useActiveFarm", () => {
  beforeEach(async () => {
    useFarmStore.setState({ activeFarmId: null });
    const { getFarms } = await import("@raai/api-client");
    vi.mocked(getFarms).mockResolvedValue(FARMS);
  });

  it("defaults to the first farm when nothing is stored yet", async () => {
    const { result } = renderHook(() => useActiveFarm(), { wrapper });
    await waitFor(() => expect(result.current.farm?.id).toBe("farm-1"));
    expect(result.current.farms).toHaveLength(2);
  });

  it("keeps a still-valid stored farm id", async () => {
    useFarmStore.setState({ activeFarmId: "farm-2" });
    const { result } = renderHook(() => useActiveFarm(), { wrapper });
    await waitFor(() => expect(result.current.farm?.id).toBe("farm-2"));
  });

  it("self-repairs to the first farm when the stored id no longer exists (D-035)", async () => {
    useFarmStore.setState({ activeFarmId: "farm-does-not-exist" });
    const { result } = renderHook(() => useActiveFarm(), { wrapper });
    await waitFor(() => expect(result.current.farm?.id).toBe("farm-1"));
    expect(useFarmStore.getState().activeFarmId).toBe("farm-1");
  });

  it("setFarm updates the store, which the hook reflects back", async () => {
    const { result } = renderHook(() => useActiveFarm(), { wrapper });
    await waitFor(() => expect(result.current.farm).not.toBeNull());
    act(() => result.current.setFarm("farm-2"));
    await waitFor(() => expect(result.current.farm?.id).toBe("farm-2"));
  });
});
