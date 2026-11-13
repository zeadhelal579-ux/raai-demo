import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  keepPreviousData,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { FileText, Star } from "lucide-react";
import {
  Badge,
  Button,
  DataTable,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Select,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  useToast,
  cn,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { getReport, getReportList } from "@raai/api-client";
import type { ReportKind, ReportLevel, ReportListItem } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { CowTag } from "../common/CowIdentity";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { useSearchState } from "../common/useSearchState";
import { localDateString, shiftDate } from "../common/dates";
import { AuditTrail } from "./AuditTrail";
import { GenerateReportDialog } from "./GenerateReportDialog";
import { useReportTitle } from "./reportTitle";
import { useSaveReport } from "./useSaveReport";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

type Tab = "all" | "saved" | "audit";
type Range = "7d" | "30d" | "all";
const KINDS: ReportKind[] = [
  "health_alert",
  "daily_summary",
  "weekly_summary",
  "cow_health",
  "device_issue",
];
const LEVELS: ReportLevel[] = ["info", "warning", "critical"];
const LEVEL_TONE = {
  info: "info",
  warning: "warn",
  critical: "danger",
} as const;
const DEFAULTS = {
  tab: "all",
  q: "",
  kind: "",
  level: "",
  range: "30d",
  tag: "",
  page: "1",
};
const PAGE_SIZE = 50;

/** After "Generate report", wait for the job's report to exist (poll 3 s, give up after 30 s), then say so. */
function useReportJobWatcher() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const paths = usePaths();
  const queryClient = useQueryClient();
  const { pushToast } = useToast();
  const [job, setJob] = useState<{ id: string; since: number } | null>(null);

  const query = useQuery({
    queryKey: qk.report(job?.id ?? "none"),
    queryFn: () => getReport(apiClient, job?.id ?? ""),
    enabled: job !== null,
    retry: false,
    refetchInterval: (q) => (q.state.data ? false : 3000),
  });

  // The toast re-renders this page, which re-runs the effect: remember which job was announced
  // so the same report is never announced twice.
  const announced = useRef<string | null>(null);

  useEffect(() => {
    if (!job) return;
    if (query.data) {
      if (announced.current === job.id) return;
      announced.current = job.id;
      const readyId = job.id;
      setJob(null);
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
      pushToast({
        tone: "success",
        title: t("reports.generate.ready"),
        action: {
          label: t("reports.generate.open"),
          onClick: () => navigate(paths.report(readyId)),
        },
      });
      return;
    }
    const wait = Math.max(0, job.since + 30_000 - Date.now());
    const id = setTimeout(() => setJob(null), wait);
    return () => clearTimeout(id);
  }, [job, query.data, navigate, paths, pushToast, queryClient, t]);

  return (id: string) => setJob({ id, since: Date.now() });
}

/** Every cow report and alert in one place, newest first (spec §7.7, DEC-29). */
export default function ReportsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const navigate = useNavigate();
  const caps = useCapabilities();
  const reportTitle = useReportTitle();
  const { setSaved } = useSaveReport();
  const { farm } = useActiveFarm();
  const farmId = farm?.id ?? "";
  useDocumentTitle(t("nav.reports"));

  const { values, update } = useSearchState(DEFAULTS);
  const tab = (
    ["all", "saved", "audit"].includes(values.tab) ? values.tab : "all"
  ) as Tab;
  const visibleTab: Tab = tab === "audit" && !caps.viewAuditTrail ? "all" : tab;
  const range = (
    ["7d", "30d", "all"].includes(values.range) ? values.range : "30d"
  ) as Range;
  const page = Math.max(1, Number(values.page) || 1);
  const watch = useReportJobWatcher();
  const [generating, setGenerating] = useState(false);

  const [search, setSearch] = useState(values.q);
  useEffect(() => setSearch(values.q), [values.q]);
  useEffect(() => {
    if (search === values.q) return;
    const id = setTimeout(() => update({ q: search, page: null }), 300);
    return () => clearTimeout(id);
  }, [search, values.q, update]);

  const today = localDateString();
  const filters = {
    farmId,
    kind: (values.kind || undefined) as ReportKind | undefined,
    level: (values.level || undefined) as ReportLevel | undefined,
    from:
      range === "all" ? undefined : shiftDate(today, range === "7d" ? -6 : -29),
    to: range === "all" ? undefined : today,
    tag: values.tag || undefined,
    q: values.q || undefined,
    saved: visibleTab === "saved" ? true : undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const query = useQuery({
    queryKey: qk.reports(farmId, filters),
    queryFn: () => getReportList(apiClient, filters),
    enabled: Boolean(farmId) && visibleTab !== "audit",
    placeholderData: keepPreviousData,
    // While a generated report is being written the list refreshes on its own.
    refetchInterval: 15_000,
  });

  const hasFilters = Boolean(
    values.q || values.kind || values.level || values.tag || range !== "30d",
  );
  const clear = () => {
    setSearch("");
    update({
      q: null,
      kind: null,
      level: null,
      tag: null,
      range: null,
      page: null,
    });
  };

  const columns: DataTableColumn<ReportListItem>[] = [
    {
      key: "title",
      header: t("reports.col.report"),
      render: (r) => (
        <span className="font-medium text-fg">{reportTitle(r)}</span>
      ),
    },
    {
      key: "kind",
      header: t("reports.col.type"),
      render: (r) => (
        <Badge tone="neutral">{t(`reports.kind.${r.kind}`)}</Badge>
      ),
    },
    {
      key: "level",
      header: t("reports.col.level"),
      render: (r) => (
        <Badge tone={LEVEL_TONE[r.level]} dot>
          {t(`reports.level.${r.level}`)}
        </Badge>
      ),
    },
    {
      key: "cow",
      header: t("reports.col.cow"),
      render: (r) =>
        r.animalId && r.tagId ? (
          <span
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            <CowTag tag={r.tagId} to={paths.cow(r.animalId)} />
          </span>
        ) : (
          <span className="text-fg-muted">{farm?.name ?? "—"}</span>
        ),
    },
    {
      key: "created",
      header: t("reports.col.created"),
      render: (r) => (
        <time dateTime={r.createdAt} className="whitespace-nowrap tabular-nums">
          {f.dateTime(r.createdAt)}
        </time>
      ),
    },
    {
      key: "by",
      header: t("reports.col.createdBy"),
      render: (r) => r.createdBy,
    },
    {
      key: "saved",
      header: t("reports.col.saved"),
      render: (r) => (
        <button
          type="button"
          aria-pressed={r.saved}
          aria-label={`${r.saved ? t("reports.saved") : t("reports.save")}: ${reportTitle(r)}`}
          onClick={(e) => {
            e.stopPropagation();
            setSaved(r.id, !r.saved);
          }}
          onKeyDown={(e) => e.stopPropagation()}
          className="inline-flex size-11 items-center justify-center rounded-control text-fg-muted transition-colors duration-150 ease-standard hover:bg-control hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <Star
            className={cn("size-5", r.saved && "fill-warning text-warning")}
            aria-hidden="true"
          />
        </button>
      ),
    },
  ];

  const table = (
    <DataTable
      caption={t("nav.reports")}
      columns={columns}
      rows={query.data?.items ?? []}
      getRowId={(r) => r.id}
      onRowClick={(r) => navigate(paths.report(r.id))}
      isLoading={query.isPending}
      error={
        query.isError && !query.data
          ? {
              title: t("common.errorTitle"),
              description: t("common.errorBody"),
              technicalMessage:
                query.error instanceof Error ? query.error.message : undefined,
            }
          : null
      }
      onRetry={() => query.refetch()}
      retryLabel={t("common.tryAgain")}
      emptyIcon={FileText}
      emptyMessage={
        visibleTab === "saved"
          ? t("reports.emptySavedTitle")
          : t("reports.emptyTitle")
      }
      emptyDescription={
        hasFilters
          ? t("vitals.emptyFiltered")
          : visibleTab === "saved"
            ? t("reports.emptySavedBody")
            : t("reports.emptyBody")
      }
      emptyAction={
        hasFilters ? (
          <Button variant="secondary" onClick={clear}>
            {t("common.clearFilters")}
          </Button>
        ) : undefined
      }
      labels={{
        showing: (a, b, n) =>
          t("common.showing", {
            from: f.number(a),
            to: f.number(b),
            total: f.number(n),
          }),
        previous: t("common.previous"),
        next: t("common.next"),
        rowsPerPage: t("common.rowsPerPage"),
        actions: t("common.actions"),
      }}
      pagination={
        query.data
          ? {
              page,
              pageSize: PAGE_SIZE,
              total: query.data.total,
              onPageChange: (p) => update({ page: String(p) }),
            }
          : undefined
      }
    />
  );

  return (
    <>
      <PageHeader
        title={t("nav.reports")}
        description={t("reports.description")}
        badge={<ReadOnlyBadge />}
        actions={
          caps.generateReports ? (
            <Button onClick={() => setGenerating(true)}>
              {t("reports.generate.title")}
            </Button>
          ) : undefined
        }
      />

      <Tabs
        value={visibleTab}
        onValueChange={(v) => update({ tab: v, page: null })}
      >
        <TabsList aria-label={t("reports.tabsLabel")} className="mb-4">
          <TabsTrigger value="all">{t("reports.tab.all")}</TabsTrigger>
          <TabsTrigger value="saved">{t("reports.tab.saved")}</TabsTrigger>
          {caps.viewAuditTrail && (
            <TabsTrigger value="audit">{t("reports.tab.audit")}</TabsTrigger>
          )}
        </TabsList>

        {visibleTab !== "audit" && (
          <div className="mb-4 flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="w-full sm:w-64">
                <SearchInput
                  value={search}
                  onChange={setSearch}
                  aria-label={t("reports.searchLabel")}
                  placeholder={t("reports.searchLabel")}
                  clearLabel={t("common.clearSearch")}
                />
              </div>
              <div className="w-48">
                <Select
                  aria-label={t("reports.col.type")}
                  value={values.kind}
                  onChange={(e) => update({ kind: e.target.value, page: null })}
                >
                  <option value="">{t("reports.allTypes")}</option>
                  {KINDS.map((k) => (
                    <option key={k} value={k}>
                      {t(`reports.kind.${k}`)}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="w-40">
                <Select
                  aria-label={t("reports.col.level")}
                  value={values.level}
                  onChange={(e) =>
                    update({ level: e.target.value, page: null })
                  }
                >
                  <option value="">{t("reports.allLevels")}</option>
                  {LEVELS.map((l) => (
                    <option key={l} value={l}>
                      {t(`reports.level.${l}`)}
                    </option>
                  ))}
                </Select>
              </div>
              <SegmentedControl<Range>
                aria-label={t("vitals.rangeLabel")}
                value={range}
                onChange={(v) => update({ range: v, page: null })}
                options={[
                  { value: "7d", label: t("vitals.days7") },
                  { value: "30d", label: t("vitals.days30") },
                  { value: "all", label: t("reports.rangeAll") },
                ]}
              />
              <div className="w-40">
                <SearchInput
                  value={values.tag}
                  onChange={(v) => update({ tag: v, page: null })}
                  aria-label={t("reports.cowTag")}
                  placeholder={t("reports.cowTag")}
                  clearLabel={t("common.clearSearch")}
                />
              </div>
              {hasFilters && (
                <Button variant="ghost" onClick={clear}>
                  {t("common.clearFilters")}
                </Button>
              )}
            </div>
            <p aria-live="polite" className="text-sm text-fg-muted">
              {query.data
                ? t("common.resultCount", { count: query.data.total })
                : "\u00a0"}
            </p>
          </div>
        )}

        <TabsContent value="all">{table}</TabsContent>
        <TabsContent value="saved">{table}</TabsContent>
        {caps.viewAuditTrail && (
          <TabsContent value="audit">
            <AuditTrail farmId={farmId} />
          </TabsContent>
        )}
      </Tabs>

      <GenerateReportDialog
        farmId={farmId}
        open={generating}
        onOpenChange={setGenerating}
        onStarted={watch}
      />
    </>
  );
}
