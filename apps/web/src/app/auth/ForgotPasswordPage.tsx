import { zodResolver } from "@hookform/resolvers/zod";
import { CircleAlert, CircleCheck } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { z } from "zod";
import { forgotPassword } from "@raai/api-client";
import { Button, Field, Input } from "@raai/ui";
import { apiClient } from "../data/apiClient";
import { blurWhenFilled } from "../forms/blurWhenFilled";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { AuthLayout } from "./AuthLayout";

const backLinkClass =
  "rounded-control text-sm font-medium text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";

/**
 * Same card as login (spec §7.2). Submitting calls the proposed
 * `POST /auth/forgot-password`; the confirmation is worded so it never
 * reveals whether the address has an account (§6.4). A network failure is the
 * only thing that is reported as an error.
 */
export function ForgotPasswordPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("auth.resetTitle"));
  const [sent, setSent] = useState(false);
  const [bannerError, setBannerError] = useState<string | null>(null);

  const schema = z.object({
    email: z
      .string()
      .min(1, t("validation.emailInvalid"))
      .email(t("validation.emailInvalid")),
  });
  type Values = z.infer<typeof schema>;

  const {
    register,
    handleSubmit,
    trigger,
    formState: { errors, isSubmitting },
  } = useForm<Values>({
    resolver: zodResolver(schema),
    mode: "onSubmit",
    reValidateMode: "onChange",
    defaultValues: { email: "" },
  });

  return (
    <AuthLayout>
      <h1 className="mb-2 text-xl font-semibold leading-7 text-fg">
        {t("auth.resetTitle")}
      </h1>

      {sent ? (
        <div className="flex flex-col gap-5">
          <div className="flex items-start gap-2 rounded-control border border-primary/40 bg-primary/12 p-3 text-sm text-primary">
            <CircleCheck
              className="mt-0.5 size-4 shrink-0"
              aria-hidden="true"
            />
            <p>{t("auth.resetSent")}</p>
          </div>
          <Link to="/login" className={backLinkClass}>
            {t("auth.backToSignIn")}
          </Link>
        </div>
      ) : (
        <>
          <p className="mb-6 text-sm text-fg-muted">{t("auth.resetHelp")}</p>
          <form
            noValidate
            onSubmit={handleSubmit(async (values) => {
              setBannerError(null);
              try {
                await forgotPassword(apiClient, values.email);
                setSent(true);
              } catch {
                setBannerError(t("auth.networkError"));
              }
            })}
            className="flex flex-col gap-5"
          >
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
                {...register("email", blurWhenFilled(trigger, "email"))}
              />
            </Field>
            <Button
              type="submit"
              size="lg"
              className="w-full"
              loading={isSubmitting}
            >
              {t("auth.sendResetLink")}
            </Button>
            <Link to="/login" className={`${backLinkClass} self-center`}>
              {t("auth.backToSignIn")}
            </Link>
          </form>
        </>
      )}
    </AuthLayout>
  );
}
