import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LanguageToggle } from "../shell/LanguageToggle";

/**
 * The shared frame for the two public pages (spec §7.1–7.2): full viewport on
 * the canvas, the language toggle at the top end corner (there is no top bar
 * here), logo + wordmark + tagline above a 440 px card.
 */
export function AuthLayout({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-10">
      <LanguageToggle className="absolute end-4 top-4" />
      <main id="main" className="flex w-full flex-col items-center">
        <div className="mb-6 flex flex-col items-center gap-2 text-center">
          <div className="flex items-center gap-3">
            <img src="/logo.svg" alt="" width={48} height={48} />
            <span className="text-2xl font-semibold text-fg">Raa&apos;i</span>
          </div>
          <p className="text-fg-muted">{t("auth.tagline")}</p>
        </div>
        <div className="w-full max-w-[440px] rounded-modal border border-line bg-surface p-8">
          {children}
        </div>
      </main>
    </div>
  );
}
