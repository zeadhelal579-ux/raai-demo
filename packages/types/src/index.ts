/**
 * @raai/types — single source of truth for the shape of Cloud API data
 * across all three web apps (Vet Dashboard, Research Portal, Admin Panel).
 *
 * These mirror the PostgreSQL schema in doc 01 §6 field-for-field.
 * See architecture doc §6 for the full rationale and open questions.
 *
 * ⚠ NEEDS CONFIRMATION — JSON casing convention (architecture doc §16 item 1).
 * Doc 02's sync payload examples use snake_case (`estimated_weight_kg`), while
 * Mahmoud's example controller output uses camelCase (`cowId`, `healthStatus`).
 * ASP.NET Core's default System.Text.Json policy is camelCase, so every type
 * below ASSUMES camelCase — but this must be confirmed with Ahmed/Mahmoud
 * before this package is treated as final, since it affects every field name
 * in this file.
 */

// ⚠ NEEDS CONFIRMATION — architecture doc §16 item 2: doc 01's RBAC matrix and
// Postgres schema both say 'FARMER', but doc 09's security summary table says
// `farm_operator`. This package assumes the doc 01 / Postgres spelling until
// Mahmoud confirms the canonical enum value.
export type Role = "ADMIN" | "VET" | "RESEARCHER" | "FARMER";

export interface User {
  id: string;
  email: string;
  role: Role;
  fullName?: string;
  createdAt: string;
  lastLogin?: string;
  /** ⚠ PROPOSED (P7): an inactive user keeps their history but cannot sign in. Missing means active. */
  isActive?: boolean;
}

export interface Farm {
  id: string;
  name: string;
  location?: string;
  contactInfo?: string;
  createdAt: string;
  // Added for the UI overhaul's Farms map (spec Appendix B, §7.5).
  latitude?: number;
  longitude?: number;
}

/**
 * The four top-level sections of the single merged app (spec §4.2's route
 * table: /vet, /farm, /research, /admin). Referenced by `uiStore` but never
 * formally defined in the spec text itself — defined here since every
 * workspace-aware hook and store needs one canonical name for it.
 */
export type WorkspaceId = "vet" | "farm" | "research" | "admin";

export type AccessLevel = "read" | "write" | "admin";

export interface UserFarmAccess {
  userId: string;
  farmId: string;
  accessLevel?: AccessLevel;
}

export type HardwareTier = "Tier1" | "Tier2" | "Tier3";
export type DeviceStatus = "online" | "offline" | "degraded";

export interface EdgeDevice {
  id: string;
  farmId: string;
  name: string;
  hardwareTier?: HardwareTier;
  lastSeen?: string;
  status: DeviceStatus;
}

export interface Animal {
  id: string;
  farmId: string;
  tagId?: string;
  species?: string;
  breed?: string;
  birthDate?: string;
}

export type Posture = "STANDING" | "LYING" | "WALKING" | "UNKNOWN";
export type PredictionSource = "edge" | "cloud";

export interface PoseKeypoint {
  x: number;
  y: number;
  score: number;
}

export interface DepthStats {
  mean: number;
  median: number;
}

export interface RawMetrics {
  poseKeypoints?: PoseKeypoint[];
  segArea?: number;
  depthStats?: DepthStats;
}

export interface Prediction {
  id: string;
  edgeDeviceId: string;
  animalId?: string;
  capturedAt: string;
  confidence: number;
  estimatedWeightKg: number;
  posture: Posture;
  behaviorLabel?: string;
  anomalyScore?: number;
  /** Resolved from `image_s3_key` via GET /predictions/{id}/image — see architecture doc §5 */
  imageUrl?: string;
  rawMetrics?: RawMetrics;
  source: PredictionSource;
}

export interface VetAssessment {
  id: string;
  predictionId: string;
  vetUserId: string;
  diagnosis?: string;
  treatmentPlan?: string;
  isLlmAssisted: boolean;
  createdAt: string;
}

export type Severity = "None" | "Low" | "Medium" | "High";

/**
 * ⚠ NEEDS CONFIRMATION — architecture doc §16 item 8. This shape is normalized
 * from THREE slightly different LLM output schemas across docs 02 §4.2–4.3,
 * 03 §6, and 07 §4. Treat as provisional until Farouq confirms one canonical
 * shape — do not build UI that assumes this is final.
 */
export interface HealthObservation {
  /** e.g. "Lameness", "Lesion", "Healthy" */
  type: string;
  severity: Severity;
  confidence: number;
  recommendation?: string;
}

export type LabelingTaskStatus = "pending" | "approved" | "rejected";

export interface LlmSuggestions {
  weight?: number;
  posture?: string;
  bodyConditionScore?: number;
  diseaseLabel?: string;
}

/** A box in source-image pixels, top-left origin. */
export interface LabelingBox {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface LabelingTask {
  id: string;
  imageUrl: string;
  qualityScore: number;
  isSideView: boolean;
  isSingleAnimal: boolean;
  occlusion: number;
  llmSuggestions: Partial<LlmSuggestions>;
  status: LabelingTaskStatus;
  /** ⚠ PROPOSED (P7): the model's box for the animal, shown as the editable default. */
  suggestedBox?: LabelingBox;
  /** ⚠ PROPOSED (P7): where the frame came from, so the labeler has context. */
  cameraName?: string;
  capturedAt?: string;
}

/** ⚠ PROPOSED (P7): what a labeler submits when approving a task (spec §7.10). */
export interface LabelingSubmission {
  boundingBox: LabelingBox;
  weightKg?: number;
  posture: "STANDING" | "LYING" | "WALKING" | "UNKNOWN";
  bodyConditionScore?: number;
  diseaseLabel?: string;
}

export interface AuditLogEntry {
  id: string;
  userId: string;
  action: string;
  targetEntity: string;
  targetId: string;
  oldValues?: Record<string, unknown>;
  newValues?: Record<string, unknown>;
  ipAddress: string;
  createdAt: string;
  /** ⚠ PROPOSED (P4): resolved server-side so the Audit trail never shows a bare id (spec §7.7). */
  userName?: string;
  /** ⚠ PROPOSED (P4): human label of the target, e.g. a cow tag or a camera name. */
  targetLabel?: string;
}

// ---------------------------------------------------------------------------
// Research Portal types
// ⚠ NEEDS CONFIRMATION — architecture doc §16 item 6: Model Registry,
// Experiments, and Analytics have NO backend routes yet in doc 01's route
// tree. These shapes are inferred from doc 08 §4's wireframes only — expect
// them to change once Ahmed/Farouq define the actual endpoints.
// ---------------------------------------------------------------------------

export interface Experiment {
  id: string;
  name: string;
  modelType: string;
  datasetName: string;
  mae?: number;
  mape?: number;
  createdAt: string;
}

export interface ExperimentDetail extends Experiment {
  hyperparameters: Record<string, unknown>;
  lossCurve: Array<{ epoch: number; trainLoss: number; valLoss: number }>;
  confusionMatrix?: number[][];
  /** ⚠ PROPOSED (P7): names for the confusion-matrix rows and columns, in order. */
  classLabels?: string[];
}

export interface Dataset {
  id: string;
  name: string;
  totalImages: number;
  labeledImages: number;
  pendingImages: number;
  createdAt: string;
}

export type ModelStage = "development" | "staging" | "production";

export interface ModelVersion {
  id: string;
  modelName: string;
  version: string;
  stage: ModelStage;
  benchmarkMae?: number;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Admin Panel types (proposed — architecture doc §4, needs sign-off;
// architecture doc §16 item 5: no formal spec or endpoint coverage beyond
// device registration exists yet)
// ---------------------------------------------------------------------------

/** ⚠ PROPOSED (P7): the metrics the Analytics query builder can chart. */
export type AnalyticsMetric =
  | "avg_weight"
  | "avg_confidence"
  | "alerts_per_day"
  | "anomaly_rate";

export interface AnalyticsQuery {
  metric: AnalyticsMetric;
  /** Omitted means every farm. */
  farmId?: string;
  days: number;
}

export interface AnalyticsResult {
  metric: AnalyticsMetric;
  unit: "kg" | "percent" | "count";
  points: Array<{ date: string; value: number }>;
  summary: { min: number; max: number; mean: number };
  /** True only from the mock; real results never set it. */
  simulated?: boolean;
}

export interface CameraConfigEntry {
  id: string;
  edgeDeviceId: string;
  cameraName: string;
  rtspUrl: string;
  isActive: boolean;
  confidenceThreshold?: number;
}

export interface SystemLogEntry {
  id: string;
  level: "info" | "warning" | "error";
  source: string;
  message: string;
  createdAt: string;
}

export interface RolePermission {
  role: Role;
  /** RESEARCHER gets "limited" dashboard access per doc 01 §8 — not a plain boolean. */
  viewDashboard: boolean | "limited";
  manageDevices: boolean | "limited";
  viewHealth: boolean | "anonymized";
  addVetNotes: boolean;
  runReports: boolean | "read";
  exportData: boolean | "limited";
}

// ---------------------------------------------------------------------------
// Real-time notification payloads
// ⚠ NEEDS CONFIRMATION — architecture doc §16 item 7 / §7: inferred from the
// master diagram only, not specified in any team doc's text.
// ---------------------------------------------------------------------------

export type NotificationEventType =
  "prediction.created" | "alert.raised" | "model.promoted" | "device.offline";

export interface NotificationEvent<TPayload = unknown> {
  type: NotificationEventType;
  payload: TPayload;
  occurredAt: string;
}

// ---------------------------------------------------------------------------
// Common API envelope types
// ---------------------------------------------------------------------------

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export interface ApiError {
  status: number;
  message: string;
  code?: string;
}

// ============================================================================
// ADDITIONS for the UI overhaul. Append everything below to the end of the
// existing packages/types/src/index.ts. Do not duplicate an identifier that
// already exists above (Role, User, Farm, EdgeDevice, Animal, Posture,
// Prediction, VetAssessment, Severity, HealthObservation, LabelingTask,
// AuditLogEntry, Experiment*, Dataset, ModelVersion, CameraConfigEntry,
// SystemLogEntry, RolePermission, NotificationEvent*, PaginatedResponse,
// ApiError all stay as they are).
// ⚠ PROPOSED — every type in this section is a frontend proposal for
// endpoints that do not exist on the backend yet (Section 4.7 of the spec).
// ============================================================================

// --- Cows -------------------------------------------------------------------

export type Sex = "female" | "male";
export type HealthStatus = "healthy" | "suspected" | "sick";
/** A measurement alone does not establish an animal's clinical health. */
export type CowHealthStatus = HealthStatus | "unknown";

/** Replaces the bare `Animal` shape wherever the UI needs more than an id. */
export interface Cow extends Animal {
  bodyNumber?: string;
  name?: string;
  sex?: Sex;
  color?: string;
  photoUrl?: string;
  penName?: string;
  currentWeightKg?: number;
  weightChange7dPct?: number;
  healthStatus: CowHealthStatus;
  lastSeenAt?: string;
  lastSeenCameraId?: string;
  /** ⚠ PROPOSED (P4): today's minutes per activity, for the Cows list's stacked "Today" bar (spec §7.6.3). */
  todayMinutes?: Partial<Record<ActivityKey, number>>;
}

export interface GrowthCurvePoint {
  date: string;
  weightKg: number;
}

// --- Daily vitals -------------------------------------------------------------

export type ActivityKey =
  "eating" | "drinking" | "standing" | "walking" | "lying" | "sleeping";
export type ActivityStatus = "low" | "normal" | "high";

export interface ActivityReading {
  key: ActivityKey;
  minutes: number;
  status: ActivityStatus;
  referenceMinMinutes: number;
  referenceMaxMinutes: number;
}

export interface DailyActivity {
  animalId: string;
  date: string;
  activities: ActivityReading[];
}

export interface VitalsRow {
  id: string;
  animalId: string;
  tagId: string;
  date: string;
  weightKg?: number;
  weightStatus?: "low" | "high";
  weightChangePct?: number;
  activities: ActivityReading[];
  healthStatus: HealthStatus;
  confidence: number;
}

export interface HealthSummary {
  farmId: string;
  date: string;
  total: number;
  healthy: number;
  suspected: number;
  sick: number;
  /** Animals without a clinical health assessment yet. */
  unknown?: number;
}

export interface FarmVitalsDeviation {
  animalId: string;
  tagId: string;
  direction: "low" | "high";
  alertId?: string;
  /** ⚠ PROPOSED (P4): the report written for that alert, so the Dashboard can link "View report". */
  reportId?: string;
}

export interface FarmVitalsRow {
  key: ActivityKey;
  normalCount: number;
  totalCount: number;
  deviations: FarmVitalsDeviation[];
}

export interface FarmDailyVitals {
  farmId: string;
  date: string;
  rows: FarmVitalsRow[];
}

// --- Health alerts (vet-confirmation queue) ----------------------------------

export type AlertLevel = "suspected" | "sick";
export type AlertStatus =
  "pending_review" | "confirmed" | "rejected" | "follow_up";

/** See the spec's Appendix A for the full code list, parameters and the
 *  English/Arabic message template each code renders through i18n. */
export type AlertReasonCode =
  | "weight_drop"
  | "weight_rise"
  | "not_eating"
  | "not_drinking"
  | "low_sleep"
  | "lameness_suspected"
  | "bloat_suspected"
  | "eye_infection_suspected"
  | "poor_body_condition";

export interface AlertReason {
  code: AlertReasonCode;
  params: Record<string, number | string>;
}

export interface HealthAlertDecision {
  diagnosis?: string;
  treatmentPlan?: string;
  followUpAt?: string;
  note?: string;
  decidedBy: string;
  decidedAt: string;
}

export interface HealthAlert {
  id: string;
  farmId: string;
  animalId: string;
  tagId: string;
  level: AlertLevel;
  status: AlertStatus;
  reasons: AlertReason[];
  snapshotUrl?: string;
  cameraId?: string;
  cameraName?: string;
  confidence?: number;
  detectedAt: string;
  decision?: HealthAlertDecision;
  /** ⚠ PROPOSED (P4): the report generated for this alert (spec §7.6.2 "View report"). */
  reportId?: string;
}

export interface HealthAlertDetail extends HealthAlert {
  weightHistory: GrowthCurvePoint[];
  recentActivity: DailyActivity[];
}

/**
 * `reopen` is the inverse of the three decisions: it puts an alert back to
 * `pending_review`. ⚠ PROPOSED (P4) — the "Undo" in the decision toast calls
 * it (spec §6.11).
 */
export type AlertDecisionAction =
  "confirm" | "reject" | "follow_up" | "reopen";

export interface HealthAlertDecisionRequest {
  decision: AlertDecisionAction;
  diagnosis?: string;
  treatmentPlan?: string;
  followUpAt?: string;
  note?: string;
}

// --- Cow timeline and notes ---------------------------------------------------

export type CowTimelineEventKind =
  "alert" | "assessment" | "note" | "weighing" | "device";

export interface CowTimelineEvent {
  id: string;
  animalId: string;
  kind: CowTimelineEventKind;
  occurredAt: string;
  title: string;
  description?: string;
  reportId?: string;
  authorName?: string;
}

// --- Devices: cameras and servers ---------------------------------------------

export type CameraStatus = "online" | "degraded" | "offline";

export interface CameraInfo {
  id: string;
  farmId: string;
  name: string;
  serverId?: string;
  status: CameraStatus;
  issue?: string;
  issueSince?: string;
  lastFrameAt?: string;
  resolutionWidth?: number;
  resolutionHeight?: number;
  fps?: number;
  posterUrl?: string;
}

export interface ServerInfo {
  id: string;
  farmId: string;
  name: string;
  hardwareTier?: HardwareTier;
  status: DeviceStatus;
  cpuPct?: number;
  ramPct?: number;
  gpuPct?: number;
  temperatureC?: number;
  diskUsedGb?: number;
  diskTotalGb?: number;
  syncLagMinutes?: number;
  version?: string;
  lastSeen?: string;
  telemetryCapturedAt?: string;
  simulated?: boolean;
}

// --- Screen: recorded clips, live sources, per-frame overlay -----------------

export interface RecordedClip {
  id: string;
  cameraId: string;
  farmId: string;
  startedAt: string;
  durationSec: number;
  videoUrl: string;
  posterUrl: string;
  width: number;
  height: number;
  fps: number;
  frameCount: number;
}

export type LiveUnavailableReason = "not_on_farm_network" | "camera_offline";

export interface LiveSource {
  cameraId: string;
  available: boolean;
  url?: string;
  reason?: LiveUnavailableReason;
  /** ⚠ PROPOSED (P4), mock only: the clip whose overlay is replayed over the simulated live loop. */
  overlayClipId?: string;
  /** True only from the mock: the "live" picture is a looping recording. */
  simulated?: boolean;
}

export type KeypointName =
  | "wither"
  | "f_girth_top"
  | "r_girth_top"
  | "height_top"
  | "pinbone"
  | "shoulder"
  | "f_girth_bot"
  | "r_girth_bot"
  | "height_bot";

export interface Keypoint {
  name: KeypointName;
  x: number;
  y: number;
  score: number;
}

export type WeightRejectedReason =
  "not_standing" | "not_side_view" | "occluded" | "low_confidence";

export interface Detection {
  frame: number;
  t: number;
  trackId: string;
  animalId?: string;
  tagId?: string;
  /** [x, y, w, h] in source video pixels. */
  bbox: [number, number, number, number];
  maskPolygon?: Array<[number, number]>;
  keypoints: Keypoint[];
  posture: Posture;
  activity?: ActivityKey;
  weightKg?: number;
  weightRejectedReason?: WeightRejectedReason;
  depthM?: number;
  distanceM?: number;
  poseConfidence: number;
  segConfidence?: number;
}

export interface ClipOverlay {
  clipId: string;
  fps: number;
  frameCount: number;
  detections: Detection[];
  /** True only from the mock; a real overlay never sets this. */
  simulated?: boolean;
}

export interface DetectionCorrectionRequest {
  trackId: string;
  clipId: string;
  frame: number;
  posture: Posture;
  activity: ActivityKey;
}

// --- Reports -------------------------------------------------------------------

export type ReportKind =
  | "health_alert"
  | "daily_summary"
  | "weekly_summary"
  | "cow_health"
  | "device_issue";
export type ReportLevel = "info" | "warning" | "critical";

export interface ReportListItem {
  id: string;
  farmId: string;
  kind: ReportKind;
  level: ReportLevel;
  title: string;
  animalId?: string;
  tagId?: string;
  createdAt: string;
  createdBy: string;
  saved: boolean;
  /** ⚠ PROPOSED (P4): values (`tag`, `date`, `camera`) the UI fills into a localized title; `title` stays the English fallback. */
  params?: Record<string, string>;
}

export interface ReportCowDetails {
  tagId: string;
  bodyNumber?: string;
  breed?: string;
  color?: string;
  sex?: Sex;
  birthDate?: string;
  weightKg?: number;
  penName?: string;
}

export interface ReportTimelineEntry {
  at: string;
  label: string;
  detail?: string;
}

export interface CowReport extends ReportListItem {
  /** Written in Arabic — see the spec's Section 7.7 and reference screenshot S14. */
  summaryAr: string;
  cow?: ReportCowDetails;
  findings: AlertReason[];
  vitals?: ActivityReading[];
  timeline: ReportTimelineEntry[];
  assessment?: HealthAlertDecision;
  attachments: string[];
  modelVersion?: string;
}

// --- Profile and capabilities --------------------------------------------------

export type Language = "en" | "ar";

export interface ProfileFarmAccess {
  farmId: string;
  farmName: string;
  accessLevel: AccessLevel;
}

export interface Profile {
  id: string;
  email: string;
  fullName?: string;
  role: Role;
  language: Language;
  farms: ProfileFarmAccess[];
  lastLogin?: string;
}

export interface Capabilities {
  reviewAlerts: boolean;
  addVetNotes: boolean;
  generateReports: boolean;
  viewReports: boolean | "read";
  correctDetections: boolean;
  viewAuditTrail: boolean;
  manageDevices: boolean | "view";
  exportData: boolean | "limited";
}
