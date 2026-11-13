// Boot order (spec §4.5): fonts + CSS, then i18n BEFORE the first render (so
// there is no flash of English), then — when the mock API is on — start MSW,
// then StrictMode -> QueryClientProvider -> the app.
//
// Self-hosted variable fonts (spec §5.2, D-021): served from the app's own
// origin, never a third-party CDN. unicode-range subsetting means the browser
// only downloads the Latin or Arabic file a page actually needs.
import "@fontsource-variable/inter";
import "@fontsource-variable/cairo";
import "@fontsource-variable/jetbrains-mono";
import "./index.css";

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { QueryClientProvider } from "@tanstack/react-query";
import { initI18n, type SupportedLanguage } from "@raai/i18n";
import { App } from "./App";
import { queryClient } from "./app/data/queryClient";
import { useUiStore } from "./app/state/uiStore";

// The ?lang= override lets e2e tests and manual QA force a language on a
// fresh load regardless of what is persisted; otherwise the last language the
// person chose (uiStore, persisted) wins. (The spec's tests use `?lang=ar`
// without defining it — see docs/IMPLEMENTATION_NOTES.md, P1.)
const requestedLang = new URLSearchParams(window.location.search).get("lang");
const bootLanguage: SupportedLanguage =
  requestedLang === "ar" || requestedLang === "en"
    ? requestedLang
    : useUiStore.getState().language;

initI18n(bootLanguage);
if (bootLanguage !== useUiStore.getState().language) {
  useUiStore.setState({ language: bootLanguage });
}

/**
 * Starts the MSW mock Cloud API before anything renders. `__MOCKS__` is
 * the literal `false` in a normal production build, so this import (and all of
 * `@raai/mocks`) is removed from the bundle.
 */
async function enableMocking(): Promise<void> {
  if (!__MOCKS__) return;
  const { worker } = await import("@raai/mocks/browser");
  await worker.start({ onUnhandledRequest: "bypass", quiet: true });
}

void enableMocking().then(() => {
  createRoot(document.getElementById("root")!).render(
    <StrictMode>
      <QueryClientProvider client={queryClient}>
        <App />
      </QueryClientProvider>
    </StrictMode>,
  );
});
