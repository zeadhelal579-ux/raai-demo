import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { RefreshCw, TriangleAlert } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  Panel,
  StatCard,
  cn,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { getReportList } from "@raai/api-client";
import type { CameraInfo, ServerInfo } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { useCameras, useServers } from "../../app/data/queries";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { StatusChip } from "../common/StatusChip";
import { TimeValue } from "../common/TimeValue";
import { useCameraIssueLabel, useCameraIssueText } from "../common/cameraIssue";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";

/** Infrastructure thresholds are UI-level and allowed (DEC-22 concerns animal health only), spec §7.6.4. */
const WARN_PCT = 80;
const DANGER_PCT = 90;
const HOT_C = 75;

function ResourceBar({
  pct,
  label,
  text,
}: {
  pct?: number;
  label: string;
  text?: string;
}) {
  const f = useFormat();
  const { t } = useTranslation();
  if (pct === undefined) return <span aria-label={t("common.noData")}>—</span>;
  const fill =
    pct >= DANGER_PCT
      ? "bg-danger"
      : pct >= WARN_PCT
        ? "bg-warning"
        : "bg-primary";
  return (
    <span className="flex min-w-24 flex-col gap-1">
      <span className="font-mono text-xs tabular-nums text-fg">
        {text ?? `${f.number(Math.round(pct))}%`}
      </span>
      <span
        role="meter"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round(pct)}
        className="h-1.5 w-full overflow-hidden rounded-full bg-raised"
      >
        <span
          className={cn("block h-full", fill)}
          style={{ width: `${Math.min(100, pct)}%` }}
        />
      </span>
    </span>
  );
}

function IssueBanner({
  camera,
  reportId,
}: {
  camera: CameraInfo;
  reportId?: string;
}) {
  const { t } = useTranslation();
  const paths = usePaths();
  const text = useCameraIssueText();
  const offline = camera.status === "offline";
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-wrap items-center gap-3 rounded-card border px-4 py-3",
        offline
          ? "border-danger/45 bg-danger/12"
          : "border-warning/45 bg-warning/12",
      )}
    >
      <TriangleAlert
        className={cn(
          "size-5 shrink-0",
          offline ? "text-danger" : "text-warning",
        )}
        aria-hidden="true"
      />
      <p className="min-w-0 flex-1 text-sm text-fg">{text(camera)}</p>
      <Button asChild variant="secondary" size="sm">
        <Link to={`${paths.screen}?cameraId=${camera.id}`}>
          {t("devices.openInScreen")}
        </Link>
      </Button>
      {reportId && (
        <Button asChild variant="ghost" size="sm">
          <Link to={paths.report(reportId)}>{t("dashboard.viewReport")}</Link>
        </Button>
      )}
    </div>
  );
}

/** Cameras and servers of the farm, with resources and open problems (spec §7.6.4, DEC-28). View-only for Vet. */
export default function DevicesPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const issueLabel = useCameraIssueLabel();
  const { farm } = useActiveFarm();
  const farmId = farm?.id ?? "";
  useDocumentTitle(t("nav.devices"));

  const cameras = useCameras(farmId);
  const servers = useServers(farmId);
  const deviceReports = useQuery({
    queryKey: qk.reports(farmId, { kind: "device_issue" }),
    queryFn: () =>
      getReportList(apiClient, { farmId, kind: "device_issue", pageSize: 20 }),
    enabled: Boolean(farmId),
  });

  const cams = cameras.data ?? [];
  const srvs = servers.data ?? [];
  const issues = cams.filter((c) => c.status !== "online");
  const storageWarnings = srvs.filter(
    (s) =>
      s.diskTotalGb !== undefined &&
      s.diskUsedGb !== undefined &&
      s.diskTotalGb > 0 &&
      (s.diskUsedGb / s.diskTotalGb) * 100 >= WARN_PCT,
  ).length;
  const missingStorage = srvs.some(
    (s) => s.diskTotalGb === undefined || s.diskUsedGb === undefined,
  );
  const serverName = (id?: string) =>
    srvs.find((s) => s.id === id)?.name ?? "—";
  const reportFor = (camera: CameraInfo) =>
    deviceReports.data?.items.find((r) => r.params?.camera === camera.name)?.id;
  const updatedAt = Math.max(cameras.dataUpdatedAt, servers.dataUpdatedAt);

  const cameraColumns: DataTableColumn<CameraInfo>[] = [
    {
      key: "name",
      header: t("devices.col.camera"),
      render: (c) => <span className="font-medium">{c.name}</span>,
    },
    {
      key: "server",
      header: t("devices.col.server"),
      render: (c) => (
        <span className="font-mono text-sm">{serverName(c.serverId)}</span>
      ),
    },
    {
      key: "status",
      header: t("devices.col.status"),
      render: (c) => <StatusChip status={c.status} />,
    },
    {
      key: "frame",
      header: t("devices.col.lastFrame"),
      render: (c) => (
        <TimeValue value={c.lastFrameAt} className="text-fg-muted" />
      ),
    },
    {
      key: "res",
      header: t("devices.col.resolution"),
      render: (c) =>
        c.resolutionWidth ? (
          <span className="whitespace-nowrap font-mono text-sm tabular-nums">
            {c.resolutionWidth}×{c.resolutionHeight} · {c.fps} fps
          </span>
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        ),
    },
    {
      key: "issue",
      header: t("devices.col.issue"),
      render: (c) =>
        c.issue ? (
          <span className="text-warning">{issueLabel(c.issue)}</span>
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        ),
    },
    {
      key: "open",
      header: t("devices.col.actions"),
      render: (c) => (
        <Link
          to={`${paths.screen}?cameraId=${c.id}`}
          className="whitespace-nowrap text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {t("devices.openInScreen")}
        </Link>
      ),
    },
  ];

  const serverColumns: DataTableColumn<ServerInfo>[] = [
    {
      key: "name",
      header: t("devices.col.server"),
      render: (s) => (
        <span className="flex items-center gap-2">
          <span className="font-mono text-sm font-medium">{s.name}</span>
          {s.simulated && <Badge tone="info">{t("devices.demoReading")}</Badge>}
          {s.hardwareTier && (
            <Badge tone="neutral">
              {t("devices.tierLabel", { n: s.hardwareTier.replace(/\D/g, "") })}
            </Badge>
          )}
        </span>
      ),
    },
    {
      key: "status",
      header: t("devices.col.status"),
      render: (s) => <StatusChip status={s.status} />,
    },
    {
      key: "cpu",
      header: "CPU",
      render: (s) => <ResourceBar pct={s.cpuPct} label="CPU" />,
    },
    {
      key: "ram",
      header: "RAM",
      render: (s) => <ResourceBar pct={s.ramPct} label="RAM" />,
    },
    {
      key: "gpu",
      header: "GPU",
      render: (s) =>
        s.gpuPct === undefined ? (
          <span aria-label={t("common.noData")}>—</span>
        ) : (
          <ResourceBar pct={s.gpuPct} label="GPU" />
        ),
    },
    {
      key: "temp",
      header: t("devices.col.temperature"),
      numeric: true,
      render: (s) =>
        s.temperatureC === undefined ? (
          <span aria-label={t("common.noData")}>—</span>
        ) : (
          <span
            className={cn(
              "whitespace-nowrap font-mono tabular-nums",
              s.temperatureC >= HOT_C ? "text-warning" : "text-fg",
            )}
          >
            {f.number(s.temperatureC)} °C
          </span>
        ),
    },
    {
      key: "storage",
      header: t("devices.col.storage"),
      render: (s) =>
        s.diskTotalGb === undefined || s.diskUsedGb === undefined ? (
          <span aria-label={t("common.noData")}>—</span>
        ) : (
          <ResourceBar
            pct={s.diskTotalGb ? (s.diskUsedGb / s.diskTotalGb) * 100 : 0}
            label={t("devices.col.storage")}
            text={t("devices.storageValue", {
              used: f.number(s.diskUsedGb),
              total: f.number(s.diskTotalGb),
            })}
          />
        ),
    },
    {
      key: "lag",
      header: t("devices.col.syncLag"),
      numeric: true,
      render: (s) =>
        s.syncLagMinutes === undefined ? (
          <span aria-label={t("common.noData")}>—</span>
        ) : (
          <span className="whitespace-nowrap font-mono tabular-nums">
            {t("units.minutesOnly", { m: f.number(s.syncLagMinutes) })}
          </span>
        ),
    },
    {
      key: "version",
      header: t("devices.col.version"),
      render: (s) => (
        <span className="font-mono text-sm">{s.version ?? "—"}</span>
      ),
    },
    {
      key: "reading",
      header: t("devices.col.readingAt"),
      render: (s) => (
        <TimeValue value={s.telemetryCapturedAt} className="text-fg-muted" />
      ),
    },
    {
      key: "seen",
      header: t("devices.col.lastSeen"),
      render: (s) => <TimeValue value={s.lastSeen} className="text-fg-muted" />,
    },
  ];

  const loadError = (q: {
    isError: boolean;
    error: unknown;
    data?: unknown;
  }) =>
    q.isError && !q.data
      ? {
          title: t("common.errorTitle"),
          description: t("common.errorBody"),
          technicalMessage:
            q.error instanceof Error ? q.error.message : undefined,
        }
      : null;

  return (
    <>
      <PageHeader
        title={t("nav.devices")}
        description={
          farm ? t("devices.description", { farm: farm.name }) : undefined
        }
        actions={
          <div className="flex items-center gap-3">
            {updatedAt > 0 && (
              <span className="text-sm text-fg-muted">
                {t("common.updated", { time: f.relative(updatedAt) })}
              </span>
            )}
            <Button
              variant="ghost"
              onClick={() => {
                void cameras.refetch();
                void servers.refetch();
              }}
            >
              <RefreshCw
                className={cn(
                  "size-4",
                  (cameras.isFetching || servers.isFetching) && "animate-spin",
                )}
                aria-hidden="true"
              />
              {t("common.refresh")}
            </Button>
          </div>
        }
      />

      <div className="flex flex-col gap-4 md:gap-6">
        <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            label={t("devices.stat.cameras")}
            value={
              cameras.data
                ? `${f.number(cams.length - issues.length)}/${f.number(cams.length)}`
                : undefined
            }
            tone={issues.length > 0 ? "danger" : "neutral"}
            isLoading={cameras.isPending}
            missingLabel={t("common.noData")}
          />
          <StatCard
            label={t("devices.stat.servers")}
            value={
              servers.data
                ? `${f.number(srvs.filter((s) => s.status === "online").length)}/${f.number(srvs.length)}`
                : undefined
            }
            tone={
              servers.data && srvs.some((s) => s.status !== "online")
                ? "warn"
                : "neutral"
            }
            isLoading={servers.isPending}
            missingLabel={t("common.noData")}
          />
          <StatCard
            label={t("devices.stat.issues")}
            value={cameras.data ? f.number(issues.length) : undefined}
            tone={issues.length > 0 ? "warn" : "ok"}
            isLoading={cameras.isPending}
            missingLabel={t("common.noData")}
          />
          <StatCard
            label={t("devices.stat.storage")}
            value={
              servers.data && !missingStorage
                ? f.number(storageWarnings)
                : undefined
            }
            tone={
              !servers.data || missingStorage
                ? "neutral"
                : storageWarnings > 0
                  ? "warn"
                  : "ok"
            }
            isLoading={servers.isPending}
            missingLabel={t("common.noData")}
          />
        </div>

        {issues.length > 0 && (
          <div className="flex flex-col gap-3">
            {issues.map((camera) => (
              <IssueBanner
                key={camera.id}
                camera={camera}
                reportId={reportFor(camera)}
              />
            ))}
          </div>
        )}

        <Panel title={t("devices.camerasTable")} padded={false}>
          <DataTable
            caption={t("devices.camerasTable")}
            columns={cameraColumns}
            rows={cams}
            getRowId={(c) => c.id}
            isLoading={cameras.isPending}
            error={loadError(cameras)}
            onRetry={() => cameras.refetch()}
            retryLabel={t("common.tryAgain")}
            emptyMessage={t("devices.noCameras")}
          />
        </Panel>
        <Panel title={t("devices.serversTable")} padded={false}>
          <DataTable
            caption={t("devices.serversTable")}
            columns={serverColumns}
            rows={srvs}
            getRowId={(s) => s.id}
            isLoading={servers.isPending}
            error={loadError(servers)}
            onRetry={() => servers.refetch()}
            retryLabel={t("common.tryAgain")}
            emptyMessage={t("devices.noServers")}
          />
        </Panel>
      </div>
    </>
  );
}
