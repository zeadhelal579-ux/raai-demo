import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { decideHealthAlert } from "@raai/api-client";
import { useToast } from "@raai/ui";
import type {
  AlertStatus,
  HealthAlert,
  HealthAlertDecisionRequest,
} from "@raai/types";
import { apiClient } from "../../app/data/apiClient";
import { useFormat } from "../common/useFormat";

const NEXT_STATUS: Record<HealthAlertDecisionRequest["decision"], AlertStatus> =
  {
    confirm: "confirmed",
    reject: "rejected",
    follow_up: "follow_up",
    reopen: "pending_review",
  };

interface Variables {
  alert: HealthAlert;
  request: HealthAlertDecisionRequest;
}

/**
 * Confirm / reject / follow-up / reopen an alert (spec §6.11): the cache
 * changes immediately (`onMutate`), rolls back with an error toast if the
 * server refuses, and refetches in `onSettled`. The success toast offers
 * "Undo" for 8 s, which sends the inverse (`reopen`).
 */
export function useDecideAlert(farmId: string) {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const f = useFormat();
  const { pushToast } = useToast();

  const mutation = useMutation({
    mutationFn: ({ alert, request }: Variables) =>
      decideHealthAlert(apiClient, alert.id, request),

    onMutate: async ({ alert, request }) => {
      await queryClient.cancelQueries({ queryKey: ["alerts"] });
      const previous = queryClient.getQueriesData<HealthAlert[]>({
        queryKey: ["alerts", farmId],
      });
      const next = NEXT_STATUS[request.decision];
      for (const [key, data] of previous) {
        if (!Array.isArray(data)) continue;
        if (key[2] === "pending_review") {
          // The pending list drops a decided alert and regains a reopened one.
          const without = data.filter((a) => a.id !== alert.id);
          queryClient.setQueryData(
            key,
            next === "pending_review"
              ? [...without, { ...alert, status: next, decision: undefined }]
              : without,
          );
        } else {
          queryClient.setQueryData(
            key,
            data.map((a) => (a.id === alert.id ? { ...a, status: next } : a)),
          );
        }
      }
      return { previous };
    },

    onError: (_error, { alert }, context) => {
      context?.previous.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
      pushToast({
        tone: "danger",
        title: t("alerts.toastError", { tag: alert.tagId }),
      });
    },

    onSuccess: (updated, { alert, request }) => {
      const title =
        request.decision === "confirm"
          ? t("alerts.toastConfirmed", { tag: alert.tagId })
          : request.decision === "reject"
            ? t("alerts.toastRejected", { tag: alert.tagId })
            : request.decision === "follow_up"
              ? t("alerts.toastFollowUp", {
                  date: request.followUpAt ? f.date(request.followUpAt) : "",
                })
              : t("alerts.toastReopened", { tag: alert.tagId });
      pushToast({
        tone: "success",
        title,
        action:
          request.decision === "reopen"
            ? undefined
            : {
                label: t("common.undo"),
                onClick: () =>
                  mutation.mutate({
                    alert: updated,
                    request: { decision: "reopen" },
                  }),
              },
      });
    },

    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["alerts"] });
      void queryClient.invalidateQueries({ queryKey: ["farms", farmId] });
      void queryClient.invalidateQueries({ queryKey: ["animals"] });
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
      void queryClient.invalidateQueries({ queryKey: ["audit"] });
    },
  });

  return {
    decide: (alert: HealthAlert, request: HealthAlertDecisionRequest) =>
      mutation.mutate({ alert, request }),
    isPending: mutation.isPending,
  };
}
