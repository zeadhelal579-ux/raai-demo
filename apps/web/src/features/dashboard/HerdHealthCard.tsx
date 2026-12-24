import { Suspense } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { Badge, Panel, Skeleton } from "@raai/ui";
import type { CowHealthStatus } from "@raai/types";
import { QueryState } from "../../app/data/QueryState";
import { useHealthSummary } from "../../app/data/queries";
import { DonutChart } from "../common/lazyCharts";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";

type LevelEntry = {
  key: CowHealthStatus;
  tone: "primary" | "warning" | "danger" | "muted";
  dot: string;
};

const CLINICAL_LEVELS: LevelEntry[] = [
  { key: "healthy", tone: "primary", dot: "bg-primary" },
  { key: "suspected", tone: "warning", dot: "bg-warning" },
  { key: "sick", tone: "danger", dot: "bg-danger" },
];

const UNKNOWN_LEVEL: LevelEntry = {
  key: "unknown",
  tone: "muted",
  dot: "bg-fg-subtle",
};

function HerdHealthSkeleton() {
  return (
    <div
      className="flex flex-col items-center gap-6 sm:flex-row"
      aria-hidden="true"
    >
      <Skeleton className="size-44 rounded-full" />
      <div className="flex w-full flex-1 flex-col gap-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </div>
  );
}

/** Herd health: donut + legend rows that link to the Cows list filtered by that level (spec §7.4). */
export function HerdHealthCard({
  farmId,
  date,
}: {
  farmId: string;
  date: string;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const query = useHealthSummary(farmId, date);

  return (
    <Panel title={t("dashboard.herdHealth")} className="h-full">
      <QueryState query={query} skeleton={<HerdHealthSkeleton />}>
        {(summary) => {
          const unknown = summary.unknown ?? 0;
          const needReview = summary.suspected + summary.sick;
          const levels =
            unknown > 0
              ? [...CLINICAL_LEVELS, UNKNOWN_LEVEL]
              : CLINICAL_LEVELS;
          const countOf = (key: CowHealthStatus) =>
            key === "unknown" ? unknown : summary[key];
          const slices = levels.map((l) => ({
            name: t(`status.${l.key}`),
            value: countOf(l.key),
            tone: l.tone,
          }));
          const ariaLabel =
            unknown > 0
              ? t("dashboard.herdHealthAriaWithUnknown", {
                  healthy: f.number(summary.healthy),
                  suspected: f.number(summary.suspected),
                  sick: f.number(summary.sick),
                  unknown: f.number(unknown),
                  total: f.number(summary.total),
                })
              : t("dashboard.herdHealthAria", {
                  healthy: f.number(summary.healthy),
                  suspected: f.number(summary.suspected),
                  sick: f.number(summary.sick),
                  total: f.number(summary.total),
                });
          return (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col items-center gap-6 sm:flex-row">
                <div className="w-44 shrink-0">
                  <Suspense
                    fallback={<Skeleton className="size-44 rounded-full" />}
                  >
                    <DonutChart
                      data={slices}
                      height={176}
                      hideLegend
                      ariaLabel={ariaLabel}
                      valueLabel={t("dashboard.cowsUnit")}
                      nameLabel={t("dashboard.herdHealth")}
                      centerValue={f.number(summary.total)}
                      centerLabel={t("dashboard.cowsUnit")}
                    />
                  </Suspense>
                </div>
                <ul className="flex w-full flex-1 flex-col">
                  {levels.map((l) => {
                    const count = countOf(l.key);
                    return (
                      <li key={l.key}>
                        <Link
                          to={`${paths.cows}?status=${l.key}`}
                          className="flex h-11 items-center gap-3 rounded-control px-2 text-sm transition-colors duration-150 ease-standard hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          <span
                            className={`size-2.5 shrink-0 rounded-full ${l.dot}`}
                            aria-hidden="true"
                          />
                          <span className="flex-1 text-fg">
                            {t(`status.${l.key}`)}
                          </span>
                          <span className="font-mono tabular-nums text-fg">
                            {f.number(count)}
                          </span>
                          <span className="w-12 text-end tabular-nums text-fg-muted">
                            {f.percent(summary.total ? count / summary.total : 0)}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              </div>
              {needReview > 0 ? (
                <Link
                  to={`${paths.alerts}?status=pending_review`}
                  className="self-start rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <Badge
                    tone="warn"
                    icon={
                      <TriangleAlert className="size-3.5" aria-hidden="true" />
                    }
                  >
                    {t("dashboard.needReview", { count: needReview })}
                  </Badge>
                </Link>
              ) : summary.total === 0 ? (
                <Badge tone="neutral" className="self-start">
                  {t("dashboard.noCowsInHerd")}
                </Badge>
              ) : unknown > 0 ? (
                <Badge tone="neutral" className="self-start">
                  {unknown === summary.total
                    ? t("dashboard.allUnassessed")
                    : t("dashboard.partiallyUnassessed", { count: unknown })}
                </Badge>
              ) : (
                <Badge
                  tone="ok"
                  icon={<CircleCheck className="size-3.5" aria-hidden="true" />}
                  className="self-start"
                >
                  {t("dashboard.allHealthy")}
                </Badge>
              )}
            </div>
          );
        }}
      </QueryState>
    </Panel>
  );
}
