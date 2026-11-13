import { Suspense, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useQueries } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FlaskConical, GitCompare, X } from "lucide-react";
import {
  Button,
  DataTable,
  PageHeader,
  Panel,
  ScrollRegion,
  Skeleton,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { getExperimentDetail } from "@raai/api-client";
import type { Experiment, ExperimentDetail } from "@raai/types";
import { apiClient } from "../../../app/data/apiClient";
import { useExperiments } from "../../../app/data/queries";
import { qk } from "../../../app/data/queryKeys";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { useFormat } from "../../../features/common/useFormat";
import {
  BarDistributionChart,
  LineTrendChart,
} from "../../../features/common/lazyCharts";

/** The page asks for two runs; fewer or more keeps the Compare button off. */
const COMPARE_COUNT = 2;

function ComparisonPanel({
  pair,
  onClose,
}: {
  pair: [Experiment, Experiment];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const [a, b] = pair;
  const details = useQueries({
    queries: pair.map((exp) => ({
      queryKey: qk.experiment(exp.id),
      queryFn: () => getExperimentDetail(apiClient, exp.id),
    })),
  });
  const loaded = details.every((d) => d.data);

  // One row per epoch; a run that stopped earlier simply has no value later on.
  const rows: Array<Record<string, number>> = [];
  if (loaded) {
    const longest = Math.max(
      ...details.map((d) => (d.data as ExperimentDetail).lossCurve.length),
    );
    for (let i = 0; i < longest; i++) {
      const row: Record<string, number> = { epoch: i + 1 };
      details.forEach((d, k) => {
        const point = (d.data as ExperimentDetail).lossCurve[i];
        if (point) row[pair[k].id] = point.valLoss;
      });
      rows.push(row);
    }
  }

  const metricRows: Array<{
    key: string;
    label: string;
    a: string;
    b: string;
    delta?: string;
  }> = [
    {
      key: "mae",
      label: t("experiments.mae"),
      a: a.mae !== undefined ? f.weight(a.mae) : "—",
      b: b.mae !== undefined ? f.weight(b.mae) : "—",
      delta:
        a.mae !== undefined && b.mae !== undefined
          ? t("units.kg", {
              value: `${b.mae - a.mae > 0 ? "+" : "−"}${f.decimal(Math.abs(b.mae - a.mae))}`,
            })
          : undefined,
    },
    {
      key: "mape",
      label: t("experiments.mape"),
      a: a.mape !== undefined ? `${f.decimal(a.mape)}%` : "—",
      b: b.mape !== undefined ? `${f.decimal(b.mape)}%` : "—",
    },
    { key: "model", label: t("experiments.model"), a: a.modelType, b: b.modelType },
    {
      key: "dataset",
      label: t("experiments.dataset"),
      a: a.datasetName,
      b: b.datasetName,
    },
  ];

  return (
    <Panel
      title={t("experiments.comparisonTitle", { a: a.name, b: b.name })}
      actions={
        <Button variant="ghost" size="sm" onClick={onClose}>
          <X className="size-4" aria-hidden="true" />
          {t("experiments.closeComparison")}
        </Button>
      }
      aria-label={t("experiments.comparisonTitle", { a: a.name, b: b.name })}
      data-testid="comparison"
    >
      <div className="grid gap-6 lg:grid-cols-2">
        <ScrollRegion label={t("experiments.comparisonTable")}>
          <table className="w-full text-sm">
            <caption className="sr-only">
              {t("experiments.comparisonTable")}
            </caption>
            <thead>
              <tr className="text-xs uppercase tracking-wider text-fg-muted">
                <th scope="col" className="pb-2 pe-3 text-start font-semibold">
                  {t("experiments.metric")}
                </th>
                <th scope="col" className="pb-2 pe-3 text-start font-semibold">
                  {a.name}
                </th>
                <th scope="col" className="pb-2 pe-3 text-start font-semibold">
                  {b.name}
                </th>
              </tr>
            </thead>
            <tbody>
              {metricRows.map((row) => (
                <tr key={row.key} className="border-t border-line">
                  <th
                    scope="row"
                    className="py-2 pe-3 text-start font-medium text-fg-muted"
                  >
                    {row.label}
                  </th>
                  <td className="py-2 pe-3 font-mono tabular-nums">{row.a}</td>
                  <td className="py-2 pe-3 font-mono tabular-nums">
                    {row.b}
                    {row.delta && (
                      <span className="ms-2 text-xs text-fg-muted">
                        ({row.delta})
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollRegion>
        <Suspense fallback={<Skeleton className="h-60 w-full" />}>
          <BarDistributionChart
            data={pair.map((exp) => ({ label: exp.name, value: exp.mae ?? 0 }))}
            seriesName={t("experiments.maeSeries")}
            xLabel={t("experiments.name")}
            ariaLabel={t("experiments.maeChartLabel", { a: a.name, b: b.name })}
            formatValue={(v) => f.weight(v)}
            tone="info"
          />
        </Suspense>
      </div>
      <div className="mt-6">
        <h3 className="mb-3 text-lg font-semibold text-fg">
          {t("experiments.lossCompare")}
        </h3>
        {loaded ? (
          <Suspense fallback={<Skeleton className="h-60 w-full" />}>
            <LineTrendChart
              data={rows}
              xKey="epoch"
              xLabel={t("experiments.epoch")}
              series={[
                { key: a.id, name: t("experiments.valLossOf", { name: a.name }), tone: "info" },
                { key: b.id, name: t("experiments.valLossOf", { name: b.name }), tone: "primary" },
              ]}
              ariaLabel={t("experiments.lossChartLabel", { a: a.name, b: b.name })}
              formatValue={(v) => (Number.isFinite(v) ? f.decimal(v, 3) : "—")}
            />
          </Suspense>
        ) : (
          <Skeleton className="h-60 w-full" />
        )}
      </div>
    </Panel>
  );
}

export default function ExperimentsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const navigate = useNavigate();
  useDocumentTitle(t("nav.experiments"));
  const query = useExperiments();
  const [selected, setSelected] = useState<string[]>([]);
  const [comparing, setComparing] = useState<[string, string] | null>(null);

  const experiments = [...(query.data ?? [])].sort((x, y) =>
    y.createdAt.localeCompare(x.createdAt),
  );
  const byId = new Map(experiments.map((e) => [e.id, e]));
  const canCompare = selected.length === COMPARE_COUNT;
  const pair =
    comparing && byId.get(comparing[0]) && byId.get(comparing[1])
      ? ([byId.get(comparing[0])!, byId.get(comparing[1])!] as [
          Experiment,
          Experiment,
        ])
      : null;

  const toggle = (id: string) =>
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  const columns: DataTableColumn<Experiment>[] = [
    {
      key: "select",
      header: t("experiments.compare"),
      skeletonWidth: "w-6",
      render: (e) => (
        // The row opens the detail on click; ticking the box must not.
        <span
          className="flex min-h-11 items-center"
          onClick={(event) => event.stopPropagation()}
        >
          <input
            type="checkbox"
            className="size-5 accent-primary"
            checked={selected.includes(e.id)}
            onChange={() => toggle(e.id)}
            aria-label={t("experiments.selectRow", { name: e.name })}
          />
        </span>
      ),
    },
    {
      key: "name",
      header: t("experiments.name"),
      sortValue: (e) => e.name,
      render: (e) => <span className="font-mono font-medium">{e.name}</span>,
    },
    {
      key: "model",
      header: t("experiments.model"),
      sortValue: (e) => e.modelType,
      render: (e) => e.modelType,
    },
    {
      key: "dataset",
      header: t("experiments.dataset"),
      sortValue: (e) => e.datasetName,
      render: (e) => <span className="font-mono">{e.datasetName}</span>,
    },
    {
      key: "mae",
      header: t("experiments.mae"),
      numeric: true,
      sortValue: (e) => e.mae ?? Number.POSITIVE_INFINITY,
      render: (e) =>
        e.mae !== undefined ? (
          <span className="font-mono">{f.weight(e.mae)}</span>
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        ),
    },
    {
      key: "mape",
      header: t("experiments.mape"),
      numeric: true,
      sortValue: (e) => e.mape ?? Number.POSITIVE_INFINITY,
      render: (e) =>
        e.mape !== undefined ? (
          <span className="font-mono">{f.decimal(e.mape)}%</span>
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        ),
    },
    {
      key: "date",
      header: t("experiments.date"),
      sortValue: (e) => e.createdAt,
      render: (e) => (
        <time dateTime={e.createdAt} className="whitespace-nowrap">
          {f.date(e.createdAt)}
        </time>
      ),
    },
  ];

  const hintId = "compare-hint";

  return (
    <>
      <PageHeader
        title={t("nav.experiments")}
        description={t("experiments.description")}
        actions={
          <Button
            variant="primary"
            disabled={!canCompare}
            aria-describedby={hintId}
            onClick={() => canCompare && setComparing([selected[0], selected[1]])}
          >
            <GitCompare className="size-4" aria-hidden="true" />
            {t("experiments.compareSelected", { count: selected.length })}
          </Button>
        }
      />
      <div className="flex flex-col gap-4">
        <p id={hintId} className="text-sm text-fg-muted" role="status">
          {canCompare
            ? t("experiments.compareReady", {
                a: byId.get(selected[0])?.name ?? "",
                b: byId.get(selected[1])?.name ?? "",
              })
            : t("experiments.compareHint")}
        </p>
        {pair && (
          <ComparisonPanel pair={pair} onClose={() => setComparing(null)} />
        )}
        <DataTable
          caption={t("nav.experiments")}
          columns={columns}
          rows={experiments}
          getRowId={(e) => e.id}
          onRowClick={(e) => navigate(`/research/experiments/${e.id}`)}
          isLoading={query.isPending}
          error={
            query.isError && !query.data
              ? {
                  title: t("experiments.errorTitle"),
                  description: t("common.errorBody"),
                  technicalMessage:
                    query.error instanceof Error ? query.error.message : undefined,
                }
              : null
          }
          onRetry={() => query.refetch()}
          retryLabel={t("common.tryAgain")}
          emptyIcon={FlaskConical}
          emptyMessage={t("experiments.emptyTitle")}
          emptyDescription={t("experiments.emptyBody")}
          labels={{ actions: t("common.actions") }}
        />
      </div>
    </>
  );
}
