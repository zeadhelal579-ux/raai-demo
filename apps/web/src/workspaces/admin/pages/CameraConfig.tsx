import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Camera } from "lucide-react";
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Field,
  Input,
  PageHeader,
  Skeleton,
  Switch,
  useToast,
} from "@raai/ui";
import { updateCameraConfig } from "@raai/api-client";
import type { CameraConfigEntry } from "@raai/types";
import { apiClient } from "../../../app/data/apiClient";
import { useCameraConfigs, useEdgeDevices } from "../../../app/data/queries";
import { qk } from "../../../app/data/queryKeys";
import { useActiveFarm } from "../../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";

function toFormValues(config: CameraConfigEntry) {
  return {
    cameraName: config.cameraName,
    rtspUrl: config.rtspUrl,
    isActive: config.isActive,
    confidenceThreshold: String(config.confidenceThreshold ?? 0.5),
  };
}

/** One camera: its own form, saved on its own, enabled only when something changed. */
function CameraRow({
  config,
  serverName,
  farmName,
}: {
  config: CameraConfigEntry;
  serverName: string;
  farmName?: string;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();

  const schema = z.object({
    cameraName: z.string().trim().min(1, t("validation.required")),
    rtspUrl: z
      .string()
      .trim()
      .refine((v) => v.startsWith("rtsp://"), t("cameraConfig.rtspInvalid")),
    isActive: z.boolean(),
    confidenceThreshold: z
      .string()
      .refine(
        (v) =>
          v.trim() !== "" &&
          Number.isFinite(Number(v)) &&
          Number(v) >= 0 &&
          Number(v) <= 1,
        t("cameraConfig.thresholdInvalid"),
      ),
  });
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: toFormValues(config),
  });
  const { isDirty, errors } = form.formState;
  const nameId = `camera-${config.id}`;

  const save = useMutation({
    mutationFn: (values: Values) =>
      updateCameraConfig(apiClient, config.id, {
        cameraName: values.cameraName.trim(),
        rtspUrl: values.rtspUrl.trim(),
        isActive: values.isActive,
        confidenceThreshold: Number(values.confidenceThreshold),
      }),
    onSuccess: (updated) => {
      form.reset(toFormValues(updated));
      pushToast({
        tone: "success",
        title: t("cameraConfig.saved", { name: updated.cameraName }),
      });
      void queryClient.invalidateQueries({ queryKey: qk.cameraConfigs() });
    },
    onError: () =>
      pushToast({
        tone: "danger",
        title: t("cameraConfig.saveFailed", { name: config.cameraName }),
      }),
  });

  return (
    <Card className="p-5">
      <form
        noValidate
        aria-labelledby={nameId}
        onSubmit={form.handleSubmit((values) => save.mutate(values))}
        className="flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col">
            <h2 id={nameId} className="text-lg font-semibold text-fg">
              {config.cameraName}
            </h2>
            <p className="text-sm text-fg-muted">
              {t("cameraConfig.edgeDevice")}:{" "}
              <span className="font-mono">{serverName}</span>
              {farmName && <span> · {farmName}</span>}
            </p>
          </div>
          <div className="flex items-center gap-3">
            {isDirty && <Badge tone="warn">{t("cameraConfig.unsaved")}</Badge>}
            <Switch
              checked={form.watch("isActive")}
              onCheckedChange={(checked) =>
                form.setValue("isActive", checked, { shouldDirty: true })
              }
              label={t("cameraConfig.active")}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 [&>*]:min-w-0 md:grid-cols-2">
          <Field
            label={t("cameraConfig.camera")}
            error={errors.cameraName?.message}
          >
            <Input autoComplete="off" {...form.register("cameraName")} />
          </Field>
          <Field
            label={t("cameraConfig.confidenceThreshold")}
            helperText={t("cameraConfig.thresholdHelp")}
            error={errors.confidenceThreshold?.message}
          >
            <Input
              type="number"
              inputMode="decimal"
              step="0.01"
              min="0"
              max="1"
              {...form.register("confidenceThreshold")}
            />
          </Field>
          <div className="md:col-span-2">
            <Field
              label={t("cameraConfig.rtspUrl")}
              helperText={t("cameraConfig.rtspHelp")}
              error={errors.rtspUrl?.message}
            >
              <Input
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                className="font-mono text-sm"
                {...form.register("rtspUrl")}
              />
            </Field>
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <Button
            type="button"
            variant="ghost"
            disabled={!isDirty || save.isPending}
            onClick={() => form.reset(toFormValues(config))}
          >
            {t("cameraConfig.discard")}
          </Button>
          <Button type="submit" disabled={!isDirty} loading={save.isPending}>
            {t("cameraConfig.save")}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default function CameraConfigPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.cameraConfig"));
  const configs = useCameraConfigs();
  const devices = useEdgeDevices();
  const { farms } = useActiveFarm();
  const deviceById = new Map((devices.data ?? []).map((d) => [d.id, d]));
  const farmName = new Map(farms.map((x) => [x.id, x.name]));

  return (
    <>
      <PageHeader
        title={t("nav.cameraConfig")}
        description={t("cameraConfig.description")}
      />
      {configs.isPending ? (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-60 w-full" />
          <Skeleton className="h-60 w-full" />
        </div>
      ) : configs.isError && !configs.data ? (
        <ErrorState
          title={t("cameraConfig.errorTitle")}
          description={t("common.errorBody")}
          onRetry={() => configs.refetch()}
          retryLabel={t("common.tryAgain")}
          detailsLabel={t("common.technicalDetails")}
          technicalMessage={
            configs.error instanceof Error ? configs.error.message : undefined
          }
        />
      ) : configs.data && configs.data.length === 0 ? (
        <EmptyState
          icon={Camera}
          title={t("cameraConfig.emptyTitle")}
          description={t("cameraConfig.emptyBody")}
        />
      ) : (
        <div className="flex flex-col gap-4">
          {configs.data?.map((config) => (
            <CameraRow
              key={config.id}
              config={config}
              serverName={deviceById.get(config.edgeDeviceId)?.name ?? config.edgeDeviceId}
              farmName={farmName.get(deviceById.get(config.edgeDeviceId)?.farmId ?? "")}
            />
          ))}
        </div>
      )}
    </>
  );
}
