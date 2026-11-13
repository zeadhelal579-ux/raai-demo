import type { HubConnection } from "@microsoft/signalr";
import type { NotificationEvent, NotificationEventType } from "@raai/types";

/**
 * ⚠ NEEDS CONFIRMATION — architecture doc §16 item 7 / §7.
 *
 * Neither Mahmoud's nor Ahmed's docs specify a cloud-side WebSocket/SignalR
 * hub, though Mahmoud's edge API already uses SignalR for `LiveStreamHub`
 * (doc 05 §3.2). This wrapper assumes the recommended shape — a single hub
 * at `/hubs/notifications` carrying `prediction.created`, `alert.raised`,
 * `model.promoted`, `device.offline` — but this is inferred from the master
 * diagram, not confirmed in any team doc's text. Do not build production UI
 * against this until Ahmed/Mahmoud sign off.
 */

export type NotificationHandler = (event: NotificationEvent) => void;

export interface NotificationConnection {
  connection: HubConnection;
  start: () => Promise<void>;
  stop: () => Promise<void>;
  on: (eventType: NotificationEventType, handler: NotificationHandler) => void;
}

/**
 * SignalR is about 16 kB gzip and only needed once someone is signed in against a real
 * backend (the mock build never opens a hub), so it is loaded on demand instead of sitting in
 * the entry bundle every visitor — including someone on /login — has to download first.
 */
export async function createNotificationConnection(
  hubUrl: string,
  getAccessToken: () => string | null,
): Promise<NotificationConnection> {
  const signalR = await import("@microsoft/signalr");
  const connection = new signalR.HubConnectionBuilder()
    .withUrl(hubUrl, {
      accessTokenFactory: () => getAccessToken() ?? "",
    })
    .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
    .configureLogging(signalR.LogLevel.Warning)
    .build();

  return {
    connection,
    start: () => connection.start(),
    stop: () => connection.stop(),
    on: (eventType, handler) => {
      connection.on(eventType, (payload: unknown) => {
        handler({
          type: eventType,
          payload,
          occurredAt: new Date().toISOString(),
        });
      });
    },
  };
}
