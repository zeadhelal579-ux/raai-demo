import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { isAxiosError } from "axios";
import { useTranslation } from "react-i18next";
import { Check, Copy, Ellipsis, UserPlus, Users } from "lucide-react";
import {
  Badge,
  Button,
  CheckboxRow,
  ConfirmDialog,
  DataTable,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Field,
  Input,
  PageHeader,
  SearchInput,
  Select,
  Skeleton,
  useToast,
} from "@raai/ui";
import type { DataTableColumn } from "@raai/ui";
import {
  activateAdminUser,
  createAdminUser,
  deactivateAdminUser,
  getUserFarmAccess,
  setUserFarmAccess,
} from "@raai/api-client";
import type { CreateUserResponse } from "@raai/api-client";
import type { Role, User } from "@raai/types";
import { apiClient } from "../../../app/data/apiClient";
import { useAdminUsers } from "../../../app/data/queries";
import { qk } from "../../../app/data/queryKeys";
import { useActiveFarm } from "../../../app/hooks/useActiveFarm";
import { useDocumentTitle } from "../../../app/hooks/useDocumentTitle";
import { useAuthStore } from "../../../app/state/authStore";
import { useFormat } from "../../../features/common/useFormat";
import { useSearchState } from "../../../features/common/useSearchState";

const ROLES: Role[] = ["ADMIN", "VET", "RESEARCHER", "FARMER"];
const DEFAULTS = { q: "" };

const isActive = (user: User) => user.isActive !== false;

function TemporaryPasswordDialog({
  created,
  onClose,
}: {
  created: CreateUserResponse | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!created?.temporaryPassword) return;
    try {
      await navigator.clipboard.writeText(created.temporaryPassword);
      setCopied(true);
      pushToast({ tone: "success", title: t("admin.users.passwordCopied") });
    } catch {
      pushToast({ tone: "danger", title: t("admin.devices.copyFailed") });
    }
  }

  const name = created?.fullName ?? created?.email ?? "";
  return (
    <Dialog
      open={Boolean(created?.temporaryPassword)}
      onOpenChange={(open) => {
        if (!open) {
          setCopied(false);
          onClose();
        }
      }}
    >
      {created?.temporaryPassword && (
        <DialogContent
          title={t("admin.users.tempPasswordTitle", { name })}
          description={t("admin.users.tempPasswordDescription", { name })}
          closeLabel={t("common.close")}
        >
          <div className="mt-4 flex flex-col gap-3">
            <div
              role="group"
              aria-label={t("admin.users.tempPasswordLabel")}
              className="flex items-center gap-2 rounded-control border border-field bg-sunken p-2"
            >
              <code
                dir="ltr"
                className="min-w-0 flex-1 break-all px-1 font-mono text-sm text-fg"
                data-testid="temporary-password"
              >
                {created.temporaryPassword}
              </code>
              <Button variant="secondary" size="sm" onClick={copy}>
                {copied ? (
                  <Check className="size-4" aria-hidden="true" />
                ) : (
                  <Copy className="size-4" aria-hidden="true" />
                )}
                {copied ? t("admin.devices.copied") : t("admin.users.copyPassword")}
              </Button>
            </div>
            <p
              role="note"
              className="rounded-control border border-warning/45 bg-warning/12 px-3 py-2 text-sm text-warning"
            >
              {t("admin.users.tempPasswordWarning")}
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

// ---------------------------------------------------------------------------
// Create user
// ---------------------------------------------------------------------------

function CreateUserDialog({
  open,
  onOpenChange,
  onCreated,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (user: CreateUserResponse) => void;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const [confirmDiscard, setConfirmDiscard] = useState(false);

  const schema = z.object({
    fullName: z.string().trim().min(1, t("validation.nameRequired")),
    email: z
      .string()
      .trim()
      .min(1, t("validation.emailInvalid"))
      .email(t("validation.emailInvalid")),
    role: z.enum(["ADMIN", "VET", "RESEARCHER", "FARMER"]),
  });
  type Values = z.infer<typeof schema>;

  const form = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onBlur",
    reValidateMode: "onChange",
    defaultValues: { fullName: "", email: "", role: "VET" },
  });

  const create = useMutation({
    mutationFn: (values: Values) => createAdminUser(apiClient, values),
    onSuccess: (user) => {
      pushToast({
        tone: "success",
        title: t("admin.users.created", {
          name: user.fullName ?? user.email,
          role: t(`roles.${user.role}`),
        }),
      });
      void queryClient.invalidateQueries({ queryKey: qk.users() });
      form.reset();
      onOpenChange(false);
      if (user.temporaryPassword) onCreated(user);
    },
    onError: (error) => {
      if (isAxiosError(error) && error.response?.status === 409) {
        form.setError("email", { message: t("admin.users.emailTaken") });
        form.setFocus("email");
      } else {
        pushToast({ tone: "danger", title: t("admin.users.createFailed") });
      }
    },
  });

  const close = (next: boolean) => {
    if (!next) form.reset();
    onOpenChange(next);
  };

  return (
    <>
      <Dialog open={open} onOpenChange={close}>
        <DialogContent
          title={t("admin.createUser")}
          description={t("admin.users.createDescription")}
          closeLabel={t("common.close")}
          dirty={form.formState.isDirty}
          onDirtyDismiss={() => setConfirmDiscard(true)}
        >
          <form
            noValidate
            className="mt-4 flex flex-col gap-4"
            onSubmit={form.handleSubmit((values) => create.mutate(values))}
          >
            <Field
              label={t("admin.fullName")}
              required
              requiredLabel={t("common.required")}
              error={form.formState.errors.fullName?.message}
            >
              <Input
                autoFocus
                autoComplete="off"
                disabled={create.isPending}
                {...form.register("fullName")}
              />
            </Field>
            <Field
              label={t("auth.email")}
              required
              requiredLabel={t("common.required")}
              error={form.formState.errors.email?.message}
            >
              <Input
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="name@farm.example"
                disabled={create.isPending}
                {...form.register("email")}
              />
            </Field>
            <Field label={t("admin.role")} helperText={t("admin.users.roleHelp")}>
              <Select disabled={create.isPending} {...form.register("role")}>
                {ROLES.map((r) => (
                  <option key={r} value={r}>
                    {t(`roles.${r}`)}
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
              <Button type="submit" loading={create.isPending}>
                {t("admin.createUser")}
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

// ---------------------------------------------------------------------------
// Manage farm access
// ---------------------------------------------------------------------------

function FarmAccessDialog({
  user,
  onClose,
}: {
  user: User | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const { farms } = useActiveFarm();
  const userId = user?.id ?? "";
  const current = useQuery({
    queryKey: qk.userFarmAccess(userId),
    queryFn: () => getUserFarmAccess(apiClient, userId),
    enabled: Boolean(user),
  });
  // `null` until the person changes something; then it overrides what the server said.
  const [draft, setDraft] = useState<string[] | null>(null);
  const chosen = draft ?? current.data?.map((a) => a.farmId) ?? [];

  const save = useMutation({
    mutationFn: (farmIds: string[]) => setUserFarmAccess(apiClient, userId, farmIds),
    onSuccess: () => {
      pushToast({
        tone: "success",
        title: t("admin.access.saved", { name: user?.fullName ?? user?.email }),
      });
      void queryClient.invalidateQueries({ queryKey: qk.userFarmAccess(userId) });
      onClose();
    },
    onError: (error) =>
      pushToast({
        tone: "danger",
        title:
          isAxiosError(error) && error.response?.status === 409
            ? t("admin.access.lastOwnerConflict")
            : t("admin.access.saveFailed"),
      }),
  });

  const toggle = (farmId: string) =>
    setDraft(chosen.includes(farmId) ? chosen.filter((x) => x !== farmId) : [...chosen, farmId]);

  const name = user?.fullName ?? user?.email ?? "";
  return (
    <Dialog open={Boolean(user)} onOpenChange={(open) => !open && onClose()}>
      {user && (
        <DialogContent
          title={t("admin.access.title", { name })}
          description={t("admin.access.description", { name })}
          closeLabel={t("common.close")}
        >
          <fieldset className="mt-4">
            <legend className="sr-only">{t("admin.access.farmsLegend")}</legend>
            {current.isPending ? (
              <div className="flex flex-col gap-2">
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
                <Skeleton className="h-11 w-full" />
              </div>
            ) : current.isError ? (
              <p role="alert" className="text-sm text-danger">
                {t("admin.access.loadFailed")}
              </p>
            ) : (
              farms.map((farm) => (
                <CheckboxRow
                  key={farm.id}
                  checked={chosen.includes(farm.id)}
                  onChange={() => toggle(farm.id)}
                  label={
                    <span className="flex flex-col">
                      <span>{farm.name}</span>
                      {farm.location && (
                        <span className="text-xs text-fg-muted">{farm.location}</span>
                      )}
                    </span>
                  }
                />
              ))
            )}
          </fieldset>
          <DialogFooter>
            <DialogClose asChild>
              <Button variant="secondary">{t("common.cancel")}</Button>
            </DialogClose>
            <Button
              loading={save.isPending}
              disabled={current.isPending || current.isError}
              onClick={() => save.mutate(chosen)}
            >
              {t("admin.access.save")}
            </Button>
          </DialogFooter>
        </DialogContent>
      )}
    </Dialog>
  );
}

// ---------------------------------------------------------------------------
// The page
// ---------------------------------------------------------------------------

export default function UsersPage() {
  const { t } = useTranslation();
  const f = useFormat();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  useDocumentTitle(t("nav.users"));
  const me = useAuthStore((s) => s.user);
  const { values, update } = useSearchState(DEFAULTS);
  const query = useAdminUsers();
  const [creating, setCreating] = useState(false);
  const [createdWithPassword, setCreatedWithPassword] = useState<CreateUserResponse | null>(null);
  const [accessFor, setAccessFor] = useState<User | null>(null);
  const [deactivating, setDeactivating] = useState<User | null>(null);

  const needle = values.q.trim().toLowerCase();
  const users = (query.data ?? []).filter(
    (u) =>
      !needle ||
      (u.fullName ?? "").toLowerCase().includes(needle) ||
      u.email.toLowerCase().includes(needle),
  );

  /** Flips `isActive` in the cache at once and puts it back if the server refuses (spec §6.11). */
  const setActive = useMutation({
    mutationFn: async ({ user, active }: { user: User; active: boolean }) =>
      active ? activateAdminUser(apiClient, user.id) : deactivateAdminUser(apiClient, user.id),
    onMutate: async ({ user, active }) => {
      await queryClient.cancelQueries({ queryKey: qk.users() });
      const previous = queryClient.getQueryData<User[]>(qk.users());
      queryClient.setQueryData<User[]>(qk.users(), (list) =>
        list?.map((u) => (u.id === user.id ? { ...u, isActive: active } : u)),
      );
      return { previous };
    },
    onError: (error, { user, active }, context) => {
      queryClient.setQueryData(qk.users(), context?.previous);
      pushToast({
        tone: "danger",
        title:
          isAxiosError(error) && error.response?.status === 409
            ? t("admin.users.selfDeactivate")
            : t(active ? "admin.users.activateFailed" : "admin.users.deactivateFailed", {
                name: user.fullName ?? user.email,
              }),
      });
    },
    onSuccess: (_r, { user, active }) => {
      const name = user.fullName ?? user.email;
      pushToast({
        tone: "success",
        title: t(active ? "admin.users.activated" : "admin.users.deactivated", { name }),
        action: {
          label: t("common.undo"),
          onClick: () => setActive.mutate({ user, active: !active }),
        },
      });
    },
    onSettled: () => void queryClient.invalidateQueries({ queryKey: qk.users() }),
  });

  const columns: DataTableColumn<User>[] = [
    {
      key: "name",
      header: t("admin.name"),
      sortValue: (u) => u.fullName ?? u.email,
      render: (u) => (
        <span className="flex flex-col">
          <span className="font-medium">
            {u.fullName ?? u.email}
            {me?.email === u.email && (
              <span className="ms-2 text-xs font-normal text-fg-muted">
                {t("admin.users.you")}
              </span>
            )}
          </span>
          <span className="text-xs text-fg-muted" dir="ltr">
            {u.email}
          </span>
        </span>
      ),
    },
    {
      key: "role",
      header: t("admin.role"),
      sortValue: (u) => u.role,
      render: (u) => <Badge tone="neutral">{t(`roles.${u.role}`)}</Badge>,
    },
    {
      key: "lastLogin",
      header: t("admin.lastLogin"),
      sortValue: (u) => u.lastLogin ?? "",
      render: (u) =>
        u.lastLogin ? (
          <time dateTime={u.lastLogin} title={f.dateTime(u.lastLogin)}>
            {f.smartTime(u.lastLogin)}
          </time>
        ) : (
          <span className="text-fg-muted">{t("admin.users.never")}</span>
        ),
    },
    {
      key: "status",
      header: t("admin.users.status"),
      sortValue: (u) => (isActive(u) ? 0 : 1),
      render: (u) =>
        isActive(u) ? (
          <Badge tone="ok" dot>
            {t("admin.users.active")}
          </Badge>
        ) : (
          <Badge tone="neutral" dot>
            {t("admin.users.inactive")}
          </Badge>
        ),
    },
    {
      key: "actions",
      header: t("common.actions"),
      render: (u) => {
        const self = me?.email === u.email;
        const canScope = true;
        const name = u.fullName ?? u.email;
        const showDeactivate = isActive(u) && !self;
        const showActivate = !isActive(u);
        const hasActions = canScope || showDeactivate || showActivate;
        return (
          // The row has no click action, so the menu is the only control here.
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                aria-label={t("admin.users.rowActions", { name })}
              >
                <Ellipsis className="size-5" aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {canScope && (
                <DropdownMenuItem onSelect={() => setAccessFor(u)}>
                  {t("admin.users.manageAccess")}
                </DropdownMenuItem>
              )}
              {showDeactivate && (
                <DropdownMenuItem
                  className="text-danger"
                  onSelect={() => setDeactivating(u)}
                >
                  {t("admin.deactivateUser")}
                </DropdownMenuItem>
              )}
              {showActivate && (
                <DropdownMenuItem
                  onSelect={() => setActive.mutate({ user: u, active: true })}
                >
                  {t("admin.users.activate")}
                </DropdownMenuItem>
              )}
              {!hasActions && (
                <DropdownMenuItem disabled>
                  {t("admin.users.noActions")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        );
      },
    },
  ];

  const searching = needle.length > 0;

  return (
    <>
      <PageHeader
        title={t("nav.users")}
        description={t("admin.users.description")}
        actions={
          <Button onClick={() => setCreating(true)}>
            <UserPlus className="size-4" aria-hidden="true" />
            {t("admin.createUser")}
          </Button>
        }
      />
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="w-full sm:w-80">
            <SearchInput
              aria-label={t("admin.users.searchLabel")}
              placeholder={t("admin.users.searchPlaceholder")}
              clearLabel={t("common.clearSearch")}
              value={values.q}
              onChange={(q) => update({ q })}
            />
          </div>
          <p className="text-sm text-fg-muted" aria-live="polite">
            {t("admin.users.count", { n: f.number(users.length) })}
          </p>
        </div>
        <DataTable
          caption={t("nav.users")}
          columns={columns}
          rows={users}
          getRowId={(u) => u.id}
          isLoading={query.isPending}
          error={
            query.isError && !query.data
              ? {
                  title: t("admin.users.errorTitle"),
                  description: t("common.errorBody"),
                  technicalMessage:
                    query.error instanceof Error ? query.error.message : undefined,
                }
              : null
          }
          onRetry={() => query.refetch()}
          retryLabel={t("common.tryAgain")}
          emptyIcon={Users}
          emptyMessage={
            searching
              ? t("admin.users.noMatchTitle", { query: values.q.trim() })
              : t("admin.users.emptyTitle")
          }
          emptyDescription={
            searching ? t("admin.users.noMatchBody") : t("admin.users.emptyBody")
          }
          emptyAction={
            searching ? (
              <Button variant="secondary" onClick={() => update({ q: null })}>
                {t("common.clearSearch")}
              </Button>
            ) : undefined
          }
          labels={{ actions: t("common.actions") }}
        />
      </div>

      <CreateUserDialog
        open={creating}
        onOpenChange={setCreating}
        onCreated={setCreatedWithPassword}
      />
      <TemporaryPasswordDialog
        created={createdWithPassword}
        onClose={() => setCreatedWithPassword(null)}
      />
      <FarmAccessDialog
        key={accessFor?.id ?? "none"}
        user={accessFor}
        onClose={() => setAccessFor(null)}
      />
      <ConfirmDialog
        open={deactivating !== null}
        onOpenChange={(open) => !open && setDeactivating(null)}
        title={t("admin.users.deactivateTitle", {
          name: deactivating?.fullName ?? deactivating?.email ?? "",
        })}
        description={t("admin.users.deactivateBody", {
          name: deactivating?.fullName ?? deactivating?.email ?? "",
        })}
        confirmLabel={t("admin.users.deactivateConfirm")}
        cancelLabel={t("common.cancel")}
        closeLabel={t("common.close")}
        loading={setActive.isPending}
        onConfirm={() => {
          if (!deactivating) return;
          setActive.mutate({ user: deactivating, active: false });
          setDeactivating(null);
        }}
      />
    </>
  );
}
