import { Compass } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Button, EmptyState } from "@raai/ui";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { useAuthStore } from "../state/authStore";
import { landing } from "./landing";

/** `*` inside the shell: a clear message and a button back to the person's own landing page (spec §4.2). */
export function NotFoundPage() {
  const { t } = useTranslation();
  useDocumentTitle(t("common.notFoundTitle"));
  const role = useAuthStore((s) => s.user?.role);

  return (
    <div className="py-8">
      <h1 className="sr-only">{t("common.notFoundTitle")}</h1>
      <EmptyState
        icon={Compass}
        title={t("common.notFoundTitle")}
        description={t("common.notFoundBody")}
        action={
          <Button asChild>
            <Link to={landing(role ?? "FARMER")}>
              {t("common.backToDashboard")}
            </Link>
          </Button>
        }
      />
    </div>
  );
}
