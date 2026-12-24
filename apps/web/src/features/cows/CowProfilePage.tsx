import { Suspense, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CircleCheck, NotebookPen, Tag } from "lucide-react";
import {
  Button,
  Card,
  EmptyState,
  PageHeader,
  Skeleton,
  StatCard,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  useToast,
} from "@raai/ui";
import {
  addCowNote,
  getAnimal,
  getCowTimeline,
  getDailyActivity,
  getGrowthCurve,
} from "@raai/api-client";
import type {
  ActivityKey,
  Cow,
  CowTimelineEvent,
  GrowthCurvePoint,
} from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { QueryState } from "../../app/data/QueryState";
import { useCameras } from "../../app/data/queries";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { ACTIVITY_ORDER } from "../common/activity";
import { ActivityBar, ActivityLegend } from "../common/ActivityBar";
import { ActivityCell } from "../common/ActivityCell";
import { AuthImage } from "../common/AuthImage";
import { CowAvatar } from "../common/CowIdentity";
import { HealthChip } from "../common/HealthChip";
import { TimeValue } from "../common/TimeValue";
import { LineTrendChart } from "../common/lazyCharts";
import { useCrumbProps } from "../common/crumbs";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { useSearchState } from "../common/useSearchState";
import { useAge } from "./age";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

type Tab = "overview" | "activity" | "history" | "notes";
const TABS: Tab[] = ["overview", "activity", "history", "notes"];

function pctChange(
  series: GrowthCurvePoint[],
  daysAgo: number,
): number | undefined {
  const latest = series.at(-1);
  if (!latest) return undefined;
  const cutoff = Date.parse(`${latest.date}T00:00:00Z`) - daysAgo * 86_400_000;
  const now = latest.weightKg;
  // Real observation series can skip days; array positions are not calendar days.
  const then = series.findLast(
    (point) => Date.parse(`${point.date}T00:00:00Z`) <= cutoff,
  )?.weightKg;
  if (now === undefined || then === undefined || then === 0) return undefined;
  return ((now - then) / then) * 100;
}

function Facts({ cow }: { cow: Cow }) {
  const { t } = useTranslation();
  const f = useFormat();
  const age = useAge();
  const cameras = useCameras(cow.farmId);
  const camera = cameras.data?.find((c) => c.id === cow.lastSeenCameraId);
  const rows: Array<[string, React.ReactNode]> = [
    [t("cows.sex"), cow.sex ? t(`cows.${cow.sex}`) : "—"],
    [t("cows.col.breed"), cow.breed ?? "—"],
    [t("cows.col.color"), cow.color ?? "—"],
    [
      t("cows.birthDate"),
      cow.birthDate ? `${f.date(cow.birthDate)} · ${age(cow.birthDate)}` : "—",
    ],
    [t("cows.pen"), cow.penName ?? "—"],
    [
      t("cows.col.lastSeen"),
      <span key="seen">
        <TimeValue value={cow.lastSeenAt} />
        {camera && <span className="text-fg-muted"> · {camera.name}</span>}
      </span>,
    ],
    [
      t("cows.currentWeight"),
      cow.currentWeightKg !== undefined ? (
        <span key="w" className="font-mono tabular-nums">
          {f.weight(cow.currentWeightKg)}
          {cow.weightChange7dPct !== undefined && (
            <span className="ms-2 text-xs text-fg-muted">
              {cow.weightChange7dPct > 0 ? "+" : ""}
              {cow.weightChange7dPct.toFixed(1)}%
            </span>
          )}
        </span>
      ) : (
        "—"
      ),
    ],
  ];
  return (
    <dl className="grid grid-cols-1 [&>*]:min-w-0 gap-x-8 gap-y-3 sm:grid-cols-2 xl:grid-cols-3">
      {rows.map(([label, value]) => (
        <div key={label}>
          <dt className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
            {label}
          </dt>
          <dd className="mt-0.5 text-sm text-fg">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Overview({ cow }: { cow: Cow }) {
  const { t } = useTranslation();
  const f = useFormat();
  const growth = useQuery({
    queryKey: qk.growth(cow.id, 90),
    queryFn: () => getGrowthCurve(apiClient, cow.id, 90),
  });
  return (
    <div className="grid grid-cols-1 [&>*]:min-w-0 gap-4 lg:grid-cols-3">
      <Card className="p-5 lg:col-span-2">
        <h2 className="mb-3 text-lg font-semibold text-fg">
          {t("cows.growthTitle")}
        </h2>
        <QueryState
          query={growth}
          skeleton={<Skeleton className="h-60 w-full" />}
        >
          {(series) => (
            <Suspense fallback={<Skeleton className="h-60 w-full" />}>
              <LineTrendChart
                data={series.map((p) => ({
                  date: p.date,
                  weightKg: p.weightKg,
                }))}
                xKey="date"
                series={[
                  {
                    key: "weightKg",
                    name: t("vitals.weight"),
                    tone: "primary",
                  },
                ]}
                ariaLabel={t("cows.growthTitle")}
                formatX={(d) => f.date(d)}
                formatValue={(n) => f.weight(n)}
              />
            </Suspense>
          )}
        </QueryState>
      </Card>
      <div className="flex flex-col gap-4">
        <StatCard
          label={t("cows.currentWeight")}
          value={
            cow.currentWeightKg !== undefined
              ? f.weight(cow.currentWeightKg)
              : undefined
          }
          missingLabel={t("common.noData")}
        />
        <div className="grid grid-cols-2 gap-4">
          {([7, 30] as const).map((days) => {
            const pct = growth.data ? pctChange(growth.data, days) : undefined;
            return (
              <StatCard
                key={days}
                label={t(
                  days === 7 ? "cows.sevenDayChange" : "cows.thirtyDayChange",
                )}
                value={
                  pct === undefined
                    ? undefined
                    : `${pct > 0 ? "+" : ""}${pct.toFixed(1)}%`
                }
                tone={pct !== undefined && pct < -3 ? "warn" : "neutral"}
                isLoading={growth.isPending}
                missingLabel={t("common.noData")}
              />
            );
          })}
        </div>
        {cow.photoUrl && (
          <Card className="overflow-hidden">
            <AuthImage
              src={cow.photoUrl}
              alt=""
              className="aspect-[4/3] w-full bg-raised object-cover"
            />
            <p className="p-3 text-xs text-fg-muted">
              {t(
                __MOCKS__ && cow.photoUrl.startsWith("/mock-media/cattle/")
                  ? "cows.breedReferencePhoto"
                  : "cows.latestPicture",
              )}
            </p>
          </Card>
        )}
      </div>
    </div>
  );
}

function DailyActivityTab({ cow }: { cow: Cow }) {
  const { t } = useTranslation();
  const f = useFormat();
  const query = useQuery({
    queryKey: qk.activity(cow.id, 7),
    queryFn: () => getDailyActivity(apiClient, cow.id, 7),
  });
  return (
    <Card className="p-5">
      <h2 className="mb-3 text-lg font-semibold text-fg">
        {t("cows.activityTitle")}
      </h2>
      <QueryState query={query} skeleton={<Skeleton className="h-64 w-full" />}>
        {(days) => (
          <div className="flex flex-col gap-4">
            <div
              className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
              tabIndex={0}
              role="region"
              aria-label={t("cows.activityTable", { tag: cow.tagId })}
            >
              <table className="w-full min-w-[640px] text-sm">
                <caption className="sr-only">
                  {t("cows.activityTable", { tag: cow.tagId })}
                </caption>
                <thead>
                  <tr className="text-xs uppercase tracking-wider text-fg-muted">
                    <th
                      scope="col"
                      className="py-2 pe-3 text-start font-semibold"
                    >
                      {t("vitals.date")}
                    </th>
                    <th
                      scope="col"
                      className="py-2 pe-3 text-start font-semibold"
                      style={{ width: "20%" }}
                    >
                      <span className="sr-only">{t("vitals.dayShare")}</span>
                    </th>
                    {ACTIVITY_ORDER.map((k: ActivityKey) => (
                      <th
                        key={k}
                        scope="col"
                        className="py-2 ps-3 text-end font-semibold"
                      >
                        {t(`activity.${k}`)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {days.toReversed().map((day) => (
                    <tr key={day.date} className="border-t border-line">
                      <th
                        scope="row"
                        className="whitespace-nowrap py-3 pe-3 text-start font-medium tabular-nums text-fg"
                      >
                        {f.date(day.date)}
                      </th>
                      <td className="py-3 pe-3">
                        <ActivityBar
                          minutes={Object.fromEntries(
                            day.activities.map((a) => [a.key, a.minutes]),
                          )}
                        />
                      </td>
                      {ACTIVITY_ORDER.map((k) => {
                        const reading = day.activities.find((a) => a.key === k);
                        return (
                          <td key={k} className="py-3 ps-3 text-end">
                            {reading ? <ActivityCell reading={reading} /> : "—"}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <ActivityLegend />
          </div>
        )}
      </QueryState>
    </Card>
  );
}

function HistoryTab({ cowId }: { cowId: string }) {
  const { t } = useTranslation();
  const paths = usePaths();
  const timeline = useQuery({
    queryKey: qk.timeline(cowId),
    queryFn: () => getCowTimeline(apiClient, cowId, 50),
  });
  const isHistoryEvent = (e: CowTimelineEvent) =>
    e.kind === "alert" || e.kind === "assessment" || e.kind === "weighing";
  return (
    <Card className="p-5">
      <QueryState
        query={timeline}
        skeleton={<Skeleton className="h-48 w-full" />}
        isEmpty={(events) => !events.some(isHistoryEvent)}
        empty={
          <EmptyState
            icon={CircleCheck}
            title={t("cows.historyEmptyTitle")}
            description={t("cows.historyEmptyBody")}
          />
        }
      >
        {(events) => (
          <ol className="flex flex-col gap-4 border-s border-line ps-5">
            {events.filter(isHistoryEvent).map((e) => (
              <li key={e.id} className="relative">
                <span
                  className={`absolute -start-[1.65rem] top-1.5 size-2.5 rounded-full ${
                    e.kind === "alert"
                      ? "bg-warning"
                      : e.kind === "assessment"
                        ? "bg-primary"
                        : "bg-fg-subtle"
                  }`}
                  aria-hidden="true"
                />
                <p className="text-xs text-fg-muted">
                  {t(`cows.timelineKind.${e.kind}`)} ·{" "}
                  <TimeValue value={e.occurredAt} />
                  {e.authorName && ` · ${t("cows.by", { name: e.authorName })}`}
                </p>
                <p className="text-sm font-medium text-fg">{e.title}</p>
                {e.description && (
                  <p className="text-sm text-fg-muted">{e.description}</p>
                )}
                {e.reportId && (
                  <Link
                    to={paths.report(e.reportId)}
                    className="text-sm font-medium text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    {t("dashboard.viewReport")}
                  </Link>
                )}
              </li>
            ))}
          </ol>
        )}
      </QueryState>
    </Card>
  );
}

function NotesTab({ cow }: { cow: Cow }) {
  const { t } = useTranslation();
  const caps = useCapabilities();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [text, setText] = useState("");
  const [error, setError] = useState<string>();
  const timeline = useQuery({
    queryKey: [...qk.timeline(cow.id), "note"],
    queryFn: () => getCowTimeline(apiClient, cow.id, 50, "note"),
  });

  const add = useMutation({
    mutationFn: (value: string) => addCowNote(apiClient, cow.id, value),
    onSuccess: () => {
      setText("");
      pushToast({ tone: "success", title: t("cows.noteAdded") });
      void queryClient.invalidateQueries({ queryKey: qk.timeline(cow.id) });
    },
    onError: () => pushToast({ tone: "danger", title: t("cows.noteError") }),
  });

  const submit = () => {
    if (!text.trim()) {
      setError(t("cows.noteRequired"));
      return;
    }
    setError(undefined);
    add.mutate(text.trim());
  };

  return (
    <div className="flex flex-col gap-4">
      {caps.addVetNotes && (
        <Card className="flex flex-col gap-3 p-5">
          <label htmlFor="cow-note" className="text-sm font-medium text-fg">
            {t("cows.noteLabel")}
          </label>
          <Textarea
            id="cow-note"
            rows={3}
            value={text}
            onChange={(e) => setText(e.target.value)}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "cow-note-error" : undefined}
          />
          {error && (
            <p id="cow-note-error" role="alert" className="text-sm text-danger">
              {error}
            </p>
          )}
          <Button
            className="self-start"
            loading={add.isPending}
            onClick={submit}
          >
            {t("cows.addNote")}
          </Button>
        </Card>
      )}
      <Card className="p-5">
        <QueryState
          query={timeline}
          skeleton={<Skeleton className="h-32 w-full" />}
          isEmpty={(events) => !events.some((e) => e.kind === "note")}
          empty={
            <EmptyState
              icon={NotebookPen}
              title={t("cows.notesEmptyTitle")}
              description={t("cows.notesEmptyBody")}
            />
          }
        >
          {(events: CowTimelineEvent[]) => (
            <ul className="flex flex-col divide-y divide-line">
              {events
                .filter((e) => e.kind === "note")
                .map((e) => (
                  <li key={e.id} className="py-3 first:pt-0 last:pb-0">
                    <p className="text-xs text-fg-muted">
                      {e.authorName &&
                        `${t("cows.by", { name: e.authorName })} · `}
                      <TimeValue value={e.occurredAt} />
                    </p>
                    <p className="mt-1 whitespace-pre-wrap text-sm text-fg">
                      {e.description}
                    </p>
                  </li>
                ))}
            </ul>
          )}
        </QueryState>
      </Card>
    </div>
  );
}

/** A cow's profile: identity, growth, daily activity, health history and notes (spec §7.6.3). */
export default function CowProfilePage() {
  const { t } = useTranslation();
  const paths = usePaths();
  const crumbs = useCrumbProps();
  const { cowId = "" } = useParams();
  const { values, update } = useSearchState({ tab: "overview" });
  const tab = (
    TABS.includes(values.tab as Tab) ? values.tab : "overview"
  ) as Tab;

  const cow = useQuery({
    queryKey: qk.animal(cowId),
    queryFn: () => getAnimal(apiClient, cowId),
    enabled: Boolean(cowId),
    retry: false,
  });
  const tag = cow.data?.tagId ?? "…";
  useDocumentTitle(cow.data?.tagId ?? t("nav.cows"));

  if (cow.isError && !cow.data) {
    return (
      <>
        <PageHeader title={t("nav.cows")} />
        <EmptyState
          icon={Tag}
          title={t("cows.notFoundTitle")}
          description={t("cows.notFoundBody")}
          action={
            <Button asChild variant="secondary">
              <Link to={paths.cows}>{t("cows.backToList")}</Link>
            </Button>
          }
        />
      </>
    );
  }

  return (
    <>
      <PageHeader
        title={tag}
        description={
          cow.data?.bodyNumber
            ? t("cows.bodyNumber", { number: cow.data.bodyNumber })
            : undefined
        }
        breadcrumbs={[
          { label: t("nav.cows"), href: paths.cows },
          { label: tag },
        ]}
        {...crumbs}
        badge={
          <>
            {cow.data ? <HealthChip status={cow.data.healthStatus} /> : null}
            <ReadOnlyBadge />
          </>
        }
        actions={
          cow.data && (
            <div className="flex flex-wrap gap-3">
              <Button asChild variant="secondary">
                <Link
                  to={`${paths.screen}?cameraId=${cow.data.lastSeenCameraId ?? ""}`}
                >
                  {t("cows.openInScreen")}
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link
                  to={`${paths.reports}?tag=${encodeURIComponent(cow.data.tagId ?? "")}`}
                >
                  {t("cows.viewReports")}
                </Link>
              </Button>
            </div>
          )
        }
      />

      <Card className="mb-6 flex flex-col gap-5 p-5 sm:flex-row">
        {cow.data ? (
          <CowAvatar src={cow.data.photoUrl} className="size-24 sm:size-24" />
        ) : (
          <Skeleton className="size-24" />
        )}
        <div className="flex-1">
          {cow.data ? (
            <Facts cow={cow.data} />
          ) : (
            <Skeleton className="h-24 w-full" />
          )}
        </div>
      </Card>

      {cow.data && (
        <Tabs value={tab} onValueChange={(v) => update({ tab: v })}>
          <TabsList aria-label={t("cows.tabsLabel")} className="mb-4 flex-wrap">
            {TABS.map((k) => (
              <TabsTrigger key={k} value={k}>
                {t(`cows.tab.${k}`)}
              </TabsTrigger>
            ))}
          </TabsList>
          <TabsContent value="overview">
            <Overview cow={cow.data} />
          </TabsContent>
          <TabsContent value="activity">
            <DailyActivityTab cow={cow.data} />
          </TabsContent>
          <TabsContent value="history">
            <HistoryTab cowId={cow.data.id} />
          </TabsContent>
          <TabsContent value="notes">
            <NotesTab cow={cow.data} />
          </TabsContent>
        </Tabs>
      )}
    </>
  );
}
