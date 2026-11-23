import {
  CircleAlert,
  CircleCheck,
  CircleHelp,
  TriangleAlert,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { Badge } from "@raai/ui";
import type { CowHealthStatus } from "@raai/types";

const META = {
  healthy: { tone: "ok", Icon: CircleCheck },
  suspected: { tone: "warn", Icon: CircleAlert },
  sick: { tone: "danger", Icon: TriangleAlert },
  unknown: { tone: "neutral", Icon: CircleHelp },
} as const;

/** Health is always icon + text + color, never color alone (spec §6.6, §6.7). */
export function HealthChip({ status }: { status: CowHealthStatus }) {
  const { t } = useTranslation();
  const resolved = Object.hasOwn(META, status) ? status : "unknown";
  const { tone, Icon } = META[resolved];
  return (
    <Badge tone={tone} icon={<Icon className="size-3.5" aria-hidden="true" />}>
      {t(`status.${resolved}`)}
    </Badge>
  );
}
