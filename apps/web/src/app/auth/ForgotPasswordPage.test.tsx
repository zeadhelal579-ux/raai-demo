import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { initI18n } from "@raai/i18n";
import type * as ApiClientModule from "@raai/api-client";
import { ForgotPasswordPage } from "./ForgotPasswordPage";

vi.mock("@raai/api-client", async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClientModule>();
  return { ...actual, forgotPassword: vi.fn() };
});

beforeAll(() => {
  initI18n("en");
});

beforeEach(async () => {
  const { forgotPassword } = await import("@raai/api-client");
  vi.mocked(forgotPassword).mockReset();
});

function renderPage() {
  return render(
    <MemoryRouter>
      <ForgotPasswordPage />
    </MemoryRouter>,
  );
}

describe("ForgotPasswordPage", () => {
  it("asks the API for a reset link, then shows the same confirmation whoever the address belongs to", async () => {
    const { forgotPassword } = await import("@raai/api-client");
    vi.mocked(forgotPassword).mockResolvedValue(undefined);
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText("Email"), "someone@farm.example");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    await waitFor(() =>
      expect(forgotPassword).toHaveBeenCalledWith(
        expect.anything(),
        "someone@farm.example",
      ),
    );
    expect(
      await screen.findByText(/a reset link is on its way/i),
    ).toBeInTheDocument();
  });

  it("does not claim a link was sent when the server cannot be reached", async () => {
    const { forgotPassword } = await import("@raai/api-client");
    vi.mocked(forgotPassword).mockRejectedValue(new Error("Network Error"));
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText("Email"), "someone@farm.example");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Couldn't reach the server",
    );
    expect(screen.queryByText(/reset link is on its way/i)).toBeNull();
    // The form is still there so the person can retry.
    expect(screen.getByLabelText("Email")).toBeInTheDocument();
  });

  it("does not call the API for a malformed address", async () => {
    const { forgotPassword } = await import("@raai/api-client");
    const user = userEvent.setup();
    renderPage();

    await user.type(screen.getByLabelText("Email"), "not-an-email");
    await user.click(screen.getByRole("button", { name: "Send reset link" }));

    expect(
      await screen.findByText("Enter a valid email address."),
    ).toBeInTheDocument();
    expect(forgotPassword).not.toHaveBeenCalled();
  });
});
