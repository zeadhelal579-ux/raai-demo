import { useEffect, useState } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useTranslation } from "react-i18next";
import { Check, Copy, KeyRound, Plus, Server } from "lucide-react";
import {
  Badge,
  Button,
  ConfirmDialog,
  DataTable,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  Field,
  Input,
  PageHeader,
  Select,
  useToast,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import { registerDevice, revokeDeviceKey } from "@raai/api-client";
import type { RegisterDeviceResponse } from "@raai/api-client";
import type { EdgeDevice, HardwareTier } from "@raai/types";
import { apiClient } from "../../../app/data/apiClient";
import { useEdgeDevices } from "../../../app/data/queries";
import { qk } from "../../../app/data/queryKeys";
import { useActiveFarm } from "../../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { StatusChip } from "../../../features/common/StatusChip";
import { useFormat } from "../../../features/common/useFormat";

const TIERS: HardwareTier[] = ["Tier1", "Tier2", "Tier3"];

/** Shown exactly once, right after registration — the server keeps only a hash. */
function ApiKeyDialog({
  issued,
  onClose,
}: {
  issued: RegisterDeviceResponse | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.apiKey);
      setCopied(true);
      pushToast({ tone: "success", title: t("admin.devices.keyCopied") });
    } catch {
      pushToast({ tone: "danger", title: t("admin.devices.copyFailed") });
    }
  }

  return (
    <Dialog
      open={issued !== null}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false);
          onClose();
        }
      }}
    >
      {issued && (
        <DialogContent
          title={t("admin.devices.keyTitle", { name: issued.name })}
          description={t("admin.devices.keyDescription")}
          closeLabel={t("common.close")}
        >
          <div className="mt-4 flex flex-col gap-3">
            <div
              role="group"
              aria-label={t("admin.devices.keyLabel")}
              className="flex items-center gap-2 rounded-control border border-field bg-sunken p-2"
            >
              <code
                dir="ltr"
                className="min-w-0 flex-1 break-all px-1 font-mono text-sm text-fg"
                data-testid="api-key"
              >
                {issued.apiKey}
              </code>
              <Button variant="secondary" size="sm" onClick={copy}>
                {copied ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                {copied ? t("admin.devices.copied") : t("admin.devices.copyKey")}
              </Button>
            </div>
            <p
              role="note"
              className="rounded-control border border-warning/45 bg-warning/12 px-3 py-2 text-sm text-warning"
            >
              {t("admin.devices.keyWarning")}
            </p>
          </div>
          <DialogFooter className="justify-end">
            <DialogClose asChild>
              <Button>{t("admin.devices.keyDone")}</Button>
            </DialogClose>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

function RegisterDeviceDialog({
  open,
  onOpenChange,
  onIssued,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onIssued: (issued: RegisterDeviceResponse) => void;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const { farms, farm } = useActiveFarm();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const schema = z.object({
    name: z.string().trim().min(1, t("validation.deviceNameRequired")),
    farmId: z.string().min(1, t("validation.farmRequired")),
    hardwareTier: z.enum(["Tier1", "Tier2", "Tier3"]),
  });
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { name: "", farmId: farm?.id ?? "", hardwareTier: "Tier2" },
  });

  const { getValues, setValue } = form;
  useEffect(() => {
    if (open && farm && !getValues("farmId")) {
      setValue("farmId", farm.id, { shouldValidate: true });
    }
  }, [open, farm, getValues, setValue]);

  const register = useMutation({
    mutationFn: (values: Values) => registerDevice(apiClient, values),
    onSuccess: (issued) => {
      void queryClient.invalidateQueries({ queryKey: qk.edgeDevices() });
      form.reset({ name: "", farmId: farm?.id ?? "", hardwareTier: "Tier2" });
      onOpenChange(false);
      onIssued(issued);
    },
    onError: () => pushToast({ tone: "danger", title: t("admin.devices.registerFailed") }),
  });

  const close = (next: boolean) => {
    if (!next) form.reset();
    onOpenChange(next);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent
          title={t("admin.devices.register")}
          description={t("admin.devices.registerDescription")}
          closeLabel={t("common.close")}
          dirty={form.formState.isDirty}
          onDirtyDismiss={() => setConfirmDiscard(true)}
        >
          <form
            noValidate
            className="mt-4 flex flex-col gap-4"
            onSubmit={form.handleSubmit((values) => register.mutate(values))}
          >
            <Field
              label={t("admin.devices.name")}
              required
              requiredLabel={t("common.required")}
              error={form.formState.errors.name?.message}
            >
              <Input
                autoFocus
                autoComplete="off"
                placeholder="edge-a3"
                disabled={register.isPending}
                {...form.register("name")}
              />
            </Field>
            <Field
              label={t("admin.devices.farm")}
              required
              requiredLabel={t("common.required")}
              error={form.formState.errors.farmId?.message}
            >
              <Select disabled={register.isPending} {...form.register("farmId")}>
                {farms.map((x) => (
                  <option key={x.id} value={x.id}>
                    {x.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t("admin.devices.tier")}>
              <Select disabled={register.isPending} {...form.register("hardwareTier")}>
                {TIERS.map((tier) => (
                  <option key={tier} value={tier}>
                    {t(`admin.devices.tiers.${tier}`)}
                  </option>
                ))}
              </Select>
            </Field>
            <DialogFooter>
              <DialogClose asChild>
                <Button variant="secondary" type="button">
                  {t("common.cancel")}
                </Button>
              </DialogClose>
              <Button type="submit" loading={register.isPending}>
                {t("admin.devices.register")}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={confirmDiscard}
        onOpenChange={setConfirmDiscard}
        title={t("common.discardTitle")}
        description={t("common.discardBody")}
        confirmLabel={t("common.discard")}
        cancelLabel={t("common.keepEditing")}
        closeLabel={t("common.close")}
        onConfirm={() => {
          setConfirmDiscard(false);
          close(false);
        }}
      />
    </>
  );
}

export default function EdgeDevicesPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  useDocumentTitle(t("nav.edgeDevices"));
  const { farms } = useActiveFarm();
  const query = useEdgeDevices();
  const [registering, setRegistering] = useState(false);
  const [issued, setIssued] = useState<RegisterDeviceResponse | null>(null);
  const [revoking, setRevoking] = useState<EdgeDevice | null>(null);

  const revoke = useMutation({
    mutationFn: (device: EdgeDevice) => revokeDeviceKey(apiClient, device.id),
    onSuccess: (_r, device) => {
      pushToast({
        tone: "success",
        title: t("admin.devices.revoked", { name: device.name }),
      });
      setRevoking(null);
      void queryClient.invalidateQueries({ queryKey: qk.edgeDevices() });
    },
    onError: (_e, device) =>
      pushToast({
        tone: "danger",
        title: t("admin.devices.revokeFailed", { name: device.name }),
      }),
  });

  const farmName = new Map(farms.map((x) => [x.id, x.name]));

  const columns: DataTableColumn<EdgeDevice>[] = [
    {
      key: "name",
      header: t("admin.devices.name"),
      sortValue: (d) => d.name,
      render: (d) => <span className="font-mono font-medium">{d.name}</span>,
    },
    {
      key: "farm",
      header: t("admin.devices.farm"),
      sortValue: (d) => farmName.get(d.farmId) ?? d.farmId,
      render: (d) => farmName.get(d.farmId) ?? d.farmId,
    },
    {
      key: "tier",
      header: t("devices.hardwareTier"),
      sortValue: (d) => d.hardwareTier ?? "",
      render: (d) =>
        d.hardwareTier ? (
          <Badge tone="neutral">{t(`admin.devices.tiers.${d.hardwareTier}`)}</Badge>
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        ),
    },
    {
      key: "status",
      header: t("admin.users.status"),
      sortValue: (d) => d.status,
      render: (d) => <StatusChip status={d.status} />,
    },
    {
      key: "seen",
      header: t("devices.lastSeen"),
      sortValue: (d) => d.lastSeen ?? "",
      render: (d) =>
        d.lastSeen ? (
          <time dateTime={d.lastSeen} title={f.dateTime(d.lastSeen)}>
            {f.smartTime(d.lastSeen)}
          </time>
        ) : (
          <span aria-label={t("common.noData")}>—</span>
        ),
    },
    {
      key: "actions",
      header: t("common.actions"),
      render: (d) => (
        <Button
          variant="danger"
          size="sm"
          aria-label={t("admin.devices.revokeAria", { name: d.name })}
          onClick={() => setRevoking(d)}
        >
          <KeyRound className="size-4" aria-hidden="true" />
          {t("admin.devices.revoke")}
        </Button>
      ),
    },
  ];

  return (
    <>
      <PageHeader
        title={t("nav.edgeDevices")}
        description={t("admin.devices.description")}
        actions={
          <Button onClick={() => setRegistering(true)}>
            <Plus className="size-4" aria-hidden="true" />
            {t("admin.devices.register")}
          </Button>
        }
      />
      <DataTable
        caption={t("nav.edgeDevices")}
        columns={columns}
        rows={query.data ?? []}
        getRowId={(d) => d.id}
        isLoading={query.isPending}
        error={
          query.isError && !query.data
            ? {
                title: t("admin.devices.errorTitle"),
                description: t("common.errorBody"),
                technicalMessage:
                  query.error instanceof Error ? query.error.message : undefined,
              }
            : null
        }
        onRetry={() => query.refetch()}
        retryLabel={t("common.tryAgain")}
        emptyIcon={Server}
        emptyMessage={t("admin.devices.emptyTitle")}
        emptyDescription={t("admin.devices.emptyBody")}
        labels={{ actions: t("common.actions") }}
      />

      <RegisterDeviceDialog
        open={registering}
        onOpenChange={setRegistering}
        onIssued={setIssued}
      />
      <ApiKeyDialog issued={issued} onClose={() => setIssued(null)} />
      <ConfirmDialog
        open={revoking !== null}
        onOpenChange={(open) => !open && !revoke.isPending && setRevoking(null)}
        title={t("admin.devices.revokeTitle", { name: revoking?.name ?? "" })}
        description={t("admin.devices.revokeBody", { name: revoking?.name ?? "" })}
        confirmLabel={t("admin.devices.revokeConfirm")}
        cancelLabel={t("common.cancel")}
        closeLabel={t("common.close")}
        loading={revoke.isPending}
        onConfirm={() => revoking && revoke.mutate(revoking)}
      />
    </>
  );
}
