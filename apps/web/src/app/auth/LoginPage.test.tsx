import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { AxiosError } from "axios";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import type * as ApiClientModule from "@raai/api-client";
import { useAuthStore } from "../state/authStore";
import { LoginPage } from "./LoginPage";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return { ...actual, login: vi.fn() };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  useAuthStore.setState({
    token: null,
    refreshToken: null,
    user: null,
    isAuthenticated: false,
    sessionExpired: false,
  });
  const { login } = await import("@raai/api-client");
  vi.mocked(login).mockReset();
});

function renderLogin(
  initialEntry: string | { pathname: string; state?: unknown } = "/login",
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/vet/dashboard" element={<p>vet dashboard</p>} />
        <Route path="/farm/dashboard" element={<p>farm dashboard</p>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("LoginPage", () => {
  it("labels both fields and the submit button (the e2e helper finds them by these names)", () => {
    renderLogin();
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
    expect(screen.getByLabelText("Password")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Log in" })).toBeInTheDocument();
    // The reveal toggle's name comes from hidden TEXT, so `getByLabelText("Password")` stays unambiguous.
    expect(
      screen.getByRole("button", { name: "Show password" }),
    ).toBeInTheDocument();
  });

  it("does NOT flag an empty field just because the person clicked elsewhere", async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByLabelText("Email"));
    await user.click(screen.getByLabelText("Password"));
    await user.click(document.body);
    expect(
      screen.queryByText("Enter a valid email address."),
    ).not.toBeInTheDocument();
    expect(screen.queryByText("Enter your password.")).not.toBeInTheDocument();
  });

  it("reports both missing values when submitting an empty form", async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(screen.getByText("Enter your password.")).toBeInTheDocument();
  });

  it("flags a typed-but-malformed email as soon as the field loses focus", async () => {
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.tab();
    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
  });

  it("shows the Caps Lock hint while Caps Lock is on", async () => {
    const user = userEvent.setup();
    renderLogin();
    const password = screen.getByLabelText("Password");
    await user.click(password);
    await user.keyboard("{CapsLock}");
    // jsdom/user-event only expose the modifier state through the event init, so dispatch it explicitly.
    password.dispatchEvent(
      new KeyboardEvent("keydown", {
        key: "a",
        modifierCapsLock: true,
        bubbles: true,
      }),
    );
    expect(await screen.findByText("Caps Lock is on")).toBeInTheDocument();
  });

  it("shows an inline alert, not a toast, for a wrong password (401)", async () => {
    const { login } = await import("@raai/api-client");
    vi.mocked(login).mockRejectedValue(
      new AxiosError("Unauthorized", "ERR_BAD_REQUEST", undefined, undefined, {
        status: 401,
      } as never),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText("Email"), "vet@raai.app");
    await user.type(screen.getByLabelText("Password"), "wrong");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Incorrect email or password.",
    );
  });

  it("says the server could not be reached for a network failure, not 'wrong password'", async () => {
    const { login } = await import("@raai/api-client");
    vi.mocked(login).mockRejectedValue(
      new AxiosError("Network Error", "ERR_NETWORK"),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText("Email"), "vet@raai.app");
    await user.type(screen.getByLabelText("Password"), "whatever");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't reach the server",
    );
  });

  it("signs in and lands on the role's own page", async () => {
    const { login } = await import("@raai/api-client");
    vi.mocked(login).mockResolvedValue({
      accessToken: "t",
      refreshToken: "r",
      user: {
        id: "u1",
        email: "farm@raai.app",
        role: "FARMER",
        fullName: "Farm User",
      },
    });
    const user = userEvent.setup();
    renderLogin();
    await user.type(screen.getByLabelText("Email"), "farm@raai.app");
    await user.type(screen.getByLabelText("Password"), "demo-password");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    expect(await screen.findByText("farm dashboard")).toBeInTheDocument();
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it("returns to the page the person was headed to, but only if their role may open it", async () => {
    const { login } = await import("@raai/api-client");
    // A FARMER who was bounced from /vet/dashboard must NOT be sent back there.
    vi.mocked(login).mockResolvedValue({
      accessToken: "t",
      refreshToken: "r",
      user: { id: "u1", email: "farm@raai.app", role: "FARMER" },
    });
    const user = userEvent.setup();
    renderLogin({
      pathname: "/login",
      state: { from: { pathname: "/vet/dashboard" } },
    });
    await user.type(screen.getByLabelText("Email"), "farm@raai.app");
    await user.type(screen.getByLabelText("Password"), "x");
    await user.click(screen.getByRole("button", { name: "Log in" }));
    await waitFor(() =>
      expect(screen.getByText("farm dashboard")).toBeInTheDocument(),
    );
  });

  it("shows the session-expired notice only when asked to", () => {
    renderLogin({ pathname: "/login", state: { reason: "expired" } });
    expect(screen.getByText(/session expired/i)).toBeInTheDocument();
  });
});
