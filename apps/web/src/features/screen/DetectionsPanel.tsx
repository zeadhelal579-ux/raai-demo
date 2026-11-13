import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Eye } from "lucide-react";
import { Badge, Button, EmptyState, Panel } from "@raai/ui";
import type { Detection } from "@raai/types";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { CowTag } from "../common/CowIdentity";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";

/** One card per detection in the current frame: identity, posture, activity, weight (or why not) and the readouts (spec §7.8). */
export function DetectionsPanel({
  detections,
  onCorrect,
}: {
  detections: Detection[];
  onCorrect: (detection: Detection) => void;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const caps = useCapabilities();

  return (
    <Panel
      title={t("screen.detections", { count: detections.length })}
      padded={detections.length === 0}
    >
      {detections.length === 0 ? (
        <EmptyState
          icon={Eye}
          title={t("screen.noDetectionsTitle")}
          description={t("screen.noDetectionsBody")}
        />
      ) : (
        <ul className="flex flex-col divide-y divide-line" aria-live="polite">
          {detections.map((d) => (
            <li key={d.trackId} className="flex flex-col gap-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                {d.tagId && d.animalId ? (
                  <CowTag
                    tag={d.tagId}
                    to={paths.cow(d.animalId)}
                    className="text-base"
                  />
                ) : (
                  <span className="font-mono text-base font-medium text-fg">
                    {t("screen.untracked", { id: d.trackId })}
                  </span>
                )}
                <Badge tone="ok">
                  {t(`activity.${d.posture.toLowerCase()}`)}
                </Badge>
                {d.activity && (
                  <Badge tone="info">{t(`activity.${d.activity}`)}</Badge>
                )}
              </div>

              {d.weightKg !== undefined ? (
                <p className="font-mono text-2xl font-semibold tabular-nums text-fg">
                  {f.weight(d.weightKg)}
                </p>
              ) : (
                <Badge tone="neutral" className="self-start">
                  {d.weightRejectedReason
                    ? t(`screen.noWeight.${d.weightRejectedReason}`)
                    : t("screen.noWeight.unknown")}
                </Badge>
              )}

              <dl className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm">
                {d.depthM !== undefined && (
                  <>
                    <dt className="text-fg-muted">{t("screen.depth")}</dt>
                    <dd className="text-end font-mono tabular-nums">
                      {d.depthM.toFixed(2)} {t("units.meters")}
                    </dd>
                  </>
                )}
                {d.distanceM !== undefined && (
                  <>
                    <dt className="text-fg-muted">
                      {t("screen.distanceLabel")}
                    </dt>
                    <dd className="text-end font-mono tabular-nums">
                      {d.distanceM.toFixed(2)} {t("units.meters")}
                    </dd>
                  </>
                )}
                <dt className="text-fg-muted">{t("screen.poseConfidence")}</dt>
                <dd className="text-end font-mono tabular-nums">
                  {(d.poseConfidence * 100).toFixed(1)}%
                </dd>
                {d.segConfidence !== undefined && (
                  <>
                    <dt className="text-fg-muted">
                      {t("screen.segConfidence")}
                    </dt>
                    <dd className="text-end font-mono tabular-nums">
                      {Math.round(d.segConfidence * 100)}%
                    </dd>
                  </>
                )}
              </dl>

              <div className="flex flex-wrap gap-2">
                {d.animalId && (
                  <Button asChild variant="secondary" size="sm">
                    <Link to={paths.cow(d.animalId)}>
                      {t("common.openCowProfile")}
                    </Link>
                  </Button>
                )}
                {caps.correctDetections && (
                  <Button
                    variant="accent"
                    size="sm"
                    onClick={() => onCorrect(d)}
                  >
                    {t("screen.correct.button")}
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}
