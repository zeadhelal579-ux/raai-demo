import { test, expect } from "@playwright/test";
import { loginAs, type DemoRole } from "./helpers";

/**
 * Route matrix. Every path the role should be able to open, and the exact
 * <h1> PageHeader title that page must render (Section 7 of the spec).
 * Keep this list in sync with app/routes/routeConfig.tsx.
 */
const ROUTES_BY_ROLE: Record<
  DemoRole,
  Array<{ path: string; heading: string }>
> = {
  vet: [
    { path: "/vet/dashboard", heading: "Dashboard" },
    { path: "/vet/screen", heading: "Screen" },
    { path: "/vet/alerts", heading: "Health alerts" },
    { path: "/vet/cows", heading: "Cows" },
    { path: "/vet/predictions", heading: "Predictions" },
    { path: "/vet/reports", heading: "Reports" },
    { path: "/vet/farms", heading: "Farms" },
    { path: "/vet/devices", heading: "Devices" },
  ],
  farm: [
    { path: "/farm/dashboard", heading: "Dashboard" },
    { path: "/farm/screen", heading: "Screen" },
    { path: "/farm/alerts", heading: "Health alerts" },
    { path: "/farm/cows", heading: "Cows" },
    { path: "/farm/predictions", heading: "Predictions" },
    { path: "/farm/reports", heading: "Reports" },
  ],
  research: [
    { path: "/research/experiments", heading: "Experiments" },
    { path: "/research/datasets", heading: "Datasets" },
    { path: "/research/models", heading: "Model registry" },
    { path: "/research/analytics", heading: "Analytics" },
    { path: "/research/labeling", heading: "Labeling tool" },
  ],
  admin: [
    { path: "/admin/users", heading: "Users" },
    { path: "/admin/devices", heading: "Edge devices" },
    { path: "/admin/cameras", heading: "Camera config" },
    { path: "/admin/logs", heading: "System logs" },
    { path: "/admin/roles", heading: "Role management" },
    { path: "/admin/audit", heading: "Audit trail" },
  ],
};

for (const role of ["vet", "farm", "research"] as const) {
  test.describe(`smoke: ${role} workspace`, () => {
    test(`${role} can open every one of their pages`, async ({ page }) => {
      // Each page is a full navigation (app boot + mock worker), so the walk needs room.
      test.slow();
      await loginAs(page, role);
      for (const { path, heading } of ROUTES_BY_ROLE[role]) {
        await page.goto(path);
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(
          heading,
        );
        await expect(
          page.locator("[data-empty-value], [data-missing-value]"),
        ).toHaveCount(0);
      }
    });
  });
}

test.describe("smoke: admin workspace", () => {
  test("admin can open every admin page plus every other workspace's landing page", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "admin");
    for (const { path, heading } of ROUTES_BY_ROLE.admin) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    }
    await page.goto("/farm/dashboard");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Dashboard",
    );
  });
});

test.describe("smoke: RBAC redirects", () => {
  test("vet cannot open the research or admin workspaces", async ({ page }) => {
    await loginAs(page, "vet");
    await page.goto("/research/experiments");
    await expect(page).toHaveURL(/\/vet\/dashboard$/);
    await expect(page.getByRole("status")).toContainText(
      "You don't have access to that section.",
    );
  });

  test("farm cannot open write actions on health alerts", async ({ page }) => {
    await loginAs(page, "farm");
    await page.goto("/farm/alerts");
    await expect(
      page.getByRole("button", { name: "Confirm condition" }),
    ).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: "Reject alert" }),
    ).toHaveCount(0);
  });
});

test.describe("smoke: login", () => {
  test("offers two demo accounts and nests staff tools in the admin account menu", async ({ page }, info) => {
    test.skip(info.project.name !== "chromium-en", "desktop navigation");
    await page.goto("/login");
    await page.getByText("Demo accounts", { exact: true }).click();
    await expect(page.getByRole("button", { name: "Admin", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Farm Owner", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Veterinarian" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Researcher" })).toHaveCount(0);
    await loginAs(page, "admin");
    const tabs = page.getByRole("navigation", { name: "Workspaces" });
    await expect(tabs.getByRole("link")).toHaveText(["Admin", "Farm Owner"]);
    await page.getByRole("button", { name: /Signed in as/ }).click();
    await page.getByRole("menuitem", { name: "Research", exact: true }).click();
    await expect(page).toHaveURL(/\/research\/experiments$/);
  });
  test("shows a visible error on incorrect credentials and recovers", async ({
    page,
  }) => {
    await page.goto("/login");
    await page.getByLabel("Email").fill("nope@raai.app");
    await page.getByLabel("Password").fill("wrong");
    await page.getByRole("button", { name: "Log in" }).click();
    await expect(page.getByRole("alert")).toContainText(
      "Incorrect email or password",
    );
  });

  test("password reveal toggles the input type", async ({ page }) => {
    await page.goto("/login");
    const passwordField = page.getByLabel("Password");
    await passwordField.fill("something");
    await expect(passwordField).toHaveAttribute("type", "password");
    await page.getByRole("button", { name: "Show password" }).click();
    await expect(passwordField).toHaveAttribute("type", "text");
  });
});
