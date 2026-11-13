import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  createNotificationConnection,
  type NotificationConnection,
} from "@raai/api-client";
import { useToast } from "@raai/ui";
import { useAuthStore } from "../state/authStore";

/**
 * Subscribes once to the Cloud API's notification hub and fans events out to
 * toasts + React Query cache invalidations, rather than each page opening
 * its own connection (spec §4.4). Moved from the old per-app
 * `hooks/useWebSocket.ts` with the connection lifecycle unchanged; only the
 * per-event wiring below is new, matching this phase's exact event table.
 * Mounted once by `AppShell` (Phase P3).
 *
 * ⚠ NEEDS CONFIRMATION — the hub itself is still unconfirmed with
 * Ahmed/Mahmoud (architecture doc §16 item 7). Safe to mount before that
 * lands: it no-ops if the hub URL is unreachable, and P4's mocks never start
 * it at all (`VITE_ENABLE_MOCKS === "true"` short-circuits below), so it
 * never interferes with the fully-mocked build this repo ships today.
 */
export function useNotificationsHub() {
  const queryClient = useQueryClient();
  const pushToast = useToast().pushToast;
  const token = useAuthStore((s) => s.token);

  useEffect(() => {
    if (!token) return;
    if (__MOCKS__) return;

    const hubUrl = import.meta.env.VITE_NOTIFICATIONS_HUB_URL;
    // The effect can be cleaned up (sign-out, StrictMode's double mount) before the lazily
    // loaded SignalR client has finished loading; a cancelled run must never start a hub.
    let cancelled = false;
    let hub: NotificationConnection | undefined;

    void createNotificationConnection(
      hubUrl,
      () => useAuthStore.getState().token,
    )
      .then((created) => {
        if (cancelled) return;
        hub = created;

        created.on("alert.raised", (event) => {
          queryClient.invalidateQueries({ queryKey: ["alerts"] });
          const tagId = (event.payload as { tagId?: string } | undefined)
            ?.tagId;
          pushToast({
            title: tagId ? `New alert for ${tagId}` : "New health alert",
            tone: "warning",
            action: { label: "Review", onClick: () => {} },
          });
        });

        created.on("device.offline", () => {
          queryClient.invalidateQueries({ queryKey: ["cameras"] });
          queryClient.invalidateQueries({ queryKey: ["servers"] });
          pushToast({ title: "A device went offline", tone: "danger" });
        });

        created.on("prediction.created", () => {
          queryClient.invalidateQueries({
            predicate: (q) =>
              q.queryKey[0] === "farms" &&
              (q.queryKey[2] === "vitals" ||
                q.queryKey[2] === "daily-vitals" ||
                q.queryKey[2] === "health-summary" ||
                q.queryKey[2] === "dashboard-stats"),
          });
        });

        created.on("model.promoted", () => {
          pushToast({ title: "Model deployment complete", tone: "success" });
        });

        created.start().catch(() => {
          // Hub may not exist yet — see the NEEDS CONFIRMATION note above.
        });
      })
      .catch(() => {
        // The SignalR chunk could not be loaded; live updates are a nicety, not a requirement.
      });

    return () => {
      cancelled = true;
      if (hub) void hub.stop();
    };
  }, [token, queryClient, pushToast]);
}
