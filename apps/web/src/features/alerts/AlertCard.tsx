import { memo } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Badge, Button, cn } from "@raai/ui";
import type { HealthAlert } from "@raai/types";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { CowAvatar, CowTag } from "../common/CowIdentity";
import { TimeValue } from "../common/TimeValue";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { DecisionSummary } from "./DecisionSummary";
import { REASON_ICON } from "./reasonIcons";
import { useReasonText } from "./useReasonText";

/**
 * One alert: level bar, snapshot, every reason with its measured value and
 * reference, and the one next action (spec §7.6.2). The cow is its tag, never
 * its id (D-053).
 */
function AlertCardBase({
  alert,
  onReview,
}: {
  alert: HealthAlert;
  onReview: (id: string) => void;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const caps = useCapabilities();
  const reasonText = useReasonText();
  const sick = alert.level === "sick";

  return (
    <article
      className={cn(
        "flex flex-col gap-3 rounded-card border border-line border-s-4 bg-surface p-4 [content-visibility:auto] [contain-intrinsic-size:auto_220px]",
        sick ? "border-s-danger" : "border-s-warning",
      )}
    >
      <div className="flex gap-4">
        <CowAvatar
          src={alert.snapshotUrl}
          className="hidden h-20 w-32 sm:block"
        />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <CowTag
              tag={alert.tagId}
              to={paths.cow(alert.animalId)}
              className="text-base"
            />
            <Badge tone={sick ? "danger" : "warn"} dot>
              {t(`status.${alert.level}`)}
            </Badge>
            <TimeValue
              value={alert.detectedAt}
              className="ms-auto text-xs text-fg-muted"
            />
          </div>
          <ul className="mt-2 flex flex-col gap-1.5">
            {alert.reasons.map((reason, i) => {
              const Icon = REASON_ICON[reason.code];
              return (
                <li key={i} className="flex items-start gap-2 text-sm text-fg">
                  <Icon
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      sick ? "text-danger" : "text-warning",
                    )}
                    aria-hidden="true"
                  />
                  <span>{reasonText(reason)}</span>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-xs text-fg-muted">
            {alert.cameraName &&
              t("alerts.cameraConfidence", {
                camera: alert.cameraName,
                confidence:
                  alert.confidence !== undefined
                    ? f.percent(alert.confidence)
                    : "—",
              })}
          </p>
        </div>
      </div>

      {alert.status !== "pending_review" && <DecisionSummary alert={alert} />}

      <div className="flex flex-wrap items-center gap-3">
        {alert.status === "pending_review" && caps.reviewAlerts && (
          <Button variant="primary" onClick={() => onReview(alert.id)}>
            {t("alerts.reviewCase")}
          </Button>
        )}
        {alert.status === "pending_review" && !caps.reviewAlerts && (
          <Button variant="secondary" onClick={() => onReview(alert.id)}>
            {t("alerts.viewEvidence")}
          </Button>
        )}
        {alert.reportId && (
          <Button asChild variant="ghost">
            <Link to={paths.report(alert.reportId)}>
              {t("dashboard.viewReport")}
            </Link>
          </Button>
        )}
        <Link
          to={paths.cow(alert.animalId)}
          className="ms-auto text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("common.openCowProfile")}
        </Link>
      </div>
    </article>
  );
}

export const AlertCard = memo(AlertCardBase);
