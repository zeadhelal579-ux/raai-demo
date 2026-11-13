import { Suspense } from "react";
import { Link, useParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { isAxiosError } from "axios";
import { FlaskConical } from "lucide-react";
import {
  Button,
  EmptyState,
  PageHeader,
  Panel,
  ScrollRegion,
  Skeleton,
  StatCard,
} from "@raai/ui";
import type { ExperimentDetail } from "@raai/types";
import { QueryState } from "../../../app/data/QueryState";
import { PageFallback } from "../../../app/routes/PageFallback";
import { useExperiment } from "../../../app/data/queries";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { useCrumbProps } from "../../../features/common/crumbs";
import { useFormat } from "../../../features/common/useFormat";
import { LineTrendChart } from "../../../features/common/lazyCharts";

/** `learningRate` → `Learning rate`: parameter names are shown as the team writes them, spaced out. */
function humanizeKey(key: string): string {
  const spaced = key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .replace(/\b(pca|lr|mae|mape)\b/g, (m) => m.toUpperCase());
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function formatParam(value: unknown): string {
  if (typeof value === "number") return String(value);
  if (typeof value === "string" || typeof value === "boolean") return String(value);
  return JSON.stringify(value);
}

/**
 * How the cell is tinted: the share of its row, as a percentage of the primary
 * token. Capped at 50% so the light text on top stays at 4.5:1 or better.
 */
function cellTint(value: number, rowTotal: number): string {
  const share = rowTotal > 0 ? value / rowTotal : 0;
  return `color-mix(in srgb, var(--color-primary) ${Math.round(share * 50)}%, transparent)`;
}

function ConfusionMatrix({ detail }: { detail: ExperimentDetail }) {
  const { t } = useTranslation();
  const f = useFormat();
  const matrix = detail.confusionMatrix;
  if (!matrix?.length) return null;
  const labels =
    detail.classLabels ?? matrix.map((_, i) => t("experiments.classN", { n: i + 1 }));
  return (
    <ScrollRegion label={t("experiments.confusionMatrix")}>
      <table className="w-full min-w-[420px] border-collapse text-sm">
        <caption className="mb-2 text-start text-sm text-fg-muted">
          {t("experiments.confusionCaption")}
        </caption>
        <thead>
          <tr>
            <td className="p-2" />
            <th
              scope="colgroup"
              colSpan={labels.length}
              className="p-2 text-center text-xs font-semibold uppercase tracking-wider text-fg-muted"
            >
              {t("experiments.predicted")}
            </th>
          </tr>
          <tr>
            <th
              scope="col"
              className="p-2 text-start text-xs font-semibold uppercase tracking-wider text-fg-muted"
            >
              {t("experiments.actual")}
            </th>
            {labels.map((label) => (
              <th
                key={label}
                scope="col"
                className="p-2 text-center font-mono text-xs font-medium text-fg-muted"
              >
                {label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {matrix.map((row, i) => {
            const total = row.reduce((a, b) => a + b, 0);
            return (
              <tr key={labels[i]}>
                <th
                  scope="row"
                  className="p-2 text-start font-mono text-xs font-medium text-fg-muted"
                >
                  {labels[i]}
                </th>
                {row.map((value, j) => (
                  <td
                    key={labels[j]}
                    className="border border-line p-3 text-center font-mono text-base font-semibold tabular-nums text-fg"
                    style={{ backgroundColor: cellTint(value, total) }}
                  >
                    {f.number(value)}
                  </td>
                ))}
              </tr>
            );
          })}
        </tbody>
      </table>
    </ScrollRegion>
  );
}

function Detail({ detail }: { detail: ExperimentDetail }) {
  const { t } = useTranslation();
  const f = useFormat();
  const params = Object.entries(detail.hyperparameters);
  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 [&>*]:min-w-0">
        <StatCard
          label={t("experiments.mae")}
          value={detail.mae !== undefined ? f.decimal(detail.mae) : undefined}
          unit={detail.mae !== undefined ? t("units.kgShort") : undefined}
          missingLabel={t("common.noData")}
          footer={t("experiments.maeFooter")}
        />
        <StatCard
          label={t("experiments.mape")}
          value={detail.mape !== undefined ? f.decimal(detail.mape) : undefined}
          unit={detail.mape !== undefined ? "%" : undefined}
          missingLabel={t("common.noData")}
          footer={t("experiments.mapeFooter")}
        />
        <StatCard
          label={t("experiments.epochs")}
          value={f.number(detail.lossCurve.length)}
          footer={t("experiments.epochsFooter")}
        />
      </div>

      <div className="grid gap-4 md:gap-6 lg:grid-cols-5">
        <Panel
          title={t("experiments.lossCurve")}
          className="lg:col-span-3"
        >
          <Suspense fallback={<Skeleton className="h-60 w-full" />}>
            <LineTrendChart
              data={detail.lossCurve.map((p) => ({ ...p }))}
              xKey="epoch"
              xLabel={t("experiments.epoch")}
              series={[
                { key: "trainLoss", name: t("experiments.trainLoss"), tone: "info" },
                { key: "valLoss", name: t("experiments.valLoss"), tone: "primary" },
              ]}
              ariaLabel={t("experiments.lossChartOne", { name: detail.name })}
              formatValue={(v) => f.decimal(v, 3)}
              height={280}
            />
          </Suspense>
        </Panel>
        <Panel title={t("experiments.hyperparameters")} className="lg:col-span-2">
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 text-sm">
            {params.map(([key, value]) => (
              <div key={key} className="contents">
                <dt className="text-fg-muted">{humanizeKey(key)}</dt>
                <dd className="text-end font-mono text-fg">{formatParam(value)}</dd>
              </div>
            ))}
          </dl>
        </Panel>
      </div>

      {detail.confusionMatrix && (
        <Panel title={t("experiments.confusionMatrix")}>
          <ConfusionMatrix detail={detail} />
        </Panel>
      )}
    </div>
  );
}

export default function ExperimentDetailPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const crumbs = useCrumbProps();
  const { experimentId } = useParams();
  const query = useExperiment(experimentId);
  useDocumentTitle(query.data?.name ?? t("nav.experiments"));

  const notFound =
    query.isError && isAxiosError(query.error) && query.error.response?.status === 404;

  if (notFound) {
    return (
      <>
        <PageHeader
          title={t("experiments.notFoundTitle")}
          breadcrumbs={[
            { label: t("nav.experiments"), href: "/research/experiments" },
            { label: t("experiments.notFoundTitle") },
          ]}
          {...crumbs}
        />
        <EmptyState
          icon={FlaskConical}
          title={t("experiments.notFoundTitle")}
          description={t("experiments.notFoundBody")}
          action={
            <Button asChild variant="secondary">
              <Link to="/research/experiments">{t("experiments.backToList")}</Link>
            </Button>
          }
        />
      </>
    );
  }

  const name = query.data?.name ?? "…";
  return (
    <>
      <PageHeader
        title={name}
        description={
          query.data
            ? t("experiments.detailDescription", {
                model: query.data.modelType,
                dataset: query.data.datasetName,
                date: f.date(query.data.createdAt),
              })
            : undefined
        }
        breadcrumbs={[
          { label: t("nav.experiments"), href: "/research/experiments" },
          { label: name },
        ]}
        {...crumbs}
      />
      <QueryState
        query={query}
        skeleton={<PageFallback />}
        errorTitle={t("experiments.detailErrorTitle")}
      >
        {(detail) => <Detail detail={detail} />}
      </QueryState>
    </>
  );
}
