import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { History } from "lucide-react";
import { Button, DataTable, Field, Input, Select } from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { getAuditLogs } from "@raai/api-client";
import type { AuditLogEntry } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { qk } from "../../app/data/queryKeys";
import { useFormat } from "../common/useFormat";
import { useSearchState } from "../common/useSearchState";

const ACTIONS = [
  "alert.confirm",
  "alert.reject",
  "alert.follow_up",
  "alert.reopen",
  "report.save",
  "report.generate",
  "detection.correct",
  "user.create",
  "user.deactivate",
  "user.activate",
  "user.farm_access",
  "user.password_change",
  "farm.create",
  "farm.update",
  "animal.note_add",
  "device.register",
  "device.rotate_key",
  "device.revoke_key",
  "camera.update",
  "model.promote",
] as const;
const DEFAULTS = { action: "", from: "", to: "", apage: "1" };
const PAGE_SIZE = 50;

function Changes({ entry }: { entry: AuditLogEntry }) {
  const { t } = useTranslation();
  const keys = [
    ...new Set([
      ...Object.keys(entry.oldValues ?? {}),
      ...Object.keys(entry.newValues ?? {}),
    ]),
  ];
  if (keys.length === 0) return <span aria-label={t("common.noData")}>—</span>;
  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-primary underline-offset-2 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary">
        {t("audit.showChanges")}
      </summary>
      <table className="mt-2 w-full text-xs">
        <thead>
          <tr className="text-fg-muted">
            <th scope="col" className="pe-3 text-start font-semibold">
              {t("audit.field")}
            </th>
            <th scope="col" className="pe-3 text-start font-semibold">
              {t("audit.before")}
            </th>
            <th scope="col" className="text-start font-semibold">
              {t("audit.after")}
            </th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => (
            <tr key={k} className="border-t border-line">
              <th
                scope="row"
                className="py-1 pe-3 text-start font-mono font-normal text-fg-muted"
              >
                {k}
              </th>
              <td className="py-1 pe-3 font-mono">
                {String(entry.oldValues?.[k] ?? "—")}
              </td>
              <td className="py-1 font-mono">
                {String(entry.newValues?.[k] ?? "—")}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </details>
  );
}

/**
 * Who did what, when, from where, and what changed (spec §7.7). One component
 * for the Reports "Audit trail" tab and the Admin full-page audit. A failed
 * request shows the ErrorState, never an empty list (RC6).
 */
export function AuditTrail({ farmId }: { farmId?: string }) {
  const { t } = useTranslation();
  const f = useFormat();
  const { values, update } = useSearchState(DEFAULTS);
  const page = Math.max(1, Number(values.apage) || 1);
  const filters = {
    farmId,
    action: values.action || undefined,
    from: values.from || undefined,
    to: values.to || undefined,
    page,
    pageSize: PAGE_SIZE,
  };
  const query = useQuery({
    queryKey: qk.audit(filters),
    queryFn: () => getAuditLogs(apiClient, filters),
    placeholderData: keepPreviousData,
  });
  const hasFilters = Boolean(values.action || values.from || values.to);

  const columns: DataTableColumn<AuditLogEntry>[] = [
    {
      key: "when",
      header: t("audit.when"),
      render: (e) => (
        <time dateTime={e.createdAt} className="whitespace-nowrap tabular-nums">
          {f.dateTime(e.createdAt)}
        </time>
      ),
    },
    {
      key: "user",
      header: t("audit.user"),
      render: (e) => e.userName ?? e.userId,
    },
    {
      key: "action",
      header: t("audit.action"),
      render: (e) => t(`audit.actions.${e.action}`, { defaultValue: e.action }),
    },
    {
      key: "target",
      header: t("audit.target"),
      render: (e) => (
        <span className="flex flex-col">
          <span>{e.targetLabel ?? e.targetId}</span>
          <span className="text-xs text-fg-muted">{e.targetEntity}</span>
        </span>
      ),
    },
    {
      key: "ip",
      header: t("audit.ip"),
      render: (e) => <span className="font-mono text-xs">{e.ipAddress}</span>,
    },
    {
      key: "changes",
      header: t("audit.changes"),
      render: (e) => <Changes entry={e} />,
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-end gap-3">
        <div className="w-56">
          <Field label={t("audit.action")}>
            <Select
              value={values.action}
              onChange={(e) => update({ action: e.target.value, apage: null })}
            >
              <option value="">{t("common.all")}</option>
              {ACTIONS.map((a) => (
                <option key={a} value={a}>
                  {t(`audit.actions.${a}`)}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <div className="w-44">
          <Field label={t("common.from")}>
            <Input
              type="date"
              value={values.from}
              onChange={(e) => update({ from: e.target.value, apage: null })}
            />
          </Field>
        </div>
        <div className="w-44">
          <Field label={t("common.to")}>
            <Input
              type="date"
              value={values.to}
              onChange={(e) => update({ to: e.target.value, apage: null })}
            />
          </Field>
        </div>
        {hasFilters && (
          <Button
            variant="ghost"
            onClick={() =>
              update({ action: null, from: null, to: null, apage: null })
            }
          >
            {t("common.clearFilters")}
          </Button>
        )}
      </div>
      <DataTable
        caption={t("audit.title")}
        columns={columns}
        rows={query.data?.items ?? []}
        getRowId={(e) => e.id}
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
        emptyIcon={History}
        emptyMessage={t("audit.emptyTitle")}
        emptyDescription={
          hasFilters ? t("vitals.emptyFiltered") : t("audit.emptyBody")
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
                total: query.data.total,
                onPageChange: (p) => update({ apage: String(p) }),
              }
            : undefined
        }
      />
    </div>
  );
}
