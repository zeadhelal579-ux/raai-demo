import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  Field,
  Input,
  Select,
  useToast,
} from "@raai/ui";
import { generateLlmReport, getCows } from "@raai/api-client";
import type { ReportKind } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { localDateString, shiftDate } from "../common/dates";

type GenerateKind = Extract<
  ReportKind,
  "daily_summary" | "weekly_summary" | "cow_health"
>;

interface FormValues {
  kind: GenerateKind;
  tag: string;
  from: string;
  to: string;
}

/**
 * "Generate report" (spec §7.7): type, cow (for a cow health report) and date
 * range. The job id is handed back so the page can watch for the finished report.
 */
export function GenerateReportDialog({
  farmId,
  open,
  onOpenChange,
  onStarted,
}: {
  farmId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onStarted: (jobId: string) => void;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const [submitting, setSubmitting] = useState(false);
  const today = localDateString();
  const cows = useQuery({
    queryKey: qk.animals(farmId, { all: true }),
    queryFn: () => getCows(apiClient, { farmId, pageSize: 200 }),
    enabled: open && Boolean(farmId),
  });

  const { register, handleSubmit, watch, setError, setValue, formState } =
    useForm<FormValues>({
      defaultValues: { kind: "daily_summary", tag: "", from: today, to: today },
    });
  const kind = watch("kind");

  const onSubmit = handleSubmit(async (values) => {
    let animalId: string | undefined;
    if (values.kind === "cow_health") {
      const cow = cows.data?.items.find(
        (c) => c.tagId?.toLowerCase() === values.tag.trim().toLowerCase(),
      );
      if (!cow) {
        setError("tag", { message: t("reports.generate.cowRequired") });
        return;
      }
      animalId = cow.id;
    }
    setSubmitting(true);
    try {
      const { jobId } = await generateLlmReport(apiClient, {
        farmId,
        kind: values.kind,
        animalId,
        from: values.from,
        to: values.to,
      });
      pushToast({ tone: "info", title: t("reports.generate.started") });
      onStarted(jobId);
      onOpenChange(false);
    } catch {
      pushToast({ tone: "danger", title: t("reports.generate.error") });
    } finally {
      setSubmitting(false);
    }
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={t("reports.generate.title")}
        description={t("reports.generate.description")}
        closeLabel={t("common.close")}
      >
        <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
          <Field label={t("reports.generate.type")}>
            <Select
              {...register("kind", {
                onChange: (e) => {
                  setValue(
                    "from",
                    e.target.value === "weekly_summary"
                      ? shiftDate(today, -6)
                      : today,
                  );
                },
              })}
            >
              <option value="daily_summary">
                {t("reports.kind.daily_summary")}
              </option>
              <option value="weekly_summary">
                {t("reports.kind.weekly_summary")}
              </option>
              <option value="cow_health">{t("reports.kind.cow_health")}</option>
            </Select>
          </Field>
          {kind === "cow_health" && (
            <Field
              label={t("reports.generate.cow")}
              error={formState.errors.tag?.message}
            >
              <Input
                list="generate-cows"
                autoComplete="off"
                placeholder="TAG-1014"
                {...register("tag")}
              />
            </Field>
          )}
          <datalist id="generate-cows">
            {cows.data?.items.map((c) => (
              <option key={c.id} value={c.tagId} />
            ))}
          </datalist>
          <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 sm:grid-cols-2">
            <Field label={t("common.from")}>
              <Input type="date" max={today} {...register("from")} />
            </Field>
            <Field label={t("common.to")}>
              <Input type="date" max={today} {...register("to")} />
            </Field>
          </div>
          <p className="text-sm text-fg-muted">
            {t("reports.generate.arabicNote")}
          </p>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary" type="button">
                {t("common.cancel")}
              </Button>
            </DialogClose>
            <Button type="submit" loading={submitting}>
              {t("reports.generate.submit")}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
