import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError, AxiosHeaders } from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import { ToastProvider } from "@raai/ui";
import type * as ApiClientModule from "@raai/api-client";
import { ProfilePage } from "./ProfilePage";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return {
    ...actual,
    getMe: vi.fn(),
    updateMe: vi.fn(),
    changePassword: vi.fn(),
  };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  const api = await import("@raai/api-client");
  vi.mocked(api.getMe).mockResolvedValue({
    id: "u-1",
    email: "vet@raai.test",
    fullName: "Dr. Sara",
    role: "VET",
    language: "en",
    farms: [],
  });
  vi.mocked(api.changePassword).mockReset();
});

function renderProfile() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <ToastProvider>
        <MemoryRouter initialEntries={["/vet/profile"]}>
          <Routes>
            <Route path="/vet/profile" element={<ProfilePage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

describe("ProfilePage password change", () => {
  it("enforces the 12-character minimum before calling the API", async () => {
    const user = userEvent.setup();
    const api = await import("@raai/api-client");
    renderProfile();

    await user.type(
      await screen.findByLabelText("Current password"),
      "old-password-1234",
    );
    await user.type(screen.getByLabelText("New password"), "short-pass");
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "short-pass",
    );
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(
      await screen.findByText("Password must be at least 12 characters."),
    ).toBeInTheDocument();
    expect(api.changePassword).not.toHaveBeenCalled();
  });

  it("submits valid password changes and reports wrong current password on 422", async () => {
    const user = userEvent.setup();
    const api = await import("@raai/api-client");
    vi.mocked(api.changePassword).mockRejectedValueOnce(
      new AxiosError("Unprocessable", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 422,
        statusText: "Unprocessable Entity",
        data: { title: "Current password is incorrect" },
        headers: {},
        config: { headers: new AxiosHeaders() },
      }),
    );

    renderProfile();

    await user.type(
      await screen.findByLabelText("Current password"),
      "wrong-password-123",
    );
    await user.type(
      screen.getByLabelText("New password"),
      "brand-new-password-123",
    );
    await user.type(
      screen.getByLabelText("Confirm new password"),
      "brand-new-password-123",
    );
    await user.click(screen.getByRole("button", { name: "Change password" }));

    expect(
      await screen.findByText("Current password is incorrect."),
    ).toBeInTheDocument();
    expect(api.changePassword).toHaveBeenCalledWith(expect.anything(), {
      currentPassword: "wrong-password-123",
      newPassword: "brand-new-password-123",
    });
  });
});
