import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import {
  isCompactViewport,
  loginAs,
  openNavigationDrawer,
  switchToArabic,
  type DemoRole,
} from "./helpers";
import { ROUTES } from "./routes";

/** WCAG 2.1 AA, matching Section 6.7 of the spec. */
const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

async function expectNoViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(
    results.violations,
    JSON.stringify(results.violations, null, 2),
  ).toEqual([]);
}

test.describe("a11y: component gallery @gallery", () => {
  test.skip(
    ({ baseURL }) => !baseURL,
    "requires a dev build with import.meta.env.DEV true",
  );

  test("every primitive state is reachable and passes axe, in English", async ({
    page,
  }) => {
    await page.goto("/__ui");
    await expectNoViolations(page);
  });

  test("every primitive state passes axe, in Arabic", async ({ page }) => {
    await page.goto("/__ui?lang=ar");
    await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
    await expectNoViolations(page);
  });
});

test.describe("a11y: application shell @shell", () => {
  test("skip link, landmarks and focus order are present", async ({ page }) => {
    await loginAs(page, "vet");
    await page.keyboard.press("Tab");
    await expect(
      page.getByRole("link", { name: "Skip to content" }),
    ).toBeFocused();
    await expect(page.getByRole("banner")).toBeVisible();
    // Phone width: the workspace tabs live inside the menu drawer instead (spec §4.3).
    if (await isCompactViewport(page)) {
      await expect(page.getByRole("button", { name: "Menu" })).toBeVisible();
    } else {
      await expect(
        page.getByRole("navigation", { name: "Workspaces" }),
      ).toBeVisible();
    }
    await expect(page.getByRole("main")).toBeVisible();
  });

  test("the active sidebar item is visibly highlighted and announced", async ({
    page,
  }) => {
    await loginAs(page, "vet");
    // Phone width: the sidebar's items are inside the menu drawer.
    const scope = (await isCompactViewport(page))
      ? await openNavigationDrawer(page)
      : page;
    const activeItem = scope.getByRole("link", {
      name: "Dashboard",
      exact: true,
    });
    await expect(activeItem).toHaveAttribute("aria-current", "page");
    await expect(activeItem).toBeVisible();
  });

  test("shell passes axe in English and Arabic", async ({ page }) => {
    await loginAs(page, "vet");
    await expectNoViolations(page);
    await switchToArabic(page);
    await expect(page.locator("html")).toHaveAttribute("lang", "ar");
    await expectNoViolations(page);
  });
});


/** `?lang=` is read at runtime (the same switch the top bar uses), so the Arabic project really renders Arabic. */
function withLang(path: string, lang: "en" | "ar"): string {
  return `${path}${path.includes("?") ? "&" : "?"}lang=${lang}`;
}

for (const [role, paths] of Object.entries(ROUTES) as Array<
  [DemoRole, string[]]
>) {
  test.describe(`a11y: ${role} workspace pages`, () => {
    for (const path of paths) {
      test(`${path} has zero axe violations`, async ({ page }, testInfo) => {
        // Pages with video (Screen) load megabytes before the network goes idle.
        test.slow();
        const lang = testInfo.project.name === "chromium-ar" ? "ar" : "en";
        await loginAs(page, role);
        await page.goto(withLang(path, lang));
        await page.waitForLoadState("networkidle");
        if (lang === "ar") {
          await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
        }
        await expectNoViolations(page);
      });
    }
  });
}

/**
 * Dialogs, menus and drawers are where contrast and focus bugs hide, because a
 * route sweep never opens them. English only: the names the steps click on are
 * English, and the Arabic sweep above covers the pages themselves.
 */
test.describe("a11y: research and admin, with dialogs and panels open", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name === "chromium-ar", "English interactions");
  });

  test("create user dialog, and the farm-access dialog", async ({ page }) => {
    test.slow();
    await loginAs(page, "admin");
    await page.goto("/admin/users");
    await page.getByRole("button", { name: "Create user" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Create user" }).click(); // shows the errors
    await expect(page.getByText("Enter the person's full name.")).toBeVisible();
    await expectNoViolations(page);
    await page.keyboard.press("Escape");

    await page.goto("/admin/users");
    await page.getByRole("button", { name: "Actions for Tarek Al-Ghamdi" }).click();
    await expectNoViolations(page);
    await page.getByRole("menuitem", { name: "Manage farm access" }).click();
    await expect(page.getByRole("dialog").getByRole("checkbox").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("register device, the one-time key, and the revoke confirmation", async ({ page }) => {
    test.slow();
    await loginAs(page, "admin");
    await page.goto("/admin/devices");
    await page.getByRole("button", { name: "Register device" }).click();
    await expectNoViolations(page);
    await page.getByLabel(/Device name/).fill("edge-a3");
    await page.getByRole("dialog").getByRole("button", { name: "Register device" }).click();
    await expect(page.getByTestId("api-key")).toBeVisible();
    await expectNoViolations(page);
    await page.getByRole("button", { name: "Done" }).click();
    await page.getByRole("button", { name: "Revoke key for edge-a1" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectNoViolations(page);
  });

  test("model promotion dialog", async ({ page }) => {
    await loginAs(page, "research");
    await page.goto("/research/models");
    await page
      .getByRole("button", { name: "Promote to Production: weight-estimator v3.3.0-rc1" })
      .click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await expectNoViolations(page);
  });

  test("experiment comparison with both charts drawn", async ({ page }) => {
    test.slow();
    await loginAs(page, "research");
    await page.getByRole("checkbox", { name: "Select Exp_V8" }).check();
    await page.getByRole("checkbox", { name: "Select Exp_V5" }).check();
    await page.getByRole("button", { name: /Compare selected/ }).click();
    await expect(page.getByRole("img", { name: /Validation loss of/ })).toBeVisible();
    await page.waitForLoadState("networkidle");
    await expectNoViolations(page);
  });

  test("camera config showing a validation error", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/admin/cameras");
    const url = page.getByLabel("RTSP URL").first();
    await url.fill("http://nope");
    await url.blur();
    await expect(page.getByText("The address must start with rtsp://").first()).toBeVisible();
    await expectNoViolations(page);
  });

  test("labeling tool after the suggestions are edited", async ({ page }) => {
    await loginAs(page, "research");
    await page.goto("/research/labeling");
    await expect(page.locator("[data-bounding-box]")).toBeVisible();
    await page.getByRole("radio", { name: /Eye infection/ }).check();
    await page.getByLabel(/Weight \(kg\)/).fill("5"); // shows the validation message too
    await expect(page.getByText(/Enter a weight between/)).toBeVisible();
    await expectNoViolations(page);
  });
});

test.describe("a11y: reduced motion", () => {
  test.use({ reducedMotion: "reduce" });

  test("page transition does not animate", async ({ page }) => {
    await loginAs(page, "vet");
    await page.goto("/vet/cows");
    const duration = await page
      .locator("main [class*='animate-page-in']")
      .first()
      .evaluate((el) => getComputedStyle(el).animationDuration);
    // The theme forces `animation-duration: 0.01ms !important` under reduced motion.
    // Chromium serializes that computed value in seconds ("1e-05s"), never "0.01ms", so
    // the original literal-string assertion could not pass on any Chromium (verified on a
    // static page with the same rule). Compare the value, not its spelling.
    const ms = parseFloat(duration) * (duration.endsWith("ms") ? 1 : 1000);
    expect(ms).toBeLessThanOrEqual(1);
  });
});
