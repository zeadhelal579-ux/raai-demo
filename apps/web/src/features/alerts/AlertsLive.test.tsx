import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import { ToastProvider } from "@raai/ui";
import type * as ApiClientModule from "@raai/api-client";
import { useAuthStore } from "../../app/state/authStore";
import { ReviewDrawer } from "./ReviewDrawer";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return {
    ...actual,
    getHealthAlert: vi.fn(),
    decideHealthAlert: vi.fn(),
  };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  const api = await import("@raai/api-client");
  vi.mocked(api.getHealthAlert).mockReset();
  vi.mocked(api.decideHealthAlert).mockReset();
  useAuthStore.setState({
    token: "test-token",
    refreshToken: "test-refresh",
    user: { id: "u-1", email: "vet@raai.test", role: "VET", fullName: "Dr. Sara" },
    isAuthenticated: true,
    sessionExpired: false,
  });
});

describe("ReviewDrawer with live weight-only backend alerts", () => {
  it("renders weight-drop reason and shows No data when recentActivity is empty", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getHealthAlert).mockResolvedValue({
      id: "alert-1",
      farmId: "farm-1",
      animalId: "cow-1",
      tagId: "Gamma",
      level: "sick",
      status: "pending_review",
      reasons: [
        {
          code: "weight_drop",
          params: { pct: 12, days: 8, fromKg: 500, toKg: 440, referencePct: 5 },
        },
      ],
      confidence: 0.92,
      detectedAt: "2026-11-23T08:00:00Z",
      weightHistory: [
        { date: "2026-11-15", weightKg: 500 },
        { date: "2026-11-23", weightKg: 440 },
      ],
      recentActivity: [],
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <ToastProvider>
          <MemoryRouter initialEntries={["/vet/alerts"]}>
            <Routes>
              <Route
                path="/vet/alerts"
                element={
                  <ReviewDrawer
                    alertId="alert-1"
                    farmId="farm-1"
                    onClose={vi.fn()}
                  />
                }
              />
            </Routes>
          </MemoryRouter>
        </ToastProvider>
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText(/Weight dropped 12% in 8 days/),
    ).toBeInTheDocument();
    expect(screen.getByText("No data")).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Confirm condition" }),
    ).toBeInTheDocument();
  });
});
