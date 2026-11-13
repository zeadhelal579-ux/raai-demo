import { lazy, Suspense } from "react";
import { BrowserRouter } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { ToastProvider, TooltipProvider } from "@raai/ui";
import { AppRoutes } from "./app/routes/routeConfig";

// React Query Devtools render only in dev, and only when the URL carries
// `?devtools` (spec §4.4) — they never reach a production bundle.
const QueryDevtools = __DEV_TOOLS__
  ? lazy(() =>
      import("@tanstack/react-query-devtools").then((m) => ({
        default: m.ReactQueryDevtools,
      })),
    )
  : null;

export function App() {
  const { t } = useTranslation();
  const showDevtools =
    QueryDevtools !== null &&
    new URLSearchParams(window.location.search).has("devtools");

  return (
    // useTransitions={false}: router updates commit as one non-yielding render, so there is no
    // window where the URL has changed but the old page is still on screen (a keyboard user — or
    // Playwright — pressing Tab right after login would otherwise land on the dying login form).
    // The PageTransition <Suspense> already provides the loading state for lazy pages.
    <BrowserRouter useTransitions={false}>
      <TooltipProvider>
        <ToastProvider dismissLabel={t("common.dismissNotification")}>
          <AppRoutes />
          {showDevtools && QueryDevtools && (
            <Suspense fallback={null}>
              <QueryDevtools
                initialIsOpen={false}
                buttonPosition="bottom-left"
              />
            </Suspense>
          )}
        </ToastProvider>
      </TooltipProvider>
    </BrowserRouter>
  );
}
