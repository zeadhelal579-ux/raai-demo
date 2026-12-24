import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import { ToastProvider } from "@raai/ui";
import type * as ApiClientModule from "@raai/api-client";
import { useAuthStore } from "../../app/state/authStore";
import CowProfilePage from "./CowProfilePage";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return {
    ...actual,
    getAnimal: vi.fn(),
    getCameras: vi.fn(),
    getGrowthCurve: vi.fn(),
    getCowTimeline: vi.fn(),
    addCowNote: vi.fn(),
  };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  const api = await import("@raai/api-client");
  vi.mocked(api.getAnimal).mockResolvedValue({
    id: "cow-1",
    farmId: "farm-1",
    tagId: "EG-004512",
    species: "cattle",
    currentWeightKg: 420,
    healthStatus: "unknown",
  });
  vi.mocked(api.getCameras).mockRejectedValue(new Error("not implemented"));
  vi.mocked(api.getGrowthCurve).mockResolvedValue([]);
  vi.mocked(api.getCowTimeline).mockReset();
  vi.mocked(api.addCowNote).mockReset();
});

function renderProfile(path: string, role: "VET" | "FARMER") {
  useAuthStore.setState({
    token: "test-token",
    refreshToken: "test-refresh",
    user: { id: "u-1", email: "user@raai.test", role, fullName: "Dr. Sara" },
    isAuthenticated: true,
    sessionExpired: false,
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/vet/cows/:cowId" element={<CowProfilePage />} />
            <Route path="/farm/cows/:cowId" element={<CowProfilePage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("CowProfilePage timeline and notes", () => {
  it("shows real weighing events in the History tab", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getCowTimeline).mockResolvedValue([
      {
        id: "weighing-1",
        animalId: "cow-1",
        kind: "weighing",
        occurredAt: "2026-11-23T08:00:00Z",
        title: "Weighed 420.0 kg",
      },
    ]);

    renderProfile("/vet/cows/cow-1?tab=history", "VET");

    expect(await screen.findByText("Weighed 420.0 kg")).toBeInTheDocument();
    expect(screen.getByText(/Weighing/)).toBeInTheDocument();
  });

  it("lets a VET add a note and lists persisted notes", async () => {
    const user = userEvent.setup();
    const api = await import("@raai/api-client");
    vi.mocked(api.getCowTimeline).mockResolvedValue([
      {
        id: "note-1",
        animalId: "cow-1",
        kind: "note",
        occurredAt: "2026-11-23T09:00:00Z",
        title: "Note",
        description: "Existing checkup note",
        authorName: "Dr. Sara",
      },
    ]);
    vi.mocked(api.addCowNote).mockResolvedValue({
      id: "note-2",
      animalId: "cow-1",
      kind: "note",
      occurredAt: "2026-11-23T10:00:00Z",
      title: "Note",
      description: "Observed normal gait",
      authorName: "Dr. Sara",
    });

    renderProfile("/vet/cows/cow-1?tab=notes", "VET");

    expect(await screen.findByText("Existing checkup note")).toBeInTheDocument();
    await user.type(screen.getByLabelText("New note"), "Observed normal gait");
    await user.click(screen.getByRole("button", { name: "Add note" }));

    expect(api.addCowNote).toHaveBeenCalledWith(
      expect.anything(),
      "cow-1",
      "Observed normal gait",
    );
  });

  it("hides note creation in the FARMER workspace while keeping saved notes readable", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getCowTimeline).mockResolvedValue([
      {
        id: "note-1",
        animalId: "cow-1",
        kind: "note",
        occurredAt: "2026-11-23T09:00:00Z",
        title: "Note",
        description: "Vet follow-up note",
        authorName: "Dr. Sara",
      },
    ]);

    renderProfile("/farm/cows/cow-1?tab=notes", "FARMER");

    expect(await screen.findByText("Vet follow-up note")).toBeInTheDocument();
    expect(screen.queryByLabelText("New note")).not.toBeInTheDocument();
  });
});
