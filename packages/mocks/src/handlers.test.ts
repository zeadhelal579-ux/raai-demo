import axios from "axios";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { handlers, resetMockDb, setMockError } from "./handlers";
import { ACTIVITY_KEYS, mockCows, mockFarms, minutesFor } from "./fixtures";
import seed from "./overlay-seed.json";

/**
 * These tests prove the mock handlers actually work end to end -- real HTTP
 * calls through axios, intercepted by MSW's Node interceptor (the same
 * matching logic the browser worker uses), asserting on the real response
 * shapes. This is what stands in for browser/E2E testing in this
 * environment (no headless browser available here).
 */
const server = setupServer(...handlers);
const client = axios.create({ baseURL: "https://mock.raai.local" });

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => {
  server.resetHandlers();
  resetMockDb();
});
afterAll(() => server.close());

describe("auth", () => {
  it("uses the selected account's identity and assigned role", async () => {
    const res = await client.post("/api/v1/auth/login", {
      email: "  VET2@raai.app ",
      password: "demo-password",
    });
    expect(res.data.user).toMatchObject({ id: "user-5", role: "VET" });
    const profile = await client.get("/api/v1/me", {
      headers: { Authorization: `Bearer ${res.data.accessToken}` },
    });
    expect(profile.data.id).toBe("user-5");
  });

  it("rejects unknown accounts and invalid refresh tokens", async () => {
    await expect(client.post("/api/v1/auth/login", {
      email: "unknown@raai.app", password: "demo-password",
    })).rejects.toMatchObject({ response: { status: 401 } });
    await expect(client.post("/api/v1/auth/refresh", {
      refreshToken: "invalid",
    })).rejects.toMatchObject({ response: { status: 401 } });
  });

  it("lists the farm owner's assigned farm", async () => {
    const session = await client.post("/api/v1/auth/login", {
      email: "farmer@raai.app",
      password: "demo-password",
    });
    const response = await client.get("/api/v1/farms", {
      headers: { Authorization: `Bearer ${session.data.accessToken}` },
    });
    expect(response.data.map((farm: { id: string }) => farm.id)).toEqual(["farm-1"]);
  });

  it("returns 401 for the reserved password `wrong`, so the error path is reachable", async () => {
    await expect(
      client.post("/api/v1/auth/login", {
        email: "vet@raai.app",
        password: "wrong",
      }),
    ).rejects.toMatchObject({
      response: { status: 401 },
    });
  });
});

describe("me (profile)", () => {
  async function loginAs(email: string) {
    const res = await client.post("/api/v1/auth/login", {
      email,
      password: "x",
    });
    return res.data.accessToken as string;
  }

  it("401s with no bearer token", async () => {
    await expect(client.get("/api/v1/me")).rejects.toMatchObject({
      response: { status: 401 },
    });
  });

  it("returns the signed-in vet's profile with their farm access", async () => {
    const token = await loginAs("vet@raai.app");
    const res = await client.get("/api/v1/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.data.role).toBe("VET");
    expect(res.data.farms.length).toBeGreaterThan(0);
    expect(res.data.farms[0]).toHaveProperty("accessLevel");
  });

  it("gives ADMIN access to every farm", async () => {
    const token = await loginAs("admin@raai.app");
    const res = await client.get("/api/v1/me", {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(res.data.farms).toHaveLength(mockFarms.length);
  });

  it("updating the name persists it for the next GET", async () => {
    const token = await loginAs("vet@raai.app");
    const headers = { Authorization: `Bearer ${token}` };
    await client.put(
      "/api/v1/me",
      { fullName: "Dr. Updated Name" },
      { headers },
    );
    const res = await client.get("/api/v1/me", { headers });
    expect(res.data.fullName).toBe("Dr. Updated Name");
  });

  it("changing the password succeeds with both fields present", async () => {
    const token = await loginAs("vet@raai.app");
    const res = await client.post(
      "/api/v1/me/password",
      { currentPassword: "old", newPassword: "new-password-123" },
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(res.status).toBe(200);
  });

  it("rejects a password change missing a field", async () => {
    const token = await loginAs("vet@raai.app");
    await expect(
      client.post(
        "/api/v1/me/password",
        { currentPassword: "old" },
        { headers: { Authorization: `Bearer ${token}` } },
      ),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });
});

describe("farms + dashboard stats", () => {
  it("lists all mock farms", async () => {
    const res = await client.get("/api/v1/farms");
    expect(res.data).toHaveLength(mockFarms.length);
  });

  it("computes dashboard stats scoped to one farm", async () => {
    const farmId = mockFarms[0].id;
    const res = await client.get(`/api/v1/farms/${farmId}/dashboard-stats`);
    expect(res.status).toBe(200);
    expect(res.data.totalAnimals).toBeGreaterThan(0);
    expect(Array.isArray(res.data.weightTrend)).toBe(true);
    expect(Array.isArray(res.data.postureSplit)).toBe(true);
  });

  it("404s for an unknown farm", async () => {
    await expect(
      client.get("/api/v1/farms/does-not-exist"),
    ).rejects.toMatchObject({
      response: { status: 404 },
    });
  });
});

describe("predictions", () => {
  it("paginates and filters by farm", async () => {
    const farmId = mockFarms[0].id;
    const res = await client.get("/api/v1/predictions", {
      params: { farmId, pageSize: 5 },
    });
    expect(res.data.items.length).toBeLessThanOrEqual(5);
    expect(res.data.total).toBeGreaterThan(0);
  });
});

describe("labeling queue", () => {
  it("returns the next task and removes it from the queue on approve", async () => {
    const before = await client.get("/api/v1/research/labeling-task", {
      params: { limit: 1 },
    });
    expect(before.data).toHaveLength(1);
    const taskId = before.data[0].id;

    await client.post(`/api/v1/research/labeling-task/${taskId}/approve`);

    const after = await client.get("/api/v1/research/labeling-task", {
      params: { limit: 50 },
    });
    expect(
      after.data.find((t: { id: string }) => t.id === taskId),
    ).toBeUndefined();
  });
});

describe("model registry", () => {
  it("promotes a model to the next stage", async () => {
    const list = await client.get("/api/v1/research/models");
    const staging = list.data.find(
      (m: { stage: string }) => m.stage === "staging",
    );
    expect(staging).toBeTruthy();

    const res = await client.post(
      `/api/v1/research/models/${staging.id}/promote`,
      {
        stage: "production",
      },
    );
    expect(res.data.stage).toBe("production");
  });
});

describe("admin: users", () => {
  it("deactivating a user keeps them in the list, flagged inactive, and blocks sign-in", async () => {
    const before = await client.get("/api/v1/admin/users");
    const target = before.data.find(
      (u: { email: string }) => u.email === "tarek@raai.app",
    ) ?? before.data[3];

    await client.post(`/api/v1/admin/users/${target.id}/deactivate`);

    const after = await client.get("/api/v1/admin/users");
    const row = after.data.find((u: { id: string }) => u.id === target.id);
    expect(row.isActive).toBe(false);
    expect(after.data).toHaveLength(before.data.length);

    const login = await client
      .post("/api/v1/auth/login", { email: target.email, password: "x" })
      .catch((e) => e.response);
    expect(login.status).toBe(401);

    await client.post(`/api/v1/admin/users/${target.id}/activate`);
    const again = await client.get("/api/v1/admin/users");
    expect(
      again.data.find((u: { id: string }) => u.id === target.id).isActive,
    ).toBe(true);
  });

  it("refuses to let an admin deactivate their own account", async () => {
    const login = await client.post("/api/v1/auth/login", {
      email: "admin@raai.app",
      password: "x",
    });
    const res = await client
      .post(`/api/v1/admin/users/${login.data.user.id}/deactivate`, null, {
        headers: { Authorization: `Bearer ${login.data.accessToken}` },
      })
      .catch((e) => e.response);
    expect(res.status).toBe(409);
  });

  it("rejects a second user with the same email", async () => {
    const res = await client
      .post("/api/v1/admin/users", {
        fullName: "Copy",
        email: "VET@raai.app",
        role: "VET",
      })
      .catch((e) => e.response);
    expect(res.status).toBe(409);
    expect(res.data.message).toMatch(/already exists/);
  });

  it("creates a user and adds them to the list", async () => {
    const before = await client.get("/api/v1/admin/users");

    const res = await client.post("/api/v1/admin/users", {
      fullName: "Test User",
      email: "newuser@raai.app",
      role: "VET",
    });
    expect(res.status).toBe(201);
    expect(res.data.email).toBe("newuser@raai.app");

    const after = await client.get("/api/v1/admin/users");
    expect(after.data).toHaveLength(before.data.length + 1);
  });

  it("returns seeded farm access for a user", async () => {
    const res = await client.get("/api/v1/admin/users/user-2/farm-access");
    expect(res.data.length).toBeGreaterThan(0);
    expect(
      res.data.every((row: { userId: string }) => row.userId === "user-2"),
    ).toBe(true);
  });

  it("replaces a user's farm access on update", async () => {
    await client.put("/api/v1/admin/users/user-4/farm-access", {
      farmIds: ["farm-2", "farm-3"],
    });

    const after = await client.get("/api/v1/admin/users/user-4/farm-access");
    expect(
      after.data.map((row: { farmId: string }) => row.farmId).sort(),
    ).toEqual(["farm-2", "farm-3"]);
  });
});

const FARM_A = "farm-1";

describe("herd (cattle, not sheep)", () => {
  it("has 100 / 90 / 80 cattle on the three farms with stable ids and tags", async () => {
    for (const [farmId, count] of [
      ["farm-1", 100],
      ["farm-2", 90],
      ["farm-3", 80],
    ] as const) {
      const res = await client.get("/api/v1/animals", {
        params: { farmId, pageSize: 200 },
      });
      expect(res.data.total).toBe(count);
    }
    const cow = (await client.get("/api/v1/animals/cow-1-1001")).data;
    expect(cow.tagId).toBe("TAG-1001");
    expect(cow.species).toBe("Cattle");
  });

  it("gives every cow a realistic cattle weight and no sheep or goat breeds", async () => {
    const res = await client.get("/api/v1/animals", {
      params: { farmId: FARM_A, pageSize: 200 },
    });
    const cows = res.data.items as Array<{
      breed: string;
      currentWeightKg: number;
      id: string;
    }>;
    expect(
      cows.some((c) => /najdi|naeimi|harri|ardi|damascus/i.test(c.breed)),
    ).toBe(false);
    const avg = cows.reduce((s, c) => s + c.currentWeightKg, 0) / cows.length;
    expect(avg).toBeGreaterThan(400);
    expect(avg).toBeLessThan(700);
  });

  it("filters the cows list by health status and by tag search", async () => {
    const sick = await client.get("/api/v1/animals", {
      params: { farmId: FARM_A, status: "sick" },
    });
    expect(
      sick.data.items.map((c: { tagId: string }) => c.tagId).sort(),
    ).toEqual(["TAG-1014", "TAG-1037", "TAG-1062"]);
    const found = await client.get("/api/v1/animals", {
      params: { farmId: FARM_A, q: "1027" },
    });
    expect(found.data.items).toHaveLength(1);
    expect(found.data.items[0].tagId).toBe("TAG-1027");
  });

  it("lists cows that need attention first by default", async () => {
    const res = await client.get("/api/v1/animals", {
      params: { farmId: FARM_A, pageSize: 12 },
    });
    const statuses = res.data.items.map(
      (c: { healthStatus: string }) => c.healthStatus,
    );
    expect(statuses.slice(0, 3)).toEqual(["sick", "sick", "sick"]);
    expect(statuses.slice(3, 9)).toEqual(Array(6).fill("suspected"));
  });

  it("keeps every cow-day at exactly 1440 minutes, with the model's status per activity", () => {
    for (const cow of mockCows) {
      for (const offset of [0, 1, 2, 7, 30, 59]) {
        const minutes = minutesFor(cow, offset);
        expect(ACTIVITY_KEYS.reduce((s, k) => s + minutes[k], 0)).toBe(1440);
      }
    }
  });

  it("returns a 90-day growth curve and a 7-day daily activity log", async () => {
    const growth = await client.get("/api/v1/animals/cow-1-1014/growth-curve", {
      params: { days: 90 },
    });
    expect(growth.data).toHaveLength(90);
    expect(growth.data.at(-1)).toHaveProperty("weightKg", 377.4);
    // TAG-1014 was 412 kg three days ago (-8.4%).
    expect(growth.data.at(-4).weightKg).toBeGreaterThan(405);

    const activity = await client.get(
      "/api/v1/animals/cow-1-1014/daily-activity",
      { params: { days: 7 } },
    );
    expect(activity.data).toHaveLength(7);
    const today = activity.data.at(-1);
    expect(today.activities).toHaveLength(6);
    expect(
      today.activities.find((a: { key: string }) => a.key === "eating").status,
    ).toBe("low");
  });

  it("builds a timeline and accepts a note", async () => {
    const before = (await client.get("/api/v1/animals/cow-1-1014/timeline"))
      .data;
    expect(before.some((e: { kind: string }) => e.kind === "alert")).toBe(true);
    const res = await client.post("/api/v1/animals/cow-1-1014/notes", {
      text: "Moved to the hospital pen.",
    });
    expect(res.status).toBe(201);
    const after = (await client.get("/api/v1/animals/cow-1-1014/timeline"))
      .data;
    expect(after[0].description).toBe("Moved to the hospital pen.");
    await expect(
      client.post("/api/v1/animals/cow-1-1014/notes", { text: "  " }),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });
});

describe("dashboard numbers are consistent with the rows behind them", () => {
  it("health summary equals the cows list grouped by health (91 / 6 / 3)", async () => {
    const summary = (await client.get(`/api/v1/farms/${FARM_A}/health-summary`))
      .data;
    expect(summary).toMatchObject({
      total: 100,
      healthy: 91,
      suspected: 6,
      sick: 3,
    });
    const cows = (
      await client.get("/api/v1/animals", {
        params: { farmId: FARM_A, pageSize: 200 },
      })
    ).data.items as Array<{ healthStatus: string }>;
    for (const level of ["healthy", "suspected", "sick"] as const) {
      expect(cows.filter((c) => c.healthStatus === level).length).toBe(
        summary[level],
      );
    }
  });

  it("dashboard-stats activeAlerts equals the pending-review alerts", async () => {
    const stats = (await client.get(`/api/v1/farms/${FARM_A}/dashboard-stats`))
      .data;
    const pending = (
      await client.get("/api/v1/health-alerts", {
        params: { farmId: FARM_A, status: "pending_review" },
      })
    ).data;
    expect(stats.activeAlerts).toBe(pending.length);
    expect(pending).toHaveLength(9);
    expect(stats.totalAnimals).toBe(100);
  });

  it("today's vitals show the owner's deviations: 99 / 98 / 99 / 96 out of 100", async () => {
    const vitals = (await client.get(`/api/v1/farms/${FARM_A}/daily-vitals`))
      .data;
    const normal = Object.fromEntries(
      vitals.rows.map((r: { key: string; normalCount: number }) => [
        r.key,
        r.normalCount,
      ]),
    );
    expect(normal).toMatchObject({
      eating: 99,
      drinking: 98,
      walking: 99,
      sleeping: 96,
    });
    const sleeping = vitals.rows.find(
      (r: { key: string }) => r.key === "sleeping",
    );
    expect(
      sleeping.deviations.map((d: { tagId: string }) => d.tagId).sort(),
    ).toEqual(["TAG-1005", "TAG-1027", "TAG-1044", "TAG-1071"]);
    expect(
      sleeping.deviations.every(
        (d: { direction: string; alertId?: string }) =>
          d.direction === "low" && d.alertId,
      ),
    ).toBe(true);
  });
});

describe("vitals log", () => {
  it("returns one row per cow per day, newest day first, with reference ranges", async () => {
    const res = await client.get("/api/v1/vitals", {
      params: { farmId: FARM_A, pageSize: 50 },
    });
    expect(res.data.total).toBe(100 * 7);
    const first = res.data.items[0];
    expect(first.date).toBe(res.data.items[1].date);
    expect(first.activities[0]).toHaveProperty("referenceMinMinutes");
    expect(
      res.data.items.slice(0, 3).map((r: { tagId: string }) => r.tagId),
    ).toEqual(["TAG-1014", "TAG-1037", "TAG-1062"]);
  });

  it("filters to deviations only and by health status", async () => {
    const dev = await client.get("/api/v1/vitals", {
      params: {
        farmId: FARM_A,
        from: new Date().toISOString().slice(0, 10),
        deviationsOnly: "true",
        pageSize: 100,
      },
    });
    expect(
      dev.data.items.map((r: { tagId: string }) => r.tagId).sort(),
    ).toEqual([
      "TAG-1005",
      "TAG-1014",
      "TAG-1027",
      "TAG-1037",
      "TAG-1044",
      "TAG-1071",
    ]);
    expect(
      dev.data.items.every(
        (r: { activities: Array<{ status: string }>; weightStatus?: string }) =>
          r.weightStatus || r.activities.some((a) => a.status !== "normal"),
      ),
    ).toBe(true);
    const sick = await client.get("/api/v1/vitals", {
      params: { farmId: FARM_A, status: "sick", pageSize: 100 },
    });
    expect(
      sick.data.items.every(
        (r: { healthStatus: string }) => r.healthStatus === "sick",
      ),
    ).toBe(true);
  });
});

describe("health alerts: the vet-confirmation queue", () => {
  it("lists alerts sick first, with reasons the UI renders through i18n", async () => {
    const list = (
      await client.get("/api/v1/health-alerts", {
        params: { farmId: FARM_A, status: "pending_review" },
      })
    ).data;
    expect(
      list.slice(0, 3).every((a: { level: string }) => a.level === "sick"),
    ).toBe(true);
    const a1014 = list.find((a: { tagId: string }) => a.tagId === "TAG-1014");
    expect(a1014.reasons[0]).toMatchObject({
      code: "weight_drop",
      params: { pct: 8.4, days: 3, fromKg: 412, toKg: 377.4, referencePct: 3 },
    });
    expect(a1014.reasons[1].code).toBe("not_eating");
  });

  it("has 14 decided alerts for Farm A: 6 confirmed, 5 rejected, 3 follow-up", async () => {
    const all = (
      await client.get("/api/v1/health-alerts", { params: { farmId: FARM_A } })
    ).data as Array<{ status: string; decision?: { followUpAt?: string } }>;
    expect(all).toHaveLength(23);
    expect(all.filter((a) => a.status === "confirmed")).toHaveLength(6);
    expect(all.filter((a) => a.status === "rejected")).toHaveLength(5);
    const followUps = all.filter((a) => a.status === "follow_up");
    expect(followUps).toHaveLength(3);
    expect(
      followUps.filter(
        (a) => (a.decision?.followUpAt ?? "") > new Date().toISOString(),
      ),
    ).toHaveLength(2);
  });

  it("returns weight history and recent activity in the detail", async () => {
    const detail = (await client.get("/api/v1/health-alerts/alert-1-001")).data;
    expect(detail.weightHistory).toHaveLength(14);
    expect(detail.recentActivity).toHaveLength(3);
  });

  it("a decision moves the alert out of pending_review and the counts change", async () => {
    const before = (await client.get(`/api/v1/farms/${FARM_A}/dashboard-stats`))
      .data.activeAlerts;
    const res = await client.post(
      "/api/v1/health-alerts/alert-1-001/decision",
      {
        decision: "confirm",
        diagnosis: "Digestive issue",
        treatmentPlan: "Rumen stimulant",
      },
    );
    expect(res.data.status).toBe("confirmed");
    expect(res.data.decision.diagnosis).toBe("Digestive issue");

    const pending = (
      await client.get("/api/v1/health-alerts", {
        params: { farmId: FARM_A, status: "pending_review" },
      })
    ).data;
    expect(
      pending.find((a: { id: string }) => a.id === "alert-1-001"),
    ).toBeUndefined();
    const after = (await client.get(`/api/v1/farms/${FARM_A}/dashboard-stats`))
      .data.activeAlerts;
    expect(after).toBe(before - 1);

    // The decision appears in the audit trail and in the cow's report.
    const audit = (
      await client.get("/api/v1/audit-logs", {
        params: { farmId: FARM_A, pageSize: 5 },
      })
    ).data.items;
    expect(audit[0]).toMatchObject({
      action: "alert.confirm",
      targetLabel: "TAG-1014",
    });
    const report = (await client.get("/api/v1/reports/rep-1-001")).data;
    expect(report.assessment.diagnosis).toBe("Digestive issue");
  });

  it("rejecting an alert makes the cow healthy again; reopening is the undo", async () => {
    await client.post("/api/v1/health-alerts/alert-1-009/decision", {
      decision: "reject",
      note: "False alarm",
    });
    expect(
      (await client.get(`/api/v1/farms/${FARM_A}/health-summary`)).data,
    ).toMatchObject({ healthy: 92, suspected: 5 });
    const undone = await client.post(
      "/api/v1/health-alerts/alert-1-009/decision",
      { decision: "reopen" },
    );
    expect(undone.data.status).toBe("pending_review");
    expect(undone.data.decision).toBeUndefined();
    expect(
      (await client.get(`/api/v1/farms/${FARM_A}/health-summary`)).data,
    ).toMatchObject({ healthy: 91, suspected: 6 });
  });

  it("validates decisions: a diagnosis to confirm, a date to follow up", async () => {
    await expect(
      client.post("/api/v1/health-alerts/alert-1-001/decision", {
        decision: "confirm",
      }),
    ).rejects.toMatchObject({ response: { status: 400 } });
    await expect(
      client.post("/api/v1/health-alerts/alert-1-001/decision", {
        decision: "follow_up",
      }),
    ).rejects.toMatchObject({ response: { status: 400 } });
    const ok = await client.post("/api/v1/health-alerts/alert-1-001/decision", {
      decision: "follow_up",
      followUpAt: "2030-01-01",
    });
    expect(ok.data.status).toBe("follow_up");
  });
});

describe("devices: cameras and servers", () => {
  it("Farm A has 8 cameras (Barn 2 – Milking offline for 12 minutes) and 2 servers", async () => {
    const cams = (
      await client.get("/api/v1/cameras", { params: { farmId: FARM_A } })
    ).data;
    expect(cams).toHaveLength(8);
    const offline = cams.filter(
      (c: { status: string }) => c.status !== "online",
    );
    expect(offline).toHaveLength(1);
    expect(offline[0]).toMatchObject({
      name: "Barn 2 – Milking",
      status: "offline",
      issue: "no_signal",
    });
    const minutes = (Date.now() - Date.parse(offline[0].issueSince)) / 60000;
    expect(minutes).toBeGreaterThan(11);
    expect(minutes).toBeLessThan(14);

    const servers = (
      await client.get("/api/v1/devices", { params: { farmId: FARM_A } })
    ).data;
    expect(servers.map((s: { name: string }) => s.name)).toEqual([
      "edge-a1",
      "edge-a2",
    ]);
    expect(servers[0]).toMatchObject({
      cpuPct: 45,
      ramPct: 60,
      gpuPct: 71,
      diskUsedGb: 412,
      diskTotalGb: 512,
    });
  });
});

describe("screen: clips, live sources and the simulated overlay", () => {
  it("lists recorded clips per camera, newest first, with the real media files", async () => {
    const clips = (
      await client.get("/api/v1/screen/clips", {
        params: { cameraId: "cam-1-5" },
      })
    ).data;
    expect(clips).toHaveLength(1);
    expect(clips[0]).toMatchObject({
      id: "clip-1-v2",
      frameCount: 291,
      width: 1280,
      videoUrl: "/mock-media/V2-cow-standing-grazing.mp4",
    });
  });

  it("explains why live video is unavailable, and simulates it where it exists", async () => {
    const offline = (await client.get("/api/v1/screen/cameras/cam-1-3/live"))
      .data;
    expect(offline).toMatchObject({
      available: false,
      reason: "camera_offline",
    });
    const elsewhere = (await client.get("/api/v1/screen/cameras/cam-1-6/live"))
      .data;
    expect(elsewhere).toMatchObject({
      available: false,
      reason: "not_on_farm_network",
    });
    const live = (await client.get("/api/v1/screen/cameras/cam-1-5/live")).data;
    expect(live).toMatchObject({ available: true, simulated: true });
  });

  it("V2 overlay frame 46 sits within 2 px of the reference pose and weighs ~176.8 kg", async () => {
    const overlay = (await client.get("/api/v1/screen/clips/clip-1-v2/overlay"))
      .data;
    expect(overlay).toMatchObject({ frameCount: 291, simulated: true });
    expect(overlay.detections).toHaveLength(291);
    const d = overlay.detections[46];
    const [x0, y0, x1, y1] = seed.clips.V2.referenceBBoxPx;
    expect(Math.abs(d.bbox[0] - x0)).toBeLessThan(2);
    expect(Math.abs(d.bbox[1] - y0)).toBeLessThan(2);
    expect(Math.abs(d.bbox[2] - (x1 - x0))).toBeLessThan(2);
    expect(Math.abs(d.bbox[3] - (y1 - y0))).toBeLessThan(2);
    const reference = seed.clips.V2.keypointsPx as Record<string, number[]>;
    expect(d.keypoints).toHaveLength(9);
    for (const k of d.keypoints) {
      expect(Math.abs(k.x - reference[k.name][0])).toBeLessThan(2);
      expect(Math.abs(k.y - reference[k.name][1])).toBeLessThan(2);
    }
    expect(d.weightKg).toBeGreaterThanOrEqual(176.0);
    expect(d.weightKg).toBeLessThanOrEqual(177.6);
    expect(d).toMatchObject({
      posture: "STANDING",
      trackId: "R001",
      tagId: "TAG-1001",
      distanceM: expect.closeTo(2.57, 1),
    });
  });

  it("V1 overlay is a lying cow with no weight and no keypoints", async () => {
    const overlay = (await client.get("/api/v1/screen/clips/clip-1-v1/overlay"))
      .data;
    expect(overlay.detections).toHaveLength(601);
    expect(overlay.detections[100]).toMatchObject({
      posture: "LYING",
      weightRejectedReason: "not_standing",
      keypoints: [],
      tagId: "TAG-1002",
    });
    expect(overlay.detections[100].weightKg).toBeUndefined();
    await expect(
      client.get("/api/v1/screen/clips/nope/overlay"),
    ).rejects.toMatchObject({ response: { status: 404 } });
  });

  it("accepts a detection correction", async () => {
    const res = await client.post("/api/v1/detections/corrections", {
      trackId: "R001",
      clipId: "clip-1-v2",
      frame: 46,
      posture: "STANDING",
      activity: "eating",
    });
    expect(res.status).toBe(201);
    await expect(
      client.post("/api/v1/detections/corrections", {}),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });
});

describe("reports", () => {
  it("Farm A has 40 reports, 8 saved, including one per alert and an Arabic summary", async () => {
    const all = (
      await client.get("/api/v1/reports", {
        params: { farmId: FARM_A, pageSize: 100 },
      })
    ).data;
    expect(all.total).toBe(40);
    const saved = (
      await client.get("/api/v1/reports", {
        params: { farmId: FARM_A, saved: "true" },
      })
    ).data;
    expect(saved.total).toBe(8);
    const kinds = all.items.map((r: { kind: string }) => r.kind);
    expect(kinds.filter((k: string) => k === "health_alert")).toHaveLength(23);
    expect(kinds.filter((k: string) => k === "device_issue")).toHaveLength(1);
    const detail = (await client.get("/api/v1/reports/rep-1-001")).data;
    expect(detail.summaryAr).toMatch(/[\u0600-\u06FF]/);
    expect(detail.findings.length).toBeGreaterThan(0);
    expect(detail.cow.tagId).toBe("TAG-1014");
  });

  it("filters by kind, level and cow tag, and paginates", async () => {
    const kind = (
      await client.get("/api/v1/reports", {
        params: { farmId: FARM_A, kind: "daily_summary" },
      })
    ).data;
    expect(
      kind.items.every((r: { kind: string }) => r.kind === "daily_summary"),
    ).toBe(true);
    const critical = (
      await client.get("/api/v1/reports", {
        params: { farmId: FARM_A, level: "critical" },
      })
    ).data;
    expect(critical.total).toBeGreaterThan(0);
    const tag = (
      await client.get("/api/v1/reports", {
        params: { farmId: FARM_A, tag: "1014" },
      })
    ).data;
    expect(
      tag.items.every((r: { tagId?: string }) => r.tagId === "TAG-1014"),
    ).toBe(true);
    const page = (
      await client.get("/api/v1/reports", {
        params: { farmId: FARM_A, pageSize: 10, page: 2 },
      })
    ).data;
    expect(page.items).toHaveLength(10);
    expect(page.page).toBe(2);
  });

  it("toggles saved, exports a real PDF and generates a new report", async () => {
    const res = await client.put("/api/v1/reports/rep-1-001/saved", {
      saved: true,
    });
    expect(res.data).toEqual({ saved: true });
    expect((await client.get("/api/v1/reports/rep-1-001")).data.saved).toBe(
      true,
    );

    const pdf = await client.get("/api/v1/reports/rep-1-001/export", {
      params: { format: "pdf" },
      responseType: "arraybuffer",
    });
    expect(pdf.headers["content-type"]).toContain("application/pdf");
    expect(Buffer.from(pdf.data).subarray(0, 5).toString()).toBe("%PDF-");

    const job = await client.post("/api/v1/veterinary/generate-llm-report", {
      farmId: FARM_A,
      kind: "cow_health",
      animalId: "cow-1-1005",
    });
    expect(job.data.jobId).toBeTruthy();
    const list = (
      await client.get("/api/v1/reports", {
        params: { farmId: FARM_A, tag: "1005", kind: "cow_health" },
      })
    ).data;
    expect(
      list.items.some((r: { id: string }) => r.id === job.data.jobId),
    ).toBe(true);
    await expect(
      client.post("/api/v1/veterinary/generate-llm-report", {
        farmId: FARM_A,
        kind: "cow_health",
      }),
    ).rejects.toMatchObject({ response: { status: 400 } });
  });
});

describe("audit trail", () => {
  it("returns at least 20 entries, paginated, newest first (regression for D-081)", async () => {
    const res = await client.get("/api/v1/audit-logs", {
      params: { pageSize: 25 },
    });
    expect(res.data.total).toBeGreaterThanOrEqual(20);
    expect(res.data.items).toHaveLength(25);
    const dates = res.data.items.map((e: { createdAt: string }) => e.createdAt);
    expect(dates).toEqual([...dates].sort().reverse());
    expect(res.data.items[0]).toHaveProperty("userName");
    expect(res.data.items[0]).not.toHaveProperty("farmId");
  });

  it("filters by user and action", async () => {
    const res = await client.get("/api/v1/audit-logs", {
      params: { action: "alert.confirm", pageSize: 100 },
    });
    expect(res.data.items.length).toBeGreaterThan(0);
    expect(
      res.data.items.every(
        (e: { action: string }) => e.action === "alert.confirm",
      ),
    ).toBe(true);
  });
});

describe("failure injection (?mockError)", () => {
  it("makes one resource return 500 while the others keep working", async () => {
    setMockError("alerts");
    await expect(
      client.get("/api/v1/health-alerts", { params: { farmId: FARM_A } }),
    ).rejects.toMatchObject({ response: { status: 500 } });
    expect(
      (await client.get("/api/v1/cameras", { params: { farmId: FARM_A } }))
        .status,
    ).toBe(200);
    setMockError(null);
    expect(
      (
        await client.get("/api/v1/health-alerts", {
          params: { farmId: FARM_A },
        })
      ).status,
    ).toBe(200);
  });

  it.each([
    "devices",
    "cameras",
    "vitals",
    "reports",
    "audit",
    "clips",
    "overlay",
    "animals",
  ] as const)("covers %s", async (resource) => {
    const paths: Record<typeof resource, string> = {
      devices: "/api/v1/devices",
      cameras: "/api/v1/cameras",
      vitals: "/api/v1/vitals",
      reports: "/api/v1/reports",
      audit: "/api/v1/audit-logs",
      clips: "/api/v1/screen/clips",
      overlay: "/api/v1/screen/clips/clip-1-v2/overlay",
      animals: "/api/v1/animals",
    };
    setMockError(resource);
    await expect(client.get(paths[resource])).rejects.toMatchObject({
      response: { status: 500 },
    });
  });
});

describe("forgot password", () => {
  it("always answers 202, whether or not the email exists", async () => {
    const res = await client.post("/api/v1/auth/forgot-password", {
      email: "nobody@example.com",
    });
    expect(res.status).toBe(202);
  });
});

describe("labeling queue v2 (P7)", () => {
  it("holds 24 tasks, each a real frame with a suggested box inside the picture", async () => {
    const res = await client.get("/api/v1/research/labeling-task", {
      params: { limit: 100 },
    });
    expect(res.data).toHaveLength(24);
    for (const task of res.data) {
      expect(task.imageUrl).toMatch(/^\/mock-media\/labeling\/v[12]-\d\d\.jpg$/);
      const { x, y, width, height } = task.suggestedBox;
      const frame = task.imageUrl.includes("/v2-")
        ? { w: 1280, h: 720 }
        : { w: 480, h: 270 };
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x + width).toBeLessThanOrEqual(frame.w);
      expect(y + height).toBeLessThanOrEqual(frame.h);
    }
  });

  it("never suggests a weight for a lying animal", async () => {
    const res = await client.get("/api/v1/research/labeling-task", {
      params: { limit: 100 },
    });
    const lying = res.data.filter(
      (t: { llmSuggestions: { posture: string } }) =>
        t.llmSuggestions.posture === "LYING",
    );
    expect(lying.length).toBeGreaterThan(0);
    for (const t of lying) expect(t.llmSuggestions.weight).toBeUndefined();
  });

  it("approve and reject both take the task out of the queue; an unknown id is a 404", async () => {
    await client.post("/api/v1/research/labeling-task/label-task-1/approve", {
      boundingBox: { x: 1, y: 2, width: 3, height: 4 },
      posture: "STANDING",
    });
    await client.post("/api/v1/research/labeling-task/label-task-2/reject");
    const left = await client.get("/api/v1/research/labeling-task", {
      params: { limit: 100 },
    });
    expect(left.data).toHaveLength(22);
    const missing = await client
      .post("/api/v1/research/labeling-task/nope/reject")
      .catch((e) => e.response);
    expect(missing.status).toBe(404);
  });

  it("?mockError=labeling fails the queue only", async () => {
    setMockError("labeling");
    const failing = await client
      .get("/api/v1/research/labeling-task")
      .catch((e) => e.response);
    expect(failing.status).toBe(500);
    const fine = await client.get("/api/v1/research/datasets");
    expect(fine.status).toBe(200);
  });
});

describe("research (P7)", () => {
  it("has eight experiments whose error improves from the first to the last", async () => {
    const res = await client.get("/api/v1/research/experiments");
    expect(res.data).toHaveLength(8);
    expect(res.data[7].mae).toBeLessThan(res.data[0].mae);
  });

  it("every experiment has a loss curve that falls and a confusion matrix whose rows add up", async () => {
    const list = await client.get("/api/v1/research/experiments");
    for (const exp of list.data) {
      const { data } = await client.get(`/api/v1/research/experiments/${exp.id}`);
      const curve = data.lossCurve;
      expect(curve[curve.length - 1].valLoss).toBeLessThan(curve[0].valLoss);
      expect(data.classLabels).toHaveLength(3);
      const totals = data.confusionMatrix.map((r: number[]) =>
        r.reduce((a, b) => a + b, 0),
      );
      expect(totals).toEqual([58, 96, 46]);
    }
  });

  it("promoting to production demotes the version it replaces", async () => {
    await client.post("/api/v1/research/models/model-2/promote", {
      stage: "production",
    });
    const list = await client.get("/api/v1/research/models");
    const weight = list.data.filter(
      (m: { modelName: string }) => m.modelName === "weight-estimator",
    );
    expect(
      weight.filter((m: { stage: string }) => m.stage === "production"),
    ).toHaveLength(1);
    expect(
      weight.find((m: { id: string }) => m.id === "model-1").stage,
    ).toBe("staging");
  });

  it("only the weight model carries a weight error", async () => {
    const list = await client.get("/api/v1/research/models");
    for (const m of list.data) {
      expect(m.benchmarkMae === undefined).toBe(m.modelName !== "weight-estimator");
    }
  });

  it("datasets add up: labeled and pending never exceed the total", async () => {
    const res = await client.get("/api/v1/research/datasets");
    for (const d of res.data) {
      expect(d.labeledImages + d.pendingImages).toBeLessThanOrEqual(d.totalImages);
    }
  });

  it("exports a dataset in each format as a downloadable data URL", async () => {
    for (const format of ["coco", "yolo", "csv"]) {
      const res = await client.get("/api/v1/research/exports", {
        params: { datasetId: "dataset-1", format },
      });
      expect(res.data.downloadUrl).toMatch(/^data:/);
    }
    const bad = await client
      .get("/api/v1/research/exports", {
        params: { datasetId: "nope", format: "csv" },
      })
      .catch((e) => e.response);
    expect(bad.status).toBe(400);
  });

  it("analytics: the same query gives the same cattle-sized series, and it matches the dashboard", async () => {
    const q = { metric: "avg_weight", farmId: "farm-1", days: 14 };
    const a = await client.post("/api/v1/research/analytics/query", q);
    const b = await client.post("/api/v1/research/analytics/query", q);
    expect(a.data).toEqual(b.data);
    expect(a.data.points).toHaveLength(14);
    expect(a.data.unit).toBe("kg");
    for (const p of a.data.points) {
      expect(p.value).toBeGreaterThan(250);
      expect(p.value).toBeLessThan(700);
    }
    const stats = await client.get("/api/v1/farms/farm-1/dashboard-stats");
    expect(a.data.points[13].value).toBeCloseTo(stats.data.avgWeightKg, 0);
  });

  it("analytics refuses a query with no metric", async () => {
    const res = await client
      .post("/api/v1/research/analytics/query", { days: 7 })
      .catch((e) => e.response);
    expect(res.status).toBe(400);
  });
});

describe("admin (P7)", () => {
  it("camera config: rejects a non-RTSP address and records an audit entry on a valid change", async () => {
    const bad = await client
      .put("/api/v1/admin/camera-config/camera-1", { rtspUrl: "http://x" })
      .catch((e) => e.response);
    expect(bad.status).toBe(400);

    const ok = await client.put("/api/v1/admin/camera-config/camera-1", {
      rtspUrl: "rtsp://10.0.9.9:554/live",
      confidenceThreshold: 0.55,
    });
    expect(ok.data.rtspUrl).toBe("rtsp://10.0.9.9:554/live");
    const audit = await client.get("/api/v1/audit-logs", {
      params: { farmId: "farm-1", pageSize: 5 },
    });
    expect(audit.data.items[0].action).toBe("camera.update");
  });

  it("registering a device and revoking its key both reach the audit trail", async () => {
    const reg = await client.post("/api/v1/devices/register", {
      farmId: "farm-1",
      name: "edge-new",
      hardwareTier: "Tier2",
    });
    expect(reg.data.apiKey).toMatch(/^key_/);
    await client.post(`/api/v1/devices/${reg.data.id}/revoke-key`);
    const audit = await client.get("/api/v1/audit-logs", {
      params: { farmId: "farm-1", pageSize: 5 },
    });
    expect(audit.data.items.slice(0, 2).map((e: { action: string }) => e.action)).toEqual([
      "device.revoke_key",
      "device.register",
    ]);
  });

  it("changing farm access writes an audit entry that names the user", async () => {
    await client.put("/api/v1/admin/users/user-4/farm-access", {
      farmIds: ["farm-2"],
    });
    const audit = await client.get("/api/v1/audit-logs", {
      params: { farmId: "farm-1", pageSize: 3 },
    });
    expect(audit.data.items[0].action).toBe("user.farm_access");
    expect(audit.data.items[0].targetLabel).toBeTruthy();
  });

  it("?mockError=admin fails the admin endpoints", async () => {
    setMockError("admin");
    for (const path of [
      "/api/v1/admin/users",
      "/api/v1/admin/camera-config",
      "/api/v1/admin/system-logs",
    ]) {
      const res = await client.get(path).catch((e) => e.response);
      expect(res.status).toBe(500);
    }
  });

  it("system logs come back newest first", async () => {
    const res = await client.get("/api/v1/admin/system-logs");
    const times = res.data.map((l: { createdAt: string }) => l.createdAt);
    expect([...times].sort().reverse()).toEqual(times);
  });
});
