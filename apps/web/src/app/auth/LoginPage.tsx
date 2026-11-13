import { zodResolver } from "@hookform/resolvers/zod";
import { isAxiosError } from "axios";
import { CircleAlert, Info, LogIn } from "lucide-react";
import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { flushSync } from "react-dom";
import { useForm } from "react-hook-form";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { login } from "@raai/api-client";
import { Button, Field, Input, PasswordInput } from "@raai/ui";
import { apiClient } from "../data/apiClient";
import { blurWhenFilled } from "../forms/blurWhenFilled";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { landing } from "../routes/landing";
import { WORKSPACE_ROLES } from "../routes/workspaceRoles";
import { preloadAppShell } from "../shell/appShellChunk";
import { useAuthStore } from "../state/authStore";
import type { Role, WorkspaceId } from "@raai/types";
import { AuthLayout } from "./AuthLayout";

const DEMO_ACCOUNTS = [
  { labelKey: "roles.ADMIN", email: "admin@raai.app" },
  { labelKey: "shell.workspaceFarm", email: "farmer@raai.app" },
] as const;

const DEMO_PASSWORD = "demo-password";

/** After login: go back where the person was headed, but only if their role can actually open it (spec §4.5). */
function resolveDestination(from: string | undefined, role: Role): string {
  if (from && from !== "/" && from !== "/login") {
    const segment = from.split("/")[1];
    if (segment === "profile") return from;
    if (
      Object.hasOwn(WORKSPACE_ROLES, segment) &&
      WORKSPACE_ROLES[segment as WorkspaceId].includes(role)
    )
      return from;
  }
  return landing(role);
}

export function LoginPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("auth.login"));
  const navigate = useNavigate();
  const location = useLocation();
  const logIn = useAuthStore((s) => s.logIn);
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const role = useAuthStore((s) => s.user?.role);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [capsLock, setCapsLock] = useState(false);
  const submitRef = useRef<HTMLButtonElement>(null);

  const state = location.state as {
    from?: { pathname?: string; search?: string };
    reason?: string;
  } | null;
  const from = state?.from?.pathname
    ? `${state.from.pathname}${state.from.search ?? ""}`
    : undefined;
  const expired = state?.reason === "expired";
  const mocks = __MOCKS__;

  const schema = z.object({
    email: z
      .string()
      .min(1, t("validation.emailInvalid"))
      .email(t("validation.emailInvalid")),
    password: z.string().min(1, t("validation.passwordRequired")),
  });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    setValue,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { email: "", password: "" },
  });

  // The signed-in shell is a separate chunk. Fetch it while the person is typing, so signing
  // in never lands on a loading state.
  useEffect(() => {
    const handle = window.setTimeout(() => void preloadAppShell(), 200);
    return () => window.clearTimeout(handle);
  }, []);

  // Already signed in: skip the form (spec §4.5 — nobody sees /login while authenticated).
  if (isAuthenticated && role)
    return <Navigate to={resolveDestination(from, role)} replace />;

  async function onSubmit(values: Values) {
    setBannerError(null);
    try {
      const response = await login(apiClient, values);
      // Guarantee the shell chunk is in memory before the synchronous commit below.
      await preloadAppShell();
      // Sign-in state and the URL change commit in ONE synchronous render: there is never a
      // moment where the address bar says /vet/dashboard but the login form is still on
      // screen, so a Tab pressed right after signing in always starts at "Skip to content".
      flushSync(() => {
        logIn({
          token: response.accessToken,
          refreshToken: response.refreshToken,
          user: response.user,
        });
        navigate(resolveDestination(from, response.user.role), {
          replace: true,
        });
      });
    } catch (error) {
      const wrongCredentials =
        isAxiosError(error) && error.response?.status === 401;
      setBannerError(
        wrongCredentials ? t("auth.loginError") : t("auth.networkError"),
      );
    }
  }

  function trackCapsLock(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState("CapsLock"));
  }

  const emailField = register("email", blurWhenFilled(trigger, "email"));
  const passwordField = register(
    "password",
    blurWhenFilled(trigger, "password"),
  );

  return (
    <AuthLayout>
      <h1 className="mb-6 text-xl font-semibold leading-7 text-fg">
        {t("auth.loginTitle")}
      </h1>

      <form
        noValidate
        onSubmit={handleSubmit(onSubmit)}
        className="flex flex-col gap-5"
      >
        {expired && (
          <div className="flex items-start gap-2 rounded-control border border-info/40 bg-info/12 p-3 text-sm text-info">
            <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <p>{t("auth.sessionExpired")}</p>
          </div>
        )}
        {bannerError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-control border border-danger/45 bg-danger/12 p-3 text-sm text-danger"
          >
            <CircleAlert
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p>{bannerError}</p>
          </div>
        )}

        <Field label={t("auth.email")} error={errors.email?.message}>
          <Input
            type="email"
            autoComplete="username"
            autoFocus
            placeholder={t("auth.emailPlaceholder")}
            {...emailField}
          />
        </Field>

        <div className="flex flex-col gap-2">
          <Field label={t("auth.password")} error={errors.password?.message}>
            <PasswordInput
              autoComplete="current-password"
              placeholder={t("auth.passwordPlaceholder")}
              showLabel={t("auth.showPassword")}
              hideLabel={t("auth.hidePassword")}
              {...passwordField}
              onKeyDown={trackCapsLock}
              onKeyUp={trackCapsLock}
              onBlur={(event) => {
                setCapsLock(false);
                void passwordField.onBlur(event);
              }}
            />
          </Field>
          {capsLock && (
            <p className="text-sm text-warning">{t("auth.capsLockOn")}</p>
          )}
          <Link
            to="/forgot-password"
            className="self-end rounded-control text-sm font-medium text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            {t("auth.forgotPassword")}
          </Link>
        </div>

        <Button
          ref={submitRef}
          type="submit"
          size="lg"
          className="w-full"
          loading={isSubmitting}
          leadingIcon={<LogIn className="size-4" aria-hidden="true" />}
        >
          {isSubmitting ? t("auth.loggingIn") : t("auth.login")}
        </Button>
      </form>

      {mocks && (
        <details className="mt-6 border-t border-line pt-4">
          <summary className="cursor-pointer text-sm font-medium text-fg-muted">
            {t("auth.demoAccounts")}
          </summary>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DEMO_ACCOUNTS.map((account) => (
              <Button
                key={account.email}
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => {
                  setValue("email", account.email, { shouldValidate: true });
                  setValue("password", DEMO_PASSWORD, { shouldValidate: true });
                  submitRef.current?.focus();
                }}
              >
                {t(account.labelKey)}
              </Button>
            ))}
          </div>
        </details>
      )}
    </AuthLayout>
  );
}
