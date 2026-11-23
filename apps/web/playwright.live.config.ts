import { defineConfig, devices } from "@playwright/test";

// Explicit opt-in: start a real API + Vite with mocks off before running this config.
export default defineConfig({
  testDir: "./e2e",
  testMatch: "live-backend.spec.ts",
  workers: 1,
  retries: 0,
  timeout: 45_000,
  reporter: "list",
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.RAAI_LIVE_WEB_URL ?? "http://127.0.0.1:5173",
    viewport: { width: 1440, height: 900 },
    trace: "off", // Do not persist credentials/tokens in network traces.
    video: "off",
    screenshot: "only-on-failure",
  },
});
