import { Suspense, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  Button,
  ConfirmDialog,
  Dialog,
  DrawerContent,
  ErrorState,
  Field,
  Input,
  Skeleton,
  Textarea,
} from "@raai/ui";
import { getHealthAlert } from "@raai/api-client";
import type { HealthAlert, HealthAlertDetail } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { ActivityBar, ActivityLegend } from "../common/ActivityBar";
import { AuthImage } from "../common/AuthImage";
import { formatHoursMinutes } from "../common/activity";
import { TimeValue } from "../common/TimeValue";
import { LineTrendChart } from "../common/lazyCharts";
import { useFormat } from "../common/useFormat";
import { DecisionSummary } from "./DecisionSummary";
import { REASON_ICON } from "./reasonIcons";
import { useDecideAlert } from "./useDecideAlert";
import { useReasonText } from "./useReasonText";

interface FormValues {
  diagnosis: string;
  treatmentPlan: string;
  followUpAt: string;
  note: string;
}

const DIAGNOSES = [
  "lameness",
  "bloat",
  "eyeInfection",
  "skinLesion",
  "mastitis",
  "digestive",
  "other",
] as const;

function Evidence({ alert }: { alert: HealthAlert }) {
  const { t } = useTranslation();
  const f = useFormat();
  const reasonText = useReasonText();
  return (
    <section aria-labelledby="rd-evidence" className="flex flex-col gap-3">
      <h3
        id="rd-evidence"
        className="text-xs font-semibold uppercase tracking-wider text-fg-muted"
      >
        {t("alerts.evidence")}
      </h3>
      {alert.snapshotUrl && (
        <AuthImage
          src={alert.snapshotUrl}
          alt=""
          className="aspect-video w-full rounded-control border border-line bg-sunken object-cover"
        />
      )}
      <ul className="flex flex-col gap-2">
        {alert.reasons.map((reason, i) => {
          const Icon = REASON_ICON[reason.code];
          return (
            <li key={i} className="flex items-start gap-2 text-sm text-fg">
              <Icon
                className="mt-0.5 size-4 shrink-0 text-warning"
                aria-hidden="true"
              />
              {reasonText(reason)}
            </li>
          );
        })}
      </ul>
      <p className="text-xs text-fg-muted">
        {alert.cameraName && `${alert.cameraName} · `}
        {alert.confidence !== undefined &&
          `${t("vitals.confidence")} ${f.percent(alert.confidence)} · `}
        <TimeValue value={alert.detectedAt} />
      </p>
    </section>
  );
}

function Context({ detail }: { detail: HealthAlertDetail }) {
  const { t } = useTranslation();
  const f = useFormat();
  return (
    <section aria-labelledby="rd-context" className="flex flex-col gap-4">
      <h3
        id="rd-context"
        className="text-xs font-semibold uppercase tracking-wider text-fg-muted"
      >
        {t("alerts.context")}
      </h3>
      <div>
        <p className="mb-1 text-sm text-fg-muted">{t("alerts.weightLast14")}</p>
        <Suspense fallback={<Skeleton className="h-40 w-full" />}>
          <LineTrendChart
            data={detail.weightHistory.map((p) => ({
              date: p.date,
              weightKg: p.weightKg,
            }))}
            xKey="date"
            series={[
              { key: "weightKg", name: t("vitals.weight"), tone: "info" },
            ]}
            ariaLabel={t("alerts.weightLast14")}
            formatX={(d) => f.date(d)}
            formatValue={(n) => f.weight(n)}
            height={160}
          />
        </Suspense>
      </div>
      <div>
        <p className="mb-2 text-sm text-fg-muted">
          {t("alerts.activityLast3")}
        </p>
        {detail.recentActivity.length === 0 ? (
          <p className="text-sm text-fg-muted">{t("common.noData")}</p>
        ) : (
          <>
            <ul className="flex flex-col gap-2">
              {detail.recentActivity.map((day) => (
                <li
                  key={day.date}
                  className="grid grid-cols-[5.5rem_1fr] items-center gap-3 text-xs"
                >
                  <span className="text-fg-muted tabular-nums">
                    {f.date(day.date)}
                  </span>
                  <ActivityBar
                    minutes={Object.fromEntries(
                      day.activities.map((a) => [a.key, a.minutes]),
                    )}
                  />
                </li>
              ))}
            </ul>
            <ActivityLegend className="mt-2" />
            <p className="sr-only">
              {detail.recentActivity
                .flatMap((d) => d.activities)
                .map(
                  (a) =>
                    `${t(`activity.${a.key}`)} ${formatHoursMinutes(a.minutes)}`,
                )
                .join(", ")}
            </p>
          </>
        )}
      </div>
    </section>
  );
}

/**
 * The review drawer (spec §7.6.2): evidence, context, then the decision. The
 * form lives here so Escape / outside-click can ask "Discard changes?".
 */
export function ReviewDrawer({
  alertId,
  farmId,
  onClose,
}: {
  alertId: string;
  farmId: string;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const caps = useCapabilities();
  const { decide } = useDecideAlert(farmId);
  const query = useQuery({
    queryKey: qk.alert(alertId),
    queryFn: () => getHealthAlert(apiClient, alertId),
  });
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const form = useForm<FormValues>({
    defaultValues: {
      diagnosis: "",
      treatmentPlan: "",
      followUpAt: "",
      note: "",
    },
  });
  const { register, getValues, setError, clearErrors, setFocus, formState } =
    form;
  const alert = query.data;
  const canDecide = caps.reviewAlerts && alert?.status === "pending_review";

  const submit = (decision: "confirm" | "reject" | "follow_up") => {
    if (!alert) return;
    const v = getValues();
    clearErrors();
    if (decision === "confirm" && !v.diagnosis.trim()) {
      setError("diagnosis", { message: t("alerts.diagnosisRequired") });
      setFocus("diagnosis");
      return;
    }
    if (decision === "follow_up" && !v.followUpAt) {
      setError("followUpAt", { message: t("alerts.followUpRequired") });
      setFocus("followUpAt");
      return;
    }
    decide(alert, {
      decision,
      diagnosis: v.diagnosis.trim() || undefined,
      treatmentPlan: v.treatmentPlan.trim() || undefined,
      followUpAt: v.followUpAt
        ? new Date(`${v.followUpAt}T09:00:00`).toISOString()
        : undefined,
      note: v.note.trim() || undefined,
    });
    onClose();
  };

  return (
    <>
      <Dialog open onOpenChange={(open) => !open && onClose()}>
        <DrawerContent
          title={
            alert
              ? t("alerts.drawerTitle", { tag: alert.tagId })
              : t("alerts.reviewCase")
          }
          description={t("alerts.drawerDescription")}
          closeLabel={t("common.close")}
          dirty={formState.isDirty}
          onDirtyDismiss={() => setConfirmDiscard(true)}
        >
          {query.isPending && (
            <div className="flex flex-col gap-4" aria-hidden="true">
              <Skeleton className="aspect-video w-full" />
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="h-40 w-full" />
            </div>
          )}
          {query.isError && (
            <ErrorState
              title={t("common.errorTitle")}
              description={t("common.errorBody")}
              onRetry={() => query.refetch()}
              retryLabel={t("common.tryAgain")}
              detailsLabel={t("common.technicalDetails")}
              technicalMessage={
                query.error instanceof Error ? query.error.message : undefined
              }
            />
          )}
          {query.data && (
            <div className="flex flex-1 flex-col gap-6">
              <Evidence alert={query.data} />
              <Context detail={query.data} />
              {query.data.status !== "pending_review" && (
                <DecisionSummary alert={query.data} />
              )}

              {canDecide && (
                <form
                  aria-label={t("alerts.decision")}
                  className="flex flex-col gap-4"
                  onSubmit={(e) => e.preventDefault()}
                  noValidate
                >
                  <h3 className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                    {t("alerts.decision")}
                  </h3>
                  <Field
                    label={t("alerts.diagnosis")}
                    helperText={t("alerts.diagnosisHelp")}
                    error={formState.errors.diagnosis?.message}
                  >
                    <Input
                      list="alert-diagnoses"
                      autoComplete="off"
                      {...register("diagnosis")}
                    />
                  </Field>
                  <datalist id="alert-diagnoses">
                    {DIAGNOSES.map((k) => (
                      <option key={k} value={t(`alerts.dx.${k}`)} />
                    ))}
                  </datalist>
                  <Field label={t("alerts.treatmentPlan")}>
                    <Textarea rows={3} {...register("treatmentPlan")} />
                  </Field>
                  <Field
                    label={t("alerts.followUpDate")}
                    error={formState.errors.followUpAt?.message}
                  >
                    <Input type="date" {...register("followUpAt")} />
                  </Field>
                  <Field label={t("alerts.note")}>
                    <Textarea rows={2} {...register("note")} />
                  </Field>
                </form>
              )}

              {canDecide && (
                <div className="sticky bottom-0 -mx-6 mt-auto flex flex-wrap gap-3 border-t border-line bg-surface px-6 py-4">
                  <Button variant="primary" onClick={() => submit("confirm")}>
                    {t("alerts.confirmCondition")}
                  </Button>
                  <Button variant="secondary" onClick={() => submit("reject")}>
                    {t("alerts.rejectAlert")}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => submit("follow_up")}
                  >
                    {t("alerts.scheduleFollowUp")}
                  </Button>
                </div>
              )}
            </div>
          )}
        </DrawerContent>
      </Dialog>
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={t("common.discardTitle")}
        description={t("common.discardBody")}
        confirmLabel={t("common.discard")}
        cancelLabel={t("common.keepEditing")}
        closeLabel={t("common.close")}
        onConfirm={() => {
          setConfirmDiscard(false);
          onClose();
        }}
      />
    </>
  );
}
