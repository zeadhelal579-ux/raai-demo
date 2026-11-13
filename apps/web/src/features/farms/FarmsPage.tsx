import { Suspense, lazy, useMemo } from "react";
import { Link } from "react-router-dom";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { MapPin } from "lucide-react";
import { Card, EmptyState, PageHeader, Skeleton } from "@raai/ui";
import { getCameras, getFarms, getHealthSummary } from "@raai/api-client";
import type { Farm, HealthSummary } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { QueryState } from "../../app/data/QueryState";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { useFormat } from "../common/useFormat";
import { localDateString } from "../common/dates";

const FarmsMap = lazy(() =>
  import("@raai/ui/map").then((m) => ({ default: m.FarmsMap })),
);

function HealthBar({ summary }: { summary: HealthSummary }) {
  const total = Math.max(1, summary.total);
  return (
    <span
      className="flex h-1.5 w-full overflow-hidden rounded-full bg-raised"
      role="presentation"
    >
      <span
        className="h-full bg-primary"
        style={{ width: `${(summary.healthy / total) * 100}%` }}
      />
      <span
        className="h-full bg-warning"
        style={{ width: `${(summary.suspected / total) * 100}%` }}
      />
      <span
        className="h-full bg-danger"
        style={{ width: `${(summary.sick / total) * 100}%` }}
      />
    </span>
  );
}

function FarmsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 [&>*]:min-w-0 gap-4 lg:grid-cols-2"
      aria-hidden="true"
    >
      <div className="flex flex-col gap-4">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-36 w-full rounded-card" />
        ))}
      </div>
      <Skeleton className="h-[360px] w-full rounded-card" />
    </div>
  );
}

/** Farms you can access, as cards with a herd-health bar, beside a dark map (spec §7.5). */
export default function FarmsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { setFarm } = useActiveFarm();
  useDocumentTitle(t("farms.title"));
  const today = localDateString();

  const farmsQuery = useQuery({
    queryKey: qk.farms(),
    queryFn: () => getFarms(apiClient),
  });
  const farms = useMemo(() => farmsQuery.data ?? [], [farmsQuery.data]);

  const summaries = useQueries({
    queries: farms.map((farm) => ({
      queryKey: qk.healthSummary(farm.id, today),
      queryFn: () => getHealthSummary(apiClient, farm.id, today),
    })),
  });
  const cameras = useQueries({
    queries: farms.map((farm) => ({
      queryKey: qk.cameras(farm.id),
      queryFn: () => getCameras(apiClient, { farmId: farm.id }),
    })),
  });

  const points = farms.flatMap((farm, i) => {
    if (farm.latitude === undefined || farm.longitude === undefined) return [];
    const s = summaries[i]?.data;
    return [
      {
        farm,
        latitude: farm.latitude,
        longitude: farm.longitude,
        healthSummary: s
          ? t("farms.healthSummary", {
              healthy: f.number(s.healthy),
              suspected: f.number(s.suspected),
              sick: f.number(s.sick),
            })
          : undefined,
        tone: s
          ? s.sick > 0
            ? ("danger" as const)
            : s.suspected > 0
              ? ("warning" as const)
              : ("primary" as const)
          : undefined,
      },
    ];
  });

  return (
    <>
      <PageHeader
        title={t("farms.title")}
        description={t("farms.description")}
      />
      <QueryState
        query={farmsQuery}
        skeleton={<FarmsSkeleton />}
        isEmpty={(list: Farm[]) => list.length === 0}
        empty={
          <EmptyState
            icon={MapPin}
            title={t("farms.noFarmsTitle")}
            description={t("farms.noFarmsBody")}
          />
        }
      >
        {() => (
          <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 md:gap-6 lg:grid-cols-2">
            <ul className="flex flex-col gap-4">
              {farms.map((farm, i) => {
                const summary = summaries[i]?.data;
                const cams = cameras[i]?.data;
                const online =
                  cams?.filter((c) => c.status === "online").length ?? 0;
                return (
                  <li key={farm.id}>
                    <Link
                      to={farm.id}
                      onClick={() => setFarm(farm.id)}
                      className="block rounded-card focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <Card className="flex flex-col gap-4 p-5 transition-colors duration-150 ease-standard hover:bg-raised">
                        <div>
                          <h2 className="text-lg font-semibold text-fg">
                            {farm.name}
                          </h2>
                          <p className="text-sm text-fg-muted">
                            {farm.location ?? t("common.noData")}
                          </p>
                        </div>
                        {summary ? (
                          <HealthBar summary={summary} />
                        ) : (
                          <Skeleton className="h-1.5 w-full" />
                        )}
                        <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-fg-muted">
                          <span>
                            {t("farms.cowCount", {
                              n: summary ? f.number(summary.total) : "—",
                            })}
                          </span>
                          <span>
                            {t("farms.camerasOnline", {
                              online: cams ? f.number(online) : "—",
                              total: cams ? f.number(cams.length) : "—",
                            })}
                          </span>
                          {summary && summary.suspected + summary.sick > 0 && (
                            <span className="text-warning">
                              {t("dashboard.needReview", {
                                count: summary.suspected + summary.sick,
                              })}
                            </span>
                          )}
                        </div>
                      </Card>
                    </Link>
                  </li>
                );
              })}
            </ul>
            {points.length > 0 ? (
              <Card
                className="overflow-hidden"
                role="region"
                aria-label={t("farms.mapLabel")}
              >
                <Suspense fallback={<Skeleton className="h-[360px] w-full" />}>
                  <FarmsMap points={points} />
                </Suspense>
              </Card>
            ) : (
              <EmptyState
                icon={MapPin}
                title={t("farms.noLocationsTitle")}
                description={t("farms.noLocationsBody")}
              />
            )}
          </div>
        )}
      </QueryState>
    </>
  );
}
