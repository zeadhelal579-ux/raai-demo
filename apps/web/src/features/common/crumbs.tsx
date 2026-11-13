import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import type { Breadcrumb } from "@raai/ui";

/** Spread into <PageHeader> so breadcrumb links navigate client-side instead of reloading the app. */
export function useCrumbProps(): {
  breadcrumbsLabel: string;
  renderLink: (
    crumb: Breadcrumb & { href: string },
    className: string,
  ) => React.ReactNode;
} {
  const { t } = useTranslation();
  return {
    breadcrumbsLabel: t("shell.breadcrumb"),
    renderLink: (crumb, className) => (
      <Link to={crumb.href} className={className}>
        {crumb.label}
      </Link>
    ),
  };
}
