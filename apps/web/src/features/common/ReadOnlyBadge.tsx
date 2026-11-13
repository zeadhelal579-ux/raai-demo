import { useTranslation } from "react-i18next";
import { Badge } from "@raai/ui";
import { useReadOnly } from "./useReadOnly";

/** "Read-only" badge for a `PageHeader` — renders nothing for roles that can act. */
export function ReadOnlyBadge() {
  const { t } = useTranslation();
  return useReadOnly() ? (
    <Badge tone="neutral">{t("shell.readOnly")}</Badge>
  ) : null;
}
