import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { CircleAlert, CircleCheck, Info, TriangleAlert, X } from "lucide-react";
import { ToastContext, useToast, type ToastMessage } from "./toastContext";
import { cn } from "./cn";

const TONE = {
  info: { border: "border-s-info", icon: Info, iconClass: "text-info" },
  success: {
    border: "border-s-primary",
    icon: CircleCheck,
    iconClass: "text-primary",
  },
  warning: {
    border: "border-s-warning",
    icon: TriangleAlert,
    iconClass: "text-warning",
  },
  danger: {
    border: "border-s-danger",
    icon: CircleAlert,
    iconClass: "text-danger",
  },
} as const;

const MAX_VISIBLE = 3;
const DISMISS_MS = 5000;
const DISMISS_WITH_ACTION_MS = 8000;

export interface ToastProviderProps {
  children: ReactNode;
  /** Accessible name for each toast's close button (localized by the caller). */
  dismissLabel?: string;
}

/**
 * Wrap the app once near the root. Real-time events from the notifications
 * hub and RBAC-redirect messages are pushed in via `useToast().pushToast`.
 * At most 3 are visible (the oldest is dropped), errors persist until
 * dismissed, and the auto-dismiss timer pauses on hover and focus (spec §5.6).
 */
export function ToastProvider({
  children,
  dismissLabel = "Dismiss notification",
}: ToastProviderProps) {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: string) => {
    setToasts((current) => current.filter((toast) => toast.id !== id));
  }, []);

  const pushToast = useCallback((toast: Omit<ToastMessage, "id">) => {
    const id = crypto.randomUUID();
    setToasts((current) => [...current, { ...toast, id }].slice(-MAX_VISIBLE));
  }, []);

  const value = useMemo(
    () => ({ toasts, pushToast, dismissToast }),
    [toasts, pushToast, dismissToast],
  );

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastRegion dismissLabel={dismissLabel} />
    </ToastContext.Provider>
  );
}

/**
 * The single, always-mounted `role="status"` live region of the app. It must
 * exist before content is injected for screen readers to announce it, and it
 * is the ONLY role=status element on any page (error toasts inside it use
 * role="alert").
 */
function ToastRegion({ dismissLabel }: { dismissLabel: string }) {
  const { toasts, dismissToast } = useToast();

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-4 end-4 z-50 flex w-[calc(100vw-2rem)] flex-col gap-2 sm:w-80 print:hidden"
    >
      {toasts.map((toast) => (
        <ToastItem
          key={toast.id}
          toast={toast}
          onDismiss={dismissToast}
          dismissLabel={dismissLabel}
        />
      ))}
    </div>
  );
}

function ToastItem({
  toast,
  onDismiss,
  dismissLabel,
}: {
  toast: ToastMessage;
  onDismiss: (id: string) => void;
  dismissLabel: string;
}) {
  const tone = TONE[toast.tone ?? "info"];
  const ToneIcon = tone.icon;
  const persistent = toast.tone === "danger";
  const remaining = useRef(toast.action ? DISMISS_WITH_ACTION_MS : DISMISS_MS);
  const startedAt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const start = useCallback(() => {
    if (persistent) return;
    startedAt.current = Date.now();
    timer.current = setTimeout(() => onDismiss(toast.id), remaining.current);
  }, [onDismiss, persistent, toast.id]);

  const pause = useCallback(() => {
    if (persistent || timer.current === undefined) return;
    clearTimeout(timer.current);
    timer.current = undefined;
    remaining.current = Math.max(
      1000,
      remaining.current - (Date.now() - startedAt.current),
    );
  }, [persistent]);

  useEffect(() => {
    start();
    return () => {
      if (timer.current !== undefined) clearTimeout(timer.current);
    };
  }, [start]);

  return (
    <div
      role={persistent ? "alert" : undefined}
      onMouseEnter={pause}
      onMouseLeave={start}
      onFocus={pause}
      onBlur={start}
      className={cn(
        "pointer-events-auto animate-toast-in rounded-card border border-s-4 border-line-strong bg-raised p-3.5 shadow-popover motion-reduce:animate-none",
        tone.border,
      )}
    >
      <div className="flex items-start gap-3">
        <ToneIcon
          className={cn("mt-0.5 size-5 shrink-0", tone.iconClass)}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-fg">{toast.title}</p>
          {toast.description && (
            <p className="mt-0.5 text-sm text-fg-muted">{toast.description}</p>
          )}
          {toast.action && (
            <button
              type="button"
              onClick={() => {
                toast.action?.onClick();
                onDismiss(toast.id);
              }}
              className="mt-2 rounded-control text-sm font-semibold text-primary hover:text-primary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {toast.action.label}
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => onDismiss(toast.id)}
          aria-label={dismissLabel}
          className="flex size-8 shrink-0 items-center justify-center rounded-control text-fg-subtle transition-colors duration-150 ease-standard hover:bg-control hover:text-fg focus-visible:outline-2 focus-visible:outline-primary"
        >
          <X className="size-4" aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}
