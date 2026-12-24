import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import { ToastProvider } from "@raai/ui";
import * as api from "@raai/api-client";
import { useAuthStore } from "../../../app/state/authStore";
import UsersPage from "./Users";
import EdgeDevicesPage from "./EdgeDevices";

vi.mock("@raai/api-client", async (orig) => {
  const actual = await orig<Record<string, unknown>>();
  return {
    ...actual,
    getAdminUsers: vi.fn(),
    createAdminUser: vi.fn(),
    deactivateAdminUser: vi.fn(),
    activateAdminUser: vi.fn(),
    getUserFarmAccess: vi.fn(),
    setUserFarmAccess: vi.fn(),
    getFarms: vi.fn(),
    getDevices: vi.fn(),
    registerDevice: vi.fn(),
    revokeDeviceKey: vi.fn(),
  };
});

const i18n = initI18n("en");

function renderWithProviders(ui: React.ReactElement, route: string) {
  const qc = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return render(
    <QueryClientProvider client={qc}>
      <I18nextProvider i18n={i18n}>
        <ToastProvider>
          <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
        </ToastProvider>
      </I18nextProvider>
    </QueryClientProvider>,
  );
}

describe("Admin Users & Edge Devices live API alignment", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.setState({
      user: {
        id: "admin-1",
        email: "admin@raai.test",
        fullName: "Admin User",
        role: "ADMIN",
      },
      token: "test-token",
      isAuthenticated: true,
    });
    vi.mocked(api.getFarms).mockResolvedValue([
      {
        id: "farm-1",
        name: "North Dairy",
        createdAt: "2026-11-01T00:00:00Z",
      },
    ]);
  });

  it("creates a user and displays the one-time temporary password when returned", async () => {
    vi.mocked(api.getAdminUsers).mockResolvedValue([
      {
        id: "admin-1",
        email: "admin@raai.test",
        fullName: "Admin User",
        role: "ADMIN",
        createdAt: "2026-11-01T00:00:00Z",
        isActive: true,
      },
    ]);
    vi.mocked(api.createAdminUser).mockResolvedValue({
      id: "user-2",
      email: "vet@raai.test",
      fullName: "Dr. Hana",
      role: "VET",
      createdAt: "2026-11-20T00:00:00Z",
      isActive: true,
      temporaryPassword: "one-time-secret-password-value",
    });

    renderWithProviders(<UsersPage />, "/admin/users");
    expect(await screen.findByText("Admin User")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Create user" }));
    fireEvent.change(screen.getByLabelText(/Full name/i), {
      target: { value: "Dr. Hana" },
    });
    fireEvent.change(screen.getByLabelText(/Email/i), {
      target: { value: "vet@raai.test" },
    });

    const submitButtons = screen.getAllByRole("button", { name: "Create user" });
    fireEvent.click(submitButtons[submitButtons.length - 1]!);

    await waitFor(() =>
      expect(screen.getByTestId("temporary-password")).toHaveTextContent(
        "one-time-secret-password-value",
      ),
    );
    expect(
      screen.getByText("You won't be able to see this password again."),
    ).toBeInTheDocument();
  });

  it("registers an edge device, shows its one-time API key, and revokes a key", async () => {
    vi.mocked(api.getDevices).mockResolvedValue([
      {
        id: "dev-1",
        farmId: "farm-1",
        name: "edge-barn-1",
        hardwareTier: "Tier2",
        status: "online",
        lastSeen: "2026-11-20T10:00:00Z",
      },
    ]);
    vi.mocked(api.registerDevice).mockResolvedValue({
      id: "dev-2",
      farmId: "farm-1",
      name: "edge-barn-2",
      hardwareTier: "Tier2",
      status: "offline",
      apiKey: "one-time-edge-secret-key",
    });
    vi.mocked(api.revokeDeviceKey).mockResolvedValue(undefined);

    renderWithProviders(<EdgeDevicesPage />, "/admin/devices");
    expect(await screen.findByText("edge-barn-1")).toBeInTheDocument();

    // Register a new device and verify the one-time API key dialog renders.
    fireEvent.click(screen.getByRole("button", { name: "Register device" }));
    fireEvent.change(screen.getByLabelText(/Device name/i), {
      target: { value: "edge-barn-2" },
    });
    const submitButtons = screen.getAllByRole("button", {
      name: "Register device",
    });
    fireEvent.click(submitButtons[submitButtons.length - 1]!);

    await waitFor(() =>
      expect(screen.getByTestId("api-key")).toHaveTextContent(
        "one-time-edge-secret-key",
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Done" }));

    // Revoke key on existing device and confirm.
    fireEvent.click(
      screen.getByRole("button", { name: "Revoke key for edge-barn-1" }),
    );
    const confirmRevoke = screen.getAllByRole("button", { name: "Revoke key" });
    fireEvent.click(confirmRevoke[confirmRevoke.length - 1]!);

    await waitFor(() =>
      expect(api.revokeDeviceKey).toHaveBeenCalledWith(expect.anything(), "dev-1"),
    );
  });
});
