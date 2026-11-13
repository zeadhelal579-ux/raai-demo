import { useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowUpCircle, Boxes } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  PageHeader,
  useToast,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { promoteModel } from "@raai/api-client";
import type { ModelStage, ModelVersion } from "@raai/types";
import { apiClient } from "../../../app/data/apiClient";
import { useModels } from "../../../app/data/queries";
import { qk } from "../../../app/data/queryKeys";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { useFormat } from "../../../features/common/useFormat";

const NEXT_STAGE: Record<ModelStage, ModelStage | null> = {
  development: "staging",
  staging: "production",
  production: null,
};

const STAGE_TONE = {
  development: "neutral",
  staging: "info",
  production: "ok",
} as const;

export default function ModelRegistryPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  useDocumentTitle(t("nav.modelRegistry"));
  const query = useModels();
  const [target, setTarget] = useState<{
    model: ModelVersion;
    stage: ModelStage;
  } | null>(null);

  const promote = useMutation({
    mutationFn: (args: { model: ModelVersion; stage: ModelStage }) =>
      promoteModel(apiClient, args.model.id, args.stage),
    onSuccess: (_updated, { model, stage }) => {
      pushToast({
        tone: "success",
        title: t("models.promoted", {
          name: model.modelName,
          version: model.version,
          stage: t(`models.stage.${stage}`),
        }),
      });
      setTarget(null);
      void queryClient.invalidateQueries({ queryKey: qk.models() });
    },
    onError: (_error, { model }) =>
      pushToast({
        tone: "danger",
        title: t("models.promoteFailed", {
          name: model.modelName,
          version: model.version,
        }),
      }),
  });

  // Newest version of each model first, models grouped alphabetically.
  const models = [...(query.data ?? [])].sort(
    (a, b) =>
      a.modelName.localeCompare(b.modelName) ||
      b.createdAt.localeCompare(a.createdAt),
  );

  const columns: DataTableColumn<ModelVersion>[] = [
    {
      key: "model",
      header: t("models.model"),
      sortValue: (m) => m.modelName,
      render: (m) => <span className="font-medium">{m.modelName}</span>,
    },
    {
      key: "version",
      header: t("models.version"),
      sortValue: (m) => m.version,
      render: (m) => <span className="font-mono">{m.version}</span>,
    },
    {
      key: "stage",
      header: t("models.stage.label"),
      sortValue: (m) => m.stage,
      render: (m) => (
        <Badge tone={STAGE_TONE[m.stage]} dot>
          {t(`models.stage.${m.stage}`)}
        </Badge>
      ),
    },
    {
      key: "mae",
      header: t("models.benchmarkMae"),
      numeric: true,
      sortValue: (m) => m.benchmarkMae ?? Number.POSITIVE_INFINITY,
      render: (m) =>
        m.benchmarkMae !== undefined ? (
          <span className="font-mono">{f.weight(m.benchmarkMae)}</span>
        ) : (
          <span aria-label={t("models.noBenchmark")}>—</span>
        ),
    },
    {
      key: "created",
      header: t("models.created"),
      sortValue: (m) => m.createdAt,
      render: (m) => (
        <time dateTime={m.createdAt} className="whitespace-nowrap">
          {f.date(m.createdAt)}
        </time>
      ),
    },
    {
      key: "action",
      header: t("common.actions"),
      render: (m) => {
        const next = NEXT_STAGE[m.stage];
        if (!next)
          return (
            <span className="text-sm text-fg-muted">{t("models.currentVersion")}</span>
          );
        return (
          <Button
            variant="secondary"
            size="sm"
            aria-label={t("models.promoteAria", {
              name: m.modelName,
              version: m.version,
              stage: t(`models.stage.${next}`),
            })}
            onClick={() => setTarget({ model: m, stage: next })}
          >
            <ArrowUpCircle className="size-4" aria-hidden="true" />
            {t("models.promoteTo", { stage: t(`models.stage.${next}`) })}
          </Button>
        );
      },
    },
  ];

  const stageLabel = target ? t(`models.stage.${target.stage}`) : "";

  return (
    <>
      <PageHeader
        title={t("nav.modelRegistry")}
        description={t("models.description")}
      />
      <DataTable
        caption={t("nav.modelRegistry")}
        columns={columns}
        rows={models}
        getRowId={(m) => m.id}
        isLoading={query.isPending}
        error={
          query.isError && !query.data
            ? {
                title: t("models.errorTitle"),
                description: t("common.errorBody"),
                technicalMessage:
                  query.error instanceof Error ? query.error.message : undefined,
              }
            : null
        }
        onRetry={() => query.refetch()}
        retryLabel={t("common.tryAgain")}
        emptyIcon={Boxes}
        emptyMessage={t("models.emptyTitle")}
        emptyDescription={t("models.emptyBody")}
        labels={{ actions: t("common.actions") }}
      />

      <Dialog
        open={target !== null}
        onOpenChange={(open) => !open && !promote.isPending && setTarget(null)}
      >
        {target && (
          <DialogContent
            title={t("models.promoteDialogTitle", {
              name: target.model.modelName,
              version: target.model.version,
              stage: stageLabel,
            })}
            description={t("models.promoteDialogBody", {
              from: t(`models.stage.${target.model.stage}`),
              to: stageLabel,
            })}
            closeLabel={t("common.close")}
          >
            {target.stage === "production" && (
              <p className="rounded-control border border-warning/45 bg-warning/12 px-3 py-2 text-sm text-warning">
                {t("models.promoteProductionWarning")}
              </p>
            )}
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary">{t("common.cancel")}</Button>
              </DialogClose>
              <Button
                variant="primary"
                loading={promote.isPending}
                onClick={() => promote.mutate(target)}
              >
                {t("models.promoteTo", { stage: stageLabel })}
              </Button>
            </DialogFooter>
          </DialogContent>
        )}
      </Dialog>
    </>
  );
}
