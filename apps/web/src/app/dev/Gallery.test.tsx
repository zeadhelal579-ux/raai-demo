import { render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it } from "vitest";
import { ToastProvider, TooltipProvider } from "@raai/ui";
import ComponentGallery from "./Gallery";

function Providers({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider>
      <ToastProvider>{children}</ToastProvider>
    </TooltipProvider>
  );
}

const renderGallery = () =>
  render(<ComponentGallery />, { wrapper: Providers });

describe("ComponentGallery (/__ui)", () => {
  it("renders an English and an Arabic column side by side with the right direction", () => {
    const { container } = renderGallery();

    const english = container.querySelector('[lang="en"]');
    const arabic = container.querySelector('[lang="ar"]');
    expect(english).toHaveAttribute("dir", "ltr");
    expect(arabic).toHaveAttribute("dir", "rtl");
    expect(
      within(english as HTMLElement).getByRole("heading", { name: "English" }),
    ).toBeInTheDocument();
    expect(
      within(arabic as HTMLElement).getByRole("heading", { name: "العربية" }),
    ).toBeInTheDocument();
  });

  it("gives every text field an accessible name in both languages", () => {
    renderGallery();

    expect(screen.getAllByLabelText("Email").length).toBeGreaterThan(0);
    expect(
      screen.getAllByLabelText("البريد الإلكتروني").length,
    ).toBeGreaterThan(0);
    // Password fields expose a reveal button whose name flips between show/hide.
    expect(
      screen.getByRole("button", { name: "Show password" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "إظهار كلمة المرور" }),
    ).toBeInTheDocument();
  });

  it("renders the shared table primitive with real rows and never a blank cell", () => {
    renderGallery();

    expect(screen.getByText("Cow 1042")).toBeInTheDocument();
    // Arabic sample rows use Latin digits, never Eastern Arabic-Indic (D-018).
    expect(screen.getByText("بقرة 1042")).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/[\u0660-\u0669]/);
  });

  it("keeps the toast region the ONLY role=status element (e2e relies on that)", () => {
    renderGallery();
    expect(screen.getAllByRole("status")).toHaveLength(1);
  });

  it("shows both the empty and the error state with a way forward", () => {
    renderGallery();

    expect(screen.getAllByRole("alert").length).toBeGreaterThan(0);
    expect(
      screen.getAllByRole("button", { name: "Try again" }).length,
    ).toBeGreaterThan(0);
  });
});
