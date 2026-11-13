import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { CircleCheck } from "lucide-react";
import { Badge, Button, EmptyState, Panel, Skeleton } from "@raai/ui";
import type { HealthAlert } from "@raai/types";
import { QueryState } from "../../app/data/QueryState";
import { useAlerts } from "../../app/data/queries";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { useReasonText } from "../alerts/useReasonText";
import { CowAvatar, CowTag } from "../common/CowIdentity";
import { TimeValue } from "../common/TimeValue";
import { usePaths } from "../common/useCowPath";

function NeedsReviewSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-16 w-full" />
      ))}
    </div>
  );
}

function sortPending(alerts: HealthAlert[]): HealthAlert[] {
  return alerts.toSorted(
    (a, b) =>
      (a.level === "sick" ? 0 : 1) - (b.level === "sick" ? 0 : 1) ||
      b.detectedAt.localeCompare(a.detectedAt),
  );
}

/** The five most urgent pending cases (spec §7.4). Read-only roles see them without a Review button. */
export function NeedsReviewCard({ farmId }: { farmId: string }) {
  const { t } = useTranslation();
  const reasonText = useReasonText();
  const paths = usePaths();
  const caps = useCapabilities();
  const query = useAlerts(farmId, "pending_review");

  return (
    <Panel title={t("dashboard.needsReview")} className="h-full">
      <QueryState
        query={query}
        skeleton={<NeedsReviewSkeleton />}
        isEmpty={(alerts) => alerts.length === 0}
        empty={
          <EmptyState
            icon={CircleCheck}
            title={t("dashboard.noCasesTitle")}
            description={t("dashboard.noCasesBody")}
          />
        }
      >
        {(alerts) => {
          const pending = sortPending(alerts);
          return (
            <div className="flex flex-col gap-3">
              <ul className="flex flex-col divide-y divide-line">
                {pending.slice(0, 5).map((alert) => (
                  <li
                    key={alert.id}
                    className="flex items-center gap-3 py-3 first:pt-0"
                  >
                    <CowAvatar src={alert.snapshotUrl} className="size-14" />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <CowTag
                          tag={alert.tagId}
                          to={paths.cow(alert.animalId)}
                        />
                        <Badge
                          tone={alert.level === "sick" ? "danger" : "warn"}
                        >
                          {t(`status.${alert.level}`)}
                        </Badge>
                        <TimeValue
                          value={alert.detectedAt}
                          className="text-xs text-fg-muted"
                        />
                      </div>
                      <p className="mt-1 truncate text-sm text-fg-muted">
                        {alert.reasons[0] ? reasonText(alert.reasons[0]) : ""}
                      </p>
                    </div>
                    {caps.reviewAlerts && (
                      <Button asChild variant="secondary" size="sm">
                        <Link to={`${paths.alerts}?open=${alert.id}`}>
                          {t("dashboard.review")}
                        </Link>
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
              <Link
                to={`${paths.alerts}?status=pending_review`}
                className="self-start text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {t("dashboard.viewAllPending", { count: pending.length })}
              </Link>
            </div>
          );
        }}
      </QueryState>
    </Panel>
  );
}
