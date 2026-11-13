import { useTranslation } from "react-i18next";
import { cn } from "@raai/ui";
import { useUiStore } from "../state/uiStore";

/**
 * Two-segment EN | ع control (spec §4.3). The visible glyph is short; the
 * accessible name is the language's own full name, which deliberately does NOT
 * change with the UI language (a language picker names each language in itself).
 */
export function LanguageToggle({ className }: { className?: string }) {
  const { t } = useTranslation();
  const language = useUiStore((s) => s.language);
  const setLanguage = useUiStore((s) => s.setLanguage);

  const segment = (active: boolean) =>
    cn(
      "flex h-9 min-w-10 items-center justify-center rounded-md px-3 text-sm font-semibold transition-colors duration-150 ease-standard",
      "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary",
      active ? "bg-raised text-fg" : "text-fg-muted hover:text-fg",
    );

  return (
    <div
      role="group"
      aria-label={t("profile.language")}
      className={cn(
        "inline-flex h-11 items-center rounded-control bg-control p-1",
        className,
      )}
    >
      <button
        type="button"
        aria-label="English"
        aria-pressed={language === "en"}
        onClick={() => setLanguage("en")}
        className={segment(language === "en")}
      >
        EN
      </button>
      <button
        type="button"
        aria-label="العربية"
        aria-pressed={language === "ar"}
        onClick={() => setLanguage("ar")}
        className={segment(language === "ar")}
      >
        ع
      </button>
    </div>
  );
}
