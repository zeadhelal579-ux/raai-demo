import type { ActivityKey, AlertReason, CowReport } from "@raai/types";

/**
 * The report as CSV, built in the browser (spec §7.7: no endpoint). UTF-8 with
 * a byte-order mark so Excel opens the Arabic text correctly; columns are
 * `section,key,value`.
 */
export interface CsvText {
  reason: (reason: AlertReason) => string;
  activity: (key: ActivityKey) => string;
}

const BOM = "\uFEFF";

/**
 * A text cell that starts with = + - @ (or a tab / CR) is read by Excel and
 * Sheets as a formula, and a vet's free-text diagnosis or note is exactly
 * that kind of input. A leading apostrophe makes the spreadsheet show it as
 * text. Real numbers are never prefixed, so a negative weight change stays
 * a number.
 */
const FORMULA_START = /^[=+\-@\t\r]/;

function cell(value: string | number | boolean | undefined): string {
  let text = value === undefined ? "" : String(value);
  if (typeof value === "string" && FORMULA_START.test(text)) text = `'${text}`;
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildReportCsv(report: CowReport, text: CsvText): string {
  const rows: Array<[string, string, string | number | boolean | undefined]> = [
    ["meta", "id", report.id],
    ["meta", "kind", report.kind],
    ["meta", "level", report.level],
    ["meta", "title", report.title],
    ["meta", "farm", report.farmId],
    ["meta", "created_at", report.createdAt],
    ["meta", "created_by", report.createdBy],
    ["meta", "saved", report.saved],
    ["meta", "model_version", report.modelVersion],
    ["summary", "text", report.summaryAr],
  ];
  if (report.cow) {
    rows.push(
      ["cow", "tag", report.cow.tagId],
      ["cow", "body_number", report.cow.bodyNumber],
      ["cow", "breed", report.cow.breed],
      ["cow", "color", report.cow.color],
      ["cow", "sex", report.cow.sex],
      ["cow", "birth_date", report.cow.birthDate],
      ["cow", "weight_kg", report.cow.weightKg],
      ["cow", "pen", report.cow.penName],
    );
  }
  for (const finding of report.findings) {
    rows.push(["finding", finding.code, text.reason(finding)]);
  }
  for (const v of report.vitals ?? []) {
    rows.push([
      "vitals",
      text.activity(v.key),
      `${v.minutes} min (${v.status}; normal ${v.referenceMinMinutes}-${v.referenceMaxMinutes} min)`,
    ]);
  }
  for (const entry of report.timeline) {
    rows.push([
      "timeline",
      entry.at,
      [entry.label, entry.detail].filter(Boolean).join(" - "),
    ]);
  }
  if (report.assessment) {
    const a = report.assessment;
    rows.push(
      ["assessment", "diagnosis", a.diagnosis],
      ["assessment", "treatment_plan", a.treatmentPlan],
      ["assessment", "follow_up_at", a.followUpAt],
      ["assessment", "note", a.note],
      ["assessment", "decided_by", a.decidedBy],
      ["assessment", "decided_at", a.decidedAt],
    );
  }
  const body = rows
    .filter(([, , value]) => value !== undefined && value !== "")
    .map(([section, key, value]) => [section, key, value].map(cell).join(","));
  return BOM + ["section,key,value", ...body].join("\r\n") + "\r\n";
}

/** Saves a Blob through a temporary link (the browser's own Save dialog / Downloads folder). */
export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function downloadReportCsv(report: CowReport, text: CsvText): void {
  downloadBlob(
    new Blob([buildReportCsv(report, text)], {
      type: "text/csv;charset=utf-8",
    }),
    `raai-report-${report.id}.csv`,
  );
}
