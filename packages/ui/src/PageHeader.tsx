import { Fragment } from "react";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { cn } from "./cn";

export interface Breadcrumb {
  label: string;
  /** Rendered as a link when provided; the last crumb (current page) is plain text. */
  href?: string;
}

export interface PageHeaderProps {
  /** Rendered as the page's ONLY <h1>, with nothing else inside it — the e2e smoke test asserts this text exactly. */
  title: string;
  /** Max one sentence. */
  description?: ReactNode;
  /** End edge; wraps below the title on small screens. */
  actions?: ReactNode;
  breadcrumbs?: Breadcrumb[];
  /** Accessible label for the breadcrumb <nav> (localized by the caller). */
  breadcrumbsLabel?: string;
  /**
   * Renders a crumb link. The app passes a router `<Link>` so crumbs navigate
   * client-side; without it a plain `<a href>` is used (full page load).
   */
  renderLink?: (
    crumb: Breadcrumb & { href: string },
    className: string,
  ) => ReactNode;
  /** e.g. a "Read-only" badge for the Farm workspace. */
  badge?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  description,
  actions,
  breadcrumbs,
  breadcrumbsLabel = "Breadcrumb",
  renderLink,
  badge,
  className,
}: PageHeaderProps) {
  return (
    <header
      className={cn(
        "mb-6 flex flex-col gap-4 md:flex-row md:items-start md:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        {breadcrumbs && breadcrumbs.length > 0 && (
          <nav aria-label={breadcrumbsLabel} className="mb-2">
            <ol className="flex flex-wrap items-center gap-1 text-sm text-fg-muted">
              {breadcrumbs.map((crumb, index) => {
                const last = index === breadcrumbs.length - 1;
                return (
                  <Fragment key={`${crumb.label}-${index}`}>
                    <li>
                      {crumb.href && !last ? (
                        (() => {
                          const linkClass =
                            "rounded-control hover:text-fg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary";
                          return renderLink ? (
                            renderLink(
                              { ...crumb, href: crumb.href },
                              linkClass,
                            )
                          ) : (
                            <a href={crumb.href} className={linkClass}>
                              {crumb.label}
                            </a>
                          );
                        })()
                      ) : (
                        <span aria-current={last ? "page" : undefined}>
                          {crumb.label}
                        </span>
                      )}
                    </li>
                    {!last && (
                      <li aria-hidden="true">
                        <ChevronRight className="size-4 rtl:-scale-x-100" />
                      </li>
                    )}
                  </Fragment>
                );
              })}
            </ol>
          </nav>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-[32px] font-semibold leading-10 text-fg">
            {title}
          </h1>
          {badge}
        </div>
        {description && <p className="mt-1 text-fg-muted">{description}</p>}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {actions}
        </div>
      )}
    </header>
  );
}
