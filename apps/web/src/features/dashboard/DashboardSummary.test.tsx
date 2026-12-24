import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import type * as ApiClientModule from "@raai/api-client";
import DashboardPage from "./DashboardPage";
import { HerdHealthCard } from "./HerdHealthCard";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return {
    ...actual,
    getFarms: vi.fn(),
    getDashboardStats: vi.fn(),
    getHealthSummary: vi.fn(),
    getHealthAlerts: vi.fn(),
    getFarmDailyVitals: vi.fn(),
    getCameras: vi.fn(),
    getServers: vi.fn(),
  };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  const api = await import("@raai/api-client");
  vi.mocked(api.getFarms).mockResolvedValue([
    {
      id: "farm-1",
      name: "Measured Farm",
      createdAt: "2026-11-23T00:00:00Z",
    },
  ]);
  vi.mocked(api.getHealthAlerts).mockRejectedValue(
    new Error("not implemented"),
  );
  vi.mocked(api.getFarmDailyVitals).mockRejectedValue(
    new Error("not implemented"),
  );
  vi.mocked(api.getCameras).mockRejectedValue(new Error("not implemented"));
  vi.mocked(api.getServers).mockResolvedValue([]);
  vi.mocked(api.getHealthSummary).mockResolvedValue({
    farmId: "farm-1",
    date: "2026-11-23",
    total: 3,
    healthy: 0,
    suspected: 0,
    sick: 0,
    unknown: 3,
  });
});

function renderWithQuery(ui: React.ReactElement, path = "/vet/dashboard") {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/vet/dashboard" element={ui} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("Dashboard summary with live backend semantics", () => {
  it("shows animal count, average weight of measured animals, and unassessed alerts", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getDashboardStats).mockResolvedValue({
      totalAnimals: 3,
      measuredAnimals: 2,
      avgWeightKg: 460,
      weightTrend: [{ date: "2026-11-23", avgWeightKg: 460 }],
      postureSplit: [],
    });

    renderWithQuery(<DashboardPage />);

    expect(await screen.findByText("460.0 kg")).toBeInTheDocument();
    expect(screen.getByText("Average of 2 weighed")).toBeInTheDocument();
    expect(screen.getByText("Health alerts not assessed")).toBeInTheDocument();
    expect(screen.queryByText("All clear")).not.toBeInTheDocument();
    expect(screen.queryByText("Waiting for review")).not.toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });

  it("shows missing average weight honestly when no animals are measured", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getDashboardStats).mockResolvedValue({
      totalAnimals: 2,
      measuredAnimals: 0,
      weightTrend: [],
      postureSplit: [],
    });

    renderWithQuery(<DashboardPage />);

    expect(
      await screen.findByText("No weight measurements yet"),
    ).toBeInTheDocument();
    expect(screen.queryByText(/NaN/)).not.toBeInTheDocument();
  });

  it("renders unassessed herd health instead of claiming every cow is healthy", async () => {
    renderWithQuery(<HerdHealthCard farmId="farm-1" date="2026-11-23" />);

    expect(
      await screen.findByText("Health not assessed yet"),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Unassessed/ })).toHaveAttribute(
      "href",
      "/vet/cows?status=unknown",
    );
    expect(
      screen.queryByText("Every cow is healthy"),
    ).not.toBeInTheDocument();
  });
});
