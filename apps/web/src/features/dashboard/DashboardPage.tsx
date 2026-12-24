import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { EmptyState, PageHeader, Skeleton } from "@raai/ui";
import { MapPin } from "lucide-react";
import { StatCard } from "@raai/ui";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { useDashboardStats, useAlerts } from "../../app/data/queries";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { DayPicker } from "./DayPicker";
import { localDateString } from "../common/dates";
import { DevicesCard } from "./DevicesCard";
import { HerdHealthCard } from "./HerdHealthCard";
import { NeedsReviewCard } from "./NeedsReviewCard";
import { VitalsCard } from "./VitalsCard";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

/**
 * Dashboard (Vet) and its read-only Farm twin (spec §7.4, §7.9): "is my herd
 * okay, and what needs me now?" Each card loads, fails and empties on its own,
 * so one failing endpoint never blanks the page.
 */
export default function DashboardPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const { farm, isLoading: farmLoading } = useActiveFarm();
  const farmId = farm?.id ?? "";
  const [date, setDate] = useState(localDateString);
  useDocumentTitle(t("dashboard.title"));

  const stats = useDashboardStats(farmId);
  const pending = useAlerts(farmId, "pending_review");

  if (!farmLoading && !farm) {
    return (
      <>
        <PageHeader title={t("dashboard.title")} />
        <EmptyState
          icon={MapPin}
          title={t("dashboard.noFarm")}
          description={t("dashboard.noFarmBody")}
        />
      </>
    );
  }

  const pendingCount = stats.data?.activeAlerts ?? pending.data?.length;
  const anySick = pending.data?.some((a) => a.level === "sick") ?? false;
  const statsError = stats.isError && stats.data === undefined;

  return (
    <>
      <PageHeader
        title={t("dashboard.title")}
        description={
          farm ? (
            t("dashboard.description", { farm: farm.name })
          ) : (
            <Skeleton className="h-5 w-56" />
          )
        }
        badge={<ReadOnlyBadge />}
        actions={<DayPicker date={date} onChange={setDate} />}
      />

      <div className="flex flex-col gap-4 md:gap-6">
        <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 sm:grid-cols-3">
          <StatCard
            label={t("dashboard.totalCowsLabel")}
            value={stats.data ? f.number(stats.data.totalAnimals) : undefined}
            isLoading={stats.isPending}
            missingLabel={t("common.noData")}
            footer={statsError ? t("common.errorTitle") : t("dashboard.inHerd")}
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
              statsError
                ? t("common.errorTitle")
                : stats.data && stats.data.avgWeightKg === undefined
                  ? t("dashboard.noMeasurements")
                  : stats.data?.measuredAnimals !== undefined &&
                      stats.data.measuredAnimals < stats.data.totalAnimals
                    ? t("dashboard.measuredBasis", {
                        count: stats.data.measuredAnimals,
                      })
                    : t("dashboard.herdAverage")
            }
          />
          <StatCard
            asChild
            label={t("dashboard.activeAlertsLabel")}
            value={
              pendingCount !== undefined ? f.number(pendingCount) : undefined
            }
            tone={
              pendingCount === undefined
                ? "neutral"
                : pendingCount === 0
                  ? "ok"
                  : anySick
                    ? "danger"
                    : "warn"
            }
            isLoading={stats.isPending && pending.isPending}
            missingLabel={t("common.noData")}
            footer={
              pendingCount === undefined
                ? statsError && pending.isError
                  ? t("common.errorTitle")
                  : t("dashboard.unassessedAlerts")
                : pendingCount === 0
                  ? t("dashboard.allClear")
                  : t("dashboard.waitingReview")
            }
          >
            <Link to={`${paths.alerts}?status=pending_review`} />
          </StatCard>
        </div>

        <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 md:gap-6 xl:grid-cols-12">
          <div className="xl:col-span-7">
            <HerdHealthCard farmId={farmId} date={date} />
          </div>
          <div className="xl:col-span-5">
            <VitalsCard farmId={farmId} date={date} />
          </div>
          <div className="xl:col-span-7">
            <NeedsReviewCard farmId={farmId} />
          </div>
          <div className="xl:col-span-5">
            <DevicesCard farmId={farmId} />
          </div>
        </div>
      </div>
    </>
  );
}
