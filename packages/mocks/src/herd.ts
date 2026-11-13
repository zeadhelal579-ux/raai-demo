import type {
  ActivityKey,
  ActivityReading,
  AlertLevel,
  AlertReason,
  CameraInfo,
  CowReport,
  CowTimelineEvent,
  Farm,
  GrowthCurvePoint,
  HealthAlert,
  HealthAlertDecision,
  RecordedClip,
  ReportKind,
  ReportLevel,
  ServerInfo,
  Sex,
} from "@raai/types";
import { between, createRng, gaussian, hashString, pick, round1 } from "./rng";

/**
 * Mock herd domain (spec §8.2): three cattle farms (100 / 90 / 80 cows), 60
 * days of daily activity per cow, health alerts with reasons, Arabic reports,
 * cameras, servers and recorded clips. Everything is derived from a fixed
 * seed, so the numbers on the Dashboard always equal the rows behind them.
 *
 * ⚠ PROPOSED — every shape here is a frontend proposal (spec §4.7, §9).
 */

// ---------------------------------------------------------------------------
// Time helpers
// ---------------------------------------------------------------------------

export const MOCK_NOW = Date.now();
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;
const DAY_MS = 86_400_000;

export function isoMinutesAgo(minutes: number): string {
  return new Date(MOCK_NOW - minutes * MINUTE_MS).toISOString();
}
export function isoHoursAgo(hours: number): string {
  return new Date(MOCK_NOW - hours * HOUR_MS).toISOString();
}
export function isoDaysAgo(days: number, hourOfDay?: number): string {
  const d = new Date(MOCK_NOW - days * DAY_MS);
  if (hourOfDay !== undefined) d.setUTCHours(hourOfDay, 0, 0, 0);
  return d.toISOString();
}
/**
 * `YYYY-MM-DD` for `offset` days before today, in the viewer's own time zone —
 * the same calendar the Dashboard's day picker uses, so "today" always has
 * today's deviations whatever the browser's offset from UTC.
 */
export function dateOffset(offset: number): string {
  const d = new Date(MOCK_NOW - offset * DAY_MS);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}
/**
 * Days between a `YYYY-MM-DD` date and today, clamped to 0…59. A client one
 * time zone ahead of UTC may ask for "tomorrow"; that maps to today's data.
 */
export function offsetOfDate(date: string): number {
  const today = Date.parse(dateOffset(0));
  const target = Date.parse(date.slice(0, 10));
  if (Number.isNaN(target)) return 0;
  return Math.min(59, Math.max(0, Math.round((today - target) / DAY_MS)));
}

// ---------------------------------------------------------------------------
// Placeholder pictures (inline SVG: no network, instant)
// ---------------------------------------------------------------------------

export function placeholderSvg(
  label: string,
  width: number,
  height: number,
): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="${width}" height="${height}" fill="#0d141e"/><rect x="1" y="1" width="${width - 2}" height="${height - 2}" fill="none" stroke="#223047"/><text x="50%" y="52%" font-family="monospace" font-size="${Math.round(height / 7)}" fill="#93a3ab" text-anchor="middle">${label}</text></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

export const MEDIA = {
  V1: {
    video: "/mock-media/V1-cow-lying.mp4",
    poster: "/mock-media/V1-poster.jpg",
    width: 480,
    height: 270,
    fps: 29.97,
    frameCount: 601,
    durationSec: 20.0533,
  },
  V2: {
    video: "/mock-media/V2-cow-standing-grazing.mp4",
    poster: "/mock-media/V2-poster.jpg",
    width: 1280,
    height: 720,
    fps: 29.97,
    frameCount: 291,
    durationSec: 9.7097,
  },
} as const;
export type MediaKey = keyof typeof MEDIA;

// ---------------------------------------------------------------------------
// Farms
// ---------------------------------------------------------------------------

export const mockFarms: Farm[] = [
  {
    id: "farm-1",
    name: "Demo Farm A",
    location: "Delta region",
    contactInfo: "farm-a@raai.app",
    createdAt: isoDaysAgo(400),
    latitude: 30.62,
    longitude: 31.08,
  },
  {
    id: "farm-2",
    name: "Demo Farm B",
    location: "Desert road",
    contactInfo: "farm-b@raai.app",
    createdAt: isoDaysAgo(300),
    latitude: 30.1,
    longitude: 30.75,
  },
  {
    id: "farm-3",
    name: "Demo Farm C",
    location: "Valley",
    contactInfo: "farm-c@raai.app",
    createdAt: isoDaysAgo(150),
    latitude: 29.85,
    longitude: 31.3,
  },
];

// ---------------------------------------------------------------------------
// Cameras and servers
// ---------------------------------------------------------------------------

const CAMERA_NAMES: Record<number, string[]> = {
  1: [
    "Barn 1 – Feed lane",
    "Barn 1 – Rest area",
    "Barn 2 – Milking",
    "Barn 2 – Exit",
    "Pasture East",
    "Pasture West",
    "Gate",
    "Water point",
  ],
  2: [
    "Barn 1 – Feed lane",
    "Barn 1 – Rest area",
    "Barn 2 – Milking",
    "Pasture North",
    "Gate",
    "Water point",
  ],
  3: ["Barn – Feed lane", "Barn – Rest area", "Pasture", "Gate"],
};

export const mockCameras: CameraInfo[] = mockFarms.flatMap((farm, index) => {
  const farmNo = index + 1;
  const names = CAMERA_NAMES[farmNo];
  return names.map((name, i): CameraInfo => {
    const n = i + 1;
    const half = Math.ceil(names.length / 2);
    const camera: CameraInfo = {
      id: `cam-${farmNo}-${n}`,
      farmId: farm.id,
      name,
      serverId: `edge-${farmNo}-${farmNo === 3 ? 1 : n <= half ? 1 : 2}`,
      status: "online",
      lastFrameAt: isoMinutesAgo(0.2 + (i % 3) * 0.1),
      resolutionWidth: i % 2 === 0 ? 1920 : 1280,
      resolutionHeight: i % 2 === 0 ? 1080 : 720,
      fps: 15,
      posterUrl: placeholderSvg(name, 320, 180),
    };
    return camera;
  });
});

function camera(id: string): CameraInfo {
  const found = mockCameras.find((c) => c.id === id);
  if (!found) throw new Error(`mock camera ${id} missing`);
  return found;
}

// Farm A, "Barn 2 – Milking": no signal for 12 minutes (the owner's example).
Object.assign(camera("cam-1-3"), {
  status: "offline",
  issue: "no_signal",
  issueSince: isoMinutesAgo(12),
  lastFrameAt: isoMinutesAgo(12),
} satisfies Partial<CameraInfo>);
// Farm B, "Pasture North": degraded picture.
Object.assign(camera("cam-2-4"), {
  status: "degraded",
  issue: "low_fps",
  issueSince: isoMinutesAgo(40),
} satisfies Partial<CameraInfo>);
// The two cameras that have real footage show its poster as their thumbnail.
camera("cam-1-5").posterUrl = MEDIA.V2.poster;
camera("cam-1-2").posterUrl = MEDIA.V1.poster;

export const mockServers: ServerInfo[] = [
  {
    id: "edge-1-1",
    farmId: "farm-1",
    name: "edge-a1",
    hardwareTier: "Tier2",
    status: "online",
    cpuPct: 45,
    ramPct: 60,
    gpuPct: 71,
    temperatureC: 55,
    diskUsedGb: 412,
    diskTotalGb: 512,
    syncLagMinutes: 2,
    version: "1.4.2",
    lastSeen: isoMinutesAgo(1),
  },
  {
    id: "edge-1-2",
    farmId: "farm-1",
    name: "edge-a2",
    hardwareTier: "Tier3",
    status: "online",
    cpuPct: 62,
    ramPct: 48,
    temperatureC: 48,
    diskUsedGb: 210,
    diskTotalGb: 512,
    syncLagMinutes: 1,
    version: "1.4.2",
    lastSeen: isoMinutesAgo(1),
  },
  {
    id: "edge-2-1",
    farmId: "farm-2",
    name: "edge-b1",
    hardwareTier: "Tier2",
    status: "online",
    cpuPct: 38,
    ramPct: 52,
    gpuPct: 60,
    temperatureC: 51,
    diskUsedGb: 180,
    diskTotalGb: 512,
    syncLagMinutes: 2,
    version: "1.4.2",
    lastSeen: isoMinutesAgo(2),
  },
  {
    id: "edge-2-2",
    farmId: "farm-2",
    name: "edge-b2",
    hardwareTier: "Tier1",
    status: "degraded",
    cpuPct: 91,
    ramPct: 78,
    temperatureC: 77,
    diskUsedGb: 94,
    diskTotalGb: 128,
    syncLagMinutes: 14,
    version: "1.4.1",
    lastSeen: isoMinutesAgo(6),
  },
  {
    id: "edge-3-1",
    farmId: "farm-3",
    name: "edge-c1",
    hardwareTier: "Tier3",
    status: "online",
    cpuPct: 41,
    ramPct: 44,
    temperatureC: 46,
    diskUsedGb: 301,
    diskTotalGb: 512,
    syncLagMinutes: 1,
    version: "1.4.2",
    lastSeen: isoMinutesAgo(1),
  },
];

// ---------------------------------------------------------------------------
// Cows
// ---------------------------------------------------------------------------

export interface MockCow {
  id: string;
  farmId: string;
  farmNo: number;
  seq: number;
  tagId: string;
  bodyNumber?: string;
  species: "Cattle";
  breed: string;
  sex: Sex;
  color: string;
  birthDate: string;
  ageMonths: number;
  penName: string;
  photoUrl: string;
  /** Current (today's) weight; the series is built backwards from it. */
  baseWeightKg: number;
  lastSeenAt: string;
  lastSeenCameraId: string;
}

const BREEDS = [
  { name: "Holstein Friesian", share: 0.5, min: 520, max: 700 },
  { name: "Baladi", share: 0.2, min: 300, max: 420 },
  { name: "Brown Swiss", share: 0.15, min: 500, max: 650 },
  { name: "Angus", share: 0.1, min: 450, max: 650 },
  { name: "Highland", share: 0.05, min: 400, max: 550 },
] as const;

const BREED_PHOTOS: Record<string, string> = {
  "Holstein Friesian": "/mock-media/cattle/holstein.jpg",
  "Brown Swiss": "/mock-media/cattle/brown-swiss.jpg",
  Angus: "/mock-media/cattle/angus.jpg",
  Highland: "/mock-media/cattle/highland.jpg",
};

const COLORS_BY_BREED: Record<string, string[]> = {
  "Holstein Friesian": ["Black and white"],
  Baladi: ["Brown", "Light brown", "Red"],
  "Brown Swiss": ["Brown", "Light brown"],
  Angus: ["Black"],
  Highland: ["Red", "Brown"],
};

interface FarmPlan {
  farmNo: number;
  cowCount: number;
}
const FARM_PLANS: FarmPlan[] = [
  { farmNo: 1, cowCount: 100 },
  { farmNo: 2, cowCount: 90 },
  { farmNo: 3, cowCount: 80 },
];

/** Sequence-number overrides that make the reference footage consistent (spec §8.2 Media). */
const COW_OVERRIDES: Record<
  string,
  Partial<Pick<MockCow, "breed" | "baseWeightKg" | "color" | "ageMonths">>
> = {
  // V2 "standing and grazing": the model estimated 176.8 kg (screenshots S15, S16), so this is a young heifer.
  "1-1": {
    breed: "Baladi",
    color: "Brown",
    baseWeightKg: 176.8,
    ageMonths: 11,
  },
  "1-3": { breed: "Holstein Friesian", baseWeightKg: 642.5, ageMonths: 47 },
  "1-4": { breed: "Brown Swiss", baseWeightKg: 583.2, ageMonths: 39 },
  "1-5": { breed: "Angus", baseWeightKg: 526.8, ageMonths: 35 },
  "1-6": { breed: "Highland", color: "Red", baseWeightKg: 462.1, ageMonths: 43 },
  // TAG-1014: 412 kg three days ago, 377.4 kg now (-8.4%).
  "1-14": { breed: "Baladi", baseWeightKg: 377.4 },
};

function pickBreed(roll: number) {
  let cumulative = 0;
  for (const breed of BREEDS) {
    cumulative += breed.share;
    if (roll < cumulative) return breed;
  }
  return BREEDS[0];
}

function generateCows(plan: FarmPlan): MockCow[] {
  const rng = createRng(plan.farmNo * 7919 + 17);
  const farmId = `farm-${plan.farmNo}`;
  const farmCameras = mockCameras.filter((c) => c.farmId === farmId);
  const seenCameras = farmCameras.filter((c) => c.status !== "offline");

  return Array.from({ length: plan.cowCount }, (_, i): MockCow => {
    const seq = i + 1;
    const tagNumber = plan.farmNo * 1000 + seq;
    const override = COW_OVERRIDES[`${plan.farmNo}-${seq}`] ?? {};
    const breedInfo = override.breed
      ? (BREEDS.find((b) => b.name === override.breed) ?? BREEDS[0])
      : pickBreed(rng());
    const ageMonths = override.ageMonths ?? Math.round(12 + rng() * 96);
    const baseWeightKg =
      override.baseWeightKg ??
      round1(between(rng, breedInfo.min, breedInfo.max));
    const color =
      override.color ?? pick(rng, COLORS_BY_BREED[breedInfo.name] ?? ["Brown"]);
    const birth = new Date(MOCK_NOW - ageMonths * 30.4 * DAY_MS);
    const hasBodyNumber = rng() < 0.6;
    const bodyNumber = hasBodyNumber
      ? `B-${String(Math.floor(rng() * 90) + 10).padStart(3, "0")}`
      : undefined;
    const sex: Sex = rng() < 0.9 ? "female" : "male";
    const penName = `Pen ${Math.floor(rng() * 6) + 1}`;
    const lastSeenAt = isoMinutesAgo(Math.floor(rng() * 14 * 60) + 3);
    const lastSeenCamera = pick(rng, seenCameras);
    const tagId = `TAG-${tagNumber}`;

    let photoUrl = BREED_PHOTOS[breedInfo.name] ?? placeholderSvg(tagId, 240, 180);
    if (plan.farmNo === 1 && seq === 1) photoUrl = MEDIA.V2.poster;
    if (plan.farmNo === 1 && seq === 2) photoUrl = MEDIA.V1.poster;

    return {
      id: `cow-${plan.farmNo}-${tagNumber}`,
      farmId,
      farmNo: plan.farmNo,
      seq,
      tagId,
      bodyNumber,
      species: "Cattle",
      breed: breedInfo.name,
      sex,
      color,
      birthDate: birth.toISOString().slice(0, 10),
      ageMonths,
      penName,
      photoUrl,
      baseWeightKg,
      lastSeenAt,
      lastSeenCameraId: lastSeenCamera.id,
    };
  });
}

export const mockCows: MockCow[] = FARM_PLANS.flatMap(generateCows);
const cowById = new Map(mockCows.map((c) => [c.id, c]));
const cowByFarmSeq = new Map(mockCows.map((c) => [`${c.farmNo}-${c.seq}`, c]));

export function findMockCow(id: string): MockCow | undefined {
  return cowById.get(id);
}
function cowAt(farmNo: number, seq: number): MockCow {
  const cow = cowByFarmSeq.get(`${farmNo}-${seq}`);
  if (!cow) throw new Error(`mock cow ${farmNo}-${seq} missing`);
  return cow;
}

// ---------------------------------------------------------------------------
// Daily activity (60 days per cow) and the model's reference ranges
// ---------------------------------------------------------------------------

export const ACTIVITY_KEYS: ActivityKey[] = [
  "eating",
  "drinking",
  "standing",
  "walking",
  "lying",
  "sleeping",
];

/**
 * Reference ranges in minutes per day. In the real system the MODEL owns
 * these thresholds (DEC-22); the mock supplies them the way the API would.
 * Sleeping at least 6 h is normal, matching the owner's example.
 */
export const ACTIVITY_REFERENCE: Record<
  ActivityKey,
  { min: number; max: number }
> = {
  eating: { min: 240, max: 420 },
  drinking: { min: 15, max: 60 },
  standing: { min: 150, max: 420 },
  walking: { min: 30, max: 140 },
  lying: { min: 240, max: 540 },
  sleeping: { min: 360, max: 600 },
};
const MEANS: Record<ActivityKey, number> = {
  eating: 330,
  drinking: 30,
  standing: 250,
  walking: 80,
  lying: 330,
  sleeping: 420,
};
const SIGMA: Record<ActivityKey, number> = {
  eating: 30,
  drinking: 4,
  standing: 32,
  walking: 14,
  lying: 36,
  sleeping: 28,
};
const DAY_MINUTES = 1440;
const MARGIN = 8;

type Forced = Partial<Record<ActivityKey, number>>;
/** cowId -> day offset -> minutes forced out of the normal range (an incident). */
const forcedByCow = new Map<string, Map<number, Forced>>();
function forceActivity(cowId: string, offset: number, forced: Forced): void {
  const byDay = forcedByCow.get(cowId) ?? new Map<number, Forced>();
  byDay.set(offset, { ...byDay.get(offset), ...forced });
  forcedByCow.set(cowId, byDay);
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function buildMinutes(
  cow: MockCow,
  offset: number,
): Record<ActivityKey, number> {
  const rng = createRng(hashString(cow.id) ^ Math.imul(offset + 1, 2654435761));
  const forced = forcedByCow.get(cow.id)?.get(offset) ?? {};
  const minutes = {} as Record<ActivityKey, number>;
  for (const key of ACTIVITY_KEYS) {
    const ref = ACTIVITY_REFERENCE[key];
    const forcedValue = forced[key];
    minutes[key] =
      forcedValue ??
      clamp(
        Math.round(MEANS[key] + gaussian(rng) * SIGMA[key]),
        ref.min + MARGIN,
        ref.max - MARGIN,
      );
  }
  const free = ACTIVITY_KEYS.filter((k) => forced[k] === undefined);

  // Spread the difference to 1440 over the free activities, in proportion to
  // how much room each has left inside its normal range.
  for (let pass = 0; pass < 12; pass++) {
    const sum = ACTIVITY_KEYS.reduce((s, k) => s + minutes[k], 0);
    const diff = DAY_MINUTES - sum;
    if (diff === 0) break;
    const room = free.map((k) =>
      diff > 0
        ? ACTIVITY_REFERENCE[k].max - MARGIN - minutes[k]
        : minutes[k] - (ACTIVITY_REFERENCE[k].min + MARGIN),
    );
    const totalRoom = room.reduce((s, r) => s + Math.max(0, r), 0);
    if (totalRoom <= 0) break;
    free.forEach((k, i) => {
      const share = Math.round((diff * Math.max(0, room[i])) / totalRoom);
      minutes[k] += clamp(share, -Math.max(0, room[i]), Math.max(0, room[i]));
    });
  }
  // Rounding residue goes to lying, then standing, never out of range.
  for (const key of ["lying", "standing"] as const) {
    if (forced[key] !== undefined) continue;
    const residue =
      DAY_MINUTES - ACTIVITY_KEYS.reduce((s, k) => s + minutes[k], 0);
    if (residue === 0) break;
    const ref = ACTIVITY_REFERENCE[key];
    minutes[key] = clamp(minutes[key] + residue, ref.min, ref.max);
  }
  return minutes;
}

const minutesCache = new Map<string, Record<ActivityKey, number>>();
export function minutesFor(
  cow: MockCow,
  offset: number,
): Record<ActivityKey, number> {
  const key = `${cow.id}:${offset}`;
  let cached = minutesCache.get(key);
  if (!cached) {
    cached = buildMinutes(cow, offset);
    minutesCache.set(key, cached);
  }
  return cached;
}

export function readingFor(key: ActivityKey, minutes: number): ActivityReading {
  const ref = ACTIVITY_REFERENCE[key];
  return {
    key,
    minutes,
    status: minutes < ref.min ? "low" : minutes > ref.max ? "high" : "normal",
    referenceMinMinutes: ref.min,
    referenceMaxMinutes: ref.max,
  };
}

export function activityFor(cow: MockCow, offset: number): ActivityReading[] {
  const minutes = minutesFor(cow, offset);
  return ACTIVITY_KEYS.map((key) => readingFor(key, minutes[key]));
}

// ---------------------------------------------------------------------------
// Weight series
// ---------------------------------------------------------------------------

interface WeightDrop {
  pct: number;
  days: number;
  fromKg: number;
}
const weightDropByCow = new Map<string, WeightDrop>();

export function weightAt(cow: MockCow, offset: number): number {
  if (offset === 0) return cow.baseWeightKg;
  const growthPerDay = cow.ageMonths < 24 ? 0.3 : 0.04;
  const drop = weightDropByCow.get(cow.id);
  let weight: number;
  if (drop && offset <= drop.days) {
    weight =
      drop.fromKg -
      (drop.fromKg - cow.baseWeightKg) * ((drop.days - offset) / drop.days);
  } else if (drop) {
    weight = drop.fromKg - growthPerDay * (offset - drop.days);
  } else {
    weight = cow.baseWeightKg - growthPerDay * offset;
  }
  const noise = gaussian(createRng(hashString(cow.id) + offset * 31)) * 0.5;
  return round1(weight + noise);
}

export function weightSeries(cow: MockCow, days: number): GrowthCurvePoint[] {
  const points: GrowthCurvePoint[] = [];
  for (let offset = days - 1; offset >= 0; offset--) {
    points.push({ date: dateOffset(offset), weightKg: weightAt(cow, offset) });
  }
  return points;
}

export function weightChange7dPct(cow: MockCow): number {
  const past = weightAt(cow, 7);
  return round1(((weightAt(cow, 0) - past) / past) * 100);
}

export function hasWeightDrop(cowId: string, offset: number): boolean {
  const drop = weightDropByCow.get(cowId);
  return Boolean(drop) && offset <= (drop?.days ?? 0);
}

// ---------------------------------------------------------------------------
// Alerts
// ---------------------------------------------------------------------------

const R = {
  weightDrop(cow: MockCow, pct: number, days: number): AlertReason {
    const toKg = cow.baseWeightKg;
    const fromKg = Math.round(toKg / (1 - pct / 100));
    return {
      code: "weight_drop",
      params: { pct, days, fromKg, toKg, referencePct: 3 },
    };
  },
  notEating: (minutes: number): AlertReason => ({
    code: "not_eating",
    params: { minutes, windowHours: 12, referenceMinHours: 4 },
  }),
  notDrinking: (minutes: number): AlertReason => ({
    code: "not_drinking",
    params: { minutes, windowHours: 12, referenceMinHours: 1 },
  }),
  lowSleep: (minutes: number): AlertReason => ({
    code: "low_sleep",
    params: { hours: round1(minutes / 60), referenceMinHours: 6 },
  }),
  lameness: (): AlertReason => ({ code: "lameness_suspected", params: {} }),
  bloat: (): AlertReason => ({ code: "bloat_suspected", params: {} }),
  eye: (): AlertReason => ({ code: "eye_infection_suspected", params: {} }),
  poorBcs: (score: number): AlertReason => ({
    code: "poor_body_condition",
    params: { score, referenceMinScore: 3 },
  }),
};

interface PendingSeed {
  seq: number;
  level: AlertLevel;
  hoursAgo: number;
  reasons: (cow: MockCow) => AlertReason[];
  /** Today's minutes forced out of range, so the vitals deviations match the alert. */
  force?: Forced;
  weightDrop?: { pct: number; days: number };
}

type DecidedStatus = "confirmed" | "rejected" | "follow_up";
interface DecidedSeed {
  seq: number;
  level: AlertLevel;
  status: DecidedStatus;
  daysAgo: number;
  reasons: (cow: MockCow) => AlertReason[];
  diagnosis?: string;
  treatmentPlan?: string;
  followUpInDays?: number;
  note?: string;
  decidedBy: string;
}

const VET_1 = "Dr. Youssef Hassan";
const VET_2 = "Dr. Layla Ibrahim";

const PENDING: Record<number, PendingSeed[]> = {
  1: [
    {
      seq: 14,
      level: "sick",
      hoursAgo: 3,
      reasons: (c) => [R.weightDrop(c, 8.4, 3), R.notEating(20)],
      force: { eating: 95, drinking: 12 },
      weightDrop: { pct: 8.4, days: 3 },
    },
    {
      seq: 37,
      level: "sick",
      hoursAgo: 9,
      reasons: () => [R.lameness()],
      force: { walking: 22 },
    },
    { seq: 62, level: "sick", hoursAgo: 16, reasons: () => [R.bloat()] },
    {
      seq: 5,
      level: "suspected",
      hoursAgo: 5,
      reasons: () => [R.lowSleep(290)],
      force: { sleeping: 290 },
    },
    {
      seq: 27,
      level: "suspected",
      hoursAgo: 12,
      reasons: () => [R.notDrinking(10), R.lowSleep(300)],
      force: { drinking: 11, sleeping: 300 },
    },
    {
      seq: 44,
      level: "suspected",
      hoursAgo: 20,
      reasons: () => [R.lowSleep(320)],
      force: { sleeping: 320 },
    },
    {
      seq: 71,
      level: "suspected",
      hoursAgo: 26,
      reasons: (c) => [R.lowSleep(305), R.weightDrop(c, 4.1, 3)],
      force: { sleeping: 305 },
      weightDrop: { pct: 4.1, days: 3 },
    },
    { seq: 83, level: "suspected", hoursAgo: 31, reasons: () => [R.eye()] },
    {
      seq: 90,
      level: "suspected",
      hoursAgo: 35,
      reasons: () => [R.poorBcs(2)],
    },
  ],
  2: [
    {
      seq: 11,
      level: "sick",
      hoursAgo: 4,
      reasons: (c) => [R.weightDrop(c, 7.2, 3), R.notEating(35)],
      force: { eating: 120 },
      weightDrop: { pct: 7.2, days: 3 },
    },
    {
      seq: 48,
      level: "sick",
      hoursAgo: 11,
      reasons: () => [R.lameness()],
      force: { walking: 24 },
    },
    { seq: 77, level: "sick", hoursAgo: 18, reasons: () => [R.bloat()] },
    {
      seq: 8,
      level: "suspected",
      hoursAgo: 7,
      reasons: () => [R.lowSleep(310)],
      force: { sleeping: 310 },
    },
    {
      seq: 23,
      level: "suspected",
      hoursAgo: 14,
      reasons: () => [R.notDrinking(8)],
      force: { drinking: 10 },
    },
    {
      seq: 39,
      level: "suspected",
      hoursAgo: 22,
      reasons: () => [R.lowSleep(330)],
      force: { sleeping: 330 },
    },
    { seq: 56, level: "suspected", hoursAgo: 28, reasons: () => [R.eye()] },
    {
      seq: 81,
      level: "suspected",
      hoursAgo: 33,
      reasons: () => [R.poorBcs(2)],
    },
  ],
  3: [
    {
      seq: 19,
      level: "sick",
      hoursAgo: 6,
      reasons: (c) => [R.weightDrop(c, 6.5, 3)],
      weightDrop: { pct: 6.5, days: 3 },
    },
    {
      seq: 66,
      level: "sick",
      hoursAgo: 15,
      reasons: () => [R.lameness()],
      force: { walking: 20 },
    },
    {
      seq: 4,
      level: "suspected",
      hoursAgo: 8,
      reasons: () => [R.lowSleep(300)],
      force: { sleeping: 300 },
    },
    {
      seq: 31,
      level: "suspected",
      hoursAgo: 17,
      reasons: () => [R.notDrinking(9)],
      force: { drinking: 10 },
    },
    { seq: 52, level: "suspected", hoursAgo: 24, reasons: () => [R.eye()] },
    {
      seq: 70,
      level: "suspected",
      hoursAgo: 29,
      reasons: () => [R.poorBcs(2)],
    },
    {
      seq: 75,
      level: "suspected",
      hoursAgo: 34,
      reasons: () => [R.lowSleep(340)],
      force: { sleeping: 340 },
    },
  ],
};

const DECIDED: Record<number, DecidedSeed[]> = {
  1: [
    {
      seq: 22,
      level: "sick",
      status: "confirmed",
      daysAgo: 38,
      reasons: () => [R.lameness()],
      diagnosis: "Lameness",
      treatmentPlan: "Hoof trimming and an anti-inflammatory for five days.",
      decidedBy: VET_1,
    },
    {
      seq: 48,
      level: "suspected",
      status: "confirmed",
      daysAgo: 31,
      reasons: () => [R.eye()],
      diagnosis: "Eye infection",
      treatmentPlan: "Antibiotic eye ointment twice a day for a week.",
      decidedBy: VET_2,
    },
    {
      seq: 33,
      level: "sick",
      status: "confirmed",
      daysAgo: 25,
      reasons: () => [R.bloat()],
      diagnosis: "Bloat",
      treatmentPlan: "Anti-bloat drench and a gradual change of ration.",
      decidedBy: VET_1,
    },
    {
      seq: 59,
      level: "suspected",
      status: "confirmed",
      daysAgo: 19,
      reasons: () => [R.notEating(40)],
      diagnosis: "Digestive issue",
      treatmentPlan: "Rumen stimulant and monitored feeding.",
      decidedBy: VET_2,
    },
    {
      seq: 76,
      level: "suspected",
      status: "confirmed",
      daysAgo: 14,
      reasons: (c) => [R.weightDrop(c, 4.8, 3)],
      diagnosis: "Parasite load",
      treatmentPlan: "Deworming and a repeat weighing in ten days.",
      decidedBy: VET_1,
    },
    {
      seq: 91,
      level: "sick",
      status: "confirmed",
      daysAgo: 9,
      reasons: () => [R.lameness()],
      diagnosis: "Lameness",
      treatmentPlan: "Rest in the hospital pen and pain relief.",
      decidedBy: VET_1,
    },
    {
      seq: 9,
      level: "suspected",
      status: "rejected",
      daysAgo: 36,
      reasons: () => [R.lowSleep(340)],
      note: "Normal resting pattern after calving.",
      decidedBy: VET_2,
    },
    {
      seq: 18,
      level: "suspected",
      status: "rejected",
      daysAgo: 28,
      reasons: () => [R.notDrinking(12)],
      note: "Water point camera was blocked.",
      decidedBy: VET_1,
    },
    {
      seq: 41,
      level: "suspected",
      status: "rejected",
      daysAgo: 21,
      reasons: () => [R.poorBcs(2)],
      note: "Score re-checked on foot: 3.",
      decidedBy: VET_2,
    },
    {
      seq: 66,
      level: "suspected",
      status: "rejected",
      daysAgo: 12,
      reasons: (c) => [R.weightDrop(c, 5.1, 3)],
      note: "Weighing error, confirmed on the scale.",
      decidedBy: VET_1,
    },
    {
      seq: 84,
      level: "suspected",
      status: "rejected",
      daysAgo: 6,
      reasons: () => [R.lameness()],
      note: "Uneven floor in the milking lane.",
      decidedBy: VET_2,
    },
    {
      seq: 29,
      level: "sick",
      status: "follow_up",
      daysAgo: 4,
      reasons: () => [R.lameness()],
      diagnosis: "Possible hoof abscess",
      treatmentPlan: "Foot bath and re-examination.",
      followUpInDays: 2,
      decidedBy: VET_1,
    },
    {
      seq: 53,
      level: "suspected",
      status: "follow_up",
      daysAgo: 2,
      reasons: () => [R.poorBcs(2)],
      diagnosis: "Poor body condition",
      treatmentPlan: "Extra concentrate for two weeks, then re-score.",
      followUpInDays: 5,
      decidedBy: VET_2,
    },
    {
      seq: 97,
      level: "suspected",
      status: "follow_up",
      daysAgo: 8,
      reasons: () => [R.eye()],
      diagnosis: "Eye irritation",
      treatmentPlan: "Rinse and check again.",
      followUpInDays: -1,
      decidedBy: VET_1,
    },
  ],
  2: [
    {
      seq: 15,
      level: "sick",
      status: "confirmed",
      daysAgo: 20,
      reasons: () => [R.lameness()],
      diagnosis: "Lameness",
      treatmentPlan: "Hoof trimming.",
      decidedBy: VET_1,
    },
    {
      seq: 34,
      level: "suspected",
      status: "confirmed",
      daysAgo: 13,
      reasons: () => [R.eye()],
      diagnosis: "Eye infection",
      treatmentPlan: "Antibiotic ointment.",
      decidedBy: VET_2,
    },
    {
      seq: 60,
      level: "suspected",
      status: "rejected",
      daysAgo: 16,
      reasons: () => [R.lowSleep(345)],
      note: "Heat-stress rest, no action.",
      decidedBy: VET_1,
    },
    {
      seq: 72,
      level: "suspected",
      status: "rejected",
      daysAgo: 7,
      reasons: () => [R.notDrinking(13)],
      note: "Camera view blocked.",
      decidedBy: VET_2,
    },
    {
      seq: 26,
      level: "sick",
      status: "follow_up",
      daysAgo: 3,
      reasons: () => [R.bloat()],
      diagnosis: "Mild bloat",
      treatmentPlan: "Diet change and a re-check.",
      followUpInDays: 3,
      decidedBy: VET_1,
    },
  ],
  3: [
    {
      seq: 12,
      level: "sick",
      status: "confirmed",
      daysAgo: 22,
      reasons: () => [R.lameness()],
      diagnosis: "Lameness",
      treatmentPlan: "Rest and pain relief.",
      decidedBy: VET_2,
    },
    {
      seq: 44,
      level: "suspected",
      status: "rejected",
      daysAgo: 10,
      reasons: () => [R.poorBcs(2)],
      note: "Score re-checked: 3.",
      decidedBy: VET_1,
    },
    {
      seq: 58,
      level: "suspected",
      status: "follow_up",
      daysAgo: 2,
      reasons: () => [R.eye()],
      diagnosis: "Eye irritation",
      treatmentPlan: "Rinse twice a day.",
      followUpInDays: 4,
      decidedBy: VET_2,
    },
  ],
};

const REASON_TEXT_AR: Record<string, (p: AlertReason["params"]) => string> = {
  weight_drop: (p) =>
    `انخفض الوزن ${p.pct}% خلال ${p.days} أيام (${p.fromKg} إلى ${p.toKg} كجم). الطبيعي: حتى ${p.referencePct}%.`,
  weight_rise: (p) =>
    `ارتفع الوزن ${p.pct}% خلال ${p.days} أيام (${p.fromKg} إلى ${p.toKg} كجم). الطبيعي: حتى ${p.referencePct}%.`,
  not_eating: (p) =>
    `لم تأكل: ${p.minutes} دقيقة خلال آخر ${p.windowHours} ساعة. الطبيعي: ${p.referenceMinHours} ساعات على الأقل يوميًا.`,
  not_drinking: (p) =>
    `لم تشرب: ${p.minutes} دقيقة خلال آخر ${p.windowHours} ساعة. الطبيعي: ${p.referenceMinHours} ساعة على الأقل يوميًا.`,
  low_sleep: (p) =>
    `نامت ${p.hours} ساعة اليوم. الطبيعي: ${p.referenceMinHours} ساعات على الأقل.`,
  lameness_suspected: () => "نمط الحركة يشير إلى احتمال عرج.",
  bloat_suspected: () => "شكل الجسم يشير إلى احتمال انتفاخ الكرش.",
  eye_infection_suspected: () =>
    "علامات بصرية تشير إلى احتمال التهاب في العين.",
  poor_body_condition: (p) =>
    `درجة حالة الجسم ${p.score}/5. الطبيعي: ${p.referenceMinScore}/5 أو أعلى.`,
};
export function reasonTextAr(reason: AlertReason): string {
  return REASON_TEXT_AR[reason.code]?.(reason.params) ?? reason.code;
}

function snapshotFor(cow: MockCow): string {
  if (cow.id === "cow-1-1001") return MEDIA.V2.poster;
  if (cow.id === "cow-1-1002") return MEDIA.V1.poster;
  return placeholderSvg(cow.tagId, 640, 360);
}

function cameraFor(cow: MockCow): CameraInfo {
  return camera(cow.lastSeenCameraId);
}

export const mockAlerts: HealthAlert[] = [];
/** Historical decisions are closed: the cow is no longer under that condition. */
export const initiallyClosedAlertIds: string[] = [];

function addAlerts(farmNo: number): void {
  let counter = 0;
  const nextId = () => `alert-${farmNo}-${String(++counter).padStart(3, "0")}`;

  for (const seed of PENDING[farmNo] ?? []) {
    const cow = cowAt(farmNo, seed.seq);
    const reasons = seed.reasons(cow);
    const cam = cameraFor(cow);
    mockAlerts.push({
      id: nextId(),
      farmId: cow.farmId,
      animalId: cow.id,
      tagId: cow.tagId,
      level: seed.level,
      status: "pending_review",
      reasons,
      snapshotUrl: snapshotFor(cow),
      cameraId: cam.id,
      cameraName: cam.name,
      confidence: round1(88 + (hashString(cow.id) % 90) / 10) / 100,
      detectedAt: isoMinutesAgo(seed.hoursAgo * 60 + (hashString(cow.id) % 40)),
    });
    if (seed.force) forceActivity(cow.id, 0, seed.force);
    if (seed.weightDrop) {
      const fromKg = Math.round(
        cow.baseWeightKg / (1 - seed.weightDrop.pct / 100),
      );
      weightDropByCow.set(cow.id, { ...seed.weightDrop, fromKg });
    }
  }

  for (const seed of DECIDED[farmNo] ?? []) {
    const cow = cowAt(farmNo, seed.seq);
    const reasons = seed.reasons(cow);
    const cam = cameraFor(cow);
    const detectedAt = isoDaysAgo(seed.daysAgo, 9 + (seed.seq % 8));
    const decidedAt = new Date(
      Date.parse(detectedAt) + (2 + (seed.seq % 5)) * HOUR_MS,
    ).toISOString();
    const decision: HealthAlertDecision = {
      diagnosis: seed.diagnosis,
      treatmentPlan: seed.treatmentPlan,
      followUpAt:
        seed.followUpInDays !== undefined
          ? new Date(MOCK_NOW + seed.followUpInDays * DAY_MS).toISOString()
          : undefined,
      note: seed.note,
      decidedBy: seed.decidedBy,
      decidedAt,
    };
    const id = nextId();
    mockAlerts.push({
      id,
      farmId: cow.farmId,
      animalId: cow.id,
      tagId: cow.tagId,
      level: seed.level,
      status: seed.status,
      reasons,
      snapshotUrl: snapshotFor(cow),
      cameraId: cam.id,
      cameraName: cam.name,
      confidence: 0.9,
      detectedAt,
      decision,
    });
    initiallyClosedAlertIds.push(id);
    // The incident day shows the deviation the alert was about.
    for (const reason of reasons) {
      if (reason.code === "not_eating") {
        forceActivity(cow.id, seed.daysAgo, { eating: 110 });
      }
      if (reason.code === "not_drinking") {
        forceActivity(cow.id, seed.daysAgo, { drinking: 10 });
      }
      if (reason.code === "low_sleep") {
        forceActivity(cow.id, seed.daysAgo, { sleeping: 310 });
      }
    }
  }
}
FARM_PLANS.forEach((plan) => addAlerts(plan.farmNo));

// ---------------------------------------------------------------------------
// Reports (Arabic body, English fallback title)
// ---------------------------------------------------------------------------

const LEVEL_AR: Record<AlertLevel, string> = {
  sick: "مريضة",
  suspected: "مشتبه بها",
};
const LEVEL_EN: Record<AlertLevel, string> = {
  sick: "Sick",
  suspected: "Suspected",
};

function reportLevel(level: AlertLevel): ReportLevel {
  return level === "sick" ? "critical" : "warning";
}

export const mockReports: CowReport[] = [];

export function alertReport(
  alert: HealthAlert,
  reportId: string,
  createdBy: string,
): CowReport {
  const cow = findMockCow(alert.animalId);
  const offset = Math.min(
    59,
    Math.max(0, Math.round((MOCK_NOW - Date.parse(alert.detectedAt)) / DAY_MS)),
  );
  const reasonsAr = alert.reasons.map(reasonTextAr).join(" ");
  const timeline = [
    {
      at: alert.detectedAt,
      label: "Alert detected — تم رصد التنبيه",
      detail: reasonTextAr(alert.reasons[0]),
    },
    {
      at: new Date(Date.parse(alert.detectedAt) + 2 * MINUTE_MS).toISOString(),
      label: "Report generated — تم إنشاء التقرير",
    },
  ];
  if (alert.decision) {
    timeline.push({
      at: alert.decision.decidedAt,
      label: `Vet decision: ${alert.status.replace("_", " ")} — قرار الطبيب`,
      detail: alert.decision.diagnosis ?? alert.decision.note ?? "",
    });
    if (alert.decision.followUpAt) {
      timeline.push({
        at: alert.decision.followUpAt,
        label: "Follow-up appointment — موعد المتابعة",
        detail: "",
      });
    }
  }
  return {
    id: reportId,
    farmId: alert.farmId,
    kind: "health_alert",
    level: reportLevel(alert.level),
    title: `${LEVEL_EN[alert.level]} cow · ${alert.tagId}`,
    animalId: alert.animalId,
    tagId: alert.tagId,
    createdAt: new Date(
      Date.parse(alert.detectedAt) + 2 * MINUTE_MS,
    ).toISOString(),
    createdBy,
    saved: false,
    params: { tag: alert.tagId },
    summaryAr: `تقرير بيطري: رصد النظام حالة ${LEVEL_AR[alert.level]} للبقرة ${alert.tagId}. ${reasonsAr} يُنصح بالفحص الميداني ومراجعة الطبيب البيطري.`,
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
    findings: alert.reasons,
    vitals: cow ? activityFor(cow, offset) : undefined,
    timeline,
    assessment: alert.decision,
    attachments: alert.snapshotUrl ? [alert.snapshotUrl] : [],
    modelVersion: "weight-estimator v3.2.0",
  };
}

function herdReport(
  farm: Farm,
  id: string,
  kind: Exclude<ReportKind, "health_alert" | "device_issue" | "cow_health">,
  daysAgo: number,
  summary: { healthy: number; suspected: number; sick: number },
  by: string,
): CowReport {
  const total = summary.healthy + summary.suspected + summary.sick;
  const date = dateOffset(daysAgo);
  const period = kind === "daily_summary" ? "اليوم" : "هذا الأسبوع";
  return {
    id,
    farmId: farm.id,
    kind,
    level: summary.sick > 0 ? "warning" : "info",
    title:
      kind === "daily_summary"
        ? `Daily herd summary · ${date}`
        : `Weekly herd summary · ${date}`,
    createdAt: isoDaysAgo(daysAgo, 6),
    createdBy: by,
    saved: false,
    params: { date },
    summaryAr: `ملخص ${kind === "daily_summary" ? "يومي" : "أسبوعي"} لقطيع ${farm.name}: من أصل ${total} بقرة، ${summary.healthy} سليمة و${summary.suspected} مشتبه بها و${summary.sick} مريضة ${period}. لم تُسجَّل أي تغييرات غير متوقعة في الأكل أو الشرب أو النوم لبقية القطيع.`,
    findings: [],
    timeline: [
      {
        at: isoDaysAgo(daysAgo, 6),
        label: "Report generated — تم إنشاء التقرير",
        detail: "",
      },
    ],
    attachments: [],
    modelVersion: "vet-llm gemma-2",
  };
}

function addReports(farm: Farm, farmNo: number): void {
  const alerts = mockAlerts.filter((a) => a.farmId === farm.id);
  alerts.forEach((alert, i) => {
    const id = `rep-${farmNo}-${String(mockReports.length + 1).padStart(3, "0")}`;
    const by = alert.decision?.decidedBy ?? "Raa'i AI";
    mockReports.push(alertReport(alert, id, i % 3 === 0 ? by : "Raa'i AI"));
    alert.reportId = id;
  });

  const counts = {
    healthy:
      mockCows.filter((c) => c.farmId === farm.id).length -
      alerts.filter((a) => a.status === "pending_review").length,
    suspected: alerts.filter(
      (a) => a.status === "pending_review" && a.level === "suspected",
    ).length,
    sick: alerts.filter(
      (a) => a.status === "pending_review" && a.level === "sick",
    ).length,
  };
  const dailies = farmNo === 1 ? 8 : 3;
  const weeklies = farmNo === 1 ? 3 : 1;
  for (let i = 0; i < dailies; i++) {
    mockReports.push(
      herdReport(
        farm,
        `rep-${farmNo}-${String(mockReports.length + 1).padStart(3, "0")}`,
        "daily_summary",
        i + 1,
        counts,
        "Raa'i AI",
      ),
    );
  }
  for (let i = 0; i < weeklies; i++) {
    mockReports.push(
      herdReport(
        farm,
        `rep-${farmNo}-${String(mockReports.length + 1).padStart(3, "0")}`,
        "weekly_summary",
        (i + 1) * 7,
        counts,
        "Raa'i AI",
      ),
    );
  }

  // Per-cow health reports written on demand by a vet.
  const cowHealthSeqs = farmNo === 1 ? [14, 37, 62, 5, 27] : [11];
  for (const seq of cowHealthSeqs) {
    const cow = cowAt(farmNo, seq);
    const id = `rep-${farmNo}-${String(mockReports.length + 1).padStart(3, "0")}`;
    mockReports.push({
      id,
      farmId: farm.id,
      kind: "cow_health",
      level: "info",
      title: `Cow health report · ${cow.tagId}`,
      animalId: cow.id,
      tagId: cow.tagId,
      createdAt: isoDaysAgo(1 + (seq % 5), 11),
      createdBy: VET_1,
      saved: false,
      params: { tag: cow.tagId },
      summaryAr: `تقرير صحة البقرة ${cow.tagId} (${cow.breed}): الوزن الحالي ${cow.baseWeightKg} كجم. تمت مراجعة سجل الأكل والشرب والنوم لآخر سبعة أيام.`,
      cow: {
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
      vitals: activityFor(cow, 1),
      timeline: [
        {
          at: isoDaysAgo(1 + (seq % 5), 11),
          label: "Report generated — تم إنشاء التقرير",
          detail: "",
        },
      ],
      attachments: [],
      modelVersion: "vet-llm gemma-2",
    });
  }

  // The offline camera in Farm A gets a device report (spec §7.6.4).
  if (farmNo === 1) {
    const cam = camera("cam-1-3");
    const id = `rep-1-${String(mockReports.length + 1).padStart(3, "0")}`;
    mockReports.push({
      id,
      farmId: farm.id,
      kind: "device_issue",
      level: "warning",
      title: `Camera issue · ${cam.name}`,
      createdAt: cam.issueSince ?? isoMinutesAgo(12),
      createdBy: "Raa'i AI",
      saved: false,
      params: { camera: cam.name },
      summaryAr: `انقطعت الإشارة عن الكاميرا ${cam.name} منذ 12 دقيقة. تحقق من الكابل والمصدر الكهربائي.`,
      findings: [],
      timeline: [
        {
          at: cam.issueSince ?? isoMinutesAgo(12),
          label: "Signal lost — انقطاع الإشارة",
          detail: "",
        },
      ],
      attachments: [],
      modelVersion: "edge monitor 1.4.2",
    });
  }
}
mockFarms.forEach((farm, i) => addReports(farm, i + 1));

// Eight reports of Farm A start out saved (spec §8.2).
mockReports
  .filter((r) => r.farmId === "farm-1")
  .filter((_, i) => i % 5 === 1)
  .slice(0, 8)
  .forEach((r) => {
    r.saved = true;
  });

// ---------------------------------------------------------------------------
// Cow timeline seeds (notes and weighings; alerts are added by the handler)
// ---------------------------------------------------------------------------

export function seedCowTimeline(cow: MockCow): CowTimelineEvent[] {
  const events: CowTimelineEvent[] = [];
  for (let week = 0; week < 4; week++) {
    events.push({
      id: `tl-${cow.id}-w${week}`,
      animalId: cow.id,
      kind: "weighing",
      occurredAt: isoHoursAgo(week * 168 + 6),
      title: `Weighed ${weightAt(cow, week * 7).toFixed(1)} kg`,
    });
  }
  return events;
}

export const seededNotes: CowTimelineEvent[] = [
  {
    id: "note-seed-1",
    animalId: "cow-1-1014",
    kind: "note",
    occurredAt: isoHoursAgo(2),
    title: "Note",
    description: "Isolated from the herd for observation until the vet visits.",
    authorName: VET_1,
  },
  {
    id: "note-seed-2",
    animalId: "cow-1-1037",
    kind: "note",
    occurredAt: isoHoursAgo(8),
    title: "Note",
    description: "Limping on the front left leg since yesterday morning.",
    authorName: VET_2,
  },
];

// ---------------------------------------------------------------------------
// Recorded clips
// ---------------------------------------------------------------------------

interface ClipSeed {
  id: string;
  cameraId: string;
  media: MediaKey;
  /** How long before "now" the recording started. */
  hoursAgo: number;
}

const CLIP_SEEDS: ClipSeed[] = [
  { id: "clip-1-v2", cameraId: "cam-1-5", media: "V2", hoursAgo: 28 },
  { id: "clip-1-v1", cameraId: "cam-1-2", media: "V1", hoursAgo: 21 },
  { id: "clip-1-v2b", cameraId: "cam-1-1", media: "V2", hoursAgo: 3 },
  { id: "clip-1-v1b", cameraId: "cam-1-3", media: "V1", hoursAgo: 50 },
  { id: "clip-2-v2", cameraId: "cam-2-1", media: "V2", hoursAgo: 26 },
  { id: "clip-3-v1", cameraId: "cam-3-3", media: "V1", hoursAgo: 22 },
];

export const mockClips: RecordedClip[] = CLIP_SEEDS.map((seed) => {
  const media = MEDIA[seed.media];
  const cam = camera(seed.cameraId);
  const started = new Date(MOCK_NOW - seed.hoursAgo * HOUR_MS);
  started.setUTCSeconds(0, 0);
  return {
    id: seed.id,
    cameraId: seed.cameraId,
    farmId: cam.farmId,
    startedAt: started.toISOString(),
    durationSec: round1(media.durationSec * 10) / 10,
    videoUrl: media.video,
    posterUrl: media.poster,
    width: media.width,
    height: media.height,
    fps: media.fps,
    frameCount: media.frameCount,
  };
});

/** Which footage (and so which detection behaviour) each clip uses, and which cow it shows. */
export const mockClipSource: Record<
  string,
  { media: MediaKey; animalId: string; tagId: string }
> = Object.fromEntries(
  CLIP_SEEDS.map((seed) => {
    const farmNo = Number(seed.cameraId.split("-")[1]);
    const tagNumber = farmNo * 1000 + (seed.media === "V2" ? 1 : 2);
    return [
      seed.id,
      {
        media: seed.media,
        animalId: `cow-${farmNo}-${tagNumber}`,
        tagId: `TAG-${tagNumber}`,
      },
    ];
  }),
);

const REASON_TEXT_EN: Record<string, (p: AlertReason["params"]) => string> = {
  weight_drop: (p) =>
    `Weight dropped ${p.pct}% in ${p.days} days (${p.fromKg} → ${p.toKg} kg). Normal: up to ${p.referencePct}%.`,
  weight_rise: (p) =>
    `Weight rose ${p.pct}% in ${p.days} days (${p.fromKg} → ${p.toKg} kg). Normal: up to ${p.referencePct}%.`,
  not_eating: (p) =>
    `Not eating: ${p.minutes} min in the last ${p.windowHours} h. Normal: at least ${p.referenceMinHours} h a day.`,
  not_drinking: (p) =>
    `Not drinking: ${p.minutes} min in the last ${p.windowHours} h. Normal: at least ${p.referenceMinHours} h a day.`,
  low_sleep: (p) =>
    `Slept ${p.hours} h today. Normal: at least ${p.referenceMinHours} h.`,
  lameness_suspected: () => "Movement pattern suggests lameness.",
  bloat_suspected: () => "Body shape suggests possible bloat.",
  eye_infection_suspected: () =>
    "Visual signs suggest a possible eye infection.",
  poor_body_condition: (p) =>
    `Body condition score ${p.score}/5. Normal: ${p.referenceMinScore}/5 or higher.`,
};
/** English fallback for timeline text written server-side (the UI itself localises reasons through i18n). */
export function reasonTextEn(reason: AlertReason): string {
  return REASON_TEXT_EN[reason.code]?.(reason.params) ?? reason.code;
}
