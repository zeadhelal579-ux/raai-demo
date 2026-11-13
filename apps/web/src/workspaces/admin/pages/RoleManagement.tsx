import { useTranslation } from "react-i18next";
import { Check, X } from "lucide-react";
import { Badge, PageHeader } from "@raai/ui";
import type { RolePermission } from "@raai/types";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";

// Reproduces doc 01 §8's permission matrix (architecture doc §8) as a
// read-only reference. ⚠ NEEDS CONFIRMATION — architecture doc §16 item 2:
// this uses the 'FARMER' spelling per doc 01/Postgres; doc 09's security
// summary uses `farm_operator`. Whichever wins, this table follows it.
const PERMISSION_MATRIX: RolePermission[] = [
  {
    role: "ADMIN",
    viewDashboard: true,
    manageDevices: true,
    viewHealth: true,
    addVetNotes: true,
    runReports: true,
    exportData: true,
  },
  {
    role: "FARMER",
    viewDashboard: true,
    manageDevices: "limited",
    viewHealth: true,
    addVetNotes: false,
    runReports: "read",
    exportData: false,
  },
  {
    role: "VET",
    viewDashboard: true,
    manageDevices: false,
    viewHealth: true,
    addVetNotes: true,
    runReports: true,
    exportData: "limited",
  },
  {
    role: "RESEARCHER",
    viewDashboard: "limited",
    manageDevices: false,
    viewHealth: "anonymized",
    addVetNotes: false,
    runReports: false,
    exportData: true,
  },
];

const COLUMN_KEYS = [
  "viewDashboard",
  "manageDevices",
  "viewHealth",
  "addVetNotes",
  "runReports",
  "exportData",
] as const satisfies ReadonlyArray<keyof RolePermission>;

function Cell({ value }: { value: boolean | string }) {
  const { t } = useTranslation();
  if (value === true)
    return (
      <Check
        className="mx-auto size-5 text-primary"
        role="img"
        aria-label={t("permissions.yes")}
      />
    );
  if (value === false)
    return (
      <X
        className="mx-auto size-5 text-danger"
        role="img"
        aria-label={t("permissions.no")}
      />
    );
  return <Badge tone="warn">{t(`permissions.${value}`)}</Badge>;
}

/** Read-only reference for what each role can do (spec §7.11); roles are changed in the backend, not here. */
export default function RoleManagementPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("nav.roleManagement"));
  return (
    <>
      <PageHeader
        title={t("nav.roleManagement")}
        description={t("permissions.description")}
      />
      <div
        role="region"
        tabIndex={0}
        aria-label={t("nav.roleManagement")}
        className="overflow-x-auto rounded-card border border-line bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
      >
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <caption className="border-b border-line px-4 py-3 text-start text-sm text-fg-muted">
            {t("permissions.caption")}
          </caption>
          <thead>
            <tr className="h-11 bg-raised text-xs uppercase tracking-wider text-fg-muted">
              <th scope="col" className="px-4 text-start font-semibold">
                {t("permissions.role")}
              </th>
              {COLUMN_KEYS.map((key) => (
                <th key={key} scope="col" className="px-4 text-center font-semibold">
                  {t(`permissions.${key}`)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {PERMISSION_MATRIX.map((row) => (
              <tr key={row.role} className="h-14 border-t border-line">
                <th scope="row" className="px-4 text-start font-medium text-fg">
                  {t(`roles.${row.role}`)}
                </th>
                {COLUMN_KEYS.map((key) => (
                  <td key={key} className="px-4 text-center">
                    <Cell value={row[key]} />
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
