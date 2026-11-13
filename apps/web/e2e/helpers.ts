import type { Page } from "@playwright/test";

export type DemoRole = "admin" | "vet" | "farm" | "research";

export const DEMO_ACCOUNTS: Record<
  DemoRole,
  { email: string; password: string }
> = {
  admin: { email: "admin@raai.app", password: "demo-password" },
  vet: { email: "vet@raai.app", password: "demo-password" },
  farm: { email: "farmer@raai.app", password: "demo-password" },
  research: { email: "researcher@raai.app", password: "demo-password" },
};

export const LANDING_PATH: Record<DemoRole, string> = {
  admin: "/vet/dashboard",
  vet: "/vet/dashboard",
  farm: "/farm/dashboard",
  research: "/research/experiments",
};

/** Signs in through the real UI (never seeds localStorage directly), so every
 *  run also exercises the login form itself. */
export async function loginAs(page: Page, role: DemoRole): Promise<void> {
  const { email, password } = DEMO_ACCOUNTS[role];
  await page.goto("/login");
  await page.getByLabel("Email").fill(email);
  await page.getByLabel("Password").fill(password);
  await page.getByRole("button", { name: "Log in" }).click();
  await page.waitForURL(`**${LANDING_PATH[role]}`);
}

/**
 * Below Tailwind's `md` breakpoint (768 px) the workspace tabs and the sidebar move into
 * the menu drawer, and the language toggle into the profile menu (spec §4.3). The shell
 * tests use these helpers so one assertion works at 1440x900 and at 390x844.
 */
export async function isCompactViewport(page: Page): Promise<boolean> {
  return page.evaluate(() => window.matchMedia("(max-width: 767px)").matches);
}

/** Opens the mobile menu drawer and returns it. */
export async function openNavigationDrawer(page: Page) {
  await page.getByRole("button", { name: "Menu" }).click();
  return page.getByRole("dialog");
}

/** Switches the UI to Arabic through whichever control the current viewport shows. */
export async function switchToArabic(page: Page): Promise<void> {
  if (await isCompactViewport(page)) {
    await page.getByRole("button", { name: /Signed in as/ }).click();
    await page.getByRole("menuitemradio", { name: "العربية" }).click();
  } else {
    await page.getByRole("button", { name: "العربية" }).click();
  }
}
