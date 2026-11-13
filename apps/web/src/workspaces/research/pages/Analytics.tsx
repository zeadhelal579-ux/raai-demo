import { Suspense, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ChartLine, Play } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  EmptyState,
  Field,
  PageHeader,
  Panel,
  SegmentedControl,
  Select,
  Skeleton,
  StatCard,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { runAnalyticsQuery } from "@raai/api-client";
import type { AnalyticsMetric, AnalyticsQuery, AnalyticsResult } from "@raai/types";
import { QueryState } from "../../../app/data/QueryState";
import { apiClient } from "../../../app/data/apiClient";
import { qk } from "../../../app/data/queryKeys";
import { useActiveFarm } from "../../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { useFormat } from "../../../features/common/useFormat";
import { LineTrendChart } from "../../../features/common/lazyCharts";

const METRICS: AnalyticsMetric[] = [
  "avg_weight",
  "avg_confidence",
  "alerts_per_day",
  "anomaly_rate",
];
const RANGES = ["7", "14", "30", "60"] as const;
const DEFAULT_QUERY: AnalyticsQuery = { metric: "avg_weight", days: 14 };

type Point = AnalyticsResult["points"][number];

/**
 * Room above and below the line so a steady metric (the herd's average weight
 * moves by a kilogram or two) reads as steady instead of as a cliff, and a
 * count never dips below zero.
 */
function paddedDomain(result: AnalyticsResult): [number, number] {
  const { min, max, mean } = result.summary;
  const pad = Math.max((max - min) * 0.2, Math.abs(mean) * 0.03, 1);
  return [
    result.unit === "count" ? 0 : Math.floor(min - pad),
    Math.ceil(max + pad),
  ];
}

export default function AnalyticsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  useDocumentTitle(t("nav.analytics"));
  const { farms } = useActiveFarm();
  // What the form shows, and what was last asked for. Editing the form changes
  // only the first; "Run query" makes the second catch up.
  const [draft, setDraft] = useState<AnalyticsQuery>(DEFAULT_QUERY);
  const [submitted, setSubmitted] = useState<AnalyticsQuery>(DEFAULT_QUERY);

  const query = useQuery({
    queryKey: qk.analytics({ ...submitted }),
    queryFn: () => runAnalyticsQuery(apiClient, submitted),
    placeholderData: keepPreviousData,
    retry: false,
  });

  const run = () => {
    if (JSON.stringify(draft) === JSON.stringify(submitted)) void query.refetch();
    else setSubmitted(draft);
  };

  const farmName = (id?: string) =>
    id ? (farms.find((x) => x.id === id)?.name ?? id) : t("analytics.allFarms");

  const show = (result: AnalyticsResult, value: number) =>
    result.unit === "kg"
      ? f.weight(value)
      : result.unit === "percent"
        ? `${f.decimal(value)}%`
        : f.number(value);

  const columns = (result: AnalyticsResult): DataTableColumn<Point>[] => [
    {
      key: "date",
      header: t("analytics.date"),
      sortValue: (p) => p.date,
      render: (p) => (
        <time dateTime={p.date}>{f.date(`${p.date}T12:00:00`)}</time>
      ),
    },
    {
      key: "value",
      header: t(`analytics.metrics.${result.metric}`),
      numeric: true,
      sortValue: (p) => p.value,
      render: (p) => <span className="font-mono">{show(result, p.value)}</span>,
    },
  ];

  return (
    <>
      <PageHeader
        title={t("nav.analytics")}
        description={t("analytics.description")}
      />
      <div className="flex flex-col gap-4 md:gap-6">
        <Panel title={t("analytics.query")}>
          <form
            className="flex flex-wrap items-end gap-4"
            onSubmit={(event) => {
              event.preventDefault();
              run();
            }}
          >
            <div className="w-full sm:w-60">
              <Field label={t("analytics.metric")}>
                <Select
                  value={draft.metric}
                  onChange={(e) =>
                    setDraft({ ...draft, metric: e.target.value as AnalyticsMetric })
                  }
                >
                  {METRICS.map((m) => (
                    <option key={m} value={m}>
                      {t(`analytics.metrics.${m}`)}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="w-full sm:w-60">
              <Field label={t("analytics.farm")}>
                <Select
                  value={draft.farmId ?? ""}
                  onChange={(e) =>
                    setDraft({ ...draft, farmId: e.target.value || undefined })
                  }
                >
                  <option value="">{t("analytics.allFarms")}</option>
                  {farms.map((farm) => (
                    <option key={farm.id} value={farm.id}>
                      {farm.name}
                    </option>
                  ))}
                </Select>
              </Field>
            </div>
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-fg">{t("analytics.range")}</span>
              <SegmentedControl
                aria-label={t("analytics.range")}
                value={String(draft.days) as (typeof RANGES)[number]}
                onChange={(v) => setDraft({ ...draft, days: Number(v) })}
                options={RANGES.map((d) => ({
                  value: d,
                  label: t("analytics.days", { count: Number(d) }),
                }))}
              />
            </div>
            <Button type="submit" variant="primary" loading={query.isFetching}>
              <Play className="size-4" aria-hidden="true" />
              {t("analytics.runQuery")}
            </Button>
          </form>
        </Panel>

        <QueryState
          query={query}
          skeleton={<Skeleton className="h-96 w-full" />}
          errorTitle={t("analytics.errorTitle")}
          isEmpty={(r) => r.points.length === 0}
          empty={
            <EmptyState
              icon={ChartLine}
              title={t("analytics.emptyTitle")}
              description={t("analytics.emptyBody")}
            />
          }
        >
          {(result) => (
            <div className="flex flex-col gap-4 md:gap-6">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 [&>*]:min-w-0">
                <StatCard
                  label={t("analytics.summaryMin")}
                  value={show(result, result.summary.min)}
                />
                <StatCard
                  label={t("analytics.summaryMax")}
                  value={show(result, result.summary.max)}
                />
                <StatCard
                  label={t("analytics.summaryMean")}
                  value={show(result, result.summary.mean)}
                  tone="ok"
                />
              </div>
              <Panel
                title={t("analytics.resultTitle", {
                  metric: t(`analytics.metrics.${result.metric}`),
                  farm: farmName(submitted.farmId),
                  days: submitted.days,
                })}
                actions={
                  result.simulated ? (
                    <Badge tone="warn">{t("analytics.simulated")}</Badge>
                  ) : undefined
                }
              >
                <Suspense fallback={<Skeleton className="h-72 w-full" />}>
                  <LineTrendChart
                    data={result.points}
                    xKey="date"
                    xLabel={t("analytics.date")}
                    series={[
                      {
                        key: "value",
                        name: t(`analytics.metrics.${result.metric}`),
                        tone: "primary",
                      },
                    ]}
                    ariaLabel={t("analytics.chartLabel", {
                      metric: t(`analytics.metrics.${result.metric}`),
                      farm: farmName(submitted.farmId),
                    })}
                    formatX={(d) => f.date(`${d}T12:00:00`)}
                    formatValue={(v) => show(result, v)}
                    yDomain={paddedDomain(result)}
                    height={300}
                  />
                </Suspense>
              </Panel>
              <DataTable
                caption={t("analytics.tableCaption")}
                columns={columns(result)}
                rows={[...result.points].reverse()}
                getRowId={(p) => p.date}
              />
            </div>
          )}
        </QueryState>
      </div>
    </>
  );
}
