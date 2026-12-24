import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { ArrowDown, ArrowUp, Tag } from "lucide-react";
import {
  Button,
  DataTable,
  PageHeader,
  SearchInput,
  SegmentedControl,
  Select,
  Skeleton,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { getCows } from "@raai/api-client";
import type { Cow, CowHealthStatus } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { QueryState } from "../../app/data/QueryState";
import { useCameras } from "../../app/data/queries";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { ActivityBar } from "../common/ActivityBar";
import { AuthImage } from "../common/AuthImage";
import { CowAvatar, CowTag } from "../common/CowIdentity";
import { HealthChip } from "../common/HealthChip";
import { TimeValue } from "../common/TimeValue";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { useSearchState } from "../common/useSearchState";
import { useAge } from "./age";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

type View = "table" | "grid";
type Sort = "attention" | "tag" | "weight" | "age" | "lastSeen";
const SORTS: Sort[] = ["attention", "tag", "weight", "age", "lastSeen"];
const DEFAULTS = {
  q: "",
  status: "",
  breed: "",
  sort: "attention",
  view: "table",
  page: "1",
};
const PAGE_SIZE = 50;

function WeightChange({ pct }: { pct?: number }) {
  if (pct === undefined) return null;
  const Arrow = pct < 0 ? ArrowDown : ArrowUp;
  return (
    <span className="inline-flex items-center gap-0.5 text-xs text-fg-muted tabular-nums">
      <Arrow className="size-3" aria-hidden="true" />
      {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

function GridSkeleton() {
  return (
    <div
      className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4"
      aria-hidden="true"
    >
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="h-64 w-full rounded-card" />
      ))}
    </div>
  );
}

/**
 * Every cow on the farm with her profile entry point (spec §7.6.3, DEC-27).
 * Replaces the old "Labeling" page in the Vet workspace (DEC-06).
 */
export default function CowsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const age = useAge();
  const paths = usePaths();
  const navigate = useNavigate();
  const { farm } = useActiveFarm();
  const farmId = farm?.id ?? "";
  useDocumentTitle(t("nav.cows"));

  const { values, update } = useSearchState(DEFAULTS);
  const view: View = values.view === "grid" ? "grid" : "table";
  const sort = (
    SORTS.includes(values.sort as Sort) ? values.sort : "attention"
  ) as Sort;
  const page = Math.max(1, Number(values.page) || 1);
  const status = values.status as CowHealthStatus | "";

  const [search, setSearch] = useState(values.q);
  useEffect(() => setSearch(values.q), [values.q]);
  useEffect(() => {
    if (search === values.q) return;
    const id = setTimeout(() => update({ q: search, page: null }), 300);
    return () => clearTimeout(id);
  }, [search, values.q, update]);

  const filters = {
    farmId,
    q: values.q || undefined,
    status: status || undefined,
    breed: values.breed || undefined,
    sort,
    page,
    pageSize: PAGE_SIZE,
  };
  const query = useQuery({
    queryKey: qk.animals(farmId, filters),
    queryFn: () => getCows(apiClient, filters),
    enabled: Boolean(farmId),
    placeholderData: keepPreviousData,
  });

  // Breed options come from the whole herd (cached, shared with Farm Detail).
  const everyone = useQuery({
    queryKey: qk.animals(farmId, { all: true }),
    queryFn: () => getCows(apiClient, { farmId, pageSize: 200 }),
    enabled: Boolean(farmId),
  });
  const breeds = useMemo(
    () =>
      [
        ...new Set(
          (everyone.data?.items ?? []).flatMap((c) =>
            c.breed ? [c.breed] : [],
          ),
        ),
      ].sort(),
    [everyone.data],
  );
  const cameras = useCameras(farmId);
  const cameraName = (id?: string) =>
    cameras.data?.find((c) => c.id === id)?.name;

  const hasFilters = Boolean(values.q || status || values.breed);
  const clear = () => {
    setSearch("");
    update({ q: null, status: null, breed: null, page: null });
  };

  const columns: DataTableColumn<Cow>[] = [
    {
      key: "cow",
      header: t("cows.col.cow"),
      render: (c) => (
        <span className="flex items-center gap-3">
          <CowAvatar src={c.photoUrl} />
          <span className="flex flex-col">
            <CowTag tag={c.tagId ?? c.id} className="whitespace-nowrap" />
            {c.bodyNumber && (
              <span className="text-xs text-fg-muted">
                {t("cows.bodyNumber", { number: c.bodyNumber })}
              </span>
            )}
          </span>
        </span>
      ),
    },
    {
      key: "health",
      header: t("cows.col.health"),
      render: (c) => <HealthChip status={c.healthStatus} />,
    },
    {
      key: "weight",
      header: t("cows.col.weight"),
      numeric: true,
      render: (c) =>
        c.currentWeightKg === undefined ? (
          <span aria-label={t("common.noData")}>—</span>
        ) : (
          <span className="inline-flex flex-col items-end whitespace-nowrap">
            <span className="font-mono tabular-nums">
              {f.weight(c.currentWeightKg)}
            </span>
            <WeightChange pct={c.weightChange7dPct} />
          </span>
        ),
    },
    {
      key: "age",
      header: t("cows.col.age"),
      render: (c) => (
        <span className="whitespace-nowrap">{age(c.birthDate)}</span>
      ),
    },
    {
      key: "breed",
      header: t("cows.col.breed"),
      render: (c) => c.breed ?? "—",
    },
    {
      key: "color",
      header: t("cows.col.color"),
      render: (c) => c.color ?? "—",
    },
    {
      key: "seen",
      header: t("cows.col.lastSeen"),
      render: (c) => (
        <span className="flex flex-col">
          <TimeValue value={c.lastSeenAt} />
          <span className="text-xs text-fg-muted">
            {cameraName(c.lastSeenCameraId)}
          </span>
        </span>
      ),
    },
    {
      key: "today",
      header: t("cows.col.today"),
      render: (c) =>
        c.todayMinutes ? (
          <ActivityBar minutes={c.todayMinutes} className="w-24" />
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        ),
    },
  ];

  const total = query.data?.total ?? 0;

  return (
    <>
      <PageHeader
        title={t("nav.cows")}
        description={
          farm ? t("cows.description", { farm: farm.name }) : undefined
        }
        badge={<ReadOnlyBadge />}
        actions={
          <SegmentedControl<View>
            aria-label={t("cows.viewLabel")}
            value={view}
            onChange={(v) => update({ view: v })}
            options={[
              { value: "table", label: t("cows.view.table") },
              { value: "grid", label: t("cows.view.grid") },
            ]}
          />
        }
      />

      <div className="mb-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-72">
            <SearchInput
              value={search}
              onChange={setSearch}
              aria-label={t("cows.searchLabel")}
              placeholder={t("cows.searchLabel")}
              clearLabel={t("common.clearSearch")}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label={t("vitals.healthFilter")}
              value={status}
              onChange={(e) => update({ status: e.target.value, page: null })}
            >
              <option value="">{t("vitals.allHealth")}</option>
              <option value="healthy">{t("status.healthy")}</option>
              <option value="unknown">{t("status.unknown")}</option>
              <option value="suspected">{t("status.suspected")}</option>
              <option value="sick">{t("status.sick")}</option>
            </Select>
          </div>
          <div className="w-48">
            <Select
              aria-label={t("cows.breedFilter")}
              value={values.breed}
              onChange={(e) => update({ breed: e.target.value, page: null })}
            >
              <option value="">{t("cows.allBreeds")}</option>
              {breeds.map((b) => (
                <option key={b} value={b}>
                  {b}
                </option>
              ))}
            </Select>
          </div>
          <div className="w-60">
            <Select
              aria-label={t("cows.sortLabel")}
              value={sort}
              onChange={(e) => update({ sort: e.target.value, page: null })}
            >
              {SORTS.map((s) => (
                <option key={s} value={s}>
                  {t(`cows.sort.${s}`)}
                </option>
              ))}
            </Select>
          </div>
          {hasFilters && (
            <Button variant="ghost" onClick={clear}>
              {t("common.clearFilters")}
            </Button>
          )}
        </div>
        <p aria-live="polite" className="text-sm text-fg-muted">
          {query.data ? t("common.resultCount", { count: total }) : "\u00a0"}
        </p>
      </div>

      {view === "table" ? (
        <DataTable
          caption={t("nav.cows")}
          columns={columns}
          rows={query.data?.items ?? []}
          getRowId={(c) => c.id}
          onRowClick={(c) => navigate(paths.cow(c.id))}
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
          emptyIcon={Tag}
          emptyMessage={hasFilters ? t("cows.emptyTitle") : t("cows.emptyHerd")}
          emptyDescription={
            hasFilters ? t("cows.emptyBody") : t("cows.emptyHerdBody")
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
                  total,
                  onPageChange: (p) => update({ page: String(p) }),
                }
              : undefined
          }
        />
      ) : (
        <QueryState
          query={query}
          skeleton={<GridSkeleton />}
          isEmpty={(d) => d.items.length === 0}
          empty={
            <p className="text-sm text-fg-muted">
              {hasFilters ? t("cows.emptyTitle") : t("cows.emptyHerd")}
            </p>
          }
        >
          {(data) => (
            <ul className="grid grid-cols-[repeat(auto-fill,minmax(240px,1fr))] gap-4">
              {data.items.map((c) => (
                <li
                  key={c.id}
                  className="[content-visibility:auto] [contain-intrinsic-size:auto_260px]"
                >
                  <button
                    type="button"
                    onClick={() => navigate(paths.cow(c.id))}
                    className="flex w-full flex-col overflow-hidden rounded-card border border-line bg-surface text-start transition-colors duration-150 ease-standard hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {c.photoUrl ? (
                      <AuthImage
                        src={c.photoUrl}
                        alt=""
                        loading="lazy"
                        className="aspect-[4/3] w-full bg-raised object-cover"
                        fallback={
                          <CowAvatar className="aspect-[4/3] h-auto w-full rounded-none" />
                        }
                      />
                    ) : (
                      <CowAvatar className="aspect-[4/3] h-auto w-full rounded-none" />
                    )}
                    <span className="flex flex-col gap-2 p-3">
                      <span className="flex items-center justify-between gap-2">
                        <CowTag tag={c.tagId ?? c.id} />
                        <HealthChip status={c.healthStatus} />
                      </span>
                      <span className="font-mono text-sm tabular-nums text-fg-muted">
                        {c.currentWeightKg !== undefined
                          ? f.weight(c.currentWeightKg)
                          : "—"}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </QueryState>
      )}
    </>
  );
}
