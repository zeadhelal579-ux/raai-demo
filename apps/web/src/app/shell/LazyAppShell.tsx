import { Suspense, useState } from "react";
import { useTranslation } from "react-i18next";
import { PageSkeleton } from "@raai/ui";
import { AppShellChunk, loadedAppShell } from "./appShellChunk";

export function LazyAppShell() {
  const { t } = useTranslation();
  // Decided once, on mount: switching component types later would remount the whole shell.
  const [Shell] = useState(() => loadedAppShell() ?? AppShellChunk);
  return (
    <Suspense fallback={<PageSkeleton label={t("common.loadingPage")} />}>
      <Shell />
    </Suspense>
  );
}
