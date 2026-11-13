import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Database } from "lucide-react";
import {
  Button,
  DataTable,
  PageHeader,
  StatCard,
  useToast,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { getExports } from "@raai/api-client";
import type { ExportRequest } from "@raai/api-client";
import type { Dataset } from "@raai/types";
import { apiClient } from "../../../app/data/apiClient";
import { useDatasets } from "../../../app/data/queries";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { useFormat } from "../../../features/common/useFormat";

type ExportFormat = ExportRequest["format"];

const FORMATS: Array<{ format: ExportFormat; label: string; extension: string }> = [
  { format: "coco", label: "COCO", extension: "json" },
  { format: "yolo", label: "YOLO", extension: "txt" },
  { format: "csv", label: "CSV", extension: "csv" },
];

/** Hands the file the export endpoint returned to the browser as a download. */
function saveFile(url: string, fileName: string) {
  const download = new URL(url, window.location.origin);
  const allowed = download.protocol === "https:" ||
    (download.protocol === "http:" && download.origin === window.location.origin) ||
    (__MOCKS__ && /^data:(?:application\/json|text\/(?:csv|plain));charset=utf-8,/i.test(url));
  if (!allowed) throw new Error("Unsupported dataset download URL");

  const link = document.createElement("a");
  link.href = download.href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

export default function DatasetsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { pushToast } = useToast();
  useDocumentTitle(t("nav.datasets"));
  const query = useDatasets();
  const [busy, setBusy] = useState<string | null>(null);

  const datasets = query.data ?? [];
  const sum = (pick: (d: Dataset) => number) =>
    datasets.reduce((total, d) => total + pick(d), 0);

  async function exportDataset(dataset: Dataset, option: (typeof FORMATS)[number]) {
    const key = `${dataset.id}:${option.format}`;
    setBusy(key);
    try {
      const { downloadUrl } = await getExports(apiClient, {
        datasetId: dataset.id,
        format: option.format,
      });
      saveFile(downloadUrl, `raai-${dataset.name}.${option.extension}`);
      pushToast({
        tone: "success",
        title: t("datasets.exported", { name: dataset.name, format: option.label }),
      });
    } catch {
      pushToast({
        tone: "danger",
        title: t("datasets.exportFailed", { name: dataset.name }),
      });
    } finally {
      setBusy(null);
    }
  }

  const columns: DataTableColumn<Dataset>[] = [
    {
      key: "name",
      header: t("datasets.name"),
      sortValue: (d) => d.name,
      render: (d) => <span className="font-mono font-medium">{d.name}</span>,
    },
    {
      key: "total",
      header: t("datasets.totalImages"),
      numeric: true,
      sortValue: (d) => d.totalImages,
      render: (d) => <span className="font-mono">{f.number(d.totalImages)}</span>,
    },
    {
      key: "labeled",
      header: t("datasets.labeled"),
      numeric: true,
      sortValue: (d) => d.labeledImages,
      render: (d) => <span className="font-mono">{f.number(d.labeledImages)}</span>,
    },
    {
      key: "pending",
      header: t("datasets.pending"),
      numeric: true,
      sortValue: (d) => d.pendingImages,
      render: (d) => <span className="font-mono">{f.number(d.pendingImages)}</span>,
    },
    {
      key: "created",
      header: t("datasets.created"),
      sortValue: (d) => d.createdAt,
      render: (d) => (
        <time dateTime={d.createdAt} className="whitespace-nowrap">
          {f.date(d.createdAt)}
        </time>
      ),
    },
    {
      key: "export",
      header: t("datasets.export"),
      render: (d) => (
        <div className="flex flex-wrap gap-2">
          {FORMATS.map((option) => (
            <Button
              key={option.format}
              variant="secondary"
              size="sm"
              loading={busy === `${d.id}:${option.format}`}
              disabled={busy !== null && busy !== `${d.id}:${option.format}`}
              aria-label={t("datasets.exportAs", {
                name: d.name,
                format: option.label,
              })}
              onClick={() => exportDataset(d, option)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t("nav.datasets")}
        description={t("datasets.description")}
      />
      <div className="flex flex-col gap-4 md:gap-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3 [&>*]:min-w-0">
          <StatCard
            label={t("datasets.statImages")}
            value={query.data ? f.number(sum((d) => d.totalImages)) : undefined}
            isLoading={query.isPending}
            missingLabel={t("common.noData")}
            footer={t("datasets.statImagesFooter", { count: datasets.length })}
          />
          <StatCard
            label={t("datasets.statLabeled")}
            value={query.data ? f.number(sum((d) => d.labeledImages)) : undefined}
            tone="ok"
            isLoading={query.isPending}
            missingLabel={t("common.noData")}
            footer={t("datasets.statLabeledFooter")}
          />
          <StatCard
            label={t("datasets.statPending")}
            value={query.data ? f.number(sum((d) => d.pendingImages)) : undefined}
            tone={sum((d) => d.pendingImages) > 0 ? "warn" : "ok"}
            isLoading={query.isPending}
            missingLabel={t("common.noData")}
            footer={t("datasets.statPendingFooter")}
          />
        </div>
        <DataTable
          caption={t("nav.datasets")}
          columns={columns}
          rows={datasets}
          getRowId={(d) => d.id}
          isLoading={query.isPending}
          error={
            query.isError && !query.data
              ? {
                  title: t("datasets.errorTitle"),
                  description: t("common.errorBody"),
                  technicalMessage:
                    query.error instanceof Error ? query.error.message : undefined,
                }
              : null
          }
          onRetry={() => query.refetch()}
          retryLabel={t("common.tryAgain")}
          emptyIcon={Database}
          emptyMessage={t("datasets.emptyTitle")}
          emptyDescription={t("datasets.emptyBody")}
          labels={{ actions: t("common.actions") }}
        />
      </div>
    </>
  );
}
