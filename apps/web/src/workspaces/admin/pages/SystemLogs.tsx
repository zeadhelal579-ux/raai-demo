import { useState } from "react";
import { useTranslation } from "react-i18next";
import { ClipboardList, ExternalLink, RefreshCw } from "lucide-react";
import {
  Badge,
  Button,
  EmptyState,
  PageHeader,
  Panel,
  Skeleton,
  buttonVariants,
  cn,
} from "@raai/ui";
import type { SystemLogEntry } from "@raai/types";
import { QueryState } from "../../../app/data/QueryState";
import { useSystemLogs } from "../../../app/data/queries";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { useFormat } from "../../../features/common/useFormat";

type Level = SystemLogEntry["level"];
const LEVELS: Level[] = ["info", "warning", "error"];

const LEVEL_TONE = { info: "info", warning: "warn", error: "danger" } as const;
const LEVEL_BAR = {
  info: "border-s-info",
  warning: "border-s-warning",
  error: "border-s-danger",
} as const;

/** Prometheus and Grafana live outside the app; where they are is deployment configuration. */
const GRAFANA_URL =
  import.meta.env.VITE_GRAFANA_URL ?? "https://grafana.raai.app/d/raai-fleet";

export default function SystemLogsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  useDocumentTitle(t("nav.systemLogs"));
  const query = useSystemLogs();
  // Every level is shown to begin with; switching one off hides it.
  const [shown, setShown] = useState<Set<Level>>(new Set(LEVELS));

  const toggle = (level: Level) =>
    setShown((prev) => {
      const next = new Set(prev);
      if (next.has(level)) next.delete(level);
      else next.add(level);
      return next;
    });

  const countOf = (logs: SystemLogEntry[], level: Level) =>
    logs.filter((l) => l.level === level).length;

  return (
    <>
      <PageHeader
        title={t("nav.systemLogs")}
        description={t("systemLogs.description")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Button
              variant="secondary"
              loading={query.isFetching}
              onClick={() => void query.refetch()}
            >
              <RefreshCw className="size-4" aria-hidden="true" />
              {t("common.refresh")}
            </Button>
            <a
              href={GRAFANA_URL}
              target="_blank"
              rel="noreferrer noopener"
              className={cn(buttonVariants({ variant: "secondary" }))}
            >
              {t("systemLogs.openGrafana")}
              <ExternalLink className="size-4" aria-hidden="true" />
              <span className="sr-only">{t("systemLogs.newTab")}</span>
            </a>
          </div>
        }
      />
      <QueryState
        query={query}
        errorTitle={t("systemLogs.errorTitle")}
        skeleton={<Skeleton className="h-96 w-full" />}
        isEmpty={(logs) => logs.length === 0}
        empty={
          <EmptyState
            icon={ClipboardList}
            title={t("systemLogs.emptyTitle")}
            description={t("systemLogs.emptyBody")}
          />
        }
      >
        {(logs) => {
          const visible = logs
            .filter((l) => shown.has(l.level))
            .toSorted((a, b) => b.createdAt.localeCompare(a.createdAt));
          return (
            <div className="flex flex-col gap-4">
              <div
                role="group"
                aria-label={t("systemLogs.levelFilter")}
                className="flex flex-wrap items-center gap-2"
              >
                {LEVELS.map((level) => {
                  const on = shown.has(level);
                  return (
                    <button
                      key={level}
                      type="button"
                      aria-pressed={on}
                      onClick={() => toggle(level)}
                      className={cn(
                        "inline-flex h-11 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors duration-150 ease-standard focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
                        on
                          ? "border-primary/40 bg-primary/12 text-primary"
                          : "border-line-strong bg-control text-fg-muted hover:text-fg",
                      )}
                    >
                      {t(`systemLogs.levels.${level}`)}
                      <span className="font-mono text-xs tabular-nums">
                        {f.number(countOf(logs, level))}
                      </span>
                    </button>
                  );
                })}
                <p className="ms-auto text-sm text-fg-muted" aria-live="polite">
                  {t("systemLogs.shown", {
                    shown: f.number(visible.length),
                    total: f.number(logs.length),
                  })}
                </p>
              </div>
              {visible.length === 0 ? (
                <EmptyState
                  icon={ClipboardList}
                  title={t("systemLogs.noLevelsTitle")}
                  description={t("systemLogs.noLevelsBody")}
                />
              ) : (
                <Panel title={t("systemLogs.listTitle")} padded={false}>
                  <ul
                    aria-label={t("nav.systemLogs")}
                    className="divide-y divide-line font-mono text-sm"
                    dir="ltr"
                  >
                    {visible.map((entry) => (
                      <li
                        key={entry.id}
                        className={cn(
                          "flex flex-col gap-1 border-s-4 px-4 py-3 md:flex-row md:items-baseline md:gap-4",
                          LEVEL_BAR[entry.level],
                        )}
                      >
                        <time
                          dateTime={entry.createdAt}
                          className="shrink-0 text-xs tabular-nums text-fg-muted md:w-44"
                        >
                          {f.dateTime(entry.createdAt)}
                        </time>
                        <span className="shrink-0 md:w-24">
                          <Badge tone={LEVEL_TONE[entry.level]} mono>
                            {t(`systemLogs.levels.${entry.level}`)}
                          </Badge>
                        </span>
                        <span className="shrink-0 text-fg-muted md:w-36">
                          {entry.source}
                        </span>
                        <span className="min-w-0 break-words text-fg">
                          {entry.message}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Panel>
              )}
            </div>
          );
        }}
      </QueryState>
    </>
  );
}
