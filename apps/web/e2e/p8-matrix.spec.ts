import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { loginAs, type DemoRole } from "./helpers";
import { ROUTES } from "./routes";

/**
 * Phase P8 verification matrix (spec §12.3). The three default projects cover
 * Role x Language x Route at one viewport each; this file covers the axes they do not:
 *
 *   - viewports 1440x900, 1024x768 and 820x1180 (project `p8-matrix`, English and Arabic),
 *   - Arabic on a phone, 390x844 (project `p8-ar-mobile`),
 *   - `?mockError=<resource>` for every resource the default suites do not already break,
 *   - `prefers-reduced-motion`, scanned across the whole DOM instead of one element,
 *   - the right-to-left specifics that a screenshot cannot prove (LTR player and charts,
 *     mirrored icons, which side the sidebar is on, arrow keys that follow the screen).
 *
 * Both projects exist only for this file: every other project ignores it (playwright.config.ts).
 */

const AXE_TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"];

const ROLES = Object.keys(ROUTES) as DemoRole[];

async function expectNoViolations(page: Page, label: string): Promise<void> {
  const results = await new AxeBuilder({ page }).withTags(AXE_TAGS).analyze();
  expect(
    results.violations,
    `${label}\n${JSON.stringify(results.violations, null, 2)}`,
  ).toEqual([]);
}

/** A page wider than its window means something overflows sideways (tables scroll inside their own wrapper). */
async function expectNoHorizontalOverflow(
  page: Page,
  label: string,
): Promise<void> {
  const { scroll, inner } = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    inner: window.innerWidth,
  }));
  expect(
    scroll,
    `${label}: the page is ${scroll}px wide in a ${inner}px window`,
  ).toBeLessThanOrEqual(inner);
}

/**
 * The labeling tool moves focus back onto the picture after every task change (so the keyboard
 * keeps working), and arrows on the picture nudge the box instead of navigating. These tests
 * are about the navigation keys, so each key press starts from "nothing focused".
 */
async function releaseFocus(page: Page): Promise<void> {
  await page.evaluate(() =>
    (document.activeElement as HTMLElement | null)?.blur(),
  );
}

function withLang(path: string, lang: "en" | "ar"): string {
  return `${path}${path.includes("?") ? "&" : "?"}lang=${lang}`;
}

/** Opens one route, waits until it has real content, and runs the checks for this cell of the matrix. */
async function checkRoute(
  page: Page,
  path: string,
  lang: "en" | "ar",
  options: { axe: boolean; label: string },
): Promise<void> {
  const label = `${options.label} ${path}`;
  await page.goto(withLang(path, lang));
  await page.waitForLoadState("networkidle");
  await expect(page.locator("html")).toHaveAttribute(
    "dir",
    lang === "ar" ? "rtl" : "ltr",
  );
  // A CSS locator, not getByRole: with a drawer open (`?open=`) the page behind it is
  // aria-hidden on purpose, so its heading is not in the accessibility tree.
  await expect(
    page.locator("main h1").first(),
    `${label}: no page title`,
  ).toBeVisible();
  await expectNoHorizontalOverflow(page, label);
  if (options.axe) await expectNoViolations(page, label);
}

// ---------------------------------------------------------------------------------------
// 1. Viewports: 1440x900 (overflow only, axe already runs at 1280 in a11y.spec), 1024x768
//    and 820x1180 (overflow + axe), each in English and in Arabic.
// ---------------------------------------------------------------------------------------

const VIEWPORTS = [
  { name: "1440x900", width: 1440, height: 900, axe: false },
  { name: "1024x768", width: 1024, height: 768, axe: true },
  { name: "820x1180", width: 820, height: 1180, axe: true },
] as const;

for (const viewport of VIEWPORTS) {
  for (const lang of ["en", "ar"] as const) {
    test.describe(`matrix: ${viewport.name} ${lang}`, () => {
      test.use({ viewport: { width: viewport.width, height: viewport.height } });

      for (const role of ROLES) {
        test(`${role}: every route has no sideways overflow${viewport.axe ? " and zero axe violations" : ""}`, async ({
          page,
        }, info) => {
          test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
          test.setTimeout(ROUTES[role].length * 40_000);
          await loginAs(page, role);
          for (const path of ROUTES[role]) {
            await checkRoute(page, path, lang, {
              axe: viewport.axe,
              label: `${role} ${viewport.name} ${lang}`,
            });
          }
        });
      }
    });
  }
}

test.describe("matrix: the shell follows the language at tablet width", () => {
  test.use({ viewport: { width: 820, height: 1180 } });

  for (const lang of ["en", "ar"] as const) {
    test(`${lang}: workspace tabs show, and the content sits on the ${lang === "ar" ? "left of" : "right of"} the sidebar`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
      await loginAs(page, "admin");
      await page.goto(withLang("/vet/cows", lang));
      await expect(
        page.getByRole("navigation", { name: /Workspaces|أقسام العمل/ }),
      ).toBeVisible();
      const main = await page.getByRole("main").boundingBox();
      expect(main).not.toBeNull();
      const centre = main!.x + main!.width / 2;
      const half = 820 / 2;
      if (lang === "ar") expect(centre).toBeLessThan(half);
      else expect(centre).toBeGreaterThan(half);
    });
  }
});

// ---------------------------------------------------------------------------------------
// 2. Arabic on a phone (390x844). The English phone project already sweeps every route.
// ---------------------------------------------------------------------------------------

test.describe("matrix: Arabic on a phone", () => {
  for (const role of ROLES) {
    test(`${role}: every route in Arabic at 390x844 has no sideways overflow and zero axe violations`, async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "p8-ar-mobile", "phone project only");
      test.setTimeout(ROUTES[role].length * 40_000);
      await loginAs(page, role);
      for (const path of ROUTES[role]) {
        await checkRoute(page, path, "ar", {
          axe: true,
          label: `${role} 390x844 ar`,
        });
      }
    });
  }
});

// ---------------------------------------------------------------------------------------
// 3. `?mockError=<resource>`: every resource the default suites do not already break must
//    show an error state (never an empty state) and stay accessible. Error states appear
//    only after the two 5xx retries, so each of these waits up to 25 s.
// ---------------------------------------------------------------------------------------

const ERROR_CASES: Array<{ resource: string; path: string; shows: RegExp }> = [
  { resource: "devices", path: "/vet/devices", shows: /Couldn.t load/ },
  { resource: "cameras", path: "/vet/devices", shows: /Couldn.t load/ },
  { resource: "vitals", path: "/vet/predictions", shows: /Couldn.t load/ },
  { resource: "reports", path: "/vet/reports", shows: /Couldn.t load/ },
  { resource: "animals", path: "/vet/cows", shows: /Couldn.t load/ },
  { resource: "clips", path: "/vet/screen", shows: /Couldn.t load/ },
];

test.describe("matrix: a failing resource shows an error state, not an empty one", () => {
  for (const item of ERROR_CASES) {
    test(`mockError=${item.resource} on ${item.path}`, async ({ page }, info) => {
      test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
      test.setTimeout(90_000);
      await loginAs(page, "vet");
      await page.goto(`${item.path}?mockError=${item.resource}`);
      await expect(
        page.getByRole("heading", { name: item.shows }).first(),
      ).toBeVisible({ timeout: 25_000 });
      // An error must never be presented as "nothing here".
      await expect(page.getByText(/No cows match|No vitals match/)).toHaveCount(
        0,
      );
      await expectNoViolations(page, `mockError=${item.resource}`);
      await page.goto(`${item.path}?mockError=none`);
    });
  }

  test("mockError=overlay keeps the video playable and says the overlay is missing", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
    test.setTimeout(90_000);
    await loginAs(page, "vet");
    await page.goto("/vet/screen?mockError=overlay");
    await expect(
      page.getByText("Overlay data isn't available for this clip."),
    ).toBeVisible({ timeout: 25_000 });
    await expect(page.locator("video").first()).toBeVisible();
    await expectNoViolations(page, "mockError=overlay");
    await page.goto("/vet/screen?mockError=none");
  });
});

// ---------------------------------------------------------------------------------------
// 4. Reduced motion: no element anywhere may keep a running CSS animation or transition.
// ---------------------------------------------------------------------------------------

/** Chromium serialises durations as "0.2s", "200ms" or "1e-05s"; compare in milliseconds. */
async function motionOffenders(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const toMs = (list: string): number =>
      Math.max(
        0,
        ...list.split(",").map((token) => {
          const value = parseFloat(token);
          return token.trim().endsWith("ms") ? value : value * 1000;
        }),
      );
    const offenders: string[] = [];
    for (const el of document.querySelectorAll("*")) {
      const style = getComputedStyle(el);
      const animated =
        style.animationName !== "none" && toMs(style.animationDuration) > 1;
      const transitioned =
        style.transitionProperty !== "none" &&
        toMs(style.transitionDuration) > 1;
      if (animated || transitioned) {
        offenders.push(
          `${el.tagName.toLowerCase()}.${String(el.getAttribute("class") ?? "").slice(0, 70)} → animation ${style.animationName} ${style.animationDuration}, transition ${style.transitionProperty} ${style.transitionDuration}`,
        );
      }
    }
    return offenders;
  });
}

test.describe("matrix: reduced motion", () => {
  test.describe("when the person asks for less motion", () => {
    test.use({ reducedMotion: "reduce" });

    for (const path of ["/vet/dashboard", "/vet/cows", "/vet/alerts"]) {
      test(`${path}: nothing animates or transitions`, async ({
        page,
      }, info) => {
        test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
        await loginAs(page, "vet");
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        expect(await motionOffenders(page)).toEqual([]);
      });
    }

    test("an open review drawer and a collapsed sidebar do not animate either", async ({
      page,
    }, info) => {
      test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
      await loginAs(page, "vet");
      await page.goto("/vet/alerts?open=alert-1-001");
      await expect(page.getByRole("dialog")).toBeVisible();
      expect(await motionOffenders(page)).toEqual([]);
      await page.keyboard.press("Escape");
      await page
        .getByRole("button", { name: /Collapse sidebar|Expand sidebar/ })
        .click();
      expect(await motionOffenders(page)).toEqual([]);
    });
  });

  test.describe("when motion is allowed (so the test above is not vacuous)", () => {
    test.use({ reducedMotion: "no-preference" });

    test("the page transition really animates", async ({ page }, info) => {
      test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
      await loginAs(page, "vet");
      await page.goto("/vet/cows");
      const ms = await page
        .locator("main [class*='animate-page-in']")
        .first()
        .evaluate((el) => {
          const d = getComputedStyle(el).animationDuration;
          return parseFloat(d) * (d.endsWith("ms") ? 1 : 1000);
        });
      expect(ms).toBeGreaterThan(100);
    });
  });
});

// ---------------------------------------------------------------------------------------
// 5. Right-to-left specifics.
// ---------------------------------------------------------------------------------------

test.describe("matrix: right-to-left specifics", () => {
  test("charts and the video player stay left-to-right inside an Arabic page", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
    await loginAs(page, "vet");
    await page.goto(withLang("/vet/dashboard", "ar"));
    await page.waitForLoadState("networkidle");
    const chartDirections = await page
      .locator("main [role='img']")
      .evaluateAll((els) => els.map((el) => getComputedStyle(el).direction));
    expect(chartDirections.length).toBeGreaterThan(0);
    expect(new Set(chartDirections)).toEqual(new Set(["ltr"]));

    await page.goto(withLang("/vet/screen", "ar"));
    await expect(page.locator("video").first()).toBeVisible();
    const playerDirection = await page
      .locator("video")
      .first()
      .evaluate((el) => getComputedStyle(el).direction);
    expect(playerDirection).toBe("ltr");
  });

  test("directional icons are mirrored in Arabic and left alone in English", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
    await loginAs(page, "vet");
    const mirrored = async (): Promise<boolean[]> =>
      page
        .locator("[class*='rtl:-scale-x-100']")
        .evaluateAll((els) =>
          els.map((el) => {
            const style = getComputedStyle(el);
            // Tailwind 4 writes `scale: -1 1`; older engines fall back to a matrix transform.
            return (
              style.scale.startsWith("-1") ||
              style.transform.startsWith("matrix(-1")
            );
          }),
        );

    await page.goto(withLang("/vet/dashboard", "en"));
    await expect(page.locator("[class*='rtl:-scale-x-100']").first()).toBeAttached();
    expect((await mirrored()).some(Boolean)).toBe(false);

    await page.goto(withLang("/vet/dashboard", "ar"));
    await expect(page.locator("[class*='rtl:-scale-x-100']").first()).toBeAttached();
    const flags = await mirrored();
    expect(flags.length).toBeGreaterThan(0);
    expect(flags.every(Boolean)).toBe(true);
  });

  test("in Arabic the Labeling Tool's arrow keys follow the screen: left is next", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
    await loginAs(page, "research");
    await page.goto(withLang("/research/labeling", "ar"));
    const position = page.getByTestId("task-position");
    await expect(position).toBeVisible();
    const first = (await position.textContent()) ?? "";
    await releaseFocus(page);
    await page.keyboard.press("ArrowLeft");
    await expect(position).not.toHaveText(first);
    await releaseFocus(page);
    await page.keyboard.press("ArrowRight");
    await expect(position).toHaveText(first);
  });

  test("in English the same arrow keys keep their usual meaning: right is next", async ({
    page,
  }, info) => {
    test.skip(info.project.name !== "p8-matrix", "desktop matrix only");
    await loginAs(page, "research");
    await page.goto(withLang("/research/labeling", "en"));
    const position = page.getByTestId("task-position");
    await expect(position).toHaveText("Task 1 of 24");
    await releaseFocus(page);
    await page.keyboard.press("ArrowRight");
    await expect(position).toHaveText("Task 2 of 24");
    await releaseFocus(page);
    await page.keyboard.press("ArrowLeft");
    await expect(position).toHaveText("Task 1 of 24");
  });
});
