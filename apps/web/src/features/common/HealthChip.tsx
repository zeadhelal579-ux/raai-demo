import { CircleAlert, CircleCheck, TriangleAlert } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@raai/ui";
import type { HealthStatus } from "@raai/types";

const META = {
  healthy: { tone: "ok", Icon: CircleCheck },
  suspected: { tone: "warn", Icon: CircleAlert },
  sick: { tone: "danger", Icon: TriangleAlert },
} as const;

/** Health is always icon + text + color, never color alone (spec §6.6, §6.7). */
export function HealthChip({ status }: { status: HealthStatus }) {
  const { t } = useTranslation();
  const { tone, Icon } = META[status];
  return (
    <Badge tone={tone} icon={<Icon className="size-3.5" aria-hidden="true" />}>
      {t(`status.${status}`)}
    </Badge>
  );
}
