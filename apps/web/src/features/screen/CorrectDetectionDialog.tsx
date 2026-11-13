import { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import {
  Button,
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  Field,
  Select,
  useToast,
} from "@raai/ui";
import { postDetectionCorrection } from "@raai/api-client";
import type { ActivityKey, Detection, Posture } from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { ACTIVITY_ORDER } from "../common/activity";

const POSTURES: Posture[] = ["STANDING", "WALKING", "LYING", "UNKNOWN"];

/**
 * "Correct detection" (spec §7.8), styled after the original Raa'i dialog
 * (S01): a green title with a pencil, two labelled selects, the box and track
 * in mono, and Cancel / Submit correction.
 */
export function CorrectDetectionDialog({
  detection,
  clipId,
  open,
  onOpenChange,
}: {
  detection: Detection | null;
  clipId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { t } = useTranslation();
  const { pushToast } = useToast();
  const [posture, setPosture] = useState<Posture>(
    detection?.posture ?? "UNKNOWN",
  );
  const [activity, setActivity] = useState<ActivityKey | "">(
    detection?.activity ?? "",
  );

  const submit = useMutation({
    mutationFn: () => {
      if (!detection || !activity) throw new Error("incomplete");
      return postDetectionCorrection(apiClient, {
        trackId: detection.trackId,
        clipId,
        frame: detection.frame,
        posture,
        activity,
      });
    },
    onSuccess: () => {
      pushToast({
        tone: "success",
        title: t("screen.correct.done", { id: detection?.trackId }),
      });
      onOpenChange(false);
    },
    onError: () =>
      pushToast({ tone: "danger", title: t("screen.correct.error") }),
  });

  if (!detection) return null;
  const [x, y, w, h] = detection.bbox.map(Math.round);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={t("screen.correct.title", { id: detection.trackId })}
        description={t("screen.correct.description")}
        closeLabel={t("common.close")}
      >
        <div className="flex flex-col gap-4">
          <Field label={t("screen.correct.posture")}>
            <Select
              value={posture}
              onChange={(e) => setPosture(e.target.value as Posture)}
            >
              {POSTURES.map((p) => (
                <option key={p} value={p}>
                  {t(`activity.${p.toLowerCase()}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t("screen.correct.activity")}>
            <Select
              value={activity}
              onChange={(e) => setActivity(e.target.value as ActivityKey)}
            >
              <option value="" disabled>
                {t("screen.correct.choose")}
              </option>
              {ACTIVITY_ORDER.map((a) => (
                <option key={a} value={a}>
                  {t(`activity.${a}`)}
                </option>
              ))}
            </Select>
          </Field>
          <p dir="ltr" className="font-mono text-xs text-fg-subtle">
            Box: [{x}, {y}, {x + w}, {y + h}] Track: {detection.trackId}
          </p>
        </div>
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="secondary">{t("common.cancel")}</Button>
          </DialogClose>
          <Button
            loading={submit.isPending}
            disabled={!activity}
            onClick={() => submit.mutate()}
          >
            {t("screen.correct.submit")}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
