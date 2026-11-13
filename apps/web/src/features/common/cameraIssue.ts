import { useTranslation } from "react-i18next";
import type { CameraInfo } from "@raai/types";
import { useDuration } from "./useDuration";

/** "Camera Barn 2 – Milking has had no signal for 12 min." (spec §6.4) */
export function useCameraIssueText(): (camera: CameraInfo) => string {
  const { t } = useTranslation();
  const duration = useDuration();
  return (camera) => {
    const length = camera.issueSince ? duration.since(camera.issueSince) : "";
    if (camera.issue === "no_signal" || !camera.issue) {
      return t("devices.noSignalFor", { name: camera.name, duration: length });
    }
    return t("devices.cameraIssueFor", {
      name: camera.name,
      issue: t(`devices.issue.${camera.issue}`, { defaultValue: camera.issue }),
      duration: length,
    });
  };
}

/** Short label for an issue code ("No signal"), for table cells. */
export function useCameraIssueLabel(): (issue?: string) => string {
  const { t } = useTranslation();
  return (issue) =>
    issue
      ? t(`devices.issue.${issue}`, { defaultValue: issue })
      : t("common.noData");
}
