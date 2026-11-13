import { expect, test, type Locator, type Page } from "@playwright/test";
import { loginAs } from "./helpers";

/** Describes named "[ar]" or "[phone]" choose their own project; the rest are English desktop flows. */
test.beforeEach(({}, testInfo) => {
  if (testInfo.titlePath.some((t) => t.startsWith("[ar]") || t.startsWith("[phone]")))
    return;
  test.skip(
    testInfo.project.name !== "chromium-en",
    "English desktop flows: the Arabic and phone projects run their own checks below and the axe sweep",
  );
});

/** Desktop-only: these flows use hover-free mouse drags and wide tables. */
const desktopOnly = (name: string) => name !== "chromium-en";

/** Every page this phase built, as an admin can reach it. */
const P7_ROUTES = [
  "/research/experiments",
  "/research/experiments/exp-8",
  "/research/datasets",
  "/research/models",
  "/research/analytics",
  "/research/labeling",
  "/admin/users",
  "/admin/devices",
  "/admin/cameras",
  "/admin/logs",
  "/admin/roles",
  "/admin/audit",
];

/**
 * P7 — the Research and Admin workspaces (spec §7.10, §7.11). Each flow below
 * is something a person does, in a real browser against the mock API. Pages
 * are reached with client-side navigation where a test needs the mock
 * database to keep its state: a full reload starts the mock over.
 */

async function openLabeling(page: Page) {
  await loginAs(page, "research");
  await page.getByRole("link", { name: "Labeling tool" }).click();
  await expect(page.getByTestId("task-position")).toHaveText("Task 1 of 24");
  // The box only appears once the editor knows the picture's size; measuring
  // before that sees a hidden image (zero width) and divides by it.
  await expect(page.locator("[data-bounding-box]")).toBeVisible();
}

const position = (page: Page) => page.getByTestId("task-position");
const surface = (page: Page) => page.locator("[data-editor-surface]");
const box = (page: Page) => page.locator("[data-bounding-box]");

/** `x 326 · y 91 · w 433 · h 393` → numbers. */
async function readBox(page: Page) {
  const text = (await page.locator("[data-box-caption]").innerText()).trim();
  const m = text.match(/x (-?\d+) · y (-?\d+) · w (\d+) · h (\d+)/);
  if (!m) throw new Error(`Unexpected caption: ${text}`);
  return { x: +m[1], y: +m[2], w: +m[3], h: +m[4] };
}

async function center(locator: Locator) {
  const b = await locator.boundingBox();
  if (!b) throw new Error("Element has no box");
  return { ...b, x: b.x + b.width / 2, y: b.y + b.height / 2 };
}

/** Image pixels per screen pixel for the picture being labeled. */
async function pixelsPerScreenPixel(page: Page) {
  return page.evaluate(() => {
    const img = document.querySelector<HTMLImageElement>("[data-editor-surface] img")!;
    return img.naturalWidth / img.getBoundingClientRect().width;
  });
}

test.describe("research: experiments", () => {
  test("Compare is off until exactly two are ticked, then shows both runs side by side", async ({
    page,
  }) => {
    await loginAs(page, "research");
    const compare = page.getByRole("button", { name: /Compare selected/ });
    await expect(compare).toBeDisabled();

    await page.getByRole("checkbox", { name: "Select Exp_V8" }).check();
    await expect(compare).toBeDisabled();
    await page.getByRole("checkbox", { name: "Select Exp_V5" }).check();
    await expect(compare).toBeEnabled();
    await page.getByRole("checkbox", { name: "Select Exp_V2" }).check();
    await expect(compare).toBeDisabled();
    await page.getByRole("checkbox", { name: "Select Exp_V2" }).uncheck();

    await compare.click();
    const panel = page.getByTestId("comparison");
    await expect(panel.getByText("Exp_V8 vs Exp_V5")).toBeVisible();
    await expect(panel.getByRole("columnheader", { name: "Exp_V8" })).toBeVisible();
    await expect(panel.getByRole("cell", { name: "9.8 kg" })).toBeVisible();
    await expect(panel.getByRole("img", { name: /Weight error of Exp_V8 and Exp_V5/ })).toBeVisible();
    await expect(panel.getByRole("img", { name: /Validation loss of Exp_V8 and Exp_V5/ })).toBeVisible();
    await panel.getByRole("button", { name: "Close comparison" }).click();
    await expect(panel).toHaveCount(0);
  });

  test("ticking a box does not open the experiment, but clicking the row does", async ({ page }) => {
    await loginAs(page, "research");
    await page.getByRole("checkbox", { name: "Select Exp_V8" }).check();
    await expect(page).toHaveURL(/\/research\/experiments$/);
    await page.getByRole("cell", { name: "Exp_V7", exact: true }).click();
    await expect(page).toHaveURL(/\/research\/experiments\/exp-7$/);
  });

  test("the detail page shows the metrics, loss curve, hyperparameters and a readable confusion matrix", async ({
    page,
  }) => {
    await loginAs(page, "research");
    await page.getByRole("cell", { name: "Exp_V8", exact: true }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Exp_V8");
    await expect(page.getByRole("navigation", { name: /breadcrumb/i }).getByText("Experiments")).toBeVisible();
    await expect(page.getByText("9.8", { exact: true })).toBeVisible();
    await expect(page.getByRole("img", { name: /Training and validation loss of Exp_V8/ })).toBeVisible();
    await expect(page.getByText("PCA components")).toBeVisible();
    const matrix = page.getByRole("table", { name: /Rows are the true weight band/ });
    await expect(matrix.getByRole("columnheader", { name: "<450 kg" })).toBeVisible();
    // Every cell carries its number, so the tint is never the only signal.
    const numbers = await matrix.locator("tbody td").allInnerTexts();
    expect(numbers).toHaveLength(9);
    for (const n of numbers) expect(n).toMatch(/^\d+$/);
  });

  test("an unknown experiment says so and links back", async ({ page }) => {
    await loginAs(page, "research");
    await page.goto("/research/experiments/nope");
    await expect(page.getByRole("heading", { name: "Experiment not found", level: 3 })).toBeVisible();
    await page.getByRole("link", { name: "Back to experiments" }).click();
    await expect(page).toHaveURL(/\/research\/experiments$/);
  });
});

test.describe("research: datasets, models, analytics", () => {
  test("exports a dataset in a chosen format and confirms it", async ({ page }) => {
    await loginAs(page, "research");
    await page.getByRole("link", { name: "Datasets" }).click();
    await expect(page.getByText("22,590")).toBeVisible();
    const download = page.waitForEvent("download");
    await page.getByRole("button", { name: "Export DS_Jan as CSV" }).click();
    expect((await download).suggestedFilename()).toBe("raai-DS_Jan.csv");
    await expect(page.getByText("DS_Jan exported as CSV")).toBeVisible();
  });

  test("promoting a model asks first, names the version and stage, then moves it", async ({ page }) => {
    await loginAs(page, "research");
    await page.getByRole("link", { name: "Model registry" }).click();
    await page
      .getByRole("button", { name: "Promote to Production: weight-estimator v3.3.0-rc1" })
      .click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Promote weight-estimator v3.3.0-rc1 to Production?" }),
    ).toBeVisible();
    await expect(dialog.getByText(/over the air/)).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(page.getByRole("cell", { name: "Production", exact: true })).toHaveCount(2);

    await page
      .getByRole("button", { name: "Promote to Production: weight-estimator v3.3.0-rc1" })
      .click();
    await page.getByRole("dialog").getByRole("button", { name: "Promote to Production" }).click();
    await expect(page.getByText("weight-estimator v3.3.0-rc1 is now in Production")).toBeVisible();
    // Exactly one weight-estimator is live: the old one went back to staging.
    const weightRows = page.getByRole("row").filter({ hasText: "weight-estimator" });
    await expect(
      weightRows.getByRole("cell", { name: "Production", exact: true }),
    ).toHaveCount(1);
    await expect(
      weightRows.filter({ hasText: "v3.2.0" }).getByRole("cell", { name: "Staging", exact: true }),
    ).toBeVisible();
  });

  test("analytics charts the chosen metric and range", async ({ page }) => {
    await loginAs(page, "research");
    await page.getByRole("link", { name: "Analytics" }).click();
    await expect(page.getByText(/Average weight · All farms · last 14 days/)).toBeVisible();
    await expect(page.getByText("Simulated data")).toBeVisible();

    await page.getByLabel("Metric").selectOption("alerts_per_day");
    await page.getByRole("radio", { name: "30 days" }).click();
    await page.getByRole("button", { name: "Run query" }).click();
    await expect(page.getByText(/Alerts per day · All farms · last 30 days/)).toBeVisible();
    await expect(page.getByRole("img", { name: /Alerts per day over time/ })).toBeVisible();
  });

  test("a failing research request shows an error with Try again, never an empty list", async ({ page }) => {
    await loginAs(page, "research");
    await page.getByRole("link", { name: "Datasets" }).click();
    await page.goto("/research/datasets?mockError=research");
    await expect(page.getByText("Couldn't load datasets")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("No datasets yet")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

test.describe("research: labeling tool", () => {
  test("approving with Space advances Task N of 24 correctly", async ({ page }, info) => {
    test.skip(desktopOnly(info.project.name), "keyboard-driven; the phone project has no keyboard");
    await openLabeling(page);
    await surface(page).focus();
    for (let n = 2; n <= 4; n++) {
      await page.keyboard.press("Space");
      await expect(position(page)).toHaveText(`Task ${n} of 24`);
    }
    await expect(page.getByRole("progressbar", { name: "Labeling progress" })).toHaveAttribute(
      "aria-valuenow",
      "3",
    );
  });

  test("shows a real frame with the model's box, suggestions marked, and Approve off without a box", async ({
    page,
  }) => {
    await openLabeling(page);
    const img = page.locator("[data-editor-surface] img");
    await expect(img).toHaveAttribute("src", /\/mock-media\/labeling\/v2-01\.jpg/);
    await expect(box(page)).toBeVisible();
    await expect(page.locator("[data-handle]")).toHaveCount(8);
    await expect(page.getByText("Suggested").first()).toBeVisible();
    await expect(page.getByLabel(/Weight \(kg\)/)).toHaveValue(/^17\d\.\d$/);
    await expect(page.getByRole("button", { name: /Approve and next/ })).toBeEnabled();
  });

  test("dragging inside the box moves it, and it never leaves the picture", async ({ page }, info) => {
    test.skip(desktopOnly(info.project.name), "mouse drag");
    await openLabeling(page);
    const before = await readBox(page);
    const scale = await pixelsPerScreenPixel(page);
    const c = await center(box(page));
    await page.mouse.move(c.x, c.y);
    await page.mouse.down();
    await page.mouse.move(c.x + 40, c.y + 25, { steps: 6 });
    await page.mouse.up();
    const moved = await readBox(page);
    expect(moved.x - before.x).toBeCloseTo(40 * scale, -1);
    expect(moved.y - before.y).toBeCloseTo(25 * scale, -1);
    expect([moved.w, moved.h]).toEqual([before.w, before.h]);

    // Far past the bottom-right corner: it stops at the edge, size unchanged.
    const s = await center(surface(page));
    const c2 = await center(box(page));
    await page.mouse.move(c2.x, c2.y);
    await page.mouse.down();
    await page.mouse.move(s.x + s.width, s.y + s.height + 400, { steps: 8 });
    await page.mouse.up();
    const edge = await readBox(page);
    const natural = await page.evaluate(
      () => document.querySelector<HTMLImageElement>("[data-editor-surface] img")!.naturalWidth,
    );
    expect(edge.x + edge.w).toBeLessThanOrEqual(natural);
    expect([edge.w, edge.h]).toEqual([before.w, before.h]);
  });

  test("each of the eight handles resizes its own edges", async ({ page }, info) => {
    test.skip(desktopOnly(info.project.name), "mouse drag");
    await openLabeling(page);
    const scale = await pixelsPerScreenPixel(page);
    const drag = async (handle: string, dx: number, dy: number) => {
      const before = await readBox(page);
      const h = await center(page.locator(`[data-handle="${handle}"]`));
      await page.mouse.move(h.x, h.y);
      await page.mouse.down();
      await page.mouse.move(h.x + dx, h.y + dy, { steps: 5 });
      await page.mouse.up();
      return { before, after: await readBox(page) };
    };
    const near = (a: number, b: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(3);

    let r = await drag("e", 20, 0);
    near(r.after.w - r.before.w, 20 * scale);
    expect([r.after.x, r.after.y, r.after.h]).toEqual([r.before.x, r.before.y, r.before.h]);
    r = await drag("w", 20, 0);
    near(r.after.x - r.before.x, 20 * scale);
    near(r.before.w - r.after.w, 20 * scale);
    r = await drag("s", 0, 15);
    near(r.after.h - r.before.h, 15 * scale);
    r = await drag("n", 0, 15);
    near(r.after.y - r.before.y, 15 * scale);
    r = await drag("se", 10, 10);
    near(r.after.w - r.before.w, 10 * scale);
    near(r.after.h - r.before.h, 10 * scale);
    r = await drag("nw", 10, 10);
    near(r.after.x - r.before.x, 10 * scale);
    near(r.after.y - r.before.y, 10 * scale);
    r = await drag("ne", 10, 10);
    near(r.after.w - r.before.w, 10 * scale);
    near(r.after.y - r.before.y, 10 * scale);
    r = await drag("sw", 10, 10);
    near(r.after.x - r.before.x, 10 * scale);
    near(r.after.h - r.before.h, 10 * scale);
  });

  test("Esc during a drag puts the box back", async ({ page }, info) => {
    test.skip(desktopOnly(info.project.name), "mouse drag");
    await openLabeling(page);
    const before = await readBox(page);
    const h = await center(page.locator('[data-handle="se"]'));
    await page.mouse.move(h.x, h.y);
    await page.mouse.down();
    await page.mouse.move(h.x + 60, h.y + 60, { steps: 5 });
    expect((await readBox(page)).w).toBeGreaterThan(before.w);
    await page.keyboard.press("Escape");
    await page.mouse.up();
    expect(await readBox(page)).toEqual(before);
  });

  test("dragging on the empty picture draws a new box; a plain click keeps the old one", async ({
    page,
  }, info) => {
    test.skip(desktopOnly(info.project.name), "mouse drag");
    await openLabeling(page);
    const before = await readBox(page);
    const s = await center(surface(page));
    await page.mouse.click(s.x + 6, s.y - s.height / 2 + 6);
    expect(await readBox(page)).toEqual(before);

    const scale = await pixelsPerScreenPixel(page);
    const startX = s.x - s.width / 2 + 12;
    const startY = s.y - s.height / 2 + 12;
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    await page.mouse.move(startX + 80, startY + 50, { steps: 6 });
    await page.mouse.up();
    const drawn = await readBox(page);
    expect(Math.abs(drawn.w - 80 * scale)).toBeLessThanOrEqual(3);
    expect(Math.abs(drawn.h - 50 * scale)).toBeLessThanOrEqual(3);
    expect(drawn.x).toBeLessThan(before.x);

    await page.getByRole("button", { name: "Reset to suggestion" }).click();
    expect(await readBox(page)).toEqual(before);
  });

  test("arrow keys nudge by 1 px and Shift+arrow by 10, and do not skip the task", async ({
    page,
  }, info) => {
    test.skip(desktopOnly(info.project.name), "keyboard");
    await openLabeling(page);
    await surface(page).focus();
    const before = await readBox(page);
    await page.keyboard.press("ArrowRight");
    expect((await readBox(page)).x).toBe(before.x + 1);
    await page.keyboard.press("Shift+ArrowDown");
    expect((await readBox(page)).y).toBe(before.y + 10);
    await expect(position(page)).toHaveText("Task 1 of 24");
  });

  test("digit keys pick the disease class, which then reads Edited; R rejects, S skips", async ({
    page,
  }, info) => {
    test.skip(desktopOnly(info.project.name), "keyboard");
    await openLabeling(page);
    await surface(page).focus();
    await page.keyboard.press("4");
    await expect(page.getByRole("radio", { name: /Eye infection/ })).toBeChecked();
    await expect(page.getByText("Edited").first()).toBeVisible();

    await page.keyboard.press("s");
    await expect(position(page)).toHaveText("Task 2 of 24");
    await page.keyboard.press("r");
    await expect(page.getByText("Task 2 rejected")).toBeVisible();
    // One task was decided, so the next is the third of the same 24.
    await expect(position(page)).toHaveText("Task 3 of 24");
  });

  test("approving sends the corrected values; weight outside a cow's range is refused", async ({ page }) => {
    await openLabeling(page);
    const weight = page.getByLabel(/Weight \(kg\)/);
    await weight.fill("5");
    await expect(page.getByText(/Enter a weight between 50 and 1,200 kg/)).toBeVisible();
    await expect(page.getByRole("button", { name: /Approve and next/ })).toBeDisabled();
    await weight.fill("181.5");
    await page.getByRole("radio", { name: "5", exact: true }).click();
    await page.getByRole("button", { name: /Approve and next/ }).click();
    await expect(page.getByText("Task 1 approved")).toBeVisible();
    await expect(position(page)).toHaveText("Task 2 of 24");
  });

  test("finishing every task shows that the queue is done", async ({ page }, info) => {
    test.skip(desktopOnly(info.project.name), "keyboard");
    test.slow();
    await openLabeling(page);
    await surface(page).focus();
    for (let n = 1; n <= 24; n++) {
      await page.keyboard.press("Space");
      if (n < 24) await expect(position(page)).toHaveText(`Task ${n + 1} of 24`);
    }
    await expect(page.getByText("All labeling tasks are done.")).toBeVisible();
    await expect(page.getByText("New frames arrive as the farms sync.")).toBeVisible();
  });

  test("a failing queue shows an error and a retry, not 'all done'", async ({ page }) => {
    await loginAs(page, "research");
    await page.goto("/research/labeling?mockError=labeling");
    await expect(page.getByText("Couldn't load the labeling queue")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("All labeling tasks are done.")).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
  });
});

test.describe("admin: users", () => {
  test("search shows typed text, names the query when nothing matches, and clears", async ({ page }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Users");
    const search = page.getByRole("searchbox", { name: "Search users" });
    await search.fill("youssef");
    await expect(search).toHaveValue("youssef");
    // The typed text is painted in a readable colour, not the transparent preflight default (D-001/D-110).
    const color = await search.evaluate((el) => getComputedStyle(el).color);
    expect(color).not.toBe("rgba(0, 0, 0, 0)");
    await expect(page.getByRole("row")).toHaveCount(2); // header + Dr. Youssef Hassan
    await search.fill("zzzz");
    await expect(page.getByText("No users match “zzzz”")).toBeVisible();
    await page.getByRole("button", { name: "Clear search" }).last().click();
    await expect(page.getByText("7 users")).toBeVisible();
  });

  test("creating a user validates, flags a duplicate email, then adds the person", async ({ page }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("button", { name: "Create user" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Create user" }).click();
    await expect(dialog.getByText("Enter the person's full name.")).toBeVisible();
    await expect(dialog.getByText("Enter a valid email address.")).toBeVisible();

    await dialog.getByLabel(/Full name/).fill("Dr. Nadia Farouk");
    await dialog.getByLabel(/^Email/).fill("vet@raai.app");
    await dialog.getByRole("button", { name: "Create user" }).click();
    await expect(dialog.getByText("A user with that email already exists.")).toBeVisible();

    await dialog.getByLabel(/^Email/).fill("nadia@farm.example");
    await dialog.getByLabel("Role").selectOption("VET");
    await dialog.getByRole("button", { name: "Create user" }).click();
    await expect(page.getByText("Dr. Nadia Farouk was added as Veterinarian")).toBeVisible();
    await expect(page.getByRole("row", { name: /Dr\. Nadia Farouk/ })).toBeVisible();
    await expect(page.getByText("8 users")).toBeVisible();
  });

  test("farm access: shows what is granted, saves a change, and is only offered for vets and farm users", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    // Researchers see every farm by role, so there is nothing to grant.
    await page.getByRole("button", { name: "Actions for Dr. Mona Al-Qahtani" }).click();
    await expect(page.getByRole("menuitem", { name: "Manage farm access" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Actions for Tarek Al-Ghamdi" }).click();
    await page.getByRole("menuitem", { name: "Manage farm access" }).click();
    const dialog = page.getByRole("dialog", { name: "Farm access for Tarek Al-Ghamdi" });
    await expect(dialog.getByRole("checkbox")).toHaveCount(3);
    await expect(dialog.getByRole("checkbox", { name: /Demo Farm A/ })).toBeChecked();
    await dialog.getByRole("checkbox", { name: /Demo Farm B/ }).check();
    await dialog.getByRole("button", { name: "Save access" }).click();
    await expect(page.getByText("Farm access updated for Tarek Al-Ghamdi")).toBeVisible();
  });

  test("deactivating asks first, marks the user inactive, can be undone, and is not offered for yourself", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("button", { name: "Actions for Sara Al-Otaibi" }).click();
    await expect(page.getByRole("menuitem", { name: "Deactivate" })).toHaveCount(0);
    await page.keyboard.press("Escape");

    await page.getByRole("button", { name: "Actions for Omar Al-Dosari" }).click();
    await page.getByRole("menuitem", { name: "Deactivate" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Deactivate Omar Al-Dosari?" })).toBeVisible();
    await dialog.getByRole("button", { name: "Deactivate user" }).click();
    const row = page.getByRole("row", { name: /Omar Al-Dosari/ });
    await expect(row.getByText("Inactive")).toBeVisible();
    await expect(page.getByText("Omar Al-Dosari was deactivated")).toBeVisible();
    await page.getByRole("button", { name: "Undo" }).click();
    await expect(row.getByText("Active", { exact: true })).toBeVisible();
  });

  test("a failing users request shows an error with Try again", async ({ page }) => {
    await loginAs(page, "admin");
    await page.goto("/admin/users?mockError=admin");
    await expect(page.getByText("Couldn't load users")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("No users yet")).toHaveCount(0);
  });
});

test.describe("admin: devices, cameras, logs, roles, audit", () => {
  test("registering a device shows its API key once, with a warning and a copy button", async ({
    page,
    context,
  }) => {
    await context.grantPermissions(["clipboard-read", "clipboard-write"]);
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("link", { name: "Edge devices" }).click();
    await page.getByRole("button", { name: "Register device" }).click();
    const form = page.getByRole("dialog");
    await form.getByRole("button", { name: "Register device" }).click();
    await expect(form.getByText("Enter a name for the device.")).toBeVisible();
    await form.getByLabel(/Device name/).fill("edge-a3");
    await form.getByRole("button", { name: "Register device" }).click();

    const keyDialog = page.getByRole("dialog", { name: "API key for edge-a3" });
    await expect(keyDialog.getByText("You won't be able to see this key again.")).toBeVisible();
    const key = (await keyDialog.getByTestId("api-key").innerText()).trim();
    expect(key).toMatch(/^key_/);
    await keyDialog.getByRole("button", { name: "Copy key" }).click();
    await expect(page.getByText("Key copied")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(key);
    await keyDialog.getByRole("button", { name: "Done" }).click();

    // Gone for good: the key is not anywhere on the page any more.
    await expect(page.getByRole("row", { name: /edge-a3/ })).toBeVisible();
    await expect(page.getByText(key)).toHaveCount(0);
  });

  test("revoking a key is a named, destructive confirmation", async ({ page }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("link", { name: "Edge devices" }).click();
    await page.getByRole("button", { name: "Revoke key for edge-a1" }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByRole("heading", { name: "Revoke API key for edge-a1?" })).toBeVisible();
    await expect(dialog.getByText(/will stop syncing/)).toBeVisible();
    await dialog.getByRole("button", { name: "Revoke key" }).click();
    await expect(page.getByText("API key revoked for edge-a1")).toBeVisible();
    await expect(page.getByRole("row", { name: /edge-a1/ }).getByText("Offline")).toBeVisible();
  });

  test("camera config: Save needs a change, the address must be RTSP, and saving clears the flag", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("link", { name: "Camera config" }).click();
    // Farm B has a camera with the same name, so take the first (Demo Farm A's).
    const form = page.getByRole("form", { name: "Barn 1 – Feed lane" }).first();
    const save = form.getByRole("button", { name: "Save changes" });
    await expect(save).toBeDisabled();

    const url = form.getByLabel("RTSP URL");
    await url.fill("http://10.0.1.10/stream");
    await url.blur();
    await expect(form.getByText("The address must start with rtsp://")).toBeVisible();
    await url.fill("rtsp://10.0.9.9:554/live");
    await form.getByLabel("Confidence threshold").fill("0.62");
    await expect(form.getByText("Unsaved changes")).toBeVisible();
    await save.click();
    await expect(page.getByText("Settings saved for Barn 1 – Feed lane")).toBeVisible();
    await expect(form.getByText("Unsaved changes")).toHaveCount(0);
    await expect(save).toBeDisabled();
  });

  test("system logs: switching a level off hides it, and Grafana opens safely in a new tab", async ({
    page,
  }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("link", { name: "System logs" }).click();
    await expect(page.getByText("Showing 25 of 25")).toBeVisible();
    const errors = page.getByRole("button", { name: /^Error\s*\d+$/ });
    await expect(errors).toHaveAttribute("aria-pressed", "true");
    await errors.click();
    await expect(errors).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText(/Showing 18 of 25/)).toBeVisible();

    const grafana = page.getByRole("link", { name: /Open Grafana/ });
    await expect(grafana).toHaveAttribute("target", "_blank");
    await expect(grafana).toHaveAttribute("rel", /noopener/);
    await expect(grafana).toHaveAttribute("rel", /noreferrer/);
  });

  test("role management is a read-only matrix", async ({ page }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("link", { name: "Role management" }).click();
    await expect(
      page.getByText("Roles are defined by the platform. Contact the backend team to change them."),
    ).toBeVisible();
    await expect(page.getByRole("table").getByRole("img", { name: "Yes" }).first()).toBeVisible();
    await expect(page.getByRole("button", { name: /save|edit|assign/i })).toHaveCount(0);
  });

  test("the audit trail records an admin action, newest first", async ({ page }) => {
    await loginAs(page, "admin");
    await page.getByRole("link", { name: "Admin" }).first().click();
    await page.getByRole("button", { name: "Actions for Omar Al-Dosari" }).click();
    await page.getByRole("menuitem", { name: "Deactivate" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Deactivate user" }).click();
    await expect(page.getByText("Omar Al-Dosari was deactivated")).toBeVisible();

    await page.getByRole("link", { name: "Audit trail" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Audit trail");
    const first = page.getByRole("row").nth(1);
    await expect(first).toContainText("User deactivated");
    await expect(first).toContainText("Omar Al-Dosari");
  });

  test("only admins reach the Admin workspace", async ({ page }) => {
    await loginAs(page, "research");
    await page.goto("/admin/users");
    await expect(page).toHaveURL(/\/research\/experiments/);
    await expect(page.getByText("You don't have access to that section.")).toBeVisible();
  });
});

test.describe("[ar] research and admin in Arabic", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "chromium-ar", "Arabic project only");
  });

  for (const path of P7_ROUTES) {
    test(`${path} is right-to-left, in Arabic, with no untranslated keys`, async ({ page }) => {
      await loginAs(page, "admin");
      await page.goto(`${path}?lang=ar`);
      await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
      // The experiment page is titled with the run's own name (data), so its words are checked in the page instead.
      if (path.endsWith("exp-8")) {
        await expect(page.getByRole("main")).toContainText(/[\u0600-\u06FF]/);
      } else {
        await expect(page.getByRole("heading", { level: 1 })).toHaveText(/[\u0600-\u06FF]/);
      }
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      const text = await page.locator("body").innerText();
      // A missing key renders as its own name, e.g. "labeling.approveNext".
      expect(text).not.toMatch(
        /\b(labeling|admin|experiments|models|datasets|analytics|systemLogs|cameraConfig|permissions|audit|units|validation)\.[a-zA-Z_]+/,
      );
      // Digits stay Latin in both languages (DEC-16).
      expect(text).not.toMatch(/[\u0660-\u0669]/);
    });
  }

  test("the box editor stays left-to-right inside the Arabic page", async ({ page }) => {
    await loginAs(page, "research");
    await page.goto("/research/labeling?lang=ar");
    await expect(page.locator("[data-editor-surface]")).toHaveAttribute("dir", "ltr");
    await expect(page.locator("[data-bounding-box]")).toBeVisible();
    // The page around it mirrors: the form column sits on the visual left.
    const form = await page.getByText("الوزن (كجم)").first().boundingBox();
    const picture = await page.locator("[data-editor-surface]").boundingBox();
    expect(form!.x).toBeLessThan(picture!.x);
  });
});

test.describe("[phone] research and admin on a phone", () => {
  test.beforeEach(({}, testInfo) => {
    test.skip(testInfo.project.name !== "mobile-en", "Phone project only");
  });

  for (const path of P7_ROUTES) {
    test(`${path} does not scroll sideways`, async ({ page }) => {
      await loginAs(page, "admin");
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.waitForTimeout(400);
      const { scrollWidth, innerWidth } = await page.evaluate(() => ({
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      expect(scrollWidth).toBeLessThanOrEqual(innerWidth + 1);
    });
  }

  test("the labeling actions stay on screen while the form scrolls", async ({ page }) => {
    await loginAs(page, "research");
    await page.goto("/research/labeling");
    await expect(page.getByTestId("task-position")).toBeVisible();
    await expect(page.getByRole("button", { name: /Approve and next/ })).toBeInViewport();
    await page.mouse.wheel(0, 600);
    await expect(page.getByRole("button", { name: /Approve and next/ })).toBeInViewport();
  });
});
