import { useTranslation } from "react-i18next";
import { PageSkeleton } from "@raai/ui";

/** The Suspense fallback for a lazily loaded page, with its screen-reader label in the UI language. */
export function PageFallback() {
  const { t } = useTranslation();
  return <PageSkeleton label={t("common.loadingPage")} />;
}
