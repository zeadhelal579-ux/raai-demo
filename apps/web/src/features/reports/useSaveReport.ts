import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { setReportSaved } from "@raai/api-client";
import { useToast } from "@raai/ui";
import { apiClient } from "../../app/data/apiClient";

interface Variables {
  id: string;
  saved: boolean;
}

/**
 * Save / unsave a report: the star flips at once (spec §6.11), rolls back with
 * an error toast, and the toast offers Undo.
 */
export function useSaveReport() {
  const queryClient = useQueryClient();
  const { t } = useTranslation();
  const { pushToast } = useToast();

  const mutation = useMutation({
    mutationFn: ({ id, saved }: Variables) =>
      setReportSaved(apiClient, id, saved),
    onMutate: async ({ id, saved }) => {
      await queryClient.cancelQueries({ queryKey: ["reports"] });
      const previous = queryClient.getQueriesData({ queryKey: ["reports"] });
      for (const [key, data] of previous) {
        const d = data as
          | { items?: Array<{ id: string; saved: boolean }>; id?: string }
          | undefined;
        if (d?.items) {
          queryClient.setQueryData(key, {
            ...d,
            items: d.items.map((r) => (r.id === id ? { ...r, saved } : r)),
          });
        } else if (d?.id === id) {
          queryClient.setQueryData(key, { ...d, saved });
        }
      }
      return { previous };
    },
    onError: (_error, _vars, context) => {
      context?.previous.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
      pushToast({ tone: "danger", title: t("reports.saveError") });
    },
    onSuccess: (_data, { id, saved }) => {
      pushToast({
        tone: "success",
        title: saved ? t("reports.toastSaved") : t("reports.toastUnsaved"),
        action: {
          label: t("common.undo"),
          onClick: () => mutation.mutate({ id, saved: !saved }),
        },
      });
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ["reports"] });
      void queryClient.invalidateQueries({ queryKey: ["audit"] });
    },
  });

  return {
    setSaved: (id: string, saved: boolean) => mutation.mutate({ id, saved }),
  };
}
