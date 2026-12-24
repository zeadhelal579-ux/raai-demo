import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { TriangleAlert } from "lucide-react";
import { Panel, Skeleton } from "@raai/ui";
import { QueryState } from "../../app/data/QueryState";
import { useCameras, useServers } from "../../app/data/queries";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { useCameraIssueText } from "../common/cameraIssue";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";

function Tile({
  label,
  online,
  total,
}: {
  label: string;
  online: number;
  total: number;
}) {
  const { t } = useTranslation();
  const f = useFormat();
  const allOnline = online === total;
  return (
    <div className="flex flex-1 flex-col gap-1 rounded-control border border-line bg-sunken p-4">
      <span className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
        {label}
      </span>
      <span
        className={`font-mono text-2xl font-semibold tabular-nums ${allOnline ? "text-fg" : "text-danger"}`}
      >
        {f.number(online)}/{f.number(total)}
      </span>
      <span className="text-xs text-fg-muted">
        {t("dashboard.online", {
          online: f.number(online),
          total: f.number(total),
        })}
      </span>
    </div>
  );
}

/** Cameras and servers online, plus up to three open camera problems (spec §7.4). */
export function DevicesCard({ farmId }: { farmId: string }) {
  const { t } = useTranslation();
  const paths = usePaths();
  const caps = useCapabilities();
  const issueText = useCameraIssueText();
  const cameras = useCameras(farmId);
  const servers = useServers(farmId);

  return (
    <Panel title={t("dashboard.camerasAndServers")} className="h-full">
      <QueryState
        query={cameras}
        skeleton={<Skeleton className="h-32 w-full" />}
      >
        {(cams) => {
          const issues = cams.filter((c) => c.status !== "online");
          const serverList = servers.data ?? [];
          const onlineServers = serverList.filter(
            (s) => s.status === "online",
          ).length;
          const anyRegistered = cams.length > 0 || serverList.length > 0;
          const allOnline =
            anyRegistered &&
            issues.length === 0 &&
            onlineServers === serverList.length;
          return (
            <div className="flex flex-col gap-4">
              <div className="flex gap-3">
                <Tile
                  label={t("dashboard.cameras")}
                  online={cams.length - issues.length}
                  total={cams.length}
                />
                <Tile
                  label={t("dashboard.servers")}
                  online={onlineServers}
                  total={serverList.length}
                />
              </div>
              {allOnline ? (
                <p className="text-sm text-fg-muted">
                  {t("dashboard.allDevicesOnline")}
                </p>
              ) : issues.length === 0 ? (
                <p className="text-sm text-fg-muted">{t("common.noData")}</p>
              ) : (
                <ul className="flex flex-col gap-2">
                  {issues.slice(0, 3).map((camera) => (
                    <li
                      key={camera.id}
                      className="flex items-start gap-2 text-sm text-danger"
                    >
                      <TriangleAlert
                        className="mt-0.5 size-4 shrink-0"
                        aria-hidden="true"
                      />
                      {caps.manageDevices ? (
                        <Link
                          to={paths.devices}
                          className="underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                        >
                          {issueText(camera)}
                        </Link>
                      ) : (
                        <span>{issueText(camera)}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        }}
      </QueryState>
    </Panel>
  );
}
