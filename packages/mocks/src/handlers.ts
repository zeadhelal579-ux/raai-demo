import { delay, http, HttpResponse, type HttpResponseResolver } from "msw";
import type {
  AlertDecisionAction,
  AuditLogEntry,
  CameraConfigEntry,
  Cow,
  CowReport,
  CowTimelineEvent,
  DailyActivity,
  FarmDailyVitals,
  HealthAlert,
  HealthAlertDecision,
  HealthAlertDecisionRequest,
  HealthAlertDetail,
  HealthStatus,
  HealthSummary,
  LabelingTask,
  AnalyticsQuery,
  LabelingSubmission,
  LiveSource,
  ModelVersion,
  Prediction,
  ReportKind,
  ReportListItem,
  Role,
  ServerInfo,
  User,
  UserFarmAccess,
  VetAssessment,
  VitalsRow,
} from "@raai/types";
import { buildAnalytics } from "./analytics";
import { buildMinimalPdf } from "./minimalPdf.mjs";
import { buildOverlay } from "./overlay";
import {
  ACTIVITY_KEYS,
  MOCK_NOW,
  activityFor,
  dateOffset,
  findMockCow,
  hasWeightDrop,
  initiallyClosedAlertIds,
  minutesFor,
  mockAlerts,
  mockAuditLog,
  mockCameraConfigs,
  mockCameras,
  mockClips,
  mockCows,
  mockDatasets,
  mockExperimentDetails,
  mockExperiments,
  mockFarms,
  mockLabelingTasks,
  mockModelVersions,
  mockPredictions,
  mockReports,
  mockServers,
  mockSystemLogs,
  mockUserFarmAccess,
  mockUsers,
  offsetOfDate,
  reasonTextEn,
  seedCowTimeline,
  seededNotes,
  weightAt,
  weightChange7dPct,
  weightSeries,
  mockClipSource,
  type MockAuditEntry,
  type MockCow,
} from "./fixtures";
import { createRng, hashString, round1 } from "./rng";

/**
 * Mutable in-memory copies of the fixture arrays, so mock mutations (confirm
 * an alert, save a report, deactivate a user, promote a model, ...) actually
 * persist for the rest of the session. Fixtures stay the read-only seed data;
 * this module is the mock database.
 */
function freshDb() {
  return {
    users: mockUsers.map((u) => ({ ...u })),
    servers: mockServers.map((s) => ({ ...s })),
    cameras: mockCameras,
    alerts: mockAlerts.map((a) => ({ ...a })),
    closedAlertIds: new Set<string>(initiallyClosedAlertIds),
    reports: mockReports.map((r) => ({ ...r })),
    pendingReports: [] as Array<{ readyAt: number; report: CowReport }>,
    notes: [...seededNotes],
    audit: mockAuditLog.map((a) => ({ ...a })) as MockAuditEntry[],
    corrections: [] as Array<Record<string, unknown>>,
    labelingQueue: mockLabelingTasks.map((t) => ({ ...t })),
    cameraConfigs: mockCameraConfigs.map((c) => ({ ...c })),
    modelVersions: mockModelVersions.map((m) => ({ ...m })),
    userFarmAccess: mockUserFarmAccess.map((a) => ({ ...a })),
  };
}
const db = freshDb();

// ---------------------------------------------------------------------------
// Behaviour: latency and failure injection (spec §8.1)
// ---------------------------------------------------------------------------

const IS_TEST = Boolean(
  (globalThis as { process?: { env?: Record<string, string | undefined> } })
    .process?.env?.VITEST,
);
const LATENCY_MS = IS_TEST ? 0 : 200;
const GENERATE_DELAY_MS = IS_TEST ? 0 : 1500;

export type MockResource =
  | "alerts"
  | "devices"
  | "cameras"
  | "vitals"
  | "reports"
  | "audit"
  | "clips"
  | "overlay"
  | "animals"
  | "research"
  | "labeling"
  | "admin";

const MOCK_ERROR_KEY = "raai-mock-error";
let mockErrorOverride: MockResource | null = null;

/** For tests: force one resource to fail with HTTP 500 (`null` clears it). */
export function setMockError(resource: MockResource | null): void {
  mockErrorOverride = resource;
}

/**
 * In the browser `?mockError=<resource>` makes that resource's handlers return
 * HTTP 500, so every ErrorState can be checked by hand and by Playwright. The
 * value is remembered for the tab (sessionStorage) because in-app navigation
 * drops the query string; `?mockError=none` clears it.
 */
function currentMockError(): string | null {
  if (mockErrorOverride) return mockErrorOverride;
  if (typeof window === "undefined") return null;
  try {
    const param = new URLSearchParams(window.location.search).get("mockError");
    if (param === "none") {
      window.sessionStorage.removeItem(MOCK_ERROR_KEY);
      return null;
    }
    if (param) {
      window.sessionStorage.setItem(MOCK_ERROR_KEY, param);
      return param;
    }
    return window.sessionStorage.getItem(MOCK_ERROR_KEY);
  } catch {
    return null;
  }
}

/** The single wrapper that adds latency and failure injection to a resolver. */
function withMockBehavior(
  resource: MockResource,
  resolver: HttpResponseResolver,
  latencyMs = LATENCY_MS,
): HttpResponseResolver {
  return async (info) => {
    if (latencyMs > 0) await delay(latencyMs);
    if (currentMockError() === resource) {
      return HttpResponse.json(
        { message: `Injected mock error for "${resource}"` },
        { status: 500 },
      );
    }
    return resolver(info);
  };
}

const notFound = () =>
  HttpResponse.json({ message: "Not found" }, { status: 404 });
const badRequest = (message: string) =>
  HttpResponse.json({ message }, { status: 400 });

function paginate<T>(items: T[], page: number, pageSize: number) {
  const start = (page - 1) * pageSize;
  return {
    items: items.slice(start, start + pageSize),
    total: items.length,
    page,
    pageSize,
  };
}
function pageParams(url: URL, defaultSize = 50) {
  return {
    page: Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1),
    pageSize: Math.min(
      200,
      Math.max(
        1,
        Number(url.searchParams.get("pageSize") ?? String(defaultSize)) ||
          defaultSize,
      ),
    ),
  };
}

// ---------------------------------------------------------------------------
// Shared derivations (everything the UI shows is computed from the same db)
// ---------------------------------------------------------------------------

function mockSessionUser(token: unknown, kind: "access" | "refresh") {
  if (typeof token !== "string") return undefined;
  const match = /^mock\.(access|refresh)\.([^.]+)\.([a-z0-9]+)$/.exec(token);
  if (match?.[1] !== kind) return undefined;
  return db.users.find((user) => user.id === match[2] && user.isActive !== false);
}

function signedInUser(request: Request) {
  const token = request.headers.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  return mockSessionUser(token, "access");
}

/** Who made the request; the mock has no sessions, so the role in the fake token picks a user. */
function actingUser(request: Request): User {
  return (
    signedInUser(request) ||
    db.users.find((u) => u.role === "VET") ||
    db.users[0]
  );
}

function pushAudit(
  request: Request,
  entry: Omit<
    AuditLogEntry,
    "id" | "userId" | "userName" | "ipAddress" | "createdAt"
  > & { farmId: string },
): void {
  const user = actingUser(request);
  db.audit.unshift({
    id: `audit-${Date.now()}-${db.audit.length}`,
    userId: user.id,
    userName: user.fullName,
    ipAddress: "10.0.0.5",
    createdAt: new Date().toISOString(),
    ...entry,
  });
}

/** An alert is "active" while the condition it describes still applies to the cow. */
function isActiveAlert(alert: HealthAlert): boolean {
  return alert.status !== "rejected" && !db.closedAlertIds.has(alert.id);
}

function activeAlertFor(cowId: string): HealthAlert | undefined {
  const active = db.alerts.filter(
    (a) => a.animalId === cowId && isActiveAlert(a),
  );
  return active.find((a) => a.level === "sick") ?? active[0];
}

function healthOf(cowId: string): HealthStatus {
  return activeAlertFor(cowId)?.level ?? "healthy";
}

const HEALTH_RANK: Record<Cow["healthStatus"], number> = {
  sick: 0,
  suspected: 1,
  healthy: 2,
  unknown: 3,
};

function toCow(c: MockCow): Cow {
  return {
    id: c.id,
    farmId: c.farmId,
    tagId: c.tagId,
    species: c.species,
    breed: c.breed,
    birthDate: c.birthDate,
    bodyNumber: c.bodyNumber,
    sex: c.sex,
    color: c.color,
    photoUrl: c.photoUrl,
    penName: c.penName,
    currentWeightKg: c.baseWeightKg,
    weightChange7dPct: weightChange7dPct(c),
    healthStatus: healthOf(c.id),
    lastSeenAt: c.lastSeenAt,
    lastSeenCameraId: c.lastSeenCameraId,
    todayMinutes: minutesFor(c, 0),
  };
}

const farmCows = (farmId: string) =>
  mockCows.filter((c) => c.farmId === farmId);
const pendingAlerts = (farmId: string) =>
  db.alerts.filter((a) => a.farmId === farmId && a.status === "pending_review");

/** Reports the generator has finished "writing" (spec §8.3: ready after 1.5 s). */
function allReports(): CowReport[] {
  const now = Date.now();
  const ready = db.pendingReports
    .filter((p) => p.readyAt <= now)
    .map((p) => p.report);
  return [...ready, ...db.reports];
}

// ---------------------------------------------------------------------------
// Auth
// ---------------------------------------------------------------------------

const authHandlers = [
  http.post("*/api/v1/auth/login", async ({ request }) => {
    const body = (await request.json().catch(() => null)) as {
      email?: unknown;
      password?: unknown;
    } | null;
    const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
    const user = db.users.find((candidate) => candidate.email.toLowerCase() === email);
    if (!user || user.isActive === false ||
        typeof body?.password !== "string" || !body.password || body.password === "wrong") {
      return HttpResponse.json({ message: "Invalid credentials" }, { status: 401 });
    }

    return HttpResponse.json({
      accessToken: fakeToken(user.id, "access"),
      refreshToken: fakeToken(user.id, "refresh"),
      user: { id: user.id, email: user.email, role: user.role, fullName: user.fullName },
    });
  }),

  http.post("*/api/v1/auth/refresh", async ({ request }) => {
    const body = (await request.json().catch(() => null)) as { refreshToken?: unknown } | null;
    const user = mockSessionUser(body?.refreshToken, "refresh");
    if (!user) {
      return HttpResponse.json({ message: "Unauthorized" }, { status: 401 });
    }
    return HttpResponse.json({
      accessToken: fakeToken(user.id, "access"),
      refreshToken: fakeToken(user.id, "refresh"),
    });
  }),

  // Spec §8.3: always 202, whether or not the email has an account.
  http.post(
    "*/api/v1/auth/forgot-password",
    () => new HttpResponse(null, { status: 202 }),
  ),
];

/** Disposable browser fixture; the Cloud API owns production sessions. */
function fakeToken(userId: string, kind: "access" | "refresh"): string {
  return `mock.${kind}.${userId}.${crypto.randomUUID().replaceAll("-", "")}`;
}

// ---------------------------------------------------------------------------
// Farms, dashboard stats, health summary, daily vitals
// ---------------------------------------------------------------------------

function computeDashboardStats(farmId: string) {
  const cows = farmCows(farmId);
  const weightTrend = Array.from({ length: 14 }, (_, i) => {
    const offset = 13 - i;
    const avg =
      cows.reduce((s, c) => s + weightAt(c, offset), 0) /
      Math.max(1, cows.length);
    return { date: dateOffset(offset), avgWeightKg: round1(avg) };
  });

  const farmServerIds = new Set(
    db.servers.filter((s) => s.farmId === farmId).map((s) => s.id),
  );
  const postureCounts = new Map<string, number>();
  for (const p of mockPredictions) {
    if (!farmServerIds.has(p.edgeDeviceId)) continue;
    postureCounts.set(p.posture, (postureCounts.get(p.posture) ?? 0) + 1);
  }

  return {
    totalAnimals: cows.length,
    avgWeightKg: cows.length
      ? round1(cows.reduce((s, c) => s + c.baseWeightKg, 0) / cows.length)
      : 0,
    activeAlerts: pendingAlerts(farmId).length,
    weightTrend,
    postureSplit: [...postureCounts.entries()].map(([posture, count]) => ({
      posture,
      count,
    })),
  };
}

function healthSummary(farmId: string, date: string): HealthSummary {
  const cows = farmCows(farmId);
  const counts = { healthy: 0, suspected: 0, sick: 0 };
  for (const c of cows) counts[healthOf(c.id)]++;
  return { farmId, date, total: cows.length, ...counts };
}

function farmDailyVitals(farmId: string, date: string): FarmDailyVitals {
  const offset = offsetOfDate(date);
  const cows = farmCows(farmId);
  return {
    farmId,
    date,
    rows: ACTIVITY_KEYS.map((key) => {
      const deviations = cows.flatMap((cow) => {
        const reading = activityFor(cow, offset).find((r) => r.key === key);
        if (!reading || reading.status === "normal") return [];
        const alert = offset === 0 ? activeAlertFor(cow.id) : undefined;
        return [
          {
            animalId: cow.id,
            tagId: cow.tagId,
            direction: reading.status as "low" | "high",
            alertId: alert?.id,
            reportId: alert?.reportId,
          },
        ];
      });
      return {
        key,
        normalCount: cows.length - deviations.length,
        totalCount: cows.length,
        deviations,
      };
    }),
  };
}

const farmHandlers = [
  http.get("*/api/v1/farms", ({ request }) => {
    const user = signedInUser(request);
    if (user?.role !== "FARMER") return HttpResponse.json(mockFarms);
    const allowed = new Set(db.userFarmAccess.filter((access) => access.userId === user.id).map((access) => access.farmId));
    return HttpResponse.json(mockFarms.filter((farm) => allowed.has(farm.id)));
  }),

  http.get(
    "*/api/v1/farms/:id/dashboard-stats",
    withMockBehavior("animals", ({ params }) =>
      HttpResponse.json(computeDashboardStats(params.id as string)),
    ),
  ),

  http.get(
    "*/api/v1/farms/:id/health-summary",
    withMockBehavior("animals", ({ params, request }) => {
      const date =
        new URL(request.url).searchParams.get("date") ?? dateOffset(0);
      return HttpResponse.json(healthSummary(params.id as string, date));
    }),
  ),

  http.get(
    "*/api/v1/farms/:id/daily-vitals",
    withMockBehavior("vitals", ({ params, request }) => {
      const date =
        new URL(request.url).searchParams.get("date") ?? dateOffset(0);
      return HttpResponse.json(farmDailyVitals(params.id as string, date));
    }),
  ),

  http.get("*/api/v1/farms/:id", ({ params }) => {
    const farm = mockFarms.find((f) => f.id === params.id);
    return farm ? HttpResponse.json(farm) : notFound();
  }),

  http.post("*/api/v1/farms", async ({ request }) => {
    const body = (await request.json()) as Pick<
      (typeof mockFarms)[number],
      "name" | "location" | "contactInfo"
    >;
    const farm = {
      id: `farm-${mockFarms.length + 1}`,
      createdAt: new Date().toISOString(),
      ...body,
    };
    mockFarms.push(farm);
    return HttpResponse.json(farm, { status: 201 });
  }),

  http.put("*/api/v1/farms/:id", async ({ params, request }) => {
    const farm = mockFarms.find((f) => f.id === params.id);
    if (!farm) return notFound();
    Object.assign(farm, await request.json());
    return HttpResponse.json(farm);
  }),
];

// ---------------------------------------------------------------------------
// Cows (animals): list, profile, growth, daily activity, timeline, notes
// ---------------------------------------------------------------------------

type CowSort = "attention" | "tag" | "weight" | "age" | "lastSeen";

function sortCows(cows: Cow[], sort: CowSort): Cow[] {
  const byTag = (a: Cow, b: Cow) =>
    (a.tagId ?? "").localeCompare(b.tagId ?? "");
  return cows.toSorted((a, b) => {
    switch (sort) {
      case "tag":
        return byTag(a, b);
      case "weight":
        return (
          (b.currentWeightKg ?? 0) - (a.currentWeightKg ?? 0) || byTag(a, b)
        );
      case "age":
        return (
          (a.birthDate ?? "").localeCompare(b.birthDate ?? "") || byTag(a, b)
        );
      case "lastSeen":
        return (
          (b.lastSeenAt ?? "").localeCompare(a.lastSeenAt ?? "") || byTag(a, b)
        );
      default:
        return (
          HEALTH_RANK[a.healthStatus] - HEALTH_RANK[b.healthStatus] ||
          byTag(a, b)
        );
    }
  });
}

function cowTimeline(cow: MockCow): CowTimelineEvent[] {
  const events: CowTimelineEvent[] = [
    ...seedCowTimeline(cow),
    ...db.notes.filter((n) => n.animalId === cow.id),
  ];
  for (const alert of db.alerts.filter((a) => a.animalId === cow.id)) {
    events.push({
      id: `tl-alert-${alert.id}`,
      animalId: cow.id,
      kind: "alert",
      occurredAt: alert.detectedAt,
      title: alert.level === "sick" ? "Sick alert" : "Suspected alert",
      description: alert.reasons[0]
        ? reasonTextEn(alert.reasons[0])
        : undefined,
      reportId: alert.reportId,
    });
    if (alert.decision) {
      const verdict =
        alert.status === "confirmed"
          ? "Confirmed"
          : alert.status === "rejected"
            ? "Rejected"
            : "Follow-up scheduled";
      events.push({
        id: `tl-assessment-${alert.id}`,
        animalId: cow.id,
        kind: "assessment",
        occurredAt: alert.decision.decidedAt,
        title: `Vet decision: ${verdict}`,
        description:
          [
            alert.decision.diagnosis,
            alert.decision.treatmentPlan,
            alert.decision.note,
          ]
            .filter(Boolean)
            .join(" — ") || undefined,
        reportId: alert.reportId,
        authorName: alert.decision.decidedBy,
      });
    }
  }
  return events.toSorted((a, b) => b.occurredAt.localeCompare(a.occurredAt));
}

const animalHandlers = [
  http.get(
    "*/api/v1/animals",
    withMockBehavior("animals", ({ request }) => {
      const url = new URL(request.url);
      const farmId = url.searchParams.get("farmId");
      const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const status = url.searchParams.get("status");
      const breed = url.searchParams.get("breed");
      const sort = (url.searchParams.get("sort") ?? "attention") as CowSort;
      const { page, pageSize } = pageParams(url);

      let cows = (farmId ? farmCows(farmId) : mockCows).map(toCow);
      if (q)
        cows = cows.filter((c) =>
          `${c.tagId} ${c.bodyNumber ?? ""} ${c.name ?? ""}`
            .toLowerCase()
            .includes(q),
        );
      if (status) cows = cows.filter((c) => c.healthStatus === status);
      if (breed) cows = cows.filter((c) => c.breed === breed);
      return HttpResponse.json(paginate(sortCows(cows, sort), page, pageSize));
    }),
  ),

  http.get("*/api/v1/animals/:id/history", ({ params }) =>
    HttpResponse.json(mockPredictions.filter((p) => p.animalId === params.id)),
  ),

  http.get(
    "*/api/v1/animals/:id/growth-curve",
    withMockBehavior("animals", ({ params, request }) => {
      const cow = findMockCow(params.id as string);
      if (!cow) return notFound();
      const days = Math.min(
        120,
        Math.max(
          1,
          Number(new URL(request.url).searchParams.get("days") ?? "90") || 90,
        ),
      );
      return HttpResponse.json(weightSeries(cow, days));
    }),
  ),

  http.get(
    "*/api/v1/animals/:id/daily-activity",
    withMockBehavior("animals", ({ params, request }) => {
      const cow = findMockCow(params.id as string);
      if (!cow) return notFound();
      const days = Math.min(
        60,
        Math.max(
          1,
          Number(new URL(request.url).searchParams.get("days") ?? "7") || 7,
        ),
      );
      const rows: DailyActivity[] = [];
      for (let offset = days - 1; offset >= 0; offset--) {
        rows.push({
          animalId: cow.id,
          date: dateOffset(offset),
          activities: activityFor(cow, offset),
        });
      }
      return HttpResponse.json(rows);
    }),
  ),

  http.get(
    "*/api/v1/animals/:id/timeline",
    withMockBehavior("animals", ({ params, request }) => {
      const cow = findMockCow(params.id as string);
      if (!cow) return notFound();
      const limit = Math.max(
        1,
        Number(new URL(request.url).searchParams.get("limit") ?? "50") || 50,
      );
      return HttpResponse.json(cowTimeline(cow).slice(0, limit));
    }),
  ),

  http.post(
    "*/api/v1/animals/:id/notes",
    withMockBehavior("animals", async ({ params, request }) => {
      const cow = findMockCow(params.id as string);
      if (!cow) return notFound();
      const body = (await request.json()) as { text?: string };
      if (!body.text?.trim()) return badRequest("A note needs some text.");
      const event: CowTimelineEvent = {
        id: `note-${Date.now()}`,
        animalId: cow.id,
        kind: "note",
        occurredAt: new Date().toISOString(),
        title: "Note",
        description: body.text.trim(),
        authorName: actingUser(request).fullName,
      };
      db.notes.push(event);
      return HttpResponse.json(event, { status: 201 });
    }),
  ),

  http.get(
    "*/api/v1/animals/:id",
    withMockBehavior("animals", ({ params }) => {
      const cow = findMockCow(params.id as string);
      return cow ? HttpResponse.json(toCow(cow)) : notFound();
    }),
  ),
];

// ---------------------------------------------------------------------------
// Vitals log (one row per cow per day)
// ---------------------------------------------------------------------------

function vitalsRow(cow: MockCow, offset: number): VitalsRow {
  const date = dateOffset(offset);
  const weight = weightAt(cow, offset);
  const previous = weightAt(cow, offset + 1);
  const alert = activeAlertFor(cow.id);
  const alertOffset = alert
    ? Math.round((MOCK_NOW - Date.parse(alert.detectedAt)) / 86_400_000)
    : -1;
  const confidenceRng = createRng(hashString(`${cow.id}:${offset}`));
  return {
    id: `vit-${cow.id}-${date}`,
    animalId: cow.id,
    tagId: cow.tagId,
    date,
    weightKg: weight,
    weightStatus: hasWeightDrop(cow.id, offset) ? "low" : undefined,
    weightChangePct: round1(((weight - previous) / previous) * 100),
    activities: activityFor(cow, offset),
    healthStatus: alert && offset <= alertOffset ? alert.level : "healthy",
    confidence: Math.round((0.82 + confidenceRng() * 0.16) * 100) / 100,
  };
}

const vitalsHandlers = [
  http.get(
    "*/api/v1/vitals",
    withMockBehavior("vitals", ({ request }) => {
      const url = new URL(request.url);
      const farmId = url.searchParams.get("farmId");
      const animalId = url.searchParams.get("animalId");
      const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const status = url.searchParams.get("status");
      const deviationsOnly = url.searchParams.get("deviationsOnly") === "true";
      const toOffset = offsetOfDate(
        url.searchParams.get("to") ?? dateOffset(0),
      );
      const fromOffset = Math.max(
        toOffset,
        offsetOfDate(url.searchParams.get("from") ?? dateOffset(6)),
      );
      const { page, pageSize } = pageParams(url);

      let cows = farmId ? farmCows(farmId) : mockCows;
      if (animalId) cows = cows.filter((c) => c.id === animalId);
      if (q)
        cows = cows.filter((c) =>
          `${c.tagId} ${c.bodyNumber ?? ""}`.toLowerCase().includes(q),
        );

      // Newest day first; within a day the cows that need attention come first.
      const keys: Array<{ cow: MockCow; offset: number; rank: number }> = [];
      for (let offset = toOffset; offset <= fromOffset; offset++) {
        for (const cow of cows)
          keys.push({ cow, offset, rank: HEALTH_RANK[healthOf(cow.id)] });
      }
      keys.sort(
        (a, b) =>
          a.offset - b.offset ||
          a.rank - b.rank ||
          a.cow.tagId.localeCompare(b.cow.tagId),
      );

      let rows = keys;
      if (status || deviationsOnly) {
        rows = keys.filter(({ cow, offset }) => {
          const row = vitalsRow(cow, offset);
          if (status && row.healthStatus !== status) return false;
          if (deviationsOnly) {
            return (
              row.weightStatus !== undefined ||
              row.activities.some((a) => a.status !== "normal")
            );
          }
          return true;
        });
      }
      const paged = paginate(rows, page, pageSize);
      return HttpResponse.json({
        ...paged,
        items: paged.items.map(({ cow, offset }) => vitalsRow(cow, offset)),
      });
    }),
  ),
];

// ---------------------------------------------------------------------------
// Health alerts: the vet-confirmation queue (DEC-26)
// ---------------------------------------------------------------------------

function sortAlerts(alerts: HealthAlert[]): HealthAlert[] {
  return alerts.toSorted(
    (a, b) =>
      (a.level === "sick" ? 0 : 1) - (b.level === "sick" ? 0 : 1) ||
      b.detectedAt.localeCompare(a.detectedAt),
  );
}

const DECISION_STATUS = {
  confirm: "confirmed",
  reject: "rejected",
  follow_up: "follow_up",
  reopen: "pending_review",
} as const satisfies Record<AlertDecisionAction, HealthAlert["status"]>;

const healthAlertHandlers = [
  http.get(
    "*/api/v1/health-alerts",
    withMockBehavior("alerts", ({ request }) => {
      const url = new URL(request.url);
      const farmId = url.searchParams.get("farmId");
      const status = url.searchParams.get("status");
      const level = url.searchParams.get("level");
      let items = farmId
        ? db.alerts.filter((a) => a.farmId === farmId)
        : db.alerts;
      if (status) items = items.filter((a) => a.status === status);
      if (level) items = items.filter((a) => a.level === level);
      return HttpResponse.json(sortAlerts(items));
    }),
  ),

  http.get(
    "*/api/v1/health-alerts/:id",
    withMockBehavior("alerts", ({ params }) => {
      const alert = db.alerts.find((a) => a.id === params.id);
      const cow = alert && findMockCow(alert.animalId);
      if (!alert || !cow) return notFound();
      const detail: HealthAlertDetail = {
        ...alert,
        weightHistory: weightSeries(cow, 14),
        recentActivity: [2, 1, 0].map((offset) => ({
          animalId: cow.id,
          date: dateOffset(offset),
          activities: activityFor(cow, offset),
        })),
      };
      return HttpResponse.json(detail);
    }),
  ),

  http.post(
    "*/api/v1/health-alerts/:id/decision",
    withMockBehavior("alerts", async ({ params, request }) => {
      const alert = db.alerts.find((a) => a.id === params.id);
      if (!alert) return notFound();
      const body = (await request.json()) as HealthAlertDecisionRequest;
      if (!(body.decision in DECISION_STATUS))
        return badRequest("Unknown decision.");
      if (body.decision === "confirm" && !body.diagnosis?.trim()) {
        return badRequest("Confirming a condition needs a diagnosis.");
      }
      if (body.decision === "follow_up" && !body.followUpAt) {
        return badRequest("Scheduling a follow-up needs a date.");
      }

      const user = actingUser(request);
      const previous = alert.status;
      alert.status = DECISION_STATUS[body.decision];
      let decision: HealthAlertDecision | undefined;
      if (body.decision === "reopen") {
        alert.decision = undefined;
        db.closedAlertIds.delete(alert.id);
      } else {
        decision = {
          diagnosis: body.diagnosis?.trim() || undefined,
          treatmentPlan: body.treatmentPlan?.trim() || undefined,
          followUpAt: body.followUpAt,
          note: body.note?.trim() || undefined,
          decidedBy: user.fullName ?? "Veterinarian",
          decidedAt: new Date().toISOString(),
        };
        alert.decision = decision;
      }

      const report = allReports().find((r) => r.id === alert.reportId);
      if (report) report.assessment = decision;

      pushAudit(request, {
        farmId: alert.farmId,
        action: `alert.${body.decision}`,
        targetEntity: "HealthAlert",
        targetId: alert.id,
        targetLabel: alert.tagId,
        oldValues: { status: previous },
        newValues: {
          status: alert.status,
          diagnosis: decision?.diagnosis ?? null,
        },
      });
      return HttpResponse.json(alert);
    }),
  ),
];

// ---------------------------------------------------------------------------
// Predictions (legacy per-detection list) + veterinary
// ---------------------------------------------------------------------------

const predictionHandlers = [
  http.get("*/api/v1/predictions", ({ request }) => {
    const url = new URL(request.url);
    const farmId = url.searchParams.get("farmId");
    const posture = url.searchParams.get("posture");
    const { page, pageSize } = pageParams(url, 20);

    let items: Prediction[] = mockPredictions;
    if (farmId) {
      const serverIds = new Set(
        db.servers.filter((s) => s.farmId === farmId).map((s) => s.id),
      );
      items = items.filter((p) => serverIds.has(p.edgeDeviceId));
    }
    if (posture) items = items.filter((p) => p.posture === posture);
    items = items.toSorted((a, b) => b.capturedAt.localeCompare(a.capturedAt));
    return HttpResponse.json(paginate(items, page, pageSize));
  }),

  http.get("*/api/v1/predictions/:id/image", ({ params }) => {
    const prediction = mockPredictions.find((p) => p.id === params.id);
    return prediction?.imageUrl
      ? HttpResponse.redirect(prediction.imageUrl)
      : notFound();
  }),
];

const veterinaryHandlers = [
  http.post("*/api/v1/veterinary/assessments", async ({ request }) => {
    const body = (await request.json()) as Partial<VetAssessment>;
    const assessment: VetAssessment = {
      id: `assessment-${Date.now()}`,
      predictionId: body.predictionId ?? "",
      vetUserId: "user-2",
      diagnosis: body.diagnosis,
      treatmentPlan: body.treatmentPlan,
      isLlmAssisted: body.isLlmAssisted ?? false,
      createdAt: new Date().toISOString(),
    };
    return HttpResponse.json(assessment, { status: 201 });
  }),

  // Spec §8.3: the report appears about 1.5 s later, so the list shows it on its next poll.
  http.post(
    "*/api/v1/veterinary/generate-llm-report",
    withMockBehavior("reports", async ({ request }) => {
      const body = (await request.json()) as {
        farmId?: string;
        kind?: ReportKind;
        animalId?: string;
        from?: string;
        to?: string;
      };
      const farmId = body.farmId ?? mockFarms[0].id;
      const kind: ReportKind = body.kind ?? "daily_summary";
      if (kind === "cow_health" && !body.animalId)
        return badRequest("A cow health report needs a cow.");
      const farm = mockFarms.find((f) => f.id === farmId);
      const cow = body.animalId ? findMockCow(body.animalId) : undefined;
      if (!farm || (body.animalId && !cow)) return notFound();

      const user = actingUser(request);
      const farmNo = farmId.split("-")[1];
      const id = `rep-${farmNo}-gen-${Date.now()}`;
      const now = new Date();
      const date = dateOffset(0);
      const summary = healthSummary(farmId, date);
      const report: CowReport = {
        id,
        farmId,
        kind,
        level: "info",
        title: cow
          ? `Cow health report · ${cow.tagId}`
          : kind === "weekly_summary"
            ? `Weekly herd summary · ${date}`
            : `Daily herd summary · ${date}`,
        animalId: cow?.id,
        tagId: cow?.tagId,
        createdAt: new Date(now.getTime() + GENERATE_DELAY_MS).toISOString(),
        createdBy: user.fullName ?? "Veterinarian",
        saved: false,
        params: cow ? { tag: cow.tagId } : { date },
        summaryAr: cow
          ? `تقرير صحة البقرة ${cow.tagId} (${cow.breed}): الوزن الحالي ${cow.baseWeightKg} كجم. تمت مراجعة سجل الأكل والشرب والنوم.`
          : `ملخص ${kind === "weekly_summary" ? "أسبوعي" : "يومي"} لقطيع ${farm.name}: من أصل ${summary.total} بقرة، ${summary.healthy} سليمة و${summary.suspected} مشتبه بها و${summary.sick} مريضة.`,
        cow: cow && {
          tagId: cow.tagId,
          bodyNumber: cow.bodyNumber,
          breed: cow.breed,
          color: cow.color,
          sex: cow.sex,
          birthDate: cow.birthDate,
          weightKg: cow.baseWeightKg,
          penName: cow.penName,
        },
        findings: [],
        vitals: cow ? activityFor(cow, 0) : undefined,
        timeline: [
          {
            at: now.toISOString(),
            label: "Report requested — تم طلب التقرير",
            detail: "",
          },
        ],
        attachments: [],
        modelVersion: "vet-llm gemma-2",
      };
      db.pendingReports.push({
        readyAt: now.getTime() + GENERATE_DELAY_MS,
        report,
      });
      pushAudit(request, {
        farmId,
        action: "report.generate",
        targetEntity: "Report",
        targetId: id,
        newValues: { kind },
      });
      return HttpResponse.json({ jobId: id });
    }),
  ),

  // The old LLM-report list (Farm Detail used it); now a view over the same reports.
  http.get("*/api/v1/veterinary/reports", ({ request }) => {
    const farmId =
      new URL(request.url).searchParams.get("farmId") ?? mockFarms[0].id;
    return HttpResponse.json(
      allReports()
        .filter(
          (r) =>
            r.farmId === farmId &&
            (r.kind === "daily_summary" || r.kind === "weekly_summary"),
        )
        .map((r) => ({
          id: r.id,
          farmId: r.farmId,
          reportTextAr: r.summaryAr,
          generatedAt: r.createdAt,
        })),
    );
  }),
];

// ---------------------------------------------------------------------------
// Devices: cameras and servers
// ---------------------------------------------------------------------------

const deviceHandlers = [
  http.get(
    "*/api/v1/cameras",
    withMockBehavior("cameras", ({ request }) => {
      const farmId = new URL(request.url).searchParams.get("farmId");
      return HttpResponse.json(
        farmId ? db.cameras.filter((c) => c.farmId === farmId) : db.cameras,
      );
    }),
  ),

  http.post("*/api/v1/devices/register", async ({ request }) => {
    const body = (await request.json()) as {
      farmId: string;
      name: string;
      hardwareTier?: ServerInfo["hardwareTier"];
    };
    const server: ServerInfo = {
      id: `device-mock-${Date.now()}`,
      farmId: body.farmId || mockFarms[0].id,
      name: body.name,
      hardwareTier: body.hardwareTier ?? "Tier1",
      status: "offline",
      cpuPct: 0,
      ramPct: 0,
      temperatureC: 0,
      diskUsedGb: 0,
      diskTotalGb: 128,
      syncLagMinutes: 0,
      version: "1.4.2",
      lastSeen: new Date().toISOString(),
    };
    db.servers.push(server);
    pushAudit(request, {
      farmId: server.farmId,
      action: "device.register",
      targetEntity: "EdgeDevice",
      targetId: server.id,
      targetLabel: server.name,
      newValues: { hardwareTier: server.hardwareTier },
    });
    return HttpResponse.json(
      { ...server, apiKey: `key_${Math.random().toString(36).slice(2)}` },
      { status: 201 },
    );
  }),

  http.get(
    "*/api/v1/devices",
    withMockBehavior("devices", ({ request }) => {
      const farmId = new URL(request.url).searchParams.get("farmId");
      return HttpResponse.json(
        farmId ? db.servers.filter((d) => d.farmId === farmId) : db.servers,
      );
    }),
  ),

  http.get("*/api/v1/devices/:id/telemetry", () => {
    const points = Array.from({ length: 24 }, (_, hourAgo) => {
      const date = new Date();
      date.setHours(date.getHours() - hourAgo);
      return {
        timestamp: date.toISOString(),
        cpuUsage: Number((30 + Math.random() * 40).toFixed(1)),
        ramUsage: Number((40 + Math.random() * 30).toFixed(1)),
        temperature: Number((45 + Math.random() * 15).toFixed(1)),
      };
    });
    return HttpResponse.json(points.reverse());
  }),

  http.post("*/api/v1/devices/:id/revoke-key", ({ params, request }) => {
    const device = db.servers.find((d) => d.id === params.id);
    if (!device) return notFound();
    const previous = device.status;
    // A device whose key is revoked can no longer sync, so it reads as offline.
    device.status = "offline";
    pushAudit(request, {
      farmId: device.farmId,
      action: "device.revoke_key",
      targetEntity: "EdgeDevice",
      targetId: device.id,
      targetLabel: device.name,
      oldValues: { status: previous },
      newValues: { status: "offline" },
    });
    return HttpResponse.json({ ok: true });
  }),
];

// ---------------------------------------------------------------------------
// Screen: recorded clips, live sources, per-frame overlay, corrections
// ---------------------------------------------------------------------------

function liveSource(cameraId: string): LiveSource | null {
  const camera = db.cameras.find((c) => c.id === cameraId);
  if (!camera) return null;
  if (camera.status === "offline")
    return { cameraId, available: false, reason: "camera_offline" };
  // Live video exists only on the farm network; every third camera is "elsewhere".
  if (Number(cameraId.split("-")[2]) % 3 === 0) {
    return { cameraId, available: false, reason: "not_on_farm_network" };
  }
  const loop =
    mockClips.find(
      (c) => c.farmId === camera.farmId && mockClipSource[c.id]?.media === "V2",
    ) ?? mockClips.find((c) => c.farmId === camera.farmId);
  if (!loop)
    return { cameraId, available: false, reason: "not_on_farm_network" };
  return {
    cameraId,
    available: true,
    url: loop.videoUrl,
    overlayClipId: loop.id,
    simulated: true,
  };
}

const screenHandlers = [
  http.get(
    "*/api/v1/screen/clips",
    withMockBehavior("clips", ({ request }) => {
      const url = new URL(request.url);
      const cameraId = url.searchParams.get("cameraId");
      const farmId = url.searchParams.get("farmId");
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      let items = [...mockClips];
      if (cameraId) items = items.filter((c) => c.cameraId === cameraId);
      if (farmId) items = items.filter((c) => c.farmId === farmId);
      if (from) items = items.filter((c) => c.startedAt >= from);
      if (to) items = items.filter((c) => c.startedAt <= to);
      return HttpResponse.json(
        items.toSorted((a, b) => b.startedAt.localeCompare(a.startedAt)),
      );
    }),
  ),

  http.get(
    "*/api/v1/screen/clips/:id/overlay",
    withMockBehavior(
      "overlay",
      ({ params }) => {
        const overlay = buildOverlay(params.id as string);
        return overlay ? HttpResponse.json(overlay) : notFound();
      },
      IS_TEST ? 0 : 300,
    ),
  ),

  http.get(
    "*/api/v1/screen/cameras/:id/live",
    withMockBehavior("clips", ({ params }) => {
      const source = liveSource(params.id as string);
      return source ? HttpResponse.json(source) : notFound();
    }),
  ),

  http.post("*/api/v1/detections/corrections", async ({ request }) => {
    const body = (await request.json()) as Record<string, unknown> & {
      trackId?: string;
      clipId?: string;
    };
    if (!body.trackId || !body.clipId)
      return badRequest("A correction needs a track and a clip.");
    db.corrections.push(body);
    const clip = mockClips.find((c) => c.id === body.clipId);
    pushAudit(request, {
      farmId: clip?.farmId ?? mockFarms[0].id,
      action: "detection.correct",
      targetEntity: "Detection",
      targetId: String(body.trackId),
      newValues: {
        posture: body.posture ?? null,
        activity: body.activity ?? null,
      },
    });
    return HttpResponse.json({ ok: true }, { status: 201 });
  }),
];

// ---------------------------------------------------------------------------
// Reports and the audit trail
// ---------------------------------------------------------------------------

function toListItem(r: CowReport): ReportListItem {
  return {
    id: r.id,
    farmId: r.farmId,
    kind: r.kind,
    level: r.level,
    title: r.title,
    animalId: r.animalId,
    tagId: r.tagId,
    createdAt: r.createdAt,
    createdBy: r.createdBy,
    saved: r.saved,
    params: r.params,
  };
}

function reportLines(r: CowReport): string[] {
  const lines = [
    `Report: ${r.id}`,
    `Type: ${r.kind}   Level: ${r.level}`,
    `Created: ${r.createdAt}   By: ${r.createdBy}`,
    r.tagId ? `Cow: ${r.tagId}` : `Farm: ${r.farmId}`,
    "",
    "Findings",
    ...(r.findings.length
      ? r.findings.map((f) => `- ${reasonTextEn(f)}`)
      : ["- none"]),
    "",
    "Timeline",
    ...r.timeline.map((t) => `- ${t.at}  ${t.label}`),
  ];
  if (r.assessment) {
    lines.push("", "Veterinary assessment");
    if (r.assessment.diagnosis)
      lines.push(`Diagnosis: ${r.assessment.diagnosis}`);
    if (r.assessment.treatmentPlan)
      lines.push(`Treatment: ${r.assessment.treatmentPlan}`);
    if (r.assessment.followUpAt)
      lines.push(`Follow-up: ${r.assessment.followUpAt.slice(0, 10)}`);
  }
  lines.push(
    "",
    "(The Arabic summary is available in the app and the CSV export.)",
  );
  return lines;
}

const reportHandlers = [
  http.get(
    "*/api/v1/reports",
    withMockBehavior("reports", ({ request }) => {
      const url = new URL(request.url);
      const farmId = url.searchParams.get("farmId");
      const kind = url.searchParams.get("kind");
      const level = url.searchParams.get("level");
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      const animalId = url.searchParams.get("animalId");
      const saved = url.searchParams.get("saved");
      const q = (url.searchParams.get("q") ?? "").trim().toLowerCase();
      const tag = (url.searchParams.get("tag") ?? "").trim().toLowerCase();
      const { page, pageSize } = pageParams(url);

      let items = allReports();
      if (farmId) items = items.filter((r) => r.farmId === farmId);
      if (kind) items = items.filter((r) => r.kind === kind);
      if (level) items = items.filter((r) => r.level === level);
      if (animalId) items = items.filter((r) => r.animalId === animalId);
      if (saved === "true") items = items.filter((r) => r.saved);
      if (from)
        items = items.filter(
          (r) => r.createdAt.slice(0, 10) >= from.slice(0, 10),
        );
      if (to)
        items = items.filter(
          (r) => r.createdAt.slice(0, 10) <= to.slice(0, 10),
        );
      if (q)
        items = items.filter((r) =>
          `${r.title} ${r.tagId ?? ""}`.toLowerCase().includes(q),
        );
      if (tag)
        items = items.filter((r) =>
          (r.tagId ?? "").toLowerCase().includes(tag),
        );
      items = items.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
      return HttpResponse.json(paginate(items.map(toListItem), page, pageSize));
    }),
  ),

  http.get(
    "*/api/v1/reports/:id/export",
    withMockBehavior("reports", ({ params, request }) => {
      const report = allReports().find((r) => r.id === params.id);
      if (!report) return notFound();
      const format = new URL(request.url).searchParams.get("format") ?? "pdf";
      if (format !== "pdf")
        return badRequest(
          "Only PDF is exported by the server; CSV is built in the browser.",
        );
      const bytes = buildMinimalPdf(reportLines(report), report.title);
      return new HttpResponse(bytes, {
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="raai-report-${report.id}.pdf"`,
        },
      });
    }),
  ),

  http.get(
    "*/api/v1/reports/:id",
    withMockBehavior("reports", ({ params }) => {
      const report = allReports().find((r) => r.id === params.id);
      return report ? HttpResponse.json(report) : notFound();
    }),
  ),

  http.put(
    "*/api/v1/reports/:id/saved",
    withMockBehavior("reports", async ({ params, request }) => {
      const report = allReports().find((r) => r.id === params.id);
      if (!report) return notFound();
      const body = (await request.json()) as { saved: boolean };
      const previous = report.saved;
      report.saved = Boolean(body.saved);
      pushAudit(request, {
        farmId: report.farmId,
        action: "report.save",
        targetEntity: "Report",
        targetId: report.id,
        targetLabel: report.tagId,
        oldValues: { saved: previous },
        newValues: { saved: report.saved },
      });
      return HttpResponse.json({ saved: report.saved });
    }),
  ),
];

const auditHandlers = [
  http.get(
    "*/api/v1/audit-logs",
    withMockBehavior("audit", ({ request }) => {
      const url = new URL(request.url);
      const farmId = url.searchParams.get("farmId");
      const userId = url.searchParams.get("userId");
      const action = url.searchParams.get("action");
      const from = url.searchParams.get("from");
      const to = url.searchParams.get("to");
      const { page, pageSize } = pageParams(url);

      let items = db.audit;
      if (farmId) items = items.filter((a) => a.farmId === farmId);
      if (userId) items = items.filter((a) => a.userId === userId);
      if (action) items = items.filter((a) => a.action === action);
      if (from)
        items = items.filter(
          (a) => a.createdAt.slice(0, 10) >= from.slice(0, 10),
        );
      if (to)
        items = items.filter(
          (a) => a.createdAt.slice(0, 10) <= to.slice(0, 10),
        );
      items = items.toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
      const paged = paginate(items, page, pageSize);
      // `farmId` is the mock's own bookkeeping, not part of AuditLogEntry.
      return HttpResponse.json({
        ...paged,
        items: paged.items.map(({ farmId: _farmId, ...entry }) => entry),
      });
    }),
  ),
];

// ---------------------------------------------------------------------------
// Research: exports + labeling queue + (proposed) experiments/datasets/models
// ---------------------------------------------------------------------------

const EXPORT_EXTENSION = { coco: "json", yolo: "txt", csv: "csv" } as const;

const researchHandlers = [
  http.get(
    "*/api/v1/research/exports",
    withMockBehavior("research", ({ request }) => {
      const url = new URL(request.url);
      const dataset = mockDatasets.find(
        (d) => d.id === url.searchParams.get("datasetId"),
      );
      const format = url.searchParams.get("format") as
        | keyof typeof EXPORT_EXTENSION
        | null;
      if (!dataset || !format || !(format in EXPORT_EXTENSION))
        return badRequest("Unknown dataset or export format.");
      const body =
        format === "csv"
          ? "image,weight_kg,posture,bcs\nimg_0001.jpg,412.0,STANDING,3\nimg_0002.jpg,,LYING,3\n"
          : format === "yolo"
            ? "0 0.512 0.431 0.428 0.521\n"
            : JSON.stringify({
                info: { description: `Raa'i ${dataset.name}` },
                images: [{ id: 1, file_name: "img_0001.jpg", width: 1280, height: 720 }],
                annotations: [{ id: 1, image_id: 1, category_id: 1, bbox: [303, 98, 544, 374] }],
                categories: [{ id: 1, name: "cow" }],
              });
      const mime = format === "csv" ? "text/csv" : "text/plain";
      return HttpResponse.json({
        downloadUrl: `data:${mime};charset=utf-8,${encodeURIComponent(body)}`,
      });
    }),
  ),

  http.post("*/api/v1/research/labeling-task", async ({ request }) => {
    const body = (await request.json()) as { imageIds: string[] };
    return HttpResponse.json({
      taskId: `task-${Date.now()}-${body.imageIds.length}`,
    });
  }),

  // The Labeling Tool pulls the whole open queue so it can say "Task 3 of 24".
  http.get(
    "*/api/v1/research/labeling-task",
    withMockBehavior("labeling", ({ request }) => {
      const url = new URL(request.url);
      const limit = Number(url.searchParams.get("limit") ?? "1");
      return HttpResponse.json(db.labelingQueue.slice(0, limit));
    }),
  ),

  http.post(
    "*/api/v1/research/labeling-task/:id/approve",
    withMockBehavior("labeling", async ({ params, request }) => {
      const task = db.labelingQueue.find((t) => t.id === params.id);
      if (!task) return notFound();
      const submission = (await request
        .json()
        .catch(() => null)) as LabelingSubmission | null;
      if (submission) {
        db.corrections.push({ taskId: task.id, ...submission });
      }
      db.labelingQueue = db.labelingQueue.filter((t) => t.id !== params.id);
      return HttpResponse.json({ ok: true });
    }),
  ),

  http.post(
    "*/api/v1/research/labeling-task/:id/reject",
    withMockBehavior("labeling", ({ params }) => {
      if (!db.labelingQueue.some((t) => t.id === params.id)) return notFound();
      db.labelingQueue = db.labelingQueue.filter((t) => t.id !== params.id);
      return HttpResponse.json({ ok: true });
    }),
  ),

  http.get(
    "*/api/v1/research/experiments",
    withMockBehavior("research", () => HttpResponse.json(mockExperiments)),
  ),

  http.get(
    "*/api/v1/research/experiments/:id",
    withMockBehavior("research", ({ params }) => {
      const detail = mockExperimentDetails[params.id as string];
      return detail ? HttpResponse.json(detail) : notFound();
    }),
  ),

  http.get(
    "*/api/v1/research/datasets",
    withMockBehavior("research", () => HttpResponse.json(mockDatasets)),
  ),

  http.get(
    "*/api/v1/research/models",
    withMockBehavior("research", () => HttpResponse.json(db.modelVersions)),
  ),

  http.post(
    "*/api/v1/research/models/:id/promote",
    withMockBehavior("research", async ({ params, request }) => {
      const body = (await request.json()) as { stage: ModelVersion["stage"] };
      const model = db.modelVersions.find((m) => m.id === params.id);
      if (!model) return notFound();
      const previous = model.stage;
      if (body.stage === "production") {
        // One production version per model: the one it replaces drops to staging.
        for (const other of db.modelVersions) {
          if (
            other.id !== model.id &&
            other.modelName === model.modelName &&
            other.stage === "production"
          ) {
            other.stage = "staging";
          }
        }
      }
      model.stage = body.stage;
      pushAudit(request, {
        farmId: mockFarms[0].id,
        action: "model.promote",
        targetEntity: "ModelVersion",
        targetId: model.id,
        targetLabel: `${model.modelName} ${model.version}`,
        oldValues: { stage: previous },
        newValues: { stage: model.stage },
      });
      return HttpResponse.json(model);
    }),
  ),

  http.post(
    "*/api/v1/research/analytics/query",
    withMockBehavior("research", async ({ request }) => {
      const query = (await request.json()) as AnalyticsQuery;
      if (!query?.metric) return badRequest("Choose a metric to chart.");
      return HttpResponse.json(buildAnalytics(query));
    }),
  ),
];

// ---------------------------------------------------------------------------
// Admin Panel (all PROPOSED per architecture doc section 16 item 5)
// ---------------------------------------------------------------------------

const adminHandlers = [
  http.get(
    "*/api/v1/admin/users",
    withMockBehavior("admin", () => HttpResponse.json(db.users)),
  ),

  http.post(
    "*/api/v1/admin/users/:id/deactivate",
    withMockBehavior("admin", ({ params, request }) => {
      const user = db.users.find((u) => u.id === params.id);
      if (!user) return notFound();
      if (actingUser(request).id === user.id)
        return HttpResponse.json(
          { message: "You can't deactivate your own account." },
          { status: 409 },
        );
      user.isActive = false;
      pushAudit(request, {
        farmId: mockFarms[0].id,
        action: "user.deactivate",
        targetEntity: "User",
        targetId: user.id,
        targetLabel: user.fullName,
        oldValues: { isActive: true },
        newValues: { isActive: false },
      });
      return HttpResponse.json({ ok: true });
    }),
  ),

  http.post(
    "*/api/v1/admin/users/:id/activate",
    withMockBehavior("admin", ({ params, request }) => {
      const user = db.users.find((u) => u.id === params.id);
      if (!user) return notFound();
      user.isActive = true;
      pushAudit(request, {
        farmId: mockFarms[0].id,
        action: "user.activate",
        targetEntity: "User",
        targetId: user.id,
        targetLabel: user.fullName,
        oldValues: { isActive: false },
        newValues: { isActive: true },
      });
      return HttpResponse.json({ ok: true });
    }),
  ),

  http.post("*/api/v1/admin/users/:id/role", async ({ params, request }) => {
    const body = (await request.json()) as { role: Role };
    const user = db.users.find((u) => u.id === params.id);
    if (user) (user as User).role = body.role;
    return HttpResponse.json({ ok: true });
  }),

  http.post(
    "*/api/v1/admin/users",
    withMockBehavior("admin", async ({ request }) => {
      const body = (await request.json()) as {
        fullName: string;
        email: string;
        role: Role;
      };
      const email = body.email.trim().toLowerCase();
      if (db.users.some((u) => u.email.toLowerCase() === email))
        return HttpResponse.json(
          { message: "A user with that email already exists." },
          { status: 409 },
        );
      const user: User = {
        id: `user-${Date.now()}`,
        email,
        role: body.role,
        fullName: body.fullName.trim(),
        createdAt: new Date().toISOString(),
        isActive: true,
      };
      db.users.push(user);
      pushAudit(request, {
        farmId: mockFarms[0].id,
        action: "user.create",
        targetEntity: "User",
        targetId: user.id,
        targetLabel: user.fullName,
        newValues: { role: user.role },
      });
      return HttpResponse.json(user, { status: 201 });
    }),
  ),

  http.get(
    "*/api/v1/admin/users/:id/farm-access",
    withMockBehavior("admin", ({ params }) => {
      const rows = db.userFarmAccess.filter((a) => a.userId === params.id);
      return HttpResponse.json(rows);
    }),
  ),

  http.put(
    "*/api/v1/admin/users/:id/farm-access",
    withMockBehavior("admin", async ({ params, request }) => {
      const body = (await request.json()) as { farmIds: string[] };
      const userId = params.id as string;
      const user = db.users.find((u) => u.id === userId);
      if (!user) return notFound();
      const before = db.userFarmAccess
        .filter((a) => a.userId === userId)
        .map((a) => a.farmId);
      db.userFarmAccess = db.userFarmAccess.filter((a) => a.userId !== userId);
      const rows: UserFarmAccess[] = body.farmIds.map((farmId) => ({
        userId,
        farmId,
        accessLevel: "write",
      }));
      db.userFarmAccess.push(...rows);
      pushAudit(request, {
        farmId: mockFarms[0].id,
        action: "user.farm_access",
        targetEntity: "User",
        targetId: userId,
        targetLabel: user.fullName,
        oldValues: { farms: before },
        newValues: { farms: body.farmIds },
      });
      return HttpResponse.json(rows);
    }),
  ),

  http.get(
    "*/api/v1/admin/camera-config",
    withMockBehavior("admin", () => HttpResponse.json(db.cameraConfigs)),
  ),

  http.put(
    "*/api/v1/admin/camera-config/:id",
    withMockBehavior("admin", async ({ params, request }) => {
      const body = (await request.json()) as Partial<CameraConfigEntry>;
      const config = db.cameraConfigs.find((c) => c.id === params.id);
      if (!config) return notFound();
      if (body.rtspUrl !== undefined && !body.rtspUrl.startsWith("rtsp://"))
        return badRequest("The stream address must start with rtsp://");
      const before = {
        rtspUrl: config.rtspUrl,
        isActive: config.isActive,
        confidenceThreshold: config.confidenceThreshold,
      };
      Object.assign(config, body);
      pushAudit(request, {
        farmId: mockFarms[0].id,
        action: "camera.update",
        targetEntity: "Camera",
        targetId: config.id,
        targetLabel: config.cameraName,
        oldValues: before,
        newValues: {
          rtspUrl: config.rtspUrl,
          isActive: config.isActive,
          confidenceThreshold: config.confidenceThreshold,
        },
      });
      return HttpResponse.json(config);
    }),
  ),

  http.get(
    "*/api/v1/admin/system-logs",
    withMockBehavior("admin", () => HttpResponse.json(mockSystemLogs)),
  ),
];

// ---------------------------------------------------------------------------
// Profile ("me") -- added in P3, ahead of the rest of P4's mock rewrite,
// because LoginPage/ProfilePage (Section 7.1, 7.3) need it during the shell
// phase. The mock resolves the user ID stored in its disposable bearer token.
// ---------------------------------------------------------------------------

function buildProfile(user: User) {
  const farms =
    user.role === "ADMIN"
      ? mockFarms.map((f) => ({
          farmId: f.id,
          farmName: f.name,
          accessLevel: "admin" as const,
        }))
      : db.userFarmAccess
          .filter((a) => a.userId === user.id)
          .map((a) => ({
            farmId: a.farmId,
            farmName:
              mockFarms.find((f) => f.id === a.farmId)?.name ?? a.farmId,
            accessLevel: a.accessLevel ?? "read",
          }));

  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    role: user.role,
    language: "en" as const,
    farms,
    lastLogin: user.lastLogin ?? new Date().toISOString(),
  };
}

const meHandlers = [
  http.get("*/api/v1/me", ({ request }) => {
    const user = signedInUser(request);
    if (!user)
      return HttpResponse.json({ message: "Unauthorized" }, { status: 401 });
    return HttpResponse.json(buildProfile(user));
  }),

  http.put("*/api/v1/me", async ({ request }) => {
    const user = signedInUser(request);
    if (!user)
      return HttpResponse.json({ message: "Unauthorized" }, { status: 401 });
    const body = (await request.json()) as { fullName: string };
    user.fullName = body.fullName;
    return HttpResponse.json(buildProfile(user));
  }),

  http.post("*/api/v1/me/password", async ({ request }) => {
    if (!signedInUser(request))
      return HttpResponse.json({ message: "Unauthorized" }, { status: 401 });
    const body = (await request.json()) as {
      currentPassword: string;
      newPassword: string;
    };
    if (!body.currentPassword || !body.newPassword) {
      return HttpResponse.json(
        { message: "Both the current and new password are required." },
        { status: 400 },
      );
    }
    // The mock has no real password store to check against; any non-empty
    // current password is accepted so the happy path is testable end to end.
    return HttpResponse.json({ ok: true });
  }),
];

export const handlers = [
  ...authHandlers,
  ...meHandlers,
  ...farmHandlers,
  ...animalHandlers,
  ...vitalsHandlers,
  ...healthAlertHandlers,
  ...predictionHandlers,
  ...veterinaryHandlers,
  ...deviceHandlers,
  ...screenHandlers,
  ...reportHandlers,
  ...auditHandlers,
  ...researchHandlers,
  ...adminHandlers,
];

/** Exposed for tests / debugging -- resets all mutable mock state back to the fixtures. */
export function resetMockDb(): void {
  Object.assign(db, freshDb());
  setMockError(null);
}

// Re-exported purely so tests can assert against the same in-memory arrays
// the handlers mutate, without duplicating fixture data.
export { db as mockDb };
export type { LabelingTask };
