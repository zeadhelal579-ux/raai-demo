/**
 * The only source of React Query keys in the app (spec §4.4). No component
 * builds an inline key array — every query and every invalidation goes
 * through one of these, so a cache write and its invalidation can never
 * drift apart.
 */
export const qk = {
  me: () => ["me"] as const,

  farms: () => ["farms"] as const,

  animals: (farmId: string, filters?: Record<string, unknown>) =>
    ["animals", farmId, filters ?? {}] as const,
  animal: (id: string) => ["animals", "detail", id] as const,
  growth: (id: string, days: number) =>
    ["animals", id, "growth", days] as const,
  activity: (id: string, days: number) =>
    ["animals", id, "activity", days] as const,
  timeline: (id: string) => ["animals", id, "timeline"] as const,

  dashboardStats: (farmId: string) =>
    ["farms", farmId, "dashboard-stats"] as const,
  healthSummary: (farmId: string, date: string) =>
    ["farms", farmId, "health-summary", date] as const,
  dailyVitals: (farmId: string, date: string) =>
    ["farms", farmId, "daily-vitals", date] as const,
  vitals: (farmId: string, params?: Record<string, unknown>) =>
    ["farms", farmId, "vitals", params ?? {}] as const,

  alerts: (farmId: string, status?: string) =>
    ["alerts", farmId, status ?? "all"] as const,
  alert: (id: string) => ["alerts", "detail", id] as const,

  cameras: (farmId: string) => ["cameras", farmId] as const,
  servers: (farmId: string) => ["servers", farmId] as const,
  clips: (cameraId: string, range?: Record<string, unknown>) =>
    ["cameras", cameraId, "clips", range ?? {}] as const,
  overlay: (clipId: string) => ["clips", clipId, "overlay"] as const,
  liveSource: (cameraId: string) =>
    ["cameras", cameraId, "live-source"] as const,

  reports: (farmId: string, params?: Record<string, unknown>) =>
    ["reports", farmId, params ?? {}] as const,
  report: (id: string) => ["reports", "detail", id] as const,

  audit: (params?: Record<string, unknown>) => ["audit", params ?? {}] as const,

  // Research workspace.
  experiments: (params?: Record<string, unknown>) =>
    ["experiments", params ?? {}] as const,
  experiment: (id: string) => ["experiments", "detail", id] as const,
  datasets: () => ["datasets"] as const,
  analytics: (params: Record<string, unknown>) =>
    ["analytics", params] as const,
  models: () => ["models"] as const,
  labelingQueue: (params?: Record<string, unknown>) =>
    ["labeling-queue", params ?? {}] as const,

  // Admin workspace.
  users: () => ["users"] as const,
  userFarmAccess: (userId: string) => ["users", userId, "farm-access"] as const,
  edgeDevices: () => ["edge-devices"] as const,
  cameraConfigs: () => ["camera-configs"] as const,
  systemLogs: (params?: Record<string, unknown>) =>
    ["system-logs", params ?? {}] as const,
} as const;
