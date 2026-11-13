import type {
  AuditLogEntry,
  CameraConfigEntry,
  Dataset,
  Experiment,
  ExperimentDetail,
  LabelingBox,
  LabelingTask,
  ModelVersion,
  Posture,
  Prediction,
  SystemLogEntry,
  User,
  UserFarmAccess,
} from "@raai/types";
import {
  MOCK_NOW,
  mockAlerts,
  mockCameras,
  mockCows,
  mockFarms,
  mockServers,
  placeholderSvg,
} from "./herd";
import overlaySeed from "./overlay-seed.json";
import { between, createRng, hashString, pick } from "./rng";

// The herd domain (farms, cows, alerts, reports, cameras, servers, clips) lives
// in ./herd.ts (spec §8.2); it is re-exported here so tests and handlers keep a
// single fixtures entry point.
export * from "./herd";

const rng = createRng(20260913);
const randomBetween = (min: number, max: number) => between(rng, min, max);
const pickOne = <T>(items: readonly T[]): T => pick(rng, items);

function daysAgoIso(days: number, hourOffset = 0): string {
  const date = new Date(MOCK_NOW);
  date.setDate(date.getDate() - days);
  date.setHours(date.getHours() - hourOffset, 0, 0, 0);
  return date.toISOString();
}

const POSTURES: Posture[] = [
  "STANDING",
  "STANDING",
  "LYING",
  "WALKING",
  "UNKNOWN",
];

// ---------------------------------------------------------------------------
// Legacy predictions -- GET /api/v1/predictions (the old per-detection list).
// The redesigned Predictions page reads /vitals instead; this endpoint stays
// for api-client compatibility and now describes the same cattle.
// ---------------------------------------------------------------------------

export const mockPredictions: Prediction[] = mockFarms.flatMap(
  (farm, farmIndex) => {
    const farmRng = createRng(4000 + farmIndex);
    const servers = mockServers.filter((s) => s.farmId === farm.id);
    const cows = mockCows.filter((c) => c.farmId === farm.id);
    const predictions: Prediction[] = [];
    for (let day = 13; day >= 0; day--) {
      const perDay = Math.floor(between(farmRng, 4, 8));
      for (let i = 0; i < perDay; i++) {
        const id = `pred-${farmIndex + 1}-${day}-${i}`;
        const cow = pick(farmRng, cows);
        const posture = pick(farmRng, POSTURES);
        const isAnomaly = farmRng() < 0.1;
        predictions.push({
          id,
          edgeDeviceId: pick(farmRng, servers).id,
          animalId: cow.id,
          capturedAt: daysAgoIso(day, Math.floor(between(farmRng, 0, 23))),
          confidence: Number(between(farmRng, 0.7, 0.99).toFixed(2)),
          estimatedWeightKg: Number(
            (cow.baseWeightKg * (1 + (farmRng() - 0.5) * 0.02)).toFixed(1),
          ),
          posture,
          behaviorLabel: posture === "STANDING" ? "grazing" : undefined,
          anomalyScore: Number(
            (isAnomaly
              ? between(farmRng, 0.6, 0.95)
              : between(farmRng, 0, 0.2)
            ).toFixed(2),
          ),
          imageUrl: placeholderSvg(cow.tagId, 480, 360),
          rawMetrics: {
            poseKeypoints: Array.from({ length: 9 }, (_, k) => ({
              x: 60 + k * 40 + between(farmRng, -10, 10),
              y: 120 + (k % 3) * 60 + between(farmRng, -10, 10),
              score: Number(between(farmRng, 0.7, 0.99).toFixed(2)),
            })),
            segArea: Number(between(farmRng, 8000, 16000).toFixed(0)),
            depthStats: {
              mean: Number(between(farmRng, 1.2, 3.5).toFixed(2)),
              median: Number(between(farmRng, 1.2, 3.5).toFixed(2)),
            },
          },
          source: farmRng() < 0.85 ? "edge" : "cloud",
        });
      }
    }
    return predictions;
  },
);

// ---------------------------------------------------------------------------
// Labeling queue
// ---------------------------------------------------------------------------

interface SeedClip {
  bboxKeyframes?: Array<{ t: number; bboxPx: number[] }>;
  bboxPx?: number[];
}
const seedClips = (
  overlaySeed as unknown as { clips: Record<"V1" | "V2", SeedClip> }
).clips;

/** The hand-estimated V2 box at time `t`, as [x, y, width, height] in video pixels. */
function v2BoxAt(t: number): LabelingBox {
  const frames = [...(seedClips.V2.bboxKeyframes ?? [])].sort(
    (a, b) => a.t - b.t,
  );
  let box = frames[frames.length - 1].bboxPx;
  if (t <= frames[0].t) box = frames[0].bboxPx;
  for (let i = 1; i < frames.length; i++) {
    if (t <= frames[i].t) {
      const a = frames[i - 1];
      const b = frames[i];
      const f = (t - a.t) / (b.t - a.t);
      box = a.bboxPx.map((v, k) => v + (b.bboxPx[k] - v) * f);
      break;
    }
  }
  return {
    x: Math.round(box[0]),
    y: Math.round(box[1]),
    width: Math.round(box[2] - box[0]),
    height: Math.round(box[3] - box[1]),
  };
}

/**
 * 24 real frames cut from the two sample videos (12 each, alternating), so the
 * Labeling Tool works on pictures of cattle instead of a placeholder. The
 * suggested boxes are deliberately approximate -- they are what a model would
 * propose, and correcting them is the labeler's job (spec §7.10).
 */
const LABELING_TASK_COUNT = 24;
const labelingRng = createRng(70707);

export const mockLabelingTasks: LabelingTask[] = Array.from(
  { length: LABELING_TASK_COUNT },
  (_, i) => {
    const standing = i % 2 === 0;
    const frame = Math.floor(i / 2) + 1;
    const n = String(frame).padStart(2, "0");
    const unhealthy = i === 5 || i === 11 || i === 17;
    const v1Box = seedClips.V1.bboxPx ?? [112, 55, 425, 181];
    const jitter = () => Math.round(between(labelingRng, -6, 6));
    const suggestedBox: LabelingBox = standing
      ? v2BoxAt(0.3 + (frame - 1) * 0.78)
      : {
          x: v1Box[0] + jitter(),
          y: v1Box[1] + jitter(),
          width: v1Box[2] - v1Box[0] + jitter(),
          height: v1Box[3] - v1Box[1] + jitter(),
        };
    return {
      id: `label-task-${i + 1}`,
      imageUrl: `/mock-media/labeling/${standing ? "v2" : "v1"}-${n}.jpg`,
      qualityScore: Number(between(labelingRng, 0.62, 0.97).toFixed(2)),
      isSideView: true,
      isSingleAnimal: true,
      occlusion: Number(between(labelingRng, 0.02, 0.28).toFixed(2)),
      cameraName: standing ? "Pasture East" : "Barn 1 – Rest area",
      capturedAt: daysAgoIso(1 + Math.floor(i / 6), (i * 3) % 20),
      suggestedBox,
      llmSuggestions: {
        // A lying animal cannot be weighed (the edge model rejects it too).
        weight: standing
          ? Number((176.8 + between(labelingRng, -2.5, 2.5)).toFixed(1))
          : undefined,
        posture: standing ? "STANDING" : "LYING",
        bodyConditionScore: 3,
        diseaseLabel: unhealthy
          ? (["Lameness", "Eye Infection", "Poor BCS"] as const)[
              Math.floor(i / 6) % 3
            ]
          : "Healthy",
      },
      status: "pending" as const,
    };
  },
);

// ---------------------------------------------------------------------------
// Users (Admin Panel) + Audit Log
// ---------------------------------------------------------------------------

export const mockUsers: User[] = [
  {
    id: "user-1",
    email: "admin@raai.app",
    role: "ADMIN",
    fullName: "Sara Al-Otaibi",
    createdAt: daysAgoIso(400),
    lastLogin: daysAgoIso(0),
  },
  {
    id: "user-2",
    email: "vet@raai.app",
    role: "VET",
    fullName: "Dr. Youssef Hassan",
    createdAt: daysAgoIso(380),
    lastLogin: daysAgoIso(0),
  },
  {
    id: "user-3",
    email: "researcher@raai.app",
    role: "RESEARCHER",
    fullName: "Dr. Mona Al-Qahtani",
    createdAt: daysAgoIso(300),
    lastLogin: daysAgoIso(1),
  },
  {
    id: "user-4",
    email: "farmer@raai.app",
    role: "FARMER",
    fullName: "Tarek Al-Ghamdi",
    createdAt: daysAgoIso(250),
    lastLogin: daysAgoIso(2),
  },
  {
    id: "user-5",
    email: "vet2@raai.app",
    role: "VET",
    fullName: "Dr. Layla Ibrahim",
    createdAt: daysAgoIso(200),
    lastLogin: daysAgoIso(5),
  },
  {
    id: "user-6",
    email: "researcher2@raai.app",
    role: "RESEARCHER",
    fullName: "Omar Al-Dosari",
    createdAt: daysAgoIso(180),
  },
  {
    id: "user-7",
    email: "farmer2@raai.app",
    role: "FARMER",
    fullName: "Nasser Al-Harbi",
    createdAt: daysAgoIso(90),
    lastLogin: daysAgoIso(3),
  },
];

/**
 * Seed data for per-user farm access (architecture doc §4's Admin Panel
 * "assign role + farm access"; mirrors the `user_farm_access` join table in
 * doc 01 §6). ADMIN isn't farm-scoped (sees every farm by role already), so
 * only VET/FARMER users get seeded rows here — matches doc 01 §8's RBAC
 * matrix, where RESEARCHER also sees anonymized data across all farms rather
 * than a specific subset.
 */
export const mockUserFarmAccess: UserFarmAccess[] = [
  { userId: "user-2", farmId: "farm-1", accessLevel: "write" }, // Dr. Youssef Hassan
  { userId: "user-2", farmId: "farm-2", accessLevel: "write" },
  { userId: "user-4", farmId: "farm-1", accessLevel: "read" }, // Tarek Al-Ghamdi
  { userId: "user-5", farmId: "farm-3", accessLevel: "write" }, // Dr. Layla Ibrahim
  { userId: "user-7", farmId: "farm-2", accessLevel: "read" }, // Nasser Al-Harbi
  { userId: "user-7", farmId: "farm-3", accessLevel: "read" },
];

/** An audit row plus the farm it belongs to (the list endpoint filters on it). */
export interface MockAuditEntry extends AuditLogEntry {
  farmId: string;
}

const AUDIT_ACTIONS = [
  "alert.confirm",
  "alert.confirm",
  "alert.reject",
  "alert.follow_up",
  "report.save",
  "report.generate",
  "report.generate",
  "user.create",
  "device.register",
  "camera.update",
] as const;

function buildAudit(): MockAuditEntry[] {
  const auditRng = createRng(60606);
  const staff = mockUsers.filter((u) => u.role === "VET" || u.role === "ADMIN");
  const entries: MockAuditEntry[] = [];
  for (let i = 0; i < 60; i++) {
    const action = AUDIT_ACTIONS[i % AUDIT_ACTIONS.length];
    const user = pick(auditRng, staff);
    const farm = i < 48 ? mockFarms[0] : pick(auditRng, mockFarms);
    const createdAt = new Date(
      MOCK_NOW - (i * 7 + Math.floor(auditRng() * 6)) * 3_600_000,
    ).toISOString();
    const base = {
      id: `audit-${i + 1}`,
      userId: user.id,
      userName: user.fullName,
      ipAddress: `10.0.${Math.floor(auditRng() * 255)}.${Math.floor(auditRng() * 255)}`,
      createdAt,
      farmId: farm.id,
    };

    if (action.startsWith("alert.")) {
      const alerts = mockAlerts.filter((a) => a.farmId === farm.id);
      const alert = pick(auditRng, alerts);
      const status =
        action === "alert.confirm"
          ? "confirmed"
          : action === "alert.reject"
            ? "rejected"
            : "follow_up";
      entries.push({
        ...base,
        action,
        targetEntity: "HealthAlert",
        targetId: alert.id,
        targetLabel: alert.tagId,
        oldValues: { status: "pending_review" },
        newValues: { status, diagnosis: alert.decision?.diagnosis ?? null },
      });
    } else if (action.startsWith("report.")) {
      entries.push({
        ...base,
        action,
        targetEntity: "Report",
        targetId: `rep-1-${String((i % 30) + 1).padStart(3, "0")}`,
        newValues:
          action === "report.save"
            ? { saved: true }
            : { kind: "daily_summary" },
        oldValues: action === "report.save" ? { saved: false } : undefined,
      });
    } else if (action === "user.create") {
      const target = pick(auditRng, mockUsers);
      entries.push({
        ...base,
        action,
        targetEntity: "User",
        targetId: target.id,
        targetLabel: target.fullName,
        newValues: { role: target.role },
      });
    } else if (action === "device.register") {
      const server = pick(auditRng, mockServers);
      entries.push({
        ...base,
        action,
        targetEntity: "EdgeDevice",
        targetId: server.id,
        targetLabel: server.name,
        newValues: { hardwareTier: server.hardwareTier },
      });
    } else {
      const cam = pick(auditRng, mockCameras);
      entries.push({
        ...base,
        action,
        targetEntity: "Camera",
        targetId: cam.id,
        targetLabel: cam.name,
        oldValues: { fps: 10 },
        newValues: { fps: 15 },
      });
    }
  }
  return entries.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
}

export const mockAuditLog: MockAuditEntry[] = buildAudit();

// ---------------------------------------------------------------------------
// Research Portal: experiments, datasets, model registry
// ---------------------------------------------------------------------------

interface ExperimentSeed {
  modelType: string;
  datasetName: string;
  mae: number;
  mape: number;
  daysAgo: number;
  hyperparameters: Record<string, unknown>;
  /** Iterations the training run lasted (epochs for the networks, boosting rounds for the trees). */
  steps: number;
}

const TREE_PARAMS = {
  learningRate: 0.05,
  maxDepth: 6,
  nEstimators: 600,
  subsample: 0.8,
  colsampleByTree: 0.8,
};
const NET_PARAMS = {
  learningRate: 0.0003,
  batchSize: 32,
  epochs: 40,
  optimizer: "AdamW",
  weightDecay: 0.01,
};

/**
 * Eight weight-estimation experiments, oldest to newest, each a little better
 * than the last (that is the story the comparison view should tell). Weight
 * errors are in kilograms on cattle of 300 to 700 kg.
 */
const EXPERIMENT_SEEDS: ExperimentSeed[] = [
  { modelType: "XGBoost", datasetName: "DS_Jan", mae: 16.8, mape: 3.6, daysAgo: 62, hyperparameters: TREE_PARAMS, steps: 60 },
  { modelType: "ResNet-50", datasetName: "DS_Jan", mae: 15.8, mape: 3.4, daysAgo: 55, hyperparameters: NET_PARAMS, steps: 40 },
  { modelType: "XGBoost", datasetName: "DS_Feb", mae: 14.1, mape: 3.0, daysAgo: 44, hyperparameters: { ...TREE_PARAMS, maxDepth: 7 }, steps: 60 },
  { modelType: "XGBoost + PCA", datasetName: "DS_Feb", mae: 12.9, mape: 2.7, daysAgo: 33, hyperparameters: { ...TREE_PARAMS, pcaComponents: 64 }, steps: 60 },
  { modelType: "LightGBM", datasetName: "DS_Mar", mae: 12.4, mape: 2.6, daysAgo: 26, hyperparameters: { ...TREE_PARAMS, numLeaves: 63 }, steps: 60 },
  { modelType: "ConvNeXt-T", datasetName: "DS_Mar", mae: 11.7, mape: 2.5, daysAgo: 18, hyperparameters: { ...NET_PARAMS, learningRate: 0.0002, epochs: 50 }, steps: 50 },
  { modelType: "XGBoost + PCA", datasetName: "DS_Apr", mae: 10.6, mape: 2.2, daysAgo: 9, hyperparameters: { ...TREE_PARAMS, pcaComponents: 64, nEstimators: 800 }, steps: 60 },
  { modelType: "XGBoost + PCA", datasetName: "DS_Apr", mae: 9.8, mape: 2.1, daysAgo: 3, hyperparameters: { ...TREE_PARAMS, pcaComponents: 64, nEstimators: 800, learningRate: 0.03 }, steps: 60 },
];

export const mockExperiments: Experiment[] = EXPERIMENT_SEEDS.map((seed, i) => ({
  id: `exp-${i + 1}`,
  name: `Exp_V${i + 1}`,
  modelType: seed.modelType,
  datasetName: seed.datasetName,
  mae: seed.mae,
  mape: seed.mape,
  createdAt: daysAgoIso(seed.daysAgo),
}));

const WEIGHT_BANDS = ["<450 kg", "450–600 kg", ">600 kg"];

function buildExperimentDetail(
  experiment: Experiment,
  seed: ExperimentSeed,
): ExperimentDetail {
  const expRng = createRng(9000 + hashString(experiment.id));
  // A better model (lower MAE) ends with a lower validation loss and a
  // smaller gap between training and validation.
  const finalVal = 0.04 + (seed.mae / 20) * 0.22;
  const finalTrain = finalVal * 0.82;
  const lossCurve = Array.from({ length: seed.steps }, (_, step) => {
    const decay = Math.exp(-step / (seed.steps / 4));
    const noise = () => (expRng() - 0.5) * 0.012;
    return {
      epoch: step + 1,
      trainLoss: Number((finalTrain + (1.1 - finalTrain) * decay + noise()).toFixed(3)),
      valLoss: Number((finalVal + (1.2 - finalVal) * decay + noise() * 1.6).toFixed(3)),
    };
  });
  // Weight-band confusion: more of the test set lands on the diagonal as MAE falls.
  const miss = Math.min(0.3, Math.max(0.04, seed.mae / 70));
  const perBand = [58, 96, 46];
  const confusionMatrix = perBand.map((total, row) => {
    const right = Math.round(total * (1 - miss));
    const wrong = total - right;
    const cells = [0, 0, 0];
    cells[row] = right;
    // Mistakes land on the neighbouring weight band(s).
    const neighbours = [row - 1, row + 1].filter((c) => c >= 0 && c < 3);
    if (neighbours.length === 1) {
      cells[neighbours[0]] += wrong;
    } else {
      const lower = Math.round(wrong / 2);
      cells[neighbours[0]] += lower;
      cells[neighbours[1]] += wrong - lower;
    }
    return cells;
  });
  return {
    ...experiment,
    hyperparameters: seed.hyperparameters,
    lossCurve,
    confusionMatrix,
    classLabels: WEIGHT_BANDS,
  };
}

export const mockExperimentDetails: Record<string, ExperimentDetail> =
  Object.fromEntries(
    mockExperiments.map((exp, i) => [
      exp.id,
      buildExperimentDetail(exp, EXPERIMENT_SEEDS[i]),
    ]),
  );

export const mockDatasets: Dataset[] = [
  { id: "dataset-1", name: "DS_Jan", totalImages: 3120, labeledImages: 2840, pendingImages: 60, createdAt: daysAgoIso(210) },
  { id: "dataset-2", name: "DS_Feb", totalImages: 4760, labeledImages: 4310, pendingImages: 190, createdAt: daysAgoIso(150) },
  { id: "dataset-3", name: "DS_Mar", totalImages: 6480, labeledImages: 5690, pendingImages: 560, createdAt: daysAgoIso(90) },
  { id: "dataset-4", name: "DS_Apr", totalImages: 8230, labeledImages: 6120, pendingImages: 1440, createdAt: daysAgoIso(30) },
];

export const mockModelVersions: ModelVersion[] = [
  {
    id: "model-1",
    modelName: "weight-estimator",
    version: "v3.2.0",
    stage: "production",
    benchmarkMae: 9.8,
    createdAt: daysAgoIso(10),
  },
  {
    id: "model-2",
    modelName: "weight-estimator",
    version: "v3.3.0-rc1",
    stage: "staging",
    benchmarkMae: 8.4,
    createdAt: daysAgoIso(3),
  },
  {
    id: "model-3",
    modelName: "posture-classifier",
    version: "v1.4.0",
    stage: "production",
    createdAt: daysAgoIso(45),
  },
  {
    id: "model-4",
    modelName: "lameness-detector",
    version: "v0.9.0",
    stage: "development",
    createdAt: daysAgoIso(1),
  },
  {
    id: "model-5",
    modelName: "bcs-scorer",
    version: "v2.0.0",
    stage: "staging",
    createdAt: daysAgoIso(7),
  },
];

// ---------------------------------------------------------------------------
// Admin Panel: camera config + system logs
// ---------------------------------------------------------------------------

export const mockCameraConfigs: CameraConfigEntry[] = mockCameras.map(
  (camera, i) => ({
    id: `camera-${i + 1}`,
    edgeDeviceId: camera.serverId ?? mockServers[0].id,
    cameraName: camera.name,
    rtspUrl: `rtsp://10.0.${i + 1}.10:554/stream1`,
    isActive: camera.status !== "offline",
    confidenceThreshold: Number(randomBetween(0.4, 0.7).toFixed(2)),
  }),
);

const LOG_LEVELS: SystemLogEntry["level"][] = [
  "info",
  "info",
  "info",
  "warning",
  "error",
];
const LOG_SOURCES = [
  "cloud-api",
  "sync-worker",
  "llm-worker",
  "alert-monitor",
] as const;
const LOG_MESSAGES = [
  "Sync batch processed successfully",
  "Redis cache warmed for farm dashboard",
  "RabbitMQ consumer reconnected",
  "Edge device heartbeat missed",
  "LLM labeling job completed",
  "Unhandled exception in PredictionService",
];

export const mockSystemLogs: SystemLogEntry[] = Array.from(
  { length: 25 },
  (_, i) => ({
    id: `log-${i + 1}`,
    level: pickOne(LOG_LEVELS),
    source: pickOne(LOG_SOURCES),
    message: pickOne(LOG_MESSAGES),
    createdAt: daysAgoIso(0, i),
  }),
);
