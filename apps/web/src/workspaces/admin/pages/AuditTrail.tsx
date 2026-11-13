import { useTranslation } from "react-i18next";
import { PageHeader } from "@raai/ui";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { AuditTrail } from "../../../features/reports/AuditTrail";

/** The full-scope audit trail: every farm, every user (spec §7.11 — the Reports tab shows one farm). */
export default function AuditTrailPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.auditTrail"));
  return (
    <>
      <PageHeader
        title={t("nav.auditTrail")}
        description={t("audit.pageDescription")}
      />
      <AuditTrail />
    </>
  );
}
