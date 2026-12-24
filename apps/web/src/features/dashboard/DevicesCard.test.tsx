import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import type * as ApiClientModule from "@raai/api-client";
import { DevicesCard } from "./DevicesCard";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return {
    ...actual,
    getCameras: vi.fn(),
    getServers: vi.fn(),
  };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  const api = await import("@raai/api-client");
  vi.mocked(api.getCameras).mockReset();
  vi.mocked(api.getServers).mockReset();
});

function renderCard() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <DevicesCard farmId="farm-1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("DevicesCard with live camera and server states", () => {
  it("does not claim all devices online when no cameras or servers exist", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getCameras).mockResolvedValue([]);
    vi.mocked(api.getServers).mockResolvedValue([]);

    renderCard();

    expect(await screen.findByText("No data")).toBeInTheDocument();
    expect(
      screen.queryByText("All cameras and servers are online."),
    ).not.toBeInTheDocument();
  });

  it("shows degraded camera issues when live cameras report problems", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getCameras).mockResolvedValue([
      {
        id: "cam-1",
        farmId: "farm-1",
        name: "Barn North",
        status: "online",
      },
      {
        id: "cam-2",
        farmId: "farm-1",
        name: "Milking Parlor",
        status: "degraded",
        issue: "Low FPS",
      },
    ]);
    vi.mocked(api.getServers).mockResolvedValue([
      {
        id: "srv-1",
        farmId: "farm-1",
        name: "Edge 1",
        status: "online",
      },
    ]);

    renderCard();

    expect(await screen.findByText(/Milking Parlor/)).toBeInTheDocument();
    expect(screen.getByText("1/2 online")).toBeInTheDocument();
    expect(screen.getByText("1/1 online")).toBeInTheDocument();
  });
});
