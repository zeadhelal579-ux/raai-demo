import { useState } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ChevronDown, CircleAlert, CircleCheck } from "lucide-react";
import { Badge, Panel, Skeleton, cn } from "@raai/ui";
import type { ActivityKey, FarmVitalsRow } from "@raai/types";
import { QueryState } from "../../app/data/QueryState";
import { useDailyVitals } from "../../app/data/queries";
import { ACTIVITY_META } from "../common/activity";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { localDateString } from "../common/dates";

/** Exactly these four, in this order (the owner's list, spec §7.4). */
const SHOWN: ActivityKey[] = ["eating", "drinking", "walking", "sleeping"];

function VitalsSkeleton() {
  return (
    <div className="flex flex-col gap-3" aria-hidden="true">
      {SHOWN.map((k) => (
        <Skeleton key={k} className="h-14 w-full" />
      ))}
    </div>
  );
}

function VitalRow({ row }: { row: FarmVitalsRow }) {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const [open, setOpen] = useState(false);
  const meta = ACTIVITY_META[row.key];
  const Icon = meta.icon;
  const low = row.deviations.filter((d) => d.direction === "low").length;
  const high = row.deviations.length - low;
  const deviating = row.deviations.length > 0;
  const normalPct = row.totalCount
    ? (row.normalCount / row.totalCount) * 100
    : 0;
  const deviantPct = row.totalCount
    ? (row.deviations.length / row.totalCount) * 100
    : 0;

  const status = deviating ? (
    <span className="flex items-center gap-1.5 text-sm text-warning">
      <CircleAlert className="size-4 shrink-0" aria-hidden="true" />
      <span>
        {low > 0 && t("dashboard.belowNormal", { count: low })}
        {low > 0 && high > 0 && " · "}
        {high > 0 && t("dashboard.aboveNormal", { count: high })}
      </span>
    </span>
  ) : (
    <span className="flex items-center gap-1.5 text-sm text-primary">
      <CircleCheck className="size-4 shrink-0" aria-hidden="true" />
      {t("dashboard.allNormal")}
    </span>
  );

  const summary = (
    <span className="flex min-w-0 flex-1 flex-col gap-2">
      <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Icon className={cn("size-5 shrink-0", meta.text)} aria-hidden="true" />
        <span className="text-sm font-medium text-fg">
          {t(`activity.${row.key}`)}
        </span>
        <span className="font-mono text-sm tabular-nums text-fg-muted">
          {f.number(row.normalCount)}/{f.number(row.totalCount)}
        </span>
        <span className="ms-auto">{status}</span>
      </span>
      <span
        className="flex h-1.5 w-full overflow-hidden rounded-full bg-raised"
        role="presentation"
      >
        <span
          className="h-full bg-primary"
          style={{ width: `${normalPct}%` }}
        />
        <span
          className="h-full bg-warning"
          style={{ width: `${deviantPct}%` }}
        />
      </span>
    </span>
  );

  return (
    <li className="rounded-control border border-line">
      {deviating ? (
        <button
          type="button"
          aria-expanded={open}
          aria-label={`${t(`activity.${row.key}`)}: ${t("dashboard.expandDeviations")}`}
          onClick={() => setOpen((v) => !v)}
          className="flex min-h-14 w-full items-center gap-3 rounded-control px-3 py-3 text-start transition-colors duration-150 ease-standard hover:bg-raised focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          {summary}
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-fg-muted transition-transform duration-150",
              open && "rotate-180",
            )}
            aria-hidden="true"
          />
        </button>
      ) : (
        <div className="flex min-h-14 items-center gap-3 px-3 py-2">
          {summary}
        </div>
      )}
      {deviating && open && (
        <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-3">
          {row.deviations.slice(0, 5).map((d) => (
            <Link
              key={d.animalId}
              to={paths.cow(d.animalId)}
              className="rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Badge tone="warn" mono>
                {d.tagId}
              </Badge>
            </Link>
          ))}
          {row.deviations.length > 5 && (
            <span className="text-xs text-fg-muted">
              +{f.number(row.deviations.length - 5)}
            </span>
          )}
          {row.deviations.find((d) => d.reportId) && (
            <Link
              to={paths.report(
                row.deviations.find((d) => d.reportId)!.reportId!,
              )}
              className="ms-auto text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {t("dashboard.alertRaised")} · {t("dashboard.viewReport")}
            </Link>
          )}
        </div>
      )}
    </li>
  );
}

/** Did every cow eat, drink, walk and sleep normally? Deviations expand to the cows and their report (spec §7.4, DEC-24). */
export function VitalsCard({ farmId, date }: { farmId: string; date: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  const query = useDailyVitals(farmId, date);
  const isToday = date >= localDateString();
  const [y, m, d] = date.split("-").map(Number);
  const title = isToday
    ? t("dashboard.todaysVitals")
    : t("dashboard.vitalsOn", { date: f.date(new Date(y, m - 1, d)) });

  return (
    <Panel title={title} className="h-full">
      <QueryState query={query} skeleton={<VitalsSkeleton />}>
        {(vitals) => (
          <ul className="flex flex-col gap-2">
            {SHOWN.map((key) => vitals.rows.find((r) => r.key === key))
              .filter((r): r is FarmVitalsRow => r !== undefined)
              .map((row) => (
                <VitalRow key={row.key} row={row} />
              ))}
          </ul>
        )}
      </QueryState>
    </Panel>
  );
}
