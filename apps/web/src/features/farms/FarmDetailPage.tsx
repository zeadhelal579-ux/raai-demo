import { Suspense, useEffect, useMemo } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { MapPin } from "lucide-react";
import {
  Button,
  DataTable,
  EmptyState,
  PageHeader,
  Panel,
  Skeleton,
  StatCard,
} from "@raai/ui";
import { getCows, getFarms } from "@raai/api-client";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { QueryState } from "../../app/data/QueryState";
import {
  useCameras,
  useDashboardStats,
  useServers,
} from "../../app/data/queries";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { StatusChip } from "../common/StatusChip";
import { TimeValue } from "../common/TimeValue";
import { BarDistributionChart } from "../common/lazyCharts";
import { useCrumbProps } from "../common/crumbs";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { HerdHealthCard } from "../dashboard/HerdHealthCard";
import { localDateString } from "../common/dates";

const BIN_KG = 50;

/** Weight histogram in 50 kg bins, computed from the farm's cows (honestly titled, D-101). */
function weightBins(weights: number[]) {
  if (weights.length === 0) return [];
  const min = Math.floor(Math.min(...weights) / BIN_KG) * BIN_KG;
  const max = Math.floor(Math.max(...weights) / BIN_KG) * BIN_KG;
  const counts = new Map<number, number>();
  for (const w of weights) {
    const bin = Math.floor(w / BIN_KG) * BIN_KG;
    counts.set(bin, (counts.get(bin) ?? 0) + 1);
  }
  const bins = [];
  for (let start = min; start <= max; start += BIN_KG) {
    bins.push({
      label: `${start}–${start + BIN_KG}`,
      value: counts.get(start) ?? 0,
    });
  }
  return bins;
}

export default function FarmDetailPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const crumbs = useCrumbProps();
  const { farmId = "" } = useParams();
  const { farm: activeFarm, setFarm } = useActiveFarm();
  const today = localDateString();

  // Everything farm-scoped in the app follows the farm being viewed.
  useEffect(() => {
    if (farmId && activeFarm && activeFarm.id !== farmId) setFarm(farmId);
  }, [farmId, activeFarm, setFarm]);

  const farmsQuery = useQuery({
    queryKey: qk.farms(),
    queryFn: () => getFarms(apiClient),
  });
  const farm = farmsQuery.data?.find((x) => x.id === farmId);
  useDocumentTitle(farm?.name ?? t("farms.title"));

  const stats = useDashboardStats(farmId);
  const cameras = useCameras(farmId);
  const servers = useServers(farmId);
  const cows = useQuery({
    queryKey: qk.animals(farmId, { all: true }),
    queryFn: () => getCows(apiClient, { farmId, pageSize: 200 }),
    enabled: Boolean(farmId),
  });
  const bins = useMemo(
    () =>
      weightBins(
        (cows.data?.items ?? []).flatMap((c) =>
          c.currentWeightKg ? [c.currentWeightKg] : [],
        ),
      ),
    [cows.data],
  );

  if (farmsQuery.isSuccess && !farm) {
    return (
      <>
        <PageHeader title={t("farms.title")} />
        <EmptyState
          icon={MapPin}
          title={t("farmDetail.notFoundTitle")}
          description={t("farmDetail.notFoundBody")}
          action={
            <Button asChild variant="secondary">
              <Link to={`${paths.base}/farms`}>{t("farms.title")}</Link>
            </Button>
          }
        />
      </>
    );
  }

  const camerasOnline = cameras.data?.filter(
    (c) => c.status === "online",
  ).length;
  const tableLabels = {
    name: t("farmDetail.name"),
    status: t("farmDetail.status"),
    lastSeen: t("farmDetail.lastSeen"),
  };

  return (
    <>
      <PageHeader
        title={farm?.name ?? t("farmDetail.farmFallback")}
        description={farm?.location}
        breadcrumbs={[
          { label: t("farms.title"), href: `${paths.base}/farms` },
          { label: farm?.name ?? "…" },
        ]}
        {...crumbs}
        actions={
          <Button asChild variant="secondary">
            <Link to={paths.reports}>{t("farmDetail.viewReports")}</Link>
          </Button>
        }
      />
      <div className="flex flex-col gap-4 md:gap-6">
        <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("farmDetail.cowsLabel")}
            value={stats.data ? f.number(stats.data.totalAnimals) : undefined}
            isLoading={stats.isPending}
            missingLabel={t("common.noData")}
          />
          <StatCard
            label={t("dashboard.avgWeightLabel")}
            value={
              stats.data?.avgWeightKg !== undefined
                ? f.weight(stats.data.avgWeightKg)
                : undefined
            }
            isLoading={stats.isPending}
            missingLabel={t("common.noData")}
            footer={
              stats.data && stats.data.avgWeightKg === undefined
                ? t("dashboard.noMeasurements")
                : stats.data?.measuredAnimals !== undefined &&
                    stats.data.measuredAnimals < stats.data.totalAnimals
                  ? t("dashboard.measuredBasis", {
                      count: stats.data.measuredAnimals,
                    })
                  : undefined
            }
          />
          <StatCard
            label={t("dashboard.activeAlertsLabel")}
            value={
              stats.data?.activeAlerts !== undefined
                ? f.number(stats.data.activeAlerts)
                : undefined
            }
            tone={
              stats.data?.activeAlerts === undefined
                ? "neutral"
                : stats.data.activeAlerts > 0
                  ? "warn"
                  : "ok"
            }
            isLoading={stats.isPending}
            missingLabel={t("common.noData")}
            footer={
              stats.data && stats.data.activeAlerts === undefined
                ? t("dashboard.unassessedAlerts")
                : undefined
            }
          />
          <StatCard
            label={t("farmDetail.camerasOnline")}
            value={
              cameras.data
                ? `${f.number(camerasOnline ?? 0)}/${f.number(cameras.data.length)}`
                : undefined
            }
            tone={
              cameras.data && camerasOnline !== cameras.data.length
                ? "danger"
                : "neutral"
            }
            isLoading={cameras.isPending}
            missingLabel={t("common.noData")}
          />
        </div>

        <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 md:gap-6 lg:grid-cols-2">
          <HerdHealthCard farmId={farmId} date={today} />
          <Panel title={t("farmDetail.weightDistribution")}>
            <QueryState
              query={cows}
              skeleton={<Skeleton className="h-60 w-full" />}
              isEmpty={() => bins.length === 0}
              empty={
                <p className="text-sm text-fg-muted">{t("common.noData")}</p>
              }
            >
              {(list) => (
                <Suspense fallback={<Skeleton className="h-60 w-full" />}>
                  <BarDistributionChart
                    data={bins}
                    seriesName={t("farmDetail.cowsSeries")}
                    xLabel={t("farmDetail.weightBins")}
                    ariaLabel={t("farmDetail.weightDistributionAria", {
                      count: list.total,
                    })}
                    formatValue={(n) => f.number(n)}
                  />
                </Suspense>
              )}
            </QueryState>
          </Panel>
        </div>

        <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 md:gap-6 lg:grid-cols-2">
          <Panel title={t("farmDetail.servers")} padded={false}>
            <DataTable
              caption={t("farmDetail.servers")}
              getRowId={(s) => s.id}
              rows={servers.data ?? []}
              isLoading={servers.isPending}
              error={
                servers.isError
                  ? {
                      title: t("common.errorTitle"),
                      description: t("common.errorBody"),
                    }
                  : null
              }
              onRetry={() => servers.refetch()}
              retryLabel={t("common.tryAgain")}
              emptyMessage={t("devices.noServers")}
              columns={[
                {
                  key: "name",
                  header: tableLabels.name,
                  render: (s) => (
                    <span className="font-mono text-sm">{s.name}</span>
                  ),
                },
                {
                  key: "status",
                  header: tableLabels.status,
                  render: (s) => <StatusChip status={s.status} />,
                },
                {
                  key: "seen",
                  header: tableLabels.lastSeen,
                  render: (s) => (
                    <TimeValue value={s.lastSeen} className="text-fg-muted" />
                  ),
                },
              ]}
            />
          </Panel>
          <Panel title={t("farmDetail.cameras")} padded={false}>
            <DataTable
              caption={t("farmDetail.cameras")}
              getRowId={(c) => c.id}
              rows={cameras.data ?? []}
              isLoading={cameras.isPending}
              error={
                cameras.isError
                  ? {
                      title: t("common.errorTitle"),
                      description: t("common.errorBody"),
                    }
                  : null
              }
              onRetry={() => cameras.refetch()}
              retryLabel={t("common.tryAgain")}
              emptyMessage={t("devices.noCameras")}
              columns={[
                {
                  key: "name",
                  header: tableLabels.name,
                  render: (c) => c.name,
                },
                {
                  key: "status",
                  header: tableLabels.status,
                  render: (c) => <StatusChip status={c.status} />,
                },
                {
                  key: "seen",
                  header: tableLabels.lastSeen,
                  render: (c) => (
                    <TimeValue
                      value={c.lastFrameAt}
                      className="text-fg-muted"
                    />
                  ),
                },
              ]}
            />
          </Panel>
        </div>
      </div>
    </>
  );
}
