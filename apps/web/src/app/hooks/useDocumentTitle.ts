import { useEffect } from "react";
import { useTranslation } from "react-i18next";
import { useWorkspaceId } from "./useWorkspacePath";

const WORKSPACE_LABEL_KEY = {
  vet: "shell.workspaceVet",
  farm: "shell.workspaceFarm",
  research: "shell.workspaceResearch",
  admin: "shell.workspaceAdmin",
} as const;

/** `useDocumentTitle("Cows")` sets `Cows · Vet · Raa'i` (localized, spec §4.3). */
export function useDocumentTitle(pageTitle: string): void {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceId();

  useEffect(() => {
    const workspaceLabel = t(WORKSPACE_LABEL_KEY[workspaceId]);
    document.title = `${pageTitle} \u00b7 ${workspaceLabel} \u00b7 Raa'i`;
    return () => {
      document.title = "Raa'i";
    };
  }, [pageTitle, workspaceId, t]);
}
