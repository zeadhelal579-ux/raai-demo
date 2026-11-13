import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CircleCheck } from "lucide-react";
import {
  Button,
  EmptyState,
  PageHeader,
  SearchInput,
  Select,
  Skeleton,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@raai/ui";
import type { AlertStatus, HealthAlert } from "@raai/types";
import { QueryState } from "../../app/data/QueryState";
import { useAlerts } from "../../app/data/queries";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { useFormat } from "../common/useFormat";
import { useSearchState } from "../common/useSearchState";
import { AlertCard } from "./AlertCard";
import { ReviewDrawer } from "./ReviewDrawer";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

const TABS: AlertStatus[] = [
  "pending_review",
  "confirmed",
  "rejected",
  "follow_up",
];
const DEFAULTS = { status: "pending_review", q: "", level: "", open: "" };

function AlertsSkeleton() {
  return (
    <div
      className="grid grid-cols-1 [&>*]:min-w-0 gap-4 xl:grid-cols-2"
      aria-hidden="true"
    >
      {[0, 1, 2, 3].map((i) => (
        <Skeleton key={i} className="h-52 w-full rounded-card" />
      ))}
    </div>
  );
}

function sortAlerts(alerts: HealthAlert[]): HealthAlert[] {
  return alerts.toSorted(
    (a, b) =>
      (a.level === "sick" ? 0 : 1) - (b.level === "sick" ? 0 : 1) ||
      b.detectedAt.localeCompare(a.detectedAt),
  );
}

/**
 * The vet-confirmation queue (spec §7.6.2, DEC-26). Suspected and sick cows
 * wait in "Pending review" until a vet confirms, rejects or schedules a
 * follow-up. Farm users see the same cases read-only.
 */
export default function AlertsPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const caps = useCapabilities();
  const { farm } = useActiveFarm();
  const farmId = farm?.id ?? "";
  useDocumentTitle(t("nav.healthAlerts"));

  const { values, update } = useSearchState(DEFAULTS);
  const status = (
    TABS.includes(values.status as AlertStatus)
      ? values.status
      : "pending_review"
  ) as AlertStatus;
  const query = useAlerts(farmId);

  const [search, setSearch] = useState(values.q);
  useEffect(() => setSearch(values.q), [values.q]);
  useEffect(() => {
    if (search === values.q) return;
    const id = setTimeout(() => update({ q: search }), 300);
    return () => clearTimeout(id);
  }, [search, values.q, update]);

  const counts = useMemo(() => {
    const out: Record<AlertStatus, number> = {
      pending_review: 0,
      confirmed: 0,
      rejected: 0,
      follow_up: 0,
    };
    for (const a of query.data ?? []) out[a.status]++;
    return out;
  }, [query.data]);

  const visible = useMemo(() => {
    const q = values.q.trim().toLowerCase();
    return sortAlerts(
      (query.data ?? []).filter(
        (a) =>
          a.status === status &&
          (!values.level || a.level === values.level) &&
          (!q || a.tagId.toLowerCase().includes(q)),
      ),
    );
  }, [query.data, status, values.level, values.q]);

  const hasFilters = Boolean(values.q || values.level);
  const clear = () => {
    setSearch("");
    update({ q: null, level: null });
  };
  const readOnly = !caps.reviewAlerts;

  return (
    <>
      <PageHeader
        title={t("nav.healthAlerts")}
        description={
          readOnly ? t("alerts.descriptionReadOnly") : t("alerts.description")
        }
        badge={<ReadOnlyBadge />}
      />

      <Tabs value={status} onValueChange={(v) => update({ status: v })}>
        <TabsList aria-label={t("alerts.tabsLabel")} className="mb-4 flex-wrap">
          {TABS.map((s) => (
            <TabsTrigger key={s} value={s}>
              {t(`alerts.tab.${s}`)}
              <span className="ms-2 rounded-full bg-control px-1.5 text-xs tabular-nums text-fg-muted">
                {query.data ? f.number(counts[s]) : "—"}
              </span>
            </TabsTrigger>
          ))}
        </TabsList>

        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-64">
            <SearchInput
              value={search}
              onChange={setSearch}
              aria-label={t("alerts.searchLabel")}
              placeholder={t("alerts.searchLabel")}
              clearLabel={t("common.clearSearch")}
            />
          </div>
          <div className="w-44">
            <Select
              aria-label={t("alerts.levelFilter")}
              value={values.level}
              onChange={(e) => update({ level: e.target.value })}
            >
              <option value="">{t("alerts.allLevels")}</option>
              <option value="suspected">{t("status.suspected")}</option>
              <option value="sick">{t("status.sick")}</option>
            </Select>
          </div>
          {hasFilters && (
            <Button variant="ghost" onClick={clear}>
              {t("common.clearFilters")}
            </Button>
          )}
          <p aria-live="polite" className="ms-auto text-sm text-fg-muted">
            {query.data
              ? t("common.resultCount", { count: visible.length })
              : ""}
          </p>
        </div>

        <TabsContent value={status}>
          <QueryState
            query={query}
            skeleton={<AlertsSkeleton />}
            isEmpty={() => visible.length === 0}
            empty={
              status === "pending_review" && !hasFilters ? (
                <EmptyState
                  icon={CircleCheck}
                  title={t("dashboard.noCasesTitle")}
                  description={t("dashboard.noCasesBody")}
                />
              ) : (
                <EmptyState
                  icon={CircleCheck}
                  title={t("alerts.emptyOtherTitle")}
                  description={t("alerts.emptyOtherBody", {
                    status: t(`alerts.tab.${status}`),
                  })}
                  action={
                    hasFilters ? (
                      <Button variant="secondary" onClick={clear}>
                        {t("common.clearFilters")}
                      </Button>
                    ) : undefined
                  }
                />
              )
            }
          >
            {() => (
              <ul className="grid grid-cols-1 [&>*]:min-w-0 gap-4 xl:grid-cols-2">
                {visible.map((alert) => (
                  <li key={alert.id}>
                    <AlertCard
                      alert={alert}
                      onReview={(id) => update({ open: id })}
                    />
                  </li>
                ))}
              </ul>
            )}
          </QueryState>
        </TabsContent>
      </Tabs>

      {values.open && (
        <ReviewDrawer
          key={values.open}
          alertId={values.open}
          farmId={farmId}
          onClose={() => update({ open: null })}
        />
      )}
    </>
  );
}
