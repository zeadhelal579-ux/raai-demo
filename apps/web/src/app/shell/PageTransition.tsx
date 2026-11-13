import { Suspense } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { PageSkeleton } from "@raai/ui";

/**
 * Wraps every route change (spec §4.3). Keyed on `pathname` only — never the
 * query string — so changing a filter does not replay the entrance animation.
 */
export function PageTransition() {
  const { pathname } = useLocation();
  const { t } = useTranslation();

  return (
    <Suspense fallback={<PageSkeleton label={t("common.loadingPage")} />}>
      <div
        key={pathname}
        className="animate-page-in motion-reduce:animate-none"
      >
        <Outlet />
      </div>
    </Suspense>
  );
}
