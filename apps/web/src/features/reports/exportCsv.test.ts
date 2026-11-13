import { describe, expect, it } from "vitest";
import type { CowReport } from "@raai/types";
import { buildReportCsv } from "./exportCsv";

const report: CowReport = {
  id: "rep-1-001",
  farmId: "farm-1",
  kind: "health_alert",
  level: "critical",
  title: 'Sick cow, "TAG-1014"',
  createdAt: "2026-10-12T08:00:00.000Z",
  createdBy: "Raa'i AI",
  saved: false,
  summaryAr: "تقرير بيطري: رصد النظام حالة مريضة للبقرة TAG-1014.",
  findings: [{ code: "lameness_suspected", params: {} }],
  timeline: [
    { at: "2026-10-12T08:00:00.000Z", label: "Alert detected", detail: "x" },
  ],
  attachments: [],
  vitals: [
    {
      key: "eating",
      minutes: 95,
      status: "low",
      referenceMinMinutes: 240,
      referenceMaxMinutes: 420,
    },
  ],
};
const text = {
  reason: () => "Movement pattern suggests lameness.",
  activity: () => "Eating",
};

describe("buildReportCsv", () => {
  const csv = buildReportCsv(report, text);

  it("starts with a UTF-8 byte-order mark so Excel reads Arabic correctly", () => {
    expect(csv.charCodeAt(0)).toBe(0xfeff);
  });

  it("has the section,key,value header and CRLF line endings", () => {
    expect(csv.slice(1).split("\r\n")[0]).toBe("section,key,value");
  });

  it("keeps the Arabic summary intact", () => {
    expect(csv).toContain("تقرير بيطري");
  });

  it("quotes fields with commas or quotes and doubles the quotes", () => {
    expect(csv).toContain('meta,title,"Sick cow, ""TAG-1014"""');
  });

  it("writes the findings and vitals in readable form and skips empty values", () => {
    expect(csv).toContain(
      "finding,lameness_suspected,Movement pattern suggests lameness.",
    );
    expect(csv).toContain("vitals,Eating,95 min (low; normal 240-420 min)");
    expect(csv).not.toContain("meta,model_version");
  });
});

describe("buildReportCsv spreadsheet safety", () => {
  it("shows free text that starts like a formula as text, and leaves numbers alone", () => {
    const csv = buildReportCsv(
      {
        ...report,
        cow: { tagId: "TAG-1014", weightKg: -3 },
        assessment: {
          diagnosis: '=HYPERLINK("http://example.com","x")',
          treatmentPlan: "+cmd|' /C calc'!A0",
          note: "@SUM(A1)",
          decidedBy: "Dr. Sara",
          decidedAt: "2026-10-12T09:00:00.000Z",
        },
      },
      text,
    );
    expect(csv).toContain("assessment,diagnosis,\"'=HYPERLINK(");
    expect(csv).toContain("assessment,treatment_plan,'+cmd|");
    expect(csv).toContain("assessment,note,'@SUM(A1)");
    // A number is not a string, so it is not given an apostrophe.
    expect(csv).toContain("cow,weight_kg,-3");
  });
});
