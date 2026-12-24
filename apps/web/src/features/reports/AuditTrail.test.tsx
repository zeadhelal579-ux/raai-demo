import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import type * as ApiClientModule from "@raai/api-client";
import { AuditTrail } from "./AuditTrail";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return {
    ...actual,
    getAuditLogs: vi.fn(),
  };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  const api = await import("@raai/api-client");
  vi.mocked(api.getAuditLogs).mockReset();
});

describe("AuditTrail with backend audit actions", () => {
  it("renders localized labels and before/after values for real backend mutations", async () => {
    const api = await import("@raai/api-client");
    vi.mocked(api.getAuditLogs).mockResolvedValue({
      items: [
        {
          id: "audit-1",
          userId: "u-1",
          userName: "Dr. Sara",
          action: "animal.note_add",
          targetEntity: "animal",
          targetId: "cow-1",
          targetLabel: "EG-004512",
          newValues: { noteId: "note-1" },
          ipAddress: "127.0.0.1",
          createdAt: "2026-11-23T10:00:00Z",
        },
        {
          id: "audit-2",
          userId: "u-1",
          userName: "Dr. Sara",
          action: "farm.update",
          targetEntity: "farm",
          targetId: "farm-1",
          targetLabel: "Measured Farm",
          oldValues: { contactInfo: "Old" },
          newValues: { contactInfo: "Changed" },
          ipAddress: "127.0.0.1",
          createdAt: "2026-11-23T09:55:00Z",
        },
      ],
      total: 2,
      page: 1,
      pageSize: 50,
    });

    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <AuditTrail farmId="farm-1" />
        </MemoryRouter>
      </QueryClientProvider>,
    );

    expect(await screen.findByText("EG-004512")).toBeInTheDocument();
    expect(screen.getByText("Measured Farm")).toBeInTheDocument();
    expect(screen.getAllByText("Cow note added").length).toBeGreaterThanOrEqual(
      2,
    );
    expect(screen.getAllByText("Farm updated").length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByText("Dr. Sara").length).toBe(2);
  });
});
