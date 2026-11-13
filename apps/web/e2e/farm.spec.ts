import { expect, test, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name === "chromium-ar",
    "English assertions: the Arabic project runs the Arabic tests and the axe sweep",
  );
});

/**
 * P6 — the Farm workspace (spec §7.9, DEC-03). One set of page components
 * serves /vet and /farm; under /farm every write action is absent and each
 * header says "Read-only". These tests walk the whole workspace as a farm
 * user, and once as an admin to prove the workspace itself is read-only.
 */
const FARM_PAGES = [
  { path: "/farm/dashboard", heading: "Dashboard" },
  { path: "/farm/screen", heading: "Screen" },
  { path: "/farm/alerts", heading: "Health alerts" },
  { path: "/farm/cows", heading: "Cows" },
  { path: "/farm/cows/cow-1-1014", heading: "TAG-1014" },
  { path: "/farm/predictions", heading: "Predictions" },
  { path: "/farm/reports", heading: "Reports" },
];

/** Every control the spec removes from the Farm workspace (§7.9). */
async function expectNoWriteActions(page: Page) {
  for (const name of [
    "Review case",
    "Confirm condition",
    "Reject alert",
    "Schedule follow-up",
    "Generate report",
    "Correct detection",
    "Add note",
  ]) {
    await expect(page.getByRole("button", { name })).toHaveCount(0);
  }
  await expect(page.getByRole("tab", { name: "Audit trail" })).toHaveCount(0);
  await expect(page.getByLabel("New note")).toHaveCount(0);
}

test.describe("farm workspace", () => {
  test("the sidebar lists exactly Monitor, Herd and Records", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name === "mobile-en",
      "on a phone the sidebar lives in the menu drawer; the shell tests cover it",
    );
    await loginAs(page, "farm");
    const sidebar = page.getByRole("navigation", { name: "Farm Owner pages" });
    await expect(sidebar.getByText("Monitor", { exact: true })).toBeVisible();
    await expect(sidebar.getByText("Herd", { exact: true })).toBeVisible();
    await expect(sidebar.getByText("Records", { exact: true })).toBeVisible();
    const items = (await sidebar.getByRole("link").allInnerTexts()).map((t) =>
      t.replace(/\s+\d+\+?$/, "").trim(),
    );
    expect(items).toEqual([
      "Dashboard",
      "Screen",
      "Health alerts",
      "Cows",
      "Predictions",
      "Reports",
    ]);
    // Farm setup (Farms, Devices) does not exist for this workspace.
    await expect(sidebar.getByText("Farm setup")).toHaveCount(0);
  });

  test("Farms and Devices do not exist under /farm", async ({ page }) => {
    await loginAs(page, "farm");
    for (const gone of ["/farm/devices", "/farm/farms"]) {
      await page.goto(gone);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        "Page not found",
      );
    }
  });

  test("every page says Read-only and offers none of the write actions", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "farm");
    for (const { path, heading } of FARM_PAGES) {
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(
        heading,
      );
      await expect(
        page.getByRole("main").getByText("Read-only", { exact: true }),
        `${path} header badge`,
      ).toBeVisible();
      await expectNoWriteActions(page);
    }
  });

  test("a pending case shows its evidence without a decision form, a decided one its summary", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "farm");
    await page.goto("/farm/alerts");
    await page.getByRole("button", { name: "View evidence" }).first().click();
    const drawer = page.getByRole("dialog");
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole("button", { name: /Confirm|Reject|Schedule/ })).toHaveCount(0);
    await expect(drawer.getByLabel("Diagnosis")).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.goto("/farm/alerts?status=confirmed");
    await expect(page.getByRole("button", { name: "View evidence" })).toHaveCount(0);
    await expect(page.getByText(/Diagnosis/).first()).toBeVisible();
  });

  test("the dashboard lists issues as plain text, never as links to Devices", async ({
    page,
  }) => {
    await loginAs(page, "farm");
    await page.goto("/farm/dashboard");
    const issue = page.getByText(/Barn 2 . Milking/).first();
    await expect(issue).toBeVisible();
    await expect(page.getByRole("link", { name: /Barn 2 . Milking/ })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Review", exact: true })).toHaveCount(0);
  });

  test("the bell opens the alert it names", async ({ page }) => {
    await loginAs(page, "farm");
    await page.getByRole("button", { name: /Notifications/ }).click();
    await page
      .getByRole("dialog")
      .getByRole("link", { name: /TAG-/ })
      .first()
      .click();
    await expect(page).toHaveURL(/\/farm\/alerts\?open=/);
    await expect(page.getByRole("dialog")).toBeVisible();
  });

  test("an admin who opens the Farm workspace sees it read-only too", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "admin");
    await page.goto("/farm/alerts");
    await expect(
      page.getByRole("main").getByText("Read-only", { exact: true }),
    ).toBeVisible();
    await expectNoWriteActions(page);
    await page.goto("/farm/reports");
    await expect(page.getByRole("tab", { name: "Audit trail" })).toHaveCount(0);
    // The same admin keeps every action in the Vet workspace.
    await page.goto("/vet/alerts");
    await expect(
      page.getByRole("button", { name: "Review case" }).first(),
    ).toBeVisible();
    await expect(page.getByText("Read-only", { exact: true })).toHaveCount(0);
  });
});
