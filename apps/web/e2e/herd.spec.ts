import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";
import { loginAs } from "./helpers";

test.beforeEach(({}, testInfo) => {
  test.skip(
    testInfo.project.name === "chromium-ar" &&
      !testInfo.title.startsWith("Arabic"),
    "English assertions: the Arabic project runs the Arabic tests and the axe sweep",
  );
});

/**
 * Behaviour of the herd pages (P5): the numbers are the ones the mock database
 * defines (spec §8.2), and every write action is exercised through the UI.
 */
test.describe("dashboard", () => {
  test("shows the herd and today's vitals the way the data defines them", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await expect(
      page.getByRole("heading", { level: 1, name: "Dashboard" }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Healthy\s*91/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: /Suspected\s*6/ }),
    ).toBeVisible();
    await expect(page.getByRole("link", { name: /Sick\s*3/ })).toBeVisible();
    for (const text of ["99/100", "98/100", "96/100"]) {
      await expect(page.getByText(text).first()).toBeVisible();
    }
    // The Active alerts card always has a value.
    await expect(
      page.getByRole("link", { name: /Active alerts\s*9/ }),
    ).toBeVisible();
  });

  test("a failing endpoint shows an error state in its card only", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/dashboard?mockError=alerts");
    // 5xx responses are retried twice with back-off before the error state shows.
    await expect(
      page.getByRole("heading", { name: /Couldn.t load/ }).first(),
    ).toBeVisible({ timeout: 20_000 });
    // The herd health card still renders.
    await expect(
      page.getByRole("link", { name: /Healthy\s*91/ }),
    ).toBeVisible();
    await page.goto("/vet/dashboard?mockError=none");
    await expect(
      page.getByRole("link", { name: /TAG-1014/ }).first(),
    ).toBeVisible();
  });
});

test.describe("health alerts", () => {
  test("a vet confirms a condition, sees the counts move, and can undo", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "vet");
    await page.goto("/vet/alerts");
    await expect(
      page.getByRole("tab", { name: /Pending review\s*9/ }),
    ).toBeVisible();

    await page
      .getByRole("article")
      .filter({ hasText: "TAG-1014" })
      .getByRole("button", { name: "Review case" })
      .click();
    await page.getByRole("button", { name: "Confirm condition" }).click();
    await expect(
      page.getByText("Enter a diagnosis to confirm the condition."),
    ).toBeVisible();

    await page.getByLabel("Diagnosis").fill("Digestive issue");
    await page.getByRole("button", { name: "Confirm condition" }).click();
    await expect(
      page.getByText("Condition confirmed for TAG-1014"),
    ).toBeVisible();
    await expect(
      page.getByRole("tab", { name: /Pending review\s*8/ }),
    ).toBeVisible();
    await expect(
      page.getByRole("tab", { name: /Confirmed\s*7/ }),
    ).toBeVisible();

    await page.getByRole("button", { name: "Undo" }).click();
    await expect(
      page.getByText("TAG-1014 is back in pending review"),
    ).toBeVisible();
    await expect(
      page.getByRole("tab", { name: /Pending review\s*9/ }),
    ).toBeVisible();
  });

  test("asks before discarding a half-written decision", async ({ page }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/alerts?open=alert-1-002");
    await page.getByLabel("Diagnosis").fill("Lameness");
    await page.keyboard.press("Escape");
    await expect(
      page.getByRole("heading", { name: "Discard changes?" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Keep editing" }).click();
    await expect(page.getByLabel("Diagnosis")).toHaveValue("Lameness");
  });

  test("a failed save rolls back with an error toast", async ({ page }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/alerts?open=alert-1-003");
    await page.getByLabel("Diagnosis").fill("Bloat");
    await page.evaluate(() =>
      sessionStorage.setItem("raai-mock-error", "alerts"),
    );
    await page.getByRole("button", { name: "Confirm condition" }).click();
    await expect(
      page.getByText(/Couldn.t save the decision for TAG-1062/),
    ).toBeVisible();
    await page.evaluate(() => sessionStorage.removeItem("raai-mock-error"));
  });
});

test.describe("cows", () => {
  test("filters by health, opens a profile and walks its tabs", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/cows?status=sick");
    await expect(page.getByText("Results: 3")).toBeVisible();
    await page.getByRole("row", { name: /TAG-1014/ }).click();
    await expect(page).toHaveURL(/\/vet\/cows\/cow-1-1014/);
    await expect(
      page.getByRole("heading", { level: 1, name: "TAG-1014" }),
    ).toBeVisible();
    await expect(page.getByText("Weight, last 90 days")).toBeVisible();

    await page.getByRole("tab", { name: "Daily activity" }).click();
    await expect(
      page.getByRole("region", { name: /Daily activity of TAG-1014/ }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Health history" }).click();
    await expect(page.getByText("Weight dropped 8.4%").first()).toBeVisible();
  });

  test("a vet adds a note to a cow", async ({ page }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/cows/cow-1-1014?tab=notes");
    await page.getByLabel("New note").fill("Moved to the hospital pen.");
    await page.getByRole("button", { name: "Add note" }).click();
    await expect(page.getByText("Note added")).toBeVisible();
    await expect(page.getByText("Moved to the hospital pen.")).toBeVisible();
  });
});

test.describe("predictions (vitals log)", () => {
  test("lists only the cows with deviations today and opens the day in a drawer from the keyboard", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/predictions?dev=1&range=today");
    await expect(page.getByText("Results: 6")).toBeVisible();
    await page.getByRole("row", { name: /TAG-1014/ }).focus();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toContainText("TAG-1014");
    await expect(page.getByRole("dialog")).toContainText("Below normal");
  });
});

test.describe("reports", () => {
  test("a report can be downloaded as PDF and as CSV, and saved", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "vet");
    await page.goto("/vet/reports/rep-1-001");
    await expect(
      page.getByRole("heading", { level: 1, name: /Sick cow/ }),
    ).toBeVisible();
    await expect(page.locator("[lang='ar']").first()).toContainText(
      "تقرير بيطري",
    );

    await page.getByRole("button", { name: /Download/ }).click();
    const pdfPromise = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "Download PDF" }).click();
    const pdf = await pdfPromise;
    expect(pdf.suggestedFilename()).toBe("raai-report-rep-1-001.pdf");
    expect(
      readFileSync((await pdf.path()) as string)
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");

    await page.getByRole("button", { name: /Download/ }).click();
    const csvPromise = page.waitForEvent("download");
    await page.getByRole("menuitem", { name: "Download CSV" }).click();
    const csv = await csvPromise;
    expect(csv.suggestedFilename()).toBe("raai-report-rep-1-001.csv");
    const bytes = readFileSync((await csv.path()) as string);
    expect([...bytes.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(bytes.toString("utf8")).toContain("تقرير بيطري");

    const save = page.getByRole("button", { name: "Save report" });
    await save.click();
    await expect(page.getByText("Report saved")).toBeVisible();
    await expect(page.getByRole("button", { name: "Saved" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  });

  test("a vet generates a report and is told when it is ready", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "vet");
    await page.goto("/vet/reports");
    await page.getByRole("button", { name: "Generate report" }).first().click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Type").selectOption("cow_health");
    await dialog.getByLabel("Cow tag").fill("TAG-1005");
    await dialog.getByRole("button", { name: "Generate report" }).click();
    await expect(page.getByText("Report is being prepared")).toBeVisible();
    await expect(page.getByText("Report ready")).toBeVisible({
      timeout: 15_000,
    });
  });

  test("the audit trail lists real entries and shows what changed", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/reports?tab=audit");
    await expect(page.getByText(/Showing 1–\d+ of \d+/)).toBeVisible();
    await page.getByText("Show changes").first().click();
    await expect(
      page.getByRole("columnheader", { name: "Before" }).first(),
    ).toBeVisible();
  });

  test("a failing audit endpoint shows an error, never an empty list", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/reports?tab=audit&mockError=audit");
    await expect(page.getByText(/Couldn.t load/).first()).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText("No audit events")).toHaveCount(0);
    await page.goto("/vet/reports?mockError=none");
  });
});

test.describe("devices", () => {
  test("an offline camera raises a banner, a bell entry and a report link", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/devices");
    const banner = page
      .getByRole("alert")
      .filter({ hasText: "Barn 2 – Milking" });
    await expect(banner).toContainText("has had no signal for 12 min");
    await expect(
      banner.getByRole("link", { name: "View report" }),
    ).toBeVisible();
    await expect(page.getByText("7/8").first()).toBeVisible();
  });
});

test.describe("screen", () => {
  test("shows the cow's details over the picture and keeps layer choices", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "vet");
    await page.goto("/vet/screen");
    // The overlay (about 500 kB of detections) loads after the page.
    await expect(page.getByText("Posture: Standing")).toBeVisible({
      timeout: 20_000,
    });
    await expect(page.getByText(/Weight: 176\.\d kg/)).toBeVisible();
    await expect(page.getByRole("link", { name: "TAG-1001" })).toBeVisible();

    const boxes = page.getByRole("switch", { name: "Boxes" });
    await expect(boxes).toBeChecked();
    await boxes.click();
    await page.reload();
    await expect(page.getByRole("switch", { name: "Boxes" })).not.toBeChecked();
    await page.getByRole("switch", { name: "Boxes" }).click();
  });

  test("a vet can correct a detection", async ({ page }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/screen");
    await page.getByRole("button", { name: "Correct detection" }).click();
    await page.getByLabel("Activity").selectOption("drinking");
    await page.getByRole("button", { name: "Submit correction" }).click();
    await expect(page.getByText("Correction submitted for R001")).toBeVisible();
  });

  test("explains why live video is unavailable instead of showing an empty box", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/screen?cameraId=cam-1-6&source=live");
    await expect(page.getByText("Live view isn't available")).toBeVisible();
    await expect(
      page.getByText("Live video is only available on the farm network."),
    ).toBeVisible();
    await page.goto("/vet/screen?cameraId=cam-1-3&source=live");
    await expect(page.getByText("This camera is offline.")).toBeVisible();
  });
});

test.describe("farm workspace is read-only", () => {
  test("a farm user sees the cases and reports but none of the write actions", async ({
    page,
  }) => {
    test.slow();
    await loginAs(page, "farm");
    await page.goto("/farm/alerts");
    await expect(page.getByText("Read-only").first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: "View evidence" }).first(),
    ).toBeVisible();
    await expect(page.getByRole("button", { name: "Review case" })).toHaveCount(
      0,
    );

    await page.goto("/farm/reports");
    await expect(
      page.getByRole("button", { name: "Generate report" }),
    ).toHaveCount(0);
    await expect(page.getByRole("tab", { name: "Audit trail" })).toHaveCount(0);

    await page.goto("/farm/screen");
    await expect(
      page.getByRole("button", { name: "Correct detection" }),
    ).toHaveCount(0);

    await page.goto("/farm/cows/cow-1-1014?tab=notes");
    await expect(page.getByLabel("New note")).toHaveCount(0);
  });
});

test.describe("arabic (RTL)", () => {
  test("Arabic: the same data, translated, mirrored, with Latin digits", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "chromium-ar",
      "runs in the Arabic project",
    );
    test.slow();
    await loginAs(page, "vet");
    await page.goto("/vet/dashboard?lang=ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expect(
      page.getByRole("heading", { level: 1, name: "لوحة التحكم" }),
    ).toBeVisible();
    await expect(page.getByText("99/100").first()).toBeVisible();
    await expect(page.getByRole("link", { name: /سليمة\s*91/ })).toBeVisible();

    await page.goto("/vet/alerts?lang=ar");
    await expect(
      page.getByRole("tab", { name: /بانتظار المراجعة\s*9/ }),
    ).toBeVisible();
    await expect(page.getByText(/انخفض الوزن 8\.4% خلال 3 أيام/)).toBeVisible();
    // No Arabic-Indic digits anywhere on the page (spec DEC-16).
    expect(await page.locator("main").innerText()).not.toMatch(
      /[\u0660-\u0669]/,
    );

    await page.goto("/vet/reports/rep-1-001?lang=ar");
    await expect(page.locator("[lang='ar']").first()).toContainText(
      "تقرير بيطري",
    );
    await expect(
      page.getByRole("button", { name: "طباعة التقرير" }),
    ).toBeVisible();
  });
});

test.describe("phone layout", () => {
  test("no herd page scrolls sideways at 390 px (spec 6.8)", async ({
    page,
  }, testInfo) => {
    test.skip(
      testInfo.project.name !== "mobile-en",
      "runs in the phone project",
    );
    test.slow();
    await loginAs(page, "vet");
    const routes = [
      "/vet/dashboard",
      "/vet/screen",
      "/vet/alerts",
      "/vet/cows",
      "/vet/cows/cow-1-1014",
      "/vet/predictions",
      "/vet/reports",
      "/vet/reports/rep-1-001",
      "/vet/farms",
      "/vet/farms/farm-1",
      "/vet/devices",
    ];
    const width = page.viewportSize()?.width ?? 390;
    for (const route of routes) {
      await page.goto(route);
      await page.waitForLoadState("networkidle");
      const scrollWidth = await page.evaluate(
        () => document.documentElement.scrollWidth,
      );
      expect(
        scrollWidth,
        `${route} is ${scrollWidth}px wide`,
      ).toBeLessThanOrEqual(width);
    }
  });
});
