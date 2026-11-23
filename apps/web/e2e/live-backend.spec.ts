import { readFileSync } from "node:fs";
import { expect, test } from "@playwright/test";

test("real login, farm selection, cow profile/weight history, and server logout", async ({
  page,
  request,
}) => {
  test.skip(
    !process.env.RAAI_LIVE_USER_FILE,
    "Opt in with RAAI_LIVE_USER_FILE and playwright.live.config.ts.",
  );
  const credentials = JSON.parse(
    readFileSync(process.env.RAAI_LIVE_USER_FILE!, "utf8"),
  ) as {
    email: string;
    password: string;
  };
  const api = process.env.RAAI_LIVE_API_URL ?? "http://127.0.0.1:5200";
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/farm/cows?lang=en");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password").fill(credentials.password);
  const loggedIn = page.waitForResponse(
    (response) =>
      response.url() === `${api}/api/v1/auth/login` &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  const login = (await (await loggedIn).json()) as {
    accessToken: string;
    user: { role: string };
  };
  expect(login.user.role).toBe("FARMER");
  await expect(page).toHaveURL(/\/farm\/cows/);
  await expect(
    page.getByText("EG-004512", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page
      .locator("span")
      .filter({ hasText: /^Unassessed$/ })
      .first(),
  ).toBeVisible();
  const farmsResponse = await request.get(`${api}/api/v1/farms`, {
    headers: { Authorization: `Bearer ${login.accessToken}` },
  });
  expect(farmsResponse.status()).toBe(200);
  expect(Array.isArray(await farmsResponse.json())).toBe(true);
  const growthLoaded = page.waitForResponse(
    (response) =>
      response.url().startsWith(api) &&
      response.url().includes("/growth-curve"),
  );
  await page.getByText("EG-004512", { exact: true }).first().click();
  await expect(page).toHaveURL(/\/farm\/cows\/[^/?]+/);
  await expect(page.getByText("412.6", { exact: false }).first()).toBeVisible();
  await expect(
    page
      .locator("span")
      .filter({ hasText: /^Unassessed$/ })
      .first(),
  ).toBeVisible();
  const growthResponse = await growthLoaded;
  expect(growthResponse.status()).toBe(200);
  expect((await growthResponse.json()).length).toBeGreaterThan(0);
  const profileResponse = await request.get(`${api}/api/v1/me`, {
    headers: { Authorization: `Bearer ${login.accessToken}` },
  });
  expect(profileResponse.status()).toBe(200);
  expect((await profileResponse.json()).farms.length).toBeGreaterThan(0);
  await page.getByRole("button", { name: /Signed in as/ }).click();
  const loggedOut = page.waitForResponse(
    (response) => response.url() === `${api}/api/v1/auth/logout`,
  );
  await page.getByRole("menuitem", { name: "Log out", exact: true }).click();
  expect((await loggedOut).status()).toBe(204);
  await expect(page).toHaveURL(/\/login/);
  expect(
    (
      await request.get(`${api}/api/v1/me`, {
        headers: { Authorization: `Bearer ${login.accessToken}` },
      })
    ).status(),
  ).toBe(401);
  expect(errors).toEqual([]);
});

test("real device monitoring shows reported sensors and telemetry history", async ({
  page,
  request,
}) => {
  test.skip(
    !process.env.RAAI_MONITORING_USER_FILE,
    "Opt in with the monitoring demo login.",
  );
  const credentials = JSON.parse(
    readFileSync(process.env.RAAI_MONITORING_USER_FILE!, "utf8"),
  ) as { email: string; password: string };
  const api = process.env.RAAI_LIVE_API_URL ?? "http://127.0.0.1:5200";
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("/vet/devices?lang=en");
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password").fill(credentials.password);
  const loggedIn = page.waitForResponse(
    (response) =>
      response.url() === `${api}/api/v1/auth/login` &&
      response.request().method() === "POST",
  );
  await page.getByRole("button", { name: "Log in", exact: true }).click();
  const login = (await (await loggedIn).json()) as { accessToken: string };
  await expect(page).toHaveURL(/\/vet\/devices/);
  const table = page.getByRole("table", { name: "Servers", exact: true });
  await expect(
    table.getByRole("meter", { name: "CPU", exact: true }),
  ).toHaveAttribute("aria-valuenow", "38");
  await expect(
    table.getByRole("meter", { name: "RAM", exact: true }),
  ).toHaveAttribute("aria-valuenow", "25");
  await expect(
    table.getByRole("meter", { name: "GPU", exact: true }),
  ).toHaveCount(0);
  await expect(
    table.getByRole("columnheader", { name: "Reading captured", exact: true }),
  ).toBeVisible();
  await expect(table).toContainText("0.2.0-demo");
  await expect(table).toContainText("Demo reading");
  await expect(table).not.toContainText("NaN");
  const headers = { Authorization: `Bearer ${login.accessToken}` };
  const devicesResponse = await request.get(`${api}/api/v1/devices`, {
    headers,
  });
  expect(devicesResponse.status()).toBe(200);
  const devices = (await devicesResponse.json()) as Array<{
    id: string;
    cpuPct?: number;
  }>;
  const device = devices.find((entry) => entry.cpuPct === 37.5);
  expect(device).toBeDefined();
  const telemetry = await request.get(
    `${api}/api/v1/devices/${device!.id}/telemetry`,
    { headers },
  );
  expect(telemetry.status()).toBe(200);
  const points = (await telemetry.json()) as Array<{
    cpuUsage?: number;
    ramUsage?: number;
  }>;
  expect(
    points.some((point) => point.cpuUsage === 37.5 && point.ramUsage === 25),
  ).toBe(true);
  expect(errors).toEqual([]);
  await request.post(`${api}/api/v1/auth/logout`, { headers });
});
