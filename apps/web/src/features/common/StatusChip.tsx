import { useTranslation } from "react-i18next";
import { Badge } from "@raai/ui";
import type { CameraStatus, DeviceStatus } from "@raai/types";

const TONE = { online: "ok", degraded: "warn", offline: "danger" } as const;

/** Camera / server connection status as a dotted chip: text, color and dot together (spec §7.6.4). */
export function StatusChip({
  status,
}: {
  status: CameraStatus | DeviceStatus;
}) {
  const { t } = useTranslation();
  return (
    <Badge tone={TONE[status]} dot>
      {t(`status.${status}`)}
    </Badge>
  );
}
