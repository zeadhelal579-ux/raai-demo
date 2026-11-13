import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  ChevronDown,
  Download,
  FileText,
  Mail,
  Printer,
  Share2,
  Star,
  Copy,
} from "lucide-react";
import {
  Badge,
  Button,
  Card,
  Dialog,
  DialogContent,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  EmptyState,
  PageHeader,
  Skeleton,
  cn,
  useToast,
} from "@raai/ui";
import { downloadReportPdf, getReport } from "@raai/api-client";
import type { CowReport } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { QueryState } from "../../app/data/QueryState";
import { useActiveFarm } from "../../app/hooks/useActiveFarm";
import { useCapabilities } from "../../app/hooks/useCapabilities";
import { useDocumentTitle } from "../../app/hooks/useDocumentTitle";
import { formatHoursMinutes } from "../common/activity";
import { ActivityCell } from "../common/ActivityCell";
import { CowTag } from "../common/CowIdentity";
import { TimeValue } from "../common/TimeValue";
import { useCrumbProps } from "../common/crumbs";
import { useFormat } from "../common/useFormat";
import { usePaths } from "../common/useCowPath";
import { useAge } from "../cows/age";
import { REASON_ICON } from "../alerts/reasonIcons";
import { useReasonText } from "../alerts/useReasonText";
import { downloadBlob, downloadReportCsv } from "./exportCsv";
import { useReportTitle } from "./reportTitle";
import { useSaveReport } from "./useSaveReport";
import { ReadOnlyBadge } from "../common/ReadOnlyBadge";

const LEVEL_TONE = {
  info: "info",
  warning: "warn",
  critical: "danger",
} as const;

/** A printable report section; rows never split across pages (spec §6.9). */
function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="break-inside-avoid border-t border-line pt-5"
    >
      <h2 id={id} className="mb-3 text-lg font-semibold text-fg">
        {title}
      </h2>
      {children}
    </section>
  );
}

function ReportBody({ report }: { report: CowReport }) {
  const { t } = useTranslation();
  const f = useFormat();
  const age = useAge();
  const reasonText = useReasonText();
  const [enlarged, setEnlarged] = useState<string | null>(null);
  const cow = report.cow;

  const cowFacts: Array<[string, React.ReactNode]> = cow
    ? [
        [t("cows.col.cow"), <CowTag key="t" tag={cow.tagId} />],
        [t("cows.bodyNumberLabel"), cow.bodyNumber ?? "—"],
        [t("cows.col.breed"), cow.breed ?? "—"],
        [t("cows.col.color"), cow.color ?? "—"],
        [t("cows.sex"), cow.sex ? t(`cows.${cow.sex}`) : "—"],
        [t("cows.col.age"), age(cow.birthDate)],
        [t("cows.pen"), cow.penName ?? "—"],
        [
          t("vitals.weight"),
          cow.weightKg !== undefined ? f.weight(cow.weightKg) : "—",
        ],
      ]
    : [];

  return (
    <div className="flex flex-col gap-6">
      <Section id="rp-summary" title={t("reports.detail.summary")}>
        {/* The report is written in Arabic whatever the UI language (spec §7.7). */}
        <p
          dir="auto"
          lang="ar"
          className="whitespace-pre-wrap text-base leading-8 text-fg"
        >
          {report.summaryAr}
        </p>
      </Section>

      {cow && (
        <Section id="rp-cow" title={t("reports.detail.cowDetails")}>
          <dl className="grid grid-cols-1 [&>*]:min-w-0 gap-x-8 gap-y-3 sm:grid-cols-2 lg:grid-cols-4">
            {cowFacts.map(([label, value]) => (
              <div key={label}>
                <dt className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                  {label}
                </dt>
                <dd className="mt-0.5 text-sm text-fg">{value}</dd>
              </div>
            ))}
          </dl>
        </Section>
      )}

      {report.findings.length > 0 && (
        <Section id="rp-findings" title={t("reports.detail.findings")}>
          <ul className="flex flex-col gap-2">
            {report.findings.map((finding, i) => {
              const Icon = REASON_ICON[finding.code];
              return (
                <li key={i} className="flex items-start gap-2 text-sm text-fg">
                  <Icon
                    className="mt-0.5 size-4 shrink-0 text-warning"
                    aria-hidden="true"
                  />
                  {reasonText(finding)}
                </li>
              );
            })}
          </ul>
        </Section>
      )}

      {report.vitals && report.vitals.length > 0 && (
        <Section id="rp-vitals" title={t("reports.detail.vitals")}>
          <div
            className="overflow-x-auto focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
            tabIndex={0}
            role="region"
            aria-label={t("vitals.activitiesTable")}
          >
            <table className="w-full min-w-[420px] text-sm">
              <caption className="sr-only">
                {t("vitals.activitiesTable")}
              </caption>
              <thead>
                <tr className="text-xs uppercase tracking-wider text-fg-muted">
                  <th
                    scope="col"
                    className="py-2 pe-3 text-start font-semibold"
                  >
                    {t("vitals.activity")}
                  </th>
                  <th scope="col" className="py-2 pe-3 text-end font-semibold">
                    {t("vitals.duration")}
                  </th>
                  <th
                    scope="col"
                    className="py-2 pe-3 text-start font-semibold"
                  >
                    {t("vitals.statusCol")}
                  </th>
                  <th scope="col" className="py-2 text-end font-semibold">
                    {t("vitals.normalRange")}
                  </th>
                </tr>
              </thead>
              <tbody>
                {report.vitals.map((v) => (
                  <tr
                    key={v.key}
                    className="break-inside-avoid border-t border-line"
                  >
                    <th
                      scope="row"
                      className="py-2 pe-3 text-start font-medium text-fg"
                    >
                      {t(`activity.${v.key}`)}
                    </th>
                    <td className="py-2 pe-3 text-end">
                      <ActivityCell reading={v} />
                    </td>
                    <td
                      className={cn(
                        "py-2 pe-3",
                        v.status === "normal"
                          ? "text-fg-muted"
                          : "text-warning",
                      )}
                    >
                      {t(`status.${v.status}`)}
                    </td>
                    <td className="py-2 text-end font-mono text-xs tabular-nums text-fg-muted">
                      {formatHoursMinutes(v.referenceMinMinutes)}–
                      {formatHoursMinutes(v.referenceMaxMinutes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <Section id="rp-timeline" title={t("reports.detail.timeline")}>
        <ol className="flex flex-col gap-3 border-s border-line ps-5">
          {report.timeline.map((entry, i) => (
            <li key={i} className="relative break-inside-avoid">
              <span
                className="absolute -start-[1.65rem] top-1.5 size-2.5 rounded-full bg-primary"
                aria-hidden="true"
              />
              <p className="text-xs text-fg-muted">
                <TimeValue value={entry.at} />
              </p>
              <p className="text-sm font-medium text-fg">
                <bdi>{entry.label}</bdi>
              </p>
              {entry.detail && (
                <p className="text-sm text-fg-muted">
                  <bdi>{entry.detail}</bdi>
                </p>
              )}
            </li>
          ))}
        </ol>
      </Section>

      <Section id="rp-assessment" title={t("reports.detail.assessment")}>
        {report.assessment ? (
          <dl className="grid grid-cols-1 [&>*]:min-w-0 gap-x-8 gap-y-3 sm:grid-cols-2">
            {(
              [
                [t("alerts.diagnosis"), report.assessment.diagnosis],
                [t("alerts.treatmentPlan"), report.assessment.treatmentPlan],
                [
                  t("reports.detail.followUpAppointment"),
                  report.assessment.followUpAt
                    ? f.dateTime(report.assessment.followUpAt)
                    : undefined,
                ],
                [t("alerts.note"), report.assessment.note],
                [
                  t("reports.detail.decidedBy"),
                  `${report.assessment.decidedBy} · ${f.dateTime(report.assessment.decidedAt)}`,
                ],
              ] as Array<[string, string | undefined]>
            )
              .filter(([, v]) => v)
              .map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-semibold uppercase tracking-wider text-fg-muted">
                    {label}
                  </dt>
                  <dd className="mt-0.5 text-sm text-fg">{value}</dd>
                </div>
              ))}
          </dl>
        ) : (
          <p className="text-sm text-fg-muted">
            {t("reports.detail.noAssessment")}
          </p>
        )}
      </Section>

      {report.attachments.length > 0 && (
        <Section id="rp-attachments" title={t("reports.detail.attachments")}>
          <ul className="flex flex-wrap gap-3">
            {report.attachments.map((src, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-label={t("reports.detail.enlarge", { n: i + 1 })}
                  onClick={() => setEnlarged(src)}
                  className="overflow-hidden rounded-control border border-line focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <img
                    src={src}
                    alt=""
                    className="h-24 w-40 max-h-[90mm] bg-raised object-cover"
                  />
                </button>
              </li>
            ))}
          </ul>
          <Dialog
            open={enlarged !== null}
            onOpenChange={(open) => !open && setEnlarged(null)}
          >
            {enlarged && (
              <DialogContent
                title={t("reports.detail.attachments")}
                description={report.title}
                closeLabel={t("common.close")}
                className="max-w-3xl"
              >
                <img
                  src={enlarged}
                  alt=""
                  className="w-full rounded-control bg-raised"
                />
              </DialogContent>
            )}
          </Dialog>
        </Section>
      )}

      <footer className="break-inside-avoid border-t border-line pt-4 text-xs text-fg-muted">
        <span className="font-mono">
          {t("reports.detail.reportId")}: {report.id}
        </span>
        {report.modelVersion && (
          <span>
            {" "}
            · {t("reports.detail.model")}: {report.modelVersion}
          </span>
        )}
        <span>
          {" "}
          ·{" "}
          {t("reports.detail.generatedAt", {
            time: f.dateTime(report.createdAt),
          })}
        </span>
      </footer>
    </div>
  );
}

/** One report, everything on it, and the five actions: print, download, share, save (spec §7.7). */
export default function ReportDetailPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const paths = usePaths();
  const crumbs = useCrumbProps();
  const { pushToast } = useToast();
  const caps = useCapabilities();
  const reasonText = useReasonText();
  const reportTitle = useReportTitle();
  const { setSaved } = useSaveReport();
  const { farms } = useActiveFarm();
  const { reportId = "" } = useParams();
  const [pdfLoading, setPdfLoading] = useState(false);

  const query = useQuery({
    queryKey: qk.report(reportId),
    queryFn: () => getReport(apiClient, reportId),
    enabled: Boolean(reportId),
    retry: false,
  });
  const report = query.data;
  const title = report ? reportTitle(report) : t("nav.reports");
  useDocumentTitle(title);

  const downloadPdf = async () => {
    if (!report) return;
    setPdfLoading(true);
    try {
      downloadBlob(
        await downloadReportPdf(apiClient, report.id),
        `raai-report-${report.id}.pdf`,
      );
    } catch {
      pushToast({ tone: "danger", title: t("reports.detail.pdfError") });
    } finally {
      setPdfLoading(false);
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      pushToast({ tone: "success", title: t("reports.detail.linkCopied") });
    } catch {
      pushToast({ tone: "danger", title: t("reports.detail.copyError") });
    }
  };

  const canShare =
    typeof navigator !== "undefined" && typeof navigator.share === "function";

  if (query.isError && !report) {
    return (
      <>
        <PageHeader title={t("nav.reports")} />
        <EmptyState
          icon={FileText}
          title={t("reports.detail.notFoundTitle")}
          description={t("reports.detail.notFoundBody")}
          action={
            <Button asChild variant="secondary">
              <Link to={paths.reports}>
                {t("reports.detail.backToReports")}
              </Link>
            </Button>
          }
        />
      </>
    );
  }

  return (
    <>
      {/* @page cannot live inside @media print; A4 portrait with 16 mm margins (spec section 6.9). */}
      <style>{"@page { size: A4 portrait; margin: 16mm; }"}</style>
      <PageHeader
        title={title}
        breadcrumbs={[
          { label: t("nav.reports"), href: paths.reports },
          { label: title },
        ]}
        {...crumbs}
        badge={<ReadOnlyBadge />}
        actions={
          report && (
            <div className="flex flex-wrap items-center gap-3 print:hidden">
              <Button variant="secondary" onClick={() => window.print()}>
                <Printer className="size-4" aria-hidden="true" />
                {t("reports.detail.print")}
              </Button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary" loading={pdfLoading}>
                    <Download className="size-4" aria-hidden="true" />
                    {t("reports.detail.download")}
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void downloadPdf()}>
                    {t("reports.detail.downloadPdf")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() =>
                      downloadReportCsv(report, {
                        reason: reasonText,
                        activity: (k) => t(`activity.${k}`),
                      })
                    }
                  >
                    {t("reports.detail.downloadCsv")}
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="secondary">
                    <Share2 className="size-4" aria-hidden="true" />
                    {t("reports.detail.share")}
                    <ChevronDown className="size-4" aria-hidden="true" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => void copyLink()}>
                    <Copy className="size-4" aria-hidden="true" />
                    {t("reports.detail.copyLink")}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onSelect={() => {
                      window.location.href = `mailto:?subject=${encodeURIComponent(title)}&body=${encodeURIComponent(window.location.href)}`;
                    }}
                  >
                    <Mail className="size-4" aria-hidden="true" />
                    {t("reports.detail.sendEmail")}
                  </DropdownMenuItem>
                  {canShare && (
                    <DropdownMenuItem
                      onSelect={() =>
                        void navigator
                          .share({ title, url: window.location.href })
                          .catch(() => undefined)
                      }
                    >
                      <Share2 className="size-4" aria-hidden="true" />
                      {t("reports.detail.shareVia")}
                    </DropdownMenuItem>
                  )}
                </DropdownMenuContent>
              </DropdownMenu>
              {caps.viewReports && (
                <Button
                  variant={report.saved ? "primary" : "secondary"}
                  aria-pressed={report.saved}
                  onClick={() => setSaved(report.id, !report.saved)}
                >
                  <Star
                    className={cn("size-4", report.saved && "fill-current")}
                    aria-hidden="true"
                  />
                  {report.saved ? t("reports.saved") : t("reports.save")}
                </Button>
              )}
            </div>
          )
        }
      />

      <Card className="p-6 print:border-0 print:p-0">
        {report && (
          <div className="mb-6 flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={LEVEL_TONE[report.level]} dot>
                {t(`reports.level.${report.level}`)}
              </Badge>
              <Badge tone="neutral">{t(`reports.kind.${report.kind}`)}</Badge>
            </div>
            <p className="text-sm text-fg-muted">
              {t("reports.detail.createdMeta", {
                time: f.dateTime(report.createdAt),
                name: report.createdBy,
              })}
              {" · "}
              {farms.find((x) => x.id === report.farmId)?.name ?? report.farmId}
              {report.tagId && (
                <>
                  {" "}
                  ·{" "}
                  <CowTag
                    tag={report.tagId}
                    to={
                      report.animalId ? paths.cow(report.animalId) : undefined
                    }
                  />
                </>
              )}
            </p>
          </div>
        )}
        <QueryState
          query={query}
          skeleton={<Skeleton className="h-96 w-full" />}
        >
          {(data) => <ReportBody report={data} />}
        </QueryState>
      </Card>
    </>
  );
}
