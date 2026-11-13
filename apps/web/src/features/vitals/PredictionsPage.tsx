import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Activity, ArrowDown, ArrowUp } from "lucide-react";
import {
  Button,
  DataTable,
  Dialog,
  DrawerContent,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Select,
  Switch,
  Tooltip,
  cn,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { getVitals } from "@raai/api-client";
import type { HealthStatus, VitalsRow } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import {
  ACTIVITY_META,
  ACTIVITY_ORDER,
  formatHoursMinutes,
} from "../common/activity";
import { ActivityBar, ActivityLegend } from "../common/ActivityBar";
import { ActivityCell } from "../common/ActivityCell";
import { CowTag } from "../common/CowIdentity";
import { HealthChip } from "../common/HealthChip";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { useSearchState } from "../common/useSearchState";
import { localDateString, shiftDate } from "../common/dates";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

type Range = "today" | "7d" | "30d";
const DEFAULTS = {
  q: "",
  range: "7d",
  health: "",
  dev: "",
  page: "1",
  size: "50",
};

function rangeDates(range: Range): { from: string; to: string } {
  const to = localDateString();
  const span = range === "today" ? 0 : range === "7d" ? 6 : 29;
  return { from: shiftDate(to, -span), to };
}

function VitalsDrawerBody({ row }: { row: VitalsRow }) {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const minutes = Object.fromEntries(
    row.activities.map((a) => [a.key, a.minutes]),
  );
  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <HealthChip status={row.healthStatus} />
        {row.weightKg !== undefined && (
          <span className="font-mono text-sm tabular-nums text-fg">
            {f.weight(row.weightKg)}
          </span>
        )}
      </div>

      <section aria-labelledby="vitals-day">
        <h3
          id="vitals-day"
          className="mb-2 text-xs font-semibold uppercase tracking-wider text-fg-muted"
        >
          {t("vitals.dayShare")}
        </h3>
        <ActivityBar minutes={minutes} height="h-3" />
        <ActivityLegend className="mt-2" />
      </section>

      <table className="w-full text-sm">
        <caption className="sr-only">{t("vitals.activitiesTable")}</caption>
        <thead>
          <tr className="text-start text-xs uppercase tracking-wider text-fg-muted">
            <th scope="col" className="py-2 pe-3 text-start font-semibold">
              {t("vitals.activity")}
            </th>
            <th scope="col" className="py-2 pe-3 text-end font-semibold">
              {t("vitals.duration")}
            </th>
            <th scope="col" className="py-2 pe-3 text-start font-semibold">
              {t("vitals.statusCol")}
            </th>
            <th scope="col" className="py-2 text-end font-semibold">
              {t("vitals.normalRange")}
            </th>
          </tr>
        </thead>
        <tbody>
          {row.activities.map((a) => {
            const meta = ACTIVITY_META[a.key];
            const Icon = meta.icon;
            return (
              <tr key={a.key} className="border-t border-line">
                <th
                  scope="row"
                  className="py-2.5 pe-3 text-start font-medium text-fg"
                >
                  <span className="inline-flex items-center gap-2">
                    <Icon
                      className={cn("size-4", meta.text)}
                      aria-hidden="true"
                    />
                    {t(`activity.${a.key}`)}
                  </span>
                </th>
                <td className="py-2.5 pe-3 text-end font-mono tabular-nums">
                  {formatHoursMinutes(a.minutes)}
                </td>
                <td
                  className={cn(
                    "py-2.5 pe-3",
                    a.status === "normal" ? "text-fg-muted" : "text-warning",
                  )}
                >
                  {t(`status.${a.status}`)}
                </td>
                <td className="py-2.5 text-end font-mono text-xs tabular-nums text-fg-muted">
                  {formatHoursMinutes(a.referenceMinMinutes)}–
                  {formatHoursMinutes(a.referenceMaxMinutes)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>

      <div className="flex flex-wrap gap-3">
        <Button asChild variant="secondary">
          <Link to={paths.cow(row.animalId)}>{t("common.openCowProfile")}</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link
            to={`${paths.reports}?tag=${encodeURIComponent(row.tagId.replace(/\D/g, ""))}`}
          >
            {t("vitals.reportsForCow")}
          </Link>
        </Button>
      </div>
    </div>
  );
}

/** The per-cow daily vitals log (spec §7.6.1, DEC-25): one row per cow per day. */
export default function PredictionsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { farm } = useActiveFarm();
  const farmId = farm?.id ?? "";
  useDocumentTitle(t("nav.predictions"));

  const { values, update } = useSearchState(DEFAULTS);
  const range = (
    ["today", "7d", "30d"].includes(values.range) ? values.range : "7d"
  ) as Range;
  const page = Math.max(1, Number(values.page) || 1);
  const pageSize = Number(values.size) || 50;
  const deviationsOnly = values.dev === "1";
  const health = values.health as HealthStatus | "";

  // The search box keeps its own text and writes to the URL after 300 ms.
  const [search, setSearch] = useState(values.q);
  useEffect(() => setSearch(values.q), [values.q]);
  useEffect(() => {
    if (search === values.q) return;
    const id = setTimeout(() => update({ q: search, page: null }), 300);
    return () => clearTimeout(id);
  }, [search, values.q, update]);

  const { from, to } = rangeDates(range);
  const filters = {
    farmId,
    from,
    to,
    q: values.q || undefined,
    status: health || undefined,
    deviationsOnly: deviationsOnly || undefined,
    page,
    pageSize,
  };
  const query = useQuery({
    queryKey: qk.vitals(farmId, filters),
    queryFn: () => getVitals(apiClient, filters),
    enabled: Boolean(farmId),
    placeholderData: keepPreviousData,
  });

  const [selected, setSelected] = useState<VitalsRow | null>(null);
  const hasFilters = Boolean(
    values.q || health || deviationsOnly || range !== "7d",
  );

  const columns: DataTableColumn<VitalsRow>[] = [
    {
      key: "cow",
      header: t("vitals.cow"),
      render: (r) => <CowTag tag={r.tagId} className="whitespace-nowrap" />,
    },
    {
      key: "date",
      header: t("vitals.date"),
      render: (r) => (
        <span className="whitespace-nowrap tabular-nums">{f.date(r.date)}</span>
      ),
    },
    {
      key: "weight",
      header: t("vitals.weight"),
      numeric: true,
      render: (r) =>
        r.weightKg === undefined ? (
          <span aria-label={t("common.noData")}>—</span>
        ) : (
          <span className="inline-flex flex-col items-end whitespace-nowrap">
            <span
              className={cn(
                "font-mono tabular-nums",
                r.weightStatus ? "text-warning" : "text-fg",
              )}
            >
              {r.weightStatus && (
                <Tooltip content={t("vitals.weightDrop")}>
                  <ArrowDown
                    className="me-1 inline size-3.5 align-text-bottom"
                    aria-label={t("vitals.weightDrop")}
                  />
                </Tooltip>
              )}
              {f.weight(r.weightKg)}
            </span>
            {r.weightChangePct !== undefined && (
              <span className="inline-flex items-center gap-0.5 text-xs text-fg-muted tabular-nums">
                {r.weightChangePct < 0 ? (
                  <ArrowDown className="size-3" aria-hidden="true" />
                ) : (
                  <ArrowUp className="size-3" aria-hidden="true" />
                )}
                {Math.abs(r.weightChangePct).toFixed(1)}%
              </span>
            )}
          </span>
        ),
    },
    ...ACTIVITY_ORDER.map<DataTableColumn<VitalsRow>>((key) => ({
      key,
      header: t(`activity.${key}`),
      numeric: true,
      render: (r) => {
        const reading = r.activities.find((a) => a.key === key);
        return reading ? (
          <ActivityCell reading={reading} />
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        );
      },
    })),
    {
      key: "health",
      header: t("vitals.health"),
      render: (r) => <HealthChip status={r.healthStatus} />,
    },
    {
      key: "confidence",
      header: t("vitals.confidence"),
      numeric: true,
      render: (r) => (
        <span className="tabular-nums">{f.percent(r.confidence)}</span>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t("nav.predictions")}
        description={t("vitals.description")}
        badge={<ReadOnlyBadge />}
      />

      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-full sm:w-64">
            <SearchInput
              value={search}
              onChange={setSearch}
              aria-label={t("vitals.searchLabel")}
              placeholder={t("vitals.searchLabel")}
              clearLabel={t("common.clearSearch")}
            />
          </div>
          <SegmentedControl<Range>
            aria-label={t("vitals.rangeLabel")}
            value={range}
            onChange={(v) => update({ range: v, page: null })}
            options={[
              { value: "today", label: t("dashboard.today") },
              { value: "7d", label: t("vitals.days7") },
              { value: "30d", label: t("vitals.days30") },
            ]}
          />
          <div className="w-44">
            <Select
              aria-label={t("vitals.healthFilter")}
              value={health}
              onChange={(e) => update({ health: e.target.value, page: null })}
            >
              <option value="">{t("vitals.allHealth")}</option>
              <option value="healthy">{t("status.healthy")}</option>
              <option value="suspected">{t("status.suspected")}</option>
              <option value="sick">{t("status.sick")}</option>
            </Select>
          </div>
          <Switch
            checked={deviationsOnly}
            onCheckedChange={(on) =>
              update({ dev: on ? "1" : null, page: null })
            }
            label={t("vitals.onlyDeviations")}
          />
          {hasFilters && (
            <Button
              variant="ghost"
              onClick={() => {
                setSearch("");
                update({
                  q: null,
                  range: null,
                  health: null,
                  dev: null,
                  page: null,
                });
              }}
            >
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

      <DataTable
        caption={t("nav.predictions")}
        columns={columns}
        rows={query.data?.items ?? []}
        getRowId={(r) => r.id}
        onRowClick={setSelected}
        isLoading={query.isPending}
        error={
          query.isError && !query.data
            ? {
                title: t("common.errorTitle"),
                description: t("common.errorBody"),
                technicalMessage:
                  query.error instanceof Error
                    ? query.error.message
                    : undefined,
              }
            : null
        }
        onRetry={() => query.refetch()}
        retryLabel={t("common.tryAgain")}
        emptyIcon={Activity}
        emptyMessage={t("vitals.emptyTitle")}
        emptyDescription={
          hasFilters ? t("vitals.emptyFiltered") : t("vitals.emptyBody")
        }
        emptyAction={
          hasFilters ? (
            <Button
              variant="secondary"
              onClick={() => {
                setSearch("");
                update({
                  q: null,
                  range: null,
                  health: null,
                  dev: null,
                  page: null,
                });
              }}
            >
              {t("common.clearFilters")}
            </Button>
          ) : undefined
        }
        labels={{
          showing: (a, b, total) =>
            t("common.showing", {
              from: f.number(a),
              to: f.number(b),
              total: f.number(total),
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
                pageSize,
                total: query.data.total,
                onPageChange: (p) => update({ page: String(p) }),
                onPageSizeChange: (s) =>
                  update({ size: String(s), page: null }),
                pageSizeOptions: [25, 50, 100],
              }
            : undefined
        }
      />

      <Dialog
        open={selected !== null}
        onOpenChange={(open) => !open && setSelected(null)}
      >
        {selected && (
          <DrawerContent
            title={`${selected.tagId} · ${f.date(selected.date)}`}
            description={t("vitals.drawerDescription")}
            closeLabel={t("common.close")}
          >
            <VitalsDrawerBody row={selected} />
          </DrawerContent>
        )}
      </Dialog>
    </>
  );
}
