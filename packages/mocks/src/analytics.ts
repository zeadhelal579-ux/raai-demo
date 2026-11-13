import type {
  AnalyticsMetric,
  AnalyticsQuery,
  AnalyticsResult,
} from "@raai/types";
import { dateOffset, mockCows, weightAt } from "./herd";
import { createRng, hashString } from "./rng";

/**
 * Simulated Analytics answers (⚠ PROPOSED endpoint, spec §7.10). Average
 * weight is computed from the same cows the Dashboard counts, so the two never
 * disagree; the other metrics are seeded noise around plausible levels. The
 * same query always returns the same series.
 */

const UNIT: Record<AnalyticsMetric, AnalyticsResult["unit"]> = {
  avg_weight: "kg",
  avg_confidence: "percent",
  alerts_per_day: "count",
  anomaly_rate: "percent",
};

export const ANALYTICS_MAX_DAYS = 60;

function valueFor(
  metric: AnalyticsMetric,
  farmId: string | undefined,
  offset: number,
): number {
  if (metric === "avg_weight") {
    const cows = farmId ? mockCows.filter((c) => c.farmId === farmId) : mockCows;
    const total = cows.reduce((sum, cow) => sum + weightAt(cow, offset), 0);
    return cows.length ? total / cows.length : 0;
  }
  const noise = createRng(
    hashString(`${metric}|${farmId ?? "all"}|${offset}`),
  )();
  if (metric === "avg_confidence") return 88 + noise * 7;
  if (metric === "alerts_per_day") return Math.round(noise * 5);
  return 2 + noise * 4; // anomaly_rate
}

export function buildAnalytics(query: AnalyticsQuery): AnalyticsResult {
  const days = Math.min(ANALYTICS_MAX_DAYS, Math.max(2, Math.round(query.days)));
  const points = Array.from({ length: days }, (_, i) => {
    const offset = days - 1 - i;
    const raw = valueFor(query.metric, query.farmId, offset);
    return {
      date: dateOffset(offset),
      value: Number(raw.toFixed(UNIT[query.metric] === "count" ? 0 : 1)),
    };
  });
  const values = points.map((p) => p.value);
  const mean = values.reduce((a, b) => a + b, 0) / values.length;
  return {
    metric: query.metric,
    unit: UNIT[query.metric],
    points,
    summary: {
      min: Math.min(...values),
      max: Math.max(...values),
      mean: Number(mean.toFixed(1)),
    },
    simulated: true,
  };
}
