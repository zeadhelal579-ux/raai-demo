import { render, screen, within } from "@testing-library/react";
import { I18nextProvider } from "react-i18next";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it } from "vitest";
import { initI18n } from "@raai/i18n";
import RoleManagementPage from "./RoleManagement";

const i18n = initI18n("en");

function renderPage() {
  return render(
    <I18nextProvider i18n={i18n}>
      <MemoryRouter initialEntries={["/admin/roles"]}>
        <RoleManagementPage />
      </MemoryRouter>
    </I18nextProvider>,
  );
}

describe("RoleManagement", () => {
  it("lists all four roles from doc 01 §8 by their display names", () => {
    renderPage();
    for (const name of ["Admin", "Farm User", "Veterinarian", "Researcher"]) {
      expect(screen.getByRole("rowheader", { name })).toBeInTheDocument();
    }
  });

  it("has translated permission column headers", () => {
    renderPage();
    for (const name of ["View Dashboard", "Manage Devices", "Add Vet Notes", "Export Data"]) {
      expect(screen.getByRole("columnheader", { name })).toBeInTheDocument();
    }
  });

  it("says in words what each cell means, not just with an icon", () => {
    renderPage();
    const researcher = screen.getByRole("rowheader", { name: "Researcher" }).closest("tr")!;
    // View dashboard: limited · manage devices: no · view health: anonymized · notes: no · reports: no · export: yes
    expect(within(researcher).getByText("Limited")).toBeInTheDocument();
    expect(within(researcher).getByText("Anonymized")).toBeInTheDocument();
    expect(within(researcher).getAllByRole("img", { name: "No" })).toHaveLength(3);
    expect(within(researcher).getAllByRole("img", { name: "Yes" })).toHaveLength(1);
    const farmer = screen.getByRole("rowheader", { name: "Farm User" }).closest("tr")!;
    expect(within(farmer).getByText("Read only")).toBeInTheDocument();
  });

  it("explains that roles are fixed by the platform", () => {
    renderPage();
    expect(
      screen.getByText("Roles are defined by the platform. Contact the backend team to change them."),
    ).toBeInTheDocument();
  });

  it("is a keyboard-reachable region so a wide table can be scrolled without a mouse", () => {
    renderPage();
    expect(screen.getByRole("region", { name: "Role management" })).toHaveAttribute("tabindex", "0");
  });

  it("sets the browser tab title like every other page", () => {
    renderPage();
    expect(document.title).toBe("Role management · Admin · Raa'i");
  });
});
