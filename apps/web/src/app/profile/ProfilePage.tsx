import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { LogOut } from "lucide-react";
import { useForm } from "react-hook-form";
import { useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { changePassword, getMe, updateMe } from "@raai/api-client";
import { formatDateTime, type SupportedLanguage } from "@raai/i18n";
import type { AccessLevel, Profile } from "@raai/types";
import {
  Badge,
  Button,
  Card,
  Field,
  Input,
  PageHeader,
  PasswordInput,
  SegmentedControl,
  Skeleton,
  SkeletonText,
  useToast,
} from "@raai/ui";
import { apiClient } from "../data/apiClient";
import { logOutEverywhere } from "../data/logout";
import { QueryState } from "../data/QueryState";
import { qk } from "../data/queryKeys";
import { blurWhenFilled } from "../forms/blurWhenFilled";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useAuthStore } from "../state/authStore";
import { useUiStore } from "../state/uiStore";
import { Avatar } from "../shell/ProfileMenu";

const ACCESS_KEY: Record<AccessLevel, string> = {
  read: "profile.accessRead",
  write: "profile.accessWrite",
  admin: "profile.accessAdmin",
};

function CardTitle({ children }: { children: string }) {
  return (
    <h2 className="mb-4 text-xs font-semibold uppercase tracking-wider text-fg-muted">
      {children}
    </h2>
  );
}

function AccountCard({ profile }: { profile: Profile }) {
  const { t, i18n } = useTranslation();
  const { pushToast } = useToast();
  const queryClient = useQueryClient();
  const lang = (i18n.language === "ar" ? "ar" : "en") as SupportedLanguage;

  const schema = z.object({
    fullName: z.string().trim().min(1, t("profile.nameRequired")),
  });
  type Values = z.infer<typeof schema>;
  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors, isDirty },
    reset,
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { fullName: profile.fullName ?? "" },
  });

  const save = useMutation({
    mutationFn: (values: Values) => updateMe(apiClient, values),
    onSuccess: (updated, values) => {
      queryClient.setQueryData(qk.me(), updated);
      useAuthStore.getState().updateUser({ fullName: updated.fullName });
      reset(values);
      pushToast({ title: t("profile.profileUpdated"), tone: "success" });
    },
    onError: () => pushToast({ title: t("auth.networkError"), tone: "danger" }),
  });

  return (
    <Card className="p-6">
      <CardTitle>{t("profile.accountCard")}</CardTitle>
      <div className="mb-6 flex items-center gap-4">
        <Avatar fullName={profile.fullName} email={profile.email} size={64} />
        <div className="flex min-w-0 flex-col gap-1">
          <span className="truncate text-lg font-semibold text-fg">
            {profile.fullName ?? profile.email}
          </span>
          <Badge tone="info" className="w-fit">
            {t(`roles.${profile.role}`)}
          </Badge>
        </div>
      </div>

      <form
        noValidate
        onSubmit={handleSubmit((v) => save.mutate(v))}
        className="flex flex-col gap-4"
      >
        <Field label={t("profile.fullName")} error={errors.fullName?.message}>
          <Input
            autoComplete="name"
            {...register("fullName", blurWhenFilled(trigger, "fullName"))}
          />
        </Field>
        <Field label={t("auth.email")}>
          <Input
            value={profile.email}
            readOnly
            aria-readonly="true"
            className="text-fg-muted"
          />
        </Field>
        <dl className="flex items-baseline justify-between gap-3 text-sm">
          <dt className="text-fg-muted">{t("profile.lastSignIn")}</dt>
          <dd className="text-fg tabular-nums">
            {profile.lastLogin ? formatDateTime(profile.lastLogin, lang) : "—"}
          </dd>
        </dl>
        <Button
          type="submit"
          className="self-start"
          disabled={!isDirty}
          loading={save.isPending}
        >
          {t("profile.saveChanges")}
        </Button>
      </form>
    </Card>
  );
}

function AccessCard({ profile }: { profile: Profile }) {
  const { t } = useTranslation();
  return (
    <Card className="p-6">
      <CardTitle>{t("profile.accessCard")}</CardTitle>
      {profile.farms.length === 0 ? (
        <p className="text-sm text-fg-muted">{t("profile.noFarmAccess")}</p>
      ) : (
        <ul className="flex flex-col divide-y divide-line">
          {profile.farms.map((farm) => (
            <li
              key={farm.farmId}
              className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
            >
              <span className="truncate text-sm text-fg">{farm.farmName}</span>
              <Badge tone={farm.accessLevel === "admin" ? "ok" : "neutral"}>
                {t(ACCESS_KEY[farm.accessLevel])}
              </Badge>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

function PreferencesCard() {
  const { t } = useTranslation();
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);
  return (
    <Card className="p-6">
      <CardTitle>{t("profile.preferencesCard")}</CardTitle>
      <div className="flex items-center justify-between gap-3">
        <span className="text-sm text-fg">{t("profile.language")}</span>
        <SegmentedControl
          aria-label={t("profile.language")}
          value={language}
          onChange={setLanguage}
          options={[
            { value: "en", label: "English" },
            { value: "ar", label: "العربية" },
          ]}
        />
      </div>
    </Card>
  );
}

function SecurityCard() {
  const { t } = useTranslation();
  const { pushToast } = useToast();

  const schema = z
    .object({
      currentPassword: z.string().min(1, t("validation.passwordRequired")),
      newPassword: z
        .string()
        .min(12, t("profile.passwordTooShort"))
        .max(128, t("profile.passwordTooShort"))
        .refine((v) => v.trim().length > 0, t("profile.passwordTooShort")),
      confirmPassword: z.string().min(1, t("validation.required")),
    })
    .refine(
      (v) => v.newPassword === "" || v.newPassword !== v.currentPassword,
      {
        path: ["newPassword"],
        message: t("profile.passwordSameAsCurrent"),
      },
    )
    .refine((v) => v.confirmPassword === v.newPassword, {
      path: ["confirmPassword"],
      message: t("profile.passwordMismatch"),
    });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors },
    reset,
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: {
      currentPassword: "",
      newPassword: "",
      confirmPassword: "",
    },
  });

  const change = useMutation({
    mutationFn: (v: Values) =>
      changePassword(apiClient, {
        currentPassword: v.currentPassword,
        newPassword: v.newPassword,
      }),
    onSuccess: () => {
      reset();
      pushToast({ title: t("profile.passwordUpdated"), tone: "success" });
    },
    onError: (err) => {
      const status = err instanceof AxiosError ? err.response?.status : undefined;
      pushToast({
        title:
          status === 422 || status === 400
            ? t("profile.currentPasswordIncorrect")
            : t("auth.networkError"),
        tone: "danger",
      });
    },
  });

  const reveal = {
    showLabel: t("auth.showPassword"),
    hideLabel: t("auth.hidePassword"),
  };

  return (
    <Card className="p-6">
      <CardTitle>{t("profile.securityCard")}</CardTitle>
      <form
        noValidate
        onSubmit={handleSubmit((v) => change.mutate(v))}
        className="flex flex-col gap-4"
      >
        <Field
          label={t("profile.currentPassword")}
          error={errors.currentPassword?.message}
        >
          <PasswordInput
            autoComplete="current-password"
            {...reveal}
            {...register(
              "currentPassword",
              blurWhenFilled(trigger, "currentPassword"),
            )}
          />
        </Field>
        <Field
          label={t("profile.newPassword")}
          error={errors.newPassword?.message}
        >
          <PasswordInput
            autoComplete="new-password"
            {...reveal}
            {...register("newPassword", blurWhenFilled(trigger, "newPassword"))}
          />
        </Field>
        <Field
          label={t("profile.confirmPassword")}
          error={errors.confirmPassword?.message}
        >
          <PasswordInput
            autoComplete="new-password"
            {...reveal}
            {...register(
              "confirmPassword",
              blurWhenFilled(trigger, "confirmPassword"),
            )}
          />
        </Field>
        <Button type="submit" className="self-start" loading={change.isPending}>
          {t("profile.changePassword")}
        </Button>
      </form>
    </Card>
  );
}

function ProfileSkeleton() {
  return (
    <div className="grid gap-6 lg:grid-cols-2" aria-busy="true">
      {[0, 1, 2, 3].map((i) => (
        <Card key={i} className="flex flex-col gap-4 p-6" aria-hidden="true">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-10 w-full" />
          <SkeletonText lines={2} />
        </Card>
      ))}
    </div>
  );
}

export function ProfilePage() {
  const { t } = useTranslation();
  useDocumentTitle(t("profile.title"));
  const navigate = useNavigate();
  const query = useQuery({
    queryKey: qk.me(),
    queryFn: () => getMe(apiClient),
  });

  async function signOut() {
    await logOutEverywhere();
    navigate("/login", { replace: true });
  }

  return (
    <>
      <PageHeader
        title={t("profile.title")}
        description={t("profile.description")}
      />
      <QueryState
        query={query}
        skeleton={<ProfileSkeleton />}
        errorTitle={t("profile.loadError")}
        errorDescription={t("profile.loadErrorBody")}
      >
        {(profile) => (
          <div className="flex flex-col gap-6">
            <div className="grid items-start gap-6 lg:grid-cols-2">
              <AccountCard profile={profile} />
              <div className="flex flex-col gap-6">
                <AccessCard profile={profile} />
                <PreferencesCard />
              </div>
              <SecurityCard />
            </div>
            <Button
              variant="secondary"
              className="self-start"
              leadingIcon={<LogOut className="size-4" aria-hidden="true" />}
              onClick={signOut}
            >
              {t("auth.logout")}
            </Button>
          </div>
        )}
      </QueryState>
    </>
  );
}
