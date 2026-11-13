import { defineConfig, devices } from "@playwright/test";

// The two phone projects emulate an iPhone 14 (touch, mobile user agent, 390x844) on Chromium,
// so CI needs a single browser and everything it runs is what has been verified. Set PW_WEBKIT=1
// to run them on the real Safari engine instead (`npx playwright install webkit` first).
const phoneBrowser = process.env.PW_WEBKIT ? "webkit" : "chromium";

const PORT = 4173;
const BASE_URL = `http://127.0.0.1:${PORT}`;

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["html", { open: "never" }], ["github"]] : "list",
  timeout: 30_000,
  expect: { timeout: 5_000 },
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "retain-on-failure",
  },
  // Spec §12.3 test viewports: 1440x900 desktop, 390x844 phone. (Playwright's own device
  // descriptors use 1280x720 and 390x664, which are not the sizes the spec asks for.)
  // The default three projects run every other spec; `p8-matrix` and `p8-ar-mobile` run only
  // e2e/p8-matrix.spec.ts, which sets its own viewports (1440x900, 1024x768, 820x1180) and
  // covers Arabic on a phone, `?mockError`, reduced motion and the RTL specifics.
  projects: [
    {
      name: "chromium-en",
      testIgnore: /p8-matrix/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        locale: "en-GB",
      },
    },
    {
      name: "chromium-ar",
      testIgnore: /p8-matrix/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
        locale: "ar-EG",
      },
    },
    {
      name: "mobile-en",
      testIgnore: /p8-matrix/,
      use: {
        ...devices["iPhone 14"],
        defaultBrowserType: phoneBrowser,
        viewport: { width: 390, height: 844 },
        locale: "en-GB",
      },
    },
    {
      name: "p8-matrix",
      testMatch: /p8-matrix/,
      use: { ...devices["Desktop Chrome"], locale: "en-GB" },
    },
    {
      name: "p8-ar-mobile",
      testMatch: /p8-matrix/,
      use: {
        ...devices["iPhone 14"],
        defaultBrowserType: phoneBrowser,
        viewport: { width: 390, height: 844 },
        locale: "ar-EG",
      },
    },
  ],
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
  },
});
